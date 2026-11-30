<template>
  <AuthShell>
    <div class="auth-legacy">
      <UiIcon icon="mdi-lock-question" :size="72" class="auth-icon" />

      <h1 class="title">{{ t('auth.forgotPassword') }}</h1>

      <template v-if="!submitted">
        <p class="subtitle">{{ t('auth.forgotPasswordSubtitle') }}</p>

        <UiForm ref="formRef" v-model="isValid" class="auth-form" @submit="onSubmit">
          <UiTextField
            v-model="email"
            :label="t('auth.email')"
            :placeholder="t('auth.emailPlaceholder')"
            type="email"
            prepend-inner-icon="mdi-email"
           
            rounded="lg"
            autocomplete="email"
            :rules="[rules.required, rules.email]"
            :disabled="loading"
          />

          <UiAlert v-if="errorMessage" type="error" variant="flat" density="compact" class="mb-4 text-left">
            {{ errorMessage }}
          </UiAlert>

          <UiBtn
            type="submit"
           
            variant="outlined"
            size="large"
            class="action-btn"
            :loading="loading"
            :disabled="!isValid"
            block
            prepend-icon="mdi-email-fast-outline"
          >
            {{ t('auth.sendResetLink') }}
          </UiBtn>
        </UiForm>
      </template>

      <p v-else class="subtitle">{{ t('auth.resetLinkSent') }}</p>

      <div class="actions">
        <UiBtn variant="text" class="link-btn" @click="goToLogin">
          {{ t('auth.backToLogin') }}
        </UiBtn>
      </div>
    </div>
  </AuthShell>
</template>

<script setup lang="ts">
definePageMeta({
  layout: false,
  middleware: 'guest'
})

const { t } = useI18n()
const router = useRouter()
const auth = useAuth()
const { validationRules: rules } = useValidators()

const email = ref('')
const isValid = ref(false)
const loading = ref(false)
const submitted = ref(false)
const errorMessage = ref('')

const goToLogin = () => router.push('/')

const onSubmit = async () => {
  if (!isValid.value) return
  loading.value = true
  errorMessage.value = ''
  try {
    await auth.forgotPassword(email.value.trim())
    submitted.value = true
  } catch (error: any) {
    if (error?.response?.status === 429) {
      errorMessage.value = t('auth.tooManyRequests')
    } else {
      // Yanıttan bağımsız aynı mesaj: e-postanın kayıtlı olup olmadığı belli olmasın.
      submitted.value = true
    }
  } finally {
    loading.value = false
  }
}

useHead({
  title: computed(() => t('auth.pageTitleForgotPassword'))
})
</script>

