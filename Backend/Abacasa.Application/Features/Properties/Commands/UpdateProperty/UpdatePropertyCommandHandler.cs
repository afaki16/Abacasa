using AutoMapper;
using Abacasa.Application.Common.Localization;
using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Properties.Common;
using Abacasa.Application.Features.Properties.Dtos;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Entities;
using Abacasa.Domain.Models;
using MediatR;

namespace Abacasa.Application.Features.Properties.Commands.UpdateProperty;

public class UpdatePropertyCommandHandler : IRequestHandler<UpdatePropertyCommand, Result<PropertyDto>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IMapper _mapper;
    private readonly IJsonStringLocalizer _localizer;

    public UpdatePropertyCommandHandler(IUnitOfWork unitOfWork, IMapper mapper, IJsonStringLocalizer localizer)
    {
        _unitOfWork = unitOfWork;
        _mapper = mapper;
        _localizer = localizer;
    }

    public async Task<Result<PropertyDto>> Handle(UpdatePropertyCommand request, CancellationToken cancellationToken)
    {
        // Tracking'li yükle; başka hanenin kaydı filtre yüzünden bulunamaz
        var property = await _unitOfWork.Properties.GetWithOwnerAsync(request.Id);

        if (property == null)
            return Result<PropertyDto>.Failure(Error.Failure(
                ErrorCode.NotFound,
                _localizer["properties.notFound"]));

        Person? owner = null;
        if (request.OwnerPersonId.HasValue)
        {
            owner = await _unitOfWork.People.GetByIdAsync(request.OwnerPersonId.Value);
            if (owner == null)
                return Result<PropertyDto>.Failure(Error.Failure(
                    ErrorCode.ValidationFailed,
                    _localizer["properties.ownerNotFound"]));
        }

        property.Name = request.Name.Trim();
        property.Type = request.Type;
        property.OwnerPersonId = owner?.Id;
        property.OwnerPerson = owner;
        property.Address = string.IsNullOrWhiteSpace(request.Address) ? null : request.Address.Trim();
        property.IsActive = request.IsActive;
        property.Note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();

        _unitOfWork.Properties.Update(property);
        await _unitOfWork.SaveChangesAsync();

        var dto = _mapper.Map<PropertyDto>(property);
        var obligations = await _unitOfWork.PropertyObligations.GetByPropertiesReadOnlyAsync(new[] { property.Id });
        dto.Current = PropertyObligationRules.CurrentDtos(obligations);

        return Result<PropertyDto>.Success(dto);
    }
}
