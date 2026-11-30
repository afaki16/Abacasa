<template>
  <AuthShell>
    <div class="auth-head">
      <h2 class="auth-title">{{ t("auth.loginTitle") }}</h2>
      <span class="auth-sub">{{ t("auth.loginSubtitle") }}</span>
    </div>

    <!-- Session Expired Alert -->
    <AlertBox
      v-if="showSessionExpiredAlert"
      variant="warning"
      :message="t('auth.sessionExpired')"
      @close="showSessionExpiredAlert = false"
    />

    <!-- Hesap silindikten sonra -->
    <AlertBox
      v-if="route.query.accountDeleted && !accountDeletedDismissed"
      variant="success"
      :message="t('auth.accountDeleted')"
      @close="accountDeletedDismissed = true"
    />

    <!-- Login API errors (from /api/auth/login) -->
    <AlertBox
      v-if="loginApiErrors.length > 0 && !emailNotConfirmed"
      variant="error"
      :message="loginApiErrors"
      @close="loginApiErrors = []"
    />

    <!-- Email not confirmed: show inline resend block -->
    <AlertBox
      v-if="emailNotConfirmed"
      :variant="resendAlertType"
      :message="resendAlertMessage"
      @close="onCloseEmailNotConfirmed"
    >
      <button
        type="button"
        class="resend-btn mt-2"
        :disabled="resending || resendButtonDisabled"
        @click="onResendVerification"
      >
        <Icon
          :name="resending ? 'mdi:loading' : resendButtonIcon"
          class="resend-btn-icon"
          :class="{ 'animate-spin': resending }"
        />
        {{ resendButtonText }}
      </button>
    </AlertBox>

    <form novalidate class="auth-form" @submit.prevent="handleLogin">
      <div class="auth-field">
        <label for="login-email" class="auth-label">{{ t("auth.email") }}</label>
        <input
          id="login-email"
          v-model="form.email"
          type="email"
          autocomplete="email"
          class="auth-input"
          :class="{ 'auth-input--error': showEmailError }"
          :aria-invalid="showEmailError"
          :aria-describedby="showEmailError ? 'login-email-error' : undefined"
          autofocus
          @input="touched.email = true"
        />
        <p v-if="showEmailError" id="login-email-error" class="auth-error">{{ emailError }}</p>
      </div>

      <div class="auth-field">
        <label for="login-password" class="auth-label">{{ t("auth.password") }}</label>
        <div class="auth-pw">
          <input
            id="login-password"
            v-model="form.password"
            :type="showPassword ? 'text' : 'password'"
            autocomplete="current-password"
            class="auth-input auth-input--pw"
            :class="{ 'auth-input--error': showPasswordError }"
            :aria-invalid="showPasswordError"
            :aria-describedby="showPasswordError ? 'login-password-error' : undefined"
            @input="touched.password = true"
          />
          <button
            type="button"
            class="auth-pw__toggle"
            :aria-label="showPassword ? t('ui.textBox.hidePassword') : t('ui.textBox.showPassword')"
            @click="showPassword = !showPassword"
          >
            <AbIcon :name="showPassword ? 'visibility_off' : 'visibility'" />
          </button>
        </div>
        <p v-if="showPasswordError" id="login-password-error" class="auth-error">{{ passwordError }}</p>
      </div>

      <div class="auth-options">
        <label class="auth-check">
          <input v-model="form.rememberMe" type="checkbox" />
          <span class="auth-check__box"><AbIcon name="check" :size="16" /></span>
          {{ t("auth.rememberMe") }}
        </label>
        <NuxtLink v-if="showForgotPassword" to="/auth/forgot-password" class="auth-link">{{ t("auth.forgotPassword") }}</NuxtLink>
      </div>

      <button
        type="submit"
        class="auth-submit login-btn"
        :disabled="!isFormValid || authStore.isLoading"
        :aria-busy="authStore.isLoading"
      >
        <Icon v-if="authStore.isLoading" name="mdi:loading" class="animate-spin" />
        <span v-else>{{ t("auth.login") }}</span>
      </button>
    </form>

    <div v-if="showRegister" class="auth-switch">
      {{ t("auth.noAccount") }}
      <NuxtLink to="/auth/register" class="auth-link">{{ t("auth.signUp") }}</NuxtLink>
    </div>

    <div class="auth-legal">
      <NuxtLink :to="LEGAL_ROUTES.privacy">{{ t('legal.document.privacyLink') }}</NuxtLink>
      <span>·</span>
      <NuxtLink :to="LEGAL_ROUTES.terms">{{ t('legal.document.termsLink') }}</NuxtLink>
    </div>
  </AuthShell>
</template>

<script setup lang="ts">
import type { LoginRequest } from "~/types";
import { parseApiErrorMessages } from "~/utils/apiError";
import { ErrorCode } from "~/utils/errorCodes";
import { consumeSessionExpired } from "~/utils/authRoutes";
import { LEGAL_ROUTES } from "~/utils/legal";

const props = withDefaults(
  defineProps<{
    showRegister?: boolean;
    showForgotPassword?: boolean;
  }>(),
  {
    showRegister: true, // false: register gizli, true yapınca açılır
    showForgotPassword: true, // false: forgot password linki gizli, true: gösterilir
  },
);

const { t } = useI18n();
const route = useRoute();
const authStore = useAuthStore();
const { validationRules } = useValidators();

const showPassword = ref(false);
const loginApiErrors = ref<string[]>([]);
const emailNotConfirmed = ref(false);
const showSessionExpiredAlert = ref(false);
const accountDeletedDismissed = ref(false);
const resending = ref(false);

