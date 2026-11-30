<template>
  <!-- Giriş ve hesap sayfalarının ortak çerçevesi (web tasarımı): solda tanıtım paneli, sağda form -->
  <div class="auth-shell" :class="{ 'auth-shell--wide': wide }">
    <aside v-if="wide" class="auth-shell__intro">
      <div class="auth-shell__brand">
        <img :src="logoSrc" alt="" class="auth-shell__logo auth-shell__logo--ring" />
        <span>Abacasa</span>
      </div>
      <div class="auth-shell__pitch">
        <h1 class="auth-shell__headline">{{ t('auth.shell.headline') }}</h1>
        <p class="auth-shell__lead">{{ t('auth.shell.lead') }}</p>
        <!-- Örnek özet kartı (görsel; gerçek veri değil) -->
        <div class="auth-shell__sample" aria-hidden="true">
          <div class="auth-shell__sample-head">
            <span>{{ t('auth.shell.sampleTitle', { month: monthLabel }) }}</span>
            <span class="auth-shell__sample-chip">{{ t('auth.shell.sampleHousehold') }}</span>
          </div>
          <span class="auth-shell__sample-total">₺48.250,40</span>
          <div class="auth-shell__sample-bar"><span /></div>
          <div class="auth-shell__sample-row">
            <AbIcon name="home" color="var(--ab-pri)" />
            <span class="auth-shell__sample-name">{{ t('auth.shell.sampleRent') }}</span>
            <span class="auth-shell__sample-today">{{ t('dashboard.upcoming.today') }}</span>
            <span class="auth-shell__sample-amt">₺22.000,00</span>
          </div>
          <div class="auth-shell__sample-row">
            <AbIcon name="shopping_cart" color="var(--ab-pri)" />
            <span class="auth-shell__sample-name">{{ t('auth.shell.sampleMarket') }}</span>
            <span class="auth-shell__sample-amt">₺1.164,40</span>
          </div>
        </div>
      </div>
      <span class="auth-shell__copy">© {{ year }} Abacasa</span>
    </aside>

    <main class="auth-shell__main">
      <div class="auth-shell__top">
        <div v-if="!wide" class="auth-shell__brand auth-shell__brand--small">
          <img :src="logoSrc" alt="" class="auth-shell__logo auth-shell__logo--sm" />
          <span>Abacasa</span>
        </div>
        <span class="ab-spacer" />
        <button type="button" class="auth-shell__tool" :aria-label="t('common.changeLanguage')" @click="toggleLanguage">
          <AbIcon name="language" />{{ locale === 'tr' ? 'Türkçe' : 'English' }}
        </button>
        <button
          type="button"
          class="auth-shell__tool auth-shell__tool--icon"
          :title="isDark ? t('layout.switchToLight') : t('layout.switchToDark')"
          @click="toggleTheme"
        >
          <AbIcon :name="isDark ? 'light_mode' : 'dark_mode'" />
        </button>
      </div>
      <div class="auth-shell__center">
        <div class="auth-shell__form">
          <slot />
        </div>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { useTheme } from '~/composables/useTheme'

const { t, locale, setLocale } = useI18n()
const { isDark, toggleTheme } = useTheme()
const { appData } = useAppData()

const logoSrc = computed(() => appData.value?.app?.logo?.src || '/apple-touch-icon.png')
const year = new Date().getFullYear()
const monthLabel = computed(() => {
  const s = new Date().toLocaleDateString(locale.value === 'tr' ? 'tr-TR' : 'en-US', { month: 'long', year: 'numeric' })
  return s.charAt(0).toLocaleUpperCase(locale.value) + s.slice(1)
})

const toggleLanguage = () => setLocale(locale.value === 'tr' ? 'en' : 'tr')

// Tanıtım paneli 960px ve üstünde (tasarımdaki kırılım)
const WIDE_QUERY = '(min-width: 960px)'
const wide = ref(import.meta.client ? window.matchMedia(WIDE_QUERY).matches : true)
let mql: MediaQueryList | null = null
const onChange = (e: MediaQueryListEvent) => { wide.value = e.matches }
onMounted(() => {
  mql = window.matchMedia(WIDE_QUERY)
  mql.addEventListener('change', onChange)
})
onUnmounted(() => mql?.removeEventListener('change', onChange))
</script>

