<template>
  <!-- Hanesiz kullanıcı: API çağrılmaz, hane oluşturma kartı -->
  <template v-if="!hasHousehold">
    <section class="ab-card ab-card--pad dash-intro">
      <h2 class="ab-card__title">{{ t('dashboard.noHousehold.title') }}</h2>
      <p class="ab-muted">{{ t('dashboard.noHousehold.description') }}</p>
      <button type="button" class="ab-btn ab-btn--primary" @click="createDialog = true"><AbIcon name="add_home" />{{ t('dashboard.noHousehold.create') }}</button>
    </section>
    <CreateHouseholdDialog v-model="createDialog" />
  </template>

  <!-- Dashboard.Read yoksa API çağrılmaz; kısa hoş geldin mesajı -->
  <section v-else-if="!canRead" class="ab-card ab-card--pad dash-intro">
    <h2 class="ab-card__title">{{ greeting }}</h2>
    <p class="ab-muted">{{ t('dashboard.welcomeApp') }}</p>
  </section>

  <div v-else class="ab-stack dash">
    <!-- Dönem seçici üst çubukta -->
    <PeriodSelector
      ref="periodSelectorRef"
      v-model="period"
      :payment-methods="paymentMethods"
    />

    <!-- Dönem toplamı -->
    <div class="ab-hero">
        <span class="ab-hero__label">{{ t('dashboard.cards.periodTotal') }}</span>
        <span class="ab-hero__value">{{ formatMoney(data?.outflowTotal ?? 0) }}</span>
        <span v-if="(data?.pending.unknownCount ?? 0) > 0" class="ab-hero__sub">{{ t('dashboard.cards.unknownAmounts', { count: data?.pending.unknownCount }, data?.pending.unknownCount ?? 0) }}</span>
        <div class="ab-hero__sep" />
        <div class="ab-hero__parts">
          <div class="ab-hero__part"><span>{{ t('dashboard.cards.expenses') }}</span><span>{{ formatMoney(data?.spent.expenses ?? 0) }}</span></div>
          <div v-if="hasDonations" class="ab-hero__part"><span>{{ t('dashboard.cards.donations') }}</span><span>{{ formatMoney(data?.spent.donations ?? 0) }}</span></div>
          <div class="ab-hero__part"><span>{{ t('dashboard.cards.pending') }}</span><span>{{ formatMoney(data?.pending.total ?? 0) }}</span></div>
        </div>
    </div>

    <div class="ab-grid ab-grid--cards">
      <!-- Sabit ödemeler -->
      <NuxtLink to="/recurring-payments" class="ab-card ab-card--lg ab-card--link dash-card">
        <span class="ab-card__icon-title"><AbIcon name="event_repeat" :size="22" color="var(--ab-tq)" />{{ t('dashboard.cards.recurring') }}</span>
        <span class="ab-card__value">{{ recurringPct }}%<span class="dash-card__unit"> {{ t('dashboard.cards.paidSuffix') }}</span></span>
        <div class="ab-bar ab-bar--tq ab-bar--8"><span :style="{ width: `${recurringPct}%` }" /></div>
        <div class="dash-card__split">
          <span>{{ t('dashboard.cards.paid') }} <b>{{ formatMoney(data?.recurring.paidTotal ?? 0) }}</b></span>
          <span>{{ t('dashboard.cards.pending') }} <b>{{ formatMoney(data?.recurring.pendingTotal ?? 0) }}</b></span>
        </div>
      </NuxtLink>

      <!-- Açık borç (Borçlar sayfasındaki kurallar); Borçlar modülü kapalıysa yok -->
      <NuxtLink v-if="hasDebts" to="/debts" class="ab-card ab-card--lg ab-card--link dash-card">
        <span class="ab-card__icon-title"><AbIcon name="account_balance_wallet" :size="22" color="var(--ab-pri)" />{{ t('dashboard.cards.openDebt') }}</span>
        <span class="ab-card__value">{{ formatMoney(data?.debts.openTotalInTry) }}</span>
        <span class="ab-card__label">{{ formatOpenLine(data?.debts.openTry ?? 0, data?.debts.foreign ?? []) }}</span>
        <span v-if="missingRateLabels.length" class="ab-note ab-note--sm"><AbIcon name="warning" :size="16" />{{ t('dashboard.cards.missingRate', { currencies: missingRateLabels.join(', ') }) }}</span>
      </NuxtLink>

      <!-- Yemek kartı -->
      <div class="ab-card ab-card--lg dash-card">
        <span class="ab-card__icon-title"><AbIcon name="lunch_dining" :size="22" color="var(--ab-pri)" />{{ t('dashboard.cards.mealCard') }}</span>
        <span class="ab-card__value">{{ formatMoney(data?.mealCard.total ?? 0) }}</span>
        <span class="ab-card__label">{{ t('dashboard.cards.mealCardExcluded') }}</span>
        <span class="ab-card__label">{{ t('dashboard.cards.mealCardSplit', { spent: formatMoney(data?.mealCard.spent ?? 0), pending: formatMoney(data?.mealCard.pending ?? 0) }) }}</span>
      </div>
    </div>

    <!-- Dönemin adlandırıldığı ayın bütçesi -->
    <BudgetOverview v-if="hasBudgets && budgetReport" :report="budgetReport" link />

    <div class="ab-grid ab-grid--two">
      <!-- Kırılımlar -->
      <section class="ab-card ab-card--lg ab-card--pad dash-section">
        <div class="ab-card__head">
          <h2 class="ab-card__title">{{ t('dashboard.breakdowns') }}</h2>
          <div class="ab-seg ab-seg--sm">
            <button
              v-for="tab in breakdownTabs"
              :key="tab.value"
              type="button"
              class="ab-seg__btn"
              :class="{ 'ab-seg__btn--on': breakdown === tab.value }"
              @click="breakdown = tab.value"
            >{{ tab.label }}</button>
          </div>
        </div>
        <div class="ab-list">
          <div v-for="(row, i) in breakdownRows" :key="row.key" class="dash-break" :class="{ 'dash-break--first': i === 0 }">
            <AbIcon :name="row.icon" color="var(--ab-pri)" />
            <div class="dash-break__main">
              <span class="dash-break__name">{{ row.name }}</span>
              <div class="ab-bar"><span :style="{ width: `${row.pct}%` }" /></div>
            </div>
            <span class="dash-break__pct">{{ row.pct }}%</span>
            <span class="dash-break__amt">{{ formatMoney(row.amount) }}</span>
          </div>
          <p v-if="!breakdownRows.length" class="dash-empty">{{ t('dashboard.noRecords') }}</p>
        </div>
      </section>

      <div class="ab-stack">
        <!-- Yaklaşan ödemeler -->
        <section class="ab-card ab-card--lg dash-section dash-section--list">
          <div class="ab-card__head">
            <h2 class="ab-card__title">{{ t('dashboard.upcoming.title') }}</h2>
            <NuxtLink to="/recurring-payments" class="ab-btn ab-btn--text">{{ t('dashboard.upcoming.all') }}</NuxtLink>
          </div>
          <div v-if="!upcomingPayments.length" class="dash-done"><AbIcon name="task_alt" :size="22" />{{ t('dashboard.upcoming.allPaid') }}</div>
          <div class="ab-list ab-list--flush">
            <NuxtLink v-for="item in upcomingPayments" :key="`${item.recurringPaymentId}-${item.dueDate}`" to="/recurring-payments" class="ab-list__row dash-link">
              <span class="ab-tile ab-tile--tq"><AbIcon :name="item.kind === RecurringPaymentKind.Donation ? 'volunteer_activism' : 'event_repeat'" :size="21" /></span>
              <span class="ab-list__main">
                <span class="ab-list__title">{{ item.name }}</span>
                <span class="ab-list__meta dash-when" :class="whenClass(item)">{{ whenLabel(item) }}</span>
              </span>
              <span class="ab-list__amt">
                {{ item.amount == null ? '—' : formatMoney(item.amount) }}
                <span v-if="item.isEstimated" class="ab-badge ab-badge--sm">{{ t('dashboard.upcoming.estimated') }}</span>
              </span>
            </NuxtLink>
          </div>
        </section>

        <!-- Araç hatırlatmaları -->
        <section v-if="hasVehicles && vehicleReminders.length" class="ab-card ab-card--lg dash-section dash-section--list">
          <div class="ab-card__head">
            <h2 class="ab-card__title">{{ t('dashboard.vehicleReminders') }}</h2>
            <NuxtLink to="/vehicles" class="ab-btn ab-btn--text">{{ t('sidebar.menu.vehicles') }}</NuxtLink>
          </div>
          <div class="ab-list ab-list--flush">
            <NuxtLink v-for="item in vehicleReminders" :key="`${item.vehicleId}-${item.obligationType}-${item.dueDate}`" to="/vehicles" class="ab-list__row dash-link">
              <span class="ab-tile"><AbIcon name="directions_car" :size="21" /></span>
              <span class="ab-list__main">
                <span class="ab-list__title">{{ item.name }}</span>
                <span class="ab-list__meta">{{ formatDisplayDate(item.dueDate) }}</span>
              </span>
              <span class="ab-badge" :class="item.isOverdue ? 'ab-badge--err' : 'ab-badge--warn'">{{ reminderBadge(item) }}</span>
            </NuxtLink>
          </div>
        </section>

        <!-- Mülk hatırlatmaları -->
        <section v-if="hasProperties && propertyReminders.length" class="ab-card ab-card--lg dash-section dash-section--list">
          <div class="ab-card__head">
            <h2 class="ab-card__title">{{ t('dashboard.propertyReminders') }}</h2>
            <NuxtLink to="/properties" class="ab-btn ab-btn--text">{{ t('sidebar.menu.properties') }}</NuxtLink>
          </div>
          <div class="ab-list ab-list--flush">
            <NuxtLink v-for="item in propertyReminders" :key="`${item.propertyId}-${item.propertyObligationType}-${item.dueDate}`" to="/properties" class="ab-list__row dash-link">
              <span class="ab-tile"><AbIcon name="home_work" :size="21" /></span>
              <span class="ab-list__main">
                <span class="ab-list__title">{{ item.name }}</span>
                <span class="ab-list__meta">{{ formatDisplayDate(item.dueDate) }}</span>
              </span>
              <span class="ab-badge" :class="item.isOverdue ? 'ab-badge--err' : 'ab-badge--warn'">{{ reminderBadge(item) }}</span>
            </NuxtLink>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import type { BudgetReport, Dashboard, ExpenseSummary, PaymentMethod } from "~/types";
