<script setup>
    // Fork addition: ClashParty-style YAML override card.
    // Mirrors DnsOverrideCard.vue structure for consistent styling.
    import { computed, ref } from 'vue';
    import { useI18n } from '@/i18n/index.js';
    import yaml from 'js-yaml';

    const { locale } = useI18n();

    // Fork-local strings: kept here instead of src/i18n/messages.js so syncing
    // upstream never conflicts on the shared message catalog.
    const MESSAGES = {
        'zh-CN': {
            title: 'YAML 覆写（Clash）',
            desc: '用 ClashParty 风格的深度合并补丁定制最终 Clash 配置',
            active: '已启用',
            label: '覆写 YAML',
            placeholder:
                '# 只写你想改的部分，没写的 key 完全不受影响\n# 普通 key：对象递归合并，简单值直接覆盖\ndns:\n  enable: true\n  nameserver:\n    - https://dns.alidns.com/dns-query\n\n# 数组默认整体替换，用 + 前缀/后缀做前后追加（不影响原有规则）\n+rules:\n  - DOMAIN,example.com,DIRECT\nrules+:\n  - DOMAIN,append.com,PROXY\n\n# 用 ! 强制整体替换某个对象（不合并）\ndns!:\n  enable: false',
            hint: '深度合并：只动你写了的 key，MiSub 生成的 proxy-groups / rules 等原样保留。数组用 +rules: 前插、rules+: 追加；直接写 rules: 会整体替换；key 后加 ! 强制替换整个对象。留空则不生效。',
            invalidYaml: 'YAML 格式错误，请检查缩进和冒号语法。',
            invalidObject: '覆写内容必须是一个对象，不能是数组。',
        },
        'en-US': {
            title: 'YAML Override (Clash)',
            desc: 'Patch the final Clash config with ClashParty-style deep merge',
            active: 'Active',
            label: 'Override YAML',
            placeholder:
                '# Only write what you want to change; untouched keys stay as-is\n# Plain keys: objects merge recursively, scalars overwrite\ndns:\n  enable: true\n\n# Arrays are replaced by default; use + prefix/suffix to prepend/append\n+rules:\n  - DOMAIN,example.com,DIRECT\n\n# Suffix a key with ! to force-replace the whole object\ndns!:\n  enable: false',
            hint: 'Deep merge: only the keys you write are touched; MiSub-generated proxy-groups / rules stay intact. Use +rules: to prepend, rules+: to append; a plain rules: key replaces the whole array; suffix ! to force-replace an object. Leave empty to disable.',
            invalidYaml: 'Invalid YAML format. Please check indentation and colon syntax.',
            invalidObject: 'Override content must be an object, not an array.',
        },
    };
    const t = (key) => (MESSAGES[locale.value] || MESSAGES['zh-CN'])[key];

    const props = defineProps({
        settings: {
            type: Object,
            required: true,
        },
    });

    const inputValue = computed({
        get() {
            return props.settings.clashOverrideYaml || '';
        },
        set(value) {
            props.settings.clashOverrideYaml = value;
        },
    });

    const yamlError = ref('');

    function validateInput() {
        const raw = inputValue.value.trim();
        if (!raw) {
            yamlError.value = '';
            return;
        }
        try {
            const parsed = yaml.load(raw);
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                yamlError.value = t('invalidObject');
            } else {
                yamlError.value = '';
            }
        } catch {
            yamlError.value = t('invalidYaml');
        }
    }

    const hasValue = computed(() => inputValue.value.trim().length > 0);
</script>

<template>
    <div
        class="rounded-xl border border-gray-100/80 bg-white/90 p-6 shadow-xs dark:border-white/10 dark:bg-gray-900/70 space-y-4"
    >
        <div class="flex items-center justify-between gap-4">
            <div class="flex items-center gap-3">
                <div
                    class="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 dark:bg-violet-500/10"
                >
                    <svg
                        xmlns="http://www.w3.org/2000/svg"
                        class="h-5 w-5 text-violet-600 dark:text-violet-400"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                        stroke-width="2"
                    >
                        <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            d="M11 4H6a2 2 0 00-2 2v14a2 2 0 002 2h12a2 2 0 002-2v-5m-3 0l3 3m0 0l3-3m-3 3V10"
                        />
                    </svg>
                </div>
                <div>
                    <h3 class="text-base font-semibold text-gray-900 dark:text-white">
                        {{ t('title') }}
                    </h3>
                    <p class="text-xs text-gray-500 dark:text-gray-400">
                        {{ t('desc') }}
                    </p>
                </div>
            </div>
            <span
                v-if="hasValue"
                class="inline-flex items-center rounded-full bg-violet-50 px-2.5 py-0.5 text-[10px] font-semibold text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"
            >
                {{ t('active') }}
            </span>
        </div>

        <div>
            <label
                class="mb-1.5 block text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400"
            >
                {{ t('label') }}
            </label>
            <textarea
                v-model="inputValue"
                rows="20"
                spellcheck="false"
                :placeholder="t('placeholder')"
                class="block w-full rounded-lg border bg-white px-4 py-3 font-mono text-xs leading-relaxed text-gray-900 shadow-sm transition-colors duration-200 focus:border-violet-500 focus-visible:ring-violet-500 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100"
                :class="
                    yamlError
                        ? 'border-red-300 focus:border-red-500 focus-visible:ring-red-500 dark:border-red-500/50'
                        : 'border-gray-200 dark:border-gray-700'
                "
                @blur="validateInput"
            />
            <p v-if="yamlError" class="mt-2 text-xs text-red-600 dark:text-red-400">
                {{ yamlError }}
            </p>
            <p v-else class="mt-2 text-[10px] leading-relaxed text-gray-500 dark:text-gray-400">
                {{ t('hint') }}
            </p>
        </div>
    </div>
</template>
