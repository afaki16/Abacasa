<template>
  <div class="ab-stack">
    <!-- Yıl seçici (hafızaya alınmaz), yıl özeti, Excel ve kalem ekleme -->
    <div class="ab-row ledger-head">
      <div class="ab-stepper">
        <button type="button" :disabled="isLoading" :aria-label="t('ledger.previousYear')" @click="year--"><AbIcon name="chevron_left" /></button>
        <span class="ab-stepper__label ledger-year">{{ year }}</span>
        <button type="button" :disabled="isLoading" :aria-label="t('ledger.nextYear')" @click="year++"><AbIcon name="chevron_right" /></button>
      </div>
      <!-- Kişi kırılımı: hanenin tamamı, ortak (kişisiz) kayıtlar ya da bir kişi -->
      <AbFilterSelect v-model="owner" :label="t('ledger.owner.label')" :options="ownerOptions" />
      <div v-if="data" class="ledger-kpis">
        <span class="ledger-kpi"><span>{{ t('ledger.kpi.income') }}</span><b>{{ formatMoney(data.totals.incomeTotal) }}</b></span>
        <span class="ledger-kpi"><span>{{ t('ledger.kpi.expense') }}</span><b>{{ formatMoney(data.totals.expenseTotal) }}</b></span>
        <span class="ledger-kpi"><span>{{ t('ledger.kpi.net') }}</span><b :class="data.totals.netTotal < 0 ? 'ledger-neg' : 'ledger-pos'">{{ formatMoney(data.totals.netTotal) }}</b></span>
      </div>
      <span class="ab-spacer" />
      <button v-if="canExport" type="button" class="ab-btn ab-btn--outline" :disabled="exporting" @click="exportExcel"><AbIcon name="download" />{{ t('common.exportExcel') }}</button>
      <button v-if="canCreate" type="button" class="ab-btn ab-btn--primary" @click="openCreate"><AbIcon name="add" />{{ t('ledger.addItem') }}</button>
    </div>

    <div class="ab-card ab-card--clip">
      <UiProgressLinear v-if="isLoading" indeterminate color="primary" />
      <LedgerTable :data="data" @edit="openEdit" @delete="openDelete" @save-cell="saveCell" />
    </div>
    <span class="ledger-note">{{ t('ledger.pageNote') }}</span>
  </div>

  <!-- Kalem formu -->
  <ResizableDrawer
    v-model="formDialog"
    :title="editingItem ? t('ledger.editTitle') : t('ledger.createTitle')"
    :subtitle="editingItem ? t('ledger.editSubtitle') : t('ledger.createSubtitle')"
    icon="mdi-table-large"
    :default-width="520"
    :min-width="400"
  >
    <LedgerItemForm
      :item="editingItem"
      :people="people"
      :properties="properties"
      :loading="isSaving"
      @submit="submitItem"
      @cancel="formDialog = false"
    />
  </ResizableDrawer>

  <!-- Silme onayı -->
  <ConfirmDialog
    :model-value="!!rowToDelete"
    :title="t('ledger.deleteTitle')"
    :message="t('ledger.deleteConfirm', { name: rowToDelete?.name ?? '' })"
    type="error"
    :confirm-text="t('common.delete')"
    :loading="isSaving"
    @confirm="confirmDelete"
    @cancel="rowToDelete = null"
  />
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import type { LedgerItem, LedgerRow, LedgerYear, CreateLedgerItemRequest, UpdateLedgerItemRequest } from "~/types";
import LedgerTable from "~/components/Ledger/LedgerTable.vue";
import LedgerItemForm from "~/components/Ledger/LedgerItemForm.vue";
import ResizableDrawer from "~/components/UI/ResizableDrawer.vue";
import ConfirmDialog from "~/components/UI/ConfirmDialog.vue";
import { todayIso } from "~/utils/period";
import { API_ENDPOINTS } from "~/utils/apiEndpoints";
import { useToastStore } from "~/stores/toast";

//#region Page Metadata
definePageMeta({
  title: "Yıllık tablo",
  requiresAuth: true,
  middleware: ["permission"],
  permissions: ["Ledger.Read"],
  // Modül kapalıysa /dashboard'a
  module: "ledger",
});

const { t } = useI18n();

useHead({
  title: computed(() => t("ledger.title")),
});
//#endregion

//#region Composables
const { hasPermission } = useAuth();
const { getPeople } = usePeople();
const { getPropertyOptions } = useProperties();
const { getLedgerYear, getLedgerItemById, createLedgerItem, updateLedgerItem, deleteLedgerItem, setMonthlyAmount } = useLedger();
const toastStore = useToastStore();
//#endregion

const canCreate = computed(() => hasPermission("Ledger.Create"));
const { formatMoney } = useMoney();

