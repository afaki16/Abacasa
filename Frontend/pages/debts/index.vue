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
      <label class="ab-filter">{{ t('debts.columns.status') }}
        <select v-model="filterStatus">
          <option v-for="o in statusOptions" :key="o.value" :value="o.value">{{ o.title }}</option>
        </select>
      </label>
      <label class="ab-filter">{{ t('debts.columns.creditor') }}
        <select v-model="filterCreditor">
          <option :value="null">{{ t('common.all') }}</option>
          <option v-for="p in people" :key="p.id" :value="p.id">{{ p.name }}</option>
        </select>
      </label>
      <label class="ab-filter">{{ t('debts.filters.currency') }}
        <select v-model="filterCurrency">
          <option :value="null">{{ t('common.all') }}</option>
          <option v-for="c in currencyOptions" :key="c.value" :value="c.value">{{ c.title }}</option>
        </select>
      </label>
      <span class="ab-spacer" />
      <button v-if="canCreate" type="button" class="ab-btn ab-btn--outline" @click="openCreateDialog"><AbIcon name="add" />{{ t('debts.add') }}</button>
    </div>

    <div class="ab-grid ab-grid--wide-two">
      <!-- Borç listesi -->
      <section class="ab-card ab-card--clip">
        <h2 class="ab-card__title debt-list__title">{{ t('debts.title') }}</h2>
        <button
          v-for="d in items"
          :key="d.id"
          type="button"
          class="debt-row"
          :class="{ 'debt-row--on': d.id === selectedId }"
          @click="selectedId = d.id"
        >
          <span class="debt-row__line">
            <span class="debt-row__main">
              <span class="debt-row__title">{{ debtTitle(d) }}</span>
              <span class="ab-list__meta">{{ t('debts.creditorLine', { name: d.creditorName }) }}<template v-if="d.isClosed"> · {{ t('debts.status.closed') }}</template></span>
            </span>
            <span class="debt-row__amt">
              <span class="debt-row__left">{{ money(d.remaining, d) }}</span>
              <span class="ab-list__meta">{{ t('debts.remainingOf', { total: money(d.amount, d) }) }}</span>
            </span>
          </span>
          <span class="ab-bar"><span :style="{ width: `${paidPct(d)}%` }" /></span>
        </button>
        <div v-if="!items.length" class="ab-empty">
          <span class="ab-empty__icon"><AbIcon name="account_balance_wallet" :size="28" /></span>
          <span class="ab-empty__title">{{ isLoading ? t('debts.loading') : t('debts.empty') }}</span>
        </div>
        <div v-if="totalPages > 1" class="debt-pager">
          <span>{{ t('expenses.pageOf', { page: currentPage, total: totalPages }) }}</span>
          <button type="button" class="ab-icon-btn" :disabled="currentPage <= 1" :aria-label="t('dataTable.previousPage')" @click="handlePageChange(currentPage - 1)"><AbIcon name="chevron_left" /></button>
          <button type="button" class="ab-icon-btn" :disabled="currentPage >= totalPages" :aria-label="t('dataTable.nextPage')" @click="handlePageChange(currentPage + 1)"><AbIcon name="chevron_right" /></button>
        </div>
      </section>

      <!-- Seçili borç -->
      <section v-if="selected" class="ab-card ab-card--pad debt-detail">
        <div class="debt-detail__head">
          <div class="debt-detail__titles">
            <span class="debt-detail__title">{{ debtTitle(selected) }}</span>
            <span class="ab-card__label">{{ t('debts.partiesLine', { creditor: selected.creditorName, debtor: selected.debtorName || t('debts.household') }) }}</span>
          </div>
          <div class="debt-detail__actions">
            <button v-if="canUpdate" type="button" class="ab-icon-btn ab-icon-btn--row" :title="t('common.edit')" @click="openEditDialog(selected)"><AbIcon name="edit" /></button>
            <button v-if="canDelete" type="button" class="ab-icon-btn ab-icon-btn--row ab-icon-btn--danger" :title="t('common.delete')" @click="openDeleteDialog(selected)"><AbIcon name="delete" /></button>
            <button type="button" class="ab-btn ab-btn--primary ab-btn--md" @click="openPayments(selected)"><AbIcon name="payments" :size="18" />{{ t('debts.payments.button') }}</button>
          </div>
        </div>
        <div class="ab-bar ab-bar--8"><span :style="{ width: `${paidPct(selected)}%` }" /></div>
        <div class="debt-detail__nums">
          <div><span class="ab-list__meta">{{ t('debts.columns.amount') }}</span><span>{{ money(selected.amount, selected) }}</span></div>
          <div><span class="ab-list__meta">{{ t('debts.columns.paid') }}</span><span>{{ money(selected.paidAmount, selected) }}</span></div>
          <div>
            <span class="ab-list__meta">{{ t('debts.columns.remaining') }}</span><span>{{ money(selected.remaining, selected) }}</span>
            <span v-if="selected.currency !== Currency.TRY && selected.remainingInTry !== null" class="ab-list__meta">≈ {{ formatMoney(selected.remainingInTry) }}</span>
          </div>
        </div>
        <span class="debt-detail__count">{{ t('debts.paymentCount', { count: payments.length }, payments.length) }}</span>
        <div class="debt-pays">
          <div v-for="p in payments" :key="p.id" class="debt-pay">
            <span class="ab-num debt-pay__date">{{ formatDisplayDate(p.date) }}</span>
            <span class="debt-pay__rate">{{ p.exchangeRate ? t('debts.rateLine', { rate: formatMoney(p.exchangeRate) }) : '' }}</span>
            <span class="debt-pay__amt">{{ money(p.amount, selected) }}</span>
          </div>
          <div v-if="!payments.length" class="debt-pays__empty">{{ paymentsLoading ? t('common.loading') : t('debts.noPayments') }}</div>
        </div>
      </section>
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
import type { Debt, DebtPayment, DebtSummary } from "~/types";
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
const { currencyOptions, getDebts, getDebtSummary, createDebt, updateDebt, deleteDebt, getDebtPayments } = useDebts();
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
  initialPageSize: 10,
});

