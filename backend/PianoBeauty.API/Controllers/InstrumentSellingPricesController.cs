using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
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
    public record PriceInput(long ModelId, string Condition, decimal Price, long? BrandId = null);

    [HttpPut]
    public async Task<IActionResult> SetPrice(PriceInput input, CancellationToken ct)
    {
        if (actor.UserId is null) return Unauthorized();
        var condition = InstrumentPricing.ConditionKey(input.Condition);
        if (string.IsNullOrWhiteSpace(input.Condition) || condition is not ("New" or "Used" or "Unrepairable"))
            return BadRequest("Tình trạng nhạc cụ không hợp lệ.");
        if (input.Price < 0 || input.Price > 9999999999999999.99m || decimal.Round(input.Price, 2) != input.Price)
            return BadRequest("Giá bán không hợp lệ.");
        var model = await db.InstrumentModels.AsNoTracking().SingleOrDefaultAsync(m => m.ModelId == input.ModelId, ct);
        if (model is null) return NotFound("Không tìm thấy model.");
        if (input.BrandId.HasValue && input.BrandId != model.BrandId)
            return BadRequest("Model không thuộc thương hiệu đã chọn.");

        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            var group = await db.InstrumentSellingPriceGroups.SingleOrDefaultAsync(p => p.ModelId == input.ModelId && p.Condition == condition, ct);
            var before = group?.SellingPrice.ToString(System.Globalization.CultureInfo.InvariantCulture) ?? "";
            if (group is null)
            {
                group = new InstrumentSellingPriceGroup { ModelId = input.ModelId, Condition = condition };
                db.InstrumentSellingPriceGroups.Add(group);
            }
            group.SellingPrice = input.Price; group.ConfiguredBy = actor.UserId.Value; group.UpdatedAt = DateTime.UtcNow; group.Revision++;
            await db.SaveChangesAsync(ct);
            db.BusinessAuditEntries.Add(new BusinessAuditEntry { EntityType = "InstrumentSellingPriceGroup", EntityId = group.InstrumentSellingPriceGroupId,
                Action = "SellingPrice", BeforeValue = before, AfterValue = input.Price.ToString(System.Globalization.CultureInfo.InvariantCulture), PerformedBy = actor.UserId.Value });
            await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);
        });
        return Ok(new { model.BrandId, input.ModelId, Condition = condition, SellingPrice = input.Price });
    }
}
