<template>
  <UiForm ref="formRef" @submit="handleSubmit">
    <div class="ui-container">
      <div class="ui-row">
        <div class="ui-col ui-col-12 ui-col-sm-6">
          <UiTextField
            v-model="formData.name"
            :label="t('assets.columns.item')"
            :placeholder="t('assets.form.namePlaceholder')"
            :disabled="loading"
            prepend-inner-icon="mdi-tag-outline"
            density="comfortable"
            hide-details="auto"
            :rules="[rules.required, nameRule, rules.maxLength(100)]"
            class="modern-input"
          />
        </div>
        <div class="ui-col ui-col-12 ui-col-sm-6">
          <UiSelect
            v-model="formData.kind"
            :items="kindOptions"
            item-title="title"
            item-value="value"
            :label="t('assets.columns.kind')"
            :disabled="loading"
            prepend-inner-icon="mdi-shape-outline"
            density="comfortable"
            hide-details="auto"
            class="modern-input"
          />
        </div>
      </div>

      <div class="ui-row">
        <div class="ui-col ui-col-12">
          <UiSelect
            v-model="formData.ownerPersonId"
            :items="ownerOptions"
            item-title="name"
            item-value="id"
            :label="t('assets.form.owner')"
            :disabled="loading"
            prepend-inner-icon="mdi-account"
            density="comfortable"
            hide-details="auto"
            class="modern-input"
          />
        </div>
      </div>

      <!-- Değerleme: seçime göre ilgili alanlar görünür; diğerleri gönderilmez -->
      <div class="ui-row">
        <div class="ui-col ui-col-12">
          <span class="asset-form__label">{{ t('assets.form.valuation') }}</span>
          <div class="ab-seg asset-form__seg" role="radiogroup" :aria-label="t('assets.form.valuation')">
            <button
              v-for="o in valuationOptions"
              :key="o.value"
              type="button"
              role="radio"
              class="ab-seg__btn"
              :class="{ 'ab-seg__btn--on': formData.valuation === o.value }"
              :aria-checked="formData.valuation === o.value"
              :disabled="loading"
              @click="formData.valuation = o.value"
            >
              {{ o.title }}
            </button>
          </div>
          <span class="asset-form__hint">{{ valuationHint }}</span>
        </div>
      </div>

      <div class="ui-row">
        <!-- Kur: para birimi -->
        <div v-if="formData.valuation === AssetValuation.Currency" class="ui-col ui-col-12 ui-col-sm-6">
          <UiSelect
            v-model="formData.currency"
            :items="currencyOptions"
            item-title="title"
            item-value="value"
            :label="t('assets.form.currency')"
            :disabled="loading"
            prepend-inner-icon="mdi-cash-multiple"
            density="comfortable"
            hide-details="auto"
            :rules="[rules.required]"
            class="modern-input"
          />
        </div>

        <!-- Fiyat listesi: fiyat kalemi (birimiyle) -->
        <div v-else-if="formData.valuation === AssetValuation.Price" class="ui-col ui-col-12 ui-col-sm-6">
          <UiSelect
            v-model="formData.assetPriceId"
            :items="priceOptions"
            item-title="title"
            item-value="value"
            :label="t('assets.form.assetPrice')"
            :disabled="loading"
            prepend-inner-icon="mdi-format-list-bulleted"
            density="comfortable"
            hide-details="auto"
            :rules="[rules.required]"
            :hint="priceOptions.length ? '' : t('assets.form.noPrices')"
            :persistent-hint="!priceOptions.length"
            class="modern-input"
          />
        </div>

        <!-- Elle değer: birim -->
        <div v-else class="ui-col ui-col-12 ui-col-sm-6">
          <UiSelect
            v-model="formData.unit"
            :items="unitOptions"
            item-title="title"
            item-value="value"
            :label="t('assets.form.unit')"
            :disabled="loading"
            prepend-inner-icon="mdi-scale-balance"
            density="comfortable"
            hide-details="auto"
            :rules="[rules.required]"
            class="modern-input"
          />
        </div>

        <div class="ui-col ui-col-12 ui-col-sm-6">
          <UiTextField
            v-model.number="formData.quantity"
            :label="quantityLabel"
            type="number"
            min="0"
            :step="isQuarter ? 1 : 'any'"
            :disabled="loading"
            prepend-inner-icon="mdi-counter"
            density="comfortable"
            hide-details="auto"
            :rules="[rules.required, quantityRule, decimalsRule, wholeRule]"
            class="modern-input"
          />
        </div>

        <div v-if="formData.valuation === AssetValuation.Manual" class="ui-col ui-col-12 ui-col-sm-6">
          <UiTextField
            v-model.number="formData.manualValue"
            :label="t('assets.form.manualValue')"
            type="number"
            min="0"
            step="0.01"
            :disabled="loading"
            prepend-inner-icon="mdi-currency-try"
            density="comfortable"
            hide-details="auto"
            :rules="[manualValueRule]"
            :hint="t('assets.form.manualValueHint')"
            persistent-hint
            class="modern-input"
          />
        </div>
      </div>

      <div class="ui-row">
        <div class="ui-col ui-col-12">
          <UiTextField
            v-model="formData.note"
            :label="t('assets.form.note')"
            :disabled="loading"
            prepend-inner-icon="mdi-text"
            density="comfortable"
            hide-details="auto"
            :rules="[rules.maxLength(200)]"
            class="modern-input"
          />
        </div>
      </div>
    </div>

    <div class="form-actions">
      <UiBtn
        variant="outlined"
        size="large"
        @click="$emit('cancel')"
        :disabled="loading"
        class="btn-gradient-dark"
      >
        {{ t('common.cancel') }}
      </UiBtn>

      <UiBtn
        size="large"
        :loading="loading"
        :disabled="loading || !isFormValid"
        type="submit"
        class="btn-gradient-primary"
      >
        {{ asset ? t('common.update') : t('common.save') }}
      </UiBtn>
    </div>
  </UiForm>
