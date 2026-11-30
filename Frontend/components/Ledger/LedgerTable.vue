<template>
  <!-- Telefonda tek ay gösterilir: ay seçici yalnızca dar ekranda görünür (CSS) -->
  <div class="month-bar">
    <UiBtn icon="mdi-chevron-left" variant="text" :title="t('ledger.table.previousMonth')" :disabled="selMonth === 0" @click="selMonth--" />
    <span class="month-bar__label">{{ monthLong(selMonth) }}</span>
    <UiBtn icon="mdi-chevron-right" variant="text" :title="t('ledger.table.nextMonth')" :disabled="selMonth === 11" @click="selMonth++" />
  </div>

  <!-- Tablo kendi kabında yatay kayar; ilk sütun sabit -->
  <div class="ledger-scroll">
    <table class="ledger-table">
      <thead>
        <tr>
          <th class="sticky-col">{{ t('ledger.table.item') }}</th>
          <th v-for="(key, i) in MONTH_KEYS" :key="key" class="num" :class="{ 'm-off': i !== selMonth, 'm-now': isNow(i) }">{{ t(`ledger.months.${key}`) }}</th>
          <th class="num">{{ t('ledger.table.total') }}</th>
          <th class="num col-avg">{{ t('ledger.table.average') }}</th>
        </tr>
      </thead>

      <tbody v-for="section in sections" :key="section.title">
        <tr class="section-row">
          <td class="sticky-col">{{ section.title }}</td>
          <td :colspan="14" />
        </tr>
        <tr v-for="row in section.rows" :key="row.key">
          <td class="sticky-col">
            <div class="flex items-center gap-1">
              <span>{{ rowLabel(row) }}</span>
              <UiChip v-if="row.source === 'plan' && row.kind" size="x-small" variant="tonal">
                {{ getKindLabel(row.kind) }}
              </UiChip>
              <span v-if="row.source === 'manual' && row.ownerName" class="text-[0.75rem] leading-[1.667] tracking-[0.0333333333em] font-normal text-black/60 dark:text-white/70">
                · {{ row.ownerName }}
              </span>
              <template v-if="row.source === 'manual'">
                <div class="flex-1" />
                <UiBtn v-if="canUpdate" icon="mdi-pencil" size="x-small" variant="text" :title="t('common.edit')" @click="$emit('edit', row)" />
                <UiBtn v-if="canDelete" icon="mdi-delete" size="x-small" variant="text" color="error" :title="t('common.delete')" @click="$emit('delete', row)" />
              </template>
            </div>
          </td>
          <td
            v-for="(value, m) in row.months"
            :key="m"
            class="num"
            :class="[isEditable(row) ? 'cell-manual' : 'cell-auto', { 'm-off': m !== selMonth, 'm-now': isNow(m) }]"
            @click="startEdit(row, m)"
          >
            <input
              v-if="isEditing(row, m)"
              ref="editInput"
              v-model="editValue"
              type="number"
              min="0"
              step="0.01"
              class="cell-input"
              @keydown.enter.prevent="commit"
              @keydown.esc.prevent="cancel"
              @blur="commit"
            />
            <template v-else>{{ formatMoney(value) }}</template>
          </td>
          <td class="num font-medium">{{ formatMoney(row.total) }}</td>
          <td class="num col-avg">{{ formatMoney(row.average) }}</td>
        </tr>
        <tr v-if="!section.rows.length">
          <td class="sticky-col text-black/60 dark:text-white/70">{{ t('ledger.table.noRecords') }}</td>
          <td :colspan="14" />
        </tr>
      </tbody>

      <tfoot v-if="data">
        <tr>
          <td class="sticky-col">{{ t('ledger.table.incomeTotal') }}</td>
          <td v-for="(value, m) in data.totals.incomeByMonth" :key="m" class="num" :class="{ 'm-off': m !== selMonth, 'm-now': isNow(m) }">{{ formatMoney(value) }}</td>
          <td class="num">{{ formatMoney(data.totals.incomeTotal) }}</td>
          <td class="num col-avg">{{ formatMoney(data.totals.incomeAverage) }}</td>
        </tr>
        <tr>
          <td class="sticky-col">{{ t('ledger.table.expenseTotal') }}</td>
          <td v-for="(value, m) in data.totals.expenseByMonth" :key="m" class="num" :class="{ 'm-off': m !== selMonth, 'm-now': isNow(m) }">{{ formatMoney(value) }}</td>
          <td class="num">{{ formatMoney(data.totals.expenseTotal) }}</td>
          <td class="num col-avg">{{ formatMoney(data.totals.expenseAverage) }}</td>
        </tr>
        <tr>
          <td class="sticky-col">{{ t('ledger.table.net') }}</td>
          <td v-for="(value, m) in data.totals.netByMonth" :key="m" class="num" :class="{ negative: value < 0, 'm-off': m !== selMonth, 'm-now': isNow(m) }">
            {{ formatMoney(value) }}
          </td>
          <td class="num" :class="{ negative: data.totals.netTotal < 0 }">{{ formatMoney(data.totals.netTotal) }}</td>
          <td class="num col-avg" :class="{ negative: data.totals.netAverage < 0 }">{{ formatMoney(data.totals.netAverage) }}</td>
        </tr>
      </tfoot>
    </table>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, nextTick } from 'vue'
