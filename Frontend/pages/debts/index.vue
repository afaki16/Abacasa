<template>
  <div class="ab-stack">
    <!-- Özet kartları (hanenin bütün borçları) -->
    <div class="ab-grid ab-grid--stats">
      <div class="ab-card ab-card--pad debt-stat">
        <span class="ab-card__label">{{ t('debts.summary.openTotal') }}</span>
        <span class="ab-card__value">{{ formatMoney(summary?.openTotalInTry) }}</span>
        <span v-if="missingRateLabels.length" class="ab-note ab-note--sm"><AbIcon name="warning" :size="16" />{{ t('debts.summary.missingRate', { currencies: missingRateLabels.join(', ') }) }}</span>
        <span v-else class="ab-card__label">{{ t('debts.summary.openCount', { count: summary?.openCount ?? 0 }, summary?.openCount ?? 0) }}</span>
      </div>
      <div class="ab-card ab-card--pad debt-stat">
        <span class="ab-card__label">{{ t('debts.summary.tryDebt') }}</span>
        <span class="ab-card__value ab-card__value--sm">{{ formatMoney(summary?.openTry ?? 0) }}</span>
      </div>
      <div class="ab-card ab-card--pad debt-stat">
        <span class="ab-card__label">{{ t('debts.summary.paidTotal') }}</span>
        <span class="ab-card__value ab-card__value--sm">{{ formatMoney(summary?.paidTotalInTry ?? 0) }}</span>
      </div>
      <div v-for="f in summary?.foreign ?? []" :key="f.currency" class="ab-card ab-card--pad debt-stat">
        <span class="ab-card__label">{{ foreignCardTitle(f.currency) }}</span>
        <span class="ab-card__value ab-card__value--sm">{{ formatAmount(f.open, f.currency) }}</span>
        <span class="ab-card__label">≈ {{ formatMoney(f.openInTry) }}</span>
      </div>
      <div class="ab-card ab-card--pad debt-stat">
        <div class="debt-stat__head">
          <span class="ab-card__label">{{ t('debts.summary.rates') }}</span>
          <button v-if="canEditRate" type="button" class="ab-btn ab-btn--text ab-btn--sm" @click="rateDialog = true">{{ t('common.update') }}</button>
        </div>
        <div v-for="r in summary?.rates ?? []" :key="r.currency" class="debt-rate">
          <span class="debt-rate__name">{{ currencyLabel(r.currency) }}</span>
          <span class="ab-num">{{ formatMoney(r.rate) }}</span>
          <span class="ab-badge ab-badge--sm" :class="r.source === 'TCMB' ? 'ab-badge--tq' : 'ab-badge--pri'">{{ r.source === 'TCMB' ? 'TCMB' : t('exchangeRates.manual') }}</span>
        </div>
        <span v-if="!summary?.rates?.length" class="ab-card__label">{{ t('debts.summary.noRates') }}</span>
      </div>
    </div>

    <!-- Filtreler -->
    <div class="ab-row">
      <AbFilterSelect v-model="filterStatus" :label="t('debts.columns.status')" :options="statusOptions" />
      <AbFilterSelect v-model="filterCreditor" :label="t('debts.columns.creditor')" :all-label="t('common.all')" :options="people.map((p) => ({ value: p.id, title: p.name }))" />
      <AbFilterSelect v-model="filterCurrency" :label="t('debts.filters.currency')" :all-label="t('common.all')" :options="currencyOptions" />
      <span class="ab-spacer" />
      <button v-if="canCreate" type="button" class="ab-btn ab-btn--outline" @click="openCreateDialog"><AbIcon name="add" />{{ t('debts.add') }}</button>
    </div>

    <!-- Borçlar: alacaklı ve kaynağa (not) göre gruplu tablolar -->
    <section v-for="g in groups" :key="g.key" class="ab-card ab-card--clip debt-group">
      <button type="button" class="debt-group__head" :aria-expanded="!collapsed.has(g.key)" :title="t('debts.toggleGroup')" @click="toggleGroup(g.key)">
        <span class="debt-group__titles">
          <span class="debt-group__title">{{ g.title }}</span>
          <span class="ab-card__label">{{ t('debts.groupMeta', { count: g.items.length, total: money(g.total, g.items[0]), paid: money(g.paid, g.items[0]), remaining: money(g.remaining, g.items[0]) }) }}</span>
        </span>
        <span class="debt-group__bar"><span class="ab-bar"><span :style="{ width: `${g.pct}%` }" /></span></span>
        <AbIcon :name="collapsed.has(g.key) ? 'expand_more' : 'expand_less'" fill :size="22" />
      </button>
      <div v-if="!collapsed.has(g.key)" class="ab-card--scroll">
        <div class="ab-table debt-table">
          <div class="ab-table__head">
            <span>{{ t('debts.columns.date') }}</span>
            <span class="ab-r">{{ t('debts.columns.amount') }}</span>
            <span class="ab-r">{{ t('debts.columns.paid') }}</span>
            <span>{{ t('debts.columns.lastPayment') }}</span>
            <span class="ab-r">{{ t('debts.columns.remaining') }}</span>
            <span>{{ t('debts.columns.status') }}</span>
            <span />
          </div>
          <div v-for="d in g.items" :key="d.id" class="ab-table__row">
            <span class="ab-num">{{ formatDisplayDate(d.date) }}</span>
            <span class="ab-r debt-cell">
              <span class="ab-num ab-cell-strong">{{ money(d.amount, d) }}</span>
              <span v-if="isForeignDebt(d)" class="debt-cell__sub">{{ d.amountInTryAtDate != null ? t('debts.tryAtRate', { amount: formatMoney(d.amountInTryAtDate), rate: formatMoney(d.rateAtDate ?? 0) }) : t('debts.noRateAtDate') }}</span>
            </span>
            <span class="ab-r debt-cell">
              <span class="ab-num ab-cell-muted">{{ money(d.paidAmount, d) }}</span>
              <span v-if="isForeignDebt(d) && d.paidAmount > 0" class="debt-cell__sub">≈ {{ formatMoney(d.paidInTry) }}</span>
            </span>
            <span class="ab-num ab-cell-muted">{{ d.lastPaymentDate ? formatDisplayDate(d.lastPaymentDate) : '—' }}</span>
            <span class="ab-r debt-cell">
              <span class="ab-num ab-cell-strong">{{ money(d.remaining, d) }}</span>
              <span v-if="isForeignDebt(d) && d.remaining > 0 && d.remainingInTry != null" class="debt-cell__sub">{{ t('debts.tryAtCurrent', { amount: formatMoney(d.remainingInTry) }) }}</span>
            </span>
            <span><span class="ab-badge" :class="d.isClosed ? 'ab-badge--ok' : 'ab-badge--warn'">{{ d.isClosed ? t('debts.status.closed') : t('debts.status.open') }}</span></span>
            <span class="ab-cell-actions">
              <button type="button" class="ab-icon-btn ab-icon-btn--row" :title="t('debts.payments.button')" @click="openPayments(d)"><AbIcon name="payments" /></button>
              <button v-if="canUpdate" type="button" class="ab-icon-btn ab-icon-btn--row" :title="t('common.edit')" @click="openEditDialog(d)"><AbIcon name="edit" /></button>
              <button v-if="canDelete" type="button" class="ab-icon-btn ab-icon-btn--row ab-icon-btn--danger" :title="t('common.delete')" @click="openDeleteDialog(d)"><AbIcon name="delete" /></button>
            </span>
          </div>
        </div>
      </div>
    </section>
    <div v-if="!items.length" class="ab-card ab-empty">
      <span class="ab-empty__icon"><AbIcon name="account_balance_wallet" :size="28" /></span>
      <span class="ab-empty__title">{{ isLoading ? t('debts.loading') : t('debts.empty') }}</span>
    </div>
    <div v-if="totalCount > pageSize" class="ab-card ab-card--clip">
      <AbPager :page="currentPage" :page-size="pageSize" :total="totalCount" @page-change="handlePageChange" @page-size-change="handlePageSizeChange" />
    </div>
  </div>

  <!-- Create/Edit Drawer -->
  <ResizableDrawer
    v-model="dialogs.create"
    :title="isEditMode ? t('debts.editTitle') : t('debts.add')"
    :subtitle="isEditMode ? t('debts.editSubtitle') : t('debts.createSubtitle')"
    icon="mdi-hand-coin"
    :default-width="600"
    :min-width="400"
  >
    <DebtForm
      :debt="selectedItem"
      :people="people"
      :loading="isLoading"
      @submit="handleSubmit"
      @cancel="closeCreateDialog"
    />
  </ResizableDrawer>

  <!-- Ödemeler -->
  <DebtPaymentsDialog
    v-model="paymentsDialog"
    :debt-id="paymentsDebtId"
    :rates="summary?.rates ?? []"
    @changed="refreshAll"
  />

  <!-- Kur -->
  <ExchangeRateDialog v-model="rateDialog" @changed="refreshAll" />

  <!-- Confirm Delete Dialog -->
  <ConfirmDialog
    v-model="dialogs.delete"
    :title="t('debts.deleteTitle')"
    :message="t('debts.deleteConfirm', { creditor: itemToDelete?.creditorName ?? '', amount: itemToDelete ? money(itemToDelete.amount, itemToDelete) : '' })"
    type="error"
    :confirm-text="t('common.delete')"
    :loading="isDeleting"
    @confirm="confirmDelete"
    @cancel="closeDeleteDialog"
  />
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import type { Debt, DebtSummary } from "~/types";
import { Currency } from "~/types";
import ResizableDrawer from "~/components/UI/ResizableDrawer.vue";
import ConfirmDialog from "~/components/UI/ConfirmDialog.vue";
import DebtForm from "~/components/Debts/DebtForm.vue";
import DebtPaymentsDialog from "~/components/Debts/DebtPaymentsDialog.vue";
import ExchangeRateDialog from "~/components/Debts/ExchangeRateDialog.vue";
import { formatDisplayDate } from "~/utils/period";

