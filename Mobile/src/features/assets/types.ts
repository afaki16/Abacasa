// Backend: Abacasa.Application/Features/Assets ve AssetPrices DTO'ları (AssetDto, AssetSummaryDto, AssetPriceDto).
// TL değerleri saklanmaz; backend bugünün kuru / fiyat listesiyle hesaplar. Hiçbir harcama/özet toplamına girmez.

import type { AssetKind, AssetUnit, AssetValuation, Currency } from '@/lib/domain/enums';

/** GET /api/assets (liste öğesi) ve GET /api/assets/{id} aynı alanları döner. */
export interface Asset {
  id: number;
  name: string;
  kind: AssetKind;
  /** Boşsa kalem hanenin ortağıdır. */
  ownerPersonId: number | null;
  ownerName: string | null;
  valuation: AssetValuation;
  /** Yalnızca Valuation=Currency. */
  currency: Currency | null;
  /** Yalnızca Valuation=Price. */
  assetPriceId: number | null;
  assetPriceName: string | null;
  quantity: number;
  /** Etkin birim: Price → fiyatın birimi; Manual → kendi birimi; Currency → null. */
  unit: AssetUnit | null;
  manualValue: number | null;
  note: string | null;
  unitPrice: number | null;
  /** 'YYYY-MM-DD' | null */
  unitPriceDate: string | null;
  /** null: kur / fiyat / elle değer yok (toplama girmez). */
  valueInTry: number | null;
  createdDate: string;
}

export interface AssetListParams {
  searchTerm?: string;
  /** 0 → yalnızca hane ortak (sahibi boş). */
  ownerPersonId?: number;
  kind?: AssetKind;
}

/** Oluştur / güncelle gövdesi; valuation'a ait olmayan alanlar null gönderilir. */
export interface SaveAssetRequest {
  name: string;
  kind: AssetKind;
  ownerPersonId: number | null;
  valuation: AssetValuation;
  currency: Currency | null;
  assetPriceId: number | null;
  quantity: number;
  unit: AssetUnit | null;
  manualValue: number | null;
  note: string | null;
}

export interface UpdateAssetRequest extends SaveAssetRequest {
  id: number;
}

export interface AssetSummaryPerson {
  /** null = hane ortak */
  personId: number | null;
  name: string | null;
  totalInTry: number;
  count: number;
  missingValueCount: number;
}

export interface AssetSummaryKind {
  kind: AssetKind;
  totalInTry: number;
  count: number;
  missingValueCount: number;
}

/** GET /api/assets/summary (tüm kalemler, sayfasız). */
export interface AssetSummary {
  totalInTry: number;
  count: number;
  /** valueInTry'si null olan kalem sayısı (toplama girmez). */
  missingValueCount: number;
  byPerson: AssetSummaryPerson[];
  byKind: AssetSummaryKind[];
}

/** Hanenin elle girdiği fiyat listesi kalemi (ör. "Cumhuriyet altını" adet). */
export interface AssetPrice {
  id: number;
  name: string;
  unit: AssetUnit;
  /** 1 birimin TL fiyatı; null = henüz girilmedi. */
  price: number | null;
  /** 'YYYY-MM-DD' | null. Otomatikte piyasa kaydının (İstanbul) tarihi. */
  priceDate: string | null;
  /** Piyasa kaynağı anahtarı (ör. "gram-altin"); doluysa fiyat otomatik (alış fiyatı). */
  marketSource: string | null;
  /** Otomatikte piyasa kaydının güncellenme anı (ISO datetime); elle fiyatta null. */
  updatedAt: string | null;
  assetCount: number;
  createdDate: string;
}

export interface SaveAssetPriceRequest {
  name: string;
  unit: AssetUnit;
  /** Doluysa price/priceDate backend'de yok sayılır (null gönderilir). */
  marketSource: string | null;
  price: number | null;
  priceDate: string | null;
}

export interface UpdateAssetPriceRequest extends SaveAssetPriceRequest {
  id: number;
}

/** GET /api/asset-prices/sources: izinli piyasa kaynakları (sabit sırada); kayıt yoksa fiyatlar null. */
export interface MarketPriceSource {
  key: string;
  /** İstek diline göre ad. */
  name: string;
  unit: AssetUnit;
  buying: number | null;
  selling: number | null;
  /** ISO datetime | null */
  updatedAt: string | null;
}
