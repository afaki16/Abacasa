using Abacasa.Application.Common.Localization;
using Abacasa.Application.Common.Results;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;
using Abacasa.Domain.Models;
using MediatR;

namespace Abacasa.Application.Features.Properties.Commands.DeleteProperty;

public class DeletePropertyCommandHandler : IRequestHandler<DeletePropertyCommand, Result<bool>>
{
    private readonly IUnitOfWork _unitOfWork;
    private readonly IJsonStringLocalizer _localizer;

    public DeletePropertyCommandHandler(IUnitOfWork unitOfWork, IJsonStringLocalizer localizer)
    {
        _unitOfWork = unitOfWork;
        _localizer = localizer;
    }

    public async Task<Result<bool>> Handle(DeletePropertyCommand request, CancellationToken cancellationToken)
    {
        var property = await _unitOfWork.Properties.GetByIdAsync(request.Id);

        if (property == null)
            return Result<bool>.Failure(Error.Failure(
                ErrorCode.NotFound,
                _localizer["properties.notFound"]));

        // Canlı işlemi olan mülk silinemez; pasif yapılabilir
        if (await _unitOfWork.Properties.HasObligationsAsync(property.Id))
            return Result<bool>.Failure(Error.Failure(
                ErrorCode.InvalidOperation,
                _localizer["properties.hasObligations"],
                409));

        // Harcama, yıllık tablo kalemi ya da sabit ödeme bağlıysa mülk kullanımdadır; pasif yapılabilir
        if (await _unitOfWork.Properties.IsInUseAsync(property.Id))
            return Result<bool>.Failure(Error.Failure(
                ErrorCode.InvalidOperation,
                _localizer["properties.inUse"],
                409));

        _unitOfWork.Properties.SoftDelete(property);
        await _unitOfWork.SaveChangesAsync();

        return Result<bool>.Success(true);
    }
}
