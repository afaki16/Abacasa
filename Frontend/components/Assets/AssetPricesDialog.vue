<template>
  <UiDialog :model-value="modelValue" max-width="860" @update:model-value="$emit('update:modelValue', $event)">
    <UiCard>
      <div class="ui-card-title">
        <div class="flex items-center">
          <UiIcon icon="mdi-tag-multiple-outline" class="mr-2" />
          {{ t('assets.prices.title') }}
          <div class="flex-1" />
          <UiBtn icon="mdi-close" variant="text" size="small" @click="$emit('update:modelValue', false)" />
        </div>
      </div>

      <div class="ui-card-text">
        <p class="asset-prices__intro">{{ t('assets.prices.intro') }}</p>
        <p class="asset-prices__intro">{{ t('assets.prices.autoNote') }}</p>

        <div class="overflow-x-auto mb-4"><table v-stack-table class="ui-table ui-table--compact">
          <thead>
            <tr>
              <th>{{ t('assets.prices.name') }}</th>
              <th>{{ t('assets.prices.unit') }}</th>
              <th class="!text-right">{{ t('assets.prices.price') }}</th>
              <th>{{ t('assets.prices.priceDate') }}</th>
              <th class="!text-right">{{ t('assets.prices.assetCount') }}</th>
              <th v-if="canUpdate || canDelete" />
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in prices" :key="p.id">
              <td>
                {{ p.name }}
                <span v-if="p.marketSource" class="ab-badge ab-badge--sm ab-badge--tq asset-prices__auto">{{ t('assets.prices.autoBadge') }}</span>
              </td>
              <td>{{ getUnitLabel(p.unit) }}</td>
              <td class="!text-right whitespace-nowrap">{{ p.price == null ? t('assets.noPrice') : formatMoney(p.price) }}</td>
              <!-- Otomatikte piyasa verisinin güncellenme saati, elle girilende fiyat tarihi -->
              <td class="whitespace-nowrap">{{ p.marketSource ? (p.updatedAt ? formatDateTime(p.updatedAt) : '—') : (p.priceDate ? formatDisplayDate(p.priceDate) : '—') }}</td>
              <td class="!text-right">{{ p.assetCount }}</td>
              <td v-if="canUpdate || canDelete" class="!text-right whitespace-nowrap">
                <UiBtn v-if="canUpdate" icon="mdi-pencil" size="x-small" variant="text" :title="t('common.edit')" :disabled="isBusy" @click="startEdit(p)" />
                <UiBtn v-if="canDelete" icon="mdi-delete" size="x-small" variant="text" color="error" :title="t('common.delete')" :disabled="isBusy" @click="toDelete = p" />
              </td>
            </tr>
            <tr v-if="!prices.length">
              <td :colspan="canUpdate || canDelete ? 6 : 5" class="text-black/60 dark:text-white/70">{{ loading ? t('common.loading') : t('assets.prices.empty') }}</td>
            </tr>
          </tbody>
        </table></div>

        <!-- Ekleme (Create) ya da seçili fiyatı düzenleme (Update) -->
        <template v-if="editing ? canUpdate : canCreate">
          <div class="text-[0.875rem] leading-[1.375rem] font-medium mb-2">{{ editing ? t('assets.prices.editHeading') : t('assets.prices.addHeading') }}</div>
          <UiForm ref="formRef" @submit="save">
            <!-- Fiyat kaynağı: otomatik (piyasa) ya da elle -->
            <div class="ab-seg ab-seg--sm asset-prices__seg" role="radiogroup" :aria-label="t('assets.prices.mode')">
              <button
                v-for="m in modeOptions"
                :key="m.value"
                type="button"
                role="radio"
                class="ab-seg__btn"
                :class="{ 'ab-seg__btn--on': formData.mode === m.value }"
                :aria-checked="formData.mode === m.value"
                :disabled="isBusy"
                @click="setMode(m.value)"
              >
                {{ m.title }}
              </button>
            </div>
            <div class="ui-row ui-row--dense">
              <div v-if="isAuto" class="ui-col ui-col-12">
                <UiSelect
                  v-model="formData.marketSource"
                  :items="sourceOptions"
                  item-title="title"
                  item-value="value"
                  :label="t('assets.prices.source')"
                  density="compact"
                  hide-details="auto"
                  :disabled="isBusy"
                  :rules="[rules.required]"
                  :hint="sourcesLoading ? t('common.loading') : ''"
                  :persistent-hint="sourcesLoading"
                  @update:model-value="onSourceSelect"
                />
              </div>
              <div class="ui-col ui-col-12 ui-col-sm-8">
                <UiTextField
                  v-model="formData.name"
                  :label="t('assets.prices.name')"
                  :placeholder="t('assets.prices.namePlaceholder')"
                  density="compact"
                  hide-details="auto"
                  :disabled="isBusy"
                  :rules="[rules.required, nameRule, rules.maxLength(100)]"
                />
              </div>
              <div class="ui-col ui-col-12 ui-col-sm-4">
                <UiSelect
                  v-model="formData.unit"
                  :items="unitOptions"
                  item-title="title"
                  item-value="value"
                  :label="t('assets.prices.unit')"
                  density="compact"
                  hide-details="auto"
                  :disabled="isBusy || isAuto"
                />
              </div>
              <template v-if="!isAuto">
              <div class="ui-col ui-col-12 ui-col-sm-6">
                <UiTextField
                  v-model.number="formData.price"
                  :label="t('assets.prices.priceLabel', { unit: getUnitLabel(formData.unit) })"
                  type="number"
                  min="0"
                  step="0.0001"
                  density="compact"
                  hide-details="auto"
                  :disabled="isBusy"
                  :rules="[priceRule]"
                  @update:model-value="onPriceInput"
                />
              </div>
              <div class="ui-col ui-col-12 ui-col-sm-6">
                <UiTextField
                  v-model="formData.priceDate"
                  :label="t('assets.prices.priceDate')"
                  type="date"
                  density="compact"
                  hide-details="auto"
                  :disabled="isBusy || !hasPrice"
                  :rules="[priceDateRule]"
                  @update:model-value="dateTouched = true"
                />
              </div>
              </template>
            </div>

            <div class="flex justify-end mt-3 gap-2">
              <UiBtn v-if="editing" variant="text" :disabled="isBusy" @click="resetForm">{{ t('common.cancel') }}</UiBtn>
              <UiBtn color="primary" type="submit" :loading="isBusy" :disabled="isBusy || !isFormValid">
                {{ editing ? t('common.update') : t('assets.prices.add') }}
              </UiBtn>
            </div>
          </UiForm>
        </template>
      </div>
    </UiCard>

    <ConfirmDialog
      :model-value="!!toDelete"
      :title="t('assets.prices.deleteTitle')"
      :message="deleteMessage"
      type="error"
      :confirm-text="t('common.delete')"
      :loading="isBusy"
      @confirm="remove"
      @cancel="toDelete = null"
    />
  </UiDialog>
