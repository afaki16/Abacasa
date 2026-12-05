using Abacasa.Domain.Common.Enums;
using System;
using System.Collections.Generic;

namespace Abacasa.Application.Features.Properties.Dtos;

public class CreatePropertyDto
{
    public string Name { get; set; }
    public PropertyType Type { get; set; } = PropertyType.Residence;
    public int? OwnerPersonId { get; set; }
    public string? Address { get; set; }
    public string? Note { get; set; }
}

public class UpdatePropertyDto
{
    public string Name { get; set; }
    public PropertyType Type { get; set; } = PropertyType.Residence;
    public int? OwnerPersonId { get; set; }
    public string? Address { get; set; }
    public bool IsActive { get; set; }
    public string? Note { get; set; }
}

public class PropertyDto
{
    public int Id { get; set; }
    public string Name { get; set; }
    public PropertyType Type { get; set; }
    public int? OwnerPersonId { get; set; }
    public string? OwnerName { get; set; }       // Boşsa mülk hanenindir
    public string? Address { get; set; }
    public bool IsActive { get; set; }
    public string? Note { get; set; }
    /// Her tür için güncel kayıt (handler'da doldurulur; "Diğer gider" girmez)
    public List<PropertyCurrentDto> Current { get; set; } = new();
    public DateTime CreatedDate { get; set; }
}

public class PropertyCurrentDto
{
    public PropertyObligationType Type { get; set; }
    public DateOnly ValidUntil { get; set; }
    public decimal? LastAmount { get; set; }
}

public class PropertyObligationDto
{
    public int Id { get; set; }
    public int PropertyId { get; set; }
    public PropertyObligationType Type { get; set; }
    public DateOnly Date { get; set; }
    public DateOnly ValidUntil { get; set; }
    public decimal? Amount { get; set; }
    public string? Note { get; set; }
    public int? ExpenseId { get; set; }
    /// Bağlı harcama canlı mı (handler'da doldurulur)
    public bool HasExpense { get; set; }
    public DateTime CreatedDate { get; set; }
}

// İşlem ekleme ve güncelleme için ortak gövde
public class SavePropertyObligationDto
{
    public PropertyObligationType Type { get; set; }
    public DateOnly Date { get; set; }
    public DateOnly ValidUntil { get; set; }
    public decimal? Amount { get; set; }
    public string? Note { get; set; }
    /// "Harcama olarak da kaydet"; canlı bağlı harcama varsa yok sayılır
    public bool CreateExpense { get; set; }
    public int? CategoryId { get; set; }
    public int? PaymentMethodId { get; set; }
}

// Hatırlatma: aktif mülkün güncel kaydı, geçerlilik sonu today + 30 gün içinde ya da geçmiş
public class PropertyReminderDto
{
    public int PropertyId { get; set; }
    public string PropertyName { get; set; }
    public PropertyObligationType Type { get; set; }
    public DateOnly ValidUntil { get; set; }
    public decimal? LastAmount { get; set; }
    /// Eksi ise gecikmiş gün sayısı
    public int DaysLeft { get; set; }
    public bool IsOverdue { get; set; }
}
