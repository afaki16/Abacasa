<template>
  <AuthShell>
    <div class="auth-legacy">
      <div v-if="state === 'loading'" class="state-block">
        <UiProgressCircular indeterminate :size="56" :width="4" />
        <h2 class="title">{{ $t('auth.verify.inProgress') }}</h2>
        <p class="subtitle">{{ $t('auth.pleaseWait') }}</p>
      </div>

      <div v-else-if="state === 'success'" class="state-block">
        <UiIcon icon="mdi-check-circle-outline" :size="72" color="success" />
        <h2 class="title">{{ $t('auth.verify.done') }}</h2>
        <p class="subtitle">{{ $t('auth.verify.canSignIn') }}</p>
        <UiBtn
         
          variant="outlined"
          size="large"
          class="action-btn"
          @click="goToLogin"
        >
          {{ $t('auth.goToLogin') }}
        </UiBtn>
      </div>

      <div v-else class="state-block">
        <UiIcon icon="mdi-alert-circle-outline" :size="72" color="error" />
        <h2 class="title">{{ $t('auth.linkInvalid') }}</h2>
        <p class="subtitle">{{ errorMessage }}</p>

        <div class="actions-row">
          <UiBtn
           
            variant="outlined"
            size="large"
            class="action-btn"
            :loading="resending"
            :disabled="!email"
            @click="onResend"
          >
            {{ $t('auth.resendAgain') }}
          </UiBtn>
          <UiBtn
           
            variant="text"
            size="large"
            class="action-btn"
            @click="goToLogin"
          >
            {{ $t('auth.loginPage') }}
          </UiBtn>
        </div>
      </div>
    </div>
  </AuthShell>
</template>

<script setup lang="ts">
import { parseApiErrorMessages } from '~/utils/apiError'

definePageMeta({
  layout: false
})

const route = useRoute()
const router = useRouter()
const auth = useAuth()
const toast = useToast()
const { t } = useI18n()

const state = ref<'loading' | 'success' | 'error'>('loading')
const errorMessage = ref(t('auth.verify.linkExpired'))
const resending = ref(false)

const email = computed(() => (route.query.email as string) || '')
const token = computed(() => (route.query.token as string) || '')

const goToLogin = () => router.push('/')

const onResend = async () => {
  if (!email.value) return
  resending.value = true
  try {
    await auth.resendVerification(email.value)
    toast.success(t('auth.verify.resent'))
  } catch (error) {
    const messages = parseApiErrorMessages(error)
    toast.error(messages[0] || t('auth.requestFailed'))
  } finally {
    resending.value = false
  }
}

onMounted(async () => {
  if (!email.value || !token.value) {
    state.value = 'error'
    errorMessage.value = t('auth.linkMalformed')
    return
  }

  try {
    const response = await auth.verifyEmail(email.value, token.value)
    if (response?.success || response?.isSuccess) {
      state.value = 'success'
    } else {
      state.value = 'error'
      const messages = parseApiErrorMessages({ data: response })
      errorMessage.value = messages[0] || errorMessage.value
    }
  } catch (error) {
    state.value = 'error'
    const messages = parseApiErrorMessages(error)
    errorMessage.value = messages[0] || errorMessage.value
  }
})

useHead({
  title: computed(() => t('auth.pageTitleVerifyEmail'))
})
</script>

