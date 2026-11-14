using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/accessories")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
public class AccessoriesController : ControllerBase
{
    private readonly PianoBeautyDbContext _dbContext;

    public AccessoriesController(PianoBeautyDbContext dbContext)
    {
        _dbContext = dbContext;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] string? search = null, [FromQuery] string? category = null, [FromQuery] long? locationId = null)
    {
        var query = _dbContext.Accessories.Include(a => a.Location).AsQueryable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var s = search.Trim().ToLower();
            query = query.Where(a => a.AccessoryName.ToLower().Contains(s) || a.AccessoryCode.ToLower().Contains(s));
        }

        if (!string.IsNullOrWhiteSpace(category))
        {
            var c = category.Trim().ToLower();
            query = query.Where(a => a.Category != null && a.Category.ToLower() == c);
        }

        if (locationId.HasValue)
        {
            query = query.Where(a => a.LocationId == locationId.Value);
        }

        var list = await query.OrderByDescending(a => a.CreatedAt).ToListAsync();
        return Ok(list);
    }

    [HttpGet("{id:long}")]
    public async Task<IActionResult> GetById(long id)
    {
        var item = await _dbContext.Accessories.Include(a => a.Location).FirstOrDefaultAsync(a => a.AccessoryId == id);
        if (item == null) return NotFound(new { message = "Không tìm thấy phụ kiện" });
        return Ok(item);
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    public async Task<IActionResult> Create([FromBody] CreateAccessoryDto dto)
    {
        if (string.IsNullOrWhiteSpace(dto.AccessoryName))
            return BadRequest(new { message = "Tên phụ kiện không được để trống" });

        var accessory = BuildAccessory(dto);
        _dbContext.Accessories.Add(accessory);
        await _dbContext.SaveChangesAsync();

        return CreatedAtAction(nameof(GetById), new { id = accessory.AccessoryId }, accessory);
    }

    internal static Accessory BuildAccessory(CreateAccessoryDto dto)
    {
        var code = string.IsNullOrWhiteSpace(dto.AccessoryCode)
            ? $"ACC-{DateTime.UtcNow:yyyyMMdd}-{Guid.NewGuid().ToString("N")[..6].ToUpper()}"
            : dto.AccessoryCode.Trim();

        return new Accessory
        {
            AccessoryCode = code,
            AccessoryName = dto.AccessoryName.Trim(),
            Category = dto.Category?.Trim() ?? "Phụ kiện khác",
            Brand = string.IsNullOrWhiteSpace(dto.Brand) ? null : dto.Brand.Trim(),
            Unit = string.IsNullOrWhiteSpace(dto.Unit) ? "Cái" : dto.Unit.Trim(),
            StockQuantity = dto.StockQuantity > 0 ? dto.StockQuantity : 1,
            PurchasePrice = dto.PurchasePrice >= 0 ? dto.PurchasePrice : 0,
            UnitPrice = dto.UnitPrice >= 0 ? dto.UnitPrice : dto.PurchasePrice,
            LocationId = dto.LocationId,
            Notes = dto.Notes,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

    }

    [HttpPut("{id:long}")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateAccessoryDto dto)
    {
        var item = await _dbContext.Accessories.FindAsync(id);
        if (item == null) return NotFound(new { message = "Không tìm thấy phụ kiện" });

        if (!string.IsNullOrWhiteSpace(dto.AccessoryCode)) item.AccessoryCode = dto.AccessoryCode.Trim();
        if (!string.IsNullOrWhiteSpace(dto.AccessoryName)) item.AccessoryName = dto.AccessoryName.Trim();
        if (dto.Category != null) item.Category = dto.Category.Trim();
        if (dto.Brand != null) item.Brand = string.IsNullOrWhiteSpace(dto.Brand) ? null : dto.Brand.Trim();
        if (!string.IsNullOrWhiteSpace(dto.Unit)) item.Unit = dto.Unit.Trim();
        if (dto.StockQuantity.HasValue) item.StockQuantity = Math.Max(0, dto.StockQuantity.Value);
        if (dto.PurchasePrice.HasValue) item.PurchasePrice = Math.Max(0, dto.PurchasePrice.Value);
        if (dto.UnitPrice.HasValue) item.UnitPrice = Math.Max(0, dto.UnitPrice.Value);
        if (dto.LocationId.HasValue) item.LocationId = dto.LocationId.Value <= 0 ? null : dto.LocationId.Value;
        if (dto.Notes != null) item.Notes = dto.Notes;
        item.UpdatedAt = DateTime.UtcNow;

        await _dbContext.SaveChangesAsync();
        return Ok(item);
    }

    [HttpDelete("{id:long}")]
    [PermissionAuthorize(PermissionCodes.InventoryWrite)]
    public async Task<IActionResult> Delete(long id)
    {
        var item = await _dbContext.Accessories.FindAsync(id);
        if (item == null) return NotFound(new { message = "Không tìm thấy phụ kiện" });

        _dbContext.Accessories.Remove(item);
        await _dbContext.SaveChangesAsync();
        return NoContent();
    }
}

public class CreateAccessoryDto
{
    public string? AccessoryCode { get; set; }
    public string AccessoryName { get; set; } = null!;
    public string? Category { get; set; }
    public string? Brand { get; set; }
    public string? Unit { get; set; }
    public int StockQuantity { get; set; } = 1;
    public decimal PurchasePrice { get; set; }
    public decimal UnitPrice { get; set; }
    public long? LocationId { get; set; }
    public string? Notes { get; set; }
}

public class UpdateAccessoryDto
{
    public string? AccessoryCode { get; set; }
    public string? AccessoryName { get; set; }
    public string? Category { get; set; }
    public string? Brand { get; set; }
    public string? Unit { get; set; }
    public int? StockQuantity { get; set; }
    public decimal? PurchasePrice { get; set; }
    public decimal? UnitPrice { get; set; }
    public long? LocationId { get; set; }
    public string? Notes { get; set; }
}

