<template>
  <!-- Dönem seçici üst çubukta -->
  <PeriodSelector
    ref="periodSelectorRef"
    v-model="period"
    :payment-methods="paymentMethods"
  />

  <div class="ab-stack">
    <!-- Dönem ilerlemesi -->
    <div class="ab-card ab-card--pad occ-progress">
      <div class="occ-progress__bar">
        <span class="occ-progress__title">{{ t('recurringPayments.occurrences.progress', { pct: paidPct }) }}</span>
        <div class="ab-bar ab-bar--tq ab-bar--10"><span :style="{ width: `${paidPct}%` }" /></div>
      </div>
      <div class="occ-progress__part">
        <span class="ab-card__label">{{ t('recurringPayments.occurrences.paidCount', { count: paidCount }) }}</span>
        <span class="ab-card__value ab-card__value--sm">{{ formatMoney(occurrences?.paidTotal ?? 0) }}</span>
      </div>
      <div class="occ-progress__part">
        <span class="ab-card__label">{{ t('recurringPayments.occurrences.pendingCount', { count: pendingCount }) }}</span>
        <span class="ab-card__value ab-card__value--sm">{{ formatMoney(occurrences?.pendingTotal ?? 0) }}</span>
      </div>
    </div>

    <div v-if="(occurrences?.unknownCount ?? 0) > 0" class="ab-note">
      <AbIcon name="warning" />
      {{ t('recurringPayments.occurrences.unknownAmount', { count: occurrences?.unknownCount ?? 0 }, occurrences?.unknownCount ?? 0) }}
    </div>

    <!-- Kalemler -->
    <div class="ab-card ab-card--scroll">
      <div class="ab-table occ-table">
        <div class="ab-table__head">
          <span>{{ t('recurringPayments.occurrences.item') }}</span>
          <span>{{ t('recurringPayments.occurrences.dueDate') }}</span>
          <span class="ab-r">{{ t('budget.amount') }}</span>
          <span>{{ t('budget.status') }}</span>
          <span />
        </div>
        <template v-for="g in groups" :key="g.key">
        <!-- Kategori başlığı -->
        <div class="occ-group">
          <span class="occ-group__name">{{ g.name }}</span>
          <span class="occ-group__meta">{{ t('recurringPayments.occurrences.groupMeta', { count: g.rows.length, total: formatMoney(g.total), paid: formatMoney(g.paid) }) }}</span>
        </div>
        <div v-for="o in g.rows" :key="o.key" class="ab-table__row occ-row">
          <span class="ab-cell-icon">
            <span class="ab-tile ab-tile--tq ab-tile--sm"><AbIcon :name="kindIcon(o.kind)" /></span>
            <span class="ab-list__main">
              <span class="ab-list__title">{{ o.name }}</span>
              <span class="ab-list__meta">{{ o.meta }}</span>
            </span>
          </span>
          <span class="ab-cell-muted ab-num">{{ formatDisplayDate(o.dueDate) }}</span>
          <span class="ab-r ab-cell-strong ab-num" :class="{ 'occ-unknown': o.amount == null }">
            {{ o.amount == null ? '—' : formatMoney(o.amount) }}
            <span v-if="o.isEstimated && !o.isPaid" class="ab-badge ab-badge--sm">{{ t('recurringPayments.occurrences.estimated') }}</span>
          </span>
          <span><span class="ab-badge" :class="o.badgeClass" :title="o.isPaid ? t('recurringPayments.occurrences.paidOn', { date: formatDisplayDate(o.paidDate) }) : undefined">{{ o.statusLabel }}</span></span>
          <span class="ab-cell-actions">
            <button v-if="!o.isPaid && canPay" type="button" class="ab-btn ab-btn--outline ab-btn--sm" @click="openPayDialog(o.item)">
              <AbIcon name="check" :size="18" />{{ t('recurringPayments.occurrences.markPaid') }}
            </button>
            <button v-else-if="o.isPaid && canUndo(o.item)" type="button" class="ab-btn ab-btn--sm occ-undo" @click="openUndoDialog(o.item)">
              <AbIcon name="undo" :size="18" />{{ t('recurringPayments.occurrences.undo') }}
            </button>
          </span>
        </div>
        </template>
        <div v-if="!rows.length" class="ab-empty">
          <span class="ab-empty__icon"><AbIcon name="event_repeat" :size="28" /></span>
          <span class="ab-empty__title">{{ isLoading ? t('recurringPayments.occurrences.loading') : t('recurringPayments.occurrences.empty') }}</span>
        </div>
      </div>
    </div>
  </div>

  <!-- Öde -->
  <ResizableDrawer
    v-model="payDialog"
    :title="t('recurringPayments.occurrences.pay')"
    :subtitle="payTarget ? `${payTarget.name} · ${formatDisplayDate(payTarget.dueDate)}` : ''"
    icon="mdi-cash-check"
    :default-width="500"
    :min-width="400"
  >
    <RecurringPaymentPayForm
      :occurrence="payTarget"
      :loading="isPaying"
      @submit="confirmPay"
      @cancel="payDialog = false"
    />
  </ResizableDrawer>

  <!-- Geri al -->
  <ConfirmDialog
    v-model="undoDialog"
    :title="t('recurringPayments.occurrences.undoTitle')"
    :message="undoTarget?.donationId ? t('recurringPayments.occurrences.undoMessageDonation') : t('recurringPayments.occurrences.undoMessageExpense')"
    type="error"
    :confirm-text="t('recurringPayments.occurrences.undo')"
    :loading="isUndoing"
    @confirm="confirmUndo"
    @cancel="undoDialog = false"
  />
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import type { PaymentMethod, RecurringPaymentOccurrence, RecurringPaymentOccurrences } from "~/types";
import { RecurringPaymentKind } from "~/types";
import ResizableDrawer from "~/components/UI/ResizableDrawer.vue";
import ConfirmDialog from "~/components/UI/ConfirmDialog.vue";
import PeriodSelector from "~/components/Budget/PeriodSelector.vue";
import RecurringPaymentPayForm from "~/components/RecurringPayments/RecurringPaymentPayForm.vue";
import { formatDisplayDate, monthRange, todayIso, type Period } from "~/utils/period";
import { useToastStore } from "~/stores/toast";

