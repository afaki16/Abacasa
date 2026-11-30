<template>
  <div class="ab-shell" :class="{ 'ab-shell--narrow': !wide && !isMobile, 'ab-shell--mobile': isMobile }">
    <!-- Mobilde menü arka planı: dokununca menü kapanır -->
    <Transition name="ab-fade">
      <div v-if="isMobile && isMobileMenuOpen" class="ab-scrim" @click="isMobileMenuOpen = false" />
    </Transition>

    <!-- Yan menü: geniş ekranda 248px, dar masaüstünde yalnızca ikon, mobilde soldan açılan çekmece -->
    <aside class="ab-side" :class="{ 'ab-side--open': isMobileMenuOpen }">
      <div class="ab-side__brand">
        <img :src="logoSrc" alt="" class="ab-side__logo" />
        <span v-if="showLabels" class="ab-side__brand-text">{{ appData?.app?.brand?.text || 'Abacasa' }}</span>
        <button v-if="isMobile" type="button" class="ab-icon-btn ab-icon-btn--plain" :aria-label="$t('common.close')" @click="isMobileMenuOpen = false">
          <AbIcon name="close" :size="22" />
        </button>
      </div>

      <!-- Hane seçici -->
      <div class="ab-hane household-menu-root">
        <button type="button" class="ab-hane__btn" :title="!showLabels ? activeTenant?.name : undefined" :disabled="isSwitching" @click="haneOpen = !haneOpen">
          <span class="ab-hane__ini">{{ initial(activeTenant?.name) }}</span>
          <template v-if="showLabels">
            <span class="ab-hane__text">
              <span class="ab-hane__name">{{ activeTenant?.name ?? $t('layout.noHousehold') }}</span>
              <span v-if="activeTenant" class="ab-badge" :class="activeTenant.role === 'Admin' ? 'ab-badge--pri' : 'ab-badge--tq'">{{ getRoleLabel(activeTenant.role) }}</span>
            </span>
            <AbIcon name="unfold_more" :size="20" class="ab-hane__chev" />
          </template>
        </button>
        <div v-if="haneOpen" class="ab-hane__pop" role="menu">
          <span class="ab-hane__pop-title">{{ $t('household.switcher.yourHouseholds') }}</span>
          <button
            v-for="m in memberships"
            :key="m.tenantId"
            type="button"
            role="menuitem"
            class="ab-hane__item"
            :class="{ 'ab-hane__item--on': m.tenantId === activeTenant?.id }"
            @click="selectHousehold(m.tenantId)"
          >
            <span class="ab-hane__ini ab-hane__ini--sm">{{ initial(m.name) }}</span>
            <span class="ab-hane__text">
              <span class="ab-hane__name">{{ m.name }}</span>
              <span class="ab-hane__meta">{{ getRoleLabel(m.role) }}</span>
            </span>
            <AbIcon v-if="m.tenantId === activeTenant?.id" name="check" :size="20" color="var(--ab-pri)" />
          </button>
          <div class="ab-hane__sep" />
          <button type="button" role="menuitem" class="ab-hane__item ab-hane__item--add" @click="openCreateHousehold">
            <AbIcon name="add_home" :size="22" />{{ $t('household.create.title') }}
          </button>
        </div>
      </div>

      <nav :key="authStore.user?.id || 'guest'" class="ab-nav ab-nav--main">
        <NuxtLink
          v-for="item in mainItems"
          :key="item.title"
          :to="item.to"
          class="ab-nav__item"
          :class="{ 'ab-nav__item--on': item.active }"
          :title="!showLabels ? $t(item.title) : undefined"
        >
          <AbIcon :name="item.icon" :size="22" :fill="item.active" />
          <span v-if="showLabels" class="ab-nav__label">{{ $t(item.title) }}</span>
        </NuxtLink>

        <template v-if="systemItems.length">
          <span v-if="showLabels" class="ab-nav__group">{{ $t('sidebar.menu.system') }}</span>
          <div v-else class="ab-nav__sep" />
          <NuxtLink
            v-for="item in systemItems"
            :key="item.title"
            :to="item.to"
            class="ab-nav__item"
            :class="{ 'ab-nav__item--on': item.active }"
            :title="!showLabels ? $t(item.title) : undefined"
          >
            <AbIcon :name="item.icon" :size="22" :fill="item.active" />
            <span v-if="showLabels" class="ab-nav__label">{{ $t(item.title) }}</span>
          </NuxtLink>
        </template>
      </nav>

      <nav class="ab-nav ab-nav--bottom">
        <NuxtLink
          v-for="item in bottomItems"
          :key="item.title"
          :to="item.to"
          class="ab-nav__item"
          :class="{ 'ab-nav__item--on': item.active }"
          :title="!showLabels ? $t(item.title) : undefined"
        >
          <AbIcon :name="item.icon" :size="22" :fill="item.active" />
          <span v-if="showLabels" class="ab-nav__label">{{ $t(item.title) }}</span>
        </NuxtLink>
      </nav>

      <NuxtLink to="/profile" class="ab-user" :class="{ 'ab-user--on': isActive('/profile') }" :title="!showLabels ? userName : undefined">
        <UserAvatar :src="authStore.user?.profileImageUrl" :initials="authStore.userInitials" :size="36" />
        <span v-if="showLabels" class="ab-user__text">
          <span class="ab-user__name">{{ userName }}</span>
          <span class="ab-user__mail">{{ authStore.user?.email }}</span>
        </span>
      </NuxtLink>
    </aside>

    <!-- Üst çubuk + sayfa -->
    <div class="ab-main">
      <header class="ab-top">
        <div class="ab-top__inner">
          <button v-if="isMobile" type="button" class="ab-icon-btn" :aria-label="$t('layout.menu')" @click="isMobileMenuOpen = true">
            <AbIcon name="menu" :size="20" />
          </button>
          <h1 class="ab-top__title">{{ pageTitle }}</h1>
          <!-- Sayfalar ay seçici gibi araçlarını buraya taşır (Teleport) -->
          <div id="ab-header-tools" class="ab-top__tools" />
          <!-- SuperAdmin hane filtresi: yalnızca sistem listelerini süzer -->
          <TenantSelector v-if="isSuperAdmin" />
          <button type="button" class="ab-icon-btn" :title="isDark ? $t('layout.switchToLight') : $t('layout.switchToDark')" @click="toggleTheme">
            <AbIcon :name="isDark ? 'light_mode' : 'dark_mode'" :size="20" />
          </button>
          <button v-if="canAddExpense" type="button" class="ab-btn ab-btn--primary ab-top__add" @click="addExpense">
            <AbIcon name="add" :size="20" /><span class="ab-top__add-label">{{ $t('layout.addExpense') }}</span>
          </button>
        </div>
      </header>

      <main class="ab-page">
        <div class="ab-page__inner">
          <slot />
        </div>
      </main>

      <!-- Bekleyen onaylar: kapatılamayan pencere (yalnızca onay ya da çıkış) -->
      <ConsentGate />
    </div>

    <CreateHouseholdDialog v-model="createDialog" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { storeToRefs } from 'pinia'
