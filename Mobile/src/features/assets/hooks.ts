// Mal varlığı sorguları ve mutation'ları (kalemler, özet, fiyat listesi). Hiçbir harcama/özet toplamına girmez.

import { type QueryClient, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { type ApiError, getNextPage, type PagedResult } from '@/lib/api';
import { currentLocale } from '@/lib/i18n';

import { assetsApi } from './api';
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

export const assetKeys = {
  all: ['assets'] as const,
  lists: () => [...assetKeys.all, 'list'] as const,
  list: (params: AssetListParams) => [...assetKeys.lists(), params] as const,
  summary: () => [...assetKeys.all, 'summary'] as const,
  details: () => [...assetKeys.all, 'detail'] as const,
  detail: (id: number) => [...assetKeys.details(), id] as const,
  prices: () => [...assetKeys.all, 'prices'] as const,
  /** Kaynak adları dile bağlı; dil anahtarda. */
  priceSources: (locale: string) => [...assetKeys.all, 'priceSources', locale] as const,
};

/** Kalem ya da fiyat değişince kalemler, özet ve fiyatlar (assetCount) birlikte tazelenir. */
function invalidateAssets(queryClient: QueryClient) {
  return queryClient.invalidateQueries({ queryKey: assetKeys.all });
}

export function useAssetsInfinite(params: AssetListParams) {
  return useInfiniteQuery<PagedResult<Asset>, ApiError>({
    queryKey: assetKeys.list(params),
    queryFn: ({ pageParam }) => assetsApi.list(pageParam as number, params),
    initialPageParam: 1,
    getNextPageParam: getNextPage,
  });
}

export function useAssetSummary() {
  return useQuery<AssetSummary, ApiError>({
    queryKey: assetKeys.summary(),
    queryFn: assetsApi.summary,
  });
}

export function useAsset(id: number) {
  const queryClient = useQueryClient();
  return useQuery<Asset, ApiError>({
    queryKey: assetKeys.detail(id),
    queryFn: () => assetsApi.get(id),
    enabled: Number.isFinite(id),
    // Listeden gelindiyse kaydı hemen göster, arka planda tazele.
    placeholderData: () =>
      queryClient
        .getQueriesData<{ pages: PagedResult<Asset>[] }>({ queryKey: assetKeys.lists() })
        .flatMap(([, data]) => data?.pages.flatMap((p) => p.items) ?? [])
        .find((a) => a.id === id),
  });
}

/** Fiyat listesi (fiyatlar ekranı ve formdaki seçici); enabled: AssetPrices.Read varsa. */
export function useAssetPrices(enabled = true) {
  return useQuery<AssetPrice[], ApiError>({
    queryKey: assetKeys.prices(),
    queryFn: assetsApi.prices,
    enabled,
  });
}

/** Otomatik fiyat kaynakları (fiyat ekle/düzenle sayfası); enabled: sayfa açıkken. */
export function useMarketPriceSources(enabled = true) {
  return useQuery<MarketPriceSource[], ApiError>({
    queryKey: assetKeys.priceSources(currentLocale()),
    queryFn: assetsApi.priceSources,
    enabled,
  });
}

export function useCreateAsset() {
  const queryClient = useQueryClient();
  return useMutation<Asset, ApiError, SaveAssetRequest>({
    mutationFn: assetsApi.create,
    onSuccess: () => invalidateAssets(queryClient),
  });
}

export function useUpdateAsset() {
  const queryClient = useQueryClient();
  return useMutation<Asset, ApiError, UpdateAssetRequest>({
    mutationFn: assetsApi.update,
    onSuccess: (asset) => {
      queryClient.setQueryData(assetKeys.detail(asset.id), asset);
      return invalidateAssets(queryClient);
    },
  });
}

export function useDeleteAsset() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, number>({
    mutationFn: async (id) => {
      await assetsApi.remove(id);
    },
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: assetKeys.detail(id) });
      return invalidateAssets(queryClient);
    },
  });
}

export function useCreateAssetPrice() {
  const queryClient = useQueryClient();
  return useMutation<AssetPrice, ApiError, SaveAssetPriceRequest>({
    mutationFn: assetsApi.createPrice,
    onSuccess: () => invalidateAssets(queryClient),
  });
}

/** Fiyat değişince ona bağlı kalemlerin TL değeri ve fiyat adı değişir. */
export function useUpdateAssetPrice() {
  const queryClient = useQueryClient();
  return useMutation<AssetPrice, ApiError, UpdateAssetPriceRequest>({
    mutationFn: assetsApi.updatePrice,
    onSuccess: () => invalidateAssets(queryClient),
  });
}

export function useDeleteAssetPrice() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, number>({
    mutationFn: async (id) => {
      await assetsApi.removePrice(id);
    },
    onSuccess: () => invalidateAssets(queryClient),
  });
}
