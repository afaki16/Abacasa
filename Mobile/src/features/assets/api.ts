// Mal varlığı uçları (/api/assets, /api/asset-prices). Yetkiler: Assets.* ve AssetPrices.*.

import { apiGet, apiPost, apiPut, apiSend, DEFAULT_PAGE_SIZE, type PagedResult } from '@/lib/api';

import type {
  Asset,
  AssetListParams,
  AssetPrice,
  AssetSummary,
  MarketPriceSource,
  SaveAssetPriceRequest,
  SaveAssetRequest,
  UpdateAssetPriceRequest,
  UpdateAssetRequest,
} from './types';

/** Seçici için tek sayfada çekilen en fazla fiyat (backend sınırı 500). */
export const ASSET_PRICE_OPTIONS_PAGE_SIZE = 500;

export const ASSETS_ENDPOINTS = {
  LIST: '/api/assets',
  SUMMARY: '/api/assets/summary',
  DETAIL: (id: number) => `/api/assets/${id}`,
  PRICES: '/api/asset-prices',
  PRICE: (id: number) => `/api/asset-prices/${id}`,
  PRICE_SOURCES: '/api/asset-prices/sources',
} as const;

/** Sayfa parametresi: sözleşmede pageNumber, mevcut uçlarda page; ikisi de gönderilir (fazlası yok sayılır). */
const paging = (page: number, pageSize: number) => ({ page, pageNumber: page, pageSize });

export const assetsApi = {
  list(page: number, { searchTerm, ownerPersonId, kind }: AssetListParams = {}): Promise<PagedResult<Asset>> {
    return apiGet<PagedResult<Asset>>(ASSETS_ENDPOINTS.LIST, {
      ...paging(page, DEFAULT_PAGE_SIZE),
      searchTerm: searchTerm?.trim() || undefined,
      ownerPersonId,
      kind,
    });
  },

  summary(): Promise<AssetSummary> {
    return apiGet<AssetSummary>(ASSETS_ENDPOINTS.SUMMARY);
  },

  get(id: number): Promise<Asset> {
    return apiGet<Asset>(ASSETS_ENDPOINTS.DETAIL(id));
  },

  create(request: SaveAssetRequest): Promise<Asset> {
    return apiPost<Asset>(ASSETS_ENDPOINTS.LIST, request);
  },

  update({ id, ...request }: UpdateAssetRequest): Promise<Asset> {
    return apiPut<Asset>(ASSETS_ENDPOINTS.DETAIL(id), request);
  },

  remove(id: number): Promise<string | undefined> {
    return apiSend('delete', ASSETS_ENDPOINTS.DETAIL(id));
  },

  /** Fiyat listesi (fiyatlar ekranı ve formdaki seçici): tek sayfada tümü. */
  async prices(): Promise<AssetPrice[]> {
    const result = await apiGet<PagedResult<AssetPrice>>(
      ASSETS_ENDPOINTS.PRICES,
      paging(1, ASSET_PRICE_OPTIONS_PAGE_SIZE),
    );
    return result.items;
  },

  /** Otomatik fiyat kaynakları (ad istek dilinde, güncel alış/satış). */
  priceSources(): Promise<MarketPriceSource[]> {
    return apiGet<MarketPriceSource[]>(ASSETS_ENDPOINTS.PRICE_SOURCES);
  },

  createPrice(request: SaveAssetPriceRequest): Promise<AssetPrice> {
    return apiPost<AssetPrice>(ASSETS_ENDPOINTS.PRICES, request);
  },

  updatePrice({ id, ...request }: UpdateAssetPriceRequest): Promise<AssetPrice> {
    return apiPut<AssetPrice>(ASSETS_ENDPOINTS.PRICE(id), request);
  },

  /** Bağlı canlı kalem varsa 409 "kullanımda". */
  removePrice(id: number): Promise<string | undefined> {
    return apiSend('delete', ASSETS_ENDPOINTS.PRICE(id));
  },
};
