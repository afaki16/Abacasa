import { ref, computed } from 'vue'

const THEME_STORAGE_KEY = 'app-theme'
/** 'system': cihazın açık/koyu ayarını izler */
export type ThemePreference = 'light' | 'dark' | 'system'

// Module-level state — singleton
const preference = ref<ThemePreference>('light')
const systemDark = ref(false)
let initialized = false

/**
 * Theme composable — açık / koyu / sistem; localStorage'da hatırlanır.
 *
 * Kullanım:
 *   const { theme, isDark, setTheme, toggleTheme } = useTheme()
 *
 * Yan etkiler:
 *  - <html>'e 'dark' class'ı ekler/çıkarır (Tailwind dark mode ve --ab-* renkleri için)
 *  - localStorage'a 'app-theme' anahtarıyla kaydeder
 */
export const useTheme = () => {
  const isDark = computed(() => preference.value === 'dark' || (preference.value === 'system' && systemDark.value))

  const applyTheme = () => {
    if (typeof document === 'undefined') return
    document.documentElement.classList.toggle('dark', isDark.value)
  }

  const initTheme = () => {
    if (initialized || typeof window === 'undefined') return
    initialized = true

    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY) as ThemePreference | null
      if (stored === 'light' || stored === 'dark' || stored === 'system') preference.value = stored
    } catch {
      // localStorage erişilemiyorsa varsayılan
    }

    const mql = window.matchMedia('(prefers-color-scheme: dark)')
    systemDark.value = mql.matches
    mql.addEventListener('change', (e) => {
      systemDark.value = e.matches
      applyTheme()
    })

    applyTheme()
  }

  const setTheme = (theme: ThemePreference) => {
    preference.value = theme
    applyTheme()
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      // sessizce geç
    }
  }

  // Üst çubuktaki düğme: görünen temanın tersine geçer
  const toggleTheme = () => setTheme(isDark.value ? 'light' : 'dark')

  const isLight = computed(() => !isDark.value)

  if (import.meta.client) {
    initTheme()
  }

  return {
    theme: preference,
    isDark,
    isLight,
    setTheme,
    toggleTheme
  }
}
