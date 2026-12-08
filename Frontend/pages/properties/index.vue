<template>
  <div class="ab-stack">
    <!-- Yıl seçici (hafızaya alınmaz) ve görünüm: mülk bazında ya da tüm mülkler -->
    <div class="ab-row prop-head">
      <div class="ab-stepper">
        <button type="button" :aria-label="t('ledger.previousYear')" @click="year--"><AbIcon name="chevron_left" /></button>
        <span class="ab-stepper__label prop-year">{{ year }}</span>
        <button type="button" :aria-label="t('ledger.nextYear')" @click="year++"><AbIcon name="chevron_right" /></button>
      </div>
      <div class="ab-seg">
        <button type="button" class="ab-seg__btn" :class="{ 'ab-seg__btn--on': view === 'detail' }" @click="view = 'detail'">{{ t('properties.view.detail') }}</button>
        <button type="button" class="ab-seg__btn" :class="{ 'ab-seg__btn--on': view === 'all' }" @click="view = 'all'">{{ t('properties.view.all') }}</button>
      </div>
    </div>

    <!-- Tüm mülklerin yıllık özeti -->
    <template v-if="view === 'all'">
      <div v-if="allSummary" class="prop-kpis prop-kpis--page">
        <span class="prop-kpi"><span>{{ t('properties.kpi.income') }}</span><b>{{ formatMoney(allSummary.incomeTotal) }}</b></span>
        <span class="prop-kpi"><span>{{ t('properties.kpi.expense') }}</span><b>{{ formatMoney(allSummary.expenseTotal) }}</b></span>
        <span class="prop-kpi"><span>{{ t('properties.kpi.net') }}</span><b :class="netClass(allSummary.netTotal)">{{ formatMoney(allSummary.netTotal) }}</b></span>
      </div>
      <div class="ab-card ab-card--clip">
        <UiProgressLinear v-if="allLoading" indeterminate color="primary" />
        <div class="ab-card--scroll">
          <div class="ab-table prop-all-table">
            <div class="ab-table__head">
              <span>{{ t('properties.columns.property') }}</span>
              <span>{{ t('properties.columns.owner') }}</span>
              <span>{{ t('properties.columns.lease') }}</span>
              <span class="ab-r">{{ t('properties.columns.monthlyRent') }}</span>
              <span class="ab-r">{{ t('properties.kpi.income') }}</span>
              <span class="ab-r">{{ t('properties.kpi.expense') }}</span>
              <span class="ab-r">{{ t('properties.kpi.net') }}</span>
            </div>
            <button
              v-for="p in allSummary?.properties ?? []"
              :key="p.propertyId"
              type="button"
              class="ab-table__row prop-all-row"
              :class="{ 'prop-off': !p.isActive }"
              @click="showProperty(p.propertyId)"
            >
              <span class="ab-cell-icon ab-cell-strong"><AbIcon :name="propertyIcon(p.type)" color="var(--ab-pri)" /><span class="ab-cell-trunc">{{ p.name }}</span></span>
              <span class="ab-cell-muted ab-cell-trunc">{{ p.ownerName || t('properties.household') }}</span>
              <!-- Güncel kira sözleşmesi: başlangıç → yenileme; yenileme 30 gün içindeyse ya da geçtiyse rozet -->
              <span class="prop-valid">
                <template v-if="p.lease">
                  <span class="ab-num ab-cell-muted">{{ formatDisplayDate(p.lease.date) }} → {{ formatDisplayDate(p.lease.validUntil) }}</span>
                  <span v-if="p.isActive && p.lease.validUntil <= in30Days" class="ab-badge ab-badge--sm" :class="validityBadge(p.lease.validUntil).cls">{{ validityBadge(p.lease.validUntil).text }}</span>
                </template>
                <span v-else class="ab-cell-muted">—</span>
              </span>
              <span class="ab-r ab-num">{{ p.lease?.amount == null ? '—' : formatMoney(p.lease.amount) }}</span>
              <span class="ab-r ab-num">{{ formatMoney(p.incomeTotal) }}</span>
              <span class="ab-r ab-num">{{ formatMoney(p.expenseTotal) }}</span>
              <span class="ab-r ab-num ab-cell-strong" :class="netClass(p.netTotal)">{{ formatMoney(p.netTotal) }}</span>
            </button>
            <div v-if="allSummary?.properties.length" class="ab-table__row prop-total-row">
              <span>{{ t('properties.total') }}</span>
              <span />
              <span />
              <span class="ab-r ab-num">{{ formatMoney(monthlyRentTotal) }}</span>
              <span class="ab-r ab-num">{{ formatMoney(allSummary.incomeTotal) }}</span>
              <span class="ab-r ab-num">{{ formatMoney(allSummary.expenseTotal) }}</span>
              <span class="ab-r ab-num" :class="netClass(allSummary.netTotal)">{{ formatMoney(allSummary.netTotal) }}</span>
            </div>
            <div v-if="!allSummary?.properties.length" class="prop-empty">{{ allLoading ? t('common.loading') : t('properties.empty') }}</div>
          </div>
        </div>
      </div>
      <span class="prop-note">{{ t('properties.summaryNote') }}</span>
    </template>

    <div v-else class="prop">
      <!-- Mülk kartları -->
      <div class="prop-list">
        <button
          v-for="p in items"
          :key="p.id"
          type="button"
          class="prop-card"
          :class="{ 'prop-card--on': p.id === selectedId, 'prop-off': !p.isActive }"
          @click="selectedId = p.id"
        >
          <span class="ab-tile ab-tile--lg"><AbIcon :name="propertyIcon(p.type)" :size="24" /></span>
          <span class="prop-card__text">
            <span class="prop-card__name">{{ p.name }}</span>
            <span class="ab-card__label">{{ getPropertyTypeLabel(p.type) }} · {{ p.ownerName || t('properties.household') }}</span>
            <span class="ab-badge prop-card__badge" :class="cardBadge(p).cls">{{ cardBadge(p).text }}</span>
          </span>
        </button>
        <div v-if="!items.length" class="ab-card ab-empty">
          <span class="ab-empty__icon"><AbIcon name="home_work" :size="28" /></span>
          <span class="ab-empty__title">{{ isLoading ? t('properties.loading') : t('properties.empty') }}</span>
        </div>
        <div v-if="totalPages > 1" class="prop-pager">
          <button type="button" class="ab-icon-btn" :disabled="currentPage <= 1" :aria-label="t('dataTable.previousPage')" @click="handlePageChange(currentPage - 1)"><AbIcon name="chevron_left" /></button>
          <span>{{ t('expenses.pageOf', { page: currentPage, total: totalPages }) }}</span>
          <button type="button" class="ab-icon-btn" :disabled="currentPage >= totalPages" :aria-label="t('dataTable.nextPage')" @click="handlePageChange(currentPage + 1)"><AbIcon name="chevron_right" /></button>
        </div>
        <button v-if="canCreate" type="button" class="prop-add" @click="openCreateDialog"><AbIcon name="add" />{{ t('properties.add') }}</button>
      </div>

      <!-- Seçili mülk: yıllık gelir-gider ve işlemler -->
      <section v-if="selected" class="ab-card ab-card--clip prop-panel">
        <div class="prop-panel__head">
          <div class="prop-panel__titles">
            <span class="prop-panel__name">{{ selected.name }}</span>
            <span class="ab-card__label">
              {{ getPropertyTypeLabel(selected.type) }} · {{ t('properties.ownerLine', { name: selected.ownerName || t('properties.household') }) }}<template v-if="!selected.isActive"> · {{ t('common.inactive') }}</template>
            </span>
            <span v-if="selected.address" class="ab-card__label prop-panel__address"><AbIcon name="location_on" :size="16" />{{ selected.address }}</span>
          </div>
          <div class="prop-panel__actions">
            <button v-if="canUpdate" type="button" class="ab-icon-btn ab-icon-btn--row" :title="t('common.edit')" @click="openEditDialog(selected)"><AbIcon name="edit" /></button>
            <button v-if="canDelete" type="button" class="ab-icon-btn ab-icon-btn--row ab-icon-btn--danger" :title="t('common.delete')" @click="openDeleteDialog(selected)"><AbIcon name="delete" /></button>
            <button v-if="canUpdate" type="button" class="ab-btn ab-btn--primary" @click="openObligations(selected)"><AbIcon name="add" />{{ t('properties.obligations.button') }}</button>
          </div>
        </div>

        <!-- Yıllık özet -->
        <div class="prop-kpis prop-section">
          <span class="prop-kpi"><span>{{ t('properties.kpi.income') }}</span><b>{{ formatMoney(summary?.incomeTotal ?? 0) }}</b></span>
          <span class="prop-kpi"><span>{{ t('properties.kpi.expense') }}</span><b>{{ formatMoney(summary?.expenseTotal ?? 0) }}</b></span>
          <span class="prop-kpi"><span>{{ t('properties.kpi.net') }}</span><b :class="netClass(summary?.netTotal ?? 0)">{{ formatMoney(summary?.netTotal ?? 0) }}</b></span>
        </div>

        <div v-for="group in lineGroups" :key="group.key" class="prop-lines">
          <div class="prop-lines__title">{{ group.title }}</div>
          <div class="ab-table prop-line-table">
            <div class="ab-table__head">
              <span>{{ t('properties.columns.item') }}</span>
              <span class="ab-r">{{ t('properties.columns.monthlyAverage') }}</span>
              <span class="ab-r">{{ t('properties.columns.yearTotal') }}</span>
            </div>
            <div v-for="line in group.lines" :key="line.key" class="ab-table__row">
              <span class="prop-line__name">
                <span class="ab-cell-trunc ab-cell-strong">{{ line.name }}</span>
                <span class="ab-cell-muted prop-line__source">{{ lineSourceLabel(group.key, line.source) }} · {{ t('properties.monthsWithData', { count: line.monthCount }, line.monthCount) }}</span>
              </span>
              <span class="ab-r ab-num ab-cell-muted">{{ line.average == null ? '—' : formatMoney(line.average) }}</span>
              <span class="ab-r ab-num ab-cell-strong">{{ formatMoney(line.total) }}</span>
            </div>
            <div v-if="!group.lines.length" class="prop-empty prop-empty--sm">{{ summaryLoading ? t('common.loading') : group.empty }}</div>
          </div>
        </div>

        <!-- İşlemler (DASK, sigorta, kira sözleşmesi, diğer giderler) -->
        <div class="prop-lines__title prop-lines__title--ops">{{ t('properties.operations') }}</div>
        <div class="ab-card--scroll">
          <div class="ab-table prop-table">
            <div class="ab-table__head">
              <span>{{ t('properties.columns.operation') }}</span>
              <span>{{ t('budget.date') }}</span>
              <span>{{ t('properties.obligations.validUntil') }}</span>
              <span class="ab-r">{{ t('budget.amount') }}</span>
              <span />
            </div>
            <div v-for="o in obligationRows" :key="o.id" class="ab-table__row">
              <span class="ab-cell-icon ab-cell-strong"><AbIcon :name="obligationIcon(o.type)" color="var(--ab-pri)" /><span class="ab-cell-trunc">{{ o.type === PropertyObligationType.Other && o.note ? o.note : getTypeLabel(o.type) }}</span></span>
              <span class="ab-cell-muted ab-num">{{ formatDisplayDate(o.date) }}</span>
              <!-- Geçerlilik sonu ve altında rozet; dar panelde işlem adına yer kalsın -->
              <span class="prop-valid">
                <span class="ab-num">{{ o.type === PropertyObligationType.Other ? '—' : formatDisplayDate(o.validUntil) }}</span>
                <span v-if="o.badge" class="ab-badge ab-badge--sm" :class="o.badge.cls">{{ o.badge.text }}</span>
              </span>
              <span class="ab-r ab-cell-strong ab-num">{{ o.amount == null ? '—' : formatMoney(o.amount) }}</span>
              <span class="ab-cell-actions">
                <button v-if="canUpdate" type="button" class="ab-icon-btn ab-icon-btn--row" :title="t('common.edit')" @click="openObligations(selected, o.id)"><AbIcon name="edit" /></button>
              </span>
            </div>
            <div v-if="!obligationRows.length" class="prop-empty">{{ obligationsLoading ? t('common.loading') : t('properties.noOperations') }}</div>
          </div>
        </div>
      </section>
    </div>
  </div>

  <!-- Create/Edit Drawer -->
  <ResizableDrawer
    v-model="dialogs.create"
    :title="isEditMode ? t('properties.editTitle') : t('properties.createTitle')"
    :subtitle="isEditMode ? t('properties.editSubtitle') : t('properties.createSubtitle')"
    icon="mdi-home-city-outline"
    :default-width="600"
    :min-width="400"
  >
    <PropertyForm
      :property="selectedItem"
      :people="people"
      :loading="isLoading"
      @submit="handleSubmit"
      @cancel="closeCreateDialog"
    />
  </ResizableDrawer>

  <!-- İşlemler -->
  <PropertyObligationsDialog
    v-model="obligationsDialog"
    :property="activeProperty"
    :edit-id="editObligationId"
    :categories="categories"
    :payment-methods="paymentMethods"
    @changed="refreshAll"
  />

  <!-- Confirm Delete Dialog -->
  <ConfirmDialog
    v-model="dialogs.delete"
    :title="t('properties.deleteTitle')"
    :message="t('properties.deleteConfirm', { name: itemToDelete?.name ?? '' })"
    type="error"
    :confirm-text="t('common.delete')"
    :loading="isDeleting"
    @confirm="confirmDelete"
    @cancel="closeDeleteDialog"
  />
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import type { PaymentMethod, Property, PropertyObligation, PropertyYearSummary, PropertiesYearSummary, PropertySummaryLine } from "~/types";
import { PropertyObligationType, PropertyType } from "~/types";
import ResizableDrawer from "~/components/UI/ResizableDrawer.vue";
import ConfirmDialog from "~/components/UI/ConfirmDialog.vue";
import PropertyForm from "~/components/Properties/PropertyForm.vue";
import PropertyObligationsDialog from "~/components/Properties/PropertyObligationsDialog.vue";
import { formatDisplayDate, todayIso } from "~/utils/period";

