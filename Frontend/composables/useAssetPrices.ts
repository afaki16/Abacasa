import type { AssetPrice, MarketPriceSource, SaveAssetPriceRequest } from '~/types'
import { API_ENDPOINTS, getPaginatedEndpoint } from '~/utils/apiEndpoints'
import { useApi } from './useApi'

export const useAssetPrices = () => {
  const api = useApi()

  const getAssetPrices = async (page = 1, pageSize = 500, searchTerm = '') => {
    try {
      // Backend "page" ya da "pageNumber" bekleyebilir; ikisi de gönderilir
      const response = await api.get<{
        items: AssetPrice[]
        totalCount: number
        totalPages: number
        pageNumber: number
      }>(getPaginatedEndpoint(API_ENDPOINTS.ASSET_PRICES.LIST, page, pageSize, searchTerm, { pageNumber: String(page) }))
      return response
    } catch (error) {
      console.error('Get asset prices error:', error)
      throw error
    }
  }

  // Otomatik fiyat kaynakları (whitelist sırasıyla, güncel alış/satış)
  const getMarketSources = async () => {
    try {
      const response = await api.get<MarketPriceSource[]>(API_ENDPOINTS.ASSET_PRICES.SOURCES)
      return response.data ?? []
    } catch (error) {
      console.error('Get market price sources error:', error)
      throw error
    }
  }

  const getAssetPriceById = async (id: string) => {
    try {
      const response = await api.get<AssetPrice>(API_ENDPOINTS.ASSET_PRICES.GET_BY_ID(id))
      return response.data
    } catch (error) {
      console.error('Get asset price error:', error)
      throw error
    }
  }

  const createAssetPrice = async (data: SaveAssetPriceRequest) => {
    try {
      const response = await api.post<AssetPrice>(API_ENDPOINTS.ASSET_PRICES.CREATE, data)
      return response.data
    } catch (error) {
      console.error('Create asset price error:', error)
      throw error
    }
  }

  const updateAssetPrice = async (id: number, data: SaveAssetPriceRequest) => {
    try {
      const response = await api.put<AssetPrice>(API_ENDPOINTS.ASSET_PRICES.UPDATE(String(id)), { ...data, id })
      return response.data
    } catch (error) {
      console.error('Update asset price error:', error)
      throw error
    }
  }

  const deleteAssetPrice = async (id: number) => {
    try {
      await api.delete(API_ENDPOINTS.ASSET_PRICES.DELETE(String(id)))
      return true
    } catch (error) {
      console.error('Delete asset price error:', error)
      throw error
    }
  }

  return {
    getAssetPrices,
    getMarketSources,
    getAssetPriceById,
    createAssetPrice,
    updateAssetPrice,
    deleteAssetPrice,
  }
}