import type { NavigationItem } from '~/types'
import { mainNavigation, systemNavigation, bottomNavigation, filterNavigationByPermissions } from '~/composables/useNavigation'
import { useAppData } from '~/composables/useAppData'
import { useAuthStore } from '~/stores/auth'
import { useTheme } from '~/composables/useTheme'
import TenantSelector from '~/components/UI/TenantSelector.vue'
import ConsentGate from '~/components/Legal/ConsentGate.vue'
import CreateHouseholdDialog from '~/components/Household/CreateHouseholdDialog.vue'
import { parseApiErrorMessages } from '~/utils/apiError'

const { t } = useI18n()
const toast = useToast()

const authStore = useAuthStore()
const { roles } = storeToRefs(authStore)
const isSuperAdmin = computed(() => roles.value.includes('SuperAdmin'))
const { activeTenant, memberships, getRoleLabel, switchHousehold } = useHousehold()
const router = useRouter()
const route = useRoute()

const { loadAppData, appData } = useAppData()
const logoSrc = computed(() => appData.value?.app?.logo?.src || '/apple-touch-icon.png')

const { isDark, toggleTheme } = useTheme()

// Genişlik: ≥1180 tam menü, 1024–1180 yalnızca ikon, <1024 çekmece (tasarımdaki kırılımlar)
const MOBILE_QUERY = '(max-width: 1023.98px)'
const WIDE_QUERY = '(min-width: 1180px)'
const isMobile = ref(import.meta.client ? window.matchMedia(MOBILE_QUERY).matches : false)
const wide = ref(import.meta.client ? window.matchMedia(WIDE_QUERY).matches : true)
const isMobileMenuOpen = ref(false)
const showLabels = computed(() => isMobile.value || wide.value)
let mobileMql: MediaQueryList | null = null
let wideMql: MediaQueryList | null = null
const onMobileChange = (e: MediaQueryListEvent) => {
  isMobile.value = e.matches
  if (!e.matches) isMobileMenuOpen.value = false
}
const onWideChange = (e: MediaQueryListEvent) => { wide.value = e.matches }

