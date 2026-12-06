<!-- Steps through wrapping a throwing call in a Result, animating the code with
     @shikijs/magic-move and showing the toolset the wrapped value gains. -->
<script setup lang="ts">
import { ShikiMagicMove } from '@shikijs/magic-move/vue'
import type { HighlighterCore } from 'shiki/core'
import { useData } from 'vitepress'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'

import type { Lang, Mode, Step } from './story.ts'
import { before, groups, inputs, kindOf, stories, tools } from './story.ts'

import '@shikijs/magic-move/style.css'

// Registered here, not only used in the template: oxlint's unused-imports fix cannot see
// template usage and would delete a template-only import (test/docs-theme.test.ts guards this).
defineOptions({ components: { ShikiMagicMove } })

const props = withDefaults(defineProps<{ mode?: Mode }>(), { mode: 'sync' })

const { isDark, lang: pageLang } = useData()
const lang = computed<Lang>(() => (pageLang.value.startsWith('hu') ? 'hu' : 'en'))

const ui = {
  en: {
    input: 'Input',
    prev: 'Back',
    next: 'Next',
    play: 'Play',
    pause: 'Pause',
    step: 'Step',
    of: 'of',
    pending: 'pending…',
    toolset: 'What you can do with `config`',
    before: 'Before wrapping (a raw value)',
    after: 'After wrapping (a Result)',
    hint: 'Click a tool to see it run on the current input.',
    out: 'Output',
  },
  hu: {
    input: 'Bemenet',
    prev: 'Vissza',
    next: 'Tovább',
    play: 'Lejátszás',
    pause: 'Szünet',
    step: 'Lépés',
    of: '/',
    pending: 'várakozás…',
    toolset: 'Mit tehetsz a `config`-gal',
    before: 'Becsomagolás előtt (nyers érték)',
    after: 'Becsomagolás után (Result)',
    hint: 'Kattints egy eszközre, és lefut a kiválasztott bemenettel.',
    out: 'Kimenet',
  },
}
const t = computed(() => ui[lang.value])

const steps = computed<Step[]>(() => stories[props.mode])
const index = ref(0)
const step = computed(() => steps.value[index.value]!)
const input = ref(inputs[props.mode][0]!.id)

// Run the real library for the current step and input; drop stale async answers.
const output = ref('')
let run = 0
watch(
  [step, input],
  async () => {
    const id = ++run
    const result = step.value.run(input.value)
    if (result instanceof Promise) output.value = t.value.pending
    const value = await result
    if (id === run) output.value = value
  },
  { immediate: true },
)
const kind = computed(() => (output.value === t.value.pending ? 'pending' : kindOf(output.value)))
const code = computed(() => step.value.code.replace('{{out}}', output.value))

// Highlighter: created once, in the browser only.
const highlighter = shallowRef<HighlighterCore>()
const reduced = ref(false)
onMounted(async () => {
  reduced.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // Fine-grained shiki: one language, two themes, the JS regex engine (no WASM download).
  const [{ createHighlighterCore }, { createJavaScriptRegexEngine }] = await Promise.all([
    import('shiki/core'),
    import('shiki/engine/javascript'),
  ])
  highlighter.value = await createHighlighterCore({
    themes: [import('shiki/themes/github-light.mjs'), import('shiki/themes/github-dark.mjs')],
    langs: [import('shiki/langs/typescript.mjs')],
    engine: createJavaScriptRegexEngine(),
  })
})
const options = computed(() => ({
  duration: reduced.value ? 0 : 750,
  stagger: reduced.value ? 0 : 2,
  lineNumbers: false,
}))

// Controls.
const go = (i: number) => (index.value = Math.max(0, Math.min(steps.value.length - 1, i)))
const playing = ref(false)
let timer: ReturnType<typeof setInterval> | undefined
function toggle() {
  playing.value = !playing.value
  clearInterval(timer)
  if (!playing.value) return
  if (index.value === steps.value.length - 1) go(0)
  timer = setInterval(() => {
    if (index.value === steps.value.length - 1) return toggle()
    go(index.value + 1)
  }, 3800)
}
onBeforeUnmount(() => clearInterval(timer))
function onKey(event: KeyboardEvent) {
  if (event.key === 'ArrowRight') go(index.value + 1)
  if (event.key === 'ArrowLeft') go(index.value - 1)
}

const beforeList = computed(() => before.map(item => item[lang.value]))
const toolIndex = (id: string) => steps.value.findIndex(s => s.tool?.id === id)
const grouped = computed(() =>
  Object.entries(groups).map(([id, label]) => ({ id, label, tools: tools.filter(tool => tool.group === id) })),
)

