<template>
  <DefinitionTabs>
    <!-- Seçili tarihe elle kur girişi -->
    <button v-if="canCreate" type="button" class="ab-btn ab-btn--outline" @click="openEntry(Currency.USD)">
      <AbIcon name="add" />{{ t('exchangeRates.enterRate') }}
    </button>
  </DefinitionTabs>

  <section class="ab-card rates-card">
    <div class="rates-day">
      <button type="button" class="rates-day__btn" :aria-label="t('exchangeRates.previousDay')" @click="shiftDay(-1)">
        <AbIcon name="chevron_left" />
      </button>
      <label class="rates-day__label">
        <span>{{ dayLabel }}</span>
        <input v-model="date" type="date" class="rates-day__input" :max="today" :aria-label="t('exchangeRates.date')" />
      </label>
      <button type="button" class="rates-day__btn" :disabled="date >= today" :aria-label="t('exchangeRates.nextDay')" @click="shiftDay(1)">
        <AbIcon name="chevron_right" />
      </button>
      <span v-if="loading" class="rates-day__loading">{{ t('common.loading') }}</span>
    </div>

    <div v-for="row in rows" :key="row.currency" class="rates-row">
      <span class="rates-row__name">
        <span class="rates-row__title">{{ row.name }}</span>
        <span class="rates-row__unit">{{ row.unit }}</span>
      </span>
      <span class="rates-row__value">{{ row.rate == null ? '—' : formatMoney(row.rate) }}</span>
      <span class="ab-badge" :class="row.badgeClass">{{ row.sourceLabel }}</span>
      <span class="rates-row__actions">
        <button v-if="canCreate" type="button" class="ab-btn ab-btn--text ab-btn--sm" @click="openEntry(row.currency, row.manualToday?.rate)">
          {{ row.manualToday ? t('common.edit') : t('exchangeRates.enterManually') }}
        </button>
        <button v-if="canDelete && row.manualToday" type="button" class="ab-btn ab-btn--danger-text ab-btn--sm" @click="toDelete = row.manualToday">
          {{ row.currency === Currency.QuarterGold ? t('common.delete') : t('exchangeRates.backToTcmb') }}
        </button>
      </span>
    </div>
  </section>
  <p class="rates-hint">{{ t('exchangeRates.pageHint') }}</p>

  <!-- Elle kur girişi -->
  <UiDialog v-model="entry.open" max-width="420">
    <div class="rates-dialog">
      <div class="rates-dialog__head">
        <h2 class="rates-dialog__title">{{ t('exchangeRates.enterRate') }}</h2>
        <span class="rates-dialog__sub">{{ formatDisplayDate(date) }}</span>
      </div>
      <div class="ab-seg">
        <button
          v-for="o in rateCurrencyOptions"
          :key="o.value"
          type="button"
          class="ab-seg__btn"
          :class="{ 'ab-seg__btn--on': entry.currency === o.value }"
          @click="entry.currency = o.value"
        >{{ o.title }}</button>
      </div>
      <label class="ab-field">
        <span class="ab-field__label">{{ entry.currency === Currency.QuarterGold ? t('exchangeRates.goldPrice') : t('exchangeRates.rate') }}</span>
        <input v-model="entry.rate" class="ab-input rates-dialog__amount" inputmode="decimal" placeholder="0,0000" @keyup.enter="save" />
        <span v-if="entry.tried && !entryRate" class="rates-dialog__err">{{ t('exchangeRates.positive') }}</span>
      </label>
      <div class="rates-dialog__actions">
        <button type="button" class="ab-btn ab-btn--ghost" :disabled="busy" @click="entry.open = false">{{ t('common.cancel') }}</button>
        <button type="button" class="ab-btn ab-btn--primary" :disabled="busy" @click="save">{{ t('common.save') }}</button>
      </div>
    </div>
  </UiDialog>

  <ConfirmDialog
    :model-value="!!toDelete"
    :title="t('exchangeRates.deleteTitle')"
    :message="t('exchangeRates.deleteConfirm', { date: formatDisplayDate(toDelete?.date) })"
    type="error"
    :confirm-text="t('common.delete')"
    :loading="busy"
    @confirm="remove"
    @cancel="toDelete = null"
  />
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch, onMounted } from 'vue'
import type { CurrentRate, ExchangeRate } from '~/types'
import { Currency } from '~/types'
import ConfirmDialog from '~/components/UI/ConfirmDialog.vue'
import DefinitionTabs from '~/components/Definitions/DefinitionTabs.vue'
import { formatDisplayDate, todayIso } from '~/utils/period'
import { useToastStore } from '~/stores/toast'

