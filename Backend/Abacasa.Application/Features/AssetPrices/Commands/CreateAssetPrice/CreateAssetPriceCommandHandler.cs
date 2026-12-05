using AutoMapper;
using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.AssetPrices.Common;
using Abacasa.Application.Features.AssetPrices.Dtos;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Entities;
using MediatR;

namespace Abacasa.Application.Features.AssetPrices.Commands.CreateAssetPrice;

public class CreateAssetPriceCommandHandler : IRequestHandler<CreateAssetPriceCommand, Result<AssetPriceDto>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;

    public CreateAssetPriceCommandHandler(IUnitOfWork unitOfWork, IMapper mapper)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
    }

    public async Task<Result<AssetPriceDto>> Handle(CreateAssetPriceCommand request, CancellationToken cancellationToken)
    {
        // TenantId ApplicationDbContext tarafından atanır
        var price = new AssetPrice();
        AssetPriceRules.Apply(price, request);

        await _unitOfWork.AssetPrices.AddAsync(price);
        await _unitOfWork.SaveChangesAsync();

        var dtos = await AssetPriceRules.ToDtosAsync(_unitOfWork, _mapper, new[] { price });
        return Result<AssetPriceDto>.Success(dtos[0]);
    }
}
