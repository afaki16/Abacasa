<template>
  <div class="veh">
    <!-- Araç kartları -->
    <div class="veh-list">
      <button
        v-for="v in items"
        :key="v.id"
        type="button"
        class="veh-card"
        :class="{ 'veh-card--on': v.id === selectedId, 'veh-card--off': !v.isActive }"
        @click="selectedId = v.id"
      >
        <span class="ab-tile ab-tile--lg"><AbIcon :name="vehicleIcon(v.type)" :size="24" /></span>
        <span class="veh-card__text">
          <span class="veh-card__name">{{ v.name }}</span>
          <span class="ab-card__label">{{ v.plate }} · {{ v.ownerName || t('vehicles.household') }}</span>
          <span class="ab-badge veh-card__badge" :class="cardBadge(v).cls">{{ cardBadge(v).text }}</span>
        </span>
      </button>
      <div v-if="!items.length" class="ab-card ab-empty">
        <span class="ab-empty__icon"><AbIcon name="directions_car" :size="28" /></span>
        <span class="ab-empty__title">{{ isLoading ? t('vehicles.loading') : t('vehicles.empty') }}</span>
      </div>
      <div v-if="totalPages > 1" class="veh-pager">
        <button type="button" class="ab-icon-btn" :disabled="currentPage <= 1" :aria-label="t('dataTable.previousPage')" @click="handlePageChange(currentPage - 1)"><AbIcon name="chevron_left" /></button>
        <span>{{ t('expenses.pageOf', { page: currentPage, total: totalPages }) }}</span>
        <button type="button" class="ab-icon-btn" :disabled="currentPage >= totalPages" :aria-label="t('dataTable.nextPage')" @click="handlePageChange(currentPage + 1)"><AbIcon name="chevron_right" /></button>
      </div>
      <button v-if="canCreate" type="button" class="veh-add" @click="openCreateDialog"><AbIcon name="add" />{{ t('vehicles.add') }}</button>
    </div>

    <!-- Seçili araç ve işlemleri -->
    <section v-if="selected" class="ab-card ab-card--clip veh-panel">
      <div class="veh-panel__head">
        <div class="veh-panel__titles">
          <span class="veh-panel__name">{{ selected.name }}</span>
          <span class="ab-card__label">
            {{ selected.plate }} · {{ t('vehicles.ownerLine', { name: selected.ownerName || t('vehicles.household') }) }}<template v-if="!selected.isActive"> · {{ t('common.inactive') }}</template>
          </span>
        </div>
        <div class="veh-panel__actions">
          <button v-if="canUpdate" type="button" class="ab-icon-btn ab-icon-btn--row" :title="t('common.edit')" @click="openEditDialog(selected)"><AbIcon name="edit" /></button>
          <button v-if="canDelete" type="button" class="ab-icon-btn ab-icon-btn--row ab-icon-btn--danger" :title="t('common.delete')" @click="openDeleteDialog(selected)"><AbIcon name="delete" /></button>
          <button type="button" class="ab-btn ab-btn--primary" @click="openObligations(selected)"><AbIcon name="add" />{{ t('vehicles.obligations.button') }}</button>
        </div>
      </div>
      <div class="ab-card--scroll">
        <div class="ab-table veh-table">
          <div class="ab-table__head">
            <span>{{ t('vehicles.columns.operation') }}</span>
            <span>{{ t('budget.date') }}</span>
            <span>{{ t('vehicles.upcoming.validUntil') }}</span>
            <span class="ab-r">{{ t('budget.amount') }}</span>
            <span />
          </div>
          <div v-for="o in obligationRows" :key="o.id" class="ab-table__row">
            <span class="ab-cell-icon ab-cell-strong"><AbIcon :name="obligationIcon(o.type)" color="var(--ab-pri)" />{{ o.type === VehicleObligationType.Other && o.note ? o.note : getTypeLabel(o.type) }}</span>
            <span class="ab-cell-muted ab-num">{{ formatDisplayDate(o.date) }}</span>
            <span class="ab-num">{{ o.type === VehicleObligationType.Other ? '—' : formatDisplayDate(o.validUntil) }}</span>
            <span class="ab-r ab-cell-strong ab-num">{{ o.amount == null ? '—' : formatMoney(o.amount) }}</span>
            <span class="ab-cell-actions">
              <span v-if="o.badge" class="ab-badge" :class="o.badge.cls">{{ o.badge.text }}</span>
              <button v-if="canUpdate" type="button" class="ab-icon-btn ab-icon-btn--row" :title="t('common.edit')" @click="openObligations(selected, o.id)"><AbIcon name="edit" /></button>
            </span>
          </div>
          <div v-if="!obligationRows.length" class="veh-empty">{{ obligationsLoading ? t('common.loading') : t('vehicles.noOperations') }}</div>
        </div>
      </div>
    </section>
  </div>

  <!-- Create/Edit Drawer -->
  <ResizableDrawer
    v-model="dialogs.create"
    :title="isEditMode ? t('vehicles.editTitle') : t('vehicles.createTitle')"
    :subtitle="isEditMode ? t('vehicles.editSubtitle') : t('vehicles.createSubtitle')"
    icon="mdi-car"
    :default-width="600"
    :min-width="400"
  >
    <VehicleForm
      :vehicle="selectedItem"
      :people="people"
      :loading="isLoading"
      @submit="handleSubmit"
      @cancel="closeCreateDialog"
    />
  </ResizableDrawer>

  <!-- İşlemler -->
  <VehicleObligationsDialog
    v-model="obligationsDialog"
    :vehicle="activeVehicle"
    :edit-id="editObligationId"
    :categories="categories"
    :payment-methods="paymentMethods"
    @changed="refreshAll"
  />

  <!-- Confirm Delete Dialog -->
  <ConfirmDialog
    v-model="dialogs.delete"
    :title="t('vehicles.deleteTitle')"
    :message="t('vehicles.deleteConfirm', { name: itemToDelete?.name ?? '', plate: itemToDelete?.plate ?? '' })"
    type="error"
    :confirm-text="t('common.delete')"
    :loading="isDeleting"
    @confirm="confirmDelete"
    @cancel="closeDeleteDialog"
  />
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import type { PaymentMethod, Vehicle, VehicleObligation } from "~/types";
import { VehicleObligationType, VehicleType } from "~/types";
import ResizableDrawer from "~/components/UI/ResizableDrawer.vue";
import ConfirmDialog from "~/components/UI/ConfirmDialog.vue";
import VehicleForm from "~/components/Vehicles/VehicleForm.vue";
import VehicleObligationsDialog from "~/components/Vehicles/VehicleObligationsDialog.vue";
import { formatDisplayDate, todayIso } from "~/utils/period";

