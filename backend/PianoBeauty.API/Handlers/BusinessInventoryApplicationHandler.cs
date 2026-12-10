using System.Data;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Services;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

using PianoBeauty.API.Controllers;

namespace PianoBeauty.API.Handlers;

public partial class BusinessInventoryApplicationHandler(PianoBeautyDbContext db, ICurrentUserService actor) : ControllerBase
{
    [HttpGet("part-lot-sources")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public IActionResult LotSources(CancellationToken ct) => StatusCode(StatusCodes.Status410Gone,
        "Nguồn lô theo Batch/PO đã được gỡ bỏ.");

    [HttpPost("part-lots/reconcile")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public IActionResult ReconcileLot(BusinessInventoryController.ReconcileLotInput input, CancellationToken ct) =>
        StatusCode(StatusCodes.Status410Gone, "Đối chiếu lô theo Batch/PO đã được gỡ bỏ.");

    [HttpGet("repair-material-requests")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,REPAIR_TECHNICIAN,WAREHOUSE_STAFF,STAFF")]
    public async Task<IActionResult> MaterialRequests(CancellationToken ct) => Ok(await db.RepairOrders.AsNoTracking()
        .Where(o => o.Status == "APPROVED" && !o.IsMaterialsIssued).Select(o => new { o.RepairOrderId, o.Instrument.InventoryNumber,
            Parts = db.RepairParts.Where(p => p.RepairDetail.RepairOrderId == o.RepairOrderId && p.SparePartId != null && !db.RepairMaterialAllocations.Any(a => a.RepairPartId == p.RepairPartId))
                .Select(p => new { p.SparePartId, p.PartName, p.Quantity }).ToList() }).ToListAsync(ct));

    [HttpPost("repairs/{id:long}/issue-materials")]
    [Authorize(Roles = "WAREHOUSE_STAFF,STAFF,ADMIN,REPAIR_TECHNICIAN,BUSINESS_OWNER,MANAGER,WAREHOUSE_MANAGER")]
    public async Task<IActionResult> IssueMaterials(long id, CancellationToken ct,
        [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)] BusinessInventoryController.IssueMaterialsInput? input = null)
    {
        var overrideReason = input?.OverrideReason?.Trim();
        if (overrideReason != null && (overrideReason.Length is 0 or > 300 || input?.Picks is not { Count: > 0 }))
            return BadRequest("Lý do đổi thùng hoặc số lượng phải có từ 1 đến 300 ký tự và đi kèm thùng đã chọn.");

        IActionResult? failure = null;
        try
        {
            await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
            {
                failure = null;
                db.ChangeTracker.Clear();
                await using var tx = db.Database.IsRelational()
                    ? await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct)
                    : await db.Database.BeginTransactionAsync(ct);
                var order = await db.RepairOrders.Include(o => o.AssignmentItem).ThenInclude(item => item!.Assignment)
                    .SingleOrDefaultAsync(o => o.RepairOrderId == id, ct);
            if (order is null) { failure = NotFound(); return; }
            if (User.IsInRole("REPAIR_TECHNICIAN") && !order.IsAssignedTo(actor.UserId)) { failure = Forbid(); return; }
            if (order.IsOverdue(DateTime.UtcNow)) { failure = Conflict(new { error = new { message = RepairOrder.OverdueMessage } }); return; }
            if (order.Status != "APPROVED" || order.IsMaterialsIssued) { failure = Conflict("Đơn chưa duyệt hoặc linh kiện đã bàn giao."); return; }
            var details = await db.RepairDetails.Where(d => d.RepairOrderId == id).OrderByDescending(d => d.RepairDetailId).ToListAsync(ct);
            var activeDetail = details.FirstOrDefault(d => d.Status == "APPROVED") ?? details.FirstOrDefault();

            var parts = await db.RepairParts
                .Where(p => p.RepairDetail.RepairOrderId == id 
                            && (activeDetail == null || p.RepairDetailId == activeDetail.RepairDetailId)
                            && !db.RepairMaterialAllocations.Any(a => a.RepairPartId == p.RepairPartId))
                .ToListAsync(ct);

            if (User.IsInRole("REPAIR_TECHNICIAN") && activeDetail?.RepairType == "REPAIRABLE"
                && parts.Any(part => part.SparePartId.HasValue) && input?.Picks is not { Count: > 0 })
            { failure = BadRequest("Vui lòng chọn vị trí và số lượng linh kiện cần lấy."); return; }
            if (input?.Picks != null && input.Picks.Any(p => !parts.Any(part => part.SparePartId.HasValue && part.RepairPartId == p.RepairPartId)))
            { failure = BadRequest("Dòng soạn linh kiện không thuộc đợt sửa chữa hiện tại."); return; }
            foreach (var part in parts) await InventoryValuation.ConsumeAsync(db, part, ct, input?.Picks, actor.UserId);
            if (overrideReason != null)
            {
                db.BusinessAuditEntries.Add(new BusinessAuditEntry
                {
                    EntityType = "RepairOrder", EntityId = id, Action = "RepairMaterialPickOverride",
                    PerformedBy = actor.UserId ?? order.TechnicianId,
                    AfterValue = System.Text.Json.JsonSerializer.Serialize(new { Note = overrideReason })
                });
            }
            order.IsMaterialsIssued = true; order.MaterialsIssuedBy = actor.UserId; order.MaterialsIssuedAt = DateTime.UtcNow; order.UpdatedAt = DateTime.UtcNow;
                await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);
            });
        }
        catch (DbUpdateConcurrencyException)
        {
            return Conflict("Tồn kho linh kiện vừa thay đổi hoặc đơn này đã được người khác lấy linh kiện. Vui lòng tải lại và thử lại.");
        }
        return failure ?? Ok();
    }

    [HttpGet("repairs/{id:long}/review")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,REPAIR_TECHNICIAN")]
    public async Task<IActionResult> RepairReview(long id, CancellationToken ct)
    {
        var order = await db.RepairOrders.AsNoTracking().Include(o => o.Instrument).SingleOrDefaultAsync(o => o.RepairOrderId == id, ct);
        if (order is null) return NotFound();
        var partsEstimate = await db.RepairParts.Where(p => p.RepairDetail.RepairOrderId == id).SumAsync(p => (decimal?)p.TotalCost, ct) ?? 0;
        var assessment = await db.InstrumentAssessments.Where(a => a.RepairOrderId == id).OrderByDescending(a => a.CreatedAt).FirstOrDefaultAsync(ct);
        var estimate = Math.Max(partsEstimate, assessment?.EstimatedCost ?? 0);
        await InstrumentSellingPrices.ApplyAsync(db, [order.Instrument], ct);
        var sellingPrice = order.Instrument.SellingPrice;
        return Ok(new { EstimatedCost = estimate, PartsCost = partsEstimate, SellingPrice = sellingPrice,
            MissingSellingPrice = sellingPrice == null, CostWarning = sellingPrice.HasValue && estimate > sellingPrice });
    }

    [HttpPost("orders/{id:long}/approve-incidents")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public async Task<IActionResult> ApproveIncidents(long id, CancellationToken ct)
    {
        IActionResult? failure = null;
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            var order = await db.OutboundOrders.Include(o => o.Items).ThenInclude(i => i.Instrument).SingleOrDefaultAsync(o => o.OutboundOrderId == id, ct);
            if (order is null) { failure = NotFound(); return; }
            if (order.Status != "Inspected") { failure = Conflict("Đơn chưa có báo cáo kiểm xuất."); return; }
            foreach (var item in order.Items.Where(i => !i.ReplacedByItemId.HasValue && !i.InventoryTransactionId.HasValue))
            {
                var lost = InventoryLifecycle.IsLostReport(item.Status); var damaged = InventoryLifecycle.IsDamageReport(item.Status);
                if (!lost && !damaged) continue;
                if (item.Instrument.Status != "Reserved") { failure = Conflict("Nhạc cụ đã thay đổi sau báo cáo."); return; }
                var instrument = item.Instrument;
                instrument.Status = lost ? "Lost" : "Out-for-repair";
                if (lost) instrument.LocationId = null; else instrument.Condition = "Used";
                instrument.UpdatedAt = DateTime.UtcNow;
                await InventoryValuation.AssignVersionAsync(db, instrument, ct);
                var movement = new InventoryTransaction { InstrumentId = instrument.InstrumentId, TransactionType = lost ? "Loss" : "Adjustment",
                    FromLocationId = item.FromLocationId, ToLocationId = instrument.LocationId, ReferenceType = "OutboundOrder", ReferenceId = id,
                    PerformedBy = actor.UserId!.Value, TransactionDate = DateTime.UtcNow, Notes = item.Notes ?? "Owner duyệt sự cố kiểm xuất" };
                db.InventoryTransactions.Add(movement); item.InventoryTransaction = movement;
            }
            order.Revision++; await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);
        });
        return failure ?? Ok();
    }

    [HttpGet("repair-materials")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,REPAIR_TECHNICIAN,WAREHOUSE_STAFF,STAFF")]
    public async Task<IActionResult> RepairMaterials(CancellationToken ct, [FromQuery] long? repairOrderId = null)
    {
        var onlyMine = User.IsInRole("REPAIR_TECHNICIAN");
        // Materialize as List so EF parameter extraction does not bind the
        // array Contains call through the .NET 10 ReadOnlySpan overload.
        var closedStatuses = RepairOrder.ClosedStatuses.ToList();
        return Ok(await db.RepairMaterialAllocations.AsNoTracking()
            .Where(a => (!onlyMine || a.RepairPart.RepairDetail.RepairOrder.TechnicianId == actor.UserId
                && (a.RepairPart.RepairDetail.RepairOrder.AssignmentItem == null
                    || a.RepairPart.RepairDetail.RepairOrder.AssignmentItem.Assignment.UnassignedAt == null
                    || closedStatuses.Contains(a.RepairPart.RepairDetail.RepairOrder.Status)))
                && (!repairOrderId.HasValue || a.RepairPart.RepairDetail.RepairOrderId == repairOrderId))
            .Select(a => new { a.RepairMaterialAllocationId, a.RepairPartId, a.RepairPart.RepairDetailId, a.RepairPart.RepairDetail.RepairOrderId,
                a.SparePartLotId, a.Lot.SparePartId, a.Lot.LocationId, a.Lot.ReceivingQuantityEntryId,
                LocationName = db.WarehouseLocations.Where(l => l.LocationId == a.Lot.LocationId).Select(l => l.LocationName).FirstOrDefault(),
                LocationCode = db.WarehouseLocations.Where(l => l.LocationId == a.Lot.LocationId).Select(l => l.LocationCode).FirstOrDefault(),
                a.Lot.RemainingQuantity, a.RepairPart.PartName, a.Lot.ContainerName,
                a.Quantity, a.UsedQuantity, a.ReturnedQuantity, a.UnitCost }).ToListAsync(ct));
    }

    [HttpGet("on-site-repair-materials")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,REPAIR_TECHNICIAN,WAREHOUSE_STAFF,STAFF")]
    public async Task<IActionResult> OnSiteRepairMaterials(CancellationToken ct)
    {
        var onlyMine = User.IsInRole("REPAIR_TECHNICIAN");
        var dispatches = await db.DispatchOrders.AsNoTracking()
            .Include(d => d.OutboundOrder).ThenInclude(o => o.Items).ThenInclude(i => i.Instrument).ThenInclude(i => i.Model).ThenInclude(model => model.Brand)
            .Where(d => d.OutboundOrder.WorkflowData != null && d.OutboundOrder.WorkflowData.Contains("[ON_SITE_REPAIR:"))
            .OrderByDescending(d => d.UpdatedAt)
            .ToListAsync(ct);
        var dispatchIds = dispatches.Select(d => d.DispatchOrderId).ToList();
        var issues = (await OnSiteSparePartIssues.Query(db).AsNoTracking()
            .Where(i => i.DispatchOrderId.HasValue && dispatchIds.Contains(i.DispatchOrderId.Value)).ToListAsync(ct))
            .ToLookup(i => i.DispatchOrderId);

        var locationIds = new HashSet<long>();
        var parsed = new List<(DispatchOrder Dispatch, System.Text.Json.Nodes.JsonObject Repair, System.Text.Json.Nodes.JsonArray Issued)>();
        foreach (var dispatch in dispatches)
        {
            var current = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "ON_SITE_REPAIR");
            var history = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "ON_SITE_REPAIR_HISTORY")?["requests"]
                as System.Text.Json.Nodes.JsonArray;
            IEnumerable<System.Text.Json.Nodes.JsonObject> requests = history?.OfType<System.Text.Json.Nodes.JsonObject>() ?? [];
            if (current != null) requests = requests.Prepend(current);
            foreach (var request in requests)
            {
            var repair = OnSiteSparePartIssues.WithParts(request, issues[dispatch.DispatchOrderId])!;
            if (repair["stockIssued"]?.ToString() != "true") continue;
            var issued = repair["issuedParts"] as System.Text.Json.Nodes.JsonArray;
            if (issued == null || issued.Count == 0) continue;
            if (onlyMine && repair["staffId"]?.ToString() != actor.UserId?.ToString()) continue;
            foreach (var node in issued)
            {
                if (node?["allocations"] is System.Text.Json.Nodes.JsonArray allocs)
                {
                    foreach (var alloc in allocs)
                    {
                        if (long.TryParse(alloc?["locationId"]?.ToString(), out var locId))
                            locationIds.Add(locId);
                    }
                }
            }
            parsed.Add((dispatch, repair, issued));
            }
        }

        var locations = locationIds.Count == 0
            ? new Dictionary<long, WarehouseLocation>()
            : await db.WarehouseLocations.AsNoTracking()
                .Where(l => locationIds.Contains(l.LocationId))
                .ToDictionaryAsync(l => l.LocationId, ct);

        var lotIds = new HashSet<long>();
        foreach (var (_, _, issued) in parsed)
        {
            foreach (var node in issued)
            {
                if (node?["allocations"] is System.Text.Json.Nodes.JsonArray allocs)
                {
                    foreach (var alloc in allocs)
                    {
                        if (long.TryParse(alloc?["lotId"]?.ToString(), out var lId))
                            lotIds.Add(lId);
                    }
                }
            }
        }
        var lots = lotIds.Count == 0
            ? new Dictionary<long, SparePartLot>()
            : await db.SparePartLots.AsNoTracking()
                .Where(l => lotIds.Contains(l.SparePartLotId))
                .ToDictionaryAsync(l => l.SparePartLotId, ct);

        var result = parsed.Select(entry =>
        {
            var (dispatch, repair, issued) = entry;
            var selectedIds = (repair["instrumentIds"] as System.Text.Json.Nodes.JsonArray)?
                .Select(node => long.TryParse(node?.ToString(), out var value) ? value : 0)
                .Where(value => value > 0).ToHashSet();
            var selectedInstruments = dispatch.OutboundOrder.Items
                .Where(item => selectedIds == null || selectedIds.Contains(item.InstrumentId))
                .Select(item => new
                {
                    item.InstrumentId,
                    serialNumber = item.Instrument?.SerialNumber,
                    inventoryNumber = item.Instrument?.InventoryNumber,
                    modelName = item.Instrument?.Model?.ModelName,
                    brandName = item.Instrument?.Model?.Brand?.BrandName
                }).ToList();
            var firstItem = selectedInstruments.FirstOrDefault();
            var usageRows = repair["parts"] as System.Text.Json.Nodes.JsonArray;
            var partsReturned = repair["sparePartsReturned"]?.ToString() == "true";
            var slipCode = repair["pickingSlipCode"]?.ToString() ?? $"XK-LK-DSP-{dispatch.OutboundOrderId}";
            long.TryParse(repair["staffId"]?.ToString(), out var staffId);
            var items = issued.Select(node =>
            {
                var partIdStr = node?["sparePartId"]?.ToString();
                var partCodeStr = node?["partCode"]?.ToString() ?? "";
                var qty = int.TryParse(node?["quantity"]?.ToString(), out var q) ? q : 1;
                var usage = usageRows?.FirstOrDefault(p =>
                    (partIdStr != null && p?["sparePartId"]?.ToString() == partIdStr)
                    || (!string.IsNullOrEmpty(partCodeStr) && p?["partCode"]?.ToString() == partCodeStr));
                int? usedQty = int.TryParse(usage?["usedQuantity"]?.ToString(), out var uq) ? uq : null;
                int returnedQty = partsReturned && int.TryParse(usage?["surplusQuantity"]?.ToString(), out var sq) ? sq : 0;
                string? containerName = node?["containerName"]?.ToString();
                string? locCode = node?["locationCode"]?.ToString();
                string? locName = node?["locationName"]?.ToString();
                if (node?["allocations"] is System.Text.Json.Nodes.JsonArray allocs)
                {
                    foreach (var alloc in allocs)
                    {
                        if (string.IsNullOrWhiteSpace(containerName))
                        {
                            containerName = alloc?["containerName"]?.ToString();
                            if (string.IsNullOrWhiteSpace(containerName) && long.TryParse(alloc?["lotId"]?.ToString(), out var lId) && lots.TryGetValue(lId, out var lot))
                                containerName = lot.ContainerName;
                        }
                        if (long.TryParse(alloc?["locationId"]?.ToString(), out var locId) && locations.TryGetValue(locId, out var loc))
                        {
                            locCode ??= loc.LocationCode;
                            locName ??= loc.LocationName;
                        }
                    }
                }
                decimal.TryParse(node?["unitCost"]?.ToString(), out var unitCost);
                long.TryParse(partIdStr, out var spId);
                return new
                {
                    sparePartId = spId,
                    partCode = partCodeStr,
                    partName = node?["partName"]?.ToString() ?? "",
                    quantity = qty,
                    usedQuantity = usedQty,
                    returnedQuantity = returnedQty,
                    unitCost,
                    containerName = string.IsNullOrWhiteSpace(containerName) ? "Kho phụ tùng" : containerName,
                    locationCode = string.IsNullOrWhiteSpace(locCode) ? "Kho phụ tùng" : locCode,
                    locationName = locName ?? locCode ?? "Kho phụ tùng",
                    note = node?["note"]?.ToString() ?? $"Sửa chữa tận nơi DSP-{dispatch.OutboundOrderId}"
                };
            }).ToList();

            return new
            {
                outboundOrderId = slipCode,
                orderCode = slipCode,
                dispatchOrderId = dispatch.DispatchOrderId,
                outboundOrderIdRef = dispatch.OutboundOrderId,
                repairOrderId = dispatch.OutboundOrderId,
                dispatchOrderCode = dispatch.OutboundOrder.OrderCode,
                isDispatchRepair = true,
                outboundType = "SPARE_PART",
                outboundDate = repair["issuedAt"]?.ToString() ?? dispatch.UpdatedAt.ToString("O"),
                instrumentId = firstItem?.InstrumentId,
                instrumentSerial = firstItem?.serialNumber ?? firstItem?.inventoryNumber,
                instruments = selectedInstruments,
                technicianId = staffId > 0 ? (long?)staffId : null,
                technicianName = repair["staffName"]?.ToString() ?? repair["issuedBy"]?.ToString() ?? "Kỹ thuật viên",
                approvedBy = "Hệ thống (Tự động duyệt)",
                status = "TECHNICIAN_PICKED",
                statusLabel = "Repair technician đã lấy hàng",
                onSiteRepairStatus = repair["status"]?.ToString(),
                remarks = $"Xuất kho linh kiện sửa chữa tận nơi cho đơn {dispatch.OutboundOrder.OrderCode}",
                items
            };
        }).ToList();

        return Ok(result);
    }

    [HttpPost("repair-materials/{id:long}/usage")]
    [Authorize(Roles = "REPAIR_TECHNICIAN,ADMIN")]
    public async Task<IActionResult> MaterialUsage(long id, BusinessInventoryController.MaterialUsageInput input, CancellationToken ct)
    {
        IActionResult? failure = null;
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            var allocation = await db.RepairMaterialAllocations.Include(a => a.Lot).ThenInclude(l => l.SparePart)
                .Include(a => a.RepairPart).ThenInclude(p => p.RepairDetail).ThenInclude(d => d.RepairOrder)
                    .ThenInclude(o => o.AssignmentItem).ThenInclude(i => i!.Assignment)
                .SingleOrDefaultAsync(a => a.RepairMaterialAllocationId == id, ct);
            if (allocation is null) { failure = NotFound(); return; }
            var order = allocation.RepairPart.RepairDetail.RepairOrder;
            if (User.IsInRole("REPAIR_TECHNICIAN") && !order.IsAssignedTo(actor.UserId)) { failure = Forbid(); return; }
            if (User.IsInRole("REPAIR_TECHNICIAN") && order.IsOverdue(DateTime.UtcNow))
            { failure = Conflict(new { error = new { message = RepairOrder.OverdueMessage } }); return; }
            if (allocation.UsedQuantity != null || order.Status is not ("IN_PROGRESS" or "PENDING_QA"))
            { failure = Conflict("Đã chốt tiêu hao hoặc đơn không đang sửa."); return; }
            if (input.UsedQuantity < 0 || input.UsedQuantity > allocation.Quantity) { failure = BadRequest("Số lượng thực dùng vượt số bàn giao."); return; }
            var now = DateTime.UtcNow;
            RecordMaterialUsage(allocation, input.UsedQuantity, order, now);
            var other = await db.RepairMaterialAllocations.Where(a => a.RepairPartId == allocation.RepairPartId && a.RepairMaterialAllocationId != id).ToListAsync(ct);
            UpdateMaterialTotals(allocation.RepairPart, other.Append(allocation), now);
            await db.SaveChangesAsync(ct);
            await InventoryValuation.RecalculateCostAsync(db, order.InstrumentId, ct);
            await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);
        });
        return failure ?? Ok();
    }

    private void RecordMaterialUsage(RepairMaterialAllocation allocation, int usedQuantity, RepairOrder order, DateTime now)
    {
        var lot = allocation.Lot;
        var stock = lot.SparePart;
        var before = System.Text.Json.JsonSerializer.Serialize(new
        {
            allocation.Quantity, allocation.UsedQuantity, allocation.ReturnedQuantity, stock.StockQuantity, lot.RemainingQuantity
        });
        allocation.UsedQuantity = usedQuantity;
        allocation.ReturnedQuantity = allocation.Quantity - usedQuantity;
        allocation.Revision++;
        if (allocation.ReturnedQuantity > 0)
        {
            lot.RemainingQuantity += allocation.ReturnedQuantity;
            lot.Revision++;
            stock.StockQuantity += allocation.ReturnedQuantity;
            stock.UpdatedAt = now;
        }
        var note = $"{allocation.RepairPart.PartName}: đã nhận {allocation.Quantity}, thực dùng {allocation.UsedQuantity}, hoàn kho {allocation.ReturnedQuantity}. Thùng: {lot.ContainerName}.";
        db.BusinessAuditEntries.Add(new BusinessAuditEntry
        {
            EntityType = "RepairOrder", EntityId = order.RepairOrderId, Action = "RepairMaterialUsage",
            PerformedBy = actor.UserId ?? order.TechnicianId, OccurredAt = now, BeforeValue = before,
            AfterValue = System.Text.Json.JsonSerializer.Serialize(new
            {
                Note = LimitAuditNote(note), allocation.RepairMaterialAllocationId, allocation.RepairPartId, allocation.SparePartLotId,
                lot.LocationId, allocation.Quantity, allocation.UsedQuantity, allocation.ReturnedQuantity,
                stock.StockQuantity, lot.RemainingQuantity
            })
        });
    }

    private static string LimitAuditNote(string note) => note.Length > 250 ? note[..250] + "…" : note;

    private static void UpdateMaterialTotals(RepairPart part, IEnumerable<RepairMaterialAllocation> allocations, DateTime now)
    {
        part.Quantity = allocations.Sum(a => a.UsedQuantity ?? a.Quantity);
        part.TotalCost = allocations.Sum(a => (a.UsedQuantity ?? a.Quantity) * a.UnitCost);
        part.UnitCost = part.Quantity > 0 ? Math.Round(part.TotalCost / part.Quantity, 2) : 0;
        part.UpdatedAt = now;
    }

    [HttpPut("orders/{id:long}/prices")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public async Task<IActionResult> OrderPrices(long id, BusinessInventoryController.OrderPricingInput input, CancellationToken ct)
    {
        if (!BusinessAccounting.IsSalesChannel(input.SalesChannel) || input.Items.Any(i => i.Price < 0 || i.Price > 9999999999999999m)
            || input.Items.Select(i => i.OutboundOrderItemId).Distinct().Count() != input.Items.Count) return BadRequest("Giá hoặc mô hình bán không hợp lệ.");
        var order = await db.OutboundOrders.Include(o => o.Items).SingleOrDefaultAsync(o => o.OutboundOrderId == id, ct);
        if (order is null) return NotFound();
        if (order.Status is "PendingDispatch" or "Dispatched" or "Completed" or "Failed" or "Cancelled") return Conflict("Đơn đã chốt giá.");
        if (input.Items.Any(i => !order.Items.Any(x => x.OutboundOrderItemId == i.OutboundOrderItemId && !x.ReplacedByItemId.HasValue))) return BadRequest("Sản phẩm không thuộc đơn đang soạn.");
        order.SalesChannel = input.SalesChannel; order.Revision++;
        foreach (var item in input.Items) order.Items.Single(i => i.OutboundOrderItemId == item.OutboundOrderItemId).SalePrice = item.Price;
        await db.SaveChangesAsync(ct); return Ok();
    }

    [HttpGet("instrument-groups")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF,REPAIR_TECHNICIAN,ACCOUNTANT,SALE_STAFF,SALE")]
    public async Task<IActionResult> InstrumentGroups(CancellationToken ct)
    {
        var instruments = await db.Instruments.AsNoTracking().Include(i => i.Model).ThenInclude(m => m.Brand)
            .Where(i => i.Status != "Sold" && i.Status != "Lost" && i.Status != "Scrapped" && i.Status != "Dispatching").ToListAsync(ct);
        await InstrumentSellingPrices.ApplyAsync(db, instruments, ct);
        return Ok(instruments.GroupBy(i => new { i.ModelId, i.Condition, i.InstrumentPriceVersionId, i.IsSurplus, i.PurchasePrice })
            .Select(g => new { g.Key.ModelId, g.Key.Condition, PriceVersionId = g.Key.InstrumentPriceVersionId,
                BrandId = g.First().Model.BrandId, BrandName = g.First().Model.Brand.BrandName, ModelName = g.First().Model.ModelName,
                PriceGroupCondition = InstrumentPricing.ConditionKey(g.Key.Condition),
                Version = (int?)null, PurchasePrice = g.Key.PurchasePrice,
                SellingPrice = g.First().GroupSellingPrice, g.Key.IsSurplus, Quantity = g.Count(),
                Legacy = g.Key.InstrumentPriceVersionId == null,
                Instruments = g.OrderBy(i => i.ReceivedAt ?? i.CreatedAt).ThenBy(i => i.InstrumentId).Select(i => new {
                    i.InstrumentId, i.InventoryNumber, i.SerialNumber, i.Status, i.LocationId, ReceivedAt = i.ReceivedAt ?? i.CreatedAt, i.CurrentCostPrice,
                    i.SellingPrice, i.GroupSellingPrice, i.SellingPriceOverride }) }));
    }

    [HttpPut("instrument-groups/{id:long}/selling-price")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public async Task<IActionResult> SellingPrice(long id, BusinessInventoryController.PriceInput input, CancellationToken ct)
    {
        await Task.CompletedTask;
        return StatusCode(StatusCodes.Status410Gone, "Chức năng giá bán theo phiên bản đã được gỡ bỏ.");
    }

    [HttpGet("part-groups")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF,REPAIR_TECHNICIAN,ACCOUNTANT")]
    public async Task<IActionResult> PartGroups(CancellationToken ct)
    {
        var parts = await db.SpareParts.AsNoTracking().ToListAsync(ct);
        var lots = await db.SparePartLots.AsNoTracking().ToListAsync(ct);
        return Ok(parts.Select(p => new { p.SparePartId, p.PartCode, p.PartName, p.Unit, p.StockQuantity,
            UnreconciledQuantity = p.StockQuantity - lots.Where(l => l.SparePartId == p.SparePartId).Sum(l => l.RemainingQuantity),
            Prices = lots.Where(l => l.SparePartId == p.SparePartId && l.RemainingQuantity > 0).GroupBy(l => l.UnitCost).OrderBy(g => g.Key)
                .Select(g => new { UnitCost = g.Key, Containers = g.Count(), Quantity = g.Sum(l => l.RemainingQuantity),
                    Lots = g.OrderBy(l => l.RemainingQuantity).ThenBy(l => l.ReceivedAt).Select(l => new { l.SparePartLotId,
                        l.ContainerName,
                        l.LocationId, l.RemainingQuantity, l.ReceivedAt }) }) }));
    }

    [HttpGet("part-recommendations/{id:long}")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF,REPAIR_TECHNICIAN")]
    public async Task<IActionResult> Recommendations(long id, int quantity, CancellationToken ct)
    {
        if (quantity <= 0) return BadRequest();
        var lots = await db.SparePartLots.AsNoTracking().Where(l => l.SparePartId == id && l.RemainingQuantity > 0)
            .OrderBy(l => l.UnitCost).ThenBy(l => l.RemainingQuantity).ThenBy(l => l.ReceivedAt).ThenBy(l => l.SparePartLotId).ToListAsync(ct);
        var remaining = quantity; var picks = new List<object>(); decimal cost = 0;
        foreach (var lot in lots) { var take = Math.Min(remaining, lot.RemainingQuantity); if (take == 0) break;
            picks.Add(new { lot.SparePartLotId, lot.ContainerName, lot.LocationId, Quantity = take, lot.UnitCost }); cost += take * lot.UnitCost; remaining -= take; }
        return Ok(new { Picks = picks, EstimatedCost = cost, MissingQuantity = remaining });
    }

    [HttpGet("assessments")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,REPAIR_TECHNICIAN,MANAGER,WAREHOUSE_MANAGER")]
    public async Task<IActionResult> Assessments(
        [FromQuery] long? repairOrderId = null,
        [FromQuery] long? instrumentId = null,
        CancellationToken ct = default)
    {
        var query = db.InstrumentAssessments.AsNoTracking().Include(a => a.Instrument).AsQueryable();
        if (repairOrderId.HasValue) query = query.Where(a => a.RepairOrderId == repairOrderId);
        if (instrumentId.HasValue) query = query.Where(a => a.InstrumentId == instrumentId);
        var assessments = await query.OrderByDescending(a => a.CreatedAt).ToListAsync(ct);
        await InstrumentSellingPrices.ApplyAsync(db, assessments.Select(a => a.Instrument), ct);
        return Ok(assessments.Select(a => new { a.InstrumentAssessmentId, a.InstrumentId, a.Instrument.InventoryNumber, a.RepairOrderId,
            a.IsUnrepairable, a.EstimatedCost, a.Reason, a.Status, a.ReportedBy, a.ReviewedBy,
            a.Instrument.SellingPrice, MissingSellingPrice = a.Instrument.SellingPrice == null,
            CostWarning = a.Instrument.SellingPrice.HasValue && a.EstimatedCost > a.Instrument.SellingPrice }));
    }

    [HttpPost("assessments")]
    [Authorize(Roles = "REPAIR_TECHNICIAN,ADMIN,BUSINESS_OWNER,MANAGER,WAREHOUSE_MANAGER")]
    public async Task<IActionResult> Assessment(BusinessInventoryController.AssessmentInput input, CancellationToken ct)
    {
        var instrument = await db.Instruments.FindAsync([input.InstrumentId], ct);
        if (instrument is null) return NotFound();
        if (input.EstimatedCost < 0 || string.IsNullOrWhiteSpace(input.Reason) || input.Reason.Length > 2000) return BadRequest("Báo cáo không hợp lệ.");
        if (instrument.Status is "Sold" or "Lost" or "Scrapped" or "Dispatching" or "Reserved" or "PendingDisposal") return Conflict("Nhạc cụ không ở trạng thái kiểm định.");
        if (input.RepairOrderId.HasValue)
        {
            var order = await db.RepairOrders.AsNoTracking().Include(o => o.AssignmentItem).ThenInclude(i => i!.Assignment)
                .SingleOrDefaultAsync(o => o.RepairOrderId == input.RepairOrderId && o.InstrumentId == input.InstrumentId
                && (o.TechnicianId == actor.UserId || User.IsInRole("ADMIN") || User.IsInRole("BUSINESS_OWNER") || User.IsInRole("MANAGER") || User.IsInRole("WAREHOUSE_MANAGER")) && o.Status != "COMPLETED" && o.Status != "CANCELLED", ct);
            if (order is null) return BadRequest("Đơn sửa chữa không thuộc kỹ thuật viên/nhạc cụ này.");
            if (User.IsInRole("REPAIR_TECHNICIAN"))
            {
                if (!order.IsAssignedTo(actor.UserId)) return Forbid();
                if (order.IsOverdue(DateTime.UtcNow)) return Conflict(new { error = new { message = RepairOrder.OverdueMessage } });
            }
            if (input.IsUnrepairable && order.HasReworkRequest()) return Conflict(RepairOrder.ReworkUnrepairableMessage);
        }
        
        var existing = await db.InstrumentAssessments.FirstOrDefaultAsync(a => a.InstrumentId == input.InstrumentId && a.Status == "Pending", ct);
        if (existing != null)
        {
            existing.RepairOrderId = input.RepairOrderId ?? existing.RepairOrderId;
            existing.IsUnrepairable = input.IsUnrepairable;
            existing.EstimatedCost = input.EstimatedCost;
            existing.Reason = input.Reason.Trim();
            existing.ReportedBy = actor.UserId!.Value;
            existing.CreatedAt = DateTime.UtcNow;
        }
        else
        {
            db.InstrumentAssessments.Add(new InstrumentAssessment { InstrumentId = input.InstrumentId, RepairOrderId = input.RepairOrderId,
                IsUnrepairable = input.IsUnrepairable, EstimatedCost = input.EstimatedCost, Reason = input.Reason.Trim(), ReportedBy = actor.UserId!.Value });
        }
        await db.SaveChangesAsync(ct); return Ok();
    }

    [HttpPost("assessments/{id:long}/review")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER")]
    public async Task<IActionResult> ReviewAssessment(long id, BusinessInventoryController.ReviewInput input, CancellationToken ct)
    {
        IActionResult? failure = null;
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var tx = db.Database.IsRelational()
                ? await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct)
                : await db.Database.BeginTransactionAsync(ct);
            if (db.Database.IsRelational())
                await db.InstrumentAssessments.FromSqlInterpolated($"""
                    SELECT * FROM `InstrumentAssessments` WHERE `InstrumentAssessmentId` = {id} FOR UPDATE
                    """).AsNoTracking().ToListAsync(ct);
            var assessment = await db.InstrumentAssessments.Include(a => a.Instrument).SingleOrDefaultAsync(a => a.InstrumentAssessmentId == id, ct);
            if (assessment is null) { failure = NotFound(); return; }
            if (assessment.Status != "Pending") { failure = Conflict("Báo cáo đã được duyệt."); return; }
            if (assessment.Instrument.Status is "Sold" or "Lost" or "Scrapped" or "Dispatching" or "Reserved") { failure = Conflict("Trạng thái nhạc cụ đã thay đổi."); return; }
            var order = assessment.RepairOrderId.HasValue
                ? await db.RepairOrders.FindAsync([assessment.RepairOrderId.Value], ct)
                : null;
            if (input.Approve && assessment.IsUnrepairable && order?.HasReworkRequest() == true)
            {
                failure = Conflict(RepairOrder.ReworkUnrepairableMessage);
                return;
            }
            WarehouseLocation? liquidationLocation = null;
            if (input.Approve && assessment.IsUnrepairable && order != null)
            {
                if (order.Status is "COMPLETED" or "CANCELLED" or "UNREPAIRABLE")
                { failure = Conflict("Đơn sửa chữa đã kết thúc."); return; }
                liquidationLocation = await InstrumentStorageAvailability.FindLiquidationDestination(db, assessment.Instrument, ct);
                if (liquidationLocation == null)
                { failure = Conflict("Chưa có vị trí thanh lý phù hợp. Hãy cấu hình hoặc giải phóng vị trí thanh lý trước khi duyệt."); return; }
            }
            assessment.Status = input.Approve ? "Approved" : "Rejected"; assessment.ReviewedBy = actor.UserId; assessment.ReviewedAt = DateTime.UtcNow;
            if (input.Approve && assessment.IsUnrepairable)
            {
                if (order != null)
                {
                    var parts = await db.RepairParts.Where(p => p.RepairDetail.RepairOrderId == order.RepairOrderId).ToListAsync(ct);
                    if ((order.Status is "IN_PROGRESS" or "PENDING_QA") && await db.RepairMaterialAllocations.AnyAsync(
                        a => a.RepairPart.RepairDetail.RepairOrderId == order.RepairOrderId && a.UsedQuantity == null, ct))
                    { failure = Conflict("Cần chốt thực dùng/hoàn dư trước khi duyệt không thể sửa."); return; }
                    foreach (var part in parts) await InventoryValuation.RestoreAsync(db, part, ct);
                    var instrument = assessment.Instrument;
                    if (instrument.LocationId != liquidationLocation!.LocationId)
                    {
                        db.InventoryTransactions.Add(new InventoryTransaction
                        {
                            InstrumentId = instrument.InstrumentId, TransactionType = "RepairLiquidationTransfer",
                            FromLocationId = instrument.LocationId, ToLocationId = liquidationLocation.LocationId,
                            ReferenceType = "RepairOrder", ReferenceId = order.RepairOrderId, PerformedBy = order.TechnicianId,
                            TransactionDate = DateTime.UtcNow, Notes = "Chuyển đàn vào khu thanh lý sau khi duyệt báo cáo không thể sửa chữa."
                        });
                        instrument.LocationId = liquidationLocation.LocationId;
                    }
                    order.Status = "UNREPAIRABLE";
                    order.Notes = (string.IsNullOrWhiteSpace(order.Notes) ? "" : order.Notes + "\n\n") +
                        $"[Owner đã duyệt: Đàn không thể sửa chữa - Chuyển sang Chờ thanh lý] Lý do: {assessment.Reason}";
                    order.UpdatedAt = DateTime.UtcNow;
                    var inspectedDetail = await db.RepairDetails
                        .Where(d => d.RepairOrderId == order.RepairOrderId)
                        .OrderByDescending(d => d.RepairDetailId)
                        .FirstOrDefaultAsync(ct);
                    if (inspectedDetail != null)
                    {
                        inspectedDetail.Status = "COMPLETED";
                        inspectedDetail.UpdatedAt = DateTime.UtcNow;
                    }
                }
                assessment.Instrument.Condition = "Unrepairable"; assessment.Instrument.Status = "PendingDisposal";
                if (order?.Notes?.Contains("[AFTER_SALES_RETURN:", StringComparison.Ordinal) == true)
                    assessment.Instrument.Status = "PendingStorage";
                assessment.Instrument.IsUnrepairableReported = false; assessment.Instrument.UpdatedAt = DateTime.UtcNow;
                await InventoryValuation.AssignVersionAsync(db, assessment.Instrument, ct);
            }
            else if (!input.Approve && assessment.RepairOrderId.HasValue)
            {
                if (order != null && order.Status == "PENDING_REVIEW")
                {
                    order.Status = "INSPECTING";
                    order.Notes = (string.IsNullOrWhiteSpace(order.Notes) ? "" : order.Notes + "\n\n") +
                        $"[Owner từ chối báo cáo không thể sửa]: {input.Notes ?? "Yêu cầu kỹ thuật viên kiểm định lại."}";
                    order.UpdatedAt = DateTime.UtcNow;
                    var rejectedDetail = await db.RepairDetails
                        .Where(d => d.RepairOrderId == order.RepairOrderId && d.Status == "PENDING_REVIEW")
                        .OrderByDescending(d => d.RepairDetailId)
                        .FirstOrDefaultAsync(ct);
                    if (rejectedDetail != null)
                    {
                        rejectedDetail.Status = "REJECTED";
                        // The Owner's note is the request for the next inspection
                        // round, so keep it in the order history instead of mixing
                        // it into the report that has just been rejected.
                        rejectedDetail.UpdatedAt = DateTime.UtcNow;
                    }
                }
            }
            await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);
        });
        return failure ?? Ok();
    }

    [HttpPost("repair-orders/{repairOrderId:long}/review-unrepairable")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER")]
    public async Task<IActionResult> ReviewUnrepairableOrder(long repairOrderId, BusinessInventoryController.ReviewInput input, CancellationToken ct)
    {
        var assessment = await db.InstrumentAssessments.Include(a => a.Instrument)
            .Where(a => a.RepairOrderId == repairOrderId && a.IsUnrepairable && a.Status == "Pending")
            .OrderByDescending(a => a.CreatedAt)
            .FirstOrDefaultAsync(ct);
        if (assessment is null)
        {
            var order = await db.RepairOrders.Include(o => o.Instrument).SingleOrDefaultAsync(o => o.RepairOrderId == repairOrderId, ct);
            if (order is null) return NotFound("Không tìm thấy đơn sửa chữa.");
            if (input.Approve && order.HasReworkRequest()) return Conflict(RepairOrder.ReworkUnrepairableMessage);
            if (input.Approve && order.Status is ("COMPLETED" or "CANCELLED" or "UNREPAIRABLE"))
                return Conflict("Đơn sửa chữa đã kết thúc.");
            assessment = new InstrumentAssessment
            {
                InstrumentId = order.InstrumentId,
                RepairOrderId = order.RepairOrderId,
                IsUnrepairable = true,
                EstimatedCost = 0,
                Reason = string.IsNullOrWhiteSpace(input.Notes) ? "Báo cáo kiểm định: không thể sửa chữa" : input.Notes.Trim(),
                Status = "Pending",
                ReportedBy = order.TechnicianId,
                Instrument = order.Instrument
            };
            db.InstrumentAssessments.Add(assessment);
            await db.SaveChangesAsync(ct);
        }
        return await ReviewAssessment(assessment.InstrumentAssessmentId, input, ct);
    }

    [HttpGet("returns")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,ACCOUNTANT,WAREHOUSE_STAFF,STAFF,REPAIR_TECHNICIAN")]
    public async Task<IActionResult> Returns(CancellationToken ct) => Ok(await db.CustomerReturns.AsNoTracking().OrderByDescending(r => r.CreatedAt)
        .Select(r => new { r.CustomerReturnId, r.OutboundOrderItemId, r.Item.OutboundOrderId, r.Item.OutboundOrder.OrderCode,
            r.Item.InstrumentId, r.Item.Instrument.InventoryNumber, r.Status, r.Reason, r.LocationId, r.ReceivedAt }).ToListAsync(ct));

    [HttpPost("returns")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,ACCOUNTANT")]
    public async Task<IActionResult> RequestReturn(BusinessInventoryController.ReturnInput input, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(input.RequestKey) || input.RequestKey.Length > 100 || string.IsNullOrWhiteSpace(input.Reason) || input.Reason.Length > 2000) return BadRequest();
        var item = await db.OutboundOrderItems.Include(i => i.Instrument).Include(i => i.OutboundOrder).SingleOrDefaultAsync(i => i.OutboundOrderItemId == input.OutboundOrderItemId, ct);
        if (item is null || !item.WasIssued || item.SalePrice == null || item.CostPrice == null || !item.OutboundOrder.DeliveredAt.HasValue || item.OutboundOrder.IsBusinessCompleted) return Conflict("Sản phẩm chưa giao, chưa đối chiếu giá hoặc đơn đã chốt. Mở lại đơn trước khi nhận hoàn.");
        if (InventoryLifecycle.NormalizeCondition(item.IssuedCondition ?? item.Instrument.Condition) == "Unrepairable") return Conflict("Hàng thanh lý không được hoàn.");
        if (await db.CustomerReturns.AnyAsync(r => r.OutboundOrderItemId == input.OutboundOrderItemId || r.RequestKey == input.RequestKey, ct)) return Conflict("Sản phẩm đã có yêu cầu hoàn.");
        db.CustomerReturns.Add(new CustomerReturn { OutboundOrderItemId = item.OutboundOrderItemId, RequestKey = input.RequestKey, Reason = input.Reason.Trim(), CreatedBy = actor.UserId!.Value });
        item.OutboundOrder.Revision++; await db.SaveChangesAsync(ct); return Ok();
    }

    [HttpPost("returns/{id:long}/receive")]
    [Authorize(Roles = "WAREHOUSE_STAFF,STAFF,ADMIN")]
    public async Task<IActionResult> ReceiveReturn(long id, BusinessInventoryController.ReceiveReturnInput input, CancellationToken ct)
    {
        if (!await db.WarehouseLocations.AnyAsync(l => l.LocationId == input.LocationId && l.IsActive && l.LocationType == "INSTRUMENT", ct)) return BadRequest("Vị trí không hợp lệ.");
        IActionResult? failure = null;
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            var record = await db.CustomerReturns.Include(r => r.Item).ThenInclude(i => i.Instrument).Include(r => r.Item).ThenInclude(i => i.OutboundOrder).SingleOrDefaultAsync(r => r.CustomerReturnId == id, ct);
            if (record is null) { failure = NotFound(); return; }
            if (InventoryLifecycle.NormalizeCondition(record.Item.IssuedCondition ?? record.Item.Instrument.Condition) == "Unrepairable") { failure = Conflict("Hàng thanh lý không được hoàn."); return; }
            if (record.Status != "Requested" || record.Item.Instrument.Status is not ("Sold" or "Scrapped") || record.Item.OutboundOrder.IsBusinessCompleted) { failure = Conflict("Hàng đã nhận hoặc trạng thái đã thay đổi."); return; }
            if (await InstrumentStorageAvailability.IsOccupied(db, input.LocationId, ct))
            { failure = Conflict("Ô đã có đàn hoặc đang được giữ chỗ nhập hàng. Chọn ô trống khác."); return; }
            record.Status = "Received"; record.LocationId = input.LocationId; record.ReceivedAt = DateTime.UtcNow; record.ReceivedBy = actor.UserId;
            record.Item.Instrument.Status = "PendingInspection"; record.Item.Instrument.LocationId = input.LocationId; record.Item.Instrument.UpdatedAt = DateTime.UtcNow;
            var knownRepairCost = await InventoryValuation.SpentRepairCostAsync(db, record.Item.InstrumentId, ct);
            record.Item.Instrument.CostBasisAdjustment = record.Item.CostPrice!.Value - record.Item.Instrument.PurchasePrice - knownRepairCost;
            record.Item.Instrument.CurrentCostPrice = record.Item.CostPrice.Value;
            record.Item.OutboundOrder.Revision++;
            AddMovement(record.Item.Instrument, "CustomerReturn", "CustomerReturn", id, record.Reason);
            await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);
        });
        return failure ?? Ok();
    }

    [HttpPost("returns/{id:long}/inspect")]
    [Authorize(Roles = "REPAIR_TECHNICIAN,ADMIN")]
    public async Task<IActionResult> InspectReturn(long id, BusinessInventoryController.ReturnInspectionInput input, CancellationToken ct)
    {
        if (input.Result is not ("Passed" or "NeedsRepair" or "Unrepairable")) return BadRequest();
        var record = await db.CustomerReturns.Include(r => r.Item).ThenInclude(i => i.Instrument).SingleOrDefaultAsync(r => r.CustomerReturnId == id, ct);
        if (record is null) return NotFound();
        if (record.Status != "Received" || record.Item.Instrument.Status != "PendingInspection") return Conflict("Hàng không còn chờ kiểm định.");
        var instrument = record.Item.Instrument;
        record.Status = "Inspected";
        if (input.Result == "Passed") instrument.Status = InventoryLifecycle.NormalizeCondition(instrument.Condition) == "Unrepairable" ? "PendingDisposal" : "Available";
        else
        {
            instrument.Condition = "Used"; instrument.Status = "Out-for-repair";
            if (input.Result == "Unrepairable")
                db.InstrumentAssessments.Add(new InstrumentAssessment { InstrumentId = instrument.InstrumentId, IsUnrepairable = true,
                    Reason = "Kiểm định hàng hoàn: không thể sửa chữa", ReportedBy = actor.UserId!.Value });
        }
        instrument.UpdatedAt = DateTime.UtcNow;
        await InventoryValuation.AssignVersionAsync(db, instrument, ct);
        await db.SaveChangesAsync(ct); return Ok();
    }

    [HttpGet("stocktakes")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF")]
    public async Task<IActionResult> Stocktakes(CancellationToken ct)
    {
        var owner = User.IsInRole("BUSINESS_OWNER") || User.IsInRole("ADMIN");
        return Ok(await db.StocktakeSessions.AsNoTracking().Where(s => owner || s.AssignedTo == actor.UserId).OrderByDescending(s => s.CreatedAt)
            .Select(s => new { s.StocktakeSessionId, s.Title, s.AssignedTo, s.CreatedBy, s.Status, s.CreatedAt, s.ReviewedBy,
                Lines = s.Lines.Select(l => new { l.StocktakeLineId, l.InstrumentId, l.SparePartLotId, l.LocationId, l.ExpectedQuantity, l.CountedQuantity,
                    l.IsDamaged, l.Notes, l.SnapshotStatus, l.SnapshotCondition,
                    Label = l.InstrumentId.HasValue ? db.Instruments.Where(i => i.InstrumentId == l.InstrumentId).Select(i => i.InventoryNumber).FirstOrDefault()
                        : db.SparePartLots.Where(p => p.SparePartLotId == l.SparePartLotId).Select(p => p.ContainerName).FirstOrDefault() }).ToList() }).ToListAsync(ct));
    }

    [HttpPost("stocktakes")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public async Task<IActionResult> CreateStocktake(BusinessInventoryController.StocktakeInput input, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(input.Title) || input.Title.Length > 200 || input.LocationIds.Count == 0) return BadRequest();
        if (!await db.Users.AnyAsync(u => u.UserId == input.AssignedTo && u.IsActive && (u.Role.RoleCode == "WAREHOUSE_STAFF" || u.Role.RoleCode == "STAFF"), ct)) return BadRequest("Nhân viên kho không hợp lệ.");
        var instruments = await db.Instruments.Where(i => i.LocationId != null && input.LocationIds.Contains(i.LocationId.Value)).ToListAsync(ct);
        var lots = await db.SparePartLots.Where(l => l.LocationId != null && input.LocationIds.Contains(l.LocationId.Value)).ToListAsync(ct);
        var session = new StocktakeSession { Title = input.Title.Trim(), AssignedTo = input.AssignedTo, CreatedBy = actor.UserId!.Value };
        foreach (var i in instruments) session.Lines.Add(new StocktakeLine { InstrumentId = i.InstrumentId, LocationId = i.LocationId, ExpectedQuantity = 1,
            SnapshotStatus = i.Status, SnapshotCondition = i.Condition, SnapshotUpdatedAt = i.UpdatedAt });
        foreach (var l in lots) session.Lines.Add(new StocktakeLine { SparePartLotId = l.SparePartLotId, LocationId = l.LocationId, ExpectedQuantity = l.RemainingQuantity, LotRevision = l.Revision });
        if (session.Lines.Count == 0) return BadRequest("Phạm vi kiểm kê không có sản phẩm.");
        db.StocktakeSessions.Add(session); await db.SaveChangesAsync(ct); return Ok(new { session.StocktakeSessionId });
    }

    [HttpPost("stocktakes/{id:long}/submit")]
    [Authorize(Roles = "WAREHOUSE_STAFF,STAFF,ADMIN")]
    public async Task<IActionResult> SubmitCount(long id, List<BusinessInventoryController.CountInput> input, CancellationToken ct)
    {
        var session = await db.StocktakeSessions.Include(s => s.Lines).SingleOrDefaultAsync(s => s.StocktakeSessionId == id, ct);
        if (session is null) return NotFound();
        if (session.AssignedTo != actor.UserId && !User.IsInRole("ADMIN")) return Forbid();
        if (session.Status is not ("Assigned" or "Rejected")) return Conflict("Nhiệm vụ đã gửi/chốt.");
        if (input.Count != session.Lines.Count || input.Select(i => i.StocktakeLineId).Distinct().Count() != input.Count
            || input.Any(i => i.CountedQuantity < 0 || i.Notes.Length > 2000 || !session.Lines.Any(l => l.StocktakeLineId == i.StocktakeLineId))) return BadRequest("Cần nhập đủ các dòng kiểm kê.");
        foreach (var count in input)
        {
            var line = session.Lines.Single(l => l.StocktakeLineId == count.StocktakeLineId);
            if (line.InstrumentId.HasValue && count.CountedQuantity > 1) return BadRequest("Mỗi đàn có số lượng 0 hoặc 1.");
            line.CountedQuantity = count.CountedQuantity; line.IsDamaged = count.IsDamaged; line.Notes = count.Notes;
        }
        session.Status = "Submitted"; await db.SaveChangesAsync(ct); return Ok();
    }

    [HttpPost("stocktakes/{id:long}/review")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public async Task<IActionResult> ReviewCount(long id, BusinessInventoryController.ReviewInput input, CancellationToken ct)
    {
        IActionResult? failure = null;
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            var session = await db.StocktakeSessions.Include(s => s.Lines).SingleOrDefaultAsync(s => s.StocktakeSessionId == id, ct);
            if (session is null) { failure = NotFound(); return; }
            if (session.Status != "Submitted") { failure = Conflict("Nhiệm vụ chưa gửi hoặc đã chốt."); return; }
            if (input.Approve)
            {
                foreach (var line in session.Lines)
                {
                    if (line.InstrumentId.HasValue)
                    {
                        var instrument = await db.Instruments.FindAsync([line.InstrumentId.Value], ct);
                        if (instrument is null || instrument.LocationId != line.LocationId || instrument.UpdatedAt != line.SnapshotUpdatedAt
                            || instrument.Status != line.SnapshotStatus || instrument.Condition != line.SnapshotCondition)
                        { failure = Conflict("Nhạc cụ đã thay đổi sau khi lập phiếu; cần kiểm kê lại."); return; }
                        if (line.CountedQuantity == 0) { instrument.Status = "Lost"; instrument.LocationId = null; }
                        else if (line.IsDamaged) { instrument.Condition = "Used"; instrument.Status = "Out-for-repair"; }
                        if (line.CountedQuantity == 0 || line.IsDamaged)
                        {
                            instrument.UpdatedAt = DateTime.UtcNow; await InventoryValuation.AssignVersionAsync(db, instrument, ct);
                            AddMovement(instrument, "Adjustment", "StocktakeSession", id, line.Notes);
                        }
                    }
                    else if (line.SparePartLotId.HasValue)
                    {
                        var lot = await db.SparePartLots.Include(l => l.SparePart).SingleAsync(l => l.SparePartLotId == line.SparePartLotId.Value, ct);
                        if (lot.Revision != line.LotRevision || lot.LocationId != line.LocationId) { failure = Conflict("Thùng đã thay đổi sau khi lập phiếu; cần kiểm kê lại."); return; }
                        var difference = line.CountedQuantity!.Value - lot.RemainingQuantity;
                        lot.RemainingQuantity = line.CountedQuantity.Value; lot.Revision++;
                        lot.SparePart.StockQuantity += difference; lot.SparePart.UpdatedAt = DateTime.UtcNow;
                    }
                }
            }
            session.Status = input.Approve ? "Approved" : "Rejected"; session.ReviewedBy = actor.UserId;
            await db.SaveChangesAsync(ct); await tx.CommitAsync(ct);
        });
        return failure ?? Ok();
    }

    private void AddMovement(Instrument instrument, string type, string reference, long id, string notes) => db.InventoryTransactions.Add(new InventoryTransaction
    { InstrumentId = instrument.InstrumentId, TransactionType = type, ToLocationId = instrument.LocationId, ReferenceType = reference,
        ReferenceId = id, PerformedBy = actor.UserId!.Value, TransactionDate = DateTime.UtcNow, Notes = notes });
}
