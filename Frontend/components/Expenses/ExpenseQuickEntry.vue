<template>
  <div class="ab-card qe">
    <div class="qe__head">
      <span class="qe__title"><AbIcon name="bolt" :size="18" color="var(--ab-pri)" />{{ t('expenses.quick.title') }}</span>
      <span class="qe__hint">{{ t('expenses.quick.hint') }}</span>
    </div>

    <div class="qe__grid">
      <!-- Tarih -->
      <input
        ref="dateRef"
        v-model="date"
        type="date"
        class="ab-input qe__input"
        :class="{ 'qe__input--invalid': invalidField === 'date' }"
        :aria-label="t('budget.date')"
        :disabled="saving"
        @keydown.enter.prevent="save"
        @input="clearInvalid('date')"
      />

      <!-- Tutar -->
      <input
        ref="amountRef"
        v-model="amountText"
        type="text"
        inputmode="decimal"
        autocomplete="off"
        class="ab-input qe__input qe__amount ab-num"
        :class="{ 'qe__input--invalid': invalidField === 'amount' }"
        :placeholder="t('expenses.quick.amountPlaceholder')"
        :aria-label="t('budget.amount')"
        :disabled="saving"
        @keydown.enter.prevent="save"
        @input="clearInvalid('amount')"
      />

      <!-- Açıklama (otomatik tamamlama) -->
      <div class="qe__desc">
        <input
          ref="descRef"
          v-model="description"
          type="text"
          autocomplete="off"
          class="ab-input qe__input"
          role="combobox"
          :aria-expanded="descOpen && suggestions.length > 0"
          :placeholder="t('expenses.quick.descriptionPlaceholder')"
          :aria-label="t('common.description')"
          :disabled="saving"
          @focus="onDescFocus"
          @blur="onDescBlur"
          @input="onDescInput"
          @keydown="onDescKeydown"
        />
        <ul v-if="descOpen && suggestions.length" class="qe__menu" role="listbox">
          <li
            v-for="(s, i) in suggestions"
            :key="s.key"
            class="qe__item"
            :class="{ 'qe__item--active': i === descActive }"
            role="option"
            :aria-selected="i === descActive"
            @mousedown.prevent="pickSuggestion(s)"
            @mouseenter="descActive = i"
          >
            <span class="qe__item-label">{{ s.label }}</span>
            <span v-if="s.kind === 'description'" class="qe__item-meta">
              {{ categoryName(s.hint.categoryId) }} · <span class="ab-num">{{ formatMoney(s.hint.lastAmount) }}</span>
            </span>
            <span v-else class="ab-tag">{{ t('budget.category') }}</span>
          </li>
        </ul>
      </div>

      <!-- Kategori -->
      <QuickCombo
        ref="categoryRef"
        :model-value="categoryId"
        :items="categoryOptions"
        :placeholder="t('budget.category')"
        :invalid="invalidField === 'category'"
        :disabled="saving"
        @update:model-value="onCategoryManual"
        @enter="save"
      />

      <!-- Ödeme aracı -->
      <QuickCombo
        ref="paymentMethodRef"
        :model-value="paymentMethodId"
        :items="paymentMethodOptions"
        :placeholder="t('budget.paymentMethod')"
        :invalid="invalidField === 'paymentMethod'"
        :disabled="saving"
        @update:model-value="onPaymentMethodManual"
        @enter="save"
      />

      <!-- Kişi -->
      <QuickCombo
        :model-value="ownerPersonId"
        :items="personOptions"
        :placeholder="t('budget.person')"
        :disabled="saving"
        @update:model-value="onPersonManual"
        @enter="save"
      />

      <button type="button" class="ab-btn ab-btn--primary qe__btn" :disabled="saving" @click="save">
        <AbIcon name="add" />{{ t('expenses.quick.add') }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
// Harcamalar sayfasının üstündeki Excel benzeri hızlı giriş satırı.
// Tab sırası: Tarih · Tutar · Açıklama · Kategori · Ödeme aracı · Kişi · Ekle; herhangi bir alanda Enter kaydeder.
import { ref, computed, nextTick, onMounted } from 'vue'
import type { ExpenseEntryHints, PaymentMethod } from '~/types'
import QuickCombo from '~/components/Expenses/QuickCombo.vue'
import { todayIso } from '~/utils/period'
import { buildQuickSuggestions, findExactDescription, parseAmountTr, type QuickSuggestion } from '~/utils/quickEntry'

const props = defineProps<{
  categories: { id: number; name: string }[]
  paymentMethods: PaymentMethod[]
  people: { id: number; name: string }[]
}>()

const emit = defineEmits<{ saved: [] }>()

const { t } = useI18n()
const { formatMoney } = useMoney()
const toast = useToast()
const authStore = useAuthStore()
const { createExpense, getExpenseEntryHints } = useExpenses()

// Mülkler modülü kapalıysa öneriden gelen mülk gönderilmez
const hasProperties = computed(() => authStore.hasModule('properties'))

//#region Seçenekler
const categoryOptions = computed(() => props.categories.map((c) => ({ value: c.id as number | null, title: c.name })))
const activePaymentMethods = computed(() => props.paymentMethods.filter((m) => m.isActive))
const paymentMethodOptions = computed(() => activePaymentMethods.value.map((m) => ({ value: m.id as number | null, title: m.name })))
const personOptions = computed(() => [
  { value: null as number | null, title: t('budget.household') },
  ...props.people.map((p) => ({ value: p.id as number | null, title: p.name })),
])
const categoryName = (id: number) => props.categories.find((c) => c.id === id)?.name ?? ''
//#endregion

//#region Alanlar
const date = ref(todayIso())
const amountText = ref('')
const description = ref('')
const categoryId = ref<number | null>(null)
const paymentMethodId = ref<number | null>(null)
const ownerPersonId = ref<number | null>(null) // null: Hane
const propertyId = ref<number | null>(null)
// Kullanıcı elle seçtiyse kategori ipucu üzerine yazmaz
const paymentMethodTouched = ref(false)
const personTouched = ref(false)
const saving = ref(false)

const dateRef = ref<HTMLInputElement | null>(null)
const amountRef = ref<HTMLInputElement | null>(null)
const descRef = ref<HTMLInputElement | null>(null)
const categoryRef = ref<InstanceType<typeof QuickCombo> | null>(null)
const paymentMethodRef = ref<InstanceType<typeof QuickCombo> | null>(null)

type Field = 'date' | 'amount' | 'category' | 'paymentMethod'
const invalidField = ref<Field | null>(null)
let invalidTimer: ReturnType<typeof setTimeout> | undefined
const markInvalid = (field: Field) => {
  invalidField.value = field
  clearTimeout(invalidTimer)
  invalidTimer = setTimeout(() => { invalidField.value = null }, 2000)
}
const clearInvalid = (field: Field) => {
  if (invalidField.value === field) invalidField.value = null
}
//#endregion

//#region İpuçları
const hints = ref<ExpenseEntryHints>({ descriptions: [], categories: [] })
const loadHints = async () => {
  try {
    const data = await getExpenseEntryHints()
    if (data) hints.value = { descriptions: data.descriptions ?? [], categories: data.categories ?? [] }
  } catch {
    // Öneriler olmadan da giriş çalışır
  }
}

const isActivePaymentMethod = (id: number) => activePaymentMethods.value.some((m) => m.id === id)
const isKnownPerson = (id: number | null | undefined) => id == null || props.people.some((p) => p.id === id)

const applyProperty = (id: number | null | undefined) => {
  propertyId.value = hasProperties.value ? id ?? null : null
}

const applyDescriptionHint = (h: ExpenseEntryHints['descriptions'][number]) => {
  if (props.categories.some((c) => c.id === h.categoryId)) {
    categoryId.value = h.categoryId
    clearInvalid('category')
  }
  if (isActivePaymentMethod(h.paymentMethodId)) {
    paymentMethodId.value = h.paymentMethodId
    clearInvalid('paymentMethod')
  }
  if (isKnownPerson(h.ownerPersonId)) ownerPersonId.value = h.ownerPersonId ?? null
  applyProperty(h.propertyId)
}

// force: kategori önerisi seçildiğinde elle seçimlere bakılmaz
const applyCategoryHint = (id: number | null, force = false) => {
  const h = id == null ? undefined : hints.value.categories.find((c) => c.categoryId === id)
  if (!h) {
    propertyId.value = null
    return
  }
  if ((force || !paymentMethodTouched.value) && isActivePaymentMethod(h.paymentMethodId)) {
    paymentMethodId.value = h.paymentMethodId
    clearInvalid('paymentMethod')
  }
  if ((force || !personTouched.value) && isKnownPerson(h.ownerPersonId)) ownerPersonId.value = h.ownerPersonId ?? null
  applyProperty(h.propertyId)
}

const onCategoryManual = (value: number | null) => {
  categoryId.value = value
  clearInvalid('category')
  applyCategoryHint(value)
}
const onPaymentMethodManual = (value: number | null) => {
  paymentMethodId.value = value
  paymentMethodTouched.value = true
  clearInvalid('paymentMethod')
}
const onPersonManual = (value: number | null) => {
  ownerPersonId.value = value
  personTouched.value = true
}
//#endregion

//#region Açıklama otomatik tamamlama
const descOpen = ref(false)
const descActive = ref(-1)
let descChanged = false

const suggestions = computed(() => buildQuickSuggestions(description.value, hints.value.descriptions, props.categories))

const onDescFocus = () => { descChanged = false }
const onDescInput = () => {
  descChanged = true
  descOpen.value = true
  descActive.value = -1
}
const applyExactDescription = () => {
  const h = findExactDescription(description.value, hints.value.descriptions)
  if (h) applyDescriptionHint(h)
}
const onDescBlur = () => {
  descOpen.value = false
  // Bilinen bir açıklama birebir yazıldıysa ipucu uygulanır
  if (descChanged) applyExactDescription()
  descChanged = false
}

const pickSuggestion = (s: QuickSuggestion) => {
  if (s.kind === 'description') {
    description.value = s.hint.description
    applyDescriptionHint(s.hint)
  } else {
    // Kategori adı zaten listede görünür; açıklama boş kalır
    description.value = ''
    categoryId.value = s.categoryId
    clearInvalid('category')
    applyCategoryHint(s.categoryId, true)
  }
  descChanged = false
  descOpen.value = false
  descActive.value = -1
}

const onDescKeydown = (e: KeyboardEvent) => {
  const n = suggestions.value.length
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    if (!n) return
    if (!descOpen.value) {
      descOpen.value = true
      descActive.value = 0
      return
    }
    descActive.value = descActive.value < 0
      ? (e.key === 'ArrowDown' ? 0 : n - 1)
      : (descActive.value + (e.key === 'ArrowDown' ? 1 : -1) + n) % n
  } else if (e.key === 'Enter') {
    e.preventDefault()
    if (descOpen.value && descActive.value >= 0 && suggestions.value[descActive.value]) {
      pickSuggestion(suggestions.value[descActive.value])
      return
    }
    descOpen.value = false
    if (descChanged && categoryId.value == null) applyExactDescription()
    descChanged = false
    save()
  } else if (e.key === 'Tab') {
    if (descOpen.value && descActive.value >= 0 && suggestions.value[descActive.value]) {
      pickSuggestion(suggestions.value[descActive.value])
    }
  } else if (e.key === 'Escape') {
    if (descOpen.value) {
      e.preventDefault()
      descOpen.value = false
      descActive.value = -1
    }
  }
}
//#endregion

