using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Services;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;
using System.Text.Json.Nodes;

namespace PianoBeauty.API.Controllers;

public partial class DispatchOrdersController
{
    public record ReturnArrivalInput(int Revision);
    public record AssignReturnInput(int Revision, long TechnicianId, long WarehouseStaffId, long LocationId,
        IReadOnlyList<ReturnInspectionInput>? Items = null);
    public record StoreReturnInput(int Revision, IReadOnlyList<ReturnInspectionInput> Items,
        IReadOnlyList<AccessoryReturnInput>? Accessories = null);

    private bool IsAfterSalesOwner() => new[] { "BUSINESS_OWNER", "ADMIN" }.Any(User.IsInRole);

    [HttpGet("{id:long}/return-tasks")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF")]
    public async Task<IActionResult> GetReturnTasks(long id, CancellationToken ct)
    {
        if (actor.UserId == null) return Unauthorized();
        var dispatch = await Query().AsNoTracking().SingleOrDefaultAsync(d => d.DispatchOrderId == id, ct);
        if (dispatch == null) return NotFound();
        var data = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "DIRECT_RETURN");
        var isAssignedStaff = new[] { "WAREHOUSE_STAFF", "STAFF" }.Any(User.IsInRole)
            && JsonInteger(data?["warehouseStaffId"]) == actor.UserId;
        if (!IsAfterSalesOwner() && !isAssignedStaff) return Forbid();
        var ids = (data?["repairOrderIds"] as JsonArray)?.Select(n => JsonInteger(n)!.Value).ToList() ?? [];
        return Ok(await db.RepairOrders.AsNoTracking().Where(r => ids.Contains(r.RepairOrderId))
            .Select(r => new { r.RepairOrderId, r.InstrumentId, r.Status, r.Instrument.SerialNumber, r.Instrument.InventoryNumber,
                r.Instrument.LocationId,
                r.CompletionDate, r.UpdatedAt, ReportNotes = r.Notes,
                Reports = db.RepairDetails.Where(d => d.RepairOrderId == r.RepairOrderId)
                    .OrderByDescending(d => d.RepairDetailId)
                    .Select(d => new { d.RepairDetailId, d.RepairType, d.Description, d.Notes, d.Status, d.CreatedAt }).ToList(),
                ReportDescription = db.RepairDetails.Where(d => d.RepairOrderId == r.RepairOrderId)
                    .OrderByDescending(d => d.RepairDetailId).Select(d => d.Description).FirstOrDefault() }).ToListAsync(ct));
    }