// Minimal inline markdown: `code` only.
const inline = (text: string) =>
  text.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!).replace(/`([^`]+)`/g, '<code>$1</code>')
</script>

<template>
  <section class="wrap-story" tabindex="0" @keydown="onKey">
    <header class="ws-head">
      <div class="ws-inputs" role="radiogroup" :aria-label="t.input">
        <span class="ws-label">{{ t.input }}</span>
        <button
          v-for="item in inputs[mode]"
          :key="item.id"
          type="button"
          role="radio"
          :aria-checked="input === item.id"
          :class="{ active: input === item.id }"
          @click="input = item.id"
        >
          {{ item.label[lang] }}
        </button>
      </div>
      <div class="ws-controls">
        <button type="button" :disabled="index === 0" @click="go(index - 1)">← {{ t.prev }}</button>
        <button type="button" @click="toggle">{{ playing ? t.pause : t.play }}</button>
        <button type="button" :disabled="index === steps.length - 1" @click="go(index + 1)">{{ t.next }} →</button>
      </div>
    </header>

    <nav class="ws-dots" :aria-label="t.step">
      <button
        v-for="(s, i) in steps"
        :key="i"
        type="button"
        :class="{ active: i === index, tool: s.tool, wrapped: s.wrapped }"
        :aria-label="`${t.step} ${i + 1}: ${s.title[lang]}`"
        :aria-current="i === index ? 'step' : undefined"
        @click="go(i)"
      />
    </nav>

    <div class="ws-caption" aria-live="polite">
      <h3>
        <span class="ws-count">{{ index + 1 }} {{ t.of }} {{ steps.length }}</span>
        <span v-html="inline(step.title[lang])" />
      </h3>
      <p v-html="inline(step.text[lang])" />
    </div>

    <div class="ws-body">
      <div class="ws-code">
        <ClientOnly>
          <ShikiMagicMove
            v-if="highlighter"
            :highlighter="highlighter"
            lang="typescript"
            :theme="isDark ? 'github-dark' : 'github-light'"
            :code="code"
            :options="options"
          />
          <pre v-else class="ws-fallback">{{ code }}</pre>
        </ClientOnly>
      </div>

      <div class="ws-box" :class="kind">
        <span class="ws-box-label">{{ t.out }}</span>
        <Transition name="ws-pop" mode="out-in">
          <div :key="output" class="ws-box-value">
            <span v-if="kind === 'ok'" class="tag">Ok</span>
            <span v-else-if="kind === 'err'" class="tag">Err</span>
            <span v-else-if="kind === 'throws'" class="tag">💥</span>
            <code>{{ output }}</code>
          </div>
        </Transition>
      </div>
    </div>

    <div class="ws-toolset">
      <h4 v-html="inline(t.toolset)" />
      <Transition name="ws-fade" mode="out-in">
        <div v-if="!step.wrapped" key="before" class="ws-before">
          <p class="ws-sub">{{ t.before }}</p>
          <ul>
            <li v-for="(item, i) in beforeList" :key="i" v-html="inline(item)" />
          </ul>
        </div>
        <div v-else key="after" class="ws-after">
          <p class="ws-sub">{{ t.after }} · {{ t.hint }}</p>
          <div class="ws-groups">
            <div v-for="(group, g) in grouped" :key="group.id" class="ws-group" :style="{ '--d': `${g * 90}ms` }">
              <span class="ws-group-label">{{ group.label[lang] }}</span>
              <button
                v-for="tool in group.tools"
                :key="tool.id"
                type="button"
                class="ws-tool"
                :class="{ active: step.tool?.id === tool.id }"
                :title="tool.says[lang]"
                @click="go(toolIndex(tool.id))"
              >
                <code>{{ tool.name }}</code>
              </button>
            </div>
          </div>
        </div>
      </Transition>
    </div>
  </section>
</template>

<style scoped>
.wrap-story {
  --ok: #10b981;
  --err: #f43f5e;
  margin: 1.5rem 0;
  padding: 1rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 14px;
  background: var(--vp-c-bg-soft);
  outline: none;
}

.wrap-story:focus-visible {
  box-shadow: 0 0 0 2px var(--vp-c-brand-1);
}

button {
  padding: 0.25rem 0.7rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 999px;
  background: var(--vp-c-bg);
  font-size: 0.85rem;
  transition:
    border-color 0.2s,
    background-color 0.2s,
    color 0.2s;
}

button:hover:not(:disabled) {
  border-color: var(--vp-c-brand-1);
}

button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

button.active {
  border-color: var(--vp-c-brand-1);
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
}

.ws-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.6rem;
}

.ws-inputs,
.ws-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
}

.ws-label,
.ws-sub,
.ws-box-label,
.ws-group-label {
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--vp-c-text-3);
}

.ws-dots {
  display: flex;
  gap: 0.35rem;
  margin: 0.9rem 0 0.2rem;
}

.ws-dots button {
  flex: 1;
  height: 6px;
  padding: 0;
  border: 0;
  border-radius: 3px;
  background: var(--vp-c-divider);
}

.ws-dots button.wrapped {
  background: color-mix(in srgb, var(--ok) 35%, var(--vp-c-divider));
}

.ws-dots button.active {
  background: var(--vp-c-brand-1);
}

.ws-caption h3 {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
  margin: 0.8rem 0 0.3rem;
  padding: 0;
  border: 0;
  font-size: 1.1rem;
}

.ws-count {
  font-size: 0.75rem;
  color: var(--vp-c-text-3);
  white-space: nowrap;
}

.ws-caption p {
  margin: 0 0 0.8rem;
  min-height: 3.2em;
  color: var(--vp-c-text-2);
}

.ws-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.6rem;
}

.ws-code {
  min-height: 17rem;
  overflow-x: auto;
  padding: 0.9rem 1rem;
  border-radius: 10px;
  background: var(--vp-code-block-bg);
  font-family: var(--vp-font-family-mono);
  font-size: 0.8rem;
  line-height: 1.6;
}

.ws-code :deep(.shiki-magic-move-container) {
  background: transparent !important;
}

@media (max-width: 640px) {
  .ws-code {
    padding: 0.7rem;
    font-size: 0.72rem;
  }
}

.ws-fallback {
  margin: 0;
  white-space: pre;
}

.ws-box {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  min-height: 3.2rem;
  padding: 0.5rem 0.8rem;
  border: 2px dashed var(--vp-c-divider);
  border-radius: 10px;
  transition:
    border-color 0.4s,
    background-color 0.4s;
}

.ws-box.ok {
  border-style: solid;
  border-color: var(--ok);
  background: color-mix(in srgb, var(--ok) 10%, transparent);
}

.ws-box.err,
.ws-box.throws {
  border-style: solid;
  border-color: var(--err);
  background: color-mix(in srgb, var(--err) 10%, transparent);
}

.ws-box.throws {
  border-style: dashed;
}

.ws-box.pending {
  animation: ws-pulse 1s ease-in-out infinite;
}

.ws-box-value {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  word-break: break-word;
}

.ws-box-value code {
  font-size: 0.82rem;
}

.tag {
  padding: 0.05rem 0.5rem;
  border-radius: 6px;
  font-size: 0.75rem;
  font-weight: 700;
  color: white;
  background: var(--vp-c-text-3);
}

.ok .tag {
  background: var(--ok);
}

.err .tag {
  background: var(--err);
}

.throws .tag {
  background: transparent;
}

.ws-toolset {
  margin-top: 1rem;
  padding-top: 0.8rem;
  border-top: 1px solid var(--vp-c-divider);
}

.ws-toolset h4 {
  margin: 0 0 0.3rem;
  font-size: 0.95rem;
}

.ws-sub {
  margin: 0 0 0.6rem;
  text-transform: none;
  letter-spacing: 0;
}

.ws-before ul {
  margin: 0;
  padding-left: 1.2rem;
  color: var(--vp-c-text-2);
}

.ws-groups {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 0.6rem;
}

.ws-group {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.35rem;
  padding: 0.6rem;
  border-radius: 10px;
  background: var(--vp-c-bg);
  animation: ws-rise 0.45s var(--d) both ease-out;
}

.ws-tool {
  border-radius: 6px;
}

.ws-tool code {
  background: none;
  padding: 0;
  font-size: 0.82rem;
}

.ws-pop-enter-active,
.ws-pop-leave-active,
.ws-fade-enter-active,
.ws-fade-leave-active {
  transition:
    opacity 0.25s,
    transform 0.25s;
}

.ws-pop-enter-from {
  opacity: 0;
  transform: scale(0.9);
}

.ws-pop-leave-to,
.ws-fade-enter-from,
.ws-fade-leave-to {
  opacity: 0;
}

@keyframes ws-rise {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
}

@keyframes ws-pulse {
  50% {
    opacity: 0.55;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ws-group,
  .ws-box.pending {
    animation: none;
  }
}
</style>