let ready = false;
watch([filterStatus, filterCreditor, filterCurrency], () => {
  if (ready) loadItemsData(1, pageSize.value, searchTerm.value);
});

// Ödeme ya da kur değişince liste, özet ve seçili borcun ödemeleri yenilenir
const refreshAll = async () => {
  await loadItemsData(currentPage.value, pageSize.value, searchTerm.value);
  await loadPayments();
};

const totalPages = computed(() => Math.max(1, Math.ceil(totalCount.value / pageSize.value)));

// Borcun adı: notu, yoksa alacaklı
const debtTitle = (d: Debt) => d.note?.trim() || d.creditorName;
const paidPct = (d: Debt) => (d.amount > 0 ? Math.min(100, Math.round((d.paidAmount / d.amount) * 100)) : 0);

//#region Seçili borç ve ödemeleri (sağ panel)
const selectedId = ref<number | null>(null);
const selected = computed<Debt | null>(() => (items.value as Debt[]).find((d) => d.id === selectedId.value) ?? null);
// Liste değişince seçim listede kalmadıysa ilk borç seçilir
watch(items, (list) => {
  const debts = list as Debt[];
  if (!debts.some((d) => d.id === selectedId.value)) selectedId.value = debts[0]?.id ?? null;
});

const payments = ref<DebtPayment[]>([]);
const paymentsLoading = ref(false);
let paymentsRequest = 0;
const loadPayments = async () => {
  const id = selectedId.value;
  const request = ++paymentsRequest;
  if (!id) {
    payments.value = [];
    return;
  }
  paymentsLoading.value = true;
  try {
    const result = await getDebtPayments(id);
    if (request === paymentsRequest) payments.value = result ?? [];
  } catch {
    if (request === paymentsRequest) payments.value = [];
  } finally {
    if (request === paymentsRequest) paymentsLoading.value = false;
  }
};
watch(selectedId, loadPayments);
//#endregion
//#endregion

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
.debt-list__title { padding: 16px 18px 10px; }
.debt-row {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 18px;
  border: none;
  border-top: 1px solid var(--ab-bd);
  background: transparent;
  cursor: pointer;
  text-align: left;
  color: var(--ab-ink);
}
.debt-row:hover { background: var(--ab-hov); }
.debt-row--on, .debt-row--on:hover { background: var(--ab-pris); }
.debt-row__line { display: flex; justify-content: space-between; gap: 12px; width: 100%; }
.debt-row__main { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.debt-row__title { font: 600 15px Inter, sans-serif; }
.debt-row__amt { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.debt-row__left { font: 600 15px Inter, sans-serif; }
.debt-row > .ab-bar { width: 100%; }
.debt-pager { display: flex; align-items: center; justify-content: flex-end; gap: 8px; padding: 10px 18px; border-top: 1px solid var(--ab-bd); font: 500 13px Inter, sans-serif; color: var(--ab-ink2); }
.debt-pager .ab-icon-btn { width: 34px; height: 34px; }
.debt-pager .ab-icon-btn:disabled { opacity: 0.4; cursor: default; }
.debt-detail { display: flex; flex-direction: column; gap: 12px; }
.debt-detail__head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
.debt-detail__titles { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.debt-detail__title { font: 700 17px Inter, sans-serif; }
.debt-detail__actions { display: flex; align-items: center; gap: 4px; }
.debt-detail__nums { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; font-variant-numeric: tabular-nums; }
.debt-detail__nums > div { display: flex; flex-direction: column; gap: 2px; }
.debt-detail__nums > div > span:nth-child(2) { font: 600 15px Inter, sans-serif; }
.debt-detail__count { font: 600 13px Inter, sans-serif; color: var(--ab-ink2); padding-top: 6px; }
.debt-pays { display: flex; flex-direction: column; border: 1px solid var(--ab-bd); border-radius: 12px; }
.debt-pay { display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 0 14px; border-top: 1px solid var(--ab-bd); font: 400 14px Inter, sans-serif; }
.debt-pay:first-child { border-top: none; }
.debt-pay__date { flex: 1; }
.debt-pay__rate { color: var(--ab-ink2); font-size: 13px; }
.debt-pay__amt { font-weight: 600; font-variant-numeric: tabular-nums; min-width: 100px; text-align: right; }
.debt-pays__empty { padding: 20px 14px; text-align: center; font: 500 14px Inter, sans-serif; color: var(--ab-ink2); }
.debt-detail__note { margin: 0; font: 400 13px Inter, sans-serif; color: var(--ab-ink2); white-space: pre-line; }
</style>
