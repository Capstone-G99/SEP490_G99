using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using MySqlConnector;
using System.Text.Json;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/instrument-selling-prices")]
[Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
public class InstrumentSellingPricesController(PianoBeautyDbContext db, ICurrentUserService actor) : ControllerBase
{
    public record PriceInput(long ModelId, string Condition, decimal? Price, long? BrandId = null);
    public record InstrumentPriceInput(decimal? Price);

    [HttpGet]
    public async Task<IActionResult> GetPrices(CancellationToken ct)
        => Ok(await db.InstrumentSellingPriceGroups.AsNoTracking().OrderBy(price => price.ModelId).ThenBy(price => price.Condition)
            .Select(price => new { price.ModelId, price.Condition, Price = price.SellingPrice, price.Revision }).ToListAsync(ct));

    [HttpPut]
    public async Task<IActionResult> SetPrice(PriceInput input, CancellationToken ct)
    {
        if (!actor.UserId.HasValue) return Unauthorized();
        if (!InstrumentSellingPrices.IsValidPrice(input.Price)) return BadRequest("Giá bán phải từ 0, có tối đa 2 chữ số thập phân và không vượt giới hạn cho phép.");
        var condition = InstrumentPricing.ConditionKey(input.Condition);
        if (condition is not ("New" or "Used" or "Unrepairable")) return BadRequest("Phân loại đàn không hợp lệ.");
        var model = await db.InstrumentModels.AsNoTracking().SingleOrDefaultAsync(item => item.ModelId == input.ModelId, ct);
        if (model is null || input.BrandId.HasValue && input.BrandId.Value != model.BrandId)
            return BadRequest("Model hoặc thương hiệu không hợp lệ.");

        try
        {
            var strategy = db.Database.CreateExecutionStrategy();
            var attempt = 0;
            return await strategy.ExecuteAsync(async () =>
            {
                if (attempt++ > 0) db.ChangeTracker.Clear();
                await using var transaction = db.Database.IsRelational() ? await db.Database.BeginTransactionAsync(ct) : null;
                var group = await db.InstrumentSellingPriceGroups.AsTracking()
                    .SingleOrDefaultAsync(price => price.ModelId == input.ModelId && price.Condition == condition, ct);
                var before = group is null ? "" : GroupSnapshot(group);
                if (group is null)
                {
                    group = new InstrumentSellingPriceGroup { ModelId = input.ModelId, Condition = condition };
                    db.InstrumentSellingPriceGroups.Add(group);
                }
                group.SellingPrice = input.Price!.Value;
                group.Revision++;
                group.UpdatedAt = DateTime.UtcNow;
                group.ConfiguredBy = actor.UserId.Value;
                await db.SaveChangesAsync(ct);
                Audit("InstrumentSellingPriceGroup", group.InstrumentSellingPriceGroupId, "SetPrice", before, GroupSnapshot(group));
                await db.SaveChangesAsync(ct);
                if (transaction is not null) await transaction.CommitAsync(ct);
                return (IActionResult)Ok(new { group.ModelId, group.Condition, Price = group.SellingPrice, group.Revision });
            });
        }
        catch (DbUpdateConcurrencyException) { return PriceConflict(); }
        catch (DbUpdateException exception) when (exception.InnerException is MySqlException { Number: 1062 }) { return PriceConflict(); }
    }

    [HttpGet("instruments/{instrumentId:long}")]
    public async Task<IActionResult> GetInstrumentPrice(long instrumentId, CancellationToken ct)
    {
        var instrument = await db.Instruments.AsNoTracking().SingleOrDefaultAsync(item => item.InstrumentId == instrumentId, ct);
        if (instrument is null) return NotFound("Không tìm thấy đàn.");
        await InstrumentSellingPrices.ApplyAsync(db, [instrument], ct);
        return Ok(new { instrument.InstrumentId, instrument.SellingPrice, instrument.GroupSellingPrice, instrument.SellingPriceOverride });
    }

    [HttpPut("instruments/{instrumentId:long}")]
    public async Task<IActionResult> SetInstrumentPrice(long instrumentId, InstrumentPriceInput input, CancellationToken ct)
    {
        if (!actor.UserId.HasValue) return Unauthorized();
        if (!InstrumentSellingPrices.IsValidPrice(input.Price)) return BadRequest("Giá bán riêng phải từ 0 và có tối đa 2 chữ số thập phân.");
        if (!await db.Instruments.AnyAsync(item => item.InstrumentId == instrumentId, ct)) return NotFound("Không tìm thấy đàn.");
        var price = await db.InstrumentSellingPriceOverrides.AsTracking().SingleOrDefaultAsync(item => item.InstrumentId == instrumentId, ct);
        var before = JsonSerializer.Serialize(price?.SellingPrice);
        if (price is null)
        {
            price = new InstrumentSellingPriceOverride { InstrumentId = instrumentId };
            db.InstrumentSellingPriceOverrides.Add(price);
        }
        price.SellingPrice = input.Price!.Value;
        price.Revision++;
        price.UpdatedAt = DateTime.UtcNow;
        price.ConfiguredBy = actor.UserId.Value;
        Audit("InstrumentSellingPriceOverride", instrumentId, "SetPrice", before, JsonSerializer.Serialize(price.SellingPrice));
        try { await db.SaveChangesAsync(ct); }
        catch (DbUpdateConcurrencyException) { return PriceConflict(); }
        catch (DbUpdateException exception) when (exception.InnerException is MySqlException { Number: 1062 }) { return PriceConflict(); }
        return await GetInstrumentPrice(instrumentId, ct);
    }

    [HttpDelete("instruments/{instrumentId:long}")]
    public async Task<IActionResult> ResetInstrumentPrice(long instrumentId, CancellationToken ct)
    {
        if (!actor.UserId.HasValue) return Unauthorized();
        if (!await db.Instruments.AnyAsync(item => item.InstrumentId == instrumentId, ct)) return NotFound("Không tìm thấy đàn.");
        var price = await db.InstrumentSellingPriceOverrides.AsTracking().SingleOrDefaultAsync(item => item.InstrumentId == instrumentId, ct);
        if (price is not null)
        {
            db.InstrumentSellingPriceOverrides.Remove(price);
            Audit("InstrumentSellingPriceOverride", instrumentId, "UseGroupPrice", JsonSerializer.Serialize(price.SellingPrice), "null");
            try { await db.SaveChangesAsync(ct); }
            catch (DbUpdateConcurrencyException) { return PriceConflict(); }
        }
        return await GetInstrumentPrice(instrumentId, ct);
    }

    private void Audit(string type, long id, string action, string before, string after)
        => db.BusinessAuditEntries.Add(new BusinessAuditEntry { EntityType = type, EntityId = id, Action = action,
            BeforeValue = before, AfterValue = after, PerformedBy = actor.UserId!.Value });

    private ConflictObjectResult PriceConflict() => Conflict("Giá bán vừa được thay đổi. Vui lòng tải lại trước khi lưu.");
    private static string GroupSnapshot(InstrumentSellingPriceGroup group)
        => JsonSerializer.Serialize(new { group.ModelId, group.Condition, group.SellingPrice, group.Revision });
}
