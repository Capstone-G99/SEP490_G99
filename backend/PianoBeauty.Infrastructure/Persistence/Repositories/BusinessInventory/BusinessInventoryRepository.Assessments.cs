using System.Data;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed partial class BusinessInventoryRepository
{
    public async Task<Result<BusinessInventoryResponseDto>> GetInstrumentAssessmentsAsync(long? repairOrderId, long? instrumentId, CancellationToken ct)
    {
        var query = db.InstrumentAssessments
            .AsNoTracking()
            .Include(a => a.Instrument)
            .AsQueryable();
        if (repairOrderId.HasValue)
        {
            query = query.Where(a => a.RepairOrderId == repairOrderId);
        }

        if (instrumentId.HasValue)
        {
            query = query.Where(a => a.InstrumentId == instrumentId);
        }

        var assessments = await query.OrderByDescending(a => a.CreatedAt).ToListAsync(ct);
        await InstrumentSellingPrices.ApplyAsync(db, assessments.Select(a => a.Instrument), ct);
        return Ok(assessments.Select(a => new
        {
            a.InstrumentAssessmentId,
            a.InstrumentId,
            a.Instrument.InventoryNumber,
            a.RepairOrderId,
            a.IsUnrepairable,
            a.EstimatedCost,
            a.Reason,
            a.Status,
            a.ReportedBy,
            a.ReviewedBy,
            a.Instrument.SellingPrice,
            MissingSellingPrice = a.Instrument.SellingPrice == null,
            CostWarning = a.Instrument.SellingPrice.HasValue && a.EstimatedCost > a.Instrument.SellingPrice
        }));
    }

    public async Task<Result<BusinessInventoryResponseDto>> CreateInstrumentAssessmentAsync(
        CreateInstrumentAssessmentDto input,
        bool canAssessOthers,
        bool isTechnician,
        CancellationToken ct)
    {
        var instrument = await db.Instruments.FindAsync([input.InstrumentId], ct);
        if (instrument is null)
        {
            return NotFound();
        }

        if (input.EstimatedCost < 0 || string.IsNullOrWhiteSpace(input.Reason) || input.Reason.Length > 2000)
        {
            return BadRequest("Báo cáo không hợp lệ.");
        }

        if (instrument.Status is "Sold" or "Lost" or "Scrapped" or "Dispatching" or "Reserved" or "PendingDisposal")
        {
            return Conflict("Nhạc cụ không ở trạng thái kiểm định.");
        }

        if (input.RepairOrderId.HasValue)
        {
            var order = await db.RepairOrders
                .AsNoTracking()
                .Include(o => o.AssignmentItem)
                .ThenInclude(i => i!.Assignment)
                .SingleOrDefaultAsync(o => o.RepairOrderId == input.RepairOrderId && o.InstrumentId == input.InstrumentId
                && (o.TechnicianId == actor.UserId || canAssessOthers) && o.Status != "COMPLETED" && o.Status != "CANCELLED", ct);
            if (order is null)
            {
                return BadRequest("Đơn sửa chữa không thuộc kỹ thuật viên/nhạc cụ này.");
            }

            if (isTechnician)
            {
                if (!order.IsAssignedTo(actor.UserId))
                {
                    return Forbid();
                }

                if (order.IsOverdue(DateTime.UtcNow))
                {
                    return Conflict(RepairOrder.OverdueMessage);
                }
            }
            if (input.IsUnrepairable && order.HasReworkRequest())
            {
                return Conflict(RepairOrder.ReworkUnrepairableMessage);
            }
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
            db.InstrumentAssessments.Add(new InstrumentAssessment
            {
                InstrumentId = input.InstrumentId,
                RepairOrderId = input.RepairOrderId,
                IsUnrepairable = input.IsUnrepairable,
                EstimatedCost = input.EstimatedCost,
                Reason = input.Reason.Trim(),
                ReportedBy = actor.UserId!.Value
            });
        }
        await db.SaveChangesAsync(ct);
        return Ok();
    }

    public async Task<Result<BusinessInventoryResponseDto>> ReviewInstrumentAssessmentAsync(long id, ReviewBusinessInventoryDto input, CancellationToken ct)
    {
        Result<BusinessInventoryResponseDto>? failure = null;
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var tx = db.Database.IsRelational()
                ? await db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct)
                : await db.Database.BeginTransactionAsync(ct);
            if (db.Database.IsRelational())
            {
                await db.InstrumentAssessments
                    .FromSqlInterpolated($"""
                    SELECT * FROM `InstrumentAssessments` WHERE `InstrumentAssessmentId` = {id} FOR UPDATE
                    """)
                        .AsNoTracking()
                        .ToListAsync(ct);
            }

            var assessment = await db.InstrumentAssessments
                .Include(a => a.Instrument)
                .SingleOrDefaultAsync(a => a.InstrumentAssessmentId == id, ct);
            if (assessment is null)
            {
                failure = NotFound();
                return;
            }
            if (assessment.Status != "Pending")
            {
                failure = Conflict("Báo cáo đã được duyệt.");
                return;
            }
            if (assessment.Instrument.Status is "Sold" or "Lost" or "Scrapped" or "Dispatching" or "Reserved")
            {
                failure = Conflict("Trạng thái nhạc cụ đã thay đổi.");
                return;
            }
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
                {
                    failure = Conflict("Đơn sửa chữa đã kết thúc.");
                    return;
                }
                liquidationLocation = await InstrumentStorageAvailability.FindLiquidationDestination(db, assessment.Instrument, ct);
                if (liquidationLocation == null)
                {
                    failure = Conflict("Chưa có vị trí thanh lý phù hợp. Hãy cấu hình hoặc giải phóng vị trí thanh lý trước khi duyệt.");
                    return;
                }
            }
            assessment.Status = input.Approve ? "Approved" : "Rejected";
            assessment.ReviewedBy = actor.UserId;
            assessment.ReviewedAt = DateTime.UtcNow;
            if (input.Approve && assessment.IsUnrepairable)
            {
                if (order != null)
                {
                    var parts = await db.RepairParts
                        .Where(p => p.RepairDetail.RepairOrderId == order.RepairOrderId)
                        .ToListAsync(ct);
                    if ((order.Status is "IN_PROGRESS" or "PENDING_QA") && await db.RepairMaterialAllocations.AnyAsync(
                        a => a.RepairPart.RepairDetail.RepairOrderId == order.RepairOrderId && a.UsedQuantity == null, ct))
                    {
                        failure = Conflict("Cần chốt thực dùng/hoàn dư trước khi duyệt không thể sửa.");
                        return;
                    }
                    foreach (var part in parts)
                    {
                        await InventoryValuation.RestoreAsync(db, part, ct);
                    }

                    var instrument = assessment.Instrument;
                    if (instrument.LocationId != liquidationLocation!.LocationId)
                    {
                        db.InventoryTransactions.Add(new InventoryTransaction
                        {
                            InstrumentId = instrument.InstrumentId,
                            TransactionType = "RepairLiquidationTransfer",
                            FromLocationId = instrument.LocationId,
                            ToLocationId = liquidationLocation.LocationId,
                            ReferenceType = "RepairOrder",
                            ReferenceId = order.RepairOrderId,
                            PerformedBy = order.TechnicianId,
                            TransactionDate = DateTime.UtcNow,
                            Notes = "Chuyển đàn vào khu thanh lý sau khi duyệt báo cáo không thể sửa chữa."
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
                assessment.Instrument.Condition = "Unrepairable";
                assessment.Instrument.Status = "PendingDisposal";
                if (order?.Notes?.Contains("[AFTER_SALES_RETURN:", StringComparison.Ordinal) == true)
                {
                    assessment.Instrument.Status = "PendingStorage";
                }

                assessment.Instrument.IsUnrepairableReported = false;
                assessment.Instrument.UpdatedAt = DateTime.UtcNow;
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
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        });
        return failure ?? Ok();
    }

    public async Task<Result<BusinessInventoryResponseDto>> ReviewUnrepairableOrderAsync(
        long repairOrderId,
        ReviewBusinessInventoryDto input,
        CancellationToken ct)
    {
        var assessment = await db.InstrumentAssessments
            .Include(a => a.Instrument)
            .Where(a => a.RepairOrderId == repairOrderId && a.IsUnrepairable && a.Status == "Pending")
            .OrderByDescending(a => a.CreatedAt)
            .FirstOrDefaultAsync(ct);
        if (assessment is null)
        {
            var order = await db.RepairOrders
                .Include(o => o.Instrument)
                .SingleOrDefaultAsync(o => o.RepairOrderId == repairOrderId, ct);
            if (order is null)
            {
                return NotFound();
            }

            if (input.Approve && order.HasReworkRequest())
            {
                return Conflict(RepairOrder.ReworkUnrepairableMessage);
            }

            if (input.Approve && order.Status is ("COMPLETED" or "CANCELLED" or "UNREPAIRABLE"))
            {
                return Conflict("Đơn sửa chữa đã kết thúc.");
            }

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
        return await ReviewInstrumentAssessmentAsync(assessment.InstrumentAssessmentId, input, ct);
    }
}
