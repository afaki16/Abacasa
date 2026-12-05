using Abacasa.Domain.Common.Enums;
using System;
using System.Collections.Generic;

namespace Abacasa.Application.Features.Properties.Dtos;

// Mülklerin yıllık gelir-gider özeti. Gelir: mülke bağlı elle gelir kalemleri.
// Gider: mülke bağlı harcamalar (kayıt tarihine göre, kategori satırlarında, yemek kartı hariç) + mülke bağlı elle gider kalemleri.
// İşlemler yalnızca bağlı harcamalarıyla girer.
public class PropertiesYearSummaryDto
{
    public int Year { get; set; }
    /// Aktif mülkler ve o yıl verisi olan pasif mülkler, ada göre
    public List<PropertyYearSummaryDto> Properties { get; set; } = new();
    /// Bütün mülklerin toplamı; 12'şer eleman
    public decimal[] IncomeByMonth { get; set; } = new decimal[12];
    public decimal[] ExpenseByMonth { get; set; } = new decimal[12];
    public decimal IncomeTotal { get; set; }
    public decimal ExpenseTotal { get; set; }
    public decimal NetTotal { get; set; }
}

public class PropertyYearSummaryDto
{
    public int PropertyId { get; set; }
    public string Name { get; set; }
    public PropertyType Type { get; set; }
    public string? OwnerName { get; set; }
    public bool IsActive { get; set; }
    public int Year { get; set; }
    /// 12'şer eleman; verisi olmayan ay 0
    public decimal[] IncomeByMonth { get; set; } = new decimal[12];
    public decimal[] ExpenseByMonth { get; set; } = new decimal[12];
    public decimal IncomeTotal { get; set; }
    public decimal ExpenseTotal { get; set; }
    /// IncomeTotal − ExpenseTotal
    public decimal NetTotal { get; set; }
    public List<PropertySummaryLineDto> IncomeLines { get; set; } = new();
    /// Sırayla: kategori satırları, elle gider kalemleri
    public List<PropertySummaryLineDto> ExpenseLines { get; set; } = new();
    /// Güncel kira sözleşmesi (tüm mülkler özetinde doldurulur; yoksa null)
    public PropertyLeaseDto? Lease { get; set; }
}

public class PropertyLeaseDto
{
    public DateOnly Date { get; set; }
    public DateOnly ValidUntil { get; set; }
    /// Aylık kira
    public decimal? Amount { get; set; }
}

public static class PropertySummaryLineSource
{
    public const string Category = "category";
    public const string Manual = "manual";
}

public class PropertySummaryLineDto
{
    /// Satırın benzersiz anahtarı, ör. "category-3", "manual-5"
    public string Key { get; set; }
    /// category | manual
    public string Source { get; set; }
    /// category: kategori, manual: yıllık tablo kalemi
    public int Id { get; set; }
    public string Name { get; set; }
    /// 12 ay; null verisi yok
    public decimal?[] Months { get; set; } = new decimal?[12];
    public decimal Total { get; set; }
}
