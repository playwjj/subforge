import { describe, it, expect } from 'vitest';
import yaml from 'js-yaml';
import { createYamlOverrideMiddleware } from '../../functions/_middleware.js';
import { applyYamlOverrideToText } from '../../functions/modules/subscription/yaml-override.js';

const BASE_YAML = yaml.dump({
    'mixed-port': 7890,
    dns: { enable: false, nameserver: ['1.1.1.1'] },
    proxies: [{ name: 'a', type: 'ss', server: 'x', port: 1 }],
    rules: ['MATCH,PROXY'],
});

function makeContext({ body = BASE_YAML, mode = 'builtin-clash', contentType = 'application/x-yaml; charset=utf-8', status = 200, method = 'GET' } = {}) {
    const headers = new Headers({ 'Content-Type': contentType, 'Subscription-Userinfo': 'upload=1' });
    if (mode) headers.set('X-MiSub-Mode', mode);
    return {
        request: new Request('https://example.com/sub/token', { method }),
        env: {},
        next: async () => new Response(body, { status, headers }),
    };
}

const OVERRIDE = 'dns:\n  enable: true\n+rules:\n  - DOMAIN,example.com,DIRECT\n';

describe('fork YAML override middleware', () => {
    const run = (ctxOpts, override = OVERRIDE) =>
        createYamlOverrideMiddleware({ loadSettings: async () => ({ clashOverrideYaml: override }) })(
            makeContext(ctxOpts)
        );

    it('patches builtin Clash YAML and keeps upstream headers', async () => {
        const res = await run();
        const out = yaml.load(await res.text());
        expect(out.dns).toEqual({ enable: true, nameserver: ['1.1.1.1'] });
        expect(out.rules).toEqual(['DOMAIN,example.com,DIRECT', 'MATCH,PROXY']);
        expect(out.proxies).toHaveLength(1);
        expect(res.headers.get('Subscription-Userinfo')).toBe('upload=1');
        expect(res.headers.get('X-SubForge-Override')).toBe('applied');
    });

    it('patches local Clash YAML profile template output', async () => {
        const res = await run({ mode: 'local-clash-yaml-profile-template' });
        expect(yaml.load(await res.text()).dns.enable).toBe(true);
    });

    it.each([
        ['non-clash format', { mode: 'builtin-surge', contentType: 'text/plain' }],
        ['list=true fragment', { contentType: 'text/plain; charset=utf-8' }],
        ['no mode header', { mode: null }],
        ['non-200', { status: 500 }],
        ['HEAD request', { method: 'HEAD', body: null }],
    ])('passes through %s untouched', async (_label, opts) => {
        const ctx = makeContext(opts);
        const original = await ctx.next();
        const res = await createYamlOverrideMiddleware({
            loadSettings: async () => ({ clashOverrideYaml: OVERRIDE }),
        })({ ...ctx, next: async () => original });
        expect(res).toBe(original);
    });

    it('passes through when override is empty', async () => {
        const res = await run({}, '   ');
        expect(await res.text()).toBe(BASE_YAML);
        expect(res.headers.get('X-SubForge-Override')).toBeNull();
    });

    it('fails open on invalid override YAML', async () => {
        const res = await run({}, 'dns: [unclosed');
        expect(await res.text()).toBe(BASE_YAML);
    });

    it('fails open when settings cannot be loaded', async () => {
        const res = await createYamlOverrideMiddleware({
            loadSettings: async () => {
                throw new Error('kv down');
            },
        })(makeContext());
        expect(await res.text()).toBe(BASE_YAML);
    });
});

describe('applyYamlOverrideToText', () => {
    it('keeps leading #SUBSCRIBED comment for Stash', () => {
        const input = `#SUBSCRIBED https://example.com/sub\n${BASE_YAML}`;
        const out = applyYamlOverrideToText(input, 'mixed-port: 1234');
        expect(out.startsWith('#SUBSCRIBED https://example.com/sub\n')).toBe(true);
        expect(yaml.load(out)['mixed-port']).toBe(1234);
    });

    it('supports ! force replace and key+ append', () => {
        const out = yaml.load(
            applyYamlOverrideToText(BASE_YAML, 'dns!:\n  enable: true\nrules+:\n  - DOMAIN,b.com,DIRECT')
        );
        expect(out.dns).toEqual({ enable: true });
        expect(out.rules).toEqual(['MATCH,PROXY', 'DOMAIN,b.com,DIRECT']);
    });

    it('returns input unchanged for non-mapping body', () => {
        expect(applyYamlOverrideToText('- a\n- b\n', 'x: 1')).toBe('- a\n- b\n');
    });
});
