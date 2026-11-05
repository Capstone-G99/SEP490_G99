using MediatR;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.WarehouseLocations.Commands;
using PianoBeauty.Application.Features.WarehouseLocations.DTOs;
using PianoBeauty.Application.Features.WarehouseLocations.Queries;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/warehouse-locations")]
[PermissionAuthorize(PermissionCodes.MasterDataRead)]
public class WarehouseLocationsController : ControllerBase
{
    private readonly IMediator _mediator;
    private readonly PianoBeautyDbContext _dbContext;

    public WarehouseLocationsController(IMediator mediator, PianoBeautyDbContext dbContext)
    {
        _mediator = mediator;
        _dbContext = dbContext;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<WarehouseLocationDto>), 200)]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? locationType = null,
        [FromQuery] bool? isActive = true)
    {
        var result = await _mediator.Send(new GetAllWarehouseLocationsQuery(locationType, isActive));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "LOCATION_ERROR", message = result.Error } });
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(WarehouseLocationDetailDto), 200)]
    public async Task<IActionResult> GetById(long id)
    {
        var result = await _mediator.Send(new GetWarehouseLocationByIdQuery(id));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "LOCATION_ERROR", message = result.Error } });
    }

    /// <summary>
    /// Lấy danh sách vị trí trong kho, kèm số lượng Instrument đang cất.
    /// Sort tăng dần theo số lượng (ít nhất trước). Dùng cho dropdown nhập hàng.
    /// </summary>
    [HttpGet("options")]
    [ProducesResponseType(typeof(IReadOnlyList<WarehouseLocationOptionDto>), 200)]
    public async Task<IActionResult> GetOptions([FromQuery] string? locationType = null, [FromQuery] long? warehouseId = null,
        [FromQuery] bool emptyOnly = false)
    {
        var result = await _mediator.Send(new GetWarehouseLocationOptionsQuery(locationType, warehouseId, emptyOnly));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "LOCATION_ERROR", message = result.Error } });
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(WarehouseLocationDto), 201)]
    public async Task<IActionResult> Create([FromBody] CreateWarehouseLocationDto dto)
    {
        var result = await _mediator.Send(new CreateWarehouseLocationCommand(dto));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "LOCATION_ERROR", message = result.Error } });
    }

    [HttpPut("{id}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(WarehouseLocationDto), 200)]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateWarehouseLocationDto dto)
    {
        var result = await _mediator.Send(new UpdateWarehouseLocationCommand(id, dto));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new { error = new { code = "LOCATION_ERROR", message = result.Error } });
    }

    [HttpDelete("{id}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(204)]
    public async Task<IActionResult> Delete(long id)
    {
        var result = await _mediator.Send(new DeleteWarehouseLocationCommand(id));
        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, new { error = new { code = "LOCATION_ERROR", message = result.Error } });
    }

    /// <summary>
    /// Temporary development helper: empties every warehouse position while
    /// preserving the warehouse map and inbound audit history.
    /// </summary>
    [HttpDelete("test-data/inventory")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    public async Task<IActionResult> ClearInventoryTestData()
    {
        var strategy = _dbContext.Database.CreateExecutionStrategy();
        var counts = await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await _dbContext.Database.BeginTransactionAsync();

            var detachedReceivingInstruments = await _dbContext.ReceivingInstruments
                .Where(item => item.LocationId != null || item.MaterialisedInstrumentId != null)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(item => item.LocationId, (long?)null)
                    .SetProperty(item => item.MaterialisedInstrumentId, (long?)null));

            var detachedQuantityEntries = await _dbContext.ReceivingQuantityEntries
                .Where(item => item.LocationId != null)
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(item => item.LocationId, (long?)null));

            var clearedInstruments = await _dbContext.Instruments
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(item => item.LocationId, (long?)null)
                    .SetProperty(item => item.Status, "Scrapped")
                    .SetProperty(item => item.UpdatedAt, DateTime.UtcNow));

            var clearedAccessories = await _dbContext.Accessories
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(item => item.LocationId, (long?)null)
                    .SetProperty(item => item.StockQuantity, 0)
                    .SetProperty(item => item.UpdatedAt, DateTime.UtcNow));

            var clearedSpareParts = await _dbContext.SpareParts
                .ExecuteUpdateAsync(setters => setters
                    .SetProperty(item => item.LocationId, (long?)null)
                    .SetProperty(item => item.StockQuantity, 0)
                    .SetProperty(item => item.UpdatedAt, DateTime.UtcNow));

            await transaction.CommitAsync();
            return new
            {
                clearedInstruments,
                clearedAccessories,
                clearedSpareParts,
                detachedReceivingInstruments,
                detachedQuantityEntries,
            };
        });

        return Ok(counts);
    }
}
