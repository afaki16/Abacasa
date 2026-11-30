<template>
  <div class="app-toast-container">
    <TransitionGroup name="app-toast">
      <div
        v-for="item in toastStore.items"
        :key="item.id"
        :class="['app-toast-item', `app-toast-${item.type}`]"
      >
        <div class="app-toast-icon">
          <Icon :name="iconMap[item.type]" class="w-5 h-5" />
        </div>

        <div class="app-toast-body">
          <!-- Tek mesajda başlık gösterilmez (tasarım: kısa şerit); başlık verilmişse ya da çok mesaj varsa görünür -->
          <span v-if="item.title || item.messages.length !== 1" class="app-toast-title">{{ item.title || t(`toast.${item.type}`) }}</span>
          <ul v-if="item.messages.length > 1" class="app-toast-messages">
            <li v-for="(msg, i) in item.messages" :key="i">{{ msg }}</li>
          </ul>
          <p v-else class="app-toast-message">{{ item.messages[0] }}</p>
        </div>

        <button class="app-toast-close" @click="toastStore.remove(item.id)">
          <Icon name="mdi:close" class="w-4 h-4" />
        </button>

        <div
          v-if="item.duration > 0"
          class="app-toast-progress"
          :style="{ animationDuration: `${item.duration}ms` }"
        />
      </div>
    </TransitionGroup>
  </div>
</template>

<script setup lang="ts">
import { useToastStore } from '~/stores/toast'

const toastStore = useToastStore()
const { t } = useI18n()

const iconMap: Record<string, string> = {
  success: 'material-symbols:check-circle-rounded',
  error: 'material-symbols:error-rounded',
  warning: 'material-symbols:warning-rounded',
  info: 'material-symbols:info-rounded',
}
</script>

<style>
/* Web tasarımı: altta ortada koyu lacivert şerit */
.app-toast-container {
  position: fixed;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  z-index: 99999;
  display: flex;
  flex-direction: column-reverse;
  align-items: center;
  gap: 10px;
  pointer-events: none;
  width: min(560px, calc(100vw - 32px));
}
.app-toast-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 100%;
  padding: 12px 12px 12px 16px;
  border-radius: 12px;
  background: #0B1F4D;
  color: #FFFFFF;
  font: 500 14px Inter, sans-serif;
  box-shadow: 0 12px 32px rgba(11, 31, 77, 0.3);
  pointer-events: auto;
  overflow: hidden;
}
.dark .app-toast-item { background: #E8ECF6; color: #0B1F4D; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5); }
.app-toast-icon { display: flex; flex: none; font-size: 20px; }
.app-toast-success .app-toast-icon { color: #6EE29A; }
.app-toast-error .app-toast-icon { color: #FF8A80; }
.app-toast-warning .app-toast-icon { color: #FFC46B; }
.app-toast-info .app-toast-icon { color: #8CC4FF; }
.dark .app-toast-success .app-toast-icon { color: #15653A; }
.dark .app-toast-error .app-toast-icon { color: #BA1A1A; }
.dark .app-toast-warning .app-toast-icon { color: #7A4A00; }
.dark .app-toast-info .app-toast-icon { color: #0A4BC0; }
.app-toast-body { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.app-toast-title { font-weight: 700; }
.app-toast-message { margin: 0; line-height: 1.4; word-break: break-word; }
.app-toast-messages { margin: 0; padding-left: 18px; line-height: 1.4; }
.app-toast-close {
  flex: none;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: inherit;
  opacity: 0.7;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.app-toast-close:hover { opacity: 1; background: rgba(255, 255, 255, 0.12); }
.dark .app-toast-close:hover { background: rgba(11, 31, 77, 0.1); }
.app-toast-progress {
  position: absolute;
  left: 0;
  bottom: 0;
  height: 2px;
  width: 100%;
  background: currentColor;
  opacity: 0.25;
  transform-origin: left;
  animation: app-toast-progress linear forwards;
}
@keyframes app-toast-progress { from { transform: scaleX(1); } to { transform: scaleX(0); } }
.app-toast-enter-active, .app-toast-leave-active { transition: all 0.25s ease; }
.app-toast-enter-from, .app-toast-leave-to { opacity: 0; transform: translateY(12px); }
</style>
