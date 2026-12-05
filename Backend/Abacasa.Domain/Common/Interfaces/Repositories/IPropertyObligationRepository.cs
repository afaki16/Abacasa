using Abacasa.Domain.Entities;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Abacasa.Domain.Common.Interfaces.Repositories;

public interface IPropertyObligationRepository : IRepository<PropertyObligation, int>
{
    // Mülkün işlemleri; geçerlilik sonuna göre azalan
    Task<List<PropertyObligation>> GetByPropertyReadOnlyAsync(int propertyId);

    // Verilen mülklerin işlemleri (liste DTO'sundaki güncel kayıtlar için, tek sorgu)
    Task<List<PropertyObligation>> GetByPropertiesReadOnlyAsync(IEnumerable<int> propertyIds);

    // Aktif mülklerin işlemleri mülkleriyle (hatırlatmalar için, tek sorgu)
    Task<List<PropertyObligation>> GetForActivePropertiesReadOnlyAsync();

    // Verilen harcamalardan canlı olanlar (hasExpense için, toplu)
    Task<HashSet<int>> GetLiveExpenseIdsAsync(IEnumerable<int> expenseIds);
}
