using Abacasa.Domain.Entities;
using Abacasa.Domain.Models;
using System.Collections.Generic;
using System.Threading.Tasks;

namespace Abacasa.Domain.Common.Interfaces.Repositories;

public interface IPropertyRepository : IRepository<Property, int>
{
    // Tenant filtresi ApplicationDbContext'te uygulanır; burada sadece kullanıcının hanesi görünür.
    Task<(IEnumerable<Property> Properties, int TotalCount)> GetPropertiesPagedAsync(int page, int pageSize, PropertyFilter filter);

    Task<Property> GetWithOwnerAsync(int id);

    Task<Property> GetWithOwnerReadOnlyAsync(int id);

    // Hanenin tüm mülkleri sahipleriyle (pasifler dahil; yıllık özet için tek sorgu)
    Task<List<Property>> GetAllWithOwnerReadOnlyAsync();

    Task<bool> HasObligationsAsync(int propertyId);

    // Mülke bağlı canlı harcama, yıllık tablo kalemi ya da sabit ödeme var mı
    Task<bool> IsInUseAsync(int propertyId);

    // Yıllık özet; yemek kartı hariç, mülke bağlı harcamalar kayıt tarihine göre mülk, kategori ve ay kırılımında
    Task<List<(int PropertyId, int CategoryId, string CategoryName, int Month, decimal Total)>> GetExpenseCategoryMonthTotalsAsync(int year, int? propertyId = null);

    // Yıllık özet; mülke bağlı elle kalemlerin o yılki hücreleri, kalem ve ay kırılımında
    Task<List<(int LedgerItemId, int Month, decimal Amount)>> GetLedgerMonthAmountsAsync(int year, int? propertyId = null);

    // Yıllık özet; mülke bağlı elle kalemler (pasifler dahil)
    Task<List<LedgerItem>> GetLedgerItemsReadOnlyAsync(int? propertyId = null);
}
