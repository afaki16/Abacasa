<template>
  <div
    class="ui-card"
    :style="{ borderRadius: radius, height: cssSize(height) }"
  >
    <slot />
  </div>
</template>

<script setup lang="ts">
/**
 * Kart (v-card karşılığı). Web tasarımında kartlar gölgesiz, ince kenarlıklı ve 16px köşelidir;
 * elevation ve border geriye uyum için kabul edilir, görünümü değiştirmez.
 * Alt parçalar global sınıflarla: .ui-card-title, .ui-card-text, .ui-card-actions
 */
const props = withDefaults(defineProps<{
  rounded?: string | boolean
  elevation?: number | string
  border?: boolean
  height?: number | string
}>(), { rounded: undefined, elevation: 0, border: false, height: undefined })

const RADII: Record<string, string> = { '0': '0', sm: '2px', lg: '8px', xl: '24px', true: '4px' }

const radius = computed(() => (props.rounded === undefined ? undefined : RADII[String(props.rounded)]))
const cssSize = (v?: number | string) => (v === undefined ? undefined : /^\d+$/.test(String(v)) ? `${v}px` : String(v))
</script>

<style scoped>
.ui-card {
  display: block;
  position: relative;
  overflow: hidden;
  overflow-wrap: break-word;
  border-radius: 16px;
  border: 1px solid var(--ab-bd);
  background: var(--ab-card);
  color: var(--ab-ink);
}
</style>