import { RecurringPaymentKind } from "~/types";
import { categorySymbol } from "~/utils/categoryIcons";
import PeriodSelector from "~/components/Budget/PeriodSelector.vue";
import CreateHouseholdDialog from "~/components/Household/CreateHouseholdDialog.vue";
import BudgetOverview from "~/components/Budgets/BudgetOverview.vue";
import { formatDisplayDate, monthRange, todayIso, type Period } from "~/utils/period";
import { useAuthStore } from "~/stores/auth";

// Permission middleware yok: izni olmayan kullanıcı hoş geldin mesajını görür
definePageMeta({
  title: "Özet",
  requiresAuth: true,
});

const { t } = useI18n();

useHead({
  title: computed(() => t("dashboard.title")),
});

//#region Composables
const authStore = useAuthStore();
const { hasPermission } = useAuth();
const { formatMoney, currencyLabel, formatOpenLine } = useMoney();
const { getPaymentMethods } = usePaymentMethods();
const { getExpenseSummary } = useExpenses();
const { getDashboard } = useDashboard();
const { getBudgetReport } = useBudgets();
//#endregion

const hasHousehold = computed(() => !!authStore.user?.activeTenant);
const createDialog = ref(false);
const canRead = computed(() => hasPermission("Dashboard.Read"));
// Kapalı modülün bölümü hiç görünmez, uç noktası çağrılmaz (403 döner)
const hasDonations = computed(() => authStore.hasModule("donations"));
const hasDebts = computed(() => authStore.hasModule("debts"));
const hasBudgets = computed(() => authStore.hasModule("budgets"));
const hasVehicles = computed(() => authStore.hasModule("vehicles"));
const hasProperties = computed(() => authStore.hasModule("properties"));
const greeting = computed(() => (authStore.userFullName ? t("dashboard.helloName", { name: authStore.userFullName }) : t("dashboard.hello")));

