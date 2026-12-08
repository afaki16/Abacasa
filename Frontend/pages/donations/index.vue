<template>
  <!-- Dönem seçici üst çubukta -->
  <PeriodSelector
    ref="periodSelectorRef"
    v-model="period"
    :payment-methods="paymentMethods"
    allow-all
  />

  <div class="ab-stack">
    <div class="ab-grid don-grid">
      <!-- Dönem toplamı ve türe göre -->
      <section class="ab-card ab-card--pad don-total">
        <div class="don-total__head">
          <div class="don-total__sum">
            <span class="ab-card__label">{{ period.start ? t('budget.periodTotal') : t('budget.allTimeTotal') }}</span>
            <span class="ab-card__value ab-card__value--lg">{{ formatMoney(summary?.total ?? 0) }}</span>
            <span class="ab-card__label">{{ t('budget.recordCount', { count: summary?.count ?? 0 }, summary?.count ?? 0) }}</span>
          </div>
          <button v-if="canCreate" type="button" class="ab-btn ab-btn--outline ab-btn--md" @click="openCreateDialog">{{ t('donations.add') }}</button>
        </div>
        <span v-if="donationExtras && (summary?.fundDistributedCount ?? 0) > 0" class="ab-note ab-note--info">
          <AbIcon name="info" :size="18" />{{ t('donations.fundDistributedNote', { amount: formatMoney(summary?.fundDistributedTotal ?? 0) }) }}
        </span>
        <span class="don-sub">{{ t('donations.byKind') }}</span>
        <div v-for="(row, i) in kindRows" :key="row.key" class="don-bar-row" :class="{ 'don-bar-row--first': i === 0 }">
          <div class="don-bar-row__line">
            <span class="don-bar-row__name">{{ row.name }}</span>
            <span class="don-bar-row__pct">{{ row.pct }}%</span>
            <span class="don-bar-row__amt">{{ formatMoney(row.total) }}</span>
          </div>
          <div class="ab-bar ab-bar--tq"><span :style="{ width: `${row.pct}%` }" /></div>
        </div>
        <span v-if="!kindRows.length" class="ab-muted">{{ t('budget.noRecords') }}</span>
        <!-- Verene göre (kişi kırılımı) -->
        <template v-if="giverRows.length">
          <span class="don-sub">{{ t('donations.byGiver') }}</span>
          <div v-for="(row, i) in giverRows" :key="row.key" class="don-bar-row" :class="{ 'don-bar-row--first': i === 0 }">
            <div class="don-bar-row__line">
              <span class="don-bar-row__name">{{ row.name }}<span class="don-bar-row__count"> · {{ t('budget.recordCount', { count: row.count }, row.count) }}</span></span>
              <span class="don-bar-row__pct">{{ row.pct }}%</span>
              <span class="don-bar-row__amt">{{ formatMoney(row.total) }}</span>
            </div>
            <div class="ab-bar"><span :style="{ width: `${row.pct}%` }" /></div>
          </div>
        </template>
      </section>

      <div class="ab-stack">
        <!-- Bağış hedefleri (modül açıksa) -->
        <section v-if="showTargets" class="ab-card ab-card--pad don-side">
          <div class="ab-card__head">
            <h2 class="ab-card__title">{{ t('donations.targetsTitle', { year: period.year }) }}</h2>
            <NuxtLink to="/donation-targets" class="ab-btn ab-btn--text">{{ t('dashboard.upcoming.all') }}</NuxtLink>
          </div>
          <div v-for="(g, i) in goals" :key="g.kind" class="don-bar-row" :class="{ 'don-bar-row--first': i === 0 }">
            <div class="don-bar-row__line">
              <span class="don-bar-row__name don-bar-row__name--strong">{{ getKindLabel(g.kind) }}</span>
              <span class="don-goal-pct">{{ g.done ? t('donations.targetDone') : `${g.pct}%` }}</span>
            </div>
            <div class="ab-bar ab-bar--tq ab-bar--8"><span :style="{ width: `${Math.min(g.pct, 100)}%` }" /></div>
            <div class="don-goal-meta">
              <span>{{ t('donations.targetGiven', { amount: formatMoney(g.given) }) }}</span>
              <span>{{ t('donations.targetAmount', { amount: formatMoney(g.target) }) }}</span>
            </div>
            <!-- Kişi kırılımı: hedefli kişiler, sonra hedefsiz verenler -->
            <div v-for="p in g.people" :key="p.key" class="don-person">
              <div class="don-bar-row__line">
                <span class="don-bar-row__name">{{ p.name }}</span>
                <span v-if="p.target > 0" class="don-goal-pct">{{ p.given >= p.target ? t('donations.targetDone') : `${p.pct}%` }}</span>
                <span v-else class="don-bar-row__pct">{{ t('donations.noTargetPerson') }}</span>
              </div>
              <div v-if="p.target > 0" class="ab-bar ab-bar--tq"><span :style="{ width: `${Math.min(p.pct, 100)}%` }" /></div>
              <div class="don-goal-meta">
                <span>{{ t('donations.targetGiven', { amount: formatMoney(p.given) }) }}</span>
                <span v-if="p.target > 0">{{ p.remaining > 0 ? t('donations.targetRemaining', { amount: formatMoney(p.remaining) }) : t('donations.targetAmount', { amount: formatMoney(p.target) }) }}</span>
              </div>
            </div>
          </div>
          <span v-if="!goals.length" class="ab-muted">{{ t('donations.noTargets') }}</span>
        </section>

        <!-- Emanetler (modül açıksa) -->
        <section v-if="showFunds" class="ab-card ab-card--pad don-side">
          <div class="ab-card__head">
            <h2 class="ab-card__title">{{ t('sidebar.menu.donationFunds') }}</h2>
            <NuxtLink to="/donation-funds" class="ab-btn ab-btn--text">{{ t('dashboard.upcoming.all') }}</NuxtLink>
          </div>
          <div v-for="(f, i) in openFunds" :key="f.id" class="don-bar-row" :class="{ 'don-bar-row--first': i === 0 }">
            <div class="don-bar-row__line">
              <span class="don-fund__who">
                <span class="don-bar-row__name don-bar-row__name--strong">{{ f.fromPersonName }}</span>
                <span class="ab-list__meta">{{ t('donations.fundReceived', { date: formatDisplayDate(f.date) }) }}</span>
              </span>
              <span class="don-fund__left">
                <span class="ab-list__meta">{{ t('donations.fundOnHand') }}</span>
                <span class="don-fund__left-amt">{{ formatMoney(f.onHand) }}</span>
              </span>
            </div>
            <div class="ab-bar"><span :style="{ width: `${f.amount > 0 ? Math.round((f.distributed / f.amount) * 100) : 0}%` }" /></div>
            <span class="ab-list__meta ab-num">{{ t('donations.fundLine', { got: formatMoney(f.amount), gave: formatMoney(f.distributed) }) }}</span>
          </div>
          <span v-if="!openFunds.length" class="ab-muted">{{ t('donations.noOpenFunds') }}</span>
        </section>

        <NuxtLink v-if="!donationExtras && canManageHousehold" to="/household" class="ab-card ab-card--pad don-modules-off">
          <AbIcon name="extension" :size="22" color="var(--ab-pri)" />{{ t('donations.modulesOff') }}
        </NuxtLink>
      </div>
    </div>

    <!-- Kayıtlar -->
    <section class="ab-card ab-card--scroll">
      <div class="don-records-head">
        <h2 class="ab-card__title">{{ t('donations.records') }}</h2>
        <span class="ab-spacer" />
        <div class="ab-search">
          <AbIcon name="search" />
          <input v-model="search" class="ab-input" :placeholder="t('donations.searchPlaceholder')" />
        </div>
        <AbFilterSelect v-model="filterKind" :label="t('budget.kind')" :all-label="t('common.all')" :options="kindOptions" />
      </div>
      <div class="ab-table don-table">
        <div class="ab-table__head">
          <span>{{ t('budget.date') }}</span>
          <span>{{ t('budget.kind') }}</span>
          <span>{{ t('budget.recipient') }}</span>
          <span>{{ t('budget.giver') }}</span>
          <span>{{ t('budget.paymentMethod') }}</span>
          <span class="ab-r">{{ t('budget.amount') }}</span>
          <span />
        </div>
        <div v-for="d in items" :key="d.id" class="ab-table__row">
          <span class="ab-cell-muted ab-num">{{ formatDisplayDate(d.date) }}</span>
          <span>{{ getKindLabel(d.kind) }}</span>
          <span class="ab-cell-icon">
            <span class="ab-cell-strong ab-cell-trunc" :title="d.note || undefined">{{ d.recipient }}</span>
            <span v-if="d.fundId" class="ab-tag">{{ t('donations.fundChip', { name: fundFrom(d.fundLabel) }) }}</span>
          </span>
          <span class="ab-cell-trunc">{{ d.giverPersonName || t('budget.household') }}</span>
          <span class="ab-cell-trunc">{{ d.fundId ? t('donations.fromFund') : d.paymentMethodName }}</span>
          <span class="ab-r ab-num">
            <span class="ab-cell-strong">{{ formatMoney(d.amount) }}</span>
            <span v-if="d.currency && d.currency !== 'TRY'" class="don-foreign">{{ formatAmount(d.foreignAmount, d.currency) }} × {{ formatRate(d.exchangeRate) }}</span>
          </span>
          <span class="ab-cell-actions">
            <button v-if="canUpdate" type="button" class="ab-icon-btn ab-icon-btn--row" :title="t('common.edit')" @click="openEditDialog(d)"><AbIcon name="edit" /></button>
            <button v-if="canDelete" type="button" class="ab-icon-btn ab-icon-btn--row ab-icon-btn--danger" :title="t('common.delete')" @click="openDeleteDialog(d)"><AbIcon name="delete" /></button>
          </span>
        </div>
        <div v-if="!items.length" class="ab-empty">
          <span class="ab-empty__icon"><AbIcon name="volunteer_activism" :size="28" /></span>
          <span class="ab-empty__title">{{ isLoading ? t('donations.loading') : t('donations.empty') }}</span>
        </div>
      </div>
      <AbPager :page="currentPage" :page-size="pageSize" :total="totalCount" @page-change="handlePageChange" @page-size-change="handlePageSizeChange" />
    </section>
  </div>

  <!-- Create/Edit Drawer -->
  <ResizableDrawer
    v-model="dialogs.create"
    :title="isEditMode ? t('donations.editTitle') : t('donations.add')"
    :subtitle="isEditMode ? t('donations.editSubtitle') : t('donations.createSubtitle')"
    icon="mdi-hand-heart"
    :default-width="600"
    :min-width="400"
  >
    <DonationForm
      :donation="selectedItem"
      :payment-methods="paymentMethods"
      :people="people"
      :funds="funds"
      :show-fund="donationExtras"
      :loading="isLoading"
      @submit="handleSubmit"
      @cancel="closeCreateDialog"
    />
  </ResizableDrawer>

  <!-- Confirm Delete Dialog -->
  <ConfirmDialog
    v-model="dialogs.delete"
    :title="t('donations.deleteTitle')"
    :message="t('donations.deleteMessage', { date: formatDisplayDate(itemToDelete?.date), amount: formatMoney(itemToDelete?.amount) })"
    type="error"
    :confirm-text="t('common.delete')"
    :loading="isDeleting"
    @confirm="confirmDelete"
    @cancel="closeDeleteDialog"
  />
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import type { DonationFund, DonationKind, DonationSummary, DonationTargetReport, PaymentMethod } from "~/types";
import DonationForm from "~/components/Donations/DonationForm.vue";
import ResizableDrawer from "~/components/UI/ResizableDrawer.vue";
import ConfirmDialog from "~/components/UI/ConfirmDialog.vue";
import PeriodSelector from "~/components/Budget/PeriodSelector.vue";
import { formatDisplayDate, monthRange, todayIso, type Period } from "~/utils/period";

