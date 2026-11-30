<template>
  <UiDialog
    :model-value="modelValue"
    :max-width="maxWidth"
    :persistent="persistent"
    content-class="modern-confirm-dialog"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <!-- Web tasarımı: başlık, açıklama, sağda Vazgeç + işlem düğmesi -->
    <div class="confirm-card">
      <h2 class="confirm-title">{{ title ?? t('common.confirmTitle') }}</h2>
      <p class="confirm-message">{{ message }}</p>
      <div class="confirm-actions">
        <button
          v-if="type === 'error' || type === 'info'"
          type="button"
          class="ab-btn ab-btn--ghost confirm-btn"
          :disabled="loading"
          @click="$emit('cancel')"
        >
          {{ cancelText ?? t('common.cancel') }}
        </button>
        <button
          type="button"
          class="ab-btn confirm-btn"
          :class="type === 'error' ? 'ab-btn--danger' : 'ab-btn--primary'"
          :disabled="loading"
          @click="$emit('confirm')"
        >
          <UiProgressCircular v-if="loading" indeterminate :size="18" :width="2" />
          {{ type === 'warning' || type === 'success' ? t('common.ok') : (confirmText ?? t('common.confirm')) }}
        </button>
      </div>
    </div>
  </UiDialog>
</template>

<script setup lang="ts">


// Props
withDefaults(defineProps<{
  modelValue: boolean
  title?: string
  message: string
  confirmText?: string
  cancelText?: string
  type?: 'info' | 'warning' | 'error' | 'success'
  maxWidth?: string | number
  persistent?: boolean
  loading?: boolean
}>(), {
  title: undefined,
  confirmText: undefined,
  cancelText: undefined,
  type: 'info',
  maxWidth: 480,
  persistent: false,
  loading: false
})

const { t } = useI18n()

// Emits
defineEmits<{
  'update:modelValue': [value: boolean]
  confirm: []
  cancel: []
}>()

</script>

<style scoped>
.confirm-card {
  width: 100%;
  box-sizing: border-box;
  background: var(--ab-card);
  color: var(--ab-ink);
  border-radius: 18px;
  padding: 22px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  box-shadow: var(--ab-shadow-dialog);
}
.confirm-title { margin: 0; font: 700 18px Inter, sans-serif; color: var(--ab-ink); }
.confirm-message { margin: 0; font: 400 15px/1.5 Inter, sans-serif; color: var(--ab-ink2); white-space: pre-line; text-wrap: pretty; }
.confirm-actions { display: flex; gap: 10px; justify-content: flex-end; padding-top: 6px; flex-wrap: wrap; }
.confirm-btn { height: 42px; padding: 0 16px; }
</style>
