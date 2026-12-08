<template>
  <div class="ab-stack">
    <!-- Toplam servet (TL); fiyatı/kuru olmayan kalemler toplama girmez -->
    <section class="ab-hero">
      <span class="ab-hero__label">{{ t('assets.totalWealth') }}</span>
      <span class="ab-hero__value">{{ formatMoney(summary?.totalInTry ?? 0) }}</span>
      <span class="ab-hero__sub">{{ t('assets.itemCount', { count: summary?.count ?? 0 }, summary?.count ?? 0) }}</span>
      <span v-if="(summary?.missingValueCount ?? 0) > 0" class="ab-hero__sub">
        {{ t('assets.missingValueNote', { count: summary?.missingValueCount ?? 0 }, summary?.missingValueCount ?? 0) }}
      </span>
    </section>

    <!-- Kişi bazında: tıklanınca liste o kişiye (ya da hane ortak) süzülür -->
    <div class="asset-people">
      <button
        v-for="p in personCards"
        :key="p.key"
        type="button"
        class="asset-person"
        :class="{ 'asset-person--on': filterOwner === p.value }"
        :aria-pressed="filterOwner === p.value"
        @click="filterOwner = p.value"
      >
        <span class="asset-person__name">{{ p.name }}</span>
        <span class="asset-person__total ab-num">{{ formatMoney(p.total) }}</span>
        <span class="ab-card__label">
          {{ t('assets.itemCount', { count: p.count }, p.count) }}<template v-if="p.missing > 0"> · {{ t('assets.missingShort', { count: p.missing }) }}</template>
        </span>
      </button>
    </div>

    <!-- Kalemler: sahibe göre gruplu -->
    <section class="ab-card ab-card--scroll">
      <div class="asset-records-head">
        <h2 class="ab-card__title">{{ t('assets.records') }}</h2>
        <span class="ab-spacer" />
        <AbFilterSelect v-model="filterKind" :label="t('assets.columns.kind')" :all-label="t('common.all')" :options="kindOptions" />
        <button v-if="canReadPrices" type="button" class="ab-btn ab-btn--ghost ab-btn--md" @click="pricesDialog = true"><AbIcon name="sell" />{{ t('assets.prices.button') }}</button>
        <button v-if="canCreate" type="button" class="ab-btn ab-btn--primary ab-btn--md" @click="openCreateDialog"><AbIcon name="add" />{{ t('assets.add') }}</button>
      </div>
      <UiProgressLinear v-if="isLoading" indeterminate color="primary" />
      <div class="ab-table asset-table">
        <div class="ab-table__head">
          <span>{{ t('assets.columns.item') }}</span>
          <span>{{ t('assets.columns.kind') }}</span>
          <span class="ab-r">{{ t('assets.columns.quantity') }}</span>
          <span class="ab-r">{{ t('assets.columns.unitPrice') }}</span>
          <span class="ab-r">{{ t('assets.columns.valueInTry') }}</span>
          <span />
        </div>
        <template v-for="g in groups" :key="g.key">
          <div class="ab-table__row asset-group">
            <span class="asset-group__name">
              <AbIcon :name="g.isHousehold ? 'home' : 'person'" :size="18" />{{ g.name }}
              <span class="ab-cell-muted asset-group__count">· {{ t('assets.itemCount', { count: g.items.length }, g.items.length) }}</span>
            </span>
            <span class="ab-r ab-num">{{ formatMoney(g.total) }}</span>
            <span />
          </div>
          <div v-for="a in g.items" :key="a.id" class="ab-table__row">
            <span class="ab-cell-icon">
              <AbIcon :name="getKindIcon(a.kind)" color="var(--ab-pri)" />
              <span class="asset-name">
                <span class="ab-cell-strong ab-cell-trunc">{{ a.name }}</span>
                <span v-if="a.note" class="ab-cell-muted ab-cell-trunc asset-sub" :title="a.note">{{ a.note }}</span>
              </span>
            </span>
            <span class="ab-cell-trunc">{{ getKindLabel(a.kind) }}</span>
            <span class="ab-r ab-num">{{ quantityText(a) }}</span>
            <span class="ab-r asset-price">
              <span class="ab-num">{{ a.unitPrice == null ? '—' : formatMoney(a.unitPrice) }}</span>
              <span v-if="a.unitPrice != null && a.unitPriceDate" class="ab-cell-muted ab-num asset-sub">{{ formatDisplayDate(a.unitPriceDate) }}</span>
            </span>
            <span class="ab-r">
              <span v-if="a.valueInTry != null" class="ab-cell-strong ab-num">{{ formatMoney(a.valueInTry) }}</span>
              <span v-else class="ab-badge ab-badge--sm">{{ t('assets.noPrice') }}</span>
            </span>
            <span class="ab-cell-actions">
              <button v-if="canUpdate" type="button" class="ab-icon-btn ab-icon-btn--row" :title="t('common.edit')" @click="openEditDialog(a)"><AbIcon name="edit" /></button>
              <button v-if="canDelete" type="button" class="ab-icon-btn ab-icon-btn--row ab-icon-btn--danger" :title="t('common.delete')" @click="openDeleteDialog(a)"><AbIcon name="delete" /></button>
            </span>
          </div>
        </template>
        <div v-if="!items.length" class="ab-empty">
          <span class="ab-empty__icon"><AbIcon name="monetization_on" :size="28" /></span>
          <span class="ab-empty__title">{{ isLoading ? t('assets.loading') : t('assets.empty') }}</span>
        </div>
      </div>
      <AbPager :page="currentPage" :page-size="pageSize" :total="totalCount" @page-change="handlePageChange" @page-size-change="handlePageSizeChange" />
    </section>
    <span class="asset-note">{{ t('assets.summaryNote') }}</span>
  </div>

  <!-- Create/Edit Drawer -->
  <ResizableDrawer
    v-model="dialogs.create"
    :title="isEditMode ? t('assets.editTitle') : t('assets.createTitle')"
    :subtitle="isEditMode ? t('assets.editSubtitle') : t('assets.createSubtitle')"
    icon="mdi-diamond-stone"
    :default-width="600"
    :min-width="400"
  >
    <AssetForm
      :asset="selectedItem"
      :people="people"
      :prices="prices"
      :loading="isLoading"
      @submit="handleSubmit"
      @cancel="closeCreateDialog"
    />
  </ResizableDrawer>

  <!-- Fiyat listesi -->
  <AssetPricesDialog v-model="pricesDialog" :prices="prices" :loading="pricesLoading" @changed="onPricesChanged" />

  <!-- Confirm Delete Dialog -->
  <ConfirmDialog
    v-model="dialogs.delete"
    :title="t('assets.deleteTitle')"
    :message="t('assets.deleteConfirm', { name: itemToDelete?.name ?? '' })"
    type="error"
    :confirm-text="t('common.delete')"
    :loading="isDeleting"
    @confirm="confirmDelete"
    @cancel="closeDeleteDialog"
  />
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import type { Asset, AssetKind, AssetPrice, AssetSummary } from "~/types";
import { AssetValuation, Currency } from "~/types";
import ResizableDrawer from "~/components/UI/ResizableDrawer.vue";
import ConfirmDialog from "~/components/UI/ConfirmDialog.vue";
import AssetForm from "~/components/Assets/AssetForm.vue";
import AssetPricesDialog from "~/components/Assets/AssetPricesDialog.vue";
import { formatDisplayDate } from "~/utils/period";

