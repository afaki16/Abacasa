using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Properties.Common;
using Abacasa.Application.Features.Properties.Dtos;
using Abacasa.Domain.Common.Interfaces;
using MediatR;
using System.Collections.Generic;

namespace Abacasa.Application.Features.Properties.Queries.GetPropertyReminders;

// Hatırlatma hesabı Özet ile ortaktır (PropertyObligationRules.GetRemindersAsync)
public class GetPropertyRemindersQueryHandler : IRequestHandler<GetPropertyRemindersQuery, Result<List<PropertyReminderDto>>>
{
    private readonly IUnitOfWork _unitOfWork;

    public GetPropertyRemindersQueryHandler(IUnitOfWork unitOfWork)
    {
        _unitOfWork = unitOfWork;
    }

    public async Task<Result<List<PropertyReminderDto>>> Handle(GetPropertyRemindersQuery request, CancellationToken cancellationToken)
    {
        return Result<List<PropertyReminderDto>>.Success(
            await PropertyObligationRules.GetRemindersAsync(_unitOfWork, request.Today!.Value));
    }
}