// Excel: hane verisinin tamamı (yalnızca yönetici, Household.Update)
const canExport = computed(() => hasPermission("Household.Update"));
const { download } = useDownload();
const exporting = ref(false);
const exportExcel = async () => {
  exporting.value = true;
  try {
    await download(API_ENDPOINTS.HOUSEHOLD.EXPORT, "abacasa-hane.xlsx");
  } catch {
    toastStore.add("error", t("household.exportFailed"));
  } finally {
    exporting.value = false;
  }
};

//#region Rapor
const year = ref(Number(todayIso().slice(0, 4)));
const data = ref<LedgerYear | null>(null);
const isLoading = ref(false);

const load = async () => {
  isLoading.value = true;
  try {
    data.value = await getLedgerYear(year.value, owner.value === 'all' ? null : owner.value);
  } catch {
    data.value = null;
  } finally {
    isLoading.value = false;
  }
};

// Kişi seçimi: 'all' hanenin tamamı, 'shared' kişiye bağlı olmayanlar, sayı = kişi
const owner = ref<'all' | 'shared' | number>('all');
const ownerOptions = computed(() => [
  { value: 'all' as const, title: t('ledger.owner.all') },
  { value: 'shared' as const, title: t('ledger.owner.shared') },
  ...people.value.map((p) => ({ value: p.id, title: p.name })),
]);

watch([year, owner], load);
//#endregion

//#region Hücre
// Kayıttan sonra rapor yeniden alınır (toplamlar ve ortalamalar sunucuda hesaplanır)
const saveCell = async (row: LedgerRow, month: number, amount: number | null) => {
  if (row.id === null) return;
  try {
    await setMonthlyAmount(row.id, year.value, month, amount);
  } catch {
    // Hata mesajı useApi tarafından gösterilir
  }
  await load();
};
//#endregion

//#region Kalem formu ve silme
const people = ref<{ id: number; name: string }[]>([]);
// Formdaki mülk seçimi (izin yoksa boş)
const properties = ref<{ id: number; name: string; isActive: boolean }[]>([]);
const formDialog = ref(false);
const editingItem = ref<LedgerItem | null>(null);
const rowToDelete = ref<LedgerRow | null>(null);
const isSaving = ref(false);

const openCreate = () => {
  editingItem.value = null;
  formDialog.value = true;
};

// hasAmounts ve isActive için kalem sunucudan alınır
const openEdit = async (row: LedgerRow) => {
  if (row.id === null) return;
  try {
    editingItem.value = await getLedgerItemById(row.id);
    formDialog.value = true;
  } catch {
    // Hata mesajı useApi tarafından gösterilir
  }
};

const openDelete = (row: LedgerRow) => {
  rowToDelete.value = row;
};

const submitItem = async (payload: CreateLedgerItemRequest | UpdateLedgerItemRequest) => {
  if (isSaving.value) return;
  isSaving.value = true;
  try {
    if (editingItem.value) {
      await updateLedgerItem(editingItem.value.id, payload as UpdateLedgerItemRequest);
      toastStore.add("success", t("ledger.updated"));
    } else {
      await createLedgerItem(payload as CreateLedgerItemRequest);
      toastStore.add("success", t("ledger.created"));
    }
    formDialog.value = false;
    await load();
  } catch {
    // Hata mesajı useApi tarafından gösterilir
  } finally {
    isSaving.value = false;
  }
};

const confirmDelete = async () => {
  if (!rowToDelete.value?.id || isSaving.value) return;
  isSaving.value = true;
  try {
    await deleteLedgerItem(rowToDelete.value.id);
    toastStore.add("success", t("ledger.deleted"));
    rowToDelete.value = null;
    await load();
  } catch {
    // Hata mesajı useApi tarafından gösterilir
  } finally {
    isSaving.value = false;
  }
};
//#endregion

//#region Lifecycle
onMounted(async () => {
  const [peopleRes, propertyList] = await Promise.all([getPeople(1, 1000, ""), getPropertyOptions()]);
  people.value = peopleRes?.data?.items || [];
  properties.value = propertyList;
  await load();
});
//#endregion
</script>

<style scoped>
.ledger-head { gap: 16px; }
.ledger-year { min-width: 56px; }
.ledger-kpis { display: flex; gap: 28px; flex-wrap: wrap; font-variant-numeric: tabular-nums; }
.ledger-kpi { display: flex; flex-direction: column; }
.ledger-kpi span { font: 500 12px Inter, sans-serif; color: var(--ab-ink2); }
.ledger-kpi b { font: 700 18px Inter, sans-serif; color: var(--ab-ink); }
.ledger-kpi b.ledger-pos { color: var(--ab-okt); }
.ledger-kpi b.ledger-neg { color: var(--ab-err); }
.ledger-note { font: 400 13px Inter, sans-serif; color: var(--ab-ink2); }
</style>
