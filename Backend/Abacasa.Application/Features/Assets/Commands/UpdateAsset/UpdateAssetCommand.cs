using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Assets.Common;
using Abacasa.Application.Features.Assets.Dtos;
using Abacasa.Domain.Common.Enums;
using MediatR;

namespace Abacasa.Application.Features.Assets.Commands.UpdateAsset;

public class UpdateAssetCommand : IRequest<Result<AssetDto>>, IAssetFields
{
    public int Id { get; set; }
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