//#region Page Metadata
definePageMeta({
  title: "Mülkler",
  requiresAuth: true,
  middleware: ["permission"],
  permissions: ["Properties.Read"],
  // Modül kapalıysa /dashboard'a
  module: "properties",
});

const { t } = useI18n();

useHead({
  title: computed(() => t("properties.title")),
});
//#endregion

// İkonlar (Material Symbols)
const PROPERTY_ICONS: Record<PropertyType, string> = {
  [PropertyType.Residence]: "home",
  [PropertyType.Commercial]: "storefront",
  [PropertyType.Land]: "landscape",
  [PropertyType.SummerHouse]: "beach_access",
  [PropertyType.Other]: "home_work",
};
const OBLIGATION_ICONS: Record<PropertyObligationType, string> = {
  [PropertyObligationType.Dask]: "shield",
  [PropertyObligationType.HomeInsurance]: "verified_user",
  [PropertyObligationType.LeaseContract]: "description",
  [PropertyObligationType.Other]: "receipt_long",
};
const propertyIcon = (type: PropertyType) => PROPERTY_ICONS[type] ?? "home_work";
const obligationIcon = (type: PropertyObligationType) => OBLIGATION_ICONS[type] ?? "receipt_long";

//#region Composables
const { formatMoney } = useMoney();
const { hasPermission } = useAuth();
const { getPeople } = usePeople();
const { getCategories } = useCategories();
const { getPaymentMethods } = usePaymentMethods();
const {
  getTypeLabel,
  getPropertyTypeLabel,
  getProperties,
  getObligations,
  getSummary,
  getPropertySummary,
  createProperty,
  updateProperty,
  deleteProperty,
} = useProperties();
//#endregion