</template>

<script setup lang="ts">
import type { Asset, AssetPrice, CreateAssetRequest, UpdateAssetRequest } from '~/types'
import { AssetKind, AssetUnit, AssetValuation, Currency } from '~/types'
import { ref, reactive, watch, computed } from 'vue'

// Sahip seçiminde "Hane ortak" seçeneğinin değeri; gönderirken ownerPersonId boş bırakılır
const HOUSEHOLD = 0

const props = defineProps<{
  asset?: Asset | null
  people: { id: number; name: string }[]
  prices: AssetPrice[]
  loading?: boolean
}>()

const emit = defineEmits<{
  submit: [data: CreateAssetRequest | UpdateAssetRequest]
  cancel: []
}>()

const { t } = useI18n()
const { validationRules: rules } = useValidators()
const { formatMoney, currencyLabel } = useMoney()
const { currencyOptions } = useDebts()
const { kindOptions, valuationOptions, unitOptions, getUnitLabel } = useAssets()

const formRef = ref()
const formData = reactive({
  name: '',
  kind: AssetKind.Cash as AssetKind,
  ownerPersonId: HOUSEHOLD as number,
  valuation: AssetValuation.Currency as AssetValuation,
  currency: Currency.USD as Currency | null,
  assetPriceId: null as number | null,
  quantity: null as number | null,
  unit: AssetUnit.Gram as AssetUnit | null,
  manualValue: null as number | null,
  note: '',
})

const isFormValid = computed(() => formRef.value?.isValid ?? false)

const ownerOptions = computed(() => [{ id: HOUSEHOLD, name: t('assets.household') }, ...props.people])

// Fiyat listesi: "Ad (birim) · ₺fiyat"; düzenlemede listede olmayan mevcut fiyat da görünür
const priceOptions = computed(() => {
  const options = props.prices.map((p) => ({
    value: p.id,
    title: `${p.name} (${getUnitLabel(p.unit)})${p.price != null ? ` · ${formatMoney(p.price)}` : ''}${p.marketSource ? ` · ${t('assets.form.autoMark')}` : ''}`,
  }))
  const current = props.asset?.assetPriceId
  if (current && !options.some((o) => o.value === current)) {
    options.push({ value: current, title: props.asset?.assetPriceName || String(current) })
  }
  return options
})