//#region Dönem ve veri
const paymentMethods = ref<PaymentMethod[]>([]);
const periodSelectorRef = ref<InstanceType<typeof PeriodSelector> | null>(null);
const today = todayIso();
const [todayYear, todayMonth] = today.split("-").map(Number);
const period = ref<Period>(monthRange(todayYear, todayMonth));
const data = ref<Dashboard | null>(null);
const budgetReport = ref<BudgetReport | null>(null);

// Bütçe takvim ayıyla çalışır; kart döneminde dönemin adlandırıldığı ay
const loadBudget = async () => {
  if (!hasBudgets.value || !hasPermission("Budgets.Read")) {
    budgetReport.value = null;
    return;
  }
  try {
    budgetReport.value = await getBudgetReport(period.value.year, period.value.month, today);
  } catch {
    budgetReport.value = null;
  }
};

// Kategori kırılımı harcama özetinden (dönemin harcamaları)
const expenseSummary = ref<ExpenseSummary | null>(null);
const loadExpenseSummary = async () => {
  if (!hasPermission("Expenses.Read")) return;
  try {
    expenseSummary.value = await getExpenseSummary("", { startDate: period.value.start, endDate: period.value.end });
  } catch {
    expenseSummary.value = null;
  }
};

const load = async () => {
  const budget = loadBudget();
  const summary = loadExpenseSummary();
  try {
    data.value = await getDashboard(period.value.start, period.value.end, today);
  } catch {
    data.value = null;
  }
  await Promise.all([budget, summary]);
};