const { t } = useI18n();

//#region Composables
const { formatMoney } = useMoney();
const { hasPermission } = useAuth();
const { getPaymentMethods } = usePaymentMethods();
const { getKindLabel, getOccurrences, payRecurringPayment } = useRecurringPayments();
const { deleteExpense } = useExpenses();
const { deleteDonation } = useDonations();
const toastStore = useToastStore();
//#endregion

//#region Dönem ve vadeler
const paymentMethods = ref<PaymentMethod[]>([]);
const periodSelectorRef = ref<InstanceType<typeof PeriodSelector> | null>(null);
const [todayYear, todayMonth] = todayIso().split("-").map(Number);
const period = ref<Period>(monthRange(todayYear, todayMonth));

const occurrences = ref<RecurringPaymentOccurrences | null>(null);
const isLoading = ref(false);

const today = todayIso();

// Tasarım: ikon, ad + alt satır (tür · taksit · ödeme aracı), vade, tutar, durum rozeti
const rows = computed(() =>
  (occurrences.value?.items ?? []).map((o) => {
    const late = !o.isPaid && o.dueDate < today;
    const meta = [
      getKindLabel(o.kind),
      o.installmentNo ? t("recurringPayments.occurrences.installmentOf", { no: o.installmentNo, count: o.installmentCount }) : null,
      o.paymentMethodName,
    ].filter(Boolean).join(" · ");
    return {
      key: `${o.recurringPaymentId}-${o.month}`,
      item: o,
      name: o.name,
      kind: o.kind,
      meta,
      dueDate: o.dueDate,
      amount: o.isPaid ? o.paidAmount ?? o.amount : o.amount,
      isEstimated: o.isEstimated,
      isPaid: o.isPaid,
      paidDate: o.paidDate,
      // Bağış planlarında kategori yok; tür adıyla gruplanır
      group: o.categoryName || (o.kind === RecurringPaymentKind.Donation ? getKindLabel(o.kind) : t("recurringPayments.occurrences.noCategory")),
      statusLabel: o.isPaid ? t("recurringPayments.occurrences.statusPaid") : late ? t("recurringPayments.occurrences.statusLate") : t("recurringPayments.occurrences.waiting"),
      badgeClass: o.isPaid ? "ab-badge--ok" : late ? "ab-badge--err" : "ab-badge--warn",
    };
  })
);
// Kategori grupları: adı Türkçe sıralı, içinde vade sırası korunur
const groups = computed(() => {
  const map = new Map<string, { key: string; name: string; rows: typeof rows.value; total: number; paid: number }>();
  for (const r of rows.value) {
    let g = map.get(r.group);
    if (!g) {
      g = { key: r.group, name: r.group, rows: [], total: 0, paid: 0 };
      map.set(r.group, g);
    }
    g.rows.push(r);
    g.total += r.amount ?? 0;
    if (r.isPaid) g.paid += r.amount ?? 0;
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "tr"));
});

const paidCount = computed(() => rows.value.filter((r) => r.isPaid).length);
const pendingCount = computed(() => rows.value.length - paidCount.value);
const paidPct = computed(() => {
  const paid = occurrences.value?.paidTotal ?? 0;
  const total = paid + (occurrences.value?.pendingTotal ?? 0);
  return total > 0 ? Math.round((paid / total) * 100) : 0;
});

