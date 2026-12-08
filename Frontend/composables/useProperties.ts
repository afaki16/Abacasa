import type {
  Property,
  CreatePropertyRequest,
  UpdatePropertyRequest,
  PropertyObligation,
  SavePropertyObligationRequest,
  PropertyReminder,
  PropertyYearSummary,
  PropertiesYearSummary
} from '~/types'
import { PropertyObligationType, PropertyType } from '~/types'
import { API_ENDPOINTS, getPaginatedEndpoint } from '~/utils/apiEndpoints'
import { daysInMonth } from '~/utils/period'
import { useApi } from './useApi'
import { useAuthStore } from '~/stores/auth'

export const useProperties = () => {
  const api = useApi()
  const { t } = useI18n()
  const { hasPermission } = useAuth()
  const authStore = useAuthStore()

  // İşlem türü etiketleri (i18n)
  const typeLabelKeys: Record<PropertyObligationType, string> = {
    [PropertyObligationType.Dask]: 'propertyObligationTypes.dask',
    [PropertyObligationType.HomeInsurance]: 'propertyObligationTypes.homeInsurance',
    [PropertyObligationType.LeaseContract]: 'propertyObligationTypes.leaseContract',
    [PropertyObligationType.Other]: 'propertyObligationTypes.other',
  }

  const getTypeLabel = (type: PropertyObligationType) => (typeLabelKeys[type] ? t(typeLabelKeys[type]) : String(type))

  const typeOptions = computed(() =>
    (Object.keys(typeLabelKeys) as PropertyObligationType[]).map((key) => ({
      value: key,
      title: getTypeLabel(key),
    }))
  )

  // Mülk türü etiketleri
  const getPropertyTypeLabel = (type: PropertyType) => t(`properties.types.${type}`)

  const propertyTypeOptions = computed(() =>
    Object.values(PropertyType).map((type) => ({ id: type, name: getPropertyTypeLabel(type) }))
  )

  // Ay sonunu aşan gün (ör. 29 Şubat) ayın son gününe çekilir
  const addYears = (iso: string, years: number) => {
    const [y, m, d] = iso.split('-').map(Number)
    const year = y + years
    const day = Math.min(d, daysInMonth(year, m))
    return `${year}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  }

  /** Geçerlilik sonu önerisi: DASK, konut sigortası ve kira sözleşmesi +1 yıl; diğer giderde işlem tarihi */
  const suggestValidUntil = (type: PropertyObligationType, date: string) => {
    if (!date) return ''
    return type === PropertyObligationType.Other ? date : addYears(date, 1)
  }

  const getProperties = async (page = 1, pageSize = 10, searchTerm = '', isActive?: boolean) => {
    try {
      const response = await api.get<{
        items: Property[]
        totalCount: number
        totalPages: number
        pageNumber: number
      }>(getPaginatedEndpoint(API_ENDPOINTS.PROPERTIES.LIST, page, pageSize, searchTerm, {
        isActive: isActive === undefined ? undefined : String(isActive)
      }))
      return response
    } catch (error) {
      console.error('Get properties error:', error)
      throw error
    }
  }

  /**
   * Harcama, yıllık tablo kalemi ve sabit ödeme formlarındaki "Mülk" seçimi için liste.
   * Properties.Read izni yoksa istek atılmaz, boş liste döner.
   */
  const getPropertyOptions = async (): Promise<{ id: number; name: string; isActive: boolean }[]> => {
    // Mülkler modülü kapalıysa da istek atılmaz (403 döner); mülk seçicileri gizlenir
    if (!hasPermission('Properties.Read') || !authStore.hasModule('properties')) return []
    try {
      const response = await getProperties(1, 1000, '')
      return (response?.data?.items ?? []).map((p) => ({ id: p.id, name: p.name, isActive: p.isActive }))
    } catch {
      return []
    }
  }

  // today istemcinin bugünü
  const getUpcoming = async (today: string) => {
    try {
      const response = await api.get<PropertyReminder[]>(`${API_ENDPOINTS.PROPERTIES.UPCOMING}?today=${today}`)
      return response.data
    } catch (error) {
      console.error('Get property reminders error:', error)
      throw error
    }
  }

  const getSummary = async (year: number) => {
    try {
      const response = await api.get<PropertiesYearSummary>(`${API_ENDPOINTS.PROPERTIES.SUMMARY}?year=${year}`)
      return response.data
    } catch (error) {
      console.error('Get properties summary error:', error)
      throw error
    }
  }

  const getPropertySummary = async (id: number, year: number) => {
    try {
      const response = await api.get<PropertyYearSummary>(`${API_ENDPOINTS.PROPERTIES.PROPERTY_SUMMARY(String(id))}?year=${year}`)
      return response.data
    } catch (error) {
      console.error('Get property summary error:', error)
      throw error
    }
  }

  const createProperty = async (data: CreatePropertyRequest) => {
    try {
      const response = await api.post<Property>(API_ENDPOINTS.PROPERTIES.CREATE, data)
      if (response.success) {
        return response.data
      }
    } catch (error) {
      console.error('Create property error:', error)
      throw error
    }
  }

  const updateProperty = async (id: string, data: UpdatePropertyRequest) => {
    try {
      const response = await api.put<Property>(API_ENDPOINTS.PROPERTIES.UPDATE(id), data)
      if (response.success) {
        return response.data
      }
    } catch (error) {
      console.error('Update property error:', error)
      throw error
    }
  }

  const deleteProperty = async (id: string) => {
    try {
      await api.delete(API_ENDPOINTS.PROPERTIES.DELETE(id))
      return true
    } catch (error) {
      console.error('Delete property error:', error)
      throw error
    }
  }

  const getObligations = async (propertyId: number) => {
    try {
      const response = await api.get<PropertyObligation[]>(API_ENDPOINTS.PROPERTIES.OBLIGATIONS(String(propertyId)))
      return response.data
    } catch (error) {
      console.error('Get property obligations error:', error)
      throw error
    }
  }

  const createObligation = async (propertyId: number, data: SavePropertyObligationRequest) => {
    try {
      const response = await api.post<PropertyObligation>(API_ENDPOINTS.PROPERTIES.OBLIGATIONS(String(propertyId)), data)
      return response.data
    } catch (error) {
      console.error('Create property obligation error:', error)
      throw error
    }
  }

  const updateObligation = async (propertyId: number, obligationId: number, data: SavePropertyObligationRequest) => {
    try {
      const response = await api.put<PropertyObligation>(API_ENDPOINTS.PROPERTIES.OBLIGATION(String(propertyId), String(obligationId)), data)
      return response.data
    } catch (error) {
      console.error('Update property obligation error:', error)
      throw error
    }
  }

  const deleteObligation = async (propertyId: number, obligationId: number) => {
    try {
      await api.delete(API_ENDPOINTS.PROPERTIES.OBLIGATION(String(propertyId), String(obligationId)))
      return true
    } catch (error) {
      console.error('Delete property obligation error:', error)
      throw error
    }
  }

  return {
    getTypeLabel,
    typeOptions,
    getPropertyTypeLabel,
    propertyTypeOptions,
    suggestValidUntil,
    getProperties,
    getPropertyOptions,
    getUpcoming,
    getSummary,
    getPropertySummary,
    createProperty,
    updateProperty,
    deleteProperty,
    getObligations,
    createObligation,
    updateObligation,
    deleteObligation
  }
}
