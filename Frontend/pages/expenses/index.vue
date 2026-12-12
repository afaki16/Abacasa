<template>
  <!-- Dönem seçici üst çubukta -->
  <PeriodSelector
    ref="periodSelectorRef"
    v-model="period"
    :payment-methods="paymentMethods"
  />

  <div class="ab-stack">
    <!-- Arama, filtreler, Excel -->
    <div class="ab-row">
      <div class="ab-search">
        <AbIcon name="search" />
        <input v-model="search" class="ab-input" :placeholder="t('expenses.searchPlaceholder')" />
      </div>
      <AbFilterSelect v-model="filterCategoryId" :label="t('budget.category')" :all-label="t('common.all')" :options="categories.map((c) => ({ value: c.id, title: c.name }))" />
      <AbFilterSelect v-model="filterPaymentMethodId" :label="t('budget.paymentMethod')" :all-label="t('common.all')" :options="paymentMethods.map((m) => ({ value: m.id, title: m.name }))" />
      <AbFilterSelect v-model="filterOwnerPersonId" :label="t('budget.person')" :all-label="t('common.all')" :options="people.map((p) => ({ value: p.id, title: p.name }))" />
      <AbFilterSelect v-if="properties.length" v-model="filterPropertyId" :label="t('properties.columns.property')" :all-label="t('common.all')" :options="properties.map((p) => ({ value: p.id, title: p.name }))" />
      <button v-if="anyFilter" type="button" class="ab-btn ab-btn--text" @click="clearFilters">
        <AbIcon name="close" :size="18" />{{ t('expenses.clearFilters') }}
      </button>
      <span class="ab-spacer" />
      <button v-if="canExport" type="button" class="ab-btn ab-btn--outline" :disabled="exporting" @click="exportExcel">
        <AbIcon name="download" />{{ t('common.exportExcel') }}
      </button>
    </div>

    <!-- Özet şeridi -->
    <div class="ab-sumbar">
      <span>{{ t('expenses.recordCount', { count: summary?.count ?? 0 }, summary?.count ?? 0) }}</span>
      <span>{{ t('expenses.totalLabel') }} <b class="ab-sumbar__big">{{ formatMoney(summary?.total ?? 0) }}</b></span>
      <span>{{ t('expenses.mealCardSeparate') }} <b>{{ formatMoney(summary?.mealCardTotal ?? 0) }}</b></span>
    </div>

    <!-- Hızlı giriş satırı (Expenses.Create) -->
    <ExpenseQuickEntry
      v-if="canCreate"
      :categories="categories"
      :payment-methods="paymentMethods"
      :people="people"
      @saved="refreshData"
    />

    <!-- Tablo -->
    <div class="ab-card ab-card--scroll">
      <div class="ab-table exp-table">
        <div class="ab-table__head">
          <span>{{ t('budget.date') }}</span>
          <span>{{ t('common.description') }}</span>
          <span>{{ t('budget.category') }}</span>
          <span>{{ t('budget.paymentMethod') }}</span>
          <span>{{ t('budget.person') }}</span>
          <span class="ab-r">{{ t('budget.amount') }}</span>
          <span />
        </div>
        <div v-for="e in items" :key="e.id" class="ab-table__row">
          <span class="ab-cell-muted ab-num">{{ formatDisplayDate(e.date) }}</span>
          <span class="ab-cell-icon">
            <button v-if="canUpdate" type="button" class="exp-desc" @click="openEditDialog(e)">{{ e.description || e.categoryName }}</button>
            <span v-else class="exp-desc exp-desc--static">{{ e.description || e.categoryName }}</span>
            <span v-if="e.paymentMethodType === PaymentMethodType.MealCard" class="ab-tag">{{ t('expenses.mealCard') }}</span>
          </span>
          <span class="ab-cell-icon"><AbIcon :name="categorySymbol(e.categoryIcon, e.categoryName)" :size="18" color="var(--ab-pri)" /><span class="ab-cell-trunc">{{ e.categoryName }}</span></span>
          <span class="ab-cell-trunc">{{ e.paymentMethodName }}</span>
          <span class="ab-cell-trunc">{{ e.ownerPersonName || t('budget.household') }}</span>
          <span class="ab-r ab-cell-strong ab-num">{{ formatMoney(e.amount) }}</span>
          <span class="ab-cell-actions">
            <button v-if="canUpdate" type="button" class="ab-icon-btn ab-icon-btn--row" :title="t('common.edit')" @click="openEditDialog(e)"><AbIcon name="edit" /></button>
            <button v-if="canDelete" type="button" class="ab-icon-btn ab-icon-btn--row ab-icon-btn--danger" :title="t('common.delete')" @click="openDeleteDialog(e)"><AbIcon name="delete" /></button>
          </span>
        </div>

        <div v-if="!items.length && !isLoading" class="ab-empty">
          <span class="ab-empty__icon"><AbIcon :name="anyFilter ? 'search_off' : 'receipt_long'" :size="28" /></span>
          <span class="ab-empty__title">{{ anyFilter ? t('expenses.noMatch') : t('expenses.empty') }}</span>
          <button v-if="anyFilter" type="button" class="ab-btn ab-btn--outline" @click="clearFilters">{{ t('expenses.clearFilters') }}</button>
          <button v-else-if="canCreate" type="button" class="ab-btn ab-btn--primary" @click="openCreateDialog"><AbIcon name="add" />{{ t('expenses.add') }}</button>
        </div>
        <div v-if="isLoading && !items.length" class="ab-empty"><span class="ab-empty__text">{{ t('expenses.loading') }}</span></div>
      </div>

      <!-- Sayfalama -->
      <AbPager :page="currentPage" :page-size="pageSize" :total="totalCount" @page-change="handlePageChange" @page-size-change="handlePageSizeChange" />
    </div>
  </div>

  <!-- Create/Edit Drawer -->
  <ResizableDrawer
    v-model="dialogs.create"
    :title="isEditMode ? t('expenses.editTitle') : t('expenses.add')"
    :subtitle="isEditMode ? t('expenses.editSubtitle') : t('expenses.createSubtitle')"
    icon="mdi-cash-minus"
    :default-width="600"
    :min-width="400"
  >
    <ExpenseForm
      :expense="selectedItem"
      :categories="categories"
      :payment-methods="paymentMethods"
      :people="people"
      :properties="properties"
      :loading="isLoading"
      @submit="handleSubmit"
      @cancel="closeCreateDialog"
    />
  </ResizableDrawer>

  <!-- Confirm Delete Dialog -->
  <ConfirmDialog
    v-model="dialogs.delete"
    :title="t('expenses.deleteTitle')"
    :message="t('expenses.deleteMessage', { date: formatDisplayDate(itemToDelete?.date), amount: formatMoney(itemToDelete?.amount) })"
    type="error"
    :confirm-text="t('common.delete')"
    :loading="isDeleting"
    @confirm="confirmDelete"
    @cancel="closeDeleteDialog"
  />
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import type { ExpenseSummary, PaymentMethod } from "~/types";
import { PaymentMethodType } from "~/types";
import ExpenseForm from "~/components/Expenses/ExpenseForm.vue";
import ExpenseQuickEntry from "~/components/Expenses/ExpenseQuickEntry.vue";
import ResizableDrawer from "~/components/UI/ResizableDrawer.vue";
import ConfirmDialog from "~/components/UI/ConfirmDialog.vue";
import PeriodSelector from "~/components/Budget/PeriodSelector.vue";
import { formatDisplayDate, monthRange, todayIso, type Period } from "~/utils/period";
import { categorySymbol } from "~/utils/categoryIcons";
import { API_ENDPOINTS } from "~/utils/apiEndpoints";