//#region Page Metadata
definePageMeta({
  title: "Borçlar",
  requiresAuth: true,
  middleware: ["permission"],
  permissions: ["Debts.Read"],
  // Modül kapalıysa /dashboard'a
  module: "debts",
});

const { t } = useI18n();

useHead({
  title: computed(() => t("debts.title")),
});
//#endregion

//#region Composables
const { formatMoney, formatAmount, currencyLabel, formatOpenLine } = useMoney();
const { hasPermission } = useAuth();
const { getPeople } = usePeople();
const { currencyOptions, getDebts, getDebtSummary, createDebt, updateDebt, deleteDebt } = useDebts();
//#endregion

const canCreate = computed(() => hasPermission("Debts.Create"));
const canUpdate = computed(() => hasPermission("Debts.Update"));
const canDelete = computed(() => hasPermission("Debts.Delete"));
const canEditRate = computed(() => hasPermission("ExchangeRates.Create"));

// Açığı olup kuru olmayan birimler (TL karşılığı hesaplanamaz)
const missingRateLabels = computed(() =>
  (summary.value?.foreign ?? []).filter((f) => f.openInTry === null).map((f) => currencyLabel(f.currency))
);

const foreignCardTitle = (currency: Currency) =>
  currency === Currency.QuarterGold ? t("debts.summary.goldDebt") : t("debts.summary.foreignDebt", { currency: currencyLabel(currency) });