let ready = false;
watch(period, () => {
  if (ready) load();
});
//#endregion

// Açığı olup kuru olmayan birimler (Borçlar sayfasındaki kural)
const missingRateLabels = computed(() =>
  (data.value?.debts.foreign ?? []).filter((f) => f.openInTry === null).map((f) => currencyLabel(f.currency))
);

const recurringPct = computed(() => {
  const r = data.value?.recurring;
  const total = (r?.paidTotal ?? 0) + (r?.pendingTotal ?? 0);
  return total > 0 ? Math.round(((r?.paidTotal ?? 0) / total) * 100) : 0;
});

//#region Kırılımlar
type Breakdown = "category" | "paymentMethod" | "person";
const breakdown = ref<Breakdown>(hasPermission("Expenses.Read") ? "category" : "paymentMethod");
const breakdownTabs = computed(() =>
  [
    { value: "category" as const, label: t("dashboard.breakdownTabs.category"), show: hasPermission("Expenses.Read") },
    { value: "paymentMethod" as const, label: t("dashboard.breakdownTabs.paymentMethod"), show: true },
    { value: "person" as const, label: t("dashboard.breakdownTabs.person"), show: true },
  ].filter((x) => x.show)
);
const breakdownRows = computed(() => {
  let rows: { key: string; name: string; icon: string; amount: number }[] = [];
  if (breakdown.value === "category") {
    rows = (expenseSummary.value?.byCategory ?? []).map((r) => ({
      key: `c${r.categoryId}`,
      name: r.categoryName,
      icon: categorySymbol(r.categoryIcon, r.categoryName),
      amount: r.total,
    }));
  } else if (breakdown.value === "paymentMethod") {
    rows = (data.value?.byPaymentMethod ?? []).map((r) => ({ key: `m${r.id}`, name: r.name, icon: "credit_card", amount: r.total }));
  } else {
    rows = (data.value?.byPerson ?? []).map((r) => ({
      key: `p${r.personId ?? "h"}`,
      name: r.name ?? t("dashboard.household"),
      icon: "person",
      amount: r.total,
    }));
  }
  rows = rows.filter((r) => r.amount > 0).sort((x, y) => y.amount - x.amount);
  const sum = rows.reduce((acc, r) => acc + r.amount, 0) || 1;
  return rows.map((r) => ({ ...r, pct: Math.round((r.amount / sum) * 100) }));
});
//#endregion