//#region Page Metadata
definePageMeta({
  title: "Harcamalar",
  requiresAuth: true,
  middleware: ["permission"],
  permissions: ["Expenses.Read"],
});

const { t } = useI18n();

useHead({
  title: computed(() => t("expenses.title")),
});
//#endregion

//#region Composables
const { formatMoney } = useMoney();
const { getPaymentMethods } = usePaymentMethods();
const { hasPermission } = useAuth();
const route = useRoute();
const router = useRouter();
const { getCategories } = useCategories();
const { getPeople } = usePeople();
const { getPropertyOptions } = useProperties();
const { getExpenses, getExpenseSummary, createExpense, updateExpense, deleteExpense } = useExpenses();
//#endregion

//#region Tanım listeleri (form ve filtreler için)
const categories = ref<{ id: number; name: string }[]>([]);
const paymentMethods = ref<PaymentMethod[]>([]);
const people = ref<{ id: number; name: string }[]>([]);
// Formdaki mülk seçimi (izin yoksa boş)
const properties = ref<{ id: number; name: string; isActive: boolean }[]>([]);

const loadDefinitions = async () => {
  const [categoryRes, paymentMethodRes, peopleRes, propertyList] = await Promise.all([
    getCategories(1, 1000, ""),
    getPaymentMethods(1, 1000, ""),
    getPeople(1, 1000, ""),
    getPropertyOptions(),
  ]);
  properties.value = propertyList;
  categories.value = categoryRes?.data?.items || [];
  paymentMethods.value = paymentMethodRes?.data?.items || [];
  people.value = peopleRes?.data?.items || [];
};
//#endregion

//#region Dönem seçici
const periodSelectorRef = ref<InstanceType<typeof PeriodSelector> | null>(null);
const [todayYear, todayMonth] = todayIso().split("-").map(Number);
const period = ref<Period>(monthRange(todayYear, todayMonth));
//#endregion

//#region Filtreler, liste ve özet
const filterCategoryId = ref<number | null>(null);
const filterPaymentMethodId = ref<number | null>(null);
const filterOwnerPersonId = ref<number | null>(null);
const filterPropertyId = ref<number | null>(null);
const summary = ref<ExpenseSummary | null>(null);

