<template>
  <div class="settings-page">
    <!-- Kişisel tercihler (herkes) -->
    <div class="settings-prefs">
      <section class="ab-card ab-card--pad settings-card">
        <div class="settings-line">
          <span class="settings-line__text">
            <span class="settings-line__title">{{ t('settings.language') }}</span>
            <span class="settings-line__hint">{{ t('settings.languageHint') }}</span>
          </span>
          <div class="ab-seg">
            <button v-for="l in languages" :key="l.code" type="button" class="ab-seg__btn" :class="{ 'ab-seg__btn--on': locale === l.code }" @click="setLocale(l.code)">{{ l.name }}</button>
          </div>
        </div>
        <div class="settings-line settings-line--sep">
          <span class="settings-line__text">
            <span class="settings-line__title">{{ t('settings.theme') }}</span>
            <span class="settings-line__hint">{{ t('settings.themeHint') }}</span>
          </span>
          <div class="ab-seg">
            <button v-for="o in themeOptions" :key="o.value" type="button" class="ab-seg__btn" :class="{ 'ab-seg__btn--on': theme === o.value }" @click="setTheme(o.value)">{{ o.label }}</button>
          </div>
        </div>
      </section>

      <section class="ab-card ab-actions">
        <NuxtLink :to="LEGAL_ROUTES.terms" class="ab-action"><span class="ab-spacer">{{ t('settings.terms') }}</span><AbIcon name="open_in_new" color="var(--ab-mut)" /></NuxtLink>
        <NuxtLink :to="LEGAL_ROUTES.privacy" class="ab-action"><span class="ab-spacer">{{ t('settings.privacy') }}</span><AbIcon name="open_in_new" color="var(--ab-mut)" /></NuxtLink>
      </section>

      <span class="settings-version">{{ t('settings.version', { version: appVersion }) }}</span>
    </div>

    <!-- Yönetim (Admin / SuperAdmin) -->
    <h2 v-if="showAdminTab || showSuperAdminTab" class="settings-admin-title">{{ t('settings.adminTitle') }}</h2>
    <!-- Admin / SuperAdmin sekmeleri (yalnızca iki rol birden varsa) -->
    <nav v-if="hasMultipleTabs" class="pill-tabs">
      <button
        type="button"
        class="pill-tab"
        :class="{ 'pill-tab--active': activeTab === 'admin' }"
        @click="activeTab = 'admin'"
      >
        <UiIcon icon="mdi-shield-account-outline" :size="16" /> {{ t('settings.tabHouseholdSessions') }}
      </button>
      <button
        type="button"
        class="pill-tab"
        :class="{ 'pill-tab--active': activeTab === 'superadmin' }"
        @click="activeTab = 'superadmin'"
      >
        <UiIcon icon="mdi-shield-crown-outline" :size="16" /> {{ t('settings.tabSystem') }}
      </button>
    </nav>

    <SettingsAdminSection v-if="showAdminTab && activeTab === 'admin'" />
    <SettingsSuperAdminSection v-if="showSuperAdminTab && activeTab === 'superadmin'" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch } from "vue";
import { LEGAL_ROUTES } from "~/utils/legal";
import { useTheme, type ThemePreference } from "~/composables/useTheme";
import SettingsAdminSection from "~/components/Settings/SettingsAdminSection.vue";
import SettingsSuperAdminSection from "~/components/Settings/SettingsSuperAdminSection.vue";

//#region Page Metadata
definePageMeta({
  title: "Ayarlar",
  requiresAuth: true,
});

const { t, locale, locales, setLocale } = useI18n();

//#region Tercihler: dil ve tema
const languages = computed(() => locales.value as Array<{ code: "tr" | "en"; name: string }>);
const { theme, setTheme } = useTheme();
const themeOptions = computed<{ value: ThemePreference; label: string }[]>(() => [
  { value: "light", label: t("settings.themeLight") },
  { value: "dark", label: t("settings.themeDark") },
  { value: "system", label: t("settings.themeSystem") },
]);
const appVersion = useRuntimeConfig().public.appVersion as string;
//#endregion

useHead({
  title: computed(() => t("settings.pageTitle")),
});
//#endregion

//#region Auth & Tabs
const authStore = useAuthStore();

// Tenant Ayarları: sadece Admin rolü (SuperAdmin ayrı sekme; yoksa yanlışlıkla tenant-scope UI görünür)
const showAdminTab = computed(() => authStore.hasRole("Admin"));
const showSuperAdminTab = computed(() => authStore.hasRole("SuperAdmin"));

// Hem Admin hem SuperAdmin atanmış kullanıcıda iki sekme
const hasMultipleTabs = computed(
  () => showAdminTab.value && showSuperAdminTab.value,
);

const activeTab = ref<"admin" | "superadmin">("admin");

watch(
  [showAdminTab, showSuperAdminTab],
  ([admin, superAdmin]) => {
    if (superAdmin) activeTab.value = "superadmin";
    else if (admin) activeTab.value = "admin";
  },
  { immediate: true },
);
//#endregion
</script>

<style scoped>
.settings-page { display: flex; flex-direction: column; gap: 16px; }
.settings-prefs { max-width: 720px; display: flex; flex-direction: column; gap: 16px; }
.settings-card { display: flex; flex-direction: column; gap: 18px; }
.settings-line { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; }
.settings-line--sep { padding-top: 16px; border-top: 1px solid var(--ab-bd); }
.settings-line__text { flex: 1; min-width: 160px; display: flex; flex-direction: column; gap: 2px; }
.settings-line__title { font: 600 15px Inter, sans-serif; }
.settings-line__hint { font: 400 13px Inter, sans-serif; color: var(--ab-ink2); }
.settings-version { font: 500 13px Inter, sans-serif; color: var(--ab-ink2); text-align: center; }
.settings-admin-title { margin: 16px 0 0; font: 700 17px Inter, sans-serif; }
</style>