const selectedPrice = computed(() => props.prices.find((p) => p.id === formData.assetPriceId) ?? null)
const isQuarter = computed(() => formData.valuation === AssetValuation.Currency && formData.currency === Currency.QuarterGold)

const valuationHint = computed(() => t(`assets.form.valuationHint.${formData.valuation}`))

// Miktar etiketi seçilen birime göre
const quantityLabel = computed(() => {
  if (formData.valuation === AssetValuation.Currency) {
    if (!formData.currency) return t('assets.columns.quantity')
    return isQuarter.value ? t('assets.form.quarterCount') : t('assets.form.quantityIn', { unit: currencyLabel(formData.currency) })
  }
  const unit = formData.valuation === AssetValuation.Price ? selectedPrice.value?.unit : formData.unit
  return unit ? t('assets.form.quantityIn', { unit: getUnitLabel(unit) }) : t('assets.columns.quantity')
})

const isEmpty = (v: unknown) => v === null || v === undefined || v === ''
const nameRule = (v: string) => !!v?.trim() || t('assets.form.nameRequired')
const quantityRule = (v: number | null) => (!isEmpty(v) && Number(v) > 0) || t('assets.form.quantityPositive')
const decimalsRule = (v: number | null) => isEmpty(v) || (String(v).split('.')[1]?.length ?? 0) <= 4 || t('assets.form.quantityDecimals')
const wholeRule = (v: number | null) => !isQuarter.value || isEmpty(v) || Number.isInteger(Number(v)) || t('debts.form.goldWhole')
const manualValueRule = (v: number | null) => isEmpty(v) || Number(v) >= 0 || t('assets.form.manualValueRule')

watch(
  () => props.asset,
  (a) => {
    Object.assign(formData, {
      name: a?.name || '',
      kind: a?.kind ?? AssetKind.Cash,
      ownerPersonId: a?.ownerPersonId ?? HOUSEHOLD,
      valuation: a?.valuation ?? AssetValuation.Currency,
      currency: a?.currency ?? Currency.USD,
      assetPriceId: a?.assetPriceId ?? null,
      quantity: a?.quantity ?? null,
      unit: (a?.valuation === AssetValuation.Manual ? a?.unit : null) ?? AssetUnit.Gram,
      manualValue: a?.manualValue ?? null,
      note: a?.note || '',
    })
  },
  { immediate: true }
)

const handleSubmit = async () => {
  const { valid } = await formRef.value?.validate()
  if (!valid) return

  const v = formData.valuation
  const submitData = {
    name: formData.name.trim(),
    kind: formData.kind,
    ownerPersonId: formData.ownerPersonId === HOUSEHOLD ? undefined : formData.ownerPersonId,
    valuation: v,
    // Değerlemeye ait olmayan alanlar gönderilmez (backend de null'lar)
    currency: v === AssetValuation.Currency ? formData.currency ?? undefined : undefined,
    assetPriceId: v === AssetValuation.Price ? formData.assetPriceId ?? undefined : undefined,
    quantity: Number(formData.quantity),
    unit: v === AssetValuation.Manual ? formData.unit ?? undefined : undefined,
    manualValue: v === AssetValuation.Manual && !isEmpty(formData.manualValue) ? Number(formData.manualValue) : undefined,
    note: formData.note?.trim() || undefined,
  }

  if (props.asset) {
    emit('submit', { ...submitData, id: props.asset.id } as UpdateAssetRequest)
  } else {
    emit('submit', submitData as CreateAssetRequest)
  }
}
</script>

<style scoped>
.asset-form__label { display: block; margin-bottom: 6px; font: 600 13px Inter, sans-serif; color: var(--ab-ink); }
.asset-form__seg { max-width: 100%; }
.asset-form__hint { display: block; margin-top: 6px; font: 400 12px Inter, sans-serif; color: var(--ab-ink2); }
</style>