const haneOpen = ref(false)
const onEscape = (e: KeyboardEvent) => {
  if (e.key === 'Escape') {
    isMobileMenuOpen.value = false
    haneOpen.value = false
  }
}
const onDocumentClick = (e: MouseEvent) => {
  const target = e.target as HTMLElement | null
  if (target && !target.closest('.household-menu-root')) haneOpen.value = false
}
watch(() => route.fullPath, () => {
  isMobileMenuOpen.value = false
  haneOpen.value = false
})

const initial = (name?: string | null) => (name?.trim()?.[0] ?? '?').toLocaleUpperCase()
const userName = computed(() => authStore.userFullName || t('layout.defaultUserName'))

//#region Menü
const isActive = (to: string | undefined) => !!to && (route.path === to || route.path.startsWith(to + '/'))

type NavRow = { title: string; icon: string; to: string; active: boolean }
const toRows = (items: NavigationItem[]): NavRow[] =>
  items.map((item) => {
    const targets = item.children?.length ? item.children : [item]
    return {
      title: item.title,
      icon: item.icon,
      to: targets[0].to ?? '/',
      active: targets.some((c) => isActive(c.to))
    }
  })

const filter = (items: NavigationItem[]) =>
  filterNavigationByPermissions(
    items,
    (p) => authStore.hasPermission(p),
    (r) => roles.value.includes(r),
    (m) => authStore.hasModule(m)
  )

const mainItems = computed(() => toRows(filter(mainNavigation)))
const systemItems = computed(() => toRows(filter(systemNavigation)))
const bottomItems = computed(() => toRows(filter(bottomNavigation)))

// Üst çubuk başlığı: menüdeki adlar (çocuklar dahil), yoksa sayfa adları
const EXTRA_TITLES: Record<string, string> = {
  '/profile': 'sidebar.menu.profile'
}
const pageTitle = computed(() => {
  const all = [...mainNavigation, ...systemNavigation, ...bottomNavigation].flatMap((i) => (i.children?.length ? i.children : [i]))
  const hit = all.find((i) => isActive(i.to))
  if (hit) return t(hit.title)
  const extra = Object.keys(EXTRA_TITLES).find((p) => isActive(p))
  return extra ? t(EXTRA_TITLES[extra]) : ''
})
//#endregion