const canCreate = computed(() => hasPermission("Properties.Create"));
const canUpdate = computed(() => hasPermission("Properties.Update"));
const canDelete = computed(() => hasPermission("Properties.Delete"));

const netClass = (value: number) => (value < 0 ? "prop-neg" : "prop-pos");

//#region Rozetler (bugüne göre frontend'de)
const today = todayIso();
const in30Days = (() => {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 30);
  return d.toISOString().slice(0, 10);
})();

const daysUntil = (iso: string) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);

// Geçerlilik sonuna göre rozet: geçmiş → gecikti, 30 gün içinde → kalan gün, sonrası → geçerli
const validityBadge = (validUntil: string) => {
  const days = daysUntil(validUntil);
  if (days < 0) return { cls: "ab-badge--err", text: t("vehicles.badge.late", { days: -days }, -days) };
  if (validUntil <= in30Days) return { cls: "ab-badge--warn", text: days === 0 ? t("vehicles.upcoming.today") : t("vehicles.upcoming.daysLeft", { days }, days) };
  return { cls: "ab-badge--ok", text: t("vehicles.badge.valid") };
};

// Kartta en acil hatırlatma (diğer gider hariç; hiçbir toplama girmez)
const cardBadge = (property: Property) => {
  if (!property.isActive) return { cls: "", text: t("vehicles.badge.inactive") };
  const urgent = (property.current ?? [])
    .filter((c) => c.type !== PropertyObligationType.Other && c.validUntil <= in30Days)
    .sort((a, b) => a.validUntil.localeCompare(b.validUntil))[0];
  if (!urgent) return { cls: "ab-badge--ok", text: t("vehicles.badge.allValid") };
  const b = validityBadge(urgent.validUntil);
  return { cls: b.cls, text: `${getTypeLabel(urgent.type)} · ${b.text}` };
};
//#endregion