//#region Kaydet
const focusField = (field: Field) => {
  if (field === 'date') dateRef.value?.focus()
  else if (field === 'amount') amountRef.value?.focus()
  else if (field === 'category') categoryRef.value?.focus()
  else paymentMethodRef.value?.focus()
}

const save = async () => {
  if (saving.value) return
  const amount = parseAmountTr(amountText.value)
  const missing: Field | null =
    !date.value ? 'date'
      : amount == null ? 'amount'
        : categoryId.value == null ? 'category'
          : paymentMethodId.value == null ? 'paymentMethod'
            : null
  if (missing) {
    markInvalid(missing)
    focusField(missing)
    return
  }

  saving.value = true
  try {
    const created = await createExpense({
      date: date.value,
      amount: amount!,
      description: description.value.trim() || undefined,
      categoryId: categoryId.value!,
      paymentMethodId: paymentMethodId.value!,
      ownerPersonId: ownerPersonId.value ?? undefined,
      ...(hasProperties.value && propertyId.value != null ? { propertyId: propertyId.value } : {}),
    })
    if (!created) throw new Error('create failed')

    toast.success(t('expenses.quick.saved'))
    // Tarih, ödeme aracı ve kişi kalır
    amountText.value = ''
    description.value = ''
    categoryId.value = null
    propertyId.value = null
    invalidField.value = null
    emit('saved')
    loadHints()
    saving.value = false
    await nextTick()
    amountRef.value?.focus()
  } catch (error) {
    toast.showApiError(error, t('expenses.quick.saveFailed'))
  } finally {
    saving.value = false
  }
}
//#endregion

