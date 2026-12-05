using Abacasa.Domain.Common.Enums;
using System;
using System.Collections.Generic;

namespace Abacasa.Application.Features.Assets.Dtos;

// Varlık ekleme ve güncelleme için ortak gövde
public class SaveAssetDto
{
    public string Name { get; set; } = string.Empty;
    public AssetKind Kind { get; set; }
    public int? OwnerPersonId { get; set; }
    public AssetValuation Valuation { get; set; }
    public Currency? Currency { get; set; }
    public int? AssetPriceId { get; set; }
    public decimal Quantity { get; set; }
    public AssetUnit? Unit { get; set; }
    public decimal? ManualValue { get; set; }
    public string? Note { get; set; }
}

public class AssetDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public AssetKind Kind { get; set; }
    public int? OwnerPersonId { get; set; }
    public string? OwnerName { get; set; }       // Boşsa varlık hanenin ortak varlığıdır
    public AssetValuation Valuation { get; set; }
    public Currency? Currency { get; set; }
    public int? AssetPriceId { get; set; }
    public string? AssetPriceName { get; set; }
    public decimal Quantity { get; set; }
    /// Etkin birim: Price → fiyatın birimi; Manual → kendi birimi; Currency → null
    public AssetUnit? Unit { get; set; }
    public decimal? ManualValue { get; set; }
    public string? Note { get; set; }
    /// 1 birimin TL fiyatı (handler'da hesaplanır); Manual'da ve fiyat/kur yoksa null
    public decimal? UnitPrice { get; set; }
    public DateOnly? UnitPriceDate { get; set; }
    /// round(quantity × unitPrice, 2); Manual'da ManualValue. Bilinmiyorsa null (toplama girmez)
    public decimal? ValueInTry { get; set; }
    public DateTime CreatedDate { get; set; }
}

// Servet özeti; değeri bilinmeyen kalemler toplama girmez, MissingValueCount'ta sayılır
public class AssetSummaryDto
{
    public decimal TotalInTry { get; set; }
    public int Count { get; set; }
    public int MissingValueCount { get; set; }
    public List<AssetPersonSummaryDto> ByPerson { get; set; } = new();
    public List<AssetKindSummaryDto> ByKind { get; set; } = new();
}

public class AssetPersonSummaryDto
{
    /// Boşsa hanenin ortak varlıkları
    public int? PersonId { get; set; }
    public string? Name { get; set; }
    public decimal TotalInTry { get; set; }
    public int Count { get; set; }
    public int MissingValueCount { get; set; }
}

public class AssetKindSummaryDto
{
    public AssetKind Kind { get; set; }
    public decimal TotalInTry { get; set; }
    public int Count { get; set; }
    public int MissingValueCount { get; set; }
}