//#region Tanımlar
const people = ref<{ id: number; name: string }[]>([]);
const categories = ref<{ id: number; name: string }[]>([]);
const paymentMethods = ref<PaymentMethod[]>([]);
const loadProperties = async (page = 1, pageSize = 10, searchTerm = "") => getProperties(page, pageSize, searchTerm);
//#endregion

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
  handlePageChange,
  loadItemsData,
} = useCrudOperations({
  loadItems: loadProperties,
  createItem: createProperty,
  updateItem: updateProperty,
  deleteItem: deleteProperty,
  itemName: () => t("properties.itemName"),
  serverSidePagination: true,
  initialPageSize: 10,
});

const totalPages = computed(() => Math.max(1, Math.ceil(totalCount.value / pageSize.value)));

//#region Yıl ve görünüm
const year = ref(Number(today.slice(0, 4)));
const view = ref<"detail" | "all">("detail");

// Tüm mülkler özeti (yalnızca o görünümdeyken alınır)
const allSummary = ref<PropertiesYearSummary | null>(null);
const allLoading = ref(false);
let allRequest = 0;
const loadAllSummary = async () => {
  const request = ++allRequest;
  allLoading.value = true;
  try {
    const result = await getSummary(year.value);
    if (request === allRequest) allSummary.value = result ?? null;
  } catch {
    if (request === allRequest) allSummary.value = null;
  } finally {
    if (request === allRequest) allLoading.value = false;
  }
};

