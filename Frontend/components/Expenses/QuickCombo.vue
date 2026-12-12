<template>
  <div class="qc" :class="{ 'qc--invalid': invalid }">
    <input
      ref="inputRef"
      v-model="text"
      class="ab-input qc__input"
      :placeholder="placeholder"
      :aria-label="placeholder"
      :disabled="disabled"
      autocomplete="off"
      role="combobox"
      :aria-expanded="open"
      @focus="onFocus"
      @blur="onBlur"
      @input="onInput"
      @keydown="onKeydown"
    />
    <ul v-if="open && filtered.length" class="qc__menu" role="listbox">
      <li
        v-for="(item, i) in filtered"
        :key="String(item.value)"
        class="qc__item"
        :class="{ 'qc__item--active': i === active, 'qc__item--selected': item.value === modelValue }"
        role="option"
        :aria-selected="i === active"
        @mousedown.prevent="select(item)"
        @mouseenter="active = i"
      >
        {{ item.title }}
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
// Yazarak süzülen tek seçim (hızlı giriş satırı için): ↑/↓ gezinir, Enter/Tab seçer, Esc kapatır.
// Liste kapalıyken Enter "enter" olayı yayar (satır kaydı).
import { ref, computed, watch, nextTick } from 'vue'
import { filterOptions } from '~/utils/quickEntry'

type Value = number | null
interface Option { value: Value; title: string }

const props = defineProps<{
  modelValue: Value
  items: Option[]
  placeholder?: string
  invalid?: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: Value]
  enter: []
}>()

const inputRef = ref<HTMLInputElement | null>(null)
const text = ref('')
const query = ref('')
const open = ref(false)
const active = ref(0)

const selectedTitle = computed(() => props.items.find((i) => i.value === props.modelValue)?.title ?? '')
const filtered = computed(() => filterOptions(props.items, query.value))

// Dışarıdan değişen seçim (ipucu, temizleme) alanda görünsün
watch(selectedTitle, (title) => {
  if (!open.value || !query.value) text.value = title
}, { immediate: true })

const onFocus = () => {
  text.value = selectedTitle.value
  query.value = ''
  nextTick(() => inputRef.value?.select())
}

const onBlur = () => {
  open.value = false
  query.value = ''
  text.value = selectedTitle.value
}

const onInput = () => {
  query.value = text.value
  open.value = true
  active.value = 0
}

const select = (item: Option) => {
  emit('update:modelValue', item.value)
  text.value = item.title
  query.value = ''
  open.value = false
}

const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    if (!open.value) {
      open.value = true
      active.value = Math.max(0, filtered.value.findIndex((i) => i.value === props.modelValue))
      return
    }
    const n = filtered.value.length
    if (!n) return
    active.value = (active.value + (e.key === 'ArrowDown' ? 1 : -1) + n) % n
  } else if (e.key === 'Enter') {
    e.preventDefault()
    if (open.value && filtered.value[active.value]) select(filtered.value[active.value])
    else emit('enter')
  } else if (e.key === 'Tab') {
    // Yazılmış bir süzgeç varsa ilk (vurgulu) eşleşme seçilir; odak doğal olarak ilerler
    if (open.value && query.value && filtered.value[active.value]) select(filtered.value[active.value])
  } else if (e.key === 'Escape') {
    if (open.value) {
      e.preventDefault()
      open.value = false
      query.value = ''
      text.value = selectedTitle.value
    }
  }
}

const focus = () => inputRef.value?.focus()
defineExpose({ focus })
</script>

<style scoped>
.qc { position: relative; min-width: 0; }
.qc__input { height: 40px; }
.qc--invalid .qc__input { border-color: var(--ab-err); box-shadow: 0 0 0 3px var(--ab-errs); }
.qc__menu {
  position: absolute;
  z-index: 30;
  top: calc(100% + 4px);
  left: 0;
  min-width: 100%;
  max-height: 260px;
  overflow-y: auto;
  margin: 0;
  padding: 4px;
  list-style: none;
  background: var(--ab-card);
  border: 1px solid var(--ab-bd);
  border-radius: 10px;
  box-shadow: var(--ab-shadow-pop);
}
.qc__item {
  padding: 8px 10px;
  border-radius: 8px;
  font: 500 14px Inter, sans-serif;
  color: var(--ab-ink);
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.qc__item--selected { font-weight: 700; }
.qc__item--active { background: var(--ab-pris); color: var(--ab-prit); }
</style>
