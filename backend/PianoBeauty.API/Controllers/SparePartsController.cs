using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.SpareParts.Commands;
using PianoBeauty.Application.Features.SpareParts.DTOs;
using PianoBeauty.Application.Features.SpareParts.Queries;

namespace PianoBeauty.API.Controllers;

/// <summary>
/// CRUD endpoints for the spare-part master-data catalogue
/// (piano repair parts: strings, hammers, felts, etc.).
/// All routes require the caller to hold a <c>masterdata.read</c> permission;
/// the write verbs additionally demand <c>masterdata.write</c>.
/// </summary>
[ApiController]
[Route("api/v1/spare-parts")]
[PermissionAuthorize(PermissionCodes.MasterDataRead)]
[Produces("application/json")]
public sealed class SparePartsController : ControllerBase
{
    private readonly IMediator _mediator;

    public SparePartsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    /// <summary>
    /// List spare parts with optional filters.
    /// </summary>
    /// <param name="search">Case-insensitive substring matched against SKU and part name.</param>
    /// <param name="category">Filter by category (e.g. "Strings", "Hammers").</param>
    /// <param name="belowThreshold">When <c>true</c>, only return parts whose stock is at or below their reorder threshold.</param>
    /// <returns>200 with the list of matching spare parts (possibly empty).</returns>
    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<SparePartDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? search = null,
        [FromQuery] string? category = null,
        [FromQuery] bool? belowThreshold = null)
    {
        var result = await _mediator.Send(new GetSparePartsQuery(search, category, belowThreshold));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "SPARE_PART_ERROR",
                    message = result.Error
                }
            });
    }

    /// <summary>
    /// Fetch a single spare part by its primary key.
    /// </summary>
    /// <param name="id">Spare-part identifier.</param>
    /// <returns>200 with the spare part, or 404 if not found.</returns>
    [HttpGet("{id:long}")]
    [ProducesResponseType(typeof(SparePartDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> GetById(long id)
    {
        var result = await _mediator.Send(new GetSparePartByIdQuery(id));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "SPARE_PART_ERROR",
                    message = result.Error
                }
            });
    }

    /// <summary>
    /// Create a new spare-part entry in the catalogue.
    /// </summary>
    /// <param name="dto">Spare-part payload (SKU, name, unit, category, prices, stock, threshold).</param>
    /// <returns>201 with the created spare part, or 400 if validation fails / SKU already exists.</returns>
    [HttpPost]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(SparePartDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Create([FromBody] CreateSparePartDto dto)
    {
        var result = await _mediator.Send(new CreateSparePartCommand(dto));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "SPARE_PART_ERROR",
                    message = result.Error
                }
            });
    }

    /// <summary>
    /// Update an existing spare part (price, threshold, description, etc.).
    /// </summary>
    /// <param name="id">Spare-part identifier to update.</param>
    /// <param name="dto">Fields to change; <c>null</c> values are ignored.</param>
    /// <returns>200 with the updated spare part, 404 if not found, or 400 if no changes were supplied.</returns>
    [HttpPut("{id:long}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(SparePartDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateSparePartDto dto)
    {
        var result = await _mediator.Send(new UpdateSparePartCommand(id, dto));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "SPARE_PART_ERROR",
                    message = result.Error
                }
            });
    }

    /// <summary>
    /// Soft-delete a spare part from the catalogue.
    /// </summary>
    /// <param name="id">Spare-part identifier to delete.</param>
    /// <returns>204 on success, 404 if not found.</returns>
    [HttpDelete("{id:long}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Delete(long id)
    {
        var result = await _mediator.Send(new DeleteSparePartCommand(id));
        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "SPARE_PART_ERROR",
                    message = result.Error
                }
            });
    }
}