//#region Page Metadata
definePageMeta({
  title: "Araçlar",
  requiresAuth: true,
  middleware: ["permission"],
  permissions: ["Vehicles.Read"],
  // Modül kapalıysa /dashboard'a
  module: "vehicles",
});

const { t } = useI18n();

useHead({
  title: computed(() => t("vehicles.title")),
});
//#endregion

// Tasarımdaki ikonlar (Material Symbols)
const VEHICLE_ICONS: Record<VehicleType, string> = {
  [VehicleType.Car]: "directions_car",
  [VehicleType.Motorcycle]: "two_wheeler",
  [VehicleType.LightCommercial]: "airport_shuttle",
  [VehicleType.Truck]: "local_shipping",
  [VehicleType.Other]: "commute",
};
const OBLIGATION_ICONS: Record<VehicleObligationType, string> = {
  [VehicleObligationType.TrafficInsurance]: "shield",
  [VehicleObligationType.Kasko]: "verified_user",
  [VehicleObligationType.Inspection]: "fact_check",
  [VehicleObligationType.Mtv]: "receipt",
  [VehicleObligationType.Maintenance]: "build",
  [VehicleObligationType.Other]: "receipt_long",
};
const vehicleIcon = (type: VehicleType) => VEHICLE_ICONS[type] ?? "directions_car";
const obligationIcon = (type: VehicleObligationType) => OBLIGATION_ICONS[type] ?? "build";

