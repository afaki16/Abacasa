<template>
  <!-- Tanımlar sekmeleri: her sekme kendi sayfası (route = izin adı); yalnızca izinli olanlar görünür -->
  <div class="def-tabs">
    <nav class="ab-seg" :aria-label="t('sidebar.menu.definitions')">
      <NuxtLink
        v-for="tab in tabs"
        :key="tab.to"
        :to="tab.to"
        class="ab-seg__btn"
        :class="{ 'ab-seg__btn--on': route.path === tab.to }"
      >
        {{ t(tab.title) }}
      </NuxtLink>
    </nav>
    <span class="ab-spacer" />
    <slot />
  </div>
</template>

<script setup lang="ts">
import { definitionTabs, filterNavigationByPermissions } from '~/composables/useNavigation'
import { useAuthStore } from '~/stores/auth'

const { t } = useI18n()
const route = useRoute()
const authStore = useAuthStore()

const tabs = computed(() =>
  filterNavigationByPermissions(
    definitionTabs,
    (p) => authStore.hasPermission(p),
    (r) => authStore.hasRole(r),
    (m) => authStore.hasModule(m)
  )
)
</script>

<style scoped>
.def-tabs { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }
</style>