// Tutar borcun kendi biriminde gösterilir (çeyrek altın adet)
const money = (amount: number, debt: Debt) => formatAmount(amount, debt.currency);
const isForeignDebt = (d: Debt) => d.currency !== Currency.TRY;

//#region Kişiler (form ve filtre için)
const people = ref<{ id: number; name: string }[]>([]);

const loadPeople = async () => {
  const peopleRes = await getPeople(1, 1000, "");
  people.value = peopleRes?.data?.items || [];
};
//#endregion

//#region Filtreler, liste ve özet
const statusOptions = computed(() => [
  { value: "open", title: t("debts.status.open") },
  { value: "closed", title: t("debts.filters.closed") },
  { value: "all", title: t("debts.filters.all") },
]);
const filterStatus = ref<"open" | "closed" | "all">("open");
const filterCreditor = ref<number | null>(null);
const filterCurrency = ref<Currency | null>(null);
const summary = ref<DebtSummary | null>(null);

const currentFilters = () => ({
  isClosed: filterStatus.value === "all" ? undefined : filterStatus.value === "closed",
  creditorPersonId: filterCreditor.value ?? undefined,
  currency: filterCurrency.value ?? undefined,
});

// Özet hanenin tüm borçlarını kapsar; filtrelerden bağımsızdır
const loadSummary = async () => {
  try {
    summary.value = await getDebtSummary();
  } catch {
    summary.value = null;
  }
};

