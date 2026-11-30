<template>
  <Teleport to="body">
    <Transition name="drawer">
      <div v-if="modelValue" class="drawer-overlay">
        <div 
          class="drawer-container" 
          :style="{ width: isFullscreen ? '100vw' : drawerWidth + 'px' }"
          :class="{ 'fullscreen': isFullscreen, 'resizing': isResizingActive }"
          @click.stop
        >
          <!-- Resize Handle with Dots -->
          <div 
            v-if="!isFullscreen"
            class="resize-handle"
            @mousedown="startResize"
          >
            <div class="resize-dots">
              <span class="dot"></span>
              <span class="dot"></span>
              <span class="dot"></span>
              <span class="dot"></span>
              <span class="dot"></span>
              <span class="dot"></span>
            </div>
          </div>

          <!-- DEFAULT VARIANT -->
          <template v-if="variant === 'default'">
            <div class="drawer-header">
              <h2 class="drawer-title">
                <UiIcon :icon="icon" v-if="icon" :size="24" class="mr-2" />
                {{ title }}
              </h2>
              <div class="drawer-actions">
                <UiBtn
                  :icon="isFullscreen ? 'mdi-fullscreen-exit' : 'mdi-fullscreen'"
                  variant="text"
                  size="small"
                  @click="toggleFullscreen"
                  class="mr-2 drawer-fullscreen-btn"
                ></UiBtn>
                <UiBtn
                  icon="mdi-close"
                  variant="text"
                  size="small"
                  @click="$emit('update:modelValue', false)"
                ></UiBtn>
              </div>
            </div>

            <hr class="ui-divider" />
          </template>

          <!-- Web tasarımı: sade başlık (ad, isteğe bağlı alt başlık, kapat) -->
          <template v-else>
            <div class="drawer-header-modern">
              <div class="drawer-header-modern__text">
                <h2 class="drawer-header-modern__title">{{ title }}</h2>
                <p v-if="subtitle" class="drawer-header-modern__subtitle">{{ subtitle }}</p>
              </div>
              <button
                type="button"
                class="drawer-header-modern__action-btn"
                :title="t('common.close')"
                @click="$emit('update:modelValue', false)"
              >
                <AbIcon name="close" :size="22" />
              </button>
            </div>
          </template>

          <div class="drawer-content">
            <slot></slot>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup>
import { ref, onMounted, onUnmounted, watch } from 'vue'

const { t } = useI18n()

const props = defineProps({
  modelValue: {
    type: Boolean,
    required: true
  },
  title: {
    type: String,
    required: true
  },
  icon: {
    type: String,
    default: ''
  },
  defaultWidth: {
    type: Number,
    default: 600
  },
  minWidth: {
    type: Number,
    default: 400
  },
  subtitle: {
    type: String,
    default: ''
  },
  variant: {
    type: String,
    default: 'modern'
  }
})

const emit = defineEmits(['update:modelValue'])

// Tasarımdaki çekmece 460px; geniş formlar sürükleyerek büyütülebilir
const DESIGN_WIDTH = 520
const drawerWidth = ref(Math.min(props.defaultWidth, DESIGN_WIDTH))
const isFullscreen = ref(false)
const previousWidth = ref(Math.min(props.defaultWidth, DESIGN_WIDTH))
const isResizingActive = ref(false)
const maxDrawerWidth = typeof window !== 'undefined' ? window.innerWidth * 0.9 : 1200

let isResizing = false
let startX = 0
let startWidth = 0

const toggleFullscreen = () => {
  if (!isFullscreen.value) {
    previousWidth.value = drawerWidth.value
    isFullscreen.value = true
  } else {
    isFullscreen.value = false
    drawerWidth.value = previousWidth.value
  }
}

const startResize = (e) => {
  isResizing = true
  isResizingActive.value = true
  startX = e.clientX
  startWidth = drawerWidth.value
  document.body.style.cursor = 'ew-resize'
  document.body.style.userSelect = 'none'
  
  document.addEventListener('mousemove', handleResize)
  document.addEventListener('mouseup', stopResize)
}

const handleResize = (e) => {
  if (!isResizing) return
  
  const diff = startX - e.clientX
  let newWidth = startWidth + diff
  
  newWidth = Math.max(props.minWidth, Math.min(newWidth, maxDrawerWidth))
  drawerWidth.value = newWidth
}

const stopResize = () => {
  isResizing = false
  isResizingActive.value = false
  document.body.style.cursor = ''
  document.body.style.userSelect = ''
  
  document.removeEventListener('mousemove', handleResize)
  document.removeEventListener('mouseup', stopResize)
}