</template>

<script setup lang="ts">
import { ref, reactive, computed, watch } from 'vue'
import type { AssetPrice, MarketPriceSource } from '~/types'
import { AssetUnit } from '~/types'
import ConfirmDialog from '~/components/UI/ConfirmDialog.vue'
import { formatDisplayDate, todayIso } from '~/utils/period'
import { useToastStore } from '~/stores/toast'

const props = defineProps<{
  modelValue: boolean
  prices: AssetPrice[]
  loading?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  /** Fiyat eklendi, düzenlendi ya da silindi; fiyat listesi ve kalem değerleri yenilenmeli */
  changed: []
}>()

const { t } = useI18n()
const { validationRules: rules } = useValidators()
const { formatMoney } = useMoney()
const { hasPermission } = useAuth()
const { getUnitLabel, unitOptions } = useAssets()
const { createAssetPrice, updateAssetPrice, deleteAssetPrice, getMarketSources } = useAssetPrices()
const toastStore = useToastStore()

// Her düğme kendi iznine bağlı
const canCreate = computed(() => hasPermission('AssetPrices.Create'))
const canUpdate = computed(() => hasPermission('AssetPrices.Update'))
const canDelete = computed(() => hasPermission('AssetPrices.Delete'))

const editing = ref<AssetPrice | null>(null)
const toDelete = ref<AssetPrice | null>(null)
const isBusy = ref(false)
const formRef = ref()
type PriceMode = 'auto' | 'manual'
const formData = reactive({
  mode: 'manual' as PriceMode,
  marketSource: null as string | null,
  name: '',
  unit: AssetUnit.Piece as AssetUnit,
  price: null as number | null,
  priceDate: '',
})
// Kullanıcı tarihe dokunmadıysa fiyat girilince tarih bugüne ayarlanır
const dateTouched = ref(false)

//#region Otomatik (piyasa) fiyat
const isAuto = computed(() => formData.mode === 'auto')
const modeOptions = computed(() => [
  { value: 'auto' as PriceMode, title: t('assets.prices.modeAuto') },
  { value: 'manual' as PriceMode, title: t('assets.prices.modeManual') },
])

const sources = ref<MarketPriceSource[]>([])
const sourcesLoading = ref(false)
const loadSources = async () => {
  sourcesLoading.value = true
  try {
    sources.value = await getMarketSources()
  } catch {
    sources.value = []
  } finally {
    sourcesLoading.value = false
  }
}

