using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Assets.Dtos;
using MediatR;

namespace Abacasa.Application.Features.Assets.Queries.GetAssetSummary;

public class GetAssetSummaryQuery : IRequest<Result<AssetSummaryDto>>
{
}
