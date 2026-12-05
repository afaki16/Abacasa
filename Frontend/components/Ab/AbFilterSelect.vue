<template>
  <!-- Filtre seçicisi: "Kategori [Tümü ▾]". Native <select> yerine tasarıma uygun açılır menü. -->
  <UiMenu location="bottom start" :min-width="180" max-height="320">
    <template #activator="{ props: menuProps }">
      <button type="button" class="ab-filter ab-filter-select" v-bind="{ ...$attrs, ...menuProps }" :aria-label="label || selectedTitle">
        <span v-if="label" class="ab-filter-select__label">{{ label }}</span>
        <span class="ab-filter-select__value">{{ selectedTitle }}</span>
        <AbIcon name="expand_more" fill :size="18" />
      </button>
    </template>
    <div class="ab-menu" role="listbox">
      <button
        v-for="o in allOptions"
        :key="String(o.value)"
        type="button"
        role="option"
        class="ab-menu__item"
        :class="{ 'ab-menu__item--on': o.value === modelValue }"
        :aria-selected="o.value === modelValue"
        @click="emit('update:modelValue', o.value)"
      >
        {{ o.title }}
        <AbIcon v-if="o.value === modelValue" name="check" fill :size="18" class="ab-menu__check" />
      </button>
    </div>
  </UiMenu>
</template>

<script setup lang="ts" generic="T extends string | number | null">
// allLabel verilirse başa değeri null olan "Tümü" seçeneği eklenir.
// UiMenu kök öğe üretmediği için class vb. öznitelikler tetikleyici düğmeye verilir.
defineOptions({ inheritAttrs: false })

const props = defineProps<{
  modelValue: T
  options: { value: T; title: string }[]
  label?: string
  allLabel?: string
}>()

const emit = defineEmits<{ 'update:modelValue': [value: T] }>()

const allOptions = computed(() =>
  props.allLabel ? [{ value: null as T, title: props.allLabel }, ...props.options] : props.options
)
const selectedTitle = computed(() => allOptions.value.find((o) => o.value === props.modelValue)?.title ?? props.allLabel ?? '')
</script>