const currentFilters = () => ({
  startDate: period.value.start,
  endDate: period.value.end,
  categoryId: filterCategoryId.value ?? undefined,
  paymentMethodId: filterPaymentMethodId.value ?? undefined,
  ownerPersonId: filterOwnerPersonId.value ?? undefined,
  propertyId: filterPropertyId.value ?? undefined,
});

const loadSummary = async (searchTerm = "") => {
  try {
    summary.value = await getExpenseSummary(searchTerm, currentFilters());
  } catch {
    summary.value = null;
  }
};

// Liste her yüklendiğinde (ekle/düzenle/sil/sayfa/arama) özet de aynı filtrelerle yenilenir
const loadExpenses = async (page = 1, pageSize = 10, searchTerm = "") => {
  const [response] = await Promise.all([
    getExpenses(page, pageSize, searchTerm, currentFilters()),
    loadSummary(searchTerm),
  ]);
  return response;
};

const {
  items,
  isLoading,
  isDeleting,
  dialogs,
  selectedItem,
  itemToDelete,
  isEditMode,
  currentPage,
  pageSize,
  totalCount,
  searchTerm,
  openCreateDialog,
  openEditDialog,
  openDeleteDialog,
  closeCreateDialog,
  closeDeleteDialog,
  handleSubmit,
  confirmDelete,
  handleSearch,
  handlePageChange,
  handlePageSizeChange,
  refreshData,
  loadItemsData,
} = useCrudOperations({
  loadItems: loadExpenses,
  createItem: createExpense,
  updateItem: updateExpense,
  deleteItem: deleteExpense,
  itemName: () => t("expenses.itemName"),
  serverSidePagination: true,
  initialPageSize: 25,
});

// Sayfa izinleri (route: /expenses → Expenses.*)
const canCreate = computed(() => hasPermission("Expenses.Create"));
const canUpdate = computed(() => hasPermission("Expenses.Update"));
const canDelete = computed(() => hasPermission("Expenses.Delete"));


// Açıklamada arama (yazmayı bitirince)
const search = ref("");
let searchTimer: ReturnType<typeof setTimeout> | undefined;
watch(search, (value) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => handleSearch(value.trim()), 350);
});

const anyFilter = computed(
  () => !!search.value.trim() || filterCategoryId.value != null || filterPaymentMethodId.value != null || filterOwnerPersonId.value != null || filterPropertyId.value != null
);
const clearFilters = () => {
  filterCategoryId.value = null;
  filterPaymentMethodId.value = null;
  filterOwnerPersonId.value = null;
  filterPropertyId.value = null;
  search.value = "";
};

// Excel: hane verisinin tamamı (yalnızca yönetici, Household.Update)
const canExport = computed(() => hasPermission("Household.Update"));
const { download } = useDownload();
const toast = useToast();
const exporting = ref(false);
const exportExcel = async () => {
  exporting.value = true;
  try {
    await download(API_ENDPOINTS.HOUSEHOLD.EXPORT, "abacasa-hane.xlsx");
  } catch {
    toast.error(t("household.exportFailed"));
  } finally {
    exporting.value = false;
  }
};

// Üst çubuktaki "Harcama ekle" ?add= ile gelir: çekmeceyi aç, adresi temizle
const openAddFromQuery = () => {
  if (!route.query.add || !canCreate.value) return;
  openCreateDialog();
  router.replace({ query: { ...route.query, add: undefined } });
};
watch(() => route.query.add, openAddFromQuery);

let ready = false;
watch([period, filterCategoryId, filterPaymentMethodId, filterOwnerPersonId, filterPropertyId], () => {
  if (ready) loadItemsData(1, pageSize.value, searchTerm.value);
});
//#endregion

//#region Lifecycle
onMounted(async () => {
  await loadDefinitions();

  // Son seçimi geri yükle; kart artık yoksa takvim ayına dön
  await periodSelectorRef.value?.restore();

  // İlk yükleme; watcher'lar bu sırada tetiklenirse ikinci kez yüklemesin
  await loadItemsData(1, pageSize.value, "");
  ready = true;
  openAddFromQuery();
});
//#endregion
</script>

<style scoped>
.exp-table {
  --ab-cols: 96px minmax(200px, 2fr) minmax(130px, 1.2fr) minmax(130px, 1.2fr) minmax(90px, 0.8fr) 130px 84px;
  --ab-table-min: 880px;
}
.exp-desc {
  border: none;
  background: transparent;
  padding: 0;
  font: 600 14px Inter, sans-serif;
  color: var(--ab-ink);
  cursor: pointer;
  text-align: left;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}
.exp-desc:hover { color: var(--ab-pri); }
.exp-desc--static { cursor: default; }
.exp-desc--static:hover { color: var(--ab-ink); }
</style>
