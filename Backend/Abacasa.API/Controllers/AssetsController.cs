using Abacasa.API.Filters;
using Abacasa.Application.Features.Assets.Commands.CreateAsset;
using Abacasa.Application.Features.Assets.Commands.DeleteAsset;
using Abacasa.Application.Features.Assets.Commands.UpdateAsset;
using Abacasa.Application.Features.Assets.Dtos;
using Abacasa.Application.Features.Assets.Queries.GetAllAssets;
using Abacasa.Application.Features.Assets.Queries.GetAssetById;
using Abacasa.Application.Features.Assets.Queries.GetAssetSummary;
using Abacasa.Domain.Common.Enums;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Abacasa.API.Controllers;

[Authorize]
[RequireModule(HouseholdModule.Assets)]
public class AssetsController : BaseController
{
    private readonly IMediator _mediator;

    public AssetsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    /// <summary>
    /// Get assets of the current household with pagination, ordered by owner name (household last), kind and name;
    /// each with its value in TRY as of today. ownerPersonId = 0 returns only household (ownerless) assets.
    /// </summary>
    [HttpGet]
    [Authorize(Policy = "assets.read")]
    [ProducesResponseType(typeof(IEnumerable<AssetDto>), 200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    public async Task<IActionResult> GetAllAssets(
        [FromQuery] int page = 1,
        [FromQuery] int? pageNumber = null,
        [FromQuery] int pageSize = 10,
        [FromQuery] string? searchTerm = null,
        [FromQuery] int? ownerPersonId = null,
        [FromQuery] AssetKind? kind = null)
    {
        var result = await _mediator.Send(new GetAllAssetsQuery
        {
            // pageNumber, diğer listelerdeki page ile eş anlamlıdır
            Page = pageNumber ?? page,
            PageSize = pageSize,
            SearchTerm = searchTerm,
            OwnerPersonId = ownerPersonId,
            Kind = kind
        });
        return HandlePagedResult(result);
    }

    /// <summary>
    /// Wealth summary of all assets as of today: total, by person (household last) and by kind.
    /// Assets without a known value are excluded from totals and counted in missingValueCount.
    /// </summary>
    [HttpGet("summary")]
    [Authorize(Policy = "assets.read")]
    [ProducesResponseType(typeof(AssetSummaryDto), 200)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    public async Task<IActionResult> GetAssetSummary()
    {
        var result = await _mediator.Send(new GetAssetSummaryQuery());
        return HandleResult(result);
    }

    /// <summary>
    /// Get asset by ID
    /// </summary>
    [HttpGet("{id:int}")]
    [Authorize(Policy = "assets.read")]
    [ProducesResponseType(typeof(AssetDto), 200)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    public async Task<IActionResult> GetAssetById(int id)
    {
        var result = await _mediator.Send(new GetAssetByIdQuery { Id = id });
        return HandleResult(result);
    }

    /// <summary>
    /// Create an asset. Fields not belonging to the valuation are cleared.
    /// </summary>
    [HttpPost]
    [Authorize(Policy = "assets.create")]
    [ProducesResponseType(typeof(AssetDto), 201)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    public async Task<IActionResult> CreateAsset([FromBody] SaveAssetDto dto)
    {
        var result = await _mediator.Send(new CreateAssetCommand
        {
            Name = dto.Name,
            Kind = dto.Kind,
            OwnerPersonId = dto.OwnerPersonId,
            Valuation = dto.Valuation,
            Currency = dto.Currency,
            AssetPriceId = dto.AssetPriceId,
            Quantity = dto.Quantity,
            Unit = dto.Unit,
            ManualValue = dto.ManualValue,
            Note = dto.Note
        });

        if (result.IsSuccess)
            return CreatedAtAction(
                nameof(GetAssetById),
                new { id = result.Value.Id },
                new { success = true, data = result.Value });

        return HandleResult(result);
    }

    /// <summary>
    /// Update an asset. Fields not belonging to the valuation are cleared.
    /// </summary>
    [HttpPut("{id:int}")]
    [Authorize(Policy = "assets.update")]
    [ProducesResponseType(typeof(AssetDto), 200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    public async Task<IActionResult> UpdateAsset(int id, [FromBody] SaveAssetDto dto)
    {
        var result = await _mediator.Send(new UpdateAssetCommand
        {
            Id = id,
            Name = dto.Name,
            Kind = dto.Kind,
            OwnerPersonId = dto.OwnerPersonId,
            Valuation = dto.Valuation,
            Currency = dto.Currency,
            AssetPriceId = dto.AssetPriceId,
            Quantity = dto.Quantity,
            Unit = dto.Unit,
            ManualValue = dto.ManualValue,
            Note = dto.Note
        });
        return HandleResult(result);
    }

    /// <summary>
    /// Delete an asset (soft delete)
    /// </summary>
    [HttpDelete("{id:int}")]
    [Authorize(Policy = "assets.delete")]
    [ProducesResponseType(200)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    public async Task<IActionResult> DeleteAsset(int id)
    {
        var result = await _mediator.Send(new DeleteAssetCommand { Id = id });
        return HandleResult(result);
    }
}