// Güncel sözleşmelerin aylık kira toplamı
const monthlyRentTotal = computed(() => (allSummary.value?.properties ?? []).reduce((sum, p) => sum + (p.lease?.amount ?? 0), 0));

// Özet tablosundan bir mülke geçiş: mülk o sayfada yoksa liste baştan yüklenir
const showProperty = async (id: number) => {
  view.value = "detail";
  if (!(items.value as Property[]).some((p) => p.id === id)) {
    await loadItemsData(1, pageSize.value, searchTerm.value);
  }
  if ((items.value as Property[]).some((p) => p.id === id)) selectedId.value = id;
};
//#endregion

//#region Seçili mülk
const selectedId = ref<number | null>(null);
const selected = computed<Property | null>(() => (items.value as Property[]).find((p) => p.id === selectedId.value) ?? null);
watch(items, (list) => {
  const properties = list as Property[];
  if (!properties.some((p) => p.id === selectedId.value)) selectedId.value = properties[0]?.id ?? null;
});

// Seçili mülkün yıllık özeti
const summary = ref<PropertyYearSummary | null>(null);
const summaryLoading = ref(false);
let summaryRequest = 0;
const loadSummary = async () => {
  const id = selectedId.value;
  const request = ++summaryRequest;
  if (!id) {
    summary.value = null;
    return;
  }
  summaryLoading.value = true;
  try {
    const result = await getPropertySummary(id, year.value);
    if (request === summaryRequest) summary.value = result ?? null;
  } catch {
    if (request === summaryRequest) summary.value = null;
  } finally {
    if (request === summaryRequest) summaryLoading.value = false;
  }
};

