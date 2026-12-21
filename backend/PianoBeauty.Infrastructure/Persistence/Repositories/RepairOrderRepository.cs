using System.Data;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using System.Text.RegularExpressions;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class RepairOrderRepository : IRepairOrderRepository
{
    private readonly PianoBeautyDbContext _context;
    private readonly ICurrentUserService? _actor;

    public RepairOrderRepository(PianoBeautyDbContext context, ICurrentUserService? actor = null)
    {
        _context = context;
        _actor = actor;
    }

    public async Task<IReadOnlyList<RepairOrder>> GetAllAsync(
        long? instrumentId = null,
        long? technicianId = null,
        string? status = null,
        CancellationToken cancellationToken = default)
    {
        var query = _context.RepairOrders
            .Include(order => order.AssignmentItem)
                .ThenInclude(item => item!.Assignment)
            .Include(order => order.Instrument)
                .ThenInclude(instrument => instrument.Model)
                    .ThenInclude(model => model.Brand)
            .Include(order => order.Instrument)
                .ThenInclude(instrument => instrument.Location)
            .Include(order => order.Technician)
                .ThenInclude(user => user!.Role)
            .AsNoTracking()
            .AsQueryable();

        if (instrumentId.HasValue)
        {
            query = query.Where(order => order.InstrumentId == instrumentId.Value);
        }

        if (technicianId.HasValue)
        {
            query = query.Where(order => order.TechnicianId == technicianId.Value &&
                (order.AssignmentItem == null || order.AssignmentItem.Assignment.UnassignedAt == null ||
                    order.Status == "COMPLETED" || order.Status == "CANCELLED" ||
                    order.Status == "REJECTED" || order.Status == "UNREPAIRABLE"));
        }

        if (!string.IsNullOrWhiteSpace(status))
        {
            query = query.Where(order => order.Status == status);
        }

        return await query
            .OrderByDescending(order => order.CreatedAt)
            .ThenByDescending(order => order.RepairOrderId)
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<RepairOrder>> GetByInstrumentIdsAsync(
        IEnumerable<long> instrumentIds,
        CancellationToken cancellationToken = default)
    {
        var ids = instrumentIds.Distinct().ToList();
        if (ids.Count == 0)
        {
            return Array.Empty<RepairOrder>();
        }

        return await _context.RepairOrders
            .Include(order => order.Instrument)
                .ThenInclude(instrument => instrument.Model)
                    .ThenInclude(model => model.Brand)
            .Include(order => order.Instrument)
                .ThenInclude(instrument => instrument.Location)
            .Include(order => order.Technician)
                .ThenInclude(user => user!.Role)
            .Where(order => ids.Contains(order.InstrumentId))
            .OrderByDescending(order => order.CreatedAt)
            .ThenByDescending(order => order.RepairOrderId)
            .ToListAsync(cancellationToken);
    }

    public Task<RepairOrder?> GetByIdAsync(
        long repairOrderId,
        CancellationToken cancellationToken = default)
    {
        return _context.RepairOrders
            .Include(order => order.AssignmentItem)
                .ThenInclude(item => item!.Assignment)
            .Include(order => order.Instrument)
                .ThenInclude(instrument => instrument.Model)
                    .ThenInclude(model => model.Brand)
            .Include(order => order.Instrument)
                .ThenInclude(instrument => instrument.Location)
            .Include(order => order.Technician)
                .ThenInclude(user => user!.Role)
            .SingleOrDefaultAsync(order => order.RepairOrderId == repairOrderId, cancellationToken);
    }

    public async Task<RepairOrder> AddAsync(
        RepairOrder repairOrder,
        CancellationToken cancellationToken = default)
    {
        if (_context.Database.CurrentTransaction != null)
        {
            var now = DateTime.UtcNow;
            if (repairOrder.CreatedAt == default)
            {
                repairOrder.CreatedAt = now;
            }

            if (repairOrder.UpdatedAt == default)
            {
                repairOrder.UpdatedAt = now;
            }

            _context.RepairOrders.Add(repairOrder);
            await _context.SaveChangesAsync(cancellationToken);
            return repairOrder;
        }

        await _context.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var tx = await _context.Database.BeginTransactionAsync(cancellationToken);
            var instrument = await _context.Instruments.SingleAsync(i => i.InstrumentId == repairOrder.InstrumentId, cancellationToken);
            if (instrument.Status is "Sold" or "Scrapped" or "Lost" or "Reserved" or "PendingDisposal" or "PendingInspection")
            {
                throw new PianoBeauty.Domain.BusinessRuleException("Nhạc cụ không còn đủ điều kiện tạo đơn sửa chữa.");
            }

            if (await _context.RepairOrders.AnyAsync(o => o.InstrumentId == repairOrder.InstrumentId && o.Status != "COMPLETED" && o.Status != "UNREPAIRABLE" && o.Status != "CANCELLED" && o.Status != "REJECTED", cancellationToken))
            {
                throw new PianoBeauty.Domain.BusinessRuleException("Nhạc cụ đã có đơn sửa chữa đang xử lý.");
            }

            var now = DateTime.UtcNow;
            repairOrder.CreatedAt = now;
            repairOrder.UpdatedAt = now;
            instrument.Status = "Out-for-repair";
            instrument.UpdatedAt = now;
            _context.RepairOrders.Add(repairOrder);
            await _context.SaveChangesAsync(cancellationToken);
            await tx.CommitAsync(cancellationToken);
        });
        return repairOrder;
    }

    public Task<bool> TryCancelPendingAsync(
        RepairOrder repairOrder,
        CancellationToken cancellationToken = default)
    {
        async Task<bool> CancelAsync()
        {
            var entry = _context.Entry(repairOrder);
            await entry.ReloadAsync(cancellationToken);
            if (entry.State == EntityState.Detached ||
                !repairOrder.CanCancelBeforeWork() ||
                repairOrder.Notes?.Contains("[AFTER_SALES_RETURN:", StringComparison.Ordinal) == true ||
                await _context.OutboundOrderItems.AnyAsync(i => i.RepairOrderId == repairOrder.RepairOrderId, cancellationToken) ||
                await _context.RepairMaterialAllocations.AnyAsync(
                    a => a.RepairPart.RepairDetail.RepairOrderId == repairOrder.RepairOrderId &&
                        (a.UsedQuantity == null || a.UsedQuantity > 0), cancellationToken))
            {
                return false;
            }

            repairOrder.Status = "CANCELLED";
            await UpdateAsync(repairOrder, cancellationToken);
            return true;
        }

        if (_context.Database.CurrentTransaction != null || !_context.Database.IsRelational())
        {
            return CancelAsync();
        }

        return _context.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(
                IsolationLevel.Serializable, cancellationToken);
            var cancelled = await CancelAsync();
            await transaction.CommitAsync(cancellationToken);
            return cancelled;
        });
    }

    public async Task UpdateAsync(
        RepairOrder repairOrder,
        CancellationToken cancellationToken = default)
    {
        async Task ApplyUpdateAsync()
        {
            var oldStatus = _context.Entry(repairOrder).Property(x => x.Status).OriginalValue;
            var oldNotes = _context.Entry(repairOrder).Property(x => x.Notes).OriginalValue;
            var previousReworkCount = Regex.Matches(oldNotes ?? "", @"\[Yêu cầu sửa lại\]:\s*([^\r\n]+)", RegexOptions.IgnoreCase).Count;
            var currentReworkReasons = Regex
                .Matches(repairOrder.Notes ?? "", @"\[Yêu cầu sửa lại\]:\s*([^\r\n]+)", RegexOptions.IgnoreCase)
                .Select(match => match.Groups[1].Value.Trim())
                    .Where(reason => reason.Length > 0)
                    .ToList();
            foreach (var reason in currentReworkReasons.Skip(previousReworkCount))
            {
                _context.BusinessAuditEntries.Add(new BusinessAuditEntry
                {
                    EntityType = "RepairOrder",
                    EntityId = repairOrder.RepairOrderId,
                    Action = "RepairReworkRequested",
                    BeforeValue = oldStatus,
                    AfterValue = reason,
                    PerformedBy = _actor?.UserId ?? repairOrder.TechnicianId,
                    OccurredAt = DateTime.UtcNow
                });
            }
            var parts = await _context.RepairParts
                .Where(p => p.RepairDetail.RepairOrderId == repairOrder.RepairOrderId)
                .ToListAsync(cancellationToken);
            if (repairOrder.Status == "APPROVED")
            {
                var activeDetailId = await _context.RepairDetails
                    .Where(d => d.RepairOrderId == repairOrder.RepairOrderId)
                    .OrderByDescending(d => d.Status == "APPROVED")
                        .ThenByDescending(d => d.RepairDetailId)
                    .Select(d => (long?)d.RepairDetailId)
                        .FirstOrDefaultAsync(cancellationToken);
                foreach (var part in parts.Where(p => p.RepairDetailId == activeDetailId && p.SparePartId.HasValue))
                {
                    await WorkshopSparePartIssues.GetLineAsync(_context, part, _actor?.UserId, cancellationToken);
                }
            }
            if (repairOrder.Status == "NOT_FOUND")
            {
                if (oldStatus is not ("PENDING" or "NOT_FOUND") || parts.Count > 0)
                {
                    throw new PianoBeauty.Domain.BusinessRuleException("Chỉ được báo Không tìm thấy khi nhiệm vụ đang chờ kiểm định và chưa có linh kiện.");
                }

                var outboundItems = await _context.OutboundOrderItems
                    .Include(i => i.OutboundOrder)
                    .Where(i => i.RepairOrderId == repairOrder.RepairOrderId && !i.ReplacedByItemId.HasValue)
                    .ToListAsync(cancellationToken);
                if (outboundItems.Any(i => i.OutboundOrder.Status is not ("Assigned" or "Picking" or "Cancelled")))
                {
                    throw new PianoBeauty.Domain.BusinessRuleException("Đơn xuất đã gửi kết quả hoặc đã kết thúc; không thể báo Không tìm thấy.");
                }

                foreach (var item in outboundItems.Where(i => i.OutboundOrder.Status is "Assigned" or "Picking"))
                {
                    item.Status = "missing";
                    const string missingNote = "Kỹ thuật viên báo không tìm thấy đàn để kiểm định.";
                    if (item.Notes?.Contains(missingNote, StringComparison.Ordinal) != true)
                    {
                        item.Notes = string.IsNullOrWhiteSpace(item.Notes) ? missingNote : item.Notes + "\n" + missingNote;
                    }
                }
                foreach (var order in outboundItems
                    .Where(i => i.OutboundOrder.Status is "Assigned" or "Picking")
                    .Select(i => i.OutboundOrder)
                        .Distinct())
                {
                    order.Revision++;
                    order.UpdatedAt = DateTime.UtcNow;
                }
            }
            if (repairOrder.Status == "IN_PROGRESS" && oldStatus != "IN_PROGRESS")
            {
                if (await _context.InstrumentAssessments.AnyAsync(a => a.InstrumentId == repairOrder.InstrumentId && a.IsUnrepairable && a.Status == "Pending", cancellationToken))
                {
                    throw new PianoBeauty.Domain.BusinessRuleException("Nhạc cụ đang chờ Owner duyệt báo cáo không thể sửa chữa.");
                }

                if (parts.Any(p => p.SparePartId.HasValue) && !repairOrder.IsMaterialsIssued)
                {
                    var activeDetails = await _context.RepairDetails
                        .Where(d => d.RepairOrderId == repairOrder.RepairOrderId)
                        .OrderByDescending(d => d.RepairDetailId)
                            .ToListAsync(cancellationToken);
                    var activeDetail = activeDetails.FirstOrDefault(d => d.Status == "APPROVED") ?? activeDetails.FirstOrDefault();
                    var currentParts = parts.Where(p => activeDetail == null || p.RepairDetailId == activeDetail.RepairDetailId);
                    if (activeDetail?.RepairType == "REPAIRABLE" && currentParts.Any(p => p.SparePartId.HasValue))
                    {
                        throw new PianoBeauty.Domain.BusinessRuleException("Hãy xác nhận vị trí và số lượng linh kiện đã lấy trước khi bắt đầu sửa.");
                    }

                    foreach (var part in currentParts)
                    {
                        if (!await _context.RepairMaterialAllocations.AnyAsync(a => a.RepairPartId == part.RepairPartId, cancellationToken))
                        {
                            await InventoryValuation.ConsumeAsync(_context, part, cancellationToken, actorId: _actor?.UserId);
                        }
                    }

                    repairOrder.IsMaterialsIssued = true;
                    repairOrder.MaterialsIssuedAt = DateTime.UtcNow;
                }
            }
            if (repairOrder.Status is "CANCELLED" or "REJECTED")
            {
                if (oldStatus is "IN_PROGRESS" or "PENDING_QA" && await _context.RepairMaterialAllocations.AnyAsync(
                    a => a.RepairPart.RepairDetail.RepairOrderId == repairOrder.RepairOrderId && a.UsedQuantity == null, cancellationToken))
                {
                    throw new PianoBeauty.Domain.BusinessRuleException("Cần chốt thực dùng/hoàn dư trước khi hủy đơn đang sửa.");
                }

                foreach (var part in parts)
                {
                    await InventoryValuation.RestoreAsync(_context, part, cancellationToken);
                }
            }
            var instrument = await _context.Instruments.SingleAsync(i => i.InstrumentId == repairOrder.InstrumentId, cancellationToken);
            if (repairOrder.Status == "NOT_FOUND" && oldStatus != "NOT_FOUND"
                && !await _context.BusinessAuditEntries.AnyAsync(a => a.EntityType == "RepairOrder"
                    && a.EntityId == repairOrder.RepairOrderId && a.Action == "NOT_FOUND", cancellationToken))
            {
                _context.BusinessAuditEntries.Add(new BusinessAuditEntry
                {
                    EntityType = "RepairOrder",
                    EntityId = repairOrder.RepairOrderId,
                    Action = "NOT_FOUND",
                    BeforeValue = oldStatus,
                    AfterValue = System.Text.Json.JsonSerializer.Serialize(new
                    {
                        status = "NOT_FOUND",
                        instrumentId = instrument.InstrumentId,
                        locationId = instrument.LocationId,
                        instrumentStatus = instrument.Status
                    }),
                    PerformedBy = _actor?.UserId ?? repairOrder.TechnicianId,
                    OccurredAt = DateTime.UtcNow
                });
            }
            if (repairOrder.Status != "NOT_FOUND" && instrument.Condition != "Unrepairable" && instrument.Status != "PendingDisposal")
            {
                var performedBy = _actor?.UserId ?? repairOrder.TechnicianId;
                if (repairOrder.Status == "INSPECTING")
                {
                    await RepairWorkspaceLocation.EnterAsync(_context, instrument, repairOrder, performedBy, cancellationToken);
                }

                if (repairOrder.Status is "COMPLETED" or "CANCELLED" or "REJECTED")
                {
                    await RepairWorkspaceLocation.LeaveAsync(_context, instrument, repairOrder, performedBy, cancellationToken);
                }

                if (repairOrder.Status == "COMPLETED")
                {
                    instrument.Condition = "Repaired";
                    instrument.Status = "Available";
                }
                else if (repairOrder.Status is "CANCELLED" or "REJECTED")
                {
                    instrument.Status = "Out-for-repair";
                }
                else
                {
                    instrument.Status = "Under-repair";
                }
            }
            instrument.UpdatedAt = DateTime.UtcNow;
            repairOrder.UpdatedAt = DateTime.UtcNow;
            _context.RepairOrders.Update(repairOrder);
            await _context.SaveChangesAsync(cancellationToken);
        }

        if (_context.Database.CurrentTransaction != null || !_context.Database.IsRelational())
        {
            await ApplyUpdateAsync();
            return;
        }

        await _context.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var tx = await _context.Database.BeginTransactionAsync(cancellationToken);
            await ApplyUpdateAsync();
            await tx.CommitAsync(cancellationToken);
        });
    }

    public async Task UpdateAndRecalculateCostAsync(
        RepairOrder repairOrder,
        CancellationToken cancellationToken = default)
    {
        var executionStrategy = _context.Database.CreateExecutionStrategy();

        await executionStrategy.ExecuteAsync(async () =>
        {
            await using var transaction = await _context.Database.BeginTransactionAsync(cancellationToken);

            try
            {
                if (repairOrder.Status == "COMPLETED" && await _context.RepairMaterialAllocations.AnyAsync(
                    a => a.RepairPart.RepairDetail.RepairOrderId == repairOrder.RepairOrderId && a.UsedQuantity == null, cancellationToken))
                {
                    throw new PianoBeauty.Domain.BusinessRuleException("Cần báo cáo tiêu hao thực tế và hoàn trả linh kiện dư trước khi hoàn tất sửa chữa.");
                }

                repairOrder.UpdatedAt = DateTime.UtcNow;
                _context.RepairOrders.Update(repairOrder);
                await _context.SaveChangesAsync(cancellationToken);

                var instrument = await _context.Instruments
                    .SingleAsync(item => item.InstrumentId == repairOrder.InstrumentId, cancellationToken);
                var totalRepairPartsCost = await InventoryValuation.SpentRepairCostAsync(_context, repairOrder.InstrumentId, cancellationToken);
                instrument.CurrentCostPrice = decimal.Round(
                    instrument.PurchasePrice + instrument.CostBasisAdjustment + totalRepairPartsCost,
                    2,
                    MidpointRounding.AwayFromZero);
                instrument.UpdatedAt = DateTime.UtcNow;
                if (repairOrder.Status == "COMPLETED")
                {
                    var detailIds = await _context.RepairDetails
                        .Where(d => d.RepairOrderId == repairOrder.RepairOrderId)
                        .Select(d => d.RepairDetailId)
                            .ToListAsync(cancellationToken);
                    var issuedSlips = await _context.SparePartIssues
                        .Where(i => i.Status == SparePartIssue.Issued
                        && i.RepairDetailId.HasValue && detailIds.Contains(i.RepairDetailId.Value))
                            .ToListAsync(cancellationToken);
                    foreach (var issue in issuedSlips)
                    {
                        issue.Status = SparePartIssue.Closed;
                        issue.Revision++;
                    }
                    await RepairWorkspaceLocation.LeaveAsync(
                        _context,
                            instrument,
                            repairOrder,
                            _actor?.UserId ?? repairOrder.TechnicianId,
                            cancellationToken);
                    instrument.Condition = "Repaired";
                    instrument.Status = "Available";
                    await InventoryValuation.AssignVersionAsync(_context, instrument, cancellationToken);
                }
                await _context.SaveChangesAsync(cancellationToken);
                await transaction.CommitAsync(cancellationToken);
            }
            catch
            {
                await transaction.RollbackAsync(cancellationToken);
                throw;
            }
        });
    }
}
