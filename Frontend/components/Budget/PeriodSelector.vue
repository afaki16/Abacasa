<template>
  <!-- Üst çubuğa taşınır (layouts/default.vue · #ab-header-tools) -->
  <Teleport v-if="headerReady" to="#ab-header-tools">
    <!-- Dönem türü: takvim ayı, kart dönemi (karta göre) ya da tüm zamanlar (allowAll) -->
    <UiMenu v-if="creditCards.length || allowAll" location="bottom end" :min-width="200">
      <template #activator="{ props: menuProps }">
        <button type="button" class="ab-filter ab-filter-select ps-trigger" v-bind="menuProps" :aria-label="t('budget.period.mode')">
          <AbIcon :name="triggerIcon" :size="18" />
          <span class="ab-filter-select__value">{{ triggerLabel }}</span>
          <AbIcon name="expand_more" fill :size="18" />
        </button>
      </template>
      <div class="ab-menu">
        <button type="button" class="ab-menu__item" :class="{ 'ab-menu__item--on': mode === 'calendar' }" @click="selectCalendar">
          <AbIcon name="calendar_month" :size="18" />{{ t('budget.period.calendarMonth') }}
        </button>
        <template v-if="creditCards.length">
          <span class="ab-menu__group">{{ t('budget.period.statementPeriod') }}</span>
          <button
            v-for="c in creditCards"
            :key="c.id"
            type="button"
            class="ab-menu__item"
            :class="{ 'ab-menu__item--on': mode === 'statement' && selectedCardId === c.id }"
            @click="selectCard(c.id)"
          >
            <AbIcon name="credit_card" :size="18" />{{ c.name }}
          </button>
        </template>
        <button v-if="allowAll" type="button" class="ab-menu__item" :class="{ 'ab-menu__item--on': mode === 'all' }" @click="selectAll">
          <AbIcon name="all_inclusive" :size="18" />{{ t('budget.period.allTime') }}
        </button>
      </div>
    </UiMenu>
    <div v-if="mode !== 'all'" class="ab-stepper">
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

// Takvim ayı / kart dönemi / (allowAll ile) tüm zamanlar seçici. Açılışta ilk kredi kartının dönemiyle gelir.
// Tüm zamanlarda period.start ve period.end boş string olur; sayfa tarih filtresi göndermez.
const props = defineProps<{
  paymentMethods: PaymentMethod[];
  allowAll?: boolean;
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

type PeriodMode = "calendar" | "statement" | "all";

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

const triggerLabel = computed(() => {
  if (mode.value === "all") return t("budget.period.allTime");
  if (mode.value === "statement" && selectedCard.value) return selectedCard.value.name;
  return t("budget.period.calendarMonth");
});
const triggerIcon = computed(() =>
  mode.value === "all" ? "all_inclusive" : mode.value === "statement" ? "credit_card" : "calendar_month"
);

const selectCalendar = () => { mode.value = "calendar"; };
const selectAll = () => { mode.value = "all"; };
const selectCard = (id: number) => {
  selectedCardId.value = id;
  mode.value = "statement";
};

// Bugünü içeren dönem (moda göre)
const resetToCurrentPeriod = () => {
  if (mode.value === "all") {
    period.value = { start: "", end: "", year: todayYear, month: todayMonth };
  } else if (mode.value === "statement" && selectedCard.value?.statementDay) {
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
});

watch(selectedCardId, () => {
  if (mode.value === "statement") resetToCurrentPeriod();
});

// Sayfa açılışında ilk kredi kartının (listedeki sıra) güncel dönemi seçilir; kart yoksa takvim ayı.
// Sayfa ödeme araçlarını yükledikten sonra çağırır; nextTick yeni prop değerinin gelmesini bekler.
const restore = async () => {
  await nextTick();
  const firstCard = creditCards.value[0];
  if (firstCard) {
    selectedCardId.value = firstCard.id;
    mode.value = "statement";
  } else {
    mode.value = "calendar";
  }
  resetToCurrentPeriod();
};

defineExpose({ restore });
</script>

