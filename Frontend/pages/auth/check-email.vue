<template>
  <AuthShell>
    <div class="auth-legacy">
      <UiIcon icon="mdi-email-fast-outline" :size="80" class="email-icon" />

      <h1 class="title">{{ $t('auth.checkEmail.title') }}</h1>
      <p v-if="email" class="subtitle">
        <i18n-t keypath="auth.checkEmail.sentTo" tag="span" scope="global">
          <template #email><strong>{{ email }}</strong></template>
        </i18n-t>
      </p>
      <p v-else class="subtitle">
        {{ $t('auth.checkEmail.sent') }}
      </p>

      <p class="hint">
        <i18n-t keypath="auth.checkEmail.spamHint" tag="span" scope="global">
          <template #spam><strong>{{ $t('auth.checkEmail.spam') }}</strong></template>
        </i18n-t>
      </p>

      <div class="actions">
        <UiBtn
         
          variant="outlined"
          size="large"
          class="action-btn"
          :loading="resending"
          :disabled="!email"
          @click="onResend"
          prepend-icon="mdi-email-sync-outline"
        >
          {{ $t('auth.resendAgain') }}
        </UiBtn>

        <UiBtn
          variant="text"
         
          class="link-btn"
          @click="goToLogin"
        >
          {{ $t('auth.backToLoginLower') }}
        </UiBtn>
      </div>
    </div>
  </AuthShell>
</template>

<script setup lang="ts">
import { parseApiErrorMessages } from '~/utils/apiError'

definePageMeta({
  layout: false,
  middleware: 'guest'
})

const route = useRoute()
const router = useRouter()
const auth = useAuth()
const toast = useToast()
const { t } = useI18n()

const email = computed(() => (route.query.email as string) || '')
const resending = ref(false)

const goToLogin = () => router.push('/')

const onResend = async () => {
  if (!email.value) return
  resending.value = true
  try {
    await auth.resendVerification(email.value)
    toast.success(t('auth.verificationResent'))
  } catch (error) {
    const messages = parseApiErrorMessages(error)
    toast.error(messages[0] || t('auth.requestFailed'))
  } finally {
    resending.value = false
  }
}

useHead({
  title: computed(() => t('auth.pageTitleVerifyEmail'))
})
</script>

<style scoped>
.hint { color: var(--ab-ink2); font-size: 14px; margin: 0; }
</style>
