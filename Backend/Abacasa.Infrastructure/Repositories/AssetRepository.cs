using Abacasa.Domain.Common.Interfaces.Repositories;
using Abacasa.Domain.Entities;
using Abacasa.Domain.Models;
using Abacasa.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Abacasa.Infrastructure.Repositories;

public class AssetRepository : RepositoryBase<Asset, int>, IAssetRepository
{
    public AssetRepository(ApplicationDbContext context) : base(context) { }

    public async Task<(IEnumerable<Asset> Assets, int TotalCount)> GetAssetsPagedAsync(int page, int pageSize, AssetFilter filter)
    {
        var query = _context.Set<Asset>().AsNoTracking();

        // 0 → yalnızca hanenin ortak varlıkları
        if (filter.OwnerPersonId.HasValue)
            query = filter.OwnerPersonId.Value == 0
                ? query.Where(a => a.OwnerPersonId == null)
                : query.Where(a => a.OwnerPersonId == filter.OwnerPersonId.Value);

        if (filter.Kind.HasValue)
            query = query.Where(a => a.Kind == filter.Kind.Value);

        // Ad ve not içinde arar
        if (!string.IsNullOrEmpty(filter.SearchTerm))
        {
            var term = filter.SearchTerm.ToLowerInvariant();
            query = query.Where(a => a.Name.ToLower().Contains(term) || (a.Note != null && a.Note.ToLower().Contains(term)));
        }

        var totalCount = await query.CountAsync();

        var assets = await Ordered(query
                .Include(a => a.OwnerPerson)
                .Include(a => a.AssetPrice))
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        return (assets, totalCount);
    }

    public async Task<Asset?> GetWithRelationsAsync(int id)
    {
        return await _context.Set<Asset>()
            .Include(a => a.OwnerPerson)
            .Include(a => a.AssetPrice)
            .FirstOrDefaultAsync(a => a.Id == id);
    }

    public async Task<Asset?> GetWithRelationsReadOnlyAsync(int id)
    {
        return await _context.Set<Asset>()
            .AsNoTracking()
            .Include(a => a.OwnerPerson)
            .Include(a => a.AssetPrice)
            .FirstOrDefaultAsync(a => a.Id == id);
    }

    public async Task<List<Asset>> GetAllWithRelationsReadOnlyAsync()
    {
        return await Ordered(_context.Set<Asset>()
                .AsNoTracking()
                .Include(a => a.OwnerPerson)
                .Include(a => a.AssetPrice))
            .ToListAsync();
    }

    // Sahip adı (hane ortak varlıkları en sonda), tür, ad
    private static IQueryable<Asset> Ordered(IQueryable<Asset> query) => query
        .OrderBy(a => a.OwnerPersonId == null)
        .ThenBy(a => a.OwnerPerson != null ? a.OwnerPerson.Name : null)
        .ThenBy(a => a.Kind)
        .ThenBy(a => a.Name)
        .ThenBy(a => a.Id);
}
