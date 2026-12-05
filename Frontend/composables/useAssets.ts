import type { Asset, AssetFilters, AssetSummary, CreateAssetRequest, UpdateAssetRequest } from '~/types'
import { AssetKind, AssetUnit, AssetValuation } from '~/types'
import { API_ENDPOINTS, getPaginatedEndpoint } from '~/utils/apiEndpoints'
import { useApi } from './useApi'

// Kalem türü ikonları (Material Symbols)
const KIND_ICONS: Record<AssetKind, string> = {
  [AssetKind.Cash]: 'payments',
  [AssetKind.Gold]: 'workspace_premium',
  [AssetKind.Silver]: 'toll',
  [AssetKind.Jewelry]: 'diamond',
  [AssetKind.Other]: 'category',
}

export const useAssets = () => {
  const api = useApi()
  const { t } = useI18n()

  //#region Etiketler
  const getKindLabel = (kind: AssetKind) => t(`assets.kinds.${kind}`)
  const getKindIcon = (kind: AssetKind) => KIND_ICONS[kind] ?? 'category'
  const kindOptions = computed(() => Object.values(AssetKind).map((value) => ({ value, title: getKindLabel(value) })))

  const getValuationLabel = (valuation: AssetValuation) => t(`assets.valuations.${valuation}`)
  const valuationOptions = computed(() =>
    Object.values(AssetValuation).map((value) => ({ value, title: getValuationLabel(value) }))
  )

  /** Kısa birim: adet / gr / birim */
  const getUnitLabel = (unit: AssetUnit | null | undefined) => (unit ? t(`assets.units.${unit}`) : '')
  const unitOptions = computed(() => Object.values(AssetUnit).map((value) => ({ value, title: getUnitLabel(value) })))
  //#endregion

  // Backend sayfalamada "page" (diğer modüller) ya da "pageNumber" (sözleşme) bekleyebilir; ikisi de gönderilir
  const listEndpoint = (base: string, page: number, pageSize: number, searchTerm: string, extra: Record<string, string | undefined> = {}) =>
    getPaginatedEndpoint(base, page, pageSize, searchTerm, { pageNumber: String(page), ...extra })

  const getAssets = async (page = 1, pageSize = 500, searchTerm = '', filters: AssetFilters = {}) => {
    try {
      const response = await api.get<{
        items: Asset[]
        totalCount: number
        totalPages: number
        pageNumber: number
      }>(listEndpoint(API_ENDPOINTS.ASSETS.LIST, page, pageSize, searchTerm, {
        ownerPersonId: filters.ownerPersonId === undefined ? undefined : String(filters.ownerPersonId),
        kind: filters.kind,
      }))
      return response
    } catch (error) {
      console.error('Get assets error:', error)
      throw error
    }
  }

  const getAssetById = async (id: string) => {
    try {
      const response = await api.get<Asset>(API_ENDPOINTS.ASSETS.GET_BY_ID(id))
      return response.data
    } catch (error) {
      console.error('Get asset error:', error)
      throw error
    }
  }

  const getAssetSummary = async () => {
    try {
      const response = await api.get<AssetSummary>(API_ENDPOINTS.ASSETS.SUMMARY)
      return response.data
    } catch (error) {
      console.error('Get asset summary error:', error)
      throw error
    }
  }

  const createAsset = async (data: CreateAssetRequest) => {
    try {
      const response = await api.post<Asset>(API_ENDPOINTS.ASSETS.CREATE, data)
      if (response.success) {
        return response.data
      }
    } catch (error) {
      console.error('Create asset error:', error)
      throw error
    }
  }

  const updateAsset = async (id: string, data: UpdateAssetRequest) => {
    try {
      const response = await api.put<Asset>(API_ENDPOINTS.ASSETS.UPDATE(id), data)
      if (response.success) {
        return response.data
      }
    } catch (error) {
      console.error('Update asset error:', error)
      throw error
    }
  }

  const deleteAsset = async (id: string) => {
    try {
      await api.delete(API_ENDPOINTS.ASSETS.DELETE(id))
      return true
    } catch (error) {
      console.error('Delete asset error:', error)
      throw error
    }
  }

  return {
    getKindLabel,
    getKindIcon,
    kindOptions,
    getValuationLabel,
    valuationOptions,
    getUnitLabel,
    unitOptions,
    getAssets,
    getAssetById,
    getAssetSummary,
    createAsset,
    updateAsset,
    deleteAsset,
  }
}
