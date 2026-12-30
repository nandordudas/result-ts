<!-- The effects and fonts of the site, at the end of the menu of the version. VitePress shows it in the bar, in the `⋯` menu and on
     the screen of a phone. -->
<script setup lang="ts">
import { computed, onMounted, reactive, useId, useTemplateRef } from 'vue'

import type { Effect } from './effects.ts'
import { choose, current, effects } from './effects.ts'

const { screenMenu } = defineProps<{
  /** Set by VitePress: on the screen of a phone the item of the list is around this component. */
  screenMenu?: boolean
  /** Set by VitePress in a menu of the bar. */
  menu?: boolean
}>()

const labels: Record<Effect, string> = {
  theme: 'Light / dark switch',
  page: 'Page change',
  cards: 'Cards',
  hero: 'Home page title',
  details: 'Details',
  text: 'Text',
  code: 'Code',
}

const groups: { title: string; choices: Effect[] }[] = [
  { title: 'Effects', choices: ['theme', 'page', 'cards', 'hero', 'details'] },
  { title: 'Fonts', choices: ['text', 'code'] },
]

const id = useId()
const root = useTemplateRef<HTMLElement>('root')

const rowOf = (effect: Effect) =>
  reactive({
    id: `${id}-${effect}`,
    label: labels[effect],
    variants: effects[effect].map(value => ({ value, text: value.charAt(0).toUpperCase() + value.slice(1) })),
    choice: computed({
      get: () => current[effect] ?? effects[effect][0],
      set: variant => choose(effect, variant),
    }),
  })

const sections = groups.map(({ title, choices }) => ({ id: `${id}-${title}`, title, rows: choices.map(rowOf) }))

// The list of a select reaches out of the menu. VitePress closes the menu when the pointer leaves it, so a choice would
// take the menu away. It still closes with Escape, or at a click somewhere else.
onMounted(() => {
  root.value?.closest('.VPFlyout .menu')?.addEventListener('pointerleave', keepOpen, { capture: true })
})

function keepOpen(event: Event): void {
  if (root.value?.contains(document.activeElement)) event.stopImmediatePropagation()
}

/** VitePress closes the menu at Escape. While a list is open, the focus is on an option, and the key is for the list. */
function closeOnlyList(event: KeyboardEvent): void {
  if (event.target instanceof HTMLOptionElement) event.stopPropagation()
}
</script>

<template>
  <component :is="screenMenu ? 'div' : 'li'" ref="root" class="effect-menu">
    <div v-for="section in sections" :key="section.id" class="section" role="group" :aria-labelledby="section.id">
      <p :id="section.id" class="title">{{ section.title }}</p>
      <div v-for="row in section.rows" :key="row.id" class="row">
        <label :for="row.id">{{ row.label }}</label>
        <select :id="row.id" v-model="row.choice" :name="row.id" @keydown.esc="closeOnlyList">
          <option v-for="{ value, text } in row.variants" :key="value" :value>{{ text }}</option>
        </select>
      </div>
    </div>
  </component>
</template>

<style scoped>
.section {
  margin: 0.75rem -0.75rem 0;
  border-top: 1px solid var(--vp-c-divider);
  padding: 0.75rem 0.75rem 0;
}

.title {
  padding: 0 0.75rem;
  font-size: 0.875rem;
  font-weight: 600;
  line-height: 2.2857143;
  color: var(--vp-c-text-2);
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  padding-inline-start: 0.75rem;
  font-size: 0.875rem;
  font-weight: 500;
  line-height: 2.2857143;
  /* The menu's own is green while the pointer is on it. */
  color: var(--vp-c-text-1);
  white-space: nowrap;
}

select {
  flex: none;
  width: 7.25rem;
  border: 1px solid transparent;
  border-radius: 0.375rem;
  padding: 0 0.5rem 0 0.75rem;
  font: inherit;
  line-height: 1.875rem;
  color: var(--vp-c-text-2);
  background-color: transparent;
  cursor: pointer;
  transition:
    color 0.25s,
    border-color 0.25s,
    background-color 0.25s;
}

.row:hover select,
select:focus-visible {
  border-color: var(--vp-c-divider);
  color: var(--vp-c-text-1);
  background-color: var(--vp-c-default-soft);
}

select:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 1px;
}

option {
  color: var(--vp-c-text-1);
  background-color: var(--vp-c-bg-elv);
}

/* On the screen of a phone, like the links above it. */
.VPNavScreen .section {
  margin: 0.625rem 0 0;
  padding: 0.625rem 0 0;
}

.VPNavScreen .title {
  padding: 0;
  font-size: 0.8125rem;
}

.VPNavScreen .row {
  padding-inline-start: 0.75rem;
  gap: 0.5rem;
  font-weight: 400;
  line-height: 2.75rem;
}

.VPNavScreen select {
  width: 9rem;
  /* Safari zooms into a smaller one. */
  font-size: 1rem;
  line-height: 2.5rem;
}

/* The list in the look of the menu, where the browser lets a page style it. Elsewhere it is the one of the system. */
@supports (appearance: base-select) {
  select,
  select::picker(select) {
    appearance: base-select;
  }

  select {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 0;
  }

  select::picker-icon {
    content: '';
    width: 0.875rem;
    height: 0.875rem;
    background-color: currentcolor;
    mask: var(--chevron) center / contain no-repeat;
    transition: rotate 0.25s;
  }

  select:open {
    border-color: var(--vp-c-divider);
    color: var(--vp-c-text-1);
    background-color: var(--vp-c-default-soft);
  }

  select:open::picker-icon {
    rotate: 180deg;
  }

  select::picker(select) {
    margin-block: 0.25rem;
    min-width: anchor-size(width);
    border: 1px solid var(--vp-c-divider);
    border-radius: 0.75rem;
    padding: 0.375rem;
    background-color: var(--vp-c-bg-elv);
    box-shadow: var(--vp-shadow-3);
  }

  option {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    min-height: 0;
    border-radius: 0.375rem;
    padding: 0 0.625rem;
    font-size: 0.875rem;
    line-height: 2rem;
    cursor: pointer;
  }

  .VPNavScreen option {
    line-height: 2.5rem;
  }

  option:is(:hover, :focus-visible) {
    outline: none;
    color: var(--vp-c-brand-1);
    background-color: var(--vp-c-default-soft);
  }

  option:checked {
    color: var(--vp-c-brand-1);
  }

  option::checkmark {
    order: 1;
    content: '';
    width: 0.875rem;
    height: 0.875rem;
    background-color: currentcolor;
    mask: var(--check) center / contain no-repeat;
  }

  @media (prefers-reduced-motion: no-preference) {
    select::picker(select) {
      opacity: 0;
      translate: 0 -0.375rem;
      transition:
        opacity 0.15s,
        translate 0.2s,
        display 0.2s,
        overlay 0.2s;
      transition-behavior: allow-discrete;
    }

    select:open::picker(select) {
      opacity: 1;
      translate: 0;

      @starting-style {
        opacity: 0;
        translate: 0 -0.375rem;
      }
    }
  }
}

.effect-menu {
  --chevron: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><path d='m6 9 6 6 6-6'/></svg>");
  --check: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'><path d='M20 6 9 17l-5-5'/></svg>");
}
</style>
