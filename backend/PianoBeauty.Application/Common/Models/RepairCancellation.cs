using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Models;

public static class RepairCancellation
{
    public const string CancelledMarker = "[REPAIR_SOURCE_CANCELLED]";
    public const string ContinueMarker = "[REPAIR_CONTINUE_AFTER_CANCELLATION]";

    public static async Task ApplyAsync(
        RepairOrder order,
        string source,
        IRepairPartRepository? parts,
            CancellationToken ct)
    {
        if (order.Notes?.Contains(CancelledMarker, StringComparison.Ordinal) == true)
        {
            return;
        }
        // MaterialsIssuedAt survives supplemental requests, which reset IsMaterialsIssued.
        var received = order.IsMaterialsIssued || order.MaterialsIssuedAt.HasValue;
        var noParts = parts != null && order.Status is ("APPROVED" or "IN_PROGRESS" or "PENDING_QA" or "PENDING_REVIEW")
            && !(await parts.GetAllAsync(repairOrderId: order.RepairOrderId, cancellationToken: ct)).Any();
        var canContinue = received || noParts;
        var terminal = order.Status is "COMPLETED" or "CANCELLED" or "UNREPAIRABLE";
        if (!terminal && !canContinue)
        {
            order.Status = "CANCELLED";
        }

        order.Notes = $"{order.Notes}\n{CancelledMarker}\n{source}"
                    + (canContinue ? $"\n{ContinueMarker}\nTiếp tục sửa chữa độc lập, không cần soạn cho đơn xuất đã hủy/bỏ sản phẩm." : "");
        order.UpdatedAt = DateTime.UtcNow;
    }
}