//#region Page Metadata
definePageMeta({
  title: "Mal varlığı",
  requiresAuth: true,
  middleware: ["permission"],
  permissions: ["Assets.Read"],
  // Modül kapalıysa /dashboard'a
  module: "assets",
});

const { t } = useI18n();

useHead({
  title: computed(() => t("assets.title")),
});
//#endregion

//#region Composables
const { formatMoney } = useMoney();
const { hasPermission } = useAuth();
const { getPeople } = usePeople();
const { getKindLabel, getKindIcon, kindOptions, getUnitLabel, getAssets, getAssetSummary, createAsset, updateAsset, deleteAsset } = useAssets();
const { getAssetPrices } = useAssetPrices();
//#endregion

// Sayfa izinleri (route: /assets → Assets.*); fiyat listesi AssetPrices.*
const canCreate = computed(() => hasPermission("Assets.Create"));
const canUpdate = computed(() => hasPermission("Assets.Update"));
const canDelete = computed(() => hasPermission("Assets.Delete"));
const canReadPrices = computed(() => hasPermission("AssetPrices.Read"));

//#region Tanımlar
const people = ref<{ id: number; name: string }[]>([]);
const prices = ref<AssetPrice[]>([]);
const pricesLoading = ref(false);
const pricesDialog = ref(false);

const loadPrices = async () => {
  if (!canReadPrices.value) return;
  pricesLoading.value = true;
  try {
    prices.value = (await getAssetPrices(1, 500, ""))?.data?.items || [];
  } catch {
    prices.value = [];
  } finally {
    pricesLoading.value = false;
  }
};
//#endregion

//#region Filtreler, liste ve özet
/** null = tümü, 0 = hane ortak, diğerleri kişi id */
const filterOwner = ref<number | null>(null);
const filterKind = ref<AssetKind | null>(null);
const summary = ref<AssetSummary | null>(null);

const loadSummary = async () => {
  try {
    summary.value = (await getAssetSummary()) ?? null;
  } catch {
    summary.value = null;
  }
};

