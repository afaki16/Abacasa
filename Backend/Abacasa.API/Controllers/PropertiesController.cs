using Abacasa.Domain.Common.Enums;
using Abacasa.API.Filters;
using Abacasa.Application.Features.Properties.Commands.CreateProperty;
using Abacasa.Application.Features.Properties.Commands.CreatePropertyObligation;
using Abacasa.Application.Features.Properties.Commands.DeleteProperty;
using Abacasa.Application.Features.Properties.Commands.DeletePropertyObligation;
using Abacasa.Application.Features.Properties.Commands.UpdateProperty;
using Abacasa.Application.Features.Properties.Commands.UpdatePropertyObligation;
using Abacasa.Application.Features.Properties.Dtos;
using Abacasa.Application.Features.Properties.Queries.GetAllProperties;
using Abacasa.Application.Features.Properties.Queries.GetPropertiesYearSummary;
using Abacasa.Application.Features.Properties.Queries.GetPropertyById;
using Abacasa.Application.Features.Properties.Queries.GetPropertyObligations;
using Abacasa.Application.Features.Properties.Queries.GetPropertyReminders;
using Abacasa.Application.Features.Properties.Queries.GetPropertyYearSummary;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Abacasa.API.Controllers;

[Authorize]
[RequireModule(HouseholdModule.Properties)]
public class PropertiesController : BaseController
{
    private readonly IMediator _mediator;

    public PropertiesController(IMediator mediator)
    {
        _mediator = mediator;
    }