// Satır: aylık ortalama yalnızca kaydı olan aylar üzerinden
type LineRow = PropertySummaryLine & { monthCount: number; average: number | null };
const toRows = (lines: PropertySummaryLine[] | undefined): LineRow[] =>
  (lines ?? []).map((line) => {
    const monthCount = line.months.filter((m) => m !== null).length;
    return { ...line, monthCount, average: monthCount ? Math.round((line.total / monthCount) * 100) / 100 : null };
  });

const lineGroups = computed(() => [
  { key: "income" as const, title: t("properties.incomeLines"), empty: t("properties.noIncome"), lines: toRows(summary.value?.incomeLines) },
  { key: "expense" as const, title: t("properties.expenseLines"), empty: t("properties.noExpense"), lines: toRows(summary.value?.expenseLines) },
]);

// Gelir satırları yıllık tablo kalemidir; gider satırı ya harcama kategorisi ya da yıllık tablo kalemi
const lineSourceLabel = (group: "income" | "expense", source: PropertySummaryLine["source"]) =>
  group === "income" || source === "manual" ? t("properties.source.ledger") : t("properties.source.expenses");

const obligations = ref<PropertyObligation[]>([]);
const obligationsLoading = ref(false);
let obligationsRequest = 0;
const loadObligations = async () => {
  const id = selectedId.value;
  const request = ++obligationsRequest;
  if (!id) {
    obligations.value = [];
    return;
  }
  obligationsLoading.value = true;
  try {
    const result = await getObligations(id);
    if (request === obligationsRequest) obligations.value = result ?? [];
  } catch {
    if (request === obligationsRequest) obligations.value = [];
  } finally {
    if (request === obligationsRequest) obligationsLoading.value = false;
  }
};

watch(selectedId, () => {
  loadObligations();
  loadSummary();
});
watch(year, () => {
  loadSummary();
  if (view.value === "all") loadAllSummary();
});
watch(view, (v) => {
  if (v === "all") loadAllSummary();
});

// Rozet yalnızca türün güncel kaydında (eski kayıtlar geçmiştir); diğer giderde yok
const obligationRows = computed(() => {
  const current = selected.value?.current ?? [];
  return [...obligations.value]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((o) => {
      const isCurrent = current.some((c) => c.type === o.type && c.validUntil === o.validUntil);
      return {
        ...o,
        badge: isCurrent && o.type !== PropertyObligationType.Other && selected.value?.isActive ? validityBadge(o.validUntil) : null,
      };
    });
});

// İşlem değişince liste (rozetler), işlemler ve özet (bağlı harcama) yenilenir
const refreshAll = async () => {
  await loadItemsData(currentPage.value, pageSize.value, searchTerm.value);
  await Promise.all([loadObligations(), loadSummary()]);
};
//#endregion

//#region İşlemler penceresi
const obligationsDialog = ref(false);
const activeProperty = ref<Property | null>(null);

// editId verilirse pencere o işlem düzenlenir halde açılır
const editObligationId = ref<number | null>(null);
const openObligations = (property: Property, editId: number | null = null) => {
  activeProperty.value = property;
  editObligationId.value = editId;
  obligationsDialog.value = true;
};
//#endregion

//#region Lifecycle
onMounted(async () => {
  const [peopleRes, categoryRes, paymentMethodRes] = await Promise.all([
    getPeople(1, 1000, ""),
    getCategories(1, 1000, ""),
    getPaymentMethods(1, 1000, ""),
  ]);
  people.value = peopleRes?.data?.items || [];
  categories.value = categoryRes?.data?.items || [];
  paymentMethods.value = paymentMethodRes?.data?.items || [];
  await loadItemsData(1, pageSize.value, "");
});
//#endregion
</script>

