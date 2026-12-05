import type { Currency } from './debt'

export enum AssetKind {
  Cash = 'Cash',
  Gold = 'Gold',
  Silver = 'Silver',
  Jewelry = 'Jewelry',
  Other = 'Other'
}

/** Değerleme: Kur (döviz/çeyrek), Fiyat listesi (AssetPrice) ya da Elle değer */
export enum AssetValuation {
  Currency = 'Currency',
  Price = 'Price',
  Manual = 'Manual'
}

export enum AssetUnit {
  Piece = 'Piece',
  Gram = 'Gram',
  Unit = 'Unit'
}

export interface Asset {
  id: number
  name: string
  kind: AssetKind
  /** Boşsa kalem hanenin ortak varlığıdır */
  ownerPersonId?: number | null
  ownerName?: string | null
  valuation: AssetValuation
  currency?: Currency | null
  assetPriceId?: number | null
  assetPriceName?: string | null
  quantity: number
  /** Etkin birim: Price → fiyatın birimi; Manual → kendi birimi; Currency → null */
  unit?: AssetUnit | null
  manualValue?: number | null
  note?: string | null
  /** 1 birimin TL fiyatı; bilinmiyorsa null */
  unitPrice?: number | null
  /** 'YYYY-MM-DD' | null */
  unitPriceDate?: string | null
  /** Hesaplanan TL karşılığı; fiyat/kur yoksa null (toplama girmez) */
  valueInTry?: number | null
  createdDate: string
}

export interface SaveAssetRequest {
  name: string
  kind: AssetKind
  ownerPersonId?: number
  valuation: AssetValuation
  currency?: Currency
  assetPriceId?: number
  quantity: number
  unit?: AssetUnit
  manualValue?: number
  note?: string
}

export interface CreateAssetRequest extends SaveAssetRequest {}

export interface UpdateAssetRequest extends SaveAssetRequest {
  id: number
}

export interface AssetFilters {
  /** 0 → yalnızca hane ortak */
  ownerPersonId?: number
  kind?: AssetKind
}

export interface AssetSummaryPerson {
  /** null = hane ortak */
  personId: number | null
  name: string | null
  totalInTry: number
  count: number
  missingValueCount: number
}

export interface AssetSummaryKind {
  kind: AssetKind
  totalInTry: number
  count: number
  missingValueCount: number
}

export interface AssetSummary {
  totalInTry: number
  count: number
  /** valueInTry'si null olan kalem sayısı */
  missingValueCount: number
  byPerson: AssetSummaryPerson[]
  byKind: AssetSummaryKind[]
}

/** Hanenin elle girdiği fiyat listesi (ör. Cumhuriyet altını / adet) */
export interface AssetPrice {
  id: number
  name: string
  unit: AssetUnit
  /** 1 birimin TL fiyatı; null = henüz girilmedi */
  price?: number | null
  priceDate?: string | null
  /** Bu fiyatı kullanan kalem sayısı */
  assetCount: number
  /** Otomatik (piyasa) fiyatın kaynak anahtarı (ör. "gram-altin"); null = elle */
  marketSource?: string | null
  /** Otomatikte piyasa verisinin güncellenme anı (ISO) */
  updatedAt?: string | null
  createdDate: string
}

export interface SaveAssetPriceRequest {
  name: string
  unit: AssetUnit
  /** Doluysa fiyat piyasadan alınır; price/priceDate yok sayılır */
  marketSource?: string
  price?: number
  priceDate?: string
}

/** GET /api/asset-prices/sources: izinli piyasa kaynakları (alış fiyatıyla değerlenir) */
export interface MarketPriceSource {
  key: string
  /** İstek diline göre ad */
  name: string
  unit: AssetUnit
  buying: number | null
  selling: number | null
  updatedAt: string | null
}