//#region Page Metadata
definePageMeta({
  title: 'Döviz kurları',
  requiresAuth: true,
  middleware: ['permission'],
  permissions: ['ExchangeRates.Read'],
})

const { t, locale } = useI18n()

useHead({
  title: computed(() => t('exchangeRates.pageTitle')),
})
//#endregion

const { formatMoney, currencyLabel } = useMoney()
const { hasPermission } = useAuth()
const { rateCurrencyOptions, getExchangeRates, saveExchangeRate, deleteExchangeRate, getRatesAsOf } = useDebts()
const toastStore = useToastStore()

const canCreate = computed(() => hasPermission('ExchangeRates.Create'))
const canDelete = computed(() => hasPermission('ExchangeRates.Delete'))

//#region Gün seçimi
const today = todayIso()
const date = ref(today)

const shiftDay = (days: number) => {
  const d = new Date(`${date.value}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  const next = d.toISOString().slice(0, 10)
  date.value = next > today ? today : next
}

const dayLabel = computed(() =>
  new Date(`${date.value}T00:00:00`).toLocaleDateString(locale.value === 'tr' ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' })
)
//#endregion

//#region Kurlar
const asOf = ref<CurrentRate[]>([])
const manual = ref<ExchangeRate[]>([])
const loading = ref(false)
let request = 0

const load = async () => {
  if (!date.value || date.value > today) return
  const current = ++request
  loading.value = true
  const [rates, manualRates] = await Promise.all([getRatesAsOf(date.value), getExchangeRates().catch(() => [])])
  if (current !== request) return
  asOf.value = rates
  manual.value = manualRates ?? []
  loading.value = false
}
watch(date, load)
onMounted(load)

const UNITS: Partial<Record<Currency, string>> = {
  [Currency.USD]: '1 USD',
  [Currency.EUR]: '1 EUR',
  [Currency.QuarterGold]: '',
}

// Tasarım: ad + birim, değer, kaynak rozeti, işlem
const rows = computed(() =>
  [Currency.USD, Currency.EUR, Currency.QuarterGold].map((currency) => {
    const current = asOf.value.find((r) => r.currency === currency) ?? null
    const manualToday = manual.value.find((r) => r.currency === currency && r.date === date.value) ?? null
    let sourceLabel = t('exchangeRates.noRate')
    let badgeClass = 'ab-badge--warn'
    if (current?.source === 'TCMB') {
      sourceLabel = current.date === date.value ? t('exchangeRates.sourceTcmb') : t('exchangeRates.sourceTcmbOn', { date: formatDisplayDate(current.date) })
      badgeClass = 'ab-badge--tq'
    } else if (current) {
      sourceLabel = current.date === date.value ? t('exchangeRates.sourceManual') : t('exchangeRates.sourceManualOn', { date: formatDisplayDate(current.date) })
      badgeClass = 'ab-badge--pri'
    }
    return {
      currency,
      name: currencyLabel(currency),
      unit: currency === Currency.QuarterGold ? t('exchangeRates.goldUnit') : UNITS[currency] ?? '',
      rate: current?.rate ?? null,
      sourceLabel,
      badgeClass,
      manualToday,
    }
  })
)
//#endregion

//#region Elle giriş ve silme
const entry = reactive({ open: false, currency: Currency.USD as Currency, rate: '', tried: false })
const busy = ref(false)
const toDelete = ref<ExchangeRate | null>(null)

const entryRate = computed(() => {
  const n = Number(String(entry.rate).trim().replace(/\s/g, '').replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? n : null
})

const openEntry = (currency: Currency, rate?: number) => {
  Object.assign(entry, { open: true, currency, rate: rate ? String(rate).replace('.', ',') : '', tried: false })
}

// Aynı gün için kayıt varsa backend onu günceller
const save = async () => {
  entry.tried = true
  if (!entryRate.value || busy.value) return
  busy.value = true
  try {
    await saveExchangeRate({ currency: entry.currency, rate: entryRate.value, date: date.value })
    toastStore.add('success', t('exchangeRates.saved'))
    entry.open = false
    await load()
  } catch {
    // Hata mesajı useApi tarafından gösterilir
  } finally {
    busy.value = false
  }
}

const remove = async () => {
  if (!toDelete.value || busy.value) return
  busy.value = true
  try {
    await deleteExchangeRate(toDelete.value.id)
    toastStore.add('success', t('exchangeRates.deleted'))
    toDelete.value = null
    await load()
  } catch {
    // Hata mesajı useApi tarafından gösterilir
  } finally {
    busy.value = false
  }
}
//#endregion
</script>

<style scoped>
.rates-card { max-width: 960px; overflow: hidden; }
.rates-day { display: flex; align-items: center; gap: 8px; padding: 12px 18px; flex-wrap: wrap; }
.rates-day__btn {
  width: 36px;
  height: 36px;
  border: 1px solid var(--ab-bd);
  border-radius: 9px;
  background: transparent;
  color: var(--ab-ink);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
}
.rates-day__btn:disabled { opacity: 0.4; cursor: default; }
.rates-day__label { position: relative; min-width: 150px; text-align: center; font: 600 14px Inter, sans-serif; cursor: pointer; }
/* Tarih alanı etiketin üstünde görünmez durur; tıklayınca tarayıcı tarih seçicisi açılır */
.rates-day__input { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; }
.rates-day__input::-webkit-calendar-picker-indicator { position: absolute; inset: 0; width: 100%; height: 100%; cursor: pointer; }
.rates-day__loading { font: 500 13px Inter, sans-serif; color: var(--ab-ink2); }
.rates-row { display: flex; align-items: center; gap: 16px; min-height: 60px; padding: 8px 18px; border-top: 1px solid var(--ab-bd); flex-wrap: wrap; }
.rates-row__name { flex: 1; min-width: 140px; display: flex; flex-direction: column; gap: 2px; }
.rates-row__title { font: 600 14px Inter, sans-serif; }
.rates-row__unit { font: 500 12px Inter, sans-serif; color: var(--ab-ink2); }
.rates-row__value { font: 700 17px Inter, sans-serif; font-variant-numeric: tabular-nums; min-width: 110px; text-align: right; }
.rates-row__actions { display: flex; gap: 2px; min-width: 170px; justify-content: flex-end; }
.rates-hint { max-width: 960px; margin: 12px 0 0; font: 400 13px Inter, sans-serif; color: var(--ab-ink2); }

.rates-dialog {
  background: var(--ab-card);
  color: var(--ab-ink);
  border-radius: 18px;
  padding: 22px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: var(--ab-shadow-dialog);
}
.rates-dialog__head { display: flex; flex-direction: column; gap: 4px; }
.rates-dialog__title { margin: 0; font: 700 19px Inter, sans-serif; }
.rates-dialog__sub { font: 500 14px Inter, sans-serif; color: var(--ab-ink2); }
.rates-dialog__amount { height: 48px; font: 700 20px Inter, sans-serif; font-variant-numeric: tabular-nums; }
.rates-dialog__err { font: 500 13px Inter, sans-serif; color: var(--ab-err); }
.rates-dialog__actions { display: flex; gap: 10px; justify-content: flex-end; padding-top: 4px; }

@media (max-width: 640px) {
  .rates-row__value { min-width: 0; text-align: left; }
  .rates-row__actions { min-width: 0; }
}
</style>
