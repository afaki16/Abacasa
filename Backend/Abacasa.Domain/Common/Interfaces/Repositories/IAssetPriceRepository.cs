using Abacasa.Domain.Entities;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Abacasa.Domain.Common.Interfaces.Repositories;

public interface IAssetPriceRepository : IRepository<AssetPrice, int>
{
    // Tenant filtresi ApplicationDbContext'te uygulanır; ada göre sıralı. SearchTerm ad içinde arar
    Task<(IEnumerable<AssetPrice> Prices, int TotalCount)> GetAssetPricesPagedAsync(int page, int pageSize, string? searchTerm = null);

    Task<AssetPrice?> GetByIdReadOnlyAsync(int id);

    // Verilen fiyat kayıtlarına bağlı canlı varlık sayıları (bağlısı olmayan sözlüğe girmez)
    Task<Dictionary<int, int>> GetAssetCountsAsync(IEnumerable<int> assetPriceIds);

    // Fiyat kaydına bağlı canlı varlık var mı
    Task<bool> IsInUseAsync(int assetPriceId);
}