const KIND_ICONS: Record<RecurringPaymentKind, string> = {
  [RecurringPaymentKind.Subscription]: "autorenew",
  [RecurringPaymentKind.Bill]: "receipt",
  [RecurringPaymentKind.Installment]: "credit_card",
  [RecurringPaymentKind.Donation]: "volunteer_activism",
};
const kindIcon = (kind: RecurringPaymentKind) => KIND_ICONS[kind] ?? "event_repeat";

const loadOccurrences = async () => {
  isLoading.value = true;
  try {
    occurrences.value = await getOccurrences(period.value.start, period.value.end);
  } catch {
    occurrences.value = null;
  } finally {
    isLoading.value = false;
  }
};

let ready = false;
watch(period, () => {
  if (ready) loadOccurrences();
});
//#endregion

//#region Öde
const canPay = computed(() => hasPermission("RecurringPaymentPayments.Create"));
const payDialog = ref(false);
const payTarget = ref<RecurringPaymentOccurrence | null>(null);
const isPaying = ref(false);

const openPayDialog = (item: RecurringPaymentOccurrence) => {
  payTarget.value = item;
  payDialog.value = true;
};

const confirmPay = async (data: { amount: number; date: string }) => {
  if (!payTarget.value || isPaying.value) return;
  isPaying.value = true;
  try {
    await payRecurringPayment(payTarget.value.recurringPaymentId, {
      month: payTarget.value.month,
      amount: data.amount,
      date: data.date,
    });
    toastStore.add("success", t("recurringPayments.occurrences.paymentSaved"));
    payDialog.value = false;
    await loadOccurrences();
  } catch {
    // Hata mesajı useApi tarafından gösterilir
  } finally {
    isPaying.value = false;
  }
};
//#endregion

//#region Geri al
const undoDialog = ref(false);
const undoTarget = ref<RecurringPaymentOccurrence | null>(null);
const isUndoing = ref(false);

// Geri alma bağlı kaydı siler; ilgili silme izni gerekir
const canUndo = (item: RecurringPaymentOccurrence) =>
  item.donationId ? hasPermission("Donations.Delete") : hasPermission("Expenses.Delete");

const openUndoDialog = (item: RecurringPaymentOccurrence) => {
  undoTarget.value = item;
  undoDialog.value = true;
};

const confirmUndo = async () => {
  if (!undoTarget.value || isUndoing.value) return;
  isUndoing.value = true;
  try {
    if (undoTarget.value.donationId) await deleteDonation(String(undoTarget.value.donationId));
    else if (undoTarget.value.expenseId) await deleteExpense(String(undoTarget.value.expenseId));
    toastStore.add("success", t("recurringPayments.occurrences.paymentUndone"));
    undoDialog.value = false;
    await loadOccurrences();
  } catch {
    // Hata mesajı useApi tarafından gösterilir
  } finally {
    isUndoing.value = false;
  }
};
//#endregion

//#region Lifecycle
onMounted(async () => {
  const paymentMethodRes = await getPaymentMethods(1, 1000, "");
  paymentMethods.value = paymentMethodRes?.data?.items || [];

  // Son seçimi geri yükle; kart artık yoksa takvim ayına dön
  await periodSelectorRef.value?.restore();

  // İlk yükleme; watcher bu sırada tetiklenirse ikinci kez yüklemesin
  await loadOccurrences();
  ready = true;
});
//#endregion
</script>

<style scoped>
.occ-progress { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; align-items: center; }
.occ-progress__bar { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.occ-progress__title { font: 600 14px Inter, sans-serif; }
.occ-progress__part { display: flex; flex-direction: column; gap: 2px; }
.occ-table {
  --ab-cols: minmax(240px, 2fr) 110px 150px 110px 180px;
  --ab-table-min: 820px;
}
.occ-row { min-height: 56px; padding-top: 8px; padding-bottom: 8px; }
.occ-group {
  display: flex; align-items: baseline; gap: 10px; flex-wrap: wrap;
  padding: 12px 18px 8px; border-top: 1px solid var(--ab-bd); background: var(--ab-hov);
}
.ab-table__head + .occ-group { border-top: none; }
.occ-group + .ab-table__row { border-top: none; }
.occ-group__name { font: 700 14px Inter, sans-serif; color: var(--ab-ink); }
.occ-group__meta { font: 500 12px Inter, sans-serif; color: var(--ab-ink2); font-variant-numeric: tabular-nums; }
.occ-unknown { color: var(--ab-wt); }
.occ-undo { color: var(--ab-ink2); }
.occ-undo:hover { background: var(--ab-hov); }
</style>