    private async Task<IActionResult> ChangeAfterSales(long id, int revision,
        Func<DispatchOrder, JsonObject, CancellationToken, Task<IActionResult?>> change, CancellationToken ct)
    {
        if (actor.UserId == null) return Unauthorized();
        IActionResult? failure = null;
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var tx = db.Database.IsRelational()
                ? await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.ReadCommitted, ct)
                : await db.Database.BeginTransactionAsync(ct);
            db.ChangeTracker.Clear(); failure = null;
            var dispatch = await Query().SingleOrDefaultAsync(d => d.DispatchOrderId == id, ct);
            if (dispatch == null) { failure = NotFound(); return; }
            if (dispatch.Revision != revision) { failure = Conflict("Đơn đã thay đổi. Vui lòng tải lại."); return; }
            var data = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "DIRECT_RETURN");
            if (data == null) { failure = Conflict("Đơn chưa có yêu cầu hoàn hàng."); return; }
            failure = await change(dispatch, data, ct);
            if (failure != null) return;
            dispatch.OutboundOrder.WorkflowData = UpsertSection(dispatch.OutboundOrder.WorkflowData, "DIRECT_RETURN", data.ToJsonString());
            dispatch.Revision++; dispatch.UpdatedAt = DateTime.UtcNow;
            dispatch.OutboundOrder.Revision++; dispatch.OutboundOrder.UpdatedAt = dispatch.UpdatedAt;
            db.BusinessAuditEntries.Add(new BusinessAuditEntry { EntityType = "DispatchOrder", EntityId = id,
                Action = "AfterSales", BeforeValue = revision.ToString(), AfterValue = data["status"]!.ToString(),
                PerformedBy = actor.UserId.Value });
            await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);
        });
        return failure ?? Ok(new { success = true });
    }

    [HttpPost("{id:long}/return-arrived")]
    [Authorize(Roles = "SALE_STAFF,SALE")]
    public Task<IActionResult> ConfirmReturnArrival(long id, ReturnArrivalInput input, CancellationToken ct) =>
        ChangeAfterSales(id, input.Revision, async (dispatch, data, token) =>
        {
            if (!new[] { "SALE_STAFF", "SALE" }.Any(User.IsInRole)) return Forbid();
            var handover = await db.OrderHandovers.AsNoTracking().SingleOrDefaultAsync(h => h.OutboundOrderId == dispatch.OutboundOrderId, token);
            if (handover != null && handover.SaleStaffId != actor.UserId) return Forbid();
            if (dispatch.Status != "Returning" || data["status"]?.ToString() != "ReturnRequested")
                return Conflict("Chỉ xác nhận hàng đang chuyển hoàn, chưa nhận về kho.");
            data["status"] = "ArrivedAtWarehouse";
            data["arrivedAt"] = DateTime.UtcNow;
            data["arrivedByUserId"] = actor.UserId!.Value;
            data["arrivedBy"] = await db.Users.Where(u => u.UserId == actor.UserId).Select(u => u.FullName).FirstOrDefaultAsync(token);
            return null;
        }, ct);

    [HttpPost("{id:long}/assign-return")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public Task<IActionResult> AssignReturnedRepair(long id, AssignReturnInput input, CancellationToken ct) =>
        ChangeAfterSales(id, input.Revision, async (dispatch, data, token) =>
        {
            if (!IsAfterSalesOwner()) return Forbid();
            if (dispatch.Status != "Returning" || data["status"]?.ToString() != "ArrivedAtWarehouse")
                return Conflict("Sales Staff phải xác nhận đơn hoàn đã về kho trước khi phân công.");
            var technician = await db.Users.Include(u => u.Role).SingleOrDefaultAsync(u => u.UserId == input.TechnicianId, token);
            var staff = await db.Users.Include(u => u.Role).SingleOrDefaultAsync(u => u.UserId == input.WarehouseStaffId, token);
            if (technician?.IsActive != true || technician.Role.RoleCode is not ("REPAIR_TECHNICIAN" or "TECHNICIAN")
                || staff?.IsActive != true || staff.Role.RoleCode is not ("WAREHOUSE_STAFF" or "STAFF"))
                return BadRequest("Chọn KTV và nhân viên kho đang hoạt động, đúng vai trò.");
            var selected = data["instrumentIds"] as JsonArray;
            var items = dispatch.OutboundOrder.Items.Where(i => selected?.Any(n => JsonInteger(n) == i.InstrumentId) == true
                && !i.ReplacedByItemId.HasValue && i.WasIssued
                && i.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]", StringComparison.Ordinal) != true).ToList();
            if (items.Count == 0 || items.Count != selected!.Count) return Conflict("Danh sách đàn hoàn không hợp lệ hoặc đã nhận hoàn.");
            var plan = input.Items ?? items.Select(i => new ReturnInspectionInput(i.InstrumentId, "Store", input.LocationId)).ToList();
            if (plan.Count != items.Count || plan.Select(i => i.InstrumentId).Distinct().Count() != items.Count
                || plan.Any(p => !items.Any(i => i.InstrumentId == p.InstrumentId))
                || plan.Select(i => i.LocationId).Distinct().Count() != items.Count)
                return BadRequest("Chọn một ô trống riêng cho từng đàn hoàn.");
            var locations = new Dictionary<long, WarehouseLocation>();
            foreach (var target in plan.OrderBy(p => p.LocationId))
            {
                var location = await db.WarehouseLocations.SingleOrDefaultAsync(l => l.LocationId == target.LocationId, token);
                if (location?.IsActive != true || location.LocationType != "INSTRUMENT" || IsLiquidationLocation(location))
                    return BadRequest("Chọn vị trí chờ sửa chữa ngoài khu thanh lý.");
                if (await InstrumentStorageAvailability.IsOccupied(db, location.LocationId, token))
                    return Conflict($"Ô {location.LocationCode} đã có đàn hoặc đang được giữ chỗ nhập hàng. Chọn ô trống khác.");
                locations[target.InstrumentId] = location;
            }
            var ids = items.Select(i => i.InstrumentId).ToList();
            if (await db.RepairOrders.AnyAsync(r => ids.Contains(r.InstrumentId)
                && r.Status != "COMPLETED" && r.Status != "CANCELLED" && r.Status != "UNREPAIRABLE" && r.Status != "REJECTED", token))
                return Conflict("Có đàn đang có nhiệm vụ sửa chữa chưa kết thúc.");
            var now = DateTime.UtcNow;
            var receipt = new ReceivingRecord { ReceivingCode = $"RTN-DSP-{id}-{dispatch.Revision}", Status = "Completed",
                CreatedBy = actor.UserId!.Value, AssignedTechnicianId = technician.UserId,
                ReceivedDate = now, CreatedAt = now, UpdatedAt = now, Notes = $"Nhận hoàn từ {dispatch.OutboundOrder.OrderCode}, chờ sửa chữa và cất hàng." };
            db.ReceivingRecords.Add(receipt);
            var tasks = new List<RepairOrder>();
            foreach (var item in items)
            {
                var location = locations[item.InstrumentId];
                item.Instrument.Condition = "Used"; item.Instrument.Status = "Under-repair";
                item.Instrument.LocationId = location.LocationId; item.Instrument.UpdatedAt = now;
                item.Instrument.ReceivedAt = now;
                item.Notes = $"{item.Notes}\n[CUSTOMER_RETURN_RECEIVED]";
                receipt.Instruments.Add(new ReceivingInstrument { InstrumentTypeId = item.Instrument.InstrumentTypeId,
                    ModelId = item.Instrument.ModelId, SerialNumber = item.Instrument.SerialNumber, Condition = "Used",
                    LocationId = location.LocationId, PurchasePrice = item.Instrument.PurchasePrice,
                    CurrentCostPrice = item.Instrument.CurrentCostPrice, InspectionResult = "Pending",
                    MaterialisedInstrumentId = item.InstrumentId, Notes = "Hàng hoàn chờ KTV kiểm tra và sửa chữa.", CreatedAt = now, UpdatedAt = now });
                var task = new RepairOrder { InstrumentId = item.InstrumentId, TechnicianId = technician.UserId,
                    Status = "PENDING", CreatedAt = now, UpdatedAt = now,
                    Notes = $"[AFTER_SALES_RETURN:{id}] Hoàn hàng từ {dispatch.OutboundOrder.OrderCode}. {data["reason"]}" };
                db.RepairOrders.Add(task); tasks.Add(task);
                db.CustomerReturns.Add(new CustomerReturn { OutboundOrderItemId = item.OutboundOrderItemId,
                    RequestKey = $"DSP-{id}-{dispatch.Revision}-{item.InstrumentId}", Reason = data["reason"]?.ToString() ?? "Hoàn hàng",
                    Status = "Received", LocationId = location.LocationId, CreatedBy = actor.UserId.Value,
                    ReceivedBy = actor.UserId.Value, ReceivedAt = now });
                db.InventoryTransactions.Add(new InventoryTransaction { InstrumentId = item.InstrumentId,
                    TransactionType = "CustomerReturn", ToLocationId = location.LocationId,
                    ReferenceType = "DispatchOrder", ReferenceId = id, PerformedBy = actor.UserId.Value, TransactionDate = now,
                    Notes = "Nhận hàng hoàn, chờ KTV sửa và nhân viên kho cất hàng." });
            }
            await db.SaveChangesAsync(token);
            dispatch.ReturnReceivingRecordId = receipt.ReceivingRecordId;
            data["status"] = "RepairAssigned"; data["technicianId"] = technician.UserId; data["technicianName"] = technician.FullName;
            data["warehouseStaffId"] = staff.UserId; data["warehouseStaffName"] = staff.FullName;
            data["assignedAt"] = now; data["receivedAt"] = now;
            data["repairOrderIds"] = new JsonArray(tasks.Select(t => (JsonNode?)JsonValue.Create(t.RepairOrderId)).ToArray());
            return null;
        }, ct);

    [HttpPost("{id:long}/store-return")]
    [Authorize(Roles = "WAREHOUSE_STAFF,STAFF")]
    public Task<IActionResult> StoreReturnedRepair(long id, StoreReturnInput input, CancellationToken ct) =>
        ChangeAfterSales(id, input.Revision, async (dispatch, data, token) =>
        {
            if (!new[] { "WAREHOUSE_STAFF", "STAFF" }.Any(User.IsInRole)
                || JsonInteger(data["warehouseStaffId"]) != actor.UserId) return Forbid();
            if (data["status"]?.ToString() != "RepairAssigned" || data["repairOrderIds"] is not JsonArray taskIds)
                return Conflict("Đơn chưa được phân công cất hàng hoặc đã hoàn tất.");
            var ids = taskIds.Select(n => JsonInteger(n)!.Value).ToList();
            var tasks = await db.RepairOrders.Where(r => ids.Contains(r.RepairOrderId)).ToListAsync(token);
            if (tasks.Count != ids.Count || tasks.Any(t => t.Status is not ("COMPLETED" or "UNREPAIRABLE")))
                return Conflict("Chờ KTV hoàn tất xử lý tất cả đàn trước khi cất hàng.");
            if (input.Items == null || input.Items.Count != tasks.Count || input.Items.Select(i => i.InstrumentId).Distinct().Count() != tasks.Count)
                return BadRequest("Chọn vị trí cất cho từng đàn, không trùng.");
            var locationIds = input.Items.Select(i => i.LocationId).Distinct().ToList();
            var locations = await db.WarehouseLocations.Where(l => locationIds.Contains(l.LocationId))
                .ToDictionaryAsync(l => l.LocationId, token);
            var alreadyInLiquidation = input.Items.Where(item =>
                tasks.Any(task => task.InstrumentId == item.InstrumentId && task.Status == "UNREPAIRABLE")
                && dispatch.OutboundOrder.Items.Any(outbound => outbound.InstrumentId == item.InstrumentId
                    && outbound.Instrument.LocationId == item.LocationId)
                && locations.TryGetValue(item.LocationId, out var location) && IsLiquidationLocation(location))
                .Select(item => item.InstrumentId).ToHashSet();
            if (input.Items.GroupBy(i => i.LocationId).Any(group => group.Count() > 1
                && (!locations.TryGetValue(group.Key, out var location) || !string.IsNullOrWhiteSpace(location.Rack)
                    || group.Any(item => !alreadyInLiquidation.Contains(item.InstrumentId)))))
                return BadRequest("Mỗi ô chỉ cất một cây đàn. Chọn các ô trống khác nhau.");
            foreach (var target in input.Items.OrderBy(i => i.LocationId))
                if (!alreadyInLiquidation.Contains(target.InstrumentId)
                    && await InstrumentStorageAvailability.IsOccupied(db, target.LocationId, token))
                    return Conflict("Vị trí cất đã có đàn hoặc đang được giữ chỗ nhập hàng. Làm mới và chọn ô trống khác.");
            var accessoryPlan = data["accessoryItems"] as JsonArray ?? new JsonArray();
            var accessoryInputs = input.Accessories ?? [];
            if (accessoryInputs.Count != accessoryPlan.Count
                || accessoryInputs.Select(a => a.OrderHandoverItemId).Distinct().Count() != accessoryPlan.Count)
                return BadRequest("Chọn vị trí cất cho tất cả phụ kiện hoàn.");
            var handover = await db.OrderHandovers.Include(h => h.Items).ThenInclude(i => i.Accessory)
                .SingleOrDefaultAsync(h => h.OutboundOrderId == dispatch.OutboundOrderId, token);
            var receivedAccessories = new JsonArray();
            var accessoryLocations = new Dictionary<long, long>();
            foreach (var planned in accessoryPlan)
            {
                var itemId = JsonInteger(planned?["orderHandoverItemId"]);
                var item = handover?.Items.SingleOrDefault(i => i.OrderHandoverItemId == itemId && i.AccessoryId.HasValue);
                var target = accessoryInputs.SingleOrDefault(a => a.OrderHandoverItemId == itemId);
                var location = target == null ? null : await db.WarehouseLocations.SingleOrDefaultAsync(l => l.LocationId == target.LocationId, token);
                var quantity = JsonInteger(planned?["quantity"]) ?? 0;
                if (item?.Accessory == null || location?.IsActive != true || !IsAccessoryReturnLocation(location)
                    || quantity <= 0 || quantity > DispatchAccessoryQuantity(item) - ReturnedAccessoryQuantity(item)
                    || (long)item.Accessory.StockQuantity + quantity > int.MaxValue)
                    return BadRequest("Phụ kiện, số lượng hoặc vị trí cất không hợp lệ.");
                if (accessoryLocations.TryGetValue(item.Accessory.AccessoryId, out var existingLocation) && existingLocation != location.LocationId)
                    return BadRequest("Các dòng cùng loại phụ kiện phải cất cùng vị trí.");
                accessoryLocations[item.Accessory.AccessoryId] = location.LocationId;
                item.Accessory.StockQuantity += (int)quantity; item.Accessory.LocationId = location.LocationId;
                item.Accessory.UpdatedAt = DateTime.UtcNow;
                var total = ReturnedAccessoryQuantity(item) + quantity;
                item.Notes = System.Text.RegularExpressions.Regex.Replace(item.Notes ?? "", @"\n?\[CUSTOMER_RETURN_QUANTITY:\d+\]", "")
                    + $"\n[CUSTOMER_RETURN_QUANTITY:{total}]" + (total >= DispatchAccessoryQuantity(item) ? "\n[CUSTOMER_RETURN_RESTOCKED]" : "");
                receivedAccessories.Add(new JsonObject { ["orderHandoverItemId"] = item.OrderHandoverItemId,
                    ["accessoryId"] = item.AccessoryId, ["accessoryName"] = item.Accessory.AccessoryName, ["quantity"] = quantity,
                    ["unit"] = item.Accessory.Unit, ["locationId"] = location.LocationId, ["locationName"] = location.LocationName,
                    ["receivedAt"] = DateTime.UtcNow, ["receivedByUserId"] = actor.UserId!.Value });
            }
            var inspectionResults = new JsonArray();
            foreach (var task in tasks)
            {
                var result = input.Items.SingleOrDefault(i => i.InstrumentId == task.InstrumentId);
                var location = result == null ? null : locations.GetValueOrDefault(result.LocationId);
                if (location?.IsActive != true || location.LocationType != "INSTRUMENT"
                    || (task.Status == "UNREPAIRABLE") != IsLiquidationLocation(location))
                    return BadRequest("Đàn sửa xong cất ngoài khu thanh lý; đàn không thể sửa cất vào khu thanh lý.");
                var outboundItem = dispatch.OutboundOrder.Items.Single(i => i.InstrumentId == task.InstrumentId);
                var instrument = outboundItem.Instrument;
                instrument.LocationId = location.LocationId; instrument.Condition = task.Status == "COMPLETED" ? "Repaired" : "Unrepairable";
                instrument.Status = task.Status == "COMPLETED" ? "Available" : "PendingDisposal"; instrument.UpdatedAt = DateTime.UtcNow;
                if (!alreadyInLiquidation.Contains(task.InstrumentId))
                    db.InventoryTransactions.Add(new InventoryTransaction { InstrumentId = instrument.InstrumentId, TransactionType = "ReturnStored",
                        ToLocationId = location.LocationId, ReferenceType = "DispatchOrder", ReferenceId = id,
                        PerformedBy = actor.UserId!.Value, TransactionDate = DateTime.UtcNow, Notes = "Staff xác nhận cất hàng hoàn sau sửa chữa." });
                var outboundItemId = outboundItem.OutboundOrderItemId;
                var returned = await db.CustomerReturns.SingleAsync(r => r.OutboundOrderItemId == outboundItemId, token);
                returned.Status = "Inspected"; returned.LocationId = location.LocationId;
                var receiptItem = await db.ReceivingInstruments.SingleOrDefaultAsync(r => r.ReceivingRecordId == dispatch.ReturnReceivingRecordId
                    && r.MaterialisedInstrumentId == task.InstrumentId, token);
                if (receiptItem != null) { receiptItem.LocationId = location.LocationId; receiptItem.Condition = instrument.Condition;
                    receiptItem.IsRepairable = task.Status == "COMPLETED"; receiptItem.InspectionResult = "Passed"; receiptItem.UpdatedAt = DateTime.UtcNow; }
                inspectionResults.Add(new JsonObject { ["instrumentId"] = task.InstrumentId, ["serialNumber"] = instrument.SerialNumber,
                    ["decision"] = task.Status == "COMPLETED" ? "Resale" : "Liquidation", ["locationId"] = location.LocationId,
                    ["locationName"] = location.LocationName, ["notes"] = "Staff đã xác nhận cất hàng sau khi KTV xử lý." });
            }
            data["status"] = "Completed"; data["storedAt"] = DateTime.UtcNow; data["storedByUserId"] = actor.UserId!.Value;
            data["receivedAccessories"] = receivedAccessories;
            data["inspectionResults"] = inspectionResults; data["isProductMatched"] = true;
            data["isRepairable"] = tasks.Any(t => t.Status == "COMPLETED");
            dispatch.Status = "Returned"; dispatch.ReturnedAt = DateTime.UtcNow; dispatch.OutboundOrder.Status = "Failed";
            if (handover != null) { handover.Status = "RETURNED"; handover.UpdatedAt = DateTime.UtcNow; }
            return null;
        }, ct);
}
