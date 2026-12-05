<template>
  <!-- Tablo altı sayfalama: sayfa başına kayıt (25/100/500), aralık ve önceki/sonraki -->
  <div v-if="total > 0" class="ab-pager">
    <span class="ab-pager__label">{{ t('dataTable.rowsPerPage') }}</span>
    <AbFilterSelect :model-value="pageSize" :options="sizeOptions" @update:model-value="(n) => emit('page-size-change', n)" />
    <span class="ab-pager__range">{{ from }}–{{ to }} / {{ total }}</span>
    <button type="button" class="ab-icon-btn" :disabled="page <= 1" :aria-label="t('dataTable.previousPage')" @click="emit('page-change', page - 1)"><AbIcon name="chevron_left" /></button>
    <button type="button" class="ab-icon-btn" :disabled="page >= pages" :aria-label="t('dataTable.nextPage')" @click="emit('page-change', page + 1)"><AbIcon name="chevron_right" /></button>
  </div>
</template>

<script setup lang="ts">
const PAGE_SIZES = [25, 100, 500]

const props = defineProps<{ page: number; pageSize: number; total: number }>()
const emit = defineEmits<{ 'page-change': [page: number]; 'page-size-change': [size: number] }>()
const { t } = useI18n()

const sizeOptions = PAGE_SIZES.map((n) => ({ value: n, title: String(n) }))
const pages = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
const from = computed(() => (props.page - 1) * props.pageSize + 1)
const to = computed(() => Math.min(props.page * props.pageSize, props.total))
</script>
