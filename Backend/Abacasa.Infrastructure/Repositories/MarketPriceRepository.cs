using Abacasa.Domain.Common.Interfaces.Repositories;
using Abacasa.Domain.Entities;
using Abacasa.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Abacasa.Infrastructure.Repositories;

public class MarketPriceRepository : RepositoryBase<MarketPrice, int>, IMarketPriceRepository
{
    public MarketPriceRepository(ApplicationDbContext context) : base(context) { }

    public async Task<List<MarketPrice>> GetByKeysReadOnlyAsync(IEnumerable<string> keys)
    {
        var list = keys.Distinct().ToList();
        if (list.Count == 0)
            return new List<MarketPrice>();

        return await _context.Set<MarketPrice>()
            .AsNoTracking()
            .Where(p => list.Contains(p.Key))
            .ToListAsync();
    }

    public async Task<List<MarketPrice>> GetAllTrackedAsync()
    {
        return await _context.Set<MarketPrice>().ToListAsync();
    }
}
