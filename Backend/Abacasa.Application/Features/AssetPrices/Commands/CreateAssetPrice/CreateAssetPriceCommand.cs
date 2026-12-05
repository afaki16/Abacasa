using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.AssetPrices.Common;
using Abacasa.Application.Features.AssetPrices.Dtos;
using Abacasa.Domain.Common.Enums;
using MediatR;

namespace Abacasa.Application.Features.AssetPrices.Commands.CreateAssetPrice;

public class CreateAssetPriceCommand : IRequest<Result<AssetPriceDto>>, IAssetPriceFields
{
    public string Name { get; set; } = string.Empty;
    public AssetUnit Unit { get; set; }
    public string? MarketSource { get; set; }
    public decimal? Price { get; set; }
    public DateOnly? PriceDate { get; set; }
}
