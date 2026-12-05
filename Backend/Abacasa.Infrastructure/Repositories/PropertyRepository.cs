using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces.Repositories;
using Abacasa.Domain.Entities;
using Abacasa.Domain.Models;
using Abacasa.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Abacasa.Infrastructure.Repositories;

public class PropertyRepository : RepositoryBase<Property, int>, IPropertyRepository
{
    public PropertyRepository(ApplicationDbContext context) : base(context) { }

    public async Task<(IEnumerable<Property> Properties, int TotalCount)> GetPropertiesPagedAsync(int page, int pageSize, PropertyFilter filter)
    {
        var query = _context.Set<Property>().AsNoTracking();

        if (filter.IsActive.HasValue)
            query = query.Where(p => p.IsActive == filter.IsActive.Value);

        // Ad ve adres içinde arar
        if (!string.IsNullOrEmpty(filter.SearchTerm))
        {
            var term = filter.SearchTerm.ToLowerInvariant();
            query = query.Where(p => p.Name.ToLower().Contains(term) || (p.Address != null && p.Address.ToLower().Contains(term)));
        }

        var totalCount = await query.CountAsync();

        var properties = await query
            .Include(p => p.OwnerPerson)
            .OrderBy(p => p.Name)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        return (properties, totalCount);
    }

    public async Task<Property> GetWithOwnerAsync(int id)
    {
        return await _context.Set<Property>()
            .Include(p => p.OwnerPerson)
            .FirstOrDefaultAsync(p => p.Id == id);
    }

    public async Task<Property> GetWithOwnerReadOnlyAsync(int id)
    {
        return await _context.Set<Property>()
            .AsNoTracking()
            .Include(p => p.OwnerPerson)
            .FirstOrDefaultAsync(p => p.Id == id);
    }

    public async Task<List<Property>> GetAllWithOwnerReadOnlyAsync()
    {
        return await _context.Set<Property>()
            .AsNoTracking()
            .Include(p => p.OwnerPerson)
            .ToListAsync();
    }

    public async Task<bool> HasObligationsAsync(int propertyId)
    {
        return await _context.Set<PropertyObligation>().AnyAsync(o => o.PropertyId == propertyId);
    }

    public async Task<bool> IsInUseAsync(int propertyId)
    {
        return await _context.Set<Expense>().AnyAsync(e => e.PropertyId == propertyId)
            || await _context.Set<LedgerItem>().AnyAsync(li => li.PropertyId == propertyId)
            || await _context.Set<RecurringPayment>().AnyAsync(rp => rp.PropertyId == propertyId);
    }

    public async Task<List<(int PropertyId, int CategoryId, string CategoryName, int Month, decimal Total)>> GetExpenseCategoryMonthTotalsAsync(int year, int? propertyId = null)
    {
        var from = new DateOnly(year, 1, 1);
        var to = new DateOnly(year, 12, 31);

        var query = _context.Set<Expense>()
            .AsNoTracking()
            .Where(e => e.PropertyId != null &&
                e.Date >= from && e.Date <= to &&
                e.PaymentMethod.Type != PaymentMethodType.MealCard);

        if (propertyId.HasValue)
            query = query.Where(e => e.PropertyId == propertyId.Value);

        var rows = await query
            .GroupBy(e => new { PropertyId = e.PropertyId!.Value, e.CategoryId, e.Category.Name, e.Date.Month })
            .Select(g => new { g.Key.PropertyId, g.Key.CategoryId, g.Key.Name, g.Key.Month, Total = g.Sum(e => e.Amount) })
            .ToListAsync();

        return rows.Select(r => (r.PropertyId, r.CategoryId, r.Name, r.Month, r.Total)).ToList();
    }

    public async Task<List<(int LedgerItemId, int Month, decimal Amount)>> GetLedgerMonthAmountsAsync(int year, int? propertyId = null)
    {
        var query = _context.Set<MonthlyAmount>()
            .AsNoTracking()
            .Where(ma => ma.Year == year && ma.LedgerItem.PropertyId != null);

        if (propertyId.HasValue)
            query = query.Where(ma => ma.LedgerItem.PropertyId == propertyId.Value);

        var rows = await query
            .GroupBy(ma => new { ma.LedgerItemId, ma.Month })
            .Select(g => new { g.Key.LedgerItemId, g.Key.Month, Amount = g.Sum(ma => ma.Amount) })
            .ToListAsync();

        return rows.Select(r => (r.LedgerItemId, r.Month, r.Amount)).ToList();
    }

    public async Task<List<LedgerItem>> GetLedgerItemsReadOnlyAsync(int? propertyId = null)
    {
        var query = _context.Set<LedgerItem>()
            .AsNoTracking()
            .Where(li => li.PropertyId != null);

        if (propertyId.HasValue)
            query = query.Where(li => li.PropertyId == propertyId.Value);

        return await query.ToListAsync();
    }
}
