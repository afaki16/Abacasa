using Abacasa.Domain.Common.Interfaces.Repositories;
using Abacasa.Domain.Entities;
using Abacasa.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Abacasa.Infrastructure.Repositories;

public class AssetPriceRepository : RepositoryBase<AssetPrice, int>, IAssetPriceRepository
{
    public AssetPriceRepository(ApplicationDbContext context) : base(context) { }

    public async Task<(IEnumerable<AssetPrice> Prices, int TotalCount)> GetAssetPricesPagedAsync(int page, int pageSize, string? searchTerm = null)
    {
        var query = _context.Set<AssetPrice>().AsNoTracking();

        if (!string.IsNullOrEmpty(searchTerm))
        {
            var term = searchTerm.ToLowerInvariant();
            query = query.Where(p => p.Name.ToLower().Contains(term));
        }

        var totalCount = await query.CountAsync();

        var prices = await query
            .OrderBy(p => p.Name)
            .ThenBy(p => p.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        return (prices, totalCount);
    }

    public async Task<AssetPrice?> GetByIdReadOnlyAsync(int id)
    {
        return await _context.Set<AssetPrice>()
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.Id == id);
    }

    public async Task<Dictionary<int, int>> GetAssetCountsAsync(IEnumerable<int> assetPriceIds)
    {
        var ids = assetPriceIds.ToList();
        if (ids.Count == 0)
            return new Dictionary<int, int>();

        // Yalnızca canlı varlıklar (soft delete filtresi)
        var rows = await _context.Set<Asset>()
            .AsNoTracking()
            .Where(a => a.AssetPriceId != null && ids.Contains(a.AssetPriceId.Value))
            .GroupBy(a => a.AssetPriceId!.Value)
            .Select(g => new { AssetPriceId = g.Key, Count = g.Count() })
            .ToListAsync();

        return rows.ToDictionary(r => r.AssetPriceId, r => r.Count);
    }

    public async Task<bool> IsInUseAsync(int assetPriceId)
    {
        return await _context.Set<Asset>().AnyAsync(a => a.AssetPriceId == assetPriceId);
    }
}
