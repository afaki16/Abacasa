using Abacasa.Domain.Common.Interfaces.Repositories;
using Abacasa.Domain.Entities;
using Abacasa.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Abacasa.Infrastructure.Repositories;

public class PropertyObligationRepository : RepositoryBase<PropertyObligation, int>, IPropertyObligationRepository
{
    public PropertyObligationRepository(ApplicationDbContext context) : base(context) { }

    public async Task<List<PropertyObligation>> GetByPropertyReadOnlyAsync(int propertyId)
    {
        return await _context.Set<PropertyObligation>()
            .AsNoTracking()
            .Where(o => o.PropertyId == propertyId)
            .OrderByDescending(o => o.ValidUntil)
            .ThenByDescending(o => o.Date)
            .ThenByDescending(o => o.Id)
            .ToListAsync();
    }

    public async Task<List<PropertyObligation>> GetByPropertiesReadOnlyAsync(IEnumerable<int> propertyIds)
    {
        var ids = propertyIds.ToList();

        return await _context.Set<PropertyObligation>()
            .AsNoTracking()
            .Where(o => ids.Contains(o.PropertyId))
            .ToListAsync();
    }

    public async Task<List<PropertyObligation>> GetForActivePropertiesReadOnlyAsync()
    {
        return await _context.Set<PropertyObligation>()
            .AsNoTracking()
            .Include(o => o.Property)
            .Where(o => o.Property.IsActive)
            .ToListAsync();
    }

    public async Task<HashSet<int>> GetLiveExpenseIdsAsync(IEnumerable<int> expenseIds)
    {
        var ids = expenseIds.Distinct().ToList();
        if (ids.Count == 0)
            return new HashSet<int>();

        // Harcama filtresi (tenant + soft delete) uygulanır; silinen harcama canlı sayılmaz
        var live = await _context.Set<Expense>()
            .Where(e => ids.Contains(e.Id))
            .Select(e => e.Id)
            .ToListAsync();

        return live.ToHashSet();
    }
}
