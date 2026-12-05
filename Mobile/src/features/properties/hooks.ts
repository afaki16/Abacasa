// Properties modülü sorguları ve mutation'ları (mülkler, işlemler, hatırlatmalar, yıl özeti).

import { type QueryClient, useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { type ApiError, getNextPage, type PagedResult } from '@/lib/api';

import { propertiesApi } from './api';
import type {
  CreatePropertyObligationVariables,
  CreatePropertyRequest,
  DeletePropertyObligationVariables,
  Property,
  PropertyListParams,
  PropertyObligation,
  PropertyReminder,
  PropertyYearSummary,
  UpdatePropertyObligationVariables,
  UpdatePropertyRequest,
} from './types';

export const propertyKeys = {
  all: ['properties'] as const,
  lists: () => [...propertyKeys.all, 'list'] as const,
  list: (params: PropertyListParams) => [...propertyKeys.lists(), params] as const,
  /** Harcama / sabit ödeme formlarındaki seçici. */
  options: () => [...propertyKeys.all, 'options'] as const,
  details: () => [...propertyKeys.all, 'detail'] as const,
  detail: (id: number) => [...propertyKeys.details(), id] as const,
  obligations: (propertyId: number) => [...propertyKeys.all, 'obligations', propertyId] as const,
  upcoming: (today: string) => [...propertyKeys.all, 'upcoming', today] as const,
  yearSummary: (propertyId: number, year: number) =>
    [...propertyKeys.all, 'summary', propertyId, year] as const,
};

/**
 * Mülk/işlem değişince mülkler (güncel kayıtlar, hatırlatmalar, seçici) ve Özet tazelenir: mülk hatırlatmaları
 * Özet'te listelenir (hiçbir toplama girmez).
 */
function invalidateProperties(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: propertyKeys.all }),
    queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
  ]);
}

/** Mülk adı harcama, sabit ödeme ve yıllık tablo kayıtlarında düz alan (propertyName) olarak döner. */
function invalidateRenamed(queryClient: QueryClient) {
  return Promise.all([
    invalidateProperties(queryClient),
    queryClient.invalidateQueries({ queryKey: ['expenses'] }),
    queryClient.invalidateQueries({ queryKey: ['recurringPayments'] }),
    queryClient.invalidateQueries({ queryKey: ['ledger'] }),
  ]);
}

/**
 * İşlemin bağlı harcaması oluştu/değişti/silindiyse harcamalar ve Yıllık tablo da tazelenir; Özet zaten
 * invalidateProperties ile tazelenir.
 */
function invalidateObligation(queryClient: QueryClient, hasExpense: boolean) {
  const tasks = [invalidateProperties(queryClient)];
  if (hasExpense) {
    tasks.push(
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['expenses'] }),
        queryClient.invalidateQueries({ queryKey: ['ledger'] }),
      ]),
    );
  }
  return Promise.all(tasks);
}

export function usePropertiesInfinite(params: PropertyListParams) {
  return useInfiniteQuery<PagedResult<Property>, ApiError>({
    queryKey: propertyKeys.list(params),
    queryFn: ({ pageParam }) => propertiesApi.list(pageParam as number, params),
    initialPageParam: 1,
    getNextPageParam: getNextPage,
  });
}

/** Harcama / sabit ödeme formlarındaki mülk seçici; enabled: Properties.Read varsa. */
export function usePropertyOptions(enabled = true) {
  return useQuery<Property[], ApiError>({
    queryKey: propertyKeys.options(),
    queryFn: propertiesApi.options,
    staleTime: 5 * 60 * 1000,
    enabled,
  });
}

export function useProperty(id: number) {
  const queryClient = useQueryClient();
  return useQuery<Property, ApiError>({
    queryKey: propertyKeys.detail(id),
    queryFn: () => propertiesApi.get(id),
    enabled: Number.isFinite(id),
    // Listeden gelindiyse kaydı hemen göster, arka planda tazele.
    placeholderData: () =>
      queryClient
        .getQueriesData<{ pages: PagedResult<Property>[] }>({ queryKey: propertyKeys.lists() })
        .flatMap(([, data]) => data?.pages.flatMap((p) => p.items) ?? [])
        .find((p) => p.id === id),
  });
}

export function usePropertyObligations(propertyId: number) {
  return useQuery<PropertyObligation[], ApiError>({
    queryKey: propertyKeys.obligations(propertyId),
    queryFn: () => propertiesApi.obligations(propertyId),
    enabled: Number.isFinite(propertyId),
  });
}

/**
 * Mülkün yıl özeti. Harcama, sabit ödeme ve yıllık tablo değişiklikleri de etkilediğinden ekran her
 * açılışta tazelenir (staleTime 0).
 */
export function usePropertyYearSummary(propertyId: number, year: number) {
  return useQuery<PropertyYearSummary, ApiError>({
    queryKey: propertyKeys.yearSummary(propertyId, year),
    queryFn: () => propertiesApi.yearSummary(propertyId, year),
    enabled: Number.isFinite(propertyId),
    staleTime: 0,
  });
}

/** today ('YYYY-MM-DD') anahtarda; gün değişince yeniden çekilir. */
export function usePropertyReminders(today: string) {
  return useQuery<PropertyReminder[], ApiError>({
    queryKey: propertyKeys.upcoming(today),
    queryFn: () => propertiesApi.upcoming(today),
  });
}

export function useCreateProperty() {
  const queryClient = useQueryClient();
  return useMutation<Property, ApiError, CreatePropertyRequest>({
    mutationFn: propertiesApi.create,
    onSuccess: () => invalidateProperties(queryClient),
  });
}

export function useUpdateProperty() {
  const queryClient = useQueryClient();
  return useMutation<Property, ApiError, UpdatePropertyRequest>({
    mutationFn: propertiesApi.update,
    onSuccess: (property) => {
      queryClient.setQueryData(propertyKeys.detail(property.id), property);
      return invalidateRenamed(queryClient);
    },
  });
}

export function useDeleteProperty() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, number>({
    mutationFn: async (id) => {
      await propertiesApi.remove(id);
    },
    onSuccess: (_, id) => {
      queryClient.removeQueries({ queryKey: propertyKeys.detail(id) });
      queryClient.removeQueries({ queryKey: propertyKeys.obligations(id) });
      return invalidateProperties(queryClient);
    },
  });
}

/** Gövde için buildPropertyObligationRequest kullanılır. */
export function useCreatePropertyObligation() {
  const queryClient = useQueryClient();
  return useMutation<PropertyObligation, ApiError, CreatePropertyObligationVariables>({
    mutationFn: ({ propertyId, ...request }) => propertiesApi.createObligation(propertyId, request),
    onSuccess: (obligation) => invalidateObligation(queryClient, obligation.hasExpense),
  });
}

export function useUpdatePropertyObligation() {
  const queryClient = useQueryClient();
  return useMutation<PropertyObligation, ApiError, UpdatePropertyObligationVariables>({
    mutationFn: ({ propertyId, obligationId, ...request }) =>
      propertiesApi.updateObligation(propertyId, obligationId, request),
    onSuccess: (obligation) => invalidateObligation(queryClient, obligation.hasExpense),
  });
}

export function useDeletePropertyObligation() {
  const queryClient = useQueryClient();
  return useMutation<void, ApiError, DeletePropertyObligationVariables>({
    mutationFn: async ({ propertyId, obligationId }) => {
      await propertiesApi.removeObligation(propertyId, obligationId);
    },
    onSuccess: (_, { hasExpense }) => invalidateObligation(queryClient, hasExpense),
  });
}