//#region Hane
const createDialog = ref(false)
const isSwitching = ref(false)
const openCreateHousehold = () => {
  haneOpen.value = false
  createDialog.value = true
}
// Aktif haneye tıklamak bir şey yapmaz; başarıda sayfa tamamen yenilenir
const selectHousehold = async (tenantId: number) => {
  haneOpen.value = false
  if (tenantId === activeTenant.value?.id || isSwitching.value) return
  isSwitching.value = true
  try {
    await switchHousehold(tenantId)
  } catch (error) {
    toast.error(parseApiErrorMessages(error, t('household.switcher.failed')))
    isSwitching.value = false
  }
}
//#endregion

// Üst çubuktaki "Harcama ekle": harcamalar sayfasında ekleme çekmecesini açar
const canAddExpense = computed(() => authStore.hasPermission('Expenses.Create'))
const addExpense = () => router.push({ path: '/expenses', query: { add: String(Date.now()) } })

onMounted(async () => {
  await loadAppData()
  if (import.meta.client) {
    document.addEventListener('click', onDocumentClick)
    document.addEventListener('keydown', onEscape)
    mobileMql = window.matchMedia(MOBILE_QUERY)
    mobileMql.addEventListener('change', onMobileChange)
    wideMql = window.matchMedia(WIDE_QUERY)
    wideMql.addEventListener('change', onWideChange)
  }
})

onUnmounted(() => {
  if (import.meta.client) {
    document.removeEventListener('click', onDocumentClick)
    document.removeEventListener('keydown', onEscape)
    mobileMql?.removeEventListener('change', onMobileChange)
    wideMql?.removeEventListener('change', onWideChange)
  }
})
</script>

<style scoped>
.ab-shell {
  --side-w: 248px;
  min-height: 100dvh;
  background: var(--ab-bg);
  color: var(--ab-ink);
  font-family: Inter, sans-serif;
}
.ab-shell--narrow { --side-w: 76px; }
.ab-shell--mobile { --side-w: 0px; }

.ab-scrim { position: fixed; inset: 0; z-index: 40; background: var(--ab-scrim); }
.ab-fade-enter-active, .ab-fade-leave-active { transition: opacity 0.2s; }
.ab-fade-enter-from, .ab-fade-leave-to { opacity: 0; }

/* Yan menü */
.ab-side {
  position: fixed;
  left: 0;
  top: 0;
  bottom: 0;
  width: 248px;
  z-index: 20;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 12px;
  box-sizing: border-box;
  background: var(--ab-side);
  border-right: 1px solid var(--ab-bd);
  overflow-y: auto;
}
.ab-shell--narrow .ab-side { width: 76px; }
.ab-shell--mobile .ab-side {
  z-index: 50;
  width: 280px;
  max-width: 85vw;
  transform: translateX(-100%);
  transition: transform 0.25s ease;
  box-shadow: var(--ab-shadow-pop);
}
.ab-shell--mobile .ab-side--open { transform: translateX(0); }

.ab-side__brand { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 4px 6px 12px; }
.ab-side__logo { width: 34px; height: 34px; border-radius: 9px; flex: none; object-fit: cover; }
.ab-side__brand-text { flex: 1; font: 700 19px Inter, sans-serif; color: var(--ab-ink); }

