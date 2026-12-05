<template>
  <UiForm ref="formRef" @submit="handleSubmit">
    <div class="ui-container">
      <div class="ui-row">
        <div class="ui-col ui-col-12 ui-col-sm-6">
          <UiTextField
            v-model="formData.date"
            :label="t('budget.date')"
            type="date"
            :disabled="loading"
            prepend-inner-icon="mdi-calendar"
            density="comfortable"
            hide-details="auto"
            :rules="[rules.required]"
            class="modern-input"
          />
        </div>
        <div class="ui-col ui-col-12 ui-col-sm-6">
          <UiTextField
            v-model.number="formData.amount"
            :label="t('budget.amount')"
            type="number"
            min="0"
            step="0.01"
            :disabled="loading"
            prepend-inner-icon="mdi-currency-try"
            density="comfortable"
            hide-details="auto"
            :rules="[rules.required, amountRule]"
            class="modern-input"
          />
        </div>
      </div>

      <div class="ui-row">
        <div class="ui-col ui-col-12">
          <UiTextField
            v-model="formData.description"
            :label="t('common.description')"
            :placeholder="t('expenses.form.descriptionPlaceholder')"
            :disabled="loading"
            prepend-inner-icon="mdi-text"
            density="comfortable"
            hide-details="auto"
            :rules="[rules.maxLength(200)]"
            class="modern-input"
          />
        </div>
      </div>

      <div class="ui-row">
        <div class="ui-col ui-col-12 ui-col-sm-6">
          <UiSelect
            v-model="formData.categoryId"
            :items="categories"
            item-title="name"
            item-value="id"
            :label="t('budget.category')"
            :disabled="loading"
            prepend-inner-icon="mdi-shape"
            density="comfortable"
            hide-details="auto"
            :rules="[rules.required]"
            class="modern-input"
          />
        </div>
        <div class="ui-col ui-col-12 ui-col-sm-6">
          <UiSelect
            v-model="formData.paymentMethodId"
            :items="paymentMethodOptions"
            item-title="name"
            item-value="id"
            :label="t('budget.paymentMethod')"
            :disabled="loading"
            prepend-inner-icon="mdi-credit-card-outline"
            density="comfortable"
            hide-details="auto"
            :rules="[rules.required]"
            class="modern-input"
          />
        </div>
      </div>

      <div class="ui-row">
        <div class="ui-col ui-col-12" :class="{ 'ui-col-sm-6': propertyOptions.length }">
          <UiSelect
            v-model="formData.ownerPersonId"
            :items="ownerOptions"
            item-title="name"
            item-value="id"
            :label="t('budget.person')"
            :disabled="loading"
            prepend-inner-icon="mdi-account"
            density="comfortable"
            hide-details="auto"
            class="modern-input"
          />
        </div>
        <!-- Mülk: isteğe bağlı; Properties.Read izni ve en az bir mülk varsa görünür -->
        <div v-if="propertyOptions.length" class="ui-col ui-col-12 ui-col-sm-6">
          <UiSelect
            v-model="formData.propertyId"
            :items="propertyOptions"
            item-title="name"
            item-value="id"
            :label="t('properties.field')"
            :disabled="loading"
            prepend-inner-icon="mdi-home-city-outline"
            density="comfortable"
            hide-details="auto"
            clearable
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
        {{ expense ? t('common.update') : t('common.save') }}
      </UiBtn>
    </div>
  </UiForm>
</template>

<script setup lang="ts">
import type { Expense, PaymentMethod, CreateExpenseRequest, UpdateExpenseRequest } from '~/types'
import { ref, reactive, watch, computed } from 'vue'
import { todayIso } from '~/utils/period'

// Kişi seçiminde "Hane" seçeneğinin değeri; gönderirken ownerPersonId boş bırakılır
const HOUSEHOLD = 0

const props = defineProps<{
  expense?: Expense | null
  categories: { id: number; name: string }[]
  paymentMethods: PaymentMethod[]
  people: { id: number; name: string }[]
  /** Boşsa mülk seçimi gösterilmez */
  properties?: { id: number; name: string; isActive: boolean }[]
  loading?: boolean
}>()

const emit = defineEmits<{
  submit: [data: CreateExpenseRequest | UpdateExpenseRequest]
  cancel: []
}>()

const { t } = useI18n()
const { validationRules: rules } = useValidators()

const formRef = ref()
const formData = reactive({
  date: todayIso(),
  amount: null as number | null,
  description: '',
  categoryId: null as number | null,
  paymentMethodId: null as number | null,
  ownerPersonId: HOUSEHOLD as number,
  propertyId: null as number | null,
})

const isFormValid = computed(() => formRef.value?.isValid ?? false)

const amountRule = (v: number | null) => (v !== null && Number(v) > 0) || t('budget.amountPositive')

// Sadece aktif ödeme araçları; düzenlemede mevcut araç pasif olsa da görünür
const paymentMethodOptions = computed(() =>
  props.paymentMethods.filter((pm) => pm.isActive || pm.id === props.expense?.paymentMethodId)
)

// Mülk seçenekleri: aktif mülkler; düzenlemede bağlı mülk pasif olsa da görünür
const propertyOptions = computed(() =>
  (props.properties ?? []).filter((p) => p.isActive || p.id === props.expense?.propertyId)
)

const ownerOptions = computed(() => [
  { id: HOUSEHOLD, name: t('budget.household') },
  ...props.people,
])

watch(
  () => props.expense,
  (newVal) => {
    Object.assign(formData, {
      date: newVal?.date || todayIso(),
      amount: newVal?.amount ?? null,
      description: newVal?.description || '',
      categoryId: newVal?.categoryId ?? null,
      paymentMethodId: newVal?.paymentMethodId ?? null,
      ownerPersonId: newVal?.ownerPersonId ?? HOUSEHOLD,
      propertyId: newVal?.propertyId ?? null,
    })
  },
  { immediate: true }
)

const handleSubmit = async () => {
  const { valid } = await formRef.value?.validate()
  if (!valid) return

  const submitData = {
    date: formData.date,
    amount: Number(formData.amount),
    description: formData.description?.trim() || undefined,
    categoryId: formData.categoryId as number,
    paymentMethodId: formData.paymentMethodId as number,
    ownerPersonId: formData.ownerPersonId === HOUSEHOLD ? undefined : formData.ownerPersonId,
    propertyId: formData.propertyId ?? null,
  }

  if (props.expense) {
    emit('submit', { ...submitData, id: props.expense.id } as UpdateExpenseRequest)
  } else {
    emit('submit', submitData as CreateExpenseRequest)
  }
}
</script>
