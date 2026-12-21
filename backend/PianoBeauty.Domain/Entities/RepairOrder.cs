using System;

namespace PianoBeauty.Domain.Entities
{
    public class RepairOrder
    {
        public const string ReworkRequestMarker = "[Yêu cầu sửa lại]:";
        public const string ReworkUnrepairableMessage = "Không thể chọn kết luận 'Không thể sửa chữa' cho đơn đã được yêu cầu sửa lại.";

        public long RepairOrderId { get; set; }
        public long InstrumentId { get; set; }
        public long TechnicianId { get; set; }
        public string Status { get; set; } = null!;
        public bool IsMaterialsIssued { get; set; }
        public long? MaterialsIssuedBy { get; set; }
        public DateTime? MaterialsIssuedAt { get; set; }
        public DateTime? StartDate { get; set; }
        public DateTime? CompletionDate { get; set; }
        public string? Notes { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }

        public Instrument Instrument { get; set; } = null!;
        public User Technician { get; set; } = null!;
        public RepairAssignmentItem? AssignmentItem { get; set; }

        public static readonly string[] ClosedStatuses = ["COMPLETED", "CANCELLED", "REJECTED", "UNREPAIRABLE"];
        public bool CanCancelBeforeWork() =>
            Status == "PENDING" && StartDate is null && CompletionDate is null &&
            !IsMaterialsIssued && MaterialsIssuedAt is null;

        public bool IsUnassigned()
        {
            return AssignmentItem?.Assignment?.UnassignedAt != null && !ClosedStatuses.Contains(Status);
        }
        public bool IsAssignedTo(long? technicianId)
        {
            return TechnicianId == technicianId && !IsUnassigned();
        }
        public bool IsOverdue(DateTime utcNow)
        {
            return AssignmentItem?.Assignment is { } assignment
            && assignment.Deadline <= utcNow && !ClosedStatuses.Contains(Status);
        }
        public const string OverdueMessage = "Đơn sửa chữa đã quá hạn. Vui lòng gửi lý do và chờ Owner xử lý.";

        public bool HasReworkRequest()
        {
            return Notes?.Contains(ReworkRequestMarker, StringComparison.Ordinal) == true;
        }
    }
}
