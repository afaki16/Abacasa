// Properties uçları (PropertiesController). Yetkiler: Properties.Read / Create / Update / Delete;
// işlemler (obligations) Properties.Update.

import { apiGet, apiPost, apiPut, apiSend, DEFAULT_PAGE_SIZE, type PagedResult } from '@/lib/api';
import { todayIso } from '@/lib/format/period';

import type {
  CreatePropertyRequest,
  PropertiesYearSummary,
  Property,
  PropertyListParams,
  PropertyObligation,
  PropertyReminder,
  PropertyYearSummary,
  SavePropertyObligationRequest,
  UpdatePropertyRequest,
} from './types';

/** Seçiciler için tek sayfada çekilen en fazla mülk (backend sınırı). */
export const PROPERTY_OPTIONS_PAGE_SIZE = 1000;

export const PROPERTIES_ENDPOINTS = {
  LIST: '/api/Properties',
  UPCOMING: '/api/Properties/upcoming',
  SUMMARY: '/api/Properties/summary',
  DETAIL: (id: number) => `/api/Properties/${id}`,
  DETAIL_SUMMARY: (id: number) => `/api/Properties/${id}/summary`,
  OBLIGATIONS: (propertyId: number) => `/api/Properties/${propertyId}/obligations`,
  OBLIGATION: (propertyId: number, obligationId: number) =>
    `/api/Properties/${propertyId}/obligations/${obligationId}`,
} as const;

export const propertiesApi = {
  list(page: number, { searchTerm, isActive }: PropertyListParams = {}): Promise<PagedResult<Property>> {
    return apiGet<PagedResult<Property>>(PROPERTIES_ENDPOINTS.LIST, {
      page,
      pageSize: DEFAULT_PAGE_SIZE,
      searchTerm: searchTerm?.trim() || undefined,
      isActive,
    });
  },

  /** Harcama ve sabit ödeme formlarındaki seçici: tüm mülkler (pasifler dahil; düzenlenen kaydınki görünsün). */
  async options(): Promise<Property[]> {
    const result = await apiGet<PagedResult<Property>>(PROPERTIES_ENDPOINTS.LIST, {
      page: 1,
      pageSize: PROPERTY_OPTIONS_PAGE_SIZE,
    });
    return result.items;
  },

  /** Hatırlatmalar (sayfasız dizi); today cihazın bugünü. */
  upcoming(today: string = todayIso()): Promise<PropertyReminder[]> {
    return apiGet<PropertyReminder[]>(PROPERTIES_ENDPOINTS.UPCOMING, { today });
  },

  /** Tüm mülklerin yıl özeti. */
  summary(year: number): Promise<PropertiesYearSummary> {
    return apiGet<PropertiesYearSummary>(PROPERTIES_ENDPOINTS.SUMMARY, { year });
  },

  get(id: number): Promise<Property> {
    return apiGet<Property>(PROPERTIES_ENDPOINTS.DETAIL(id));
  },

  /** Mülkün yıl özeti (gelir / gider / net, kalemler). */
  yearSummary(id: number, year: number): Promise<PropertyYearSummary> {
    return apiGet<PropertyYearSummary>(PROPERTIES_ENDPOINTS.DETAIL_SUMMARY(id), { year });
  },

  create(request: CreatePropertyRequest): Promise<Property> {
    return apiPost<Property>(PROPERTIES_ENDPOINTS.LIST, request);
  },

  update(request: UpdatePropertyRequest): Promise<Property> {
    return apiPut<Property>(PROPERTIES_ENDPOINTS.DETAIL(request.id), request);
  },

  /** İşlemi olan ya da başka kayıtların bağlı olduğu mülk silinemez (409); pasif yapılır. */
  remove(id: number): Promise<string | undefined> {
    return apiSend('delete', PROPERTIES_ENDPOINTS.DETAIL(id));
  },

  /** Mülkün işlemleri (sayfasız dizi). */
  obligations(propertyId: number): Promise<PropertyObligation[]> {
    return apiGet<PropertyObligation[]>(PROPERTIES_ENDPOINTS.OBLIGATIONS(propertyId));
  },

  /** createExpense ile aynı kayıtta bağlı harcama da oluşturulur. */
  createObligation(propertyId: number, request: SavePropertyObligationRequest): Promise<PropertyObligation> {
    return apiPost<PropertyObligation>(PROPERTIES_ENDPOINTS.OBLIGATIONS(propertyId), request);
  },

  /** Bağlı canlı harcama tarih ve tutarı izler. */
  updateObligation(
    propertyId: number,
    obligationId: number,
    request: SavePropertyObligationRequest,
  ): Promise<PropertyObligation> {
    return apiPut<PropertyObligation>(PROPERTIES_ENDPOINTS.OBLIGATION(propertyId, obligationId), request);
  },

  /** Bağlı canlı harcama da silinir. */
  removeObligation(propertyId: number, obligationId: number): Promise<string | undefined> {
    return apiSend('delete', PROPERTIES_ENDPOINTS.OBLIGATION(propertyId, obligationId));
  },
};