// Liste her yüklendiğinde (ekle/düzenle/sil/sayfa) özet de yenilenir
const loadAssets = async (page = 1, size = 500, searchTerm = "") => {
  const [response] = await Promise.all([
    getAssets(page, size, searchTerm, {
      ownerPersonId: filterOwner.value ?? undefined,
      kind: filterKind.value ?? undefined,
    }),
    loadSummary(),
  ]);
  return response;
};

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
  openCreateDialog,
  openEditDialog,
  openDeleteDialog,
  closeCreateDialog,
  closeDeleteDialog,
  handleSubmit,
  confirmDelete,
  handlePageChange,
  handlePageSizeChange,
  loadItemsData,
} = useCrudOperations({
  loadItems: loadAssets,
  createItem: createAsset,
  updateItem: updateAsset,
  deleteItem: deleteAsset,
  itemName: () => t("assets.itemName"),
  serverSidePagination: true,
  // Gruplar sayfalara bölünmesin
  initialPageSize: 500,
});

// Kişi kartları: Tümü + özetteki kişiler (hane ortak en sonda, API sırası)
const personCards = computed(() => [
  {
    key: "all",
    value: null as number | null,
    name: t("common.all"),
    total: summary.value?.totalInTry ?? 0,
    count: summary.value?.count ?? 0,
    missing: summary.value?.missingValueCount ?? 0,
  },
  ...(summary.value?.byPerson ?? []).map((p) => ({
    key: String(p.personId ?? "h"),
    value: (p.personId ?? 0) as number | null,
    name: p.name ?? t("assets.household"),
    total: p.totalInTry,
    count: p.count,
    missing: p.missingValueCount,
  })),
]);

// Sahibe göre gruplar (API sahip adına göre sıralı, hane en sonda); grup toplamı fiyatı olan kalemlerden
const groups = computed(() => {
  const map = new Map<string, { key: string; name: string; isHousehold: boolean; total: number; items: Asset[] }>();
  for (const a of items.value as Asset[]) {
    const isHousehold = a.ownerPersonId == null;
    const key = isHousehold ? "h" : String(a.ownerPersonId);
    let group = map.get(key);
    if (!group) {
      group = { key, name: isHousehold ? t("assets.household") : a.ownerName || "—", isHousehold, total: 0, items: [] };
      map.set(key, group);
    }
    group.items.push(a);
    if (a.valueInTry != null) group.total = Math.round((group.total + a.valueInTry) * 100) / 100;
  }
  return [...map.values()];
});

// Miktar: Türkçe sayı (en çok 4 ondalık, sondaki sıfırlar atılır) + birim / para birimi
const quantityFormatter = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 4 });
const quantityText = (a: Asset) => {
  const n = quantityFormatter.format(a.quantity);
  if (a.valuation === AssetValuation.Currency) {
    if (a.currency === Currency.QuarterGold) return `${n} ${t("assets.quarterShort")}`;
    if (a.currency === Currency.TRY) return `${n} ${t("currencies.try")}`;
    return a.currency ? `${n} ${a.currency}` : n;
  }
  return a.unit ? `${n} ${getUnitLabel(a.unit)}` : n;
};

let ready = false;
watch([filterOwner, filterKind], () => {
  if (ready) loadItemsData(1, pageSize.value, "");
});

// Fiyat değişince kalem değerleri ve özet de değişir
const onPricesChanged = async () => {
  await Promise.all([loadPrices(), loadItemsData(currentPage.value, pageSize.value, "")]);
};
//#endregion

//#region Lifecycle
onMounted(async () => {
  const [peopleRes] = await Promise.all([getPeople(1, 1000, ""), loadPrices()]);
  people.value = peopleRes?.data?.items || [];
  await loadItemsData(1, pageSize.value, "");
  ready = true;
});
//#endregion
</script>

<style scoped>
/* Kişi kartları: dar ekranda alt alta */
.asset-people { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(180px, 100%), 1fr)); gap: 10px; }
.asset-person {
  background: var(--ab-card);
  border: 1px solid var(--ab-bd);
  border-radius: 14px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  cursor: pointer;
  text-align: left;
  color: var(--ab-ink);
}
.asset-person:hover { border-color: var(--ab-sbd); }
.asset-person--on { border: 2px solid var(--ab-pri); padding: 11px 13px; }
.asset-person__name { font: 600 14px Inter, sans-serif; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.asset-person__total { font: 700 18px Inter, sans-serif; }

.asset-records-head { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 16px 18px 10px; position: sticky; left: 0; }
.asset-table {
  --ab-cols: minmax(200px, 1.6fr) 110px minmax(110px, 0.8fr) minmax(130px, 0.9fr) minmax(130px, 0.9fr) 76px;
  --ab-table-min: 860px;
  border-top: 1px solid var(--ab-bd);
}
.asset-group { background: var(--ab-hov); font-weight: 700; min-height: 42px; }
.asset-group__name { grid-column: 1 / 5; display: flex; align-items: center; gap: 6px; min-width: 0; }
.asset-group__count { font-weight: 500; font-size: 13px; }
.asset-name { display: flex; flex-direction: column; min-width: 0; padding: 6px 0; }
.asset-price { display: flex; flex-direction: column; align-items: flex-end; padding: 6px 0; }
.asset-sub { font-size: 12px; }
.asset-note { font: 400 13px Inter, sans-serif; color: var(--ab-ink2); }
</style>
