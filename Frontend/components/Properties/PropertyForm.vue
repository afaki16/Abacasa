<template>
  <UiForm ref="formRef" @submit="handleSubmit">
    <div class="ui-container">
      <div class="ui-row">
        <div class="ui-col ui-col-12 ui-col-sm-6">
          <UiTextField
            v-model="formData.name"
            :label="t('properties.columns.name')"
            :placeholder="t('properties.form.namePlaceholder')"
            :disabled="loading"
            prepend-inner-icon="mdi-home-city-outline"
            density="comfortable"
            hide-details="auto"
            :rules="[rules.required, nameRule, rules.maxLength(100)]"
            class="modern-input"
          />
        </div>
        <div class="ui-col ui-col-12 ui-col-sm-6">
          <UiSelect
            v-model="formData.type"
            :items="propertyTypeOptions"
            item-title="name"
            item-value="id"
            :label="t('properties.columns.type')"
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
            :label="t('properties.columns.owner')"
            :disabled="loading"
            prepend-inner-icon="mdi-account"
            density="comfortable"
            hide-details="auto"
            class="modern-input"
          />
        </div>
      </div>

      <div class="ui-row">
        <div class="ui-col ui-col-12">
          <UiTextField
            v-model="formData.address"
            :label="t('properties.form.address')"
            :disabled="loading"
            prepend-inner-icon="mdi-map-marker-outline"
            density="comfortable"
            hide-details="auto"
            :rules="[rules.maxLength(200)]"
            class="modern-input"
          />
        </div>
      </div>

      <div class="ui-row">
        <div class="ui-col ui-col-12">
          <UiTextField
            v-model="formData.note"
            :label="t('properties.form.note')"
            :disabled="loading"
            prepend-inner-icon="mdi-text"
            density="comfortable"
            hide-details="auto"
            :rules="[rules.maxLength(200)]"
            class="modern-input"
          />
        </div>
      </div>

      <!-- Aktif yalnızca düzenlemede; yeni mülk aktif başlar -->
      <div class="ui-row" v-if="property">
        <div class="ui-col ui-col-12">
          <UiSwitch v-model="formData.isActive" :label="t('common.active')" color="primary" :disabled="loading" hide-details />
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
        {{ property ? t('common.update') : t('common.save') }}
      </UiBtn>
    </div>
  </UiForm>
</template>

<script setup lang="ts">
import type { Property, CreatePropertyRequest, UpdatePropertyRequest } from '~/types'
import { PropertyType } from '~/types'
import { ref, reactive, watch, computed } from 'vue'

// Sahip seçiminde "Hane" seçeneğinin değeri; gönderirken ownerPersonId boş bırakılır
const HOUSEHOLD = 0

const props = defineProps<{
  property?: Property | null
  people: { id: number; name: string }[]
  loading?: boolean
}>()

const emit = defineEmits<{
  submit: [data: CreatePropertyRequest | UpdatePropertyRequest]
  cancel: []
}>()

const { t } = useI18n()
const { validationRules: rules } = useValidators()
const { propertyTypeOptions } = useProperties()

const formRef = ref()
const formData = reactive({
  name: '',
  type: PropertyType.Residence as PropertyType,
  ownerPersonId: HOUSEHOLD as number,
  address: '',
  note: '',
  isActive: true,
})

const isFormValid = computed(() => formRef.value?.isValid ?? false)

const nameRule = (v: string) => !!v?.trim() || t('properties.form.nameRequired')

const ownerOptions = computed(() => [
  { id: HOUSEHOLD, name: t('properties.household') },
  ...props.people,
])

watch(
  () => props.property,
  (newVal) => {
    Object.assign(formData, {
      name: newVal?.name || '',
      type: newVal?.type ?? PropertyType.Residence,
      ownerPersonId: newVal?.ownerPersonId ?? HOUSEHOLD,
      address: newVal?.address || '',
      note: newVal?.note || '',
      isActive: newVal?.isActive ?? true,
    })
  },
  { immediate: true }
)

const handleSubmit = async () => {
  const { valid } = await formRef.value?.validate()
  if (!valid) return

  const submitData = {
    name: formData.name.trim(),
    type: formData.type,
    ownerPersonId: formData.ownerPersonId === HOUSEHOLD ? undefined : formData.ownerPersonId,
    address: formData.address?.trim() || undefined,
    note: formData.note?.trim() || undefined,
  }

  if (props.property) {
    emit('submit', { ...submitData, id: props.property.id, isActive: formData.isActive } as UpdatePropertyRequest)
  } else {
    emit('submit', submitData as CreatePropertyRequest)
  }
}
</script>