//#region Yaklaşanlar
type Upcoming = Dashboard["upcoming"][number];
const upcomingPayments = computed(() => (data.value?.upcoming ?? []).filter((u) => u.source === "recurring").slice(0, 6));
const vehicleReminders = computed(() => (data.value?.upcoming ?? []).filter((u) => u.source === "vehicle").slice(0, 5));
const propertyReminders = computed(() => (data.value?.upcoming ?? []).filter((u) => u.source === "property").slice(0, 5));
//#endregion

// Vadeye kalan gün; tarihler 'YYYY-MM-DD', saat dilimi etkisi olmasın diye UTC'de karşılaştırılır
const daysUntil = (dueDate: string) =>
  Math.round((Date.parse(`${dueDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);

const dayText = (days: number) =>
  days === 0
    ? t("dashboard.upcoming.today")
    : days < 0
      ? t("dashboard.upcoming.daysLate", { days: -days }, -days)
      : t("dashboard.upcoming.daysLeft", { days }, days);

const whenLabel = (item: Upcoming) => {
  const parts = [dayText(daysUntil(item.dueDate))];
  if (item.amount == null) parts.push(t("dashboard.upcoming.amountUnknown"));
  return parts.join(" · ");
};
const whenClass = (item: Upcoming) => {
  const days = daysUntil(item.dueDate);
  return item.isOverdue || days < 0 ? "dash-when--late" : days === 0 ? "dash-when--today" : "";
};
const reminderBadge = (item: Upcoming) => dayText(daysUntil(item.dueDate));

//#region Lifecycle
onMounted(async () => {
  if (!hasHousehold.value || !canRead.value) return;

  // Kart dönemi seçimi için ödeme araçları; izin yoksa yalnızca takvim ayı
  if (hasPermission("PaymentMethods.Read")) {
    const paymentMethodRes = await getPaymentMethods(1, 1000, "");
    paymentMethods.value = paymentMethodRes?.data?.items || [];
  }

  // Son seçimi geri yükle; kart artık yoksa takvim ayına dön
  await periodSelectorRef.value?.restore();

  // İlk yükleme; watcher bu sırada tetiklenirse ikinci kez yüklemesin
  await load();
  ready = true;
});
//#endregion
</script>

<style scoped>
.dash-intro { display: flex; flex-direction: column; gap: 10px; align-items: flex-start; max-width: 640px; }
.dash-intro p { margin: 0; }
.dash-card {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  color: var(--ab-ink);
  text-decoration: none;
}
.dash-card:hover { color: var(--ab-ink); text-decoration: none; }
.dash-card__unit { margin-left: 4px; font: 500 14px Inter, sans-serif; color: var(--ab-ink2); }
.dash-card__split { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; font: 500 13px Inter, sans-serif; color: var(--ab-ink2); }
.dash-card__split b { color: var(--ab-ink); font-weight: 600; font-variant-numeric: tabular-nums; }
.dash-section { display: flex; flex-direction: column; gap: 12px; }
.dash-section--list { padding: 18px 20px 8px; gap: 6px; }
.dash-break {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr) 48px 120px;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
  border-top: 1px solid var(--ab-bd);
}
.dash-break--first { border-top: none; }
.dash-break__main { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.dash-break__name { font: 500 14px Inter, sans-serif; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dash-break__pct { font: 500 13px Inter, sans-serif; color: var(--ab-ink2); text-align: right; font-variant-numeric: tabular-nums; }
.dash-break__amt { font: 600 14px Inter, sans-serif; text-align: right; font-variant-numeric: tabular-nums; }
.dash-empty { margin: 0; padding: 12px 0; font: 500 14px Inter, sans-serif; color: var(--ab-ink2); }
.dash-done { display: flex; align-items: center; gap: 10px; padding: 16px 0; color: var(--ab-okt); font: 500 14px Inter, sans-serif; }
.dash-link { color: var(--ab-ink); text-decoration: none; }
.dash-link:hover { color: var(--ab-ink); text-decoration: none; }
.dash-when { font-weight: 600; }
.dash-when--late { color: var(--ab-err); }
.dash-when--today { color: var(--ab-wt); }

@media (max-width: 640px) {
  .dash-break { grid-template-columns: 24px minmax(0, 1fr) 40px 96px; gap: 8px; }
}
</style>