<style scoped>
.auth-shell {
  min-height: 100dvh;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  background: var(--ab-card);
  color: var(--ab-ink);
  font-family: Inter, sans-serif;
}
.auth-shell--wide { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); }

.auth-shell__intro {
  background: #0A5BE8;
  color: #FFFFFF;
  padding: 40px 56px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 40px;
  min-height: 100dvh;
  box-sizing: border-box;
}
.dark .auth-shell__intro { background: #0F3A80; }
.auth-shell__brand { display: flex; align-items: center; gap: 12px; font: 700 22px Inter, sans-serif; }
.auth-shell__brand--small { gap: 10px; font-size: 18px; color: var(--ab-ink); }
.auth-shell__logo { width: 40px; height: 40px; border-radius: 11px; object-fit: cover; }
.auth-shell__logo--ring { box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.3); }
.auth-shell__logo--sm { width: 32px; height: 32px; border-radius: 9px; }
.auth-shell__pitch { display: flex; flex-direction: column; gap: 28px; max-width: 520px; }
.auth-shell__headline { margin: 0; font: 700 44px/1.1 Inter, sans-serif; letter-spacing: -0.02em; text-wrap: balance; }
.auth-shell__lead { margin: 0; font: 400 17px/1.55 Inter, sans-serif; color: #DCE7FD; text-wrap: pretty; }
.auth-shell__sample {
  background: #FFFFFF;
  color: #0B1F4D;
  border-radius: 20px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: 0 24px 60px rgba(0, 20, 80, 0.35);
  max-width: 420px;
  --ab-pri: #0A5BE8;
}
.auth-shell__sample-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font: 500 13px Inter, sans-serif; color: #434756; }
.auth-shell__sample-chip { font: 600 12px Inter, sans-serif; padding: 3px 8px; border-radius: 999px; background: #E6EEFD; color: #0A4BC0; white-space: nowrap; }
.auth-shell__sample-total { font: 700 30px Inter, sans-serif; font-variant-numeric: tabular-nums; }
.auth-shell__sample-bar { height: 6px; border-radius: 3px; background: #E1F3F1; overflow: hidden; }
.auth-shell__sample-bar span { display: block; width: 56%; height: 100%; background: #0D9488; }
.auth-shell__sample-row { display: flex; align-items: center; gap: 10px; padding: 8px 0; border-top: 1px solid #ECEBF3; }
.auth-shell__sample-name { flex: 1; font: 500 14px Inter, sans-serif; }
.auth-shell__sample-today { font: 600 11px Inter, sans-serif; padding: 3px 8px; border-radius: 999px; background: #FFF3DC; color: #7A4A00; }
.auth-shell__sample-amt { font: 600 14px Inter, sans-serif; font-variant-numeric: tabular-nums; }
.auth-shell__copy { font: 500 13px Inter, sans-serif; color: #DCE7FD; }

.auth-shell__main { display: flex; flex-direction: column; min-height: 100dvh; padding: 24px 32px; box-sizing: border-box; background: var(--ab-card); }
.auth-shell__top { display: flex; align-items: center; gap: 10px; }
.auth-shell__tool {
  height: 40px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--ab-bd);
  background: transparent;
  color: var(--ab-ink);
  display: flex;
  align-items: center;
  gap: 6px;
  font: 600 14px Inter, sans-serif;
  cursor: pointer;
}
.auth-shell__tool--icon { width: 40px; padding: 0; justify-content: center; }
.auth-shell__center { flex: 1; display: flex; align-items: center; justify-content: center; padding: 32px 0; }
.auth-shell__form { width: 100%; max-width: 400px; display: flex; flex-direction: column; gap: 18px; }

@media (max-width: 640px) {
  .auth-shell__main { padding: 16px; }
  .auth-shell__center { padding: 24px 0; align-items: flex-start; }
}
</style>
