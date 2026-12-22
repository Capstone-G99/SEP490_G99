using System.Data;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class RepairableReportRepository(
    PianoBeautyDbContext db,
    ICurrentUserService currentUser) : IRepairableReportRepository
{
    public Task<Result<RepairStatusUpdateDto>> SubmitAsync(
        long repairOrderId,
        RepairableReportDto? report,
        bool restrictToCurrentTechnician,
        CancellationToken cancellationToken)
    {
        var description = report?.Description?.Trim();
        var notes = report?.Notes?.Trim();
        if (report != null && (string.IsNullOrEmpty(description)
            || description.Length > 4000
            || notes?.Length > 1000
            || report.Items is null
            || report.Items.Any(item => item.SparePartId <= 0 || item.Quantity <= 0)))
        {
            return Task.FromResult(Result<RepairStatusUpdateDto>.Failure(
                "Nhập nội dung báo cáo hợp lệ và số lượng linh kiện nguyên dương."));
        }

        return db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            db.ChangeTracker.Clear();
            await using var transaction = db.Database.IsRelational()
                ? await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken)
                : null;

            var order = await db.RepairOrders
                .Include(item => item.AssignmentItem)
                .ThenInclude(item => item!.Assignment)
                .SingleOrDefaultAsync(item => item.RepairOrderId == repairOrderId, cancellationToken);
            if (order is null)
            {
                return Result<RepairStatusUpdateDto>.Failure("Không tìm thấy đơn sửa chữa.", 404);
            }

            if (restrictToCurrentTechnician && !order.IsAssignedTo(currentUser.UserId))
            {
                return Result<RepairStatusUpdateDto>.Failure("Bạn không được phân công đơn sửa chữa này.", 403);
            }

            var now = DateTime.UtcNow;
            if (restrictToCurrentTechnician && order.IsOverdue(now))
            {
                return Result<RepairStatusUpdateDto>.Failure(RepairOrder.OverdueMessage, 409);
            }

            if (report is null)
            {
                var existing = await db.RepairDetails
                    .Where(item => item.RepairOrderId == repairOrderId)
                    .OrderByDescending(item => item.RepairDetailId)
                    .FirstOrDefaultAsync(cancellationToken);
                if (order.Status != "PENDING_REVIEW"
                    || existing?.RepairType != "Báo cáo kiểm định"
                    || existing.Status != "PENDING_REVIEW")
                {
                    return Result<RepairStatusUpdateDto>.Failure(
                        "Đơn không có báo cáo có thể sửa chữa đang chờ chuyển bước.", 409);
                }

                existing.RepairType = "REPAIRABLE";
                existing.Status = "APPROVED";
                existing.UpdatedAt = now;
            }
            else
            {
                if (order.Status != "INSPECTING")
                {
                    return Result<RepairStatusUpdateDto>.Failure(
                                        "Chỉ gửi báo cáo có thể sửa chữa khi đơn đang kiểm định.", 409);
                }

                var partIds = report.Items.Select(item => item.SparePartId).Distinct().OrderBy(id => id).ToList();
                // Serialize competing reports before reading pending slips, including across API instances.
                if (db.Database.IsMySql())
                {
                    foreach (var id in partIds)
                        await db.Database.ExecuteSqlInterpolatedAsync(
                            $"SELECT `SparePartId` FROM `SpareParts` WHERE `SparePartId` = {id} FOR UPDATE", cancellationToken);
                }
                var parts = partIds.Count == 0
                    ? new Dictionary<long, SparePart>()
                    : await db.SpareParts
                        .AsNoTracking()
                        .Where(part => partIds.Contains(part.SparePartId))
                        .ToDictionaryAsync(part => part.SparePartId, cancellationToken);
                if (parts.Count != partIds.Count)
                {
                    return Result<RepairStatusUpdateDto>.Failure(
                                        "Linh kiện được chọn không còn tồn tại.");
                }

                var pending = await WorkshopSparePartIssues.PendingQuantitiesAsync(db, partIds, cancellationToken);
                foreach (var group in report.Items.GroupBy(item => item.SparePartId))
                {
                    var part = parts[group.Key];
                    var reserved = pending.GetValueOrDefault(group.Key);
                    var available = Math.Max(0m, part.StockQuantity - reserved);
                    if (group.Sum(item => (long)item.Quantity) > available)
                    {
                        return Result<RepairStatusUpdateDto>.Failure(
                            $"{part.PartName} chỉ còn {available:0.##} {part.Unit} khả dụng. Đã giữ {reserved:0.##} {part.Unit} cho các phiếu chờ xuất.",
                            reserved > 0 ? 409 : 400);
                    }
                }

                var detail = new RepairDetail
                {
                    RepairOrderId = repairOrderId,
                    RepairType = "REPAIRABLE",
                    Description = description!,
                    Notes = notes,
                    Status = "APPROVED",
                    CreatedAt = now,
                    UpdatedAt = now
                };
                db.RepairDetails.Add(detail);
                foreach (var item in report.Items)
                {
                    var part = parts[item.SparePartId];
                    db.RepairParts.Add(new RepairPart
                    {
                        RepairDetail = detail,
                        SparePartId = part.SparePartId,
                        PartName = part.PartName,
                        Quantity = item.Quantity,
                        UnitCost = part.UnitPrice,
                        TotalCost = RepairRules.CalculateRepairPartTotal(item.Quantity, part.UnitPrice),
                        CreatedAt = now,
                        UpdatedAt = now
                    });
                }
            }

            order.Status = "APPROVED";
            order.IsMaterialsIssued = false;
            order.MaterialsIssuedBy = null;
            order.MaterialsIssuedAt = null;
            order.UpdatedAt = now;
            await db.SaveChangesAsync(cancellationToken);

            var latestDetailId = await db.RepairDetails
                .Where(item => item.RepairOrderId == repairOrderId && item.Status == "APPROVED")
                .OrderByDescending(item => item.RepairDetailId)
                .Select(item => (long?)item.RepairDetailId)
                .FirstOrDefaultAsync(cancellationToken);
            var plannedParts = await db.RepairParts
                .Where(part => part.RepairDetailId == latestDetailId && part.SparePartId.HasValue)
                .ToListAsync(cancellationToken);
            foreach (var part in plannedParts)
            {
                await WorkshopSparePartIssues.GetLineAsync(db, part, currentUser.UserId, cancellationToken);
            }

            await db.SaveChangesAsync(cancellationToken);

            if (transaction != null)
            {
                await transaction.CommitAsync(cancellationToken);
            }

            return Result<RepairStatusUpdateDto>.Success(new(order.Status, order.UpdatedAt));
        });
    }
}