import type { LedgerRow, LedgerYear } from '~/types'

const MONTH_KEYS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

const props = defineProps<{
  data: LedgerYear | null
}>()

const emit = defineEmits<{
  edit: [row: LedgerRow]
  delete: [row: LedgerRow]
  /** month 1–12; amount null hücreyi temizler */
  'save-cell': [row: LedgerRow, month: number, amount: number | null]
}>()

const { t, locale } = useI18n()
const { formatMoney } = useMoney()
const { hasPermission } = useAuth()
const { getKindLabel } = useRecurringPayments()

// Telefonda gösterilen ay (0–11); açılışta bu ay
const selMonth = ref(new Date().getMonth())
// İçinde bulunulan ayın sütunu vurgulanır (tasarım)
const isNow = (m: number) => props.data?.year === new Date().getFullYear() && m === new Date().getMonth()
const monthLong = (m: number) => new Intl.DateTimeFormat(locale.value, { month: 'long' }).format(new Date(2000, m, 1))

const canUpdate = computed(() => hasPermission('Ledger.Update'))
const canDelete = computed(() => hasPermission('Ledger.Delete'))

const sections = computed(() => {
  const expense = props.data?.expenseRows ?? []
  return [
    { title: t('ledger.sections.income'), rows: props.data?.incomeRows ?? [] },
    { title: t('ledger.sections.recurring'), rows: expense.filter((r) => r.source === 'plan') },
    { title: t('ledger.sections.expenses'), rows: expense.filter((r) => r.source === 'category' || r.source === 'donations') },
    { title: t('ledger.sections.manual'), rows: expense.filter((r) => r.source === 'manual') },
  ]
})

const rowLabel = (row: LedgerRow) => {
  if (row.source === 'category') return t('ledger.rows.category', { name: row.name })
  if (row.source === 'donations') return t('ledger.rows.donations')
  return row.name
}

// Yalnızca elle kalem hücreleri yazılabilir; otomatik satırlar salt okunur
const isEditable = (row: LedgerRow) => row.source === 'manual' && canUpdate.value

//#region Hücre düzenleme
const editing = ref<{ row: LedgerRow; month: number } | null>(null)
const editValue = ref<string | number>('')
const editInput = ref<HTMLInputElement[] | null>(null)

const isEditing = (row: LedgerRow, m: number) => editing.value?.row.key === row.key && editing.value.month === m

const startEdit = async (row: LedgerRow, m: number) => {
  if (!isEditable(row) || isEditing(row, m)) return
  editing.value = { row, month: m }
  editValue.value = row.months[m] ?? ''
  await nextTick()
  editInput.value?.[0]?.focus()
  editInput.value?.[0]?.select()
}

// Escape vazgeçer; ardından gelen blur kaydetmez
const cancel = () => {
  editing.value = null
}

