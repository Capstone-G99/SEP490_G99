using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed partial class BusinessInventoryRepository
{
    public async Task<Result<BusinessInventoryResponseDto>> GetCustomerReturnsAsync(CancellationToken ct)
    {
        return Ok(await db.CustomerReturns
            .AsNoTracking()
            .OrderByDescending(r => r.CreatedAt)
        .Select(r => new
        {
            r.CustomerReturnId,
            r.OutboundOrderItemId,
            r.Item.OutboundOrderId,
            r.Item.OutboundOrder.OrderCode,
            r.Item.InstrumentId,
            r.Item.Instrument.InventoryNumber,
            r.Status,
            r.Reason,
            r.LocationId,
            r.ReceivedAt
        })
            .ToListAsync(ct));
    }

    public async Task<Result<BusinessInventoryResponseDto>> RequestCustomerReturnAsync(CreateCustomerReturnDto input, CancellationToken ct)
    {
        var item = await db.OutboundOrderItems
            .Include(i => i.Instrument)
            .Include(i => i.OutboundOrder)
            .SingleOrDefaultAsync(i => i.OutboundOrderItemId == input.OutboundOrderItemId, ct);
        if (item is null || !item.WasIssued || item.SalePrice == null || item.CostPrice == null || !item.OutboundOrder.DeliveredAt.HasValue || item.OutboundOrder.IsBusinessCompleted)
        {
            return Conflict("Sản phẩm chưa giao, chưa đối chiếu giá hoặc đơn đã chốt. Mở lại đơn trước khi nhận hoàn.");
        }

        if (InventoryLifecycle.NormalizeCondition(item.IssuedCondition ?? item.Instrument.Condition) == "Unrepairable")
        {
            return Conflict("Hàng thanh lý không được hoàn.");
        }

        if (await db.CustomerReturns.AnyAsync(r => r.OutboundOrderItemId == input.OutboundOrderItemId || r.RequestKey == input.RequestKey, ct))
        {
            return Conflict("Sản phẩm đã có yêu cầu hoàn.");
        }

        db.CustomerReturns.Add(new CustomerReturn { OutboundOrderItemId = item.OutboundOrderItemId, RequestKey = input.RequestKey, Reason = input.Reason.Trim(), CreatedBy = actor.UserId!.Value });
        item.OutboundOrder.Revision++;
        await db.SaveChangesAsync(ct);
        return Ok();
    }

    public async Task<Result<BusinessInventoryResponseDto>> ReceiveCustomerReturnAsync(long id, ReceiveCustomerReturnDto input, CancellationToken ct)
    {
        if (!await db.WarehouseLocations.AnyAsync(l => l.LocationId == input.LocationId && l.IsActive && l.LocationType == "INSTRUMENT", ct))
        {
            return BadRequest("Vị trí không hợp lệ.");
        }

        Result<BusinessInventoryResponseDto>? failure = null;
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            var record = await db.CustomerReturns
                .Include(r => r.Item)
                .ThenInclude(i => i.Instrument)
                .Include(r => r.Item)
                .ThenInclude(i => i.OutboundOrder)
                .SingleOrDefaultAsync(r => r.CustomerReturnId == id, ct);
            if (record is null)
            {
                failure = NotFound();
                return;
            }
            if (InventoryLifecycle.NormalizeCondition(record.Item.IssuedCondition ?? record.Item.Instrument.Condition) == "Unrepairable")
            {
                failure = Conflict("Hàng thanh lý không được hoàn.");
                return;
            }
            if (record.Status != "Requested" || record.Item.Instrument.Status is not ("Sold" or "Scrapped") || record.Item.OutboundOrder.IsBusinessCompleted)
            {
                failure = Conflict("Hàng đã nhận hoặc trạng thái đã thay đổi.");
                return;
            }
            if (await InstrumentStorageAvailability.IsOccupied(db, input.LocationId, ct))
            {
                failure = Conflict("Ô đã có đàn hoặc đang được giữ chỗ nhập hàng. Chọn ô trống khác.");
                return;
            }
            record.Status = "Received";
            record.LocationId = input.LocationId;
            record.ReceivedAt = DateTime.UtcNow;
            record.ReceivedBy = actor.UserId;
            record.Item.Instrument.Status = "PendingInspection";
            record.Item.Instrument.LocationId = input.LocationId;
            record.Item.Instrument.UpdatedAt = DateTime.UtcNow;
            var knownRepairCost = await InventoryValuation.SpentRepairCostAsync(db, record.Item.InstrumentId, ct);
            record.Item.Instrument.CostBasisAdjustment = record.Item.CostPrice!.Value - record.Item.Instrument.PurchasePrice - knownRepairCost;
            record.Item.Instrument.CurrentCostPrice = record.Item.CostPrice.Value;
            record.Item.OutboundOrder.Revision++;
            AddMovement(record.Item.Instrument, "CustomerReturn", "CustomerReturn", id, record.Reason);
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        });
        return failure ?? Ok();
    }

    public async Task<Result<BusinessInventoryResponseDto>> InspectCustomerReturnAsync(long id, InspectCustomerReturnDto input, CancellationToken ct)
    {
        var record = await db.CustomerReturns
            .Include(r => r.Item)
            .ThenInclude(i => i.Instrument)
            .SingleOrDefaultAsync(r => r.CustomerReturnId == id, ct);
        if (record is null)
        {
            return NotFound();
        }

        if (record.Status != "Received" || record.Item.Instrument.Status != "PendingInspection")
        {
            return Conflict("Hàng không còn chờ kiểm định.");
        }

        var instrument = record.Item.Instrument;
        record.Status = "Inspected";
        if (input.Result == "Passed")
        {
            instrument.Status = InventoryLifecycle.NormalizeCondition(instrument.Condition) == "Unrepairable" ? "PendingDisposal" : "Available";
        }
        else
        {
            instrument.Condition = "Used";
            instrument.Status = "Out-for-repair";
            if (input.Result == "Unrepairable")
            {
                db.InstrumentAssessments.Add(new InstrumentAssessment
                {
                    InstrumentId = instrument.InstrumentId,
                    IsUnrepairable = true,
                    Reason = "Kiểm định hàng hoàn: không thể sửa chữa",
                    ReportedBy = actor.UserId!.Value
                });
            }
        }
        instrument.UpdatedAt = DateTime.UtcNow;
        await InventoryValuation.AssignVersionAsync(db, instrument, ct);
        await db.SaveChangesAsync(ct);
        return Ok();
    }
}