// Seçenekte güncel alış fiyatı
const sourceOptions = computed(() =>
  sources.value.map((s) => ({
    value: s.key,
    title: `${s.name} · ${s.buying == null ? t('assets.noPrice') : `${formatMoney(s.buying)} / ${getUnitLabel(s.unit)}`}`,
  }))
)

// Kaynak seçilince birim kaynağa kilitlenir; ad boşsa (ya da önceki kaynağın adıysa) kaynağın adıyla dolar
let autoName = ''
const applySource = () => {
  const source = sources.value.find((s) => s.key === formData.marketSource)
  if (!source) return
  formData.unit = source.unit
  if (!formData.name.trim() || formData.name === autoName) {
    formData.name = source.name
    autoName = source.name
  }
}
const onSourceSelect = () => applySource()

const setMode = (mode: PriceMode) => {
  formData.mode = mode
  if (mode === 'auto') applySource()
}

// gg.aa.yyyy ss:dd (yerel saat)
const formatDateTime = (iso: string) => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`
}
//#endregion

const isFormValid = computed(() => formRef.value?.isValid ?? false)
const isEmpty = (v: unknown) => v === null || v === undefined || v === ''
const hasPrice = computed(() => !isEmpty(formData.price))

const nameRule = (v: string) => !!v?.trim() || t('assets.form.nameRequired')
const priceRule = (v: number | null) => isEmpty(v) || Number(v) > 0 || t('assets.prices.pricePositive')
const priceDateRule = (v: string) => !hasPrice.value || !!v || t('assets.prices.priceDateRequired')

const onPriceInput = (v: unknown) => {
  if (isEmpty(v)) {
    formData.priceDate = ''
    dateTouched.value = false
  } else if (!dateTouched.value) {
    formData.priceDate = todayIso()
  }
}

const deleteMessage = computed(() => {
  if (!toDelete.value) return ''
  const base = t('assets.prices.deleteConfirm', { name: toDelete.value.name })
  return toDelete.value.assetCount > 0
    ? `${base} ${t('assets.prices.inUseNote', { count: toDelete.value.assetCount }, toDelete.value.assetCount)}`
    : base
})

const resetForm = () => {
  editing.value = null
  dateTouched.value = false
  autoName = ''
  Object.assign(formData, { mode: 'manual', marketSource: null, name: '', unit: AssetUnit.Piece, price: null, priceDate: '' })
}

// Otomatikte fiyat/tarih alanları boş açılır (etkin değerler piyasadan); elle'ye geçilirse yeniden girilir
const startEdit = (p: AssetPrice) => {
  editing.value = p
  dateTouched.value = false
  autoName = ''
  Object.assign(formData, {
    mode: p.marketSource ? 'auto' : 'manual',
    marketSource: p.marketSource ?? null,
    name: p.name,
    unit: p.unit,
    price: p.marketSource ? null : p.price ?? null,
    priceDate: p.marketSource ? '' : p.priceDate ?? '',
  })
}

watch(
  () => props.modelValue,
  (open) => {
    resetForm()
    toDelete.value = null
    if (open && (canCreate.value || canUpdate.value)) loadSources()
  },
  { immediate: true }
)

const save = async () => {
  if (isBusy.value) return
  const { valid } = await formRef.value?.validate()
  if (!valid) return
  isBusy.value = true
  try {
    const data = isAuto.value
      ? { name: formData.name.trim(), unit: formData.unit, marketSource: formData.marketSource ?? undefined }
      : {
          name: formData.name.trim(),
          unit: formData.unit,
          price: hasPrice.value ? Number(formData.price) : undefined,
          priceDate: hasPrice.value ? formData.priceDate : undefined,
        }
    if (editing.value) {
      await updateAssetPrice(editing.value.id, data)
      toastStore.add('success', t('assets.prices.updated'))
    } else {
      await createAssetPrice(data)
      toastStore.add('success', t('assets.prices.created'))
    }
    resetForm()
    emit('changed')
  } catch {
    // Hata mesajı useApi tarafından gösterilir
  } finally {
    isBusy.value = false
  }
}

const remove = async () => {
  const p = toDelete.value
  if (!p || isBusy.value) return
  isBusy.value = true
  try {
    await deleteAssetPrice(p.id)
    toastStore.add('success', t('assets.prices.deleted'))
    toDelete.value = null
    if (editing.value?.id === p.id) resetForm()
    emit('changed')
  } catch {
    // Kullanımdaysa 409 "kullanımda" mesajı useApi tarafından gösterilir
    toDelete.value = null
  } finally {
    isBusy.value = false
  }
}
</script>

<style scoped>
.asset-prices__auto { margin-left: 6px; vertical-align: middle; }
.asset-prices__seg { margin-bottom: 10px; }
.asset-prices__intro { margin: 0 0 12px; font: 400 13px Inter, sans-serif; color: var(--ab-ink2); }
</style>
