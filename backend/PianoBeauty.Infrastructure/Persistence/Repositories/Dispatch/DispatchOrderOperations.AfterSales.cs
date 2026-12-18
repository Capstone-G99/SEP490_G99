using DispatchResult = PianoBeauty.Application.Common.Models.Result<PianoBeauty.Application.Features.Inventory.DTOs.DispatchOrderResponseDto>;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Application.Features.Inventory.Queries;
using System.Text.Json.Nodes;

using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

internal sealed partial class DispatchOrderOperations
{
    public async Task<DispatchResult> StoreOnSiteFailure(long id, StoreOnSiteFailureDto input, CancellationToken ct)
    {
        if (actor.UserId == null)
        {
            return Unauthorized();
        }

        DispatchResult? failure = null;
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            db.ChangeTracker.Clear();
            failure = null;
            var dispatch = await Query().SingleOrDefaultAsync(d => d.DispatchOrderId == id, ct);
            if (dispatch == null)
            {
                failure = NotFound();
                return;
            }
            if (dispatch.Revision != input.Revision)
            {
                failure = Conflict("Đơn đã thay đổi. Vui lòng tải lại.");
                return;
            }
            var repair = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "ON_SITE_REPAIR");
            if (JsonInteger(repair?["staffId"]) != actor.UserId)
            {
                failure = Forbid();
                return;
            }
            if (repair?["status"]?.ToString() != "Approved" || repair["repairResult"]?.ToString() != "Unrepairable"
                || repair["liquidationStoredAt"] != null)
            {
                failure = Conflict("Không có đàn chờ cất vào khu thanh lý hoặc nhiệm vụ đã hoàn tất.");
                return;
            }
            var location = await db.WarehouseLocations.SingleOrDefaultAsync(l => l.LocationId == input.LocationId, ct);
            if (location?.IsActive != true || location.LocationType != "INSTRUMENT" || !IsLiquidationLocation(location))
            {
                failure = BadRequest("Chọn vị trí thanh lý đang hoạt động.");
                return;
            }
            var reports = repair["instrumentReports"] as JsonArray;
            var ids = reports != null
                ? reports
                    .Where(r => r?["repairResult"]?.ToString() == "Unrepairable")
                    .Select(r => JsonInteger(r?["instrumentId"]))
                    .ToList()
                : (repair["instrumentIds"] as JsonArray)?.Select(JsonInteger).ToList() ?? [];
            var items = dispatch.OutboundOrder.Items
                .Where(i => ids.Contains(i.InstrumentId)
                && !i.ReplacedByItemId.HasValue && (i.WasIssued || i.Status == "pass")
                && i.Notes?.Contains("[REMOVED_FROM_HANDOVER]") != true)
                    .ToList();
            if (ids.Count == 0 || ids.Any(x => !x.HasValue) || ids.Distinct().Count() != ids.Count || items.Count != ids.Count
                || items.Any(i => i.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]") == true || i.Instrument.Status is not ("Sold" or "Dispatching")))
            {
                failure = Conflict("Danh sách đàn không hợp lệ hoặc đã được nhận hoàn.");
                return;
            }
            var now = DateTime.UtcNow;
            var accessoryPlan = GetOutboundOrderByIdQueryHandler
                .ReadAccessories(dispatch.OutboundOrder.WorkflowData)
                .ToList();
            var returnedInstrumentIds = ids.Select(value => value!.Value).ToHashSet();
            var attachedAccessories = accessoryPlan
                .Where(row =>
            {
                var match = System.Text.RegularExpressions.Regex.Match(
                    row.Notes ?? "",
                    @"\[ATTACHED_TO_INSTRUMENT:(\d+)\]",
                    System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                return match.Success && long.TryParse(match.Groups[1].Value, out var instrumentId)
                    && returnedInstrumentIds.Contains(instrumentId)
                    && row.Notes?.Contains("[REMOVED_FROM_HANDOVER]", StringComparison.Ordinal) != true
                    && row.Notes?.Contains("[RESTOCKED]", StringComparison.Ordinal) != true
                    && row.Notes?.Contains("[CUSTOMER_RETURN_RESTOCKED]", StringComparison.Ordinal) != true
                    && DispatchAccessoryQuantity(new OrderHandoverItem { Quantity = row.Quantity, Notes = row.Notes })
                        > ReturnedAccessoryQuantity(new OrderHandoverItem { Quantity = row.Quantity, Notes = row.Notes });
            })
                .ToList();
            var accessoryIds = attachedAccessories.Select(row => row.AccessoryId).Distinct().ToList();
            var selections = input.Accessories ?? [];
            if (selections.Count != accessoryIds.Count || selections
                .Select(selection => selection.OrderHandoverItemId)
                .Distinct()
                .Count() != selections.Count
                || selections.Any(selection => !accessoryIds.Contains(selection.OrderHandoverItemId)))
            {
                failure = BadRequest("Chọn vị trí cất cho đầy đủ phụ kiện đi kèm đàn.");
                return;
            }
            var locationIds = selections.Select(selection => selection.LocationId).Distinct().ToList();
            var accessoryLocations = (await db.WarehouseLocations
                .Where(candidate => locationIds.Contains(candidate.LocationId))
                .ToListAsync(ct))
                .Where(IsAccessoryReturnLocation)
                    .ToDictionary(candidate => candidate.LocationId);
            if (selections.Any(selection => !accessoryLocations.ContainsKey(selection.LocationId)))
            {
                failure = BadRequest("Vị trí cất phụ kiện phải là vị trí phụ kiện đang hoạt động.");
                return;
            }
            var accessories = await db.Accessories
                .Where(accessory => accessoryIds.Contains(accessory.AccessoryId))
                .ToDictionaryAsync(accessory => accessory.AccessoryId, ct);
            foreach (var row in attachedAccessories)
            {
                if (!accessories.TryGetValue(row.AccessoryId, out var accessory))
                {
                    failure = Conflict("Không tìm thấy phụ kiện đi kèm đàn để hoàn kho.");
                    return;
                }
                var projected = new OrderHandoverItem { Quantity = row.Quantity, Notes = row.Notes };
                var quantity = Math.Max(0, DispatchAccessoryQuantity(projected) - ReturnedAccessoryQuantity(projected));
                if (quantity == 0)
                {
                    continue;
                }

                if ((long)accessory.StockQuantity + quantity > int.MaxValue)
                {
                    failure = BadRequest("Số lượng phụ kiện vượt giới hạn lưu trữ.");
                    return;
                }
                var stockBefore = accessory.StockQuantity;
                accessory.StockQuantity += quantity;
                accessory.UpdatedAt = now;
                accessory.LocationId = selections.Single(selection => selection.OrderHandoverItemId == row.AccessoryId).LocationId;
                row.Notes = System.Text.RegularExpressions.Regex.Replace(row.Notes ?? "", @"\n?\[CUSTOMER_RETURN_QUANTITY:\d+\]", "")
                    + $"\n[CUSTOMER_RETURN_QUANTITY:{ReturnedAccessoryQuantity(projected) + quantity}]\n[CUSTOMER_RETURN_RESTOCKED]";
                db.BusinessAuditEntries.Add(new BusinessAuditEntry
                {
                    EntityType = "Accessory",
                    EntityId = accessory.AccessoryId,
                    Action = "CustomerReturn",
                    BeforeValue = $"stock={stockBefore}",
                    AfterValue = $"stock={accessory.StockQuantity}; quantity={quantity}; location={accessory.LocationId}; dispatch={id}; onsite=true",
                    PerformedBy = actor.UserId.Value
                });
            }
            if (attachedAccessories.Count > 0)
            {
                dispatch.OutboundOrder.WorkflowData = UpsertSection(
                    dispatch.OutboundOrder.WorkflowData,
                    "ACCESSORY_ITEMS",
                                System.Text.Json.JsonSerializer.Serialize(accessoryPlan, new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web)));
            }

            var receipt = new ReceivingRecord
            {
                ReceivingCode = $"RO-{id}-{input.Revision}",
                Status = "Completed",
                CreatedBy = actor.UserId.Value,
                ReceivedDate = now,
                CreatedAt = now,
                UpdatedAt = now,
                Notes = $"Nhận đàn không thể sửa tận nơi từ đơn {dispatch.OutboundOrder.OrderCode} vào khu thanh lý."
            };
            foreach (var item in items)
            {
                var instrument = item.Instrument;
                item.IssuedCondition ??= InventoryLifecycle.NormalizeCondition(instrument.Condition);
                item.Notes = $"{item.Notes}\n[CUSTOMER_RETURN_RECEIVED]";
                instrument.Condition = "Unrepairable";
                instrument.Status = "PendingDisposal";
                instrument.LocationId = location.LocationId;
                instrument.ReceivedAt = now;
                instrument.UpdatedAt = now;
                receipt.Instruments.Add(new ReceivingInstrument
                {
                    MaterialisedInstrumentId = instrument.InstrumentId,
                    SerialNumber = instrument.SerialNumber,
                    ModelId = instrument.ModelId,
                    InstrumentTypeId = instrument.InstrumentTypeId,
                    LocationId = location.LocationId,
                    Condition = "Unrepairable",
                    InspectionResult = "Failed",
                    PurchasePrice = instrument.PurchasePrice,
                    CurrentCostPrice = instrument.CurrentCostPrice,
                    IsRepairable = false,
                    CreatedAt = now,
                    UpdatedAt = now,
                    Notes = receipt.Notes
                });
                db.CustomerReturns.Add(new CustomerReturn
                {
                    OutboundOrderItemId = item.OutboundOrderItemId,
                    RequestKey = $"onsite-return-{id}-{item.OutboundOrderItemId}",
                    Reason = receipt.Notes,
                    Status = "Inspected",
                    LocationId = location.LocationId,
                    CreatedBy = actor.UserId.Value,
                    ReceivedBy = actor.UserId,
                    CreatedAt = now,
                    ReceivedAt = now
                });
                db.InventoryTransactions.Add(new InventoryTransaction
                {
                    InstrumentId = instrument.InstrumentId,
                    TransactionType = "CustomerReturn",
                    ToLocationId = location.LocationId,
                    ReferenceType = "DispatchOrder",
                    ReferenceId = id,
                    PerformedBy = actor.UserId.Value,
                    TransactionDate = now,
                    Notes = receipt.Notes
                });
            }
            db.ReceivingRecords.Add(receipt);
            repair["liquidationLocationId"] = location.LocationId;
            repair["liquidationStoredAt"] = now;
            repair["liquidationStoredByUserId"] = actor.UserId.Value;
            dispatch.OutboundOrder.WorkflowData = UpsertSection(dispatch.OutboundOrder.WorkflowData, "ON_SITE_REPAIR", repair.ToJsonString());
            dispatch.Revision++;
            dispatch.UpdatedAt = now;
            dispatch.OutboundOrder.Revision++;
            dispatch.OutboundOrder.UpdatedAt = now;
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        });
        return failure ?? Ok();
    }

    private bool IsAfterSalesOwner()
    {
        return new[] { "BUSINESS_OWNER", "ADMIN" }.Any(caller.Roles.Contains);
    }

    public async Task<DispatchResult> GetReturnTasks(long id, CancellationToken ct)
    {
        if (actor.UserId == null)
        {
            return Unauthorized();
        }

        var dispatch = await Query()
            .AsNoTracking()
            .SingleOrDefaultAsync(d => d.DispatchOrderId == id, ct);
        if (dispatch == null)
        {
            return NotFound();
        }

        var data = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "DIRECT_RETURN");
        var assignedStaffId = JsonInteger(data?["warehouseStaffId"]);
        var canViewAsStaff = new[] { "WAREHOUSE_STAFF", "STAFF" }.Any(caller.Roles.Contains)
            && (!assignedStaffId.HasValue || assignedStaffId == actor.UserId);
        if (!IsAfterSalesOwner() && !canViewAsStaff)
        {
            return Forbid();
        }

        var ids = (data?["repairOrderIds"] as JsonArray)?.Select(n => JsonInteger(n)!.Value).ToList() ?? [];
        return Ok(await db.RepairOrders
            .AsNoTracking()
            .Where(r => ids.Contains(r.RepairOrderId))
            .Select(r => new
            {
                r.RepairOrderId,
                r.InstrumentId,
                r.Status,
                r.Instrument.SerialNumber,
                r.Instrument.InventoryNumber,
                r.Instrument.LocationId,
                r.CompletionDate,
                r.UpdatedAt,
                ReportNotes = r.Notes,
                Reports = db.RepairDetails
                    .Where(d => d.RepairOrderId == r.RepairOrderId)
                    .OrderByDescending(d => d.RepairDetailId)
                    .Select(d => new { d.RepairDetailId, d.RepairType, d.Description, d.Notes, d.Status, d.CreatedAt })
                        .ToList(),
                ReportDescription = db.RepairDetails
                    .Where(d => d.RepairOrderId == r.RepairOrderId)
                    .OrderByDescending(d => d.RepairDetailId)
                        .Select(d => d.Description)
                        .FirstOrDefault()
            })
                .ToListAsync(ct));
    }

    private async Task<DispatchResult> ChangeAfterSales(
        long id,
        int revision,
        Func<DispatchOrder, JsonObject, CancellationToken, Task<DispatchResult?>> change,
            CancellationToken ct)
    {
        if (actor.UserId == null)
        {
            return Unauthorized();
        }

        DispatchResult? failure = null;
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var tx = db.Database.IsRelational()
                ? await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.ReadCommitted, ct)
                : await db.Database.BeginTransactionAsync(ct);
            db.ChangeTracker.Clear();
            failure = null;
            var dispatch = await Query().SingleOrDefaultAsync(d => d.DispatchOrderId == id, ct);
            if (dispatch == null)
            {
                failure = NotFound();
                return;
            }
            if (dispatch.Revision != revision)
            {
                failure = Conflict("Đơn đã thay đổi. Vui lòng tải lại.");
                return;
            }
            var data = DispatchOrderCompletionPolicy.ReadSection(dispatch.OutboundOrder.WorkflowData, "DIRECT_RETURN");
            if (data == null)
            {
                failure = Conflict("Đơn chưa có yêu cầu hoàn hàng.");
                return;
            }
            failure = await change(dispatch, data, ct);
            if (failure != null)
            {
                return;
            }

            dispatch.OutboundOrder.WorkflowData = UpsertSection(dispatch.OutboundOrder.WorkflowData, "DIRECT_RETURN", data.ToJsonString());
            dispatch.Revision++;
            dispatch.UpdatedAt = DateTime.UtcNow;
            dispatch.OutboundOrder.Revision++;
            dispatch.OutboundOrder.UpdatedAt = dispatch.UpdatedAt;
            db.BusinessAuditEntries.Add(new BusinessAuditEntry
            {
                EntityType = "DispatchOrder",
                EntityId = id,
                Action = "AfterSales",
                BeforeValue = revision.ToString(),
                AfterValue = data["status"]!.ToString(),
                PerformedBy = actor.UserId.Value
            });
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        });
        return failure ?? Ok(new
        {
            success = true
        });
    }

    public Task<DispatchResult> ConfirmReturnArrival(long id, ConfirmDispatchReturnArrivalDto input, CancellationToken ct)
    {
        return ChangeAfterSales(id, input.Revision, async (dispatch, data, token) =>
        {
            if (!new[] { "SALE_STAFF", "SALE" }.Any(caller.Roles.Contains))
            {
                return Forbid();
            }
            // The Sale Staff who created the outbound order owns the return flow.
            // OrderHandovers was retired and must not be queried here.
            if (dispatch.OutboundOrder.CreatedBy != actor.UserId)
            {
                return Forbid();
            }

            if (dispatch.Status != "Returning" || data["status"]?.ToString() != "ReturnRequested")
            {
                return Conflict("Chỉ xác nhận hàng đang chuyển hoàn, chưa nhận về kho.");
            }

            data["status"] = "ArrivedAtWarehouse";
            data["arrivedAt"] = DateTime.UtcNow;
            data["arrivedByUserId"] = actor.UserId!.Value;
            data["arrivedBy"] = await db.Users
                .Where(u => u.UserId == actor.UserId)
                .Select(u => u.FullName)
                .FirstOrDefaultAsync(token);
            return null;
        }, ct);
    }

    public Task<DispatchResult> AssignReturnedRepair(long id, AssignDispatchReturnDto input, CancellationToken ct)
    {
        return ChangeAfterSales(id, input.Revision, async (dispatch, data, token) =>
        {
            if (!IsAfterSalesOwner())
            {
                return Forbid();
            }

            if (dispatch.Status != "Returning" || data["status"]?.ToString() != "ArrivedAtWarehouse")
            {
                return Conflict("Sales Staff phải xác nhận đơn hoàn đã về kho trước khi phân công.");
            }

            var technician = await db.Users
                .Include(u => u.Role)
                .SingleOrDefaultAsync(u => u.UserId == input.TechnicianId, token);
            if (technician?.IsActive != true || technician.Role.RoleCode is not ("REPAIR_TECHNICIAN" or "TECHNICIAN"))
            {
                return BadRequest("Chọn KTV đang hoạt động, đúng vai trò.");
            }

            var warehouseStaff = await db.Users
                .Include(u => u.Role)
                .SingleOrDefaultAsync(u => u.UserId == input.WarehouseStaffId, token);
            if (warehouseStaff?.IsActive != true || warehouseStaff.Role.RoleCode is not ("WAREHOUSE_STAFF" or "STAFF"))
            {
                return BadRequest("Chọn nhân viên kho đang hoạt động, đúng vai trò.");
            }

            var selected = data["instrumentIds"] as JsonArray;
            var items = dispatch.OutboundOrder.Items
                .Where(i => selected?.Any(n => JsonInteger(n) == i.InstrumentId) == true
                && !i.ReplacedByItemId.HasValue && i.WasIssued
                && i.Notes?.Contains("[CUSTOMER_RETURN_RECEIVED]", StringComparison.Ordinal) != true)
                    .ToList();
            if (items.Count == 0 || items.Count != selected!.Count)
            {
                return Conflict("Danh sách đàn hoàn không hợp lệ hoặc đã nhận hoàn.");
            }

            var plan = input.Items ?? items
                .Select(i => new DispatchReturnInspectionDto(i.InstrumentId, "Store", input.LocationId))
                .ToList();
            if (plan.Count != items.Count || plan.Select(i => i.InstrumentId).Distinct().Count() != items.Count
                || plan.Any(p => !items.Any(i => i.InstrumentId == p.InstrumentId))
                || plan.Select(i => i.LocationId).Distinct().Count() != items.Count)
            {
                return BadRequest("Chọn một ô trống riêng cho từng đàn hoàn.");
            }

            var locations = new Dictionary<long, WarehouseLocation>();
            foreach (var target in plan.OrderBy(p => p.LocationId))
            {
                var location = await db.WarehouseLocations.SingleOrDefaultAsync(l => l.LocationId == target.LocationId, token);
                if (location?.IsActive != true || location.LocationType != "INSTRUMENT" || IsLiquidationLocation(location))
                {
                    return BadRequest("Chọn vị trí chờ sửa chữa ngoài khu thanh lý.");
                }

                if (await InstrumentStorageAvailability.IsOccupied(db, location.LocationId, token))
                {
                    return Conflict($"Ô {location.LocationCode} đã có đàn hoặc đang được giữ chỗ nhập hàng. Chọn ô trống khác.");
                }

                locations[target.InstrumentId] = location;
            }
            var ids = items.Select(i => i.InstrumentId).ToList();
            if (await db.RepairOrders.AnyAsync(r => ids.Contains(r.InstrumentId)
                && r.Status != "COMPLETED" && r.Status != "CANCELLED" && r.Status != "UNREPAIRABLE" && r.Status != "REJECTED", token))
            {
                return Conflict("Có đàn đang có nhiệm vụ sửa chữa chưa kết thúc.");
            }

            var now = DateTime.UtcNow;
            var receipt = new ReceivingRecord
            {
                ReceivingCode = $"RT-{id}-{dispatch.Revision}",
                Status = "Completed",
                CreatedBy = actor.UserId!.Value,
                AssignedTechnicianId = technician.UserId,
                ReceivedDate = now,
                CreatedAt = now,
                UpdatedAt = now,
                Notes = $"Nhận hoàn từ {dispatch.OutboundOrder.OrderCode}, chờ sửa chữa và cất hàng."
            };
            db.ReceivingRecords.Add(receipt);
            var tasks = new List<RepairOrder>();
            foreach (var item in items)
            {
                var location = locations[item.InstrumentId];
                item.Instrument.Condition = "Used";
                item.Instrument.Status = "Under-repair";
                item.Instrument.LocationId = location.LocationId;
                item.Instrument.UpdatedAt = now;
                item.Instrument.ReceivedAt = now;
                item.Notes = $"{item.Notes}\n[CUSTOMER_RETURN_RECEIVED]";
                receipt.Instruments.Add(new ReceivingInstrument
                {
                    InstrumentTypeId = item.Instrument.InstrumentTypeId,
                    ModelId = item.Instrument.ModelId,
                    SerialNumber = item.Instrument.SerialNumber,
                    Condition = "Used",
                    LocationId = location.LocationId,
                    PurchasePrice = item.Instrument.PurchasePrice,
                    CurrentCostPrice = item.Instrument.CurrentCostPrice,
                    InspectionResult = "Pending",
                    MaterialisedInstrumentId = item.InstrumentId,
                    Notes = "Hàng hoàn chờ KTV kiểm tra và sửa chữa.",
                    CreatedAt = now,
                    UpdatedAt = now
                });
                var task = new RepairOrder
                {
                    InstrumentId = item.InstrumentId,
                    TechnicianId = technician.UserId,
                    Status = "PENDING",
                    CreatedAt = now,
                    UpdatedAt = now,
                    Notes = $"[AFTER_SALES_RETURN:{id}] Hoàn hàng từ {dispatch.OutboundOrder.OrderCode}. {data["reason"]}"
                };
                db.RepairOrders.Add(task);
                tasks.Add(task);
                db.CustomerReturns.Add(new CustomerReturn
                {
                    OutboundOrderItemId = item.OutboundOrderItemId,
                    RequestKey = $"DSP-{id}-{dispatch.Revision}-{item.InstrumentId}",
                    Reason = data["reason"]?.ToString() ?? "Hoàn hàng",
                    Status = "Received",
                    LocationId = location.LocationId,
                    CreatedBy = actor.UserId.Value,
                    ReceivedBy = actor.UserId.Value,
                    ReceivedAt = now
                });
                db.InventoryTransactions.Add(new InventoryTransaction
                {
                    InstrumentId = item.InstrumentId,
                    TransactionType = "CustomerReturn",
                    ToLocationId = location.LocationId,
                    ReferenceType = "DispatchOrder",
                    ReferenceId = id,
                    PerformedBy = actor.UserId.Value,
                    TransactionDate = now,
                    Notes = "Nhận hàng hoàn, chờ KTV sửa và nhân viên kho cất hàng."
                });
            }
            await db.SaveChangesAsync(token);
            dispatch.ReturnReceivingRecordId = receipt.ReceivingRecordId;
            data["status"] = "RepairAssigned";
            data["technicianId"] = technician.UserId;
            data["technicianName"] = technician.FullName;
            data["warehouseStaffId"] = warehouseStaff.UserId;
            data["warehouseStaffName"] = warehouseStaff.FullName ?? warehouseStaff.Username;
            data["assignedAt"] = now;
            data["receivedAt"] = now;
            data["repairOrderIds"] = new JsonArray(tasks.Select(t => (JsonNode?)JsonValue.Create(t.RepairOrderId)).ToArray());
            return null;
        }, ct);
    }

    public Task<DispatchResult> StoreReturnedRepair(long id, StoreDispatchReturnDto input, CancellationToken ct)
    {
        return ChangeAfterSales(id, input.Revision, async (dispatch, data, token) =>
        {
            var assignedStaffId = JsonInteger(data["warehouseStaffId"]);
            if (!new[] { "WAREHOUSE_STAFF", "STAFF" }.Any(caller.Roles.Contains)
                || (assignedStaffId.HasValue && assignedStaffId != actor.UserId))
            {
                return Forbid();
            }

            if (data["status"]?.ToString() != "RepairAssigned" || data["repairOrderIds"] is not JsonArray taskIds)
            {
                return Conflict("Đơn chưa được phân công cất hàng hoặc đã hoàn tất.");
            }

            var ids = taskIds.Select(n => JsonInteger(n)!.Value).ToList();
            var tasks = await db.RepairOrders
                .Where(r => ids.Contains(r.RepairOrderId))
                .ToListAsync(token);
            if (tasks.Count != ids.Count || tasks.Any(t => t.Status is not ("COMPLETED" or "UNREPAIRABLE")))
            {
                return Conflict("Chờ KTV hoàn tất xử lý tất cả đàn trước khi cất hàng.");
            }

            if (input.Items == null || input.Items.Count != tasks.Count || input.Items.Select(i => i.InstrumentId).Distinct().Count() != tasks.Count)
            {
                return BadRequest("Chọn vị trí cất cho từng đàn, không trùng.");
            }

            var locationIds = input.Items.Select(i => i.LocationId).Distinct().ToList();
            var locations = await db.WarehouseLocations
                .Where(l => locationIds.Contains(l.LocationId))
                .ToDictionaryAsync(l => l.LocationId, token);
            var alreadyInLiquidation = input.Items
                .Where(item =>
                tasks.Any(task => task.InstrumentId == item.InstrumentId && task.Status == "UNREPAIRABLE")
                && dispatch.OutboundOrder.Items.Any(outbound => outbound.InstrumentId == item.InstrumentId
                    && outbound.Instrument.LocationId == item.LocationId)
                && locations.TryGetValue(item.LocationId, out var location) && IsLiquidationLocation(location))
                .Select(item => item.InstrumentId)
                    .ToHashSet();
            if (input.Items
                .GroupBy(i => i.LocationId)
                .Any(group => group.Count() > 1
                && (!locations.TryGetValue(group.Key, out var location) || !string.IsNullOrWhiteSpace(location.Rack)
                    || group.Any(item => !alreadyInLiquidation.Contains(item.InstrumentId)))))
            {
                return BadRequest("Mỗi ô chỉ cất một cây đàn. Chọn các ô trống khác nhau.");
            }

            foreach (var target in input.Items.OrderBy(i => i.LocationId))
            {
                if (!alreadyInLiquidation.Contains(target.InstrumentId)
                                && await InstrumentStorageAvailability.IsOccupied(db, target.LocationId, token))
                {
                    return Conflict("Vị trí cất đã có đàn hoặc đang được giữ chỗ nhập hàng. Làm mới và chọn ô trống khác.");
                }
            }

            var accessoryPlan = data["accessoryItems"] as JsonArray ?? new JsonArray();
            var accessoryInputs = input.Accessories ?? [];
            if (accessoryInputs.Count != accessoryPlan.Count
                || accessoryInputs.Select(a => a.OrderHandoverItemId).Distinct().Count() != accessoryPlan.Count)
            {
                return BadRequest("Chọn vị trí cất cho tất cả phụ kiện hoàn.");
            }

            var receivedAccessories = new JsonArray();
            var accessoryLocations = new Dictionary<long, long>();
            foreach (var planned in accessoryPlan)
            {
                var itemId = JsonInteger(planned?["orderHandoverItemId"]);
                var accessoryId = JsonInteger(planned?["accessoryId"]) ?? itemId;
                var accessory = accessoryId.HasValue
                    ? await db.Accessories.SingleOrDefaultAsync(a => a.AccessoryId == accessoryId.Value, token)
                    : null;
                var target = accessoryInputs.SingleOrDefault(a => a.OrderHandoverItemId == itemId);
                var location = target == null ? null : await db.WarehouseLocations.SingleOrDefaultAsync(l => l.LocationId == target.LocationId, token);
                var quantity = JsonInteger(planned?["quantity"]) ?? 0;
                if (accessory == null || location?.IsActive != true || !IsAccessoryReturnLocation(location)
                    || quantity <= 0 || (long)accessory.StockQuantity + quantity > int.MaxValue)
                {
                    return BadRequest("Phụ kiện, số lượng hoặc vị trí cất không hợp lệ.");
                }

                if (accessoryLocations.TryGetValue(accessory.AccessoryId, out var existingLocation) && existingLocation != location.LocationId)
                {
                    return BadRequest("Các dòng cùng loại phụ kiện phải cất cùng vị trí.");
                }

                accessoryLocations[accessory.AccessoryId] = location.LocationId;
                accessory.StockQuantity += (int)quantity;
                accessory.LocationId = location.LocationId;
                accessory.UpdatedAt = DateTime.UtcNow;
                receivedAccessories.Add(new JsonObject
                {
                    ["orderHandoverItemId"] = itemId,
                    ["accessoryId"] = accessory.AccessoryId,
                    ["accessoryName"] = accessory.AccessoryName,
                    ["quantity"] = quantity,
                    ["unit"] = accessory.Unit,
                    ["locationId"] = location.LocationId,
                    ["locationName"] = location.LocationName,
                    ["receivedAt"] = DateTime.UtcNow,
                    ["receivedByUserId"] = actor.UserId!.Value
                });
            }
            var inspectionResults = new JsonArray();
            foreach (var task in tasks)
            {
                var result = input.Items.SingleOrDefault(i => i.InstrumentId == task.InstrumentId);
                var location = result == null ? null : locations.GetValueOrDefault(result.LocationId);
                if (location?.IsActive != true || location.LocationType != "INSTRUMENT"
                    || (task.Status == "UNREPAIRABLE") != IsLiquidationLocation(location))
                {
                    return BadRequest("Đàn sửa xong cất ngoài khu thanh lý; đàn không thể sửa cất vào khu thanh lý.");
                }

                var outboundItem = dispatch.OutboundOrder.Items.Single(i => i.InstrumentId == task.InstrumentId);
                var instrument = outboundItem.Instrument;
                instrument.LocationId = location.LocationId;
                instrument.Condition = task.Status == "COMPLETED" ? "Repaired" : "Unrepairable";
                instrument.Status = task.Status == "COMPLETED" ? "Available" : "PendingDisposal";
                instrument.UpdatedAt = DateTime.UtcNow;
                if (!alreadyInLiquidation.Contains(task.InstrumentId))
                {
                    db.InventoryTransactions.Add(new InventoryTransaction
                    {
                        InstrumentId = instrument.InstrumentId,
                        TransactionType = "ReturnStored",
                        ToLocationId = location.LocationId,
                        ReferenceType = "DispatchOrder",
                        ReferenceId = id,
                        PerformedBy = actor.UserId!.Value,
                        TransactionDate = DateTime.UtcNow,
                        Notes = "Staff xác nhận cất hàng hoàn sau sửa chữa."
                    });
                }

                var outboundItemId = outboundItem.OutboundOrderItemId;
                var returned = await db.CustomerReturns.SingleAsync(r => r.OutboundOrderItemId == outboundItemId, token);
                returned.Status = "Inspected";
                returned.LocationId = location.LocationId;
                var receiptItem = await db.ReceivingInstruments.SingleOrDefaultAsync(r => r.ReceivingRecordId == dispatch.ReturnReceivingRecordId
                    && r.MaterialisedInstrumentId == task.InstrumentId, token);
                if (receiptItem != null)
                {
                    receiptItem.LocationId = location.LocationId;
                    receiptItem.Condition = instrument.Condition;
                    receiptItem.IsRepairable = task.Status == "COMPLETED";
                    receiptItem.InspectionResult = "Passed";
                    receiptItem.UpdatedAt = DateTime.UtcNow;
                }
                inspectionResults.Add(new JsonObject
                {
                    ["instrumentId"] = task.InstrumentId,
                    ["serialNumber"] = instrument.SerialNumber,
                    ["decision"] = task.Status == "COMPLETED" ? "Resale" : "Liquidation",
                    ["locationId"] = location.LocationId,
                    ["locationName"] = location.LocationName,
                    ["notes"] = "Staff đã xác nhận cất hàng sau khi KTV xử lý."
                });
            }
            var storingStaffName = await db.Users
                .Where(u => u.UserId == actor.UserId)
                .Select(u => u.FullName ?? u.Username)
                    .FirstOrDefaultAsync(token);
            data["status"] = "Completed";
            data["storedAt"] = DateTime.UtcNow;
            data["storedByUserId"] = actor.UserId!.Value;
            data["storedBy"] = storingStaffName;
            data["warehouseStaffId"] = actor.UserId.Value;
            data["warehouseStaffName"] = storingStaffName;
            data["receivedAccessories"] = receivedAccessories;
            data["inspectionResults"] = inspectionResults;
            data["isProductMatched"] = true;
            data["isRepairable"] = tasks.Any(t => t.Status == "COMPLETED");
            dispatch.Status = "Returned";
            dispatch.ReturnedAt = DateTime.UtcNow;
            dispatch.OutboundOrder.Status = "Failed";
            return null;
        }, ct);
    }
}