.ab-hane { position: relative; }
.ab-hane__btn {
  width: 100%;
  min-height: 52px;
  border: 1px solid var(--ab-bd);
  border-radius: 12px;
  background: var(--ab-bg);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 6px 8px;
  cursor: pointer;
  color: var(--ab-ink);
  text-align: left;
  box-sizing: border-box;
}
.ab-hane__ini {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: var(--ab-ic);
  color: var(--ab-pri);
  display: flex;
  align-items: center;
  justify-content: center;
  font: 700 15px Inter, sans-serif;
  flex: none;
}
.ab-hane__ini--sm { width: 30px; height: 30px; border-radius: 9px; font-size: 13px; }
.ab-hane__text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; align-items: flex-start; }
.ab-hane__name { max-width: 100%; font: 600 14px Inter, sans-serif; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ab-hane__meta { font: 500 12px Inter, sans-serif; color: var(--ab-ink2); }
.ab-hane__chev { color: var(--ab-ink2); }
.ab-hane__pop {
  position: absolute;
  left: 0;
  top: 58px;
  width: 260px;
  z-index: 30;
  background: var(--ab-card);
  border: 1px solid var(--ab-bd);
  border-radius: 14px;
  box-shadow: var(--ab-shadow-pop);
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ab-hane__pop-title { font: 600 12px Inter, sans-serif; color: var(--ab-ink2); padding: 8px 10px 4px; }
.ab-hane__item {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  padding: 0 10px;
  border: none;
  border-radius: 10px;
  background: transparent;
  cursor: pointer;
  color: var(--ab-ink);
  text-align: left;
}
.ab-hane__item:hover { background: var(--ab-hov); }
.ab-hane__item--on, .ab-hane__item--on:hover { background: var(--ab-pris); }
.ab-hane__item--add { min-height: 44px; color: var(--ab-pri); font: 600 14px Inter, sans-serif; }
.ab-hane__sep { height: 1px; background: var(--ab-bd); margin: 4px 0; }

.ab-nav { display: flex; flex-direction: column; gap: 2px; }
.ab-nav--main { padding-top: 12px; flex: 1; }
.ab-nav--bottom { padding-bottom: 8px; border-bottom: 1px solid var(--ab-bd); }
.ab-nav__item {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 42px;
  padding: 0 12px;
  border-radius: 10px;
  color: var(--ab-ink2);
  font: 500 14px Inter, sans-serif;
  text-decoration: none;
}
.ab-shell--narrow .ab-nav__item { justify-content: center; }
.ab-nav__item:hover { background: var(--ab-hov); color: var(--ab-ink2); text-decoration: none; }
.ab-nav__item--on, .ab-nav__item--on:hover { background: var(--ab-pris); color: var(--ab-prit); font-weight: 600; }
.ab-nav__label { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ab-nav__group { padding: 14px 12px 4px; font: 600 12px Inter, sans-serif; color: var(--ab-mut); }
.ab-nav__sep { height: 1px; background: var(--ab-bd); margin: 8px 6px; }

.ab-user {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 52px;
  padding: 6px;
  margin-top: 4px;
  border-radius: 12px;
  color: var(--ab-ink);
  text-decoration: none;
}
.ab-user:hover { background: var(--ab-hov); color: var(--ab-ink); text-decoration: none; }
.ab-user--on { background: var(--ab-pris); }
.ab-user__text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 1px; }
.ab-user__name { font: 600 14px Inter, sans-serif; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ab-user__mail { font: 500 12px Inter, sans-serif; color: var(--ab-ink2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

/* Üst çubuk ve sayfa */
.ab-main { margin-left: var(--side-w); min-width: 0; }
.ab-top {
  position: sticky;
  top: 0;
  z-index: 10;
  background: var(--ab-top);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--ab-bd);
}
.ab-top__inner {
  max-width: 1320px;
  padding: 12px 32px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  min-height: 68px;
}
.ab-top__title { margin: 0; flex: 1; min-width: 160px; font: 700 22px Inter, sans-serif; color: var(--ab-ink); }
.ab-top__tools { display: contents; }
.ab-page__inner { max-width: 1320px; padding: 24px 32px 64px; box-sizing: border-box; }

@media (max-width: 640px) {
  .ab-top__inner { padding: 10px 16px; gap: 8px; min-height: 60px; }
  .ab-top__title { min-width: 0; font-size: 19px; }
  /* Ay seçici gibi sayfa araçları ikinci satırda, tam genişlik */
  .ab-top__tools { display: flex; order: 10; flex-basis: 100%; gap: 8px; flex-wrap: wrap; }
  .ab-top__tools:empty { display: none; }
  .ab-top__tools :deep(.ab-stepper) { flex: 1; justify-content: space-between; }
  .ab-top__add-label { display: none; }
  .ab-top__add { padding: 0 10px; }
  .ab-page__inner { padding: 16px 16px 48px; }
}
</style>
