using Abacasa.Domain.Entities;
using Abacasa.Domain.Models;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Abacasa.Domain.Common.Interfaces.Repositories;

public interface IAssetRepository : IRepository<Asset, int>
{
    // Tenant filtresi ApplicationDbContext'te uygulanır. Sıra: sahip adı (hane en sonda), tür, ad
    Task<(IEnumerable<Asset> Assets, int TotalCount)> GetAssetsPagedAsync(int page, int pageSize, AssetFilter filter);

    // Sahip ve fiyat kaydıyla (tracking'li)
    Task<Asset?> GetWithRelationsAsync(int id);

    Task<Asset?> GetWithRelationsReadOnlyAsync(int id);

    // Hanenin tüm varlıkları sahip ve fiyat kaydıyla (özet için tek sorgu)
    Task<List<Asset>> GetAllWithRelationsReadOnlyAsync();
}