onMounted(loadHints)
</script>

<style scoped>
.qe { padding: 12px 14px 14px; }
.qe__head { display: flex; align-items: baseline; gap: 12px; flex-wrap: wrap; margin-bottom: 10px; }
.qe__title { display: inline-flex; align-items: center; gap: 6px; font: 700 14px Inter, sans-serif; color: var(--ab-ink); }
.qe__hint { font: 500 12px Inter, sans-serif; color: var(--ab-mut); }
.qe__grid {
  display: grid;
  grid-template-columns: 150px 120px minmax(180px, 2fr) minmax(130px, 1.2fr) minmax(130px, 1.2fr) minmax(110px, 0.9fr) auto;
  gap: 8px;
  align-items: center;
}
.qe__input { height: 40px; }
.qe__input--invalid { border-color: var(--ab-err); box-shadow: 0 0 0 3px var(--ab-errs); }
.qe__amount { text-align: right; }
.qe__btn { height: 40px; }
.qe__desc { position: relative; min-width: 0; }
.qe__menu {
  position: absolute;
  z-index: 30;
  top: calc(100% + 4px);
  left: 0;
  min-width: 100%;
  width: max-content;
  max-width: min(440px, 90vw);
  max-height: 300px;
  overflow-y: auto;
  margin: 0;
  padding: 4px;
  list-style: none;
  background: var(--ab-card);
  border: 1px solid var(--ab-bd);
  border-radius: 10px;
  box-shadow: var(--ab-shadow-pop);
}
.qe__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 8px 10px;
  border-radius: 8px;
  cursor: pointer;
  color: var(--ab-ink);
}
.qe__item-label { font: 600 14px Inter, sans-serif; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.qe__item-meta { font: 500 12px Inter, sans-serif; color: var(--ab-mut); white-space: nowrap; flex: none; }
.qe__item--active { background: var(--ab-pris); }
.qe__item--active .qe__item-label { color: var(--ab-prit); }

@media (max-width: 1100px) {
  .qe__grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .qe__desc { grid-column: span 3; }
}
@media (max-width: 600px) {
  .qe__grid { grid-template-columns: 1fr 1fr; }
  .qe__desc { grid-column: span 2; }
  .qe__btn { grid-column: span 2; justify-content: center; }
}
</style>

<style>
/* Tarih seçicinin yerel simgesi koyu temada da görünsün */
.qe input[type='date'] { color-scheme: light; }
.dark .qe input[type='date'] { color-scheme: dark; }
</style>
