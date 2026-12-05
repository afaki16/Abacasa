using Abacasa.Application.Common.Localization;
using Abacasa.Application.Features.Properties.Dtos;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Entities;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace Abacasa.Application.Features.Properties.Common;

// Mülk işlemi kuralları; mülk listesi, hatırlatmalar ve Özet aynı kodu kullanır (araç işlemi kurallarının karşılığı)
public static class PropertyObligationRules
{
    // Hatırlatma: geçerlilik sonu today + 30 gün içinde olanlar (gecikmişler ne kadar eski olursa olsun)
    public const int ReminderDaysAhead = 30;

    /// Mülk ve tür için güncel kayıt: en büyük ValidUntil, eşitlikte en büyük Date, sonra en büyük Id
    /// "Diğer gider" geçerliliği olmadığı için güncel kayda ve hatırlatmaya girmez.
    public static IEnumerable<PropertyObligation> PickCurrent(IEnumerable<PropertyObligation> obligations) =>
        obligations
            .Where(o => o.Type != PropertyObligationType.Other)
            .GroupBy(o => (o.PropertyId, o.Type))
            .Select(g => g
                .OrderByDescending(o => o.ValidUntil)
                .ThenByDescending(o => o.Date)
                .ThenByDescending(o => o.Id)
                .First());

    /// Liste ve detay DTO'sundaki güncel kayıtlar, türe göre
    public static List<PropertyCurrentDto> CurrentDtos(IEnumerable<PropertyObligation> obligations) =>
        PickCurrent(obligations)
            .OrderBy(o => o.Type)
            .Select(o => new PropertyCurrentDto { Type = o.Type, ValidUntil = o.ValidUntil, LastAmount = o.Amount })
            .ToList();

    private static string TypeKey(PropertyObligationType type) => type switch
    {
        PropertyObligationType.Dask => "propertyObligationTypes.dask",
        PropertyObligationType.HomeInsurance => "propertyObligationTypes.homeInsurance",
        PropertyObligationType.LeaseContract => "propertyObligationTypes.leaseContract",
        _ => "propertyObligationTypes.other"
    };

    /// Diğer giderde geçerlilik sonu tutulmaz; işlem tarihiyle aynı yazılır
    public static DateOnly ValidUntilFor(PropertyObligationType type, DateOnly date, DateOnly validUntil) =>
        type == PropertyObligationType.Other ? date : validUntil;

    // İstek dilinde etiket (Özet'teki satır adı)
    public static string TypeLabel(PropertyObligationType type, IJsonStringLocalizer localizer) => localizer[TypeKey(type)];

    // Saklanan veride (harcama açıklaması) etiket her zaman Türkçe
    public static string TypeLabelTr(PropertyObligationType type, IJsonStringLocalizer localizer) => localizer.GetString(TypeKey(type), "tr");

    /// Aktif mülklerin güncel kayıtlarından geçerlilik sonu today + 30 içinde ya da geçmiş olanlar, geçerlilik sonuna göre.
    /// Mülkler sayfası ve Özet'teki yaklaşan ödemeler aynı kodu kullanır.
    public static async Task<List<PropertyReminderDto>> GetRemindersAsync(IUnitOfWork unitOfWork, DateOnly today)
    {
        var obligations = await unitOfWork.PropertyObligations.GetForActivePropertiesReadOnlyAsync();
        var limit = today.AddDays(ReminderDaysAhead);

        return PickCurrent(obligations)
            .Where(o => o.ValidUntil <= limit)
            .Select(o => new PropertyReminderDto
            {
                PropertyId = o.PropertyId,
                PropertyName = o.Property.Name,
                Type = o.Type,
                ValidUntil = o.ValidUntil,
                LastAmount = o.Amount,
                DaysLeft = o.ValidUntil.DayNumber - today.DayNumber,
                IsOverdue = o.ValidUntil < today
            })
            .OrderBy(r => r.ValidUntil)
            .ThenBy(r => r.PropertyName)
            .ThenBy(r => r.Type)
            .ToList();
    }

    /// "Harcama olarak da kaydet": tutar, kategori ve aktif ödeme aracı gerekir. Harcama işlemin tarih ve tutarıyla,
    /// mülkün sahibiyle, mülke bağlı ve "{Mülk adı} · {Tür etiketi}" açıklamasıyla oluşur. Hata yoksa Error null.
    public static async Task<(Expense? Expense, string? Error)> BuildExpenseAsync(IUnitOfWork unitOfWork, IJsonStringLocalizer localizer,
        Property property, PropertyObligationType type, DateOnly date, decimal? amount, int? categoryId, int? paymentMethodId,
        string? note = null)
    {
        if (!amount.HasValue || !categoryId.HasValue || !paymentMethodId.HasValue)
            return (null, localizer["properties.expenseFieldsRequired"]);

        // Referanslar repository ile yüklenir (tenant filtresi uygulanır); başka hanenin kaydı bulunamaz
        var category = await unitOfWork.Categories.GetByIdAsync(categoryId.Value);
        if (category == null)
            return (null, localizer["expenses.categoryNotFound"]);

        var paymentMethod = await unitOfWork.PaymentMethods.GetByIdAsync(paymentMethodId.Value);
        if (paymentMethod == null)
            return (null, localizer["expenses.paymentMethodNotFound"]);

        if (!paymentMethod.IsActive)
            return (null, localizer["expenses.paymentMethodInactive"]);

        // TenantId ApplicationDbContext tarafından atanır
        return (new Expense
        {
            Date = date,
            Amount = amount.Value,
            // Diğer giderde açıklama nottan gelir (ör. "Yazlık · Aidat"); not yoksa tür etiketi
            Description = type == PropertyObligationType.Other && !string.IsNullOrWhiteSpace(note)
                ? $"{property.Name} · {note.Trim()}"
                : $"{property.Name} · {TypeLabelTr(type, localizer)}",
            CategoryId = category.Id,
            Category = category,
            PaymentMethodId = paymentMethod.Id,
            PaymentMethod = paymentMethod,
            OwnerPersonId = property.OwnerPersonId,
            // Harcama mülke bağlanır; işlem mülk özetine bu harcamayla girer
            PropertyId = property.Id
        }, null);
    }
}
