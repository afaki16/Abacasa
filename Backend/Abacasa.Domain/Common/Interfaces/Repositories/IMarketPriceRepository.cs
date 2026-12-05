using Abacasa.Domain.Entities;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Abacasa.Domain.Common.Interfaces.Repositories;

// Global piyasa fiyatları (tenant filtresi yok)
public interface IMarketPriceRepository : IRepository<MarketPrice, int>
{
    // Verilen anahtarların kayıtları (salt okunur)
    Task<List<MarketPrice>> GetByKeysReadOnlyAsync(IEnumerable<string> keys);

    // Tüm kayıtlar tracking'li (çekişte güncellemek için)
    Task<List<MarketPrice>> GetAllTrackedAsync();
}