// Resend verification UI state
const resendState = ref<"idle" | "sent" | "error">("idle");
const resendCooldown = ref(0);
let resendTimer: ReturnType<typeof setInterval> | null = null;
let resendErrorTimeout: ReturnType<typeof setTimeout> | null = null;

const clearResendTimers = () => {
  if (resendTimer) {
    clearInterval(resendTimer);
    resendTimer = null;
  }
  if (resendErrorTimeout) {
    clearTimeout(resendErrorTimeout);
    resendErrorTimeout = null;
  }
};

const resendAlertType = computed<"warning" | "success" | "error">(() => {
  if (resendState.value === "sent") return "success";
  if (resendState.value === "error") return "error";
  return "warning";
});

const resendAlertMessage = computed(() => {
  if (resendState.value === "sent") {
    return t("auth.resendEmailSent");
  }
  if (resendState.value === "error") {
    return t("auth.resendEmailError");
  }
  return t("auth.emailNotConfirmed");
});

const resendButtonDisabled = computed(
  () => resendState.value === "sent" && resendCooldown.value > 0,
);

const resendButtonText = computed(() => {
  if (resendState.value === "sent" && resendCooldown.value > 0) {
    return `${t("auth.resendButtonSent")} (${resendCooldown.value}s)`;
  }
  return t("auth.resendButton");
});

const resendButtonIcon = computed(() =>
  resendState.value === "sent" && resendCooldown.value > 0
    ? "mdi:check-circle-outline"
    : "mdi:email-sync-outline",
);

const onCloseEmailNotConfirmed = () => {
  emailNotConfirmed.value = false;
  loginApiErrors.value = [];
  clearResendTimers();
  resendState.value = "idle";
  resendCooldown.value = 0;
};


const form = reactive<LoginRequest>({
  email: "",
  password: "",
  rememberMe: false,
  deviceId: "",
  deviceName: "",
});

// ── Validation ──
// Vuetify'ın varsayılan davranışı (validate-on="input"): hata, kullanıcı alana yazdıktan
// veya submit denendikten sonra görünür; yalnızca odaklanıp çıkmak hata göstermez.
type Rule = (value: any) => true | string;

const firstError = (value: unknown, rules: Rule[]) => {
  for (const rule of rules) {
    const result = rule(value);
    if (result !== true) return result;
  }
  return "";
};

const touched = reactive({ email: false, password: false });

const emailError = computed(() =>
  firstError(form.email, [validationRules.required, validationRules.email]),
);
const passwordError = computed(() =>
  firstError(form.password, [validationRules.required]),
);

const showEmailError = computed(() => touched.email && !!emailError.value);
const showPasswordError = computed(
  () => touched.password && !!passwordError.value,
);

const isFormValid = computed(() => !emailError.value && !passwordError.value);

// ── Login Handler ──
const handleLogin = async () => {
  touched.email = true;
  touched.password = true;
  if (!isFormValid.value) return;
  loginApiErrors.value = [];
  emailNotConfirmed.value = false;
  clearResendTimers();
  resendState.value = "idle";
  resendCooldown.value = 0;
  try {
    // ?redirect= yalnızca uygulama içi yolsa kullanılır (login içinde süzülür)
    await useAuth().login(form, route.query.redirect as string | undefined);
  } catch (error: any) {
    console.error("Login failed:", error);
    loginApiErrors.value = parseApiErrorMessages(error);
    const code = error?.response?.data?.error?.code ?? error?.data?.error?.code;
    if (code === ErrorCode.EmailNotConfirmed) {
      emailNotConfirmed.value = true;
    }
  }
};

const onResendVerification = async () => {
  if (!form.email) return;
  if (resendState.value === "sent" && resendCooldown.value > 0) return;
  resending.value = true;
  try {
    await useAuth().resendVerification(form.email);
    clearResendTimers();
    resendState.value = "sent";
    resendCooldown.value = 60;
    resendTimer = setInterval(() => {
      resendCooldown.value -= 1;
      if (resendCooldown.value <= 0) {
        resendCooldown.value = 0;
        clearResendTimers();
        // Alert yeşil kalsın (kullanıcı yeni mail bekliyor); sadece buton tekrar aktif olsun.
      }
    }, 1000);
  } catch {
    clearResendTimers();
    resendState.value = "error";
    resendCooldown.value = 0;
    resendErrorTimeout = setTimeout(() => {
      resendState.value = "idle";
      resendErrorTimeout = null;
    }, 5000);
  } finally {
    resending.value = false;
  }
};

// ── Lifecycle ──
onMounted(() => {
  // Pre-fill email from query
  const registeredEmail = route.query.email as string;
  if (registeredEmail) form.email = registeredEmail;

  // Tek seferlik okunur ve silinir; F5'te uyarı tekrar çıkmaz
  showSessionExpiredAlert.value = consumeSessionExpired();

  // NOT: deviceId ve deviceName artık useAuth.login() içinde otomatik üretiliyor
  // (cookie-based, localStorage'a yazmıyor). Burada manuel set etmeye gerek yok.
  // Eski localStorage-based deviceId kodu güvenlik nedeniyle kaldırıldı.

});

onUnmounted(() => {
  clearResendTimers();
});
</script>

<style scoped>
/* Ortak giriş biçimleri assets/css/abacasa.css (.auth-*) içinde */
.resend-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  background: transparent;
  border: 1px solid currentColor;
  border-radius: 8px;
  color: inherit;
  font: 600 13px Inter, sans-serif;
  cursor: pointer;
}
.resend-btn:disabled { opacity: 0.6; cursor: not-allowed; }
.resend-btn-icon { width: 16px; height: 16px; }
</style>