const handleKeyDown = (e) => {
  if ((e.key === 'Escape' || e.keyCode === 27) && props.modelValue) {
    e.preventDefault()
    if (isFullscreen.value) {
      toggleFullscreen()
    } else {
      emit('update:modelValue', false)
    }
  }
}

watch(() => props.modelValue, (newValue) => {
  if (!newValue) {
    isFullscreen.value = false
  }
})

onMounted(() => {
  if (import.meta.client) {
    document.addEventListener('keydown', handleKeyDown)
  }
})

onUnmounted(() => {
  if (import.meta.client) {
    document.removeEventListener('mousemove', handleResize)
    document.removeEventListener('mouseup', stopResize)
    document.removeEventListener('keydown', handleKeyDown)
  }
})
</script>

<style scoped>
.drawer-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: var(--ab-scrim);
  z-index: 1500;
  display: flex;
  justify-content: flex-end;
}

.drawer-container {
  max-width: 90vw;
  min-width: min(400px, 100vw);
  height: 100vh;
  background: var(--ab-card);
  color: var(--ab-ink);
  box-shadow: -16px 0 40px rgba(11, 31, 77, 0.18);
  display: flex;
  flex-direction: column;
  position: relative;
  transition: width 0.3s ease;
}

.drawer-container.resizing {
  transition: none;
}

.drawer-container.fullscreen {
  max-width: 100vw;
  min-width: 100vw;
  box-shadow: none;
}

.resize-handle {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 10px;
  cursor: ew-resize;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.2s ease;
}

.resize-handle:hover {
  background: rgb(var(--color-on-surface) / 0.04);
}

.resize-dots {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 3px;
  padding: 2px;
}

.dot {
  width: 3px;
  height: 3px;
  background: rgb(var(--color-on-surface-variant) / 0.6);
  border-radius: 50%;
  transition: all 0.2s ease;
}

.resize-handle:hover .dot {
  background: rgb(var(--color-on-surface-variant));
  transform: scale(1.2);
}

.resize-handle:active .dot {
  background: rgb(var(--color-primary));
}

.drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 20px 24px;
  background: rgb(var(--color-surface-container-low));
  color: rgb(var(--color-on-surface));
  flex-shrink: 0;
}

.drawer-title {
  display: flex;
  align-items: center;
  font-size: 1.25rem;
  font-weight: 600;
  margin: 0;
  color: rgb(var(--color-on-surface));
}

.drawer-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.drawer-content {
  flex: 1;
  padding: 18px 20px;
  overflow-y: auto;
}

.drawer-content::-webkit-scrollbar {
  width: 8px;
}

.drawer-content::-webkit-scrollbar-track {
  background: rgb(var(--color-surface-container-low));
}

.drawer-content::-webkit-scrollbar-thumb {
  background: rgb(var(--color-on-surface-variant) / 0.4);
  border-radius: 4px;
}

.drawer-content::-webkit-scrollbar-thumb:hover {
  background: rgb(var(--color-on-surface-variant) / 0.6);
}

.drawer-enter-active,
.drawer-leave-active {
  transition: opacity 0.3s ease;
}

.drawer-enter-active .drawer-container,
.drawer-leave-active .drawer-container {
  transition: transform 0.3s ease;
}

.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
}

.drawer-enter-from .drawer-container {
  transform: translateX(100%);
}

.drawer-leave-to .drawer-container {
  transform: translateX(100%);
}

/* Web tasarımı başlığı */
.drawer-header-modern {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  border-bottom: 1px solid var(--ab-bd);
  flex-shrink: 0;
}
.drawer-header-modern__text { flex: 1; min-width: 0; }
.drawer-header-modern__title { margin: 0; font: 700 19px Inter, sans-serif; color: var(--ab-ink); }
.drawer-header-modern__subtitle { margin: 2px 0 0; font: 500 13px Inter, sans-serif; color: var(--ab-ink2); }
.drawer-header-modern__action-btn {
  width: 38px;
  height: 38px;
  border: none;
  border-radius: 10px;
  background: transparent;
  color: var(--ab-ink);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex: none;
}
.drawer-header-modern__action-btn:hover { background: var(--ab-hov); }

/* Telefonda pencere tam ekran: büyüt/küçült düğmesi gereksiz */
@media (max-width: 640px) {
  .drawer-fullscreen-btn { display: none !important; }
  /* Pencere ekranı tam kaplar; 400px alt sınır dar telefonda sol kenarı ekran dışına itmesin */
  .drawer-container { width: 100vw !important; min-width: 0; max-width: 100vw; }
  .resize-handle { display: none; }
}
</style>