    /// <summary>
    /// Get properties of the current household with pagination, ordered by name; each with its current record per type
    /// </summary>
    [HttpGet]
    [Authorize(Policy = "properties.read")]
    [ProducesResponseType(typeof(IEnumerable<PropertyDto>), 200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    public async Task<IActionResult> GetAllProperties(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10,
        [FromQuery] string searchTerm = null,
        [FromQuery] bool? isActive = null)
    {
        var result = await _mediator.Send(new GetAllPropertiesQuery
        {
            Page = page,
            PageSize = pageSize,
            SearchTerm = searchTerm,
            IsActive = isActive
        });
        return HandlePagedResult(result);
    }

    /// <summary>
    /// Reminders: current records of active properties valid until today + 30 days or overdue, ordered by valid-until
    /// </summary>
    [HttpGet("upcoming")]
    [Authorize(Policy = "properties.read")]
    [ProducesResponseType(typeof(IEnumerable<PropertyReminderDto>), 200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    public async Task<IActionResult> GetPropertyReminders([FromQuery] DateOnly? today = null)
    {
        var result = await _mediator.Send(new GetPropertyRemindersQuery { Today = today });
        return HandleResult(result);
    }

    /// <summary>
    /// Yearly income/expense summary of every property (active ones, and inactive ones with data that year)
    /// </summary>
    [HttpGet("summary")]
    [Authorize(Policy = "properties.read")]
    [ProducesResponseType(typeof(PropertiesYearSummaryDto), 200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    public async Task<IActionResult> GetPropertiesYearSummary([FromQuery] int year)
    {
        var result = await _mediator.Send(new GetPropertiesYearSummaryQuery { Year = year });
        return HandleResult(result);
    }

    /// <summary>
    /// Get property by ID
    /// </summary>
    [HttpGet("{id:int}")]
    [Authorize(Policy = "properties.read")]
    [ProducesResponseType(typeof(PropertyDto), 200)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    public async Task<IActionResult> GetPropertyById(int id)
    {
        var result = await _mediator.Send(new GetPropertyByIdQuery { Id = id });
        return HandleResult(result);
    }

    /// <summary>
    /// Yearly income/expense summary of one property
    /// </summary>
    [HttpGet("{id:int}/summary")]
    [Authorize(Policy = "properties.read")]
    [ProducesResponseType(typeof(PropertyYearSummaryDto), 200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    public async Task<IActionResult> GetPropertyYearSummary(int id, [FromQuery] int year)
    {
        var result = await _mediator.Send(new GetPropertyYearSummaryQuery { PropertyId = id, Year = year });
        return HandleResult(result);
    }

    /// <summary>
    /// Create a property
    /// </summary>
    [HttpPost]
    [Authorize(Policy = "properties.create")]
    [ProducesResponseType(typeof(PropertyDto), 201)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    public async Task<IActionResult> CreateProperty([FromBody] CreatePropertyDto dto)
    {
        var result = await _mediator.Send(new CreatePropertyCommand
        {
            Name = dto.Name,
            Type = dto.Type,
            OwnerPersonId = dto.OwnerPersonId,
            Address = dto.Address,
            Note = dto.Note
        });

        if (result.IsSuccess)
            return CreatedAtAction(
                nameof(GetPropertyById),
                new { id = result.Value.Id },
                new { success = true, data = result.Value });

        return HandleResult(result);
    }

    /// <summary>
    /// Update a property
    /// </summary>
    [HttpPut("{id:int}")]
    [Authorize(Policy = "properties.update")]
    [ProducesResponseType(typeof(PropertyDto), 200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    public async Task<IActionResult> UpdateProperty(int id, [FromBody] UpdatePropertyDto dto)
    {
        var result = await _mediator.Send(new UpdatePropertyCommand
        {
            Id = id,
            Name = dto.Name,
            Type = dto.Type,
            OwnerPersonId = dto.OwnerPersonId,
            Address = dto.Address,
            IsActive = dto.IsActive,
            Note = dto.Note
        });
        return HandleResult(result);
    }

    /// <summary>
    /// Delete a property (soft delete). Properties with records, or referenced by expenses,
    /// ledger items or recurring payments cannot be deleted (409).
    /// </summary>
    [HttpDelete("{id:int}")]
    [Authorize(Policy = "properties.delete")]
    [ProducesResponseType(200)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    [ProducesResponseType(409)]
    public async Task<IActionResult> DeleteProperty(int id)
    {
        var result = await _mediator.Send(new DeletePropertyCommand { Id = id });
        return HandleResult(result);
    }

    /// <summary>
    /// Records (DASK, home insurance, lease contract, other) of a property, latest valid-until first
    /// </summary>
    [HttpGet("{id:int}/obligations")]
    [Authorize(Policy = "properties.read")]
    [ProducesResponseType(typeof(IEnumerable<PropertyObligationDto>), 200)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    public async Task<IActionResult> GetPropertyObligations(int id)
    {
        var result = await _mediator.Send(new GetPropertyObligationsQuery { PropertyId = id });
        return HandleResult(result);
    }

    /// <summary>
    /// Add a record; with CreateExpense a linked expense (bound to the property) is created in the same save
    /// </summary>
    [HttpPost("{id:int}/obligations")]
    [Authorize(Policy = "properties.update")]
    [ProducesResponseType(typeof(PropertyObligationDto), 201)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    public async Task<IActionResult> CreatePropertyObligation(int id, [FromBody] SavePropertyObligationDto dto)
    {
        var result = await _mediator.Send(new CreatePropertyObligationCommand
        {
            PropertyId = id,
            Type = dto.Type,
            Date = dto.Date,
            ValidUntil = dto.ValidUntil,
            Amount = dto.Amount,
            Note = dto.Note,
            CreateExpense = dto.CreateExpense,
            CategoryId = dto.CategoryId,
            PaymentMethodId = dto.PaymentMethodId
        });

        if (result.IsSuccess)
            return StatusCode(201, new { success = true, data = result.Value });

        return HandleResult(result);
    }

    /// <summary>
    /// Update a record; a live linked expense follows its date and amount
    /// </summary>
    [HttpPut("{id:int}/obligations/{obligationId:int}")]
    [Authorize(Policy = "properties.update")]
    [ProducesResponseType(typeof(PropertyObligationDto), 200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    public async Task<IActionResult> UpdatePropertyObligation(int id, int obligationId, [FromBody] SavePropertyObligationDto dto)
    {
        var result = await _mediator.Send(new UpdatePropertyObligationCommand
        {
            PropertyId = id,
            ObligationId = obligationId,
            Type = dto.Type,
            Date = dto.Date,
            ValidUntil = dto.ValidUntil,
            Amount = dto.Amount,
            Note = dto.Note,
            CreateExpense = dto.CreateExpense,
            CategoryId = dto.CategoryId,
            PaymentMethodId = dto.PaymentMethodId
        });
        return HandleResult(result);
    }

    /// <summary>
    /// Delete a record (soft delete); a live linked expense is deleted too
    /// </summary>
    [HttpDelete("{id:int}/obligations/{obligationId:int}")]
    [Authorize(Policy = "properties.update")]
    [ProducesResponseType(200)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    public async Task<IActionResult> DeletePropertyObligation(int id, int obligationId)
    {
        var result = await _mediator.Send(new DeletePropertyObligationCommand { PropertyId = id, ObligationId = obligationId });
        return HandleResult(result);
    }
}
