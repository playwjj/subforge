/**
 * Fork addition (SubForge): ClashParty-style YAML override.
 *
 * Cloudflare Pages runs this before functions/[[path]].js. It lets upstream
 * render the subscription untouched, then — only for full Clash YAML responses
 * and only when the user has set `clashOverrideYaml` in settings — patches the
 * rendered YAML. Keeping this in its own file means no upstream file has to be
 * edited for the override, so syncing upstream stays conflict-free.
 */
import { SettingsCache } from './storage-adapter.js';
import { applyYamlOverrideToText, isClashYamlResponse } from './modules/subscription/yaml-override.js';

export function createYamlOverrideMiddleware({
    loadSettings = (env) => SettingsCache.get(env),
} = {}) {
    return async function onRequest(context) {
        const response = await context.next();
        if (!isClashYamlResponse(context.request, response)) return response;

        try {
            const settings = (await loadSettings(context.env)) || {};
            const override = String(settings.clashOverrideYaml || '').trim();
            if (!override) return response;

            const original = await response.clone().text();
            const patched = applyYamlOverrideToText(original, override);
            if (patched === original) return response;

            const headers = new Headers(response.headers);
            headers.delete('Content-Length');
            headers.set('X-SubForge-Override', 'applied');
            return new Response(patched, {
                status: response.status,
                statusText: response.statusText,
                headers,
            });
        } catch (err) {
            console.warn('[SubForge] YAML override skipped:', err?.message || err);
            return response;
        }
    };
}

export const onRequest = createYamlOverrideMiddleware();