//#region Composables
const { formatMoney } = useMoney();
const { hasPermission } = useAuth();
const { getPeople } = usePeople();
const { getCategories } = useCategories();
const { getPaymentMethods } = usePaymentMethods();
const { getTypeLabel, getVehicles, getObligations, createVehicle, updateVehicle, deleteVehicle } = useVehicles();
//#endregion

const canCreate = computed(() => hasPermission("Vehicles.Create"));
const canUpdate = computed(() => hasPermission("Vehicles.Update"));
const canDelete = computed(() => hasPermission("Vehicles.Delete"));

//#region Rozetler (bugüne göre frontend'de)
const today = todayIso();
const in30Days = (() => {
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 30);
  return d.toISOString().slice(0, 10);
})();

const daysUntil = (iso: string) => Math.round((Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000);

// Geçerlilik sonuna göre rozet: geçmiş → gecikti, 30 gün içinde → kalan gün, sonrası → geçerli
const validityBadge = (validUntil: string) => {
  const days = daysUntil(validUntil);
  if (days < 0) return { cls: "ab-badge--err", text: t("vehicles.badge.late", { days: -days }, -days) };
  if (validUntil <= in30Days) return { cls: "ab-badge--warn", text: days === 0 ? t("vehicles.upcoming.today") : t("vehicles.upcoming.daysLeft", { days }, days) };
  return { cls: "ab-badge--ok", text: t("vehicles.badge.valid") };
};

// Kartta en acil hatırlatma (bakım hariç; hiçbir toplama girmez)
const cardBadge = (vehicle: Vehicle) => {
  if (!vehicle.isActive) return { cls: "", text: t("vehicles.badge.inactive") };
  const urgent = (vehicle.current ?? [])
    .filter((c) => c.type !== VehicleObligationType.Maintenance && c.validUntil <= in30Days)
    .sort((a, b) => a.validUntil.localeCompare(b.validUntil))[0];
  if (!urgent) return { cls: "ab-badge--ok", text: t("vehicles.badge.allValid") };
  const b = validityBadge(urgent.validUntil);
  return { cls: b.cls, text: `${getTypeLabel(urgent.type)} · ${b.text}` };
};
//#endregion

//#region Tanımlar ve hatırlatmalar
const people = ref<{ id: number; name: string }[]>([]);
const categories = ref<{ id: number; name: string }[]>([]);
const paymentMethods = ref<PaymentMethod[]>([]);
// Liste her yüklendiğinde (ekle/düzenle/sil/sayfa/arama) yaklaşan listesi de yenilenir
const loadVehicles = async (page = 1, pageSize = 10, searchTerm = "") => {
  return getVehicles(page, pageSize, searchTerm);
};
//#endregion

const {
  items,
  isLoading,
  isDeleting,
  dialogs,
  selectedItem,
  itemToDelete,
  isEditMode,
  currentPage,
  pageSize,
  totalCount,
  searchTerm,
  openCreateDialog,
  openEditDialog,
  openDeleteDialog,
  closeCreateDialog,
  closeDeleteDialog,
  handleSubmit,
  confirmDelete,
  handleSearch,
  handlePageChange,
  handlePageSizeChange,
  refreshData,
  loadItemsData,
} = useCrudOperations({
  loadItems: loadVehicles,
  createItem: createVehicle,
  updateItem: updateVehicle,
  deleteItem: deleteVehicle,
  itemName: () => t("vehicles.itemName"),
  serverSidePagination: true,
  initialPageSize: 10,
});

const refreshAll = async () => {
  await loadItemsData(currentPage.value, pageSize.value, searchTerm.value);
  await loadObligations();
};

const totalPages = computed(() => Math.max(1, Math.ceil(totalCount.value / pageSize.value)));

//#region Seçili araç ve işlemleri
const selectedId = ref<number | null>(null);
const selected = computed<Vehicle | null>(() => (items.value as Vehicle[]).find((v) => v.id === selectedId.value) ?? null);
watch(items, (list) => {
  const vehicles = list as Vehicle[];
  if (!vehicles.some((v) => v.id === selectedId.value)) selectedId.value = vehicles[0]?.id ?? null;
});

const obligations = ref<VehicleObligation[]>([]);
const obligationsLoading = ref(false);
let obligationsRequest = 0;
const loadObligations = async () => {
  const id = selectedId.value;
  const request = ++obligationsRequest;
  if (!id) {
    obligations.value = [];
    return;
  }
  obligationsLoading.value = true;
  try {
    const result = await getObligations(id);
    if (request === obligationsRequest) obligations.value = result ?? [];
  } catch {
    if (request === obligationsRequest) obligations.value = [];
  } finally {
    if (request === obligationsRequest) obligationsLoading.value = false;
  }
};
watch(selectedId, loadObligations);

// Rozet yalnızca türün güncel kaydında (eski kayıtlar geçmiştir); bakımda yok
const obligationRows = computed(() => {
  const current = selected.value?.current ?? [];
  return [...obligations.value]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((o) => {
      const isCurrent = current.some((c) => c.type === o.type && c.validUntil === o.validUntil);
      return {
        ...o,
        badge: isCurrent && o.type !== VehicleObligationType.Maintenance && selected.value?.isActive ? validityBadge(o.validUntil) : null,
      };
    });
});
//#endregion

//#region İşlemler penceresi
const obligationsDialog = ref(false);
const activeVehicle = ref<Vehicle | null>(null);

// editId verilirse pencere o işlem düzenlenir halde açılır
const editObligationId = ref<number | null>(null);
const openObligations = (vehicle: Vehicle, editId: number | null = null) => {
  activeVehicle.value = vehicle;
  editObligationId.value = editId;
  obligationsDialog.value = true;
};
//#endregion

//#region Lifecycle
onMounted(async () => {
  const [peopleRes, categoryRes, paymentMethodRes] = await Promise.all([
    getPeople(1, 1000, ""),
    getCategories(1, 1000, ""),
    getPaymentMethods(1, 1000, ""),
  ]);
  people.value = peopleRes?.data?.items || [];
  categories.value = categoryRes?.data?.items || [];
  paymentMethods.value = paymentMethodRes?.data?.items || [];
  await loadItemsData(1, pageSize.value, "");
});
//#endregion
</script>

<style scoped>
.veh { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; }
.veh-list { flex: 1 1 280px; max-width: 380px; min-width: 0; display: flex; flex-direction: column; gap: 10px; }
.veh-card {
  background: var(--ab-card);
  border: 1px solid var(--ab-bd);
  border-radius: 16px;
  padding: 14px;
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
  text-align: left;
  color: var(--ab-ink);
}
.veh-card--on { border: 2px solid var(--ab-pri); padding: 13px; }
.veh-card--off { opacity: 0.7; }
.veh-card__text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.veh-card__name { font: 600 15px Inter, sans-serif; }
.veh-card__badge { align-self: flex-start; margin-top: 4px; }
.veh-add {
  height: 44px;
  border-radius: 12px;
  border: 1px dashed var(--ab-fbd);
  background: transparent;
  color: var(--ab-pri);
  font: 600 14px Inter, sans-serif;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.veh-pager { display: flex; align-items: center; justify-content: center; gap: 8px; font: 500 13px Inter, sans-serif; color: var(--ab-ink2); }
.veh-pager .ab-icon-btn { width: 34px; height: 34px; }
.veh-pager .ab-icon-btn:disabled { opacity: 0.4; cursor: default; }
.veh-panel { flex: 999 1 520px; min-width: 0; }
.veh-panel__head { padding: 18px 20px; display: flex; gap: 16px; align-items: flex-start; flex-wrap: wrap; border-bottom: 1px solid var(--ab-bd); }
.veh-panel__titles { flex: 1; min-width: 180px; display: flex; flex-direction: column; gap: 4px; }
.veh-panel__name { font: 700 19px Inter, sans-serif; }
.veh-panel__actions { display: flex; align-items: center; gap: 4px; }
.veh-table {
  --ab-cols: minmax(130px, 1.4fr) 96px 112px 104px 136px;
  --ab-table-min: 600px;
}
.veh-table .ab-table__head, .veh-table .ab-table__row { padding: 0 20px; }
.veh-empty { padding: 32px 20px; text-align: center; font: 500 14px Inter, sans-serif; color: var(--ab-ink2); border-top: 1px solid var(--ab-bd); }
@media (max-width: 700px) {
  .veh-list { max-width: none; }
}
</style>
