<template>
  <UiForm ref="form" v-model="isValid" @submit="$emit('submit', formData)" :class="formClass">
    <div class="auth-grid2">
      <div class="input-group">
        <BaseTextBox
          v-model="formData.firstName"
          :label="t('auth.firstNameLabel')"
          :rules="[rules.required, rules.minLength(2)]"
          type="text"
          required
          min-length="2"
          :disabled="loading"
          :class="inputClass"
        />
      </div>
      <div class="input-group">
        <BaseTextBox
          v-model="formData.lastName"
          :label="t('auth.lastNameLabel')"
          :rules="[rules.required, rules.minLength(2)]"
          type="text"
          required
          min-length="2"
          :disabled="loading"
          :class="inputClass"
        />
      </div>
    </div>

    <div class="input-group">
      <BaseTextBox
        v-model="formData.email"
        :label="t('auth.email')"
        type="email"
        :rules="[rules.required, rules.email]"
        required
        :disabled="loading || !!inviteEmail"
        :class="inputClass"
        @focusout="checkAvailability('email')"
      />
      <p v-if="takenMessage.email" class="availability-error">{{ takenMessage.email }}</p>
    </div>
    <!-- Davet modunda hane açılmaz; alan gizlenir -->
    <div v-if="!inviteEmail" class="input-group">
      <BaseTextBox
        v-model="formData.householdName"
        :label="t('household.nameLabel')"
        :placeholder="t('auth.register.householdPlaceholder')"
        type="text"
        :rules="[rules.required, householdNameMax]"
        required
        :disabled="loading"
        :class="inputClass"
      />
    </div>

    <div class="input-group">
      <BaseTextBox
        v-model="formData.phoneNumber"
        :label="t('auth.phoneLabel')"
        type="tel"
        :rules="[rules.phone]"
        :disabled="loading"
        hint="0555 111 22 33"
        :class="inputClass"
        @focusout="checkAvailability('phoneNumber')"
      />
      <p v-if="takenMessage.phoneNumber" class="availability-error">{{ takenMessage.phoneNumber }}</p>
    </div>

    <div class="input-group">
        <BaseTextBox
          v-model="formData.password"
          :label="t('auth.password')"
          type="password"
          :rules="[rules.password]"
          required
          min-length="8"
          require-uppercase
          require-lowercase
          require-number
          require-special-character
          :disabled="loading"
          :class="inputClass"
        />
    </div>

    <div class="input-group">
      <BaseTextBox
        v-model="formData.confirmPassword"
        :label="t('auth.confirmPasswordLabel')"
        type="password"
        :rules="[rules.required, rules.confirmPassword(formData.password)]"
        required
        :disabled="loading"
        :class="inputClass"
      />
    </div>

    <slot name="terms" />

    <button type="submit" class="auth-submit" :class="submitButtonClass" :disabled="!isValid || loading || canSubmit === false">
      <Icon v-if="loading" name="mdi:loading" class="animate-spin" />
      <slot v-else name="submit-text">{{ t('auth.createAccountTitle') }}</slot>
    </button>
  </UiForm>
</template>

<script setup lang="ts">
import type { RegisterRequest } from '~/types'
import BaseTextBox from '~/components/UI/BaseTextBox.vue'

// Props & Emits
const props = defineProps<{
  loading?: boolean
  config?: any
  formClass?: string
  inputClass?: string
  submitButtonColor?: string
  submitButtonClass?: string
  /** false iken gönder düğmesi kapalı (ör. zorunlu onaylar işaretlenmedi) */
  canSubmit?: boolean
  /** Davet modu: e-posta bu adrese kilitlenir, hane adı alanı gizlenir */
  inviteEmail?: string | null
}>()

const emit = defineEmits<{
  submit: [data: RegisterRequest]
}>()

// Composables
const { t } = useI18n()
const { validationRules: rules } = useValidators()

// Reactive data
const form = ref()
const isValid = ref(false)

const formData = reactive<RegisterRequest>({
  firstName: '',
  lastName: '',
  email: '',
  password: '',
  confirmPassword: '',
  phoneNumber: '',
  householdName: ''
})

const householdNameMax = (v: string) => (v ?? '').trim().length <= 100 || t('household.nameMax')

// Davet modunda e-posta davetteki adrestir
watch(
  () => props.inviteEmail,
  (email) => {
    if (email) formData.email = email
  },
  { immediate: true }
)

// Alan terk edilince e-posta/telefonun daha önce kayıtlı olup olmadığı kontrol edilir.
// Yalnızca bilgilendirme: rate limit'e takılınca veya hata olursa sessizce geçilir,
// kayıt gönderildiğinde backend aynı kontrolü yine yapar.
type AvailabilityField = 'email' | 'phoneNumber'
const { checkRegisterAvailability } = useAuth()
const takenMessage = reactive<Record<AvailabilityField, string>>({ email: '', phoneNumber: '' })
const lastChecked: Record<AvailabilityField, string> = { email: '', phoneNumber: '' }

const checkAvailability = async (field: AvailabilityField) => {
  // Davet modunda e-posta davetteki adrese kilitli; kontrol gereksiz
  if (field === 'email' && props.inviteEmail) return
  const value = (formData[field] ?? '').trim()
  const formatRule = field === 'email' ? rules.email : rules.phone
  if (!value || formatRule(value) !== true || value === lastChecked[field]) return

  lastChecked[field] = value
  try {
    const result = await checkRegisterAvailability({ [field]: value })
    // Kullanıcı istek sürerken değeri değiştirdiyse eski cevabı gösterme
    if ((formData[field] ?? '').trim() !== value) return
    const availability = result?.data?.[field]
    takenMessage[field] = availability && !availability.isAvailable ? (availability.reason ?? '') : ''
  } catch {
    lastChecked[field] = ''
  }
}

// Değer değişince eski "kayıtlı" uyarısını kaldır
watch(() => formData.email, (value) => {
  if ((value ?? '').trim() !== lastChecked.email) takenMessage.email = ''
})
watch(() => formData.phoneNumber, (value) => {
  if ((value ?? '').trim() !== lastChecked.phoneNumber) takenMessage.phoneNumber = ''
})

// Methods
const validateForm = () => {
  return form.value?.validate()
}

const reset = () => {
  form.value?.reset()
  Object.assign(formData, {
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    phoneNumber: '',
    householdName: ''
  })
}


// Expose methods
defineExpose({
  validateForm,
  reset,
  formData
})
</script>

<style scoped>
.input-group { margin-bottom: 14px; }
.auth-grid2 .input-group { margin-bottom: 0; }
.auth-grid2 { margin-bottom: 14px; }
.availability-error { margin: 4px 0 0; font: 500 12px Inter, sans-serif; color: var(--ab-err); }
</style>
