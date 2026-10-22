using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/dispatch-orders")]
[Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,WAREHOUSE_STAFF,STAFF,ACCOUNTANT")]
public class DispatchOrdersController(PianoBeautyDbContext db, ICurrentUserService actor) : ControllerBase
{
    public record UpdateInput(int Revision, string? Status = null, string? PaymentStatus = null,
        decimal? DepositAmount = null, long? ReturnLocationId = null,
        string? ReturnCondition = null, string? ReturnStatus = null,
        string? DeliveryInfo = null, string? OnSiteRepair = null);

    private static string? ExtractSection(string? remarks, string tag)
    {
        if (string.IsNullOrEmpty(remarks)) return null;
        var startTag = $"[{tag}:";
        var startIndex = remarks.IndexOf(startTag, StringComparison.Ordinal);
        if (startIndex < 0) return null;
        startIndex += startTag.Length;
        var endIndex = remarks.IndexOf($":{tag}]", startIndex, StringComparison.Ordinal);
        if (endIndex < 0) return null;
        return remarks.Substring(startIndex, endIndex - startIndex);
    }

    private static string UpsertSection(string? remarks, string tag, string? content)
    {
        var text = remarks ?? string.Empty;
        var startTag = $"[{tag}:";
        var endTag = $":{tag}]";
        var startIndex = text.IndexOf(startTag, StringComparison.Ordinal);
        if (startIndex >= 0)
        {
            var endIndex = text.IndexOf(endTag, startIndex, StringComparison.Ordinal);
            if (endIndex >= 0)
            {
                text = text.Remove(startIndex, (endIndex + endTag.Length) - startIndex).Trim();
            }
        }
        if (!string.IsNullOrWhiteSpace(content))
        {
            var block = $"{startTag}{content}{endTag}";
            text = string.IsNullOrWhiteSpace(text) ? block : $"{text}\n{block}";
        }
        return text;
    }

    private IQueryable<DispatchOrder> Query() => db.DispatchOrders
        .Include(d => d.ReturnReceivingRecord)
        .Include(d => d.OutboundOrder).ThenInclude(o => o.Items).ThenInclude(i => i.Instrument).ThenInclude(i => i.Model).ThenInclude(m => m.Brand);

    private static object View(DispatchOrder d) => new
    {
        d.DispatchOrderId, DispatchCode = $"DSP-{d.OutboundOrderId:D6}", d.OutboundOrderId,
        d.OutboundOrder.OrderCode, OutboundStatus = d.OutboundOrder.Status, d.Status, d.PaymentStatus,
        d.DepositAmount, d.Revision, d.CreatedAt, d.UpdatedAt, d.DispatchedAt, d.DeliveredAt, d.ReturnedAt,
        d.ReturnReceivingRecordId, ReturnReceivingCode = d.ReturnReceivingRecord?.ReceivingCode,
        Remarks = d.OutboundOrder.Remarks,
        DeliveryInfo = ExtractSection(d.OutboundOrder.Remarks, "DELIVERY_INFO"),
        OnSiteRepair = ExtractSection(d.OutboundOrder.Remarks, "ON_SITE_REPAIR"),
        Items = d.OutboundOrder.Items.Where(i => i.WasIssued && !i.ReplacedByItemId.HasValue).Select(i => new
        {
            i.OutboundOrderItemId, i.InstrumentId, i.Instrument.SerialNumber,
            BrandName = i.Instrument.Model.Brand.BrandName, ModelName = i.Instrument.Model.ModelName,
            Condition = i.IssuedCondition ?? i.Instrument.Condition, CurrentCondition = i.Instrument.Condition,
            InstrumentStatus = i.Instrument.Status, i.SalePrice, i.FromLocationId,
            CanReturn = InventoryLifecycle.NormalizeCondition(i.IssuedCondition ?? i.Instrument.Condition) != "Unrepairable"
        })
    };

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken ct) =>
        Ok((await Query().AsNoTracking().OrderByDescending(d => d.CreatedAt).ToListAsync(ct)).Select(View));

    [HttpPut("{id:long}")]
    public async Task<IActionResult> Update(long id, UpdateInput input, CancellationToken ct)
    {
        if (actor.UserId is null) return Unauthorized();
        IActionResult? failure = null;
        DispatchOrder? dispatch = null;
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            db.ChangeTracker.Clear(); failure = null;
            dispatch = await Query().SingleOrDefaultAsync(d => d.DispatchOrderId == id, ct);
            if (dispatch is null) { failure = NotFound(); return; }
            if (dispatch.Revision != input.Revision) { failure = Conflict("Đơn đã thay đổi. Vui lòng tải lại trước khi cập nhật."); return; }
            var nextStatus = input.Status ?? dispatch.Status;
            var nextPayment = input.PaymentStatus ?? dispatch.PaymentStatus;
            if (nextPayment != dispatch.PaymentStatus || input.DepositAmount.HasValue)
            {
                if (!new[] { "BUSINESS_OWNER", "ADMIN", "MANAGER", "WAREHOUSE_MANAGER", "ACCOUNTANT" }.Any(User.IsInRole))
                { failure = Forbid(); return; }
            }
            if (nextPayment is not ("Unpaid" or "Deposit" or "Paid" or "Refunded"))
            { failure = BadRequest("Trạng thái thanh toán không hợp lệ."); return; }
            if (nextStatus != dispatch.Status && !((dispatch.Status == "PendingDispatch" && nextStatus == "Delivering")
                || (dispatch.Status == "Delivering" && nextStatus is "Delivered" or "Returned")))
            { failure = Conflict("Chỉ được chuyển Chờ xuất sang Đang giao, sau đó Đã giao hoặc Hoàn hàng."); return; }
            if (dispatch.Status == "Delivered" && dispatch.PaymentStatus == "Paid" && nextPayment != "Paid")
            { failure = Conflict("Đơn đã giao và thanh toán đầy đủ."); return; }
            if (dispatch.Status == "Returned" && nextPayment is not ("Refunded") && nextPayment != dispatch.PaymentStatus)
            { failure = Conflict("Đơn hoàn hàng chỉ có thể cập nhật Đã hoàn tiền."); return; }
            if (nextPayment == "Refunded" && (nextStatus != "Returned" || dispatch.PaymentStatus == "Unpaid"))
            { failure = BadRequest("Chỉ ghi nhận hoàn tiền cho đơn hoàn hàng đã thu tiền hoặc nhận cọc."); return; }
            var deposit = nextPayment == "Deposit" ? input.DepositAmount ?? dispatch.DepositAmount : dispatch.DepositAmount;
            if (nextPayment == "Deposit" && (deposit <= 0 || deposit > 9999999999999999.99m || decimal.Round(deposit, 2) != deposit))
            { failure = BadRequest("Cần nhập số tiền cọc hợp lệ lớn hơn 0."); return; }
            if (input.DepositAmount.HasValue && nextPayment != "Deposit")
            { failure = BadRequest("Số tiền cọc chỉ được cấu hình khi chọn Đã cọc."); return; }
            var order = dispatch.OutboundOrder;
            var issued = order.Items.Where(i => i.WasIssued && !i.ReplacedByItemId.HasValue).ToList();
            var returning = issued.Where(i => InventoryLifecycle.NormalizeCondition(i.IssuedCondition ?? i.Instrument.Condition) != "Unrepairable").ToList();
            if (nextStatus != dispatch.Status && (issued.Count == 0 || issued.Any(i => i.Instrument.Status != "Dispatching")))
            { failure = Conflict("Sản phẩm không còn ở trạng thái Đang xuất."); return; }
            var returnLocations = new Dictionary<long, long>();
            if (nextStatus == "Returned" && dispatch.Status != "Returned")
            {
                if (returning.Count == 0) { failure = Conflict("Hàng thanh lý không được hoàn. Đơn không có sản phẩm đủ điều kiện nhận lại."); return; }
                if (await db.CustomerReturns.AnyAsync(r => returning.Select(i => i.OutboundOrderItemId).Contains(r.OutboundOrderItemId), ct))
                { failure = Conflict("Sản phẩm đã có phiếu hoàn hàng."); return; }
                var activeLocations = await db.WarehouseLocations.Where(l => l.IsActive).Select(l => l.LocationId).ToListAsync(ct);
                foreach (var item in returning)
                {
                    var locationId = input.ReturnLocationId ?? item.FromLocationId;
                    if (!activeLocations.Contains(locationId)) { failure = BadRequest("Vị trí kho cũ không còn hoạt động. Hãy chọn vị trí nhận hoàn."); return; }
                    returnLocations[item.OutboundOrderItemId] = locationId;
                }
            }

            var now = DateTime.UtcNow;
            var before = $"{dispatch.Status}; {dispatch.PaymentStatus}; deposit={dispatch.DepositAmount}";
            if (nextStatus == "Delivering" && dispatch.Status == "PendingDispatch")
            {
                var effDelivery = input.DeliveryInfo ?? ExtractSection(order.Remarks, "DELIVERY_INFO");
                if (string.IsNullOrWhiteSpace(effDelivery))
                {
                    failure = BadRequest("Trước khi chuyển sang trạng thái Đang giao phải điền đầy đủ thông tin giao hàng.");
                    return;
                }
                dispatch.DispatchedAt = now;
            }
            if (nextStatus == "Delivered" && dispatch.Status == "Delivering")
            {
                dispatch.DeliveredAt = now; order.DeliveredAt = now;
                foreach (var item in issued)
                {
                    item.Instrument.Status = InventoryLifecycle.NormalizeCondition(item.IssuedCondition ?? item.Instrument.Condition) == "Unrepairable" ? "Scrapped" : "Sold";
                    item.Instrument.UpdatedAt = now;
                }
            }
            if (nextStatus == "Returned" && dispatch.Status == "Delivering")
            {
                var isUnrepairable = string.Equals(input.ReturnCondition, "Unrepairable", StringComparison.OrdinalIgnoreCase)
                    || input.OnSiteRepair?.Contains("\"status\":\"Unrepairable\"") == true
                    || ExtractSection(order.Remarks, "ON_SITE_REPAIR")?.Contains("\"status\":\"Unrepairable\"") == true;
                var targetCond = isUnrepairable ? "Unrepairable" : "Used";
                var targetStatus = isUnrepairable ? "PendingDisposal" : "Out-for-repair";

                var receipt = new ReceivingRecord
                {
                    ReceivingCode = $"RCV-RET-{dispatch.DispatchOrderId:D6}", Status = "Completed", CreatedBy = actor.UserId.Value,
                    ReceivedDate = now, CreatedAt = now, UpdatedAt = now,
                    Notes = isUnrepairable
                        ? $"Nhập hoàn từ phiếu xuất {order.OrderCode}; đơn đang xuất DSP-{order.OutboundOrderId:D6}. Đàn không thể sửa chữa — chuyển chờ thanh lý."
                        : $"Nhập hoàn từ phiếu xuất {order.OrderCode}; đơn đang xuất DSP-{order.OutboundOrderId:D6}. Không nhận hàng thanh lý."
                };
                foreach (var item in returning)
                {
                    var instrument = item.Instrument;
                    instrument.Condition = targetCond; instrument.Status = targetStatus;
                    instrument.LocationId = returnLocations[item.OutboundOrderItemId]; instrument.ReceivedAt = now; instrument.UpdatedAt = now;
                    await InventoryValuation.AssignVersionAsync(db, instrument, ct);
                    // Make the price version available to the next returned serial.
                    await db.SaveChangesAsync(ct);
                    receipt.Instruments.Add(new ReceivingInstrument
                    {
                        InstrumentTypeId = instrument.InstrumentTypeId, ModelId = instrument.ModelId,
                        SerialNumber = instrument.SerialNumber, Color = instrument.Color, Size = instrument.Size,
                        Year = instrument.Year, Origin = instrument.Origin, Condition = targetCond, LocationId = instrument.LocationId,
                        PurchasePrice = instrument.PurchasePrice, CurrentCostPrice = instrument.CurrentCostPrice,
                        InspectionResult = "Failed", IsRepairable = !isUnrepairable, MaterialisedInstrumentId = instrument.InstrumentId,
                        Notes = isUnrepairable ? "Hàng hoàn — không thể sửa chữa (chờ thanh lý)" : "Hàng hoàn — chờ sửa chữa",
                        CreatedAt = now, UpdatedAt = now
                    });
                    receipt.QuantityEntries.Add(new ReceivingQuantityEntry
                    {
                        InstrumentTypeId = instrument.InstrumentTypeId, ModelId = instrument.ModelId,
                        LocationId = instrument.LocationId, InstrumentName = instrument.Model.ModelName,
                        ContainerName = $"Hàng hoàn DSP-{order.OutboundOrderId:D6}", Quantity = 1,
                        PurchaseUnitPrice = instrument.PurchasePrice,
                        Notes = $"Serial: {instrument.SerialNumber}; {(isUnrepairable ? "Không thể sửa chữa / Chờ thanh lý" : "Đàn cũ / Chờ sửa chữa")}",
                        ReceivedAt = now, CreatedBy = actor.UserId.Value, CreatedAt = now
                    });
                    db.CustomerReturns.Add(new CustomerReturn
                    {
                        OutboundOrderItemId = item.OutboundOrderItemId, RequestKey = $"dispatch-return-{dispatch.DispatchOrderId}-{item.OutboundOrderItemId}",
                        Reason = receipt.Notes, Status = "Inspected", LocationId = instrument.LocationId,
                        CreatedBy = actor.UserId.Value, ReceivedBy = actor.UserId, CreatedAt = now, ReceivedAt = now
                    });
                    db.InventoryTransactions.Add(new InventoryTransaction
                    {
                        InstrumentId = instrument.InstrumentId, TransactionType = "CustomerReturn", ToLocationId = instrument.LocationId,
                        ReferenceType = "DispatchOrder", ReferenceId = dispatch.DispatchOrderId, PerformedBy = actor.UserId.Value,
                        TransactionDate = now, Notes = receipt.Notes
                    });
                }
                // Liquidated instruments remain with the customer and cannot be put back into inventory.
                foreach (var item in issued.Except(returning)) { item.Instrument.Status = "Scrapped"; item.Instrument.UpdatedAt = now; }
                db.ReceivingRecords.Add(receipt);
                dispatch.ReturnReceivingRecord = receipt; dispatch.ReturnedAt = now;
            }
            if (input.DeliveryInfo != null)
            {
                order.Remarks = UpsertSection(order.Remarks, "DELIVERY_INFO", input.DeliveryInfo);
            }
            if (input.OnSiteRepair != null)
            {
                order.Remarks = UpsertSection(order.Remarks, "ON_SITE_REPAIR", input.OnSiteRepair);
            }
            dispatch.Status = nextStatus; dispatch.PaymentStatus = nextPayment;
            dispatch.DepositAmount = nextPayment == "Unpaid" ? 0 : deposit;
            dispatch.UpdatedAt = now; dispatch.Revision++;
            order.Status = nextStatus switch
            {
                "PendingDispatch" => "PendingDispatch", "Returned" => "Failed",
                "Delivered" when nextPayment == "Paid" => "Completed", _ => "Dispatched"
            };
            order.UpdatedAt = now; order.Revision++;
            db.BusinessAuditEntries.Add(new BusinessAuditEntry
            {
                EntityType = "DispatchOrder", EntityId = id, Action = "Update",
                BeforeValue = before, AfterValue = $"{nextStatus}; {nextPayment}; deposit={dispatch.DepositAmount}", PerformedBy = actor.UserId.Value
            });
            await db.SaveChangesAsync(ct); await transaction.CommitAsync(ct);
        });
        return failure ?? Ok(View(dispatch!));
    }
}
