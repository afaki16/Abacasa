using AutoMapper;
using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Assets.Common;
using Abacasa.Application.Features.Assets.Dtos;
using Abacasa.Domain.Common.Interfaces;
using MediatR;
using System.Collections.Generic;
using System.Linq;

namespace Abacasa.Application.Features.Assets.Queries.GetAssetSummary;

// Servet özeti: hanenin tüm varlıkları (sayfasız). Değeri bilinmeyen kalem toplama girmez, MissingValueCount'ta sayılır.
// Kişi kırılımı liste sırasıyla (sahip adı, hane ortak en sonda), tür kırılımı tür sırasıyla.
public class GetAssetSummaryQueryHandler : IRequestHandler<GetAssetSummaryQuery, Result<AssetSummaryDto>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;

    public GetAssetSummaryQueryHandler(IUnitOfWork unitOfWork, IMapper mapper)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
    }

    public async Task<Result<AssetSummaryDto>> Handle(GetAssetSummaryQuery request, CancellationToken cancellationToken)
    {
        var assets = await _unitOfWork.Assets.GetAllWithRelationsReadOnlyAsync();
        var dtos = await AssetValuationRules.ToDtosAsync(_unitOfWork, _mapper, assets);

        var summary = new AssetSummaryDto
        {
            TotalInTry = Total(dtos),
            Count = dtos.Count,
            MissingValueCount = Missing(dtos),
            // Varlıklar zaten sahip adına göre sıralı (hane en sonda); GroupBy ilk görülme sırasını korur
            ByPerson = dtos
                .GroupBy(d => d.OwnerPersonId)
                .Select(g => new AssetPersonSummaryDto
                {
                    PersonId = g.Key,
                    Name = g.First().OwnerName,
                    TotalInTry = Total(g),
                    Count = g.Count(),
                    MissingValueCount = Missing(g)
                })
                .ToList(),
            ByKind = dtos
                .GroupBy(d => d.Kind)
                .OrderBy(g => g.Key)
                .Select(g => new AssetKindSummaryDto
                {
                    Kind = g.Key,
                    TotalInTry = Total(g),
                    Count = g.Count(),
                    MissingValueCount = Missing(g)
                })
                .ToList()
        };

        return Result<AssetSummaryDto>.Success(summary);
    }

    private static decimal Total(IEnumerable<AssetDto> dtos) => dtos.Sum(d => d.ValueInTry ?? 0m);

    private static int Missing(IEnumerable<AssetDto> dtos) => dtos.Count(d => d.ValueInTry == null);
}