// Enter ya da odak çıkınca kaydeder; boş bırakılırsa null (girilmemiş)
const commit = () => {
  const current = editing.value
  if (!current) return
  editing.value = null

  const raw = String(editValue.value ?? '').trim()
  const amount = raw === '' ? null : Number(raw)
  if (amount !== null && (Number.isNaN(amount) || amount < 0)) return
  if (amount === current.row.months[current.month]) return

  emit('save-cell', current.row, current.month + 1, amount)
}
//#endregion
</script>

<style scoped>
.ledger-scroll { overflow-x: auto; max-width: 100%; }
.ledger-table {
  border-collapse: separate;
  border-spacing: 0;
  width: max-content;
  min-width: 100%;
  font: 400 13px Inter, sans-serif;
  font-variant-numeric: tabular-nums;
  color: var(--ab-ink);
}
.ledger-table th,
.ledger-table td {
  height: 44px;
  padding: 0 8px;
  border-top: 1px solid var(--ab-bd);
  white-space: nowrap;
}
.ledger-table thead th {
  height: 42px;
  border-top: none;
  border-bottom: 1px solid var(--ab-bd);
  font: 600 12px Inter, sans-serif;
  color: var(--ab-ink2);
  background: var(--ab-card);
}
.ledger-table thead + tbody tr:first-child td { border-top: none; }
.num { text-align: right; min-width: 80px; }
.m-now { background: var(--ab-pris); }
.ledger-table thead th.m-now { color: var(--ab-prit); background: var(--ab-pris); }
/* İlk sütun yatay kaydırmada sabit kalır */
.sticky-col {
  position: sticky;
  left: 0;
  z-index: 1;
  min-width: 220px;
  padding-left: 16px !important;
  text-align: left;
  background: var(--ab-card);
  color: var(--ab-ink2);
}
.ledger-table thead .sticky-col { color: var(--ab-ink2); }
.section-row td { font-weight: 700; color: var(--ab-ink); background: var(--ab-hov); }
.section-row .sticky-col { background: var(--ab-hov); color: var(--ab-ink); }
.col-avg { padding-right: 16px !important; }
/* Elle hücreler tıklanabilir; otomatik hücreler salt okunur */
.cell-manual { cursor: pointer; }
.cell-manual:hover { background: var(--ab-ic); box-shadow: inset 0 0 0 1px var(--ab-sbd); }
.cell-auto { color: var(--ab-ink); }
.cell-input {
  width: 96px;
  height: 32px;
  text-align: right;
  border: 1px solid var(--ab-pri);
  border-radius: 8px;
  padding: 0 6px;
  font: inherit;
  color: var(--ab-ink);
  background: var(--ab-card);
  box-shadow: 0 0 0 3px var(--ab-pris);
  outline: none;
}
tfoot td { font-weight: 700; color: var(--ab-ink); background: var(--ab-hov); }
tfoot .sticky-col { background: var(--ab-hov); color: var(--ab-ink); }
tfoot tr:last-child td { background: var(--ab-tqs); color: var(--ab-okt); }
tfoot tr:last-child .sticky-col { background: var(--ab-tqs); color: var(--ab-ink); }
tfoot td.m-now { box-shadow: inset 0 0 0 9999px rgba(10, 91, 232, 0.06); }
.negative, tfoot tr:last-child td.negative { color: var(--ab-err); }
.month-bar { display: none; }

/* Telefon: seçili ay + yıl toplamı; diğer aylar ve ortalama gizli, kalem sütunu daralır */
@media (max-width: 599.98px) {
  .month-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 4px 8px;
    border-bottom: 1px solid var(--ab-bd);
  }
  .month-bar__label { font-weight: 600; text-transform: capitalize; }
  .m-off,
  .col-avg { display: none; }
  .ledger-table .sticky-col { min-width: 0; white-space: normal; }
  /* Kalem adı, kişi ve düğmeler sığmazsa alt satıra geçer; ay ve yıl toplamı sütunları ekranda kalır */
  .sticky-col > div { flex-wrap: wrap; }
  .ledger-table { width: 100%; font-size: 12px; }
  .num { min-width: 0; }
}
</style>
