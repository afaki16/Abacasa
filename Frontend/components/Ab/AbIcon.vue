<template>
  <Icon
    :name="iconName"
    class="ab-icon"
    :style="{ fontSize: sizeCss, width: '1em', height: '1em', color }"
    aria-hidden="true"
  />
</template>

<script setup lang="ts">
/**
 * Material Symbols Rounded ikonu (web tasarımındaki ikon ailesi).
 * name tasarımdaki adla verilir (ör. "receipt_long"); fill true ise dolu, değilse çizgi hali.
 */
const props = withDefaults(defineProps<{
  name: string
  size?: number | string
  fill?: boolean
  color?: string
}>(), { size: 20, fill: false, color: undefined })

const iconName = computed(() => {
  const base = props.name.replace(/_/g, '-')
  return `material-symbols:${base}${props.fill ? '' : '-outline'}-rounded`
})
const sizeCss = computed(() => (typeof props.size === 'number' || /^\d+$/.test(String(props.size)) ? `${props.size}px` : String(props.size)))
</script>

<style scoped>
.ab-icon {
  display: inline-block;
  flex-shrink: 0;
  vertical-align: middle;
}
</style>
