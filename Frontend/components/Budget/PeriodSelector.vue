<template>
  <!-- Üst çubuğa taşınır (layouts/default.vue · #ab-header-tools) -->
  <Teleport v-if="headerReady" to="#ab-header-tools">
    <label v-if="creditCards.length" class="ab-filter">
      <select v-model="mode" :aria-label="t('budget.period.mode')">
        <option value="calendar">{{ t('budget.period.calendarMonth') }}</option>
        <option value="statement">{{ t('budget.period.statementPeriod') }}</option>
      </select>
    </label>
    <label v-if="mode === 'statement' && creditCards.length" class="ab-filter">
      <select v-model="selectedCardId" :aria-label="t('budget.period.creditCard')">
        <option v-for="c in creditCards" :key="c.id" :value="c.id">{{ c.name }}</option>
      </select>
    </label>
    <div class="ab-stepper">
      <button type="button" :aria-label="t('budget.period.previous')" @click="shiftPeriod(-1)"><AbIcon name="chevron_left" /></button>
      <span class="ab-stepper__label">{{ label }}</span>
      <button type="button" :aria-label="t('budget.period.next')" @click="shiftPeriod(1)"><AbIcon name="chevron_right" /></button>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, computed, watch, nextTick, onMounted } from "vue";
import type { PaymentMethod } from "~/types";
import { PaymentMethodType } from "~/types";
import {
  addMonths,
  currentStatementPeriod,
  formatDisplayDate,
  monthRange,
  statementPeriod,
  todayIso,
  type Period,
} from "~/utils/period";

// Takvim ayı / kart dönemi seçici. Seçilen mod ve kart storageKey altında hatırlanır.
const props = defineProps<{
  storageKey: string;
  paymentMethods: PaymentMethod[];
}>();

const { t, locale } = useI18n();

// Sayfa Suspense içinde gizli kapta hazırlanır; hedef ancak bileşen yerleşince bulunur
const headerReady = ref(false);
onMounted(() => {
  headerReady.value = !!document.getElementById("ab-header-tools");
});

const period = defineModel<Period>({ required: true });

const creditCards = computed(() =>
  props.paymentMethods.filter(
    (pm) => pm.type === PaymentMethodType.CreditCard && pm.isActive && pm.statementDay
  )
);

type PeriodMode = "calendar" | "statement";

const mode = ref<PeriodMode>("calendar");
const selectedCardId = ref<number | null>(null);
const today = todayIso();
const [todayYear, todayMonth] = today.split("-").map(Number);

// Takvim ayında "Kasım 2026", kart döneminde "15.10.2026 – 14.11.2026"
const label = computed(() => {
  if (mode.value === "statement") return `${formatDisplayDate(period.value.start)} – ${formatDisplayDate(period.value.end)}`;
  const name = new Date(period.value.year, period.value.month - 1, 1).toLocaleDateString(locale.value === "tr" ? "tr-TR" : "en-US", { month: "long", year: "numeric" });
  return name.charAt(0).toLocaleUpperCase(locale.value) + name.slice(1);
});

const selectedCard = computed(() => creditCards.value.find((c) => c.id === selectedCardId.value));

const readStoredSelection = (): { mode?: PeriodMode; cardId?: number } => {
  try {
    const raw = localStorage.getItem(props.storageKey);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

const storeSelection = () => {
  try {
    localStorage.setItem(props.storageKey, JSON.stringify({ mode: mode.value, cardId: selectedCardId.value }));
  } catch {
    // Depolama kullanılamıyorsa seçim hatırlanmaz
  }
};

// Bugünü içeren dönem (moda göre)
const resetToCurrentPeriod = () => {
  if (mode.value === "statement" && selectedCard.value?.statementDay) {
    period.value = currentStatementPeriod(today, selectedCard.value.statementDay);
  } else {
    period.value = monthRange(todayYear, todayMonth);
  }
};

const shiftPeriod = (direction: number) => {
  const next = addMonths(period.value.year, period.value.month, direction);
  period.value =
    mode.value === "statement" && selectedCard.value?.statementDay
      ? statementPeriod(next.year, next.month, selectedCard.value.statementDay)
      : monthRange(next.year, next.month);
};

watch(mode, (value) => {
  if (value === "statement" && !selectedCard.value) {
    selectedCardId.value = creditCards.value[0]?.id ?? null;
  }
  resetToCurrentPeriod();
  storeSelection();
});

watch(selectedCardId, () => {
  if (mode.value === "statement") resetToCurrentPeriod();
  storeSelection();
});

// Son seçimi geri yükle; kart artık yoksa takvim ayına dön.
// Sayfa ödeme araçlarını yükledikten sonra çağırır; nextTick yeni prop değerinin gelmesini bekler.
const restore = async () => {
  await nextTick();
  const stored = readStoredSelection();
  if (stored.mode === "statement" && creditCards.value.some((c) => c.id === stored.cardId)) {
    selectedCardId.value = stored.cardId ?? null;
    mode.value = "statement";
  }
  resetToCurrentPeriod();
};

defineExpose({ restore });
</script>
