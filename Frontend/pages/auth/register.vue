<template>
  <AuthShell>
    <NuxtLink to="/" class="auth-back"><AbIcon name="arrow_back" />{{ t('auth.backToLogin') }}</NuxtLink>
    <div class="auth-head">
      <h2 class="auth-title">{{ t('auth.createAccountTitle') }}</h2>
      <span class="auth-sub">{{ invite ? t('auth.register.invitedTo', { household: invite.householdName }) : t('auth.register.designSubtitle') }}</span>
    </div>

    <div v-if="inviteError" class="ab-note ab-note--err"><AbIcon name="error" :size="18" />{{ inviteError }}</div>

    <!-- Davet modu: hane adı gizli, e-posta davetteki adres -->
    <AuthRegisterForm
      ref="registerFormRef"
      :loading="authStore.isLoading || inviteBusy"
      :invite-email="invite?.email ?? null"
      :can-submit="acceptTerms && acknowledgePrivacy"
      @submit="handleRegister"
    >
      <template #terms>
        <!-- Zorunlu iki onay (davet modunda da): ConsentRecord olarak kaydedilir -->
        <div class="reg-terms">
          <label class="auth-check">
            <input v-model="acceptTerms" type="checkbox" />
            <span class="auth-check__box"><AbIcon name="check" :size="16" /></span>
            <i18n-t keypath="legal.consent.acceptTerms" tag="span" class="reg-terms__text" scope="global">
              <template #link>
                <a :href="LEGAL_ROUTES.terms" target="_blank" rel="noopener" @click.stop>{{ t('legal.consent.termsLink') }}</a>
              </template>
            </i18n-t>
          </label>
          <label class="auth-check">
            <input v-model="acknowledgePrivacy" type="checkbox" />
            <span class="auth-check__box"><AbIcon name="check" :size="16" /></span>
            <i18n-t keypath="legal.consent.acknowledgePrivacy" tag="span" class="reg-terms__text" scope="global">
              <template #link>
                <a :href="LEGAL_ROUTES.privacy" target="_blank" rel="noopener" @click.stop>{{ t('legal.consent.privacyLink') }}</a>
              </template>
            </i18n-t>
          </label>
        </div>
      </template>
      <template #submit-text>
        {{ t('auth.createAccountTitle') }}
      </template>
    </AuthRegisterForm>

    <div class="auth-switch">
      {{ t('auth.alreadyHaveAccount') }}
      <NuxtLink to="/" class="auth-link">{{ t('auth.signIn') }}</NuxtLink>
    </div>
    <div class="auth-legal">
      <NuxtLink :to="LEGAL_ROUTES.privacy">{{ t('legal.document.privacyLink') }}</NuxtLink>
      <span>·</span>
      <NuxtLink :to="LEGAL_ROUTES.terms">{{ t('legal.document.termsLink') }}</NuxtLink>
    </div>
  </AuthShell>
</template>

<script setup lang="ts">
import type { InvitationInfo, RegisterRequest } from '~/types'
import AuthRegisterForm from '~/components/Auth/RegisterForm.vue'
import { API_ENDPOINTS } from '~/utils/apiEndpoints'
import { LEGAL_ROUTES } from '~/utils/legal'
import { parseApiErrorMessages } from '~/utils/apiError'
import { clearInviteToken, getStoredInviteToken, reloadToDashboard, storeInviteToken } from '~/composables/useHousehold'

// Meta
definePageMeta({
  layout: false,
  middleware: 'guest'
})

// Composables
const { t } = useI18n()
const authStore = useAuthStore()
const auth = useAuth()

// Reactive data
const registerFormRef = ref()
const acceptTerms = ref(false)
const acknowledgePrivacy = ref(false)
// Onaylar kayıt isteğine eklenir; backend ikisini de zorunlu tutar
const consentFields = () => ({ acceptTerms: acceptTerms.value, acknowledgePrivacy: acknowledgePrivacy.value })

// App data
const { loadAppData } = useAppData()

//#region Davet modu
// Token URL'deki inviteToken'dan ya da sekme oturumundan gelir; URL'den silinir
const route = useRoute()
const router = useRouter()
const api = useApi()
const { getInvitation } = useHousehold()
const inviteToken = ref<string | null>(null)
const invite = ref<InvitationInfo | null>(null)
const inviteError = ref('')
const inviteBusy = ref(false)

const loadInvite = async () => {
  const fromUrl = route.query.inviteToken as string | undefined
  if (fromUrl) {
    storeInviteToken(fromUrl)
    await router.replace({ path: route.path, query: {} })
  }
  inviteToken.value = getStoredInviteToken()
  if (!inviteToken.value) return

  try {
    const info = await getInvitation(inviteToken.value)
    // Yalnızca bekleyen davet kayıt modunu değiştirir
    if (info.status === 'Pending') invite.value = info
  } catch {
    invite.value = null
  }
}

// Davetli kayıt: aynı bilgilerle giriş, davetin hanesi aktif (User.TenantId) → /dashboard'a tam yenileme
const registerWithInvite = async (formData: RegisterRequest) => {
  inviteBusy.value = true
  inviteError.value = ''
  try {
    await api.post(API_ENDPOINTS.AUTH.REGISTER, { ...formData, ...consentFields(), householdName: undefined, inviteToken: inviteToken.value }, { silent: true })
    clearInviteToken()
    await auth.login({ email: formData.email, password: formData.password, rememberMe: false, deviceId: '', deviceName: '' })
    reloadToDashboard()
  } catch (error) {
    inviteError.value = parseApiErrorMessages(error, t('auth.register.failed')).join(' ')
    inviteBusy.value = false
  }
}
//#endregion

// Methods
const handleRegister = async (formData: RegisterRequest) => {
  if (!acceptTerms.value || !acknowledgePrivacy.value) return

  if (invite.value) {
    await registerWithInvite(formData)
    return
  }

  try {
    await auth.register({ ...formData, ...consentFields() })
  } catch (error) {
    console.error('Registration failed:', error)
  }
}


// Lifecycle
onMounted(async () => {
  await loadInvite()

  // Load app data
  await loadAppData()

})


// SEO
useHead({
  title: computed(() => t('auth.pageTitleRegister')),
  meta: [
    { name: 'description', content: computed(() => t('auth.metaDescriptionRegister')) }
  ]
})
</script>

<style scoped>
.reg-terms { display: flex; flex-direction: column; gap: 2px; margin-bottom: 14px; }
.reg-terms .auth-check { align-items: flex-start; padding: 8px 0; min-height: 0; color: var(--ab-ink2); }
.reg-terms__text { line-height: 20px; }
.reg-terms__text a { color: var(--ab-pri); font-weight: 600; }
</style>