// Liste her yüklendiğinde (ekle/düzenle/sil/sayfa/arama) özet de yenilenir
const loadDebts = async (page = 1, pageSize = 10, searchTerm = "") => {
  const [response] = await Promise.all([
    getDebts(page, pageSize, searchTerm, currentFilters()),
    loadSummary(),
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
  loadItems: loadDebts,
  createItem: createDebt,
  updateItem: updateDebt,
  deleteItem: deleteDebt,
  itemName: () => t("debts.itemName"),
  serverSidePagination: true,
  // Gruplar sayfalar arasında bölünmesin
  initialPageSize: 500,
});

let ready = false;
watch([filterStatus, filterCreditor, filterCurrency], () => {
  if (ready) loadItemsData(1, pageSize.value, searchTerm.value);
});

// Ödeme ya da kur değişince liste ve özet yenilenir
const refreshAll = async () => {
  await loadItemsData(currentPage.value, pageSize.value, searchTerm.value);
};


// Gruplar: alacaklı + not (kaynak) + para birimi; kalemler tarihe göre yeniden eskiye, gruplar kalana göre
type DebtGroup = { key: string; title: string; items: Debt[]; total: number; paid: number; remaining: number; pct: number };
const groups = computed<DebtGroup[]>(() => {
  const map = new Map<string, DebtGroup>();
  for (const d of items.value as Debt[]) {
    const note = d.note?.trim() || "";
    const key = `${d.creditorPersonId}|${note}|${d.currency}`;
    let g = map.get(key);
    if (!g) {
      g = { key, title: note ? `${d.creditorName} · ${note}` : d.creditorName, items: [], total: 0, paid: 0, remaining: 0, pct: 0 };
      map.set(key, g);
    }
    g.items.push(d);
    g.total += d.amount;
    g.paid += d.paidAmount;
    g.remaining += d.remaining;
  }
  return [...map.values()]
    .map((g) => ({ ...g, items: g.items.sort((x, y) => y.date.localeCompare(x.date)), pct: g.total > 0 ? Math.min(100, Math.round((g.paid / g.total) * 100)) : 0 }))
    .sort((x, y) => y.remaining - x.remaining || x.title.localeCompare(y.title, "tr"));
});

// Kapalı gruplar (varsayılan hepsi açık)
const collapsed = ref(new Set<string>());
const toggleGroup = (key: string) => {
  const next = new Set(collapsed.value);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  collapsed.value = next;
};

//#region Ödemeler ve kur pencereleri
const paymentsDialog = ref(false);
const paymentsDebtId = ref<number | null>(null);
const rateDialog = ref(false);

const openPayments = (debt: Debt) => {
  paymentsDebtId.value = debt.id;
  paymentsDialog.value = true;
};
//#endregion

//#region Lifecycle
onMounted(async () => {
  await loadPeople();
  await loadItemsData(1, pageSize.value, "");
  ready = true;
});
//#endregion
</script>

<style scoped>
.debt-stat { display: flex; flex-direction: column; gap: 2px; }
.debt-stat__head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.debt-rate { display: flex; align-items: center; gap: 8px; font: 500 13px Inter, sans-serif; padding-top: 4px; }
.debt-rate__name { flex: 1; font-weight: 600; }
.debt-group__head {
  width: 100%; display: flex; align-items: center; gap: 16px; padding: 16px 20px;
  border: none; background: transparent; color: var(--ab-ink); text-align: left; cursor: pointer;
}
.debt-group__head:hover { background: var(--ab-hov); }
.debt-group__titles { display: flex; flex-direction: column; gap: 2px; flex: 1; min-width: 0; }
.debt-group__title { font: 700 16px Inter, sans-serif; }
.debt-group__bar { display: block; width: 160px; flex: none; }
.debt-group__bar .ab-bar { display: block; width: 100%; }
.debt-table {
  --ab-cols: 110px minmax(150px, 1.3fr) minmax(110px, 1fr) 110px minmax(120px, 1fr) 100px 130px;
  --ab-table-min: 920px;
}
.debt-table .ab-table__head, .debt-table .ab-table__row { padding: 0 20px; }
.debt-table .ab-table__row { min-height: 60px; }
.debt-cell { display: flex; flex-direction: column; align-items: flex-end; gap: 1px; }
.debt-cell__sub { font: 400 12px Inter, sans-serif; color: var(--ab-mut); font-variant-numeric: tabular-nums; white-space: nowrap; }
@media (max-width: 700px) {
  .debt-group__bar { display: none; }
}
</style>
