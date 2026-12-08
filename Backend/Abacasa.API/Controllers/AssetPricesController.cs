using Abacasa.Domain.Common.Enums;
using Abacasa.API.Filters;
using Abacasa.Application.Features.AssetPrices.Commands.CreateAssetPrice;
using Abacasa.Application.Features.AssetPrices.Commands.DeleteAssetPrice;
using Abacasa.Application.Features.AssetPrices.Commands.UpdateAssetPrice;
using Abacasa.Application.Features.AssetPrices.Dtos;
using Abacasa.Application.Features.AssetPrices.Queries.GetAllAssetPrices;
using Abacasa.Application.Features.AssetPrices.Queries.GetAssetPriceById;
using Abacasa.Application.Features.AssetPrices.Queries.GetAssetPriceSources;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace Abacasa.API.Controllers;

// Varlık fiyat listesi; yol sözleşmede /api/asset-prices (izin adı AssetPrices'ın kebab-case hali)
[Authorize]
[Route("api/asset-prices")]
[RequireModule(HouseholdModule.Assets)]
public class AssetPricesController : BaseController
{
    private readonly IMediator _mediator;

    public AssetPricesController(IMediator mediator)
    {
        _mediator = mediator;
    }

    /// <summary>
    /// Get the household's asset price list with pagination, ordered by name; each with its live asset count
    /// </summary>
    [HttpGet]
    [Authorize(Policy = "assetprices.read")]
    [ProducesResponseType(typeof(IEnumerable<AssetPriceDto>), 200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    public async Task<IActionResult> GetAllAssetPrices(
        [FromQuery] int page = 1,
        [FromQuery] int? pageNumber = null,
        [FromQuery] int pageSize = 10,
        [FromQuery] string? searchTerm = null)
    {
        var result = await _mediator.Send(new GetAllAssetPricesQuery
        {
            // pageNumber, diğer listelerdeki page ile eş anlamlıdır
            Page = pageNumber ?? page,
            PageSize = pageSize,
            SearchTerm = searchTerm
        });
        return HandlePagedResult(result);
    }

    /// <summary>
    /// Automatic price sources (whitelist order) with their latest market buying/selling prices; name follows the request language
    /// </summary>
    [HttpGet("sources")]
    [Authorize(Policy = "assetprices.read")]
    [ProducesResponseType(typeof(IEnumerable<AssetPriceSourceDto>), 200)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    public async Task<IActionResult> GetAssetPriceSources()
    {
        var result = await _mediator.Send(new GetAssetPriceSourcesQuery());
        return HandleResult(result);
    }

    /// <summary>
    /// Get asset price by ID
    /// </summary>
    [HttpGet("{id:int}")]
    [Authorize(Policy = "assetprices.read")]
    [ProducesResponseType(typeof(AssetPriceDto), 200)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    public async Task<IActionResult> GetAssetPriceById(int id)
    {
        var result = await _mediator.Send(new GetAssetPriceByIdQuery { Id = id });
        return HandleResult(result);
    }

    /// <summary>
    /// Create an asset price: automatic (marketSource; unit forced, price/priceDate ignored) or manual (price per unit in TRY; price date required when a price is given)
    /// </summary>
    [HttpPost]
    [Authorize(Policy = "assetprices.create")]
    [ProducesResponseType(typeof(AssetPriceDto), 201)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    public async Task<IActionResult> CreateAssetPrice([FromBody] SaveAssetPriceDto dto)
    {
        var result = await _mediator.Send(new CreateAssetPriceCommand
        {
            Name = dto.Name,
            Unit = dto.Unit,
            MarketSource = dto.MarketSource,
            Price = dto.Price,
            PriceDate = dto.PriceDate
        });

        if (result.IsSuccess)
            return CreatedAtAction(
                nameof(GetAssetPriceById),
                new { id = result.Value.Id },
                new { success = true, data = result.Value });

        return HandleResult(result);
    }

    /// <summary>
    /// Update an asset price
    /// </summary>
    [HttpPut("{id:int}")]
    [Authorize(Policy = "assetprices.update")]
    [ProducesResponseType(typeof(AssetPriceDto), 200)]
    [ProducesResponseType(400)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    public async Task<IActionResult> UpdateAssetPrice(int id, [FromBody] SaveAssetPriceDto dto)
    {
        var result = await _mediator.Send(new UpdateAssetPriceCommand
        {
            Id = id,
            Name = dto.Name,
            Unit = dto.Unit,
            MarketSource = dto.MarketSource,
            Price = dto.Price,
            PriceDate = dto.PriceDate
        });
        return HandleResult(result);
    }

    /// <summary>
    /// Delete an asset price (soft delete). Prices used by live assets cannot be deleted (409).
    /// </summary>
    [HttpDelete("{id:int}")]
    [Authorize(Policy = "assetprices.delete")]
    [ProducesResponseType(200)]
    [ProducesResponseType(401)]
    [ProducesResponseType(403)]
    [ProducesResponseType(404)]
    [ProducesResponseType(409)]
    public async Task<IActionResult> DeleteAssetPrice(int id)
    {
        var result = await _mediator.Send(new DeleteAssetPriceCommand { Id = id });
        return HandleResult(result);
    }
}
