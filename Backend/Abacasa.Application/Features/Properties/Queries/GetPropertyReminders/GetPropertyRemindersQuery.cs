using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Properties.Dtos;
using MediatR;
using System;
using System.Collections.Generic;

namespace Abacasa.Application.Features.Properties.Queries.GetPropertyReminders;

public class GetPropertyRemindersQuery : IRequest<Result<List<PropertyReminderDto>>>
{
    /// İstemcinin bugünü; sunucu saat dilimine bağımlı olmamak için
    public DateOnly? Today { get; set; }
}