<style scoped>
.prop-head { gap: 16px; }
.prop-year { min-width: 56px; }
.prop { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; }
.prop-list { flex: 1 1 280px; max-width: 380px; min-width: 0; display: flex; flex-direction: column; gap: 10px; }
.prop-card {
  background: var(--ab-card);
  border: 1px solid var(--ab-bd);
  border-radius: 16px;
  padding: 14px;
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  text-align: left;
  color: var(--ab-ink);
}
.prop-card--on { border: 2px solid var(--ab-pri); padding: 13px; }
.prop-off { opacity: 0.7; }
.prop-card__text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.prop-card__name { font: 600 15px Inter, sans-serif; }
.prop-card__badge { align-self: flex-start; margin-top: 4px; }
.prop-add {
  height: 44px;
  border-radius: 12px;
  border: 1px dashed var(--ab-fbd);
  background: transparent;
  color: var(--ab-pri);
  font: 600 14px Inter, sans-serif;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.prop-pager { display: flex; align-items: center; justify-content: center; gap: 8px; font: 500 13px Inter, sans-serif; color: var(--ab-ink2); }
.prop-pager .ab-icon-btn { width: 34px; height: 34px; }
.prop-pager .ab-icon-btn:disabled { opacity: 0.4; cursor: default; }
.prop-panel { flex: 999 1 520px; min-width: 0; }
.prop-panel__head { padding: 18px 20px; display: flex; gap: 16px; align-items: flex-start; flex-wrap: wrap; border-bottom: 1px solid var(--ab-bd); }
.prop-panel__titles { flex: 1; min-width: 180px; display: flex; flex-direction: column; gap: 4px; }
.prop-panel__name { font: 700 19px Inter, sans-serif; }
.prop-panel__address { display: flex; align-items: center; gap: 4px; }
.prop-panel__actions { display: flex; align-items: center; gap: 4px; }

/* Yıllık özet rakamları (yıllık tablo sayfasındaki gibi) */
.prop-kpis { display: flex; gap: 28px; flex-wrap: wrap; font-variant-numeric: tabular-nums; }
.prop-section { padding: 16px 20px; border-bottom: 1px solid var(--ab-bd); }
.prop-kpi { display: flex; flex-direction: column; }
.prop-kpi span { font: 500 12px Inter, sans-serif; color: var(--ab-ink2); }
.prop-kpi b { font: 700 18px Inter, sans-serif; color: var(--ab-ink); }
.prop-pos { color: var(--ab-okt) !important; }
.prop-neg { color: var(--ab-err) !important; }

/* Gelir ve gider satırları: dar panelde de taşmaz */
.prop-lines { border-bottom: 1px solid var(--ab-bd); }
.prop-lines__title { padding: 14px 20px 4px; font: 700 14px Inter, sans-serif; color: var(--ab-ink); }
.prop-lines__title--ops { padding-bottom: 8px; }
.prop-line-table {
  --ab-cols: minmax(0, 1fr) minmax(90px, auto) minmax(100px, auto);
  --ab-table-min: 0;
}
.prop-line-table .ab-table__head, .prop-line-table .ab-table__row { padding: 0 20px; }
.prop-line-table .ab-table__head { height: 34px; }
.prop-line__name { display: flex; flex-direction: column; min-width: 0; padding: 6px 0; }
.prop-line__source { font-size: 12px; }

.prop-table {
  --ab-cols: minmax(140px, 1fr) 92px 120px 104px 36px;
  --ab-table-min: 560px;
}
.prop-valid { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; padding: 6px 0; }
.prop-table .ab-table__head, .prop-table .ab-table__row { padding: 0 20px; }
.prop-empty { padding: 32px 20px; text-align: center; font: 500 14px Inter, sans-serif; color: var(--ab-ink2); border-top: 1px solid var(--ab-bd); }
.prop-empty--sm { padding: 14px 20px; }

/* Tüm mülkler tablosu */
.prop-all-table {
  --ab-cols: minmax(150px, 1.4fr) minmax(100px, 1fr) 190px 110px 130px 130px 130px;
  --ab-table-min: 1000px;
}
.prop-all-row { width: 100%; background: transparent; border-left: 0; border-right: 0; border-bottom: 0; text-align: left; cursor: pointer; }
.prop-total-row { font-weight: 700; background: var(--ab-hov); }
.prop-note { font: 400 13px Inter, sans-serif; color: var(--ab-ink2); }
@media (max-width: 700px) {
  .prop-list { max-width: none; }
}
</style>