//#region Page Metadata
definePageMeta({
  title: "Bağışlar",
  requiresAuth: true,
  middleware: ["permission"],
  permissions: ["Donations.Read"],
  // Modül kapalıysa /dashboard'a
  module: "donations",
});

const { t, locale } = useI18n();

// Dövizli bağışın kuru: 2–4 ondalık, TL işaretiyle
const formatRate = (rate: number | null | undefined) =>
  rate == null ? "" : "₺" + new Intl.NumberFormat(locale.value === "en" ? "en-US" : "tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(rate);

useHead({
  title: computed(() => t("donations.title")),
});
//#endregion

//#region Composables
const { formatMoney, formatAmount } = useMoney();
const { getPaymentMethods } = usePaymentMethods();
const { getPeople } = usePeople();
const { hasPermission } = useAuth();
const authStore = useAuthStore();
const { getFunds } = useDonationFunds();
const { getTargetReport } = useDonationTargets();
const {
  getKindLabel,
  kindOptions,
  getDonations,
  getDonationSummary,
  createDonation,
  updateDonation,
  deleteDonation,
} = useDonations();
//#endregion

//#region Tanım listeleri (form ve dönem seçici için)
const paymentMethods = ref<PaymentMethod[]>([]);
const people = ref<{ id: number; name: string }[]>([]);
const funds = ref<DonationFund[]>([]);

// Formdaki "Emanetten" seçenekleri için; elde tutarları her kayıttan sonra değişir
// Bağış hedefleri ve emanetler modülü (kapalıysa emanet alanı ve kartı yok)
const donationExtras = computed(() => authStore.hasModule("donationExtras"));

const loadFunds = async () => {
  if (!donationExtras.value || !hasPermission("DonationFunds.Read")) return;
  try {
    funds.value = (await getFunds(1, 1000, ""))?.data?.items || [];
  } catch {
    funds.value = [];
  }
};

// fundLabel "Kimden · Tür"; listede yalnızca kimden gösterilir
const fundFrom = (label?: string | null) => (label ?? "").split(" · ")[0];

const loadDefinitions = async () => {
  const [paymentMethodRes, peopleRes] = await Promise.all([
    getPaymentMethods(1, 1000, ""),
    getPeople(1, 1000, ""),
  ]);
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
const filterKind = ref<DonationKind | null>(null);
const summary = ref<DonationSummary | null>(null);

// Tüm zamanlarda start/end boş: tarih filtresi gönderilmez
const currentFilters = () => ({
  startDate: period.value.start || undefined,
  endDate: period.value.end || undefined,
  kind: filterKind.value ?? undefined,
});

const loadSummary = async (searchTerm = "") => {
  try {
    summary.value = await getDonationSummary(searchTerm, currentFilters());
  } catch {
    summary.value = null;
  }
};

// Liste her yüklendiğinde (ekle/düzenle/sil/sayfa/arama) özet de aynı filtrelerle yenilenir
const loadDonations = async (page = 1, pageSize = 10, searchTerm = "") => {
  const [response] = await Promise.all([
    getDonations(page, pageSize, searchTerm, currentFilters()),
    loadSummary(searchTerm),
    loadFunds(),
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
  loadItems: loadDonations,
  createItem: createDonation,
  updateItem: updateDonation,
  deleteItem: deleteDonation,
  itemName: () => t("donations.itemName"),
  serverSidePagination: true,
  initialPageSize: 25,
});

// Sayfa izinleri (route: /donations → Donations.*)
const canCreate = computed(() => hasPermission("Donations.Create"));
const canUpdate = computed(() => hasPermission("Donations.Update"));
const canDelete = computed(() => hasPermission("Donations.Delete"));
const canManageHousehold = computed(() => hasPermission("Household.Update"));

// Alıcıda ya da notta arama (yazmayı bitirince)
const search = ref("");
let searchTimer: ReturnType<typeof setTimeout> | undefined;
watch(search, (value) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => handleSearch(value.trim()), 350);
});

// Türe göre çubuklar (dönem toplamı içindeki pay)
const kindRows = computed(() => {
  const rows = (summary.value?.byKind ?? []).filter((r) => r.total > 0);
  const sum = rows.reduce((acc, r) => acc + r.total, 0) || 1;
  return rows
    .map((r) => ({ key: r.kind, name: getKindLabel(r.kind), total: r.total, pct: Math.round((r.total / sum) * 100) }))
    .sort((x, y) => y.total - x.total);
});

//#region Hedefler ve emanetler (modül açıksa, izne göre)
const showTargets = computed(() => donationExtras.value && hasPermission("DonationTargets.Read"));
const showFunds = computed(() => donationExtras.value && hasPermission("DonationFunds.Read"));
const targetReport = ref<DonationTargetReport | null>(null);
const loadTargets = async () => {
  if (!showTargets.value) return;
  try {
    targetReport.value = await getTargetReport(period.value.year, todayIso());
  } catch {
    targetReport.value = null;
  }
};
// Türe göre toplanmış hedef ve verilen; altında kişi kırılımı (hedefli satırlar + hedefsiz verenler)
const goals = computed(() =>
  (targetReport.value?.totalsByKind ?? [])
    .filter((x) => x.target > 0)
    .map((x) => {
      const withTarget = (targetReport.value?.rows ?? [])
        .filter((r) => r.kind === x.kind)
        .map((r) => ({
          key: `t${r.targetId}`,
          name: r.ownerName ?? t("budget.household"),
          target: r.target,
          given: r.given,
          remaining: r.remaining,
          pct: r.target > 0 ? Math.round((r.given / r.target) * 100) : 0,
        }));
      const voluntary = (targetReport.value?.voluntary ?? [])
        .filter((v) => v.kind === x.kind && v.given > 0)
        .map((v) => ({ key: `v${v.personId ?? "h"}`, name: v.name ?? t("budget.household"), target: 0, given: v.given, remaining: 0, pct: 0 }));
      return {
        ...x,
        pct: Math.round((x.given / x.target) * 100),
        done: x.given >= x.target,
        people: [...withTarget.sort((a, b) => b.target - a.target), ...voluntary.sort((a, b) => b.given - a.given)],
      };
    })
);

// Verene göre (dönem toplamı içindeki pay)
const giverRows = computed(() => {
  const rows = (summary.value?.byGiver ?? []).filter((r) => r.total > 0);
  const sum = rows.reduce((acc, r) => acc + r.total, 0) || 1;
  return rows
    .map((r) => ({ key: String(r.personId ?? "h"), name: r.personName ?? t("budget.household"), total: r.total, count: r.count, pct: Math.round((r.total / sum) * 100) }))
    .sort((x, y) => y.total - x.total);
});
const openFunds = computed(() => funds.value.filter((f) => f.remaining > 0 || f.onHand > 0).slice(0, 4));
//#endregion

let ready = false;
watch(() => period.value.year, () => {
  if (ready) loadTargets();
});
watch([period, filterKind], () => {
  if (ready) loadItemsData(1, pageSize.value, searchTerm.value);
});
//#endregion

//#region Lifecycle
onMounted(async () => {
  await loadDefinitions();

  // Son seçimi geri yükle; kart artık yoksa takvim ayına dön
  await periodSelectorRef.value?.restore();

  // İlk yükleme; watcher'lar bu sırada tetiklenirse ikinci kez yüklemesin
  await Promise.all([loadItemsData(1, pageSize.value, ""), loadTargets()]);
  ready = true;
});
//#endregion
</script>

<style scoped>
.don-grid { grid-template-columns: repeat(auto-fit, minmax(min(360px, 100%), 1fr)); }
.don-total { display: flex; flex-direction: column; gap: 12px; }
.don-total__head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
.don-total__sum { display: flex; flex-direction: column; gap: 2px; }
.don-sub { font: 600 13px Inter, sans-serif; color: var(--ab-ink2); padding-top: 4px; }
.don-side { display: flex; flex-direction: column; gap: 8px; }
.don-bar-row { display: flex; flex-direction: column; gap: 6px; padding: 8px 0; border-top: 1px solid var(--ab-bd); }
.don-bar-row--first { border-top: none; }
.don-bar-row__line { display: flex; gap: 10px; align-items: baseline; }
.don-bar-row__name { flex: 1; min-width: 0; font: 500 14px Inter, sans-serif; }
.don-bar-row__name--strong { font-weight: 600; }
.don-bar-row__pct { font: 500 13px Inter, sans-serif; color: var(--ab-ink2); }
.don-bar-row__amt { font: 600 14px Inter, sans-serif; font-variant-numeric: tabular-nums; min-width: 120px; text-align: right; }
.don-goal-pct { font: 600 13px Inter, sans-serif; color: var(--ab-tqt); }
.don-bar-row__count { font-weight: 400; color: var(--ab-ink2); font-size: 13px; }
.don-person { display: flex; flex-direction: column; gap: 5px; margin-left: 12px; padding: 8px 0 2px 12px; border-left: 2px solid var(--ab-bd); }
.don-goal-meta { display: flex; justify-content: space-between; gap: 8px; font: 500 12px Inter, sans-serif; color: var(--ab-ink2); font-variant-numeric: tabular-nums; }
.don-fund__who { flex: 1; display: flex; flex-direction: column; gap: 2px; }
.don-fund__left { display: flex; flex-direction: column; align-items: flex-end; gap: 2px; }
.don-fund__left-amt { font: 700 15px Inter, sans-serif; font-variant-numeric: tabular-nums; }
.don-modules-off { display: flex; align-items: center; gap: 10px; border-style: dashed; border-color: var(--ab-fbd); color: var(--ab-ink2); font: 500 14px Inter, sans-serif; text-decoration: none; }
.don-modules-off:hover { color: var(--ab-ink); text-decoration: none; }
.don-records-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 16px 18px 10px; position: sticky; left: 0; }
.don-table {
  --ab-cols: 100px 110px minmax(180px, 1.5fr) minmax(100px, 0.8fr) minmax(110px, 0.9fr) 150px 84px;
  --ab-table-min: 900px;
  border-top: 1px solid var(--ab-bd);
}
.don-foreign { display: block; font: 500 12px Inter, sans-serif; color: var(--ab-ink2); }
</style>
