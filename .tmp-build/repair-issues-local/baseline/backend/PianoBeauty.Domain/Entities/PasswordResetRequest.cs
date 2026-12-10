namespace PianoBeauty.Domain.Entities;

public class PasswordResetRequest
{
    public long PasswordResetRequestId { get; set; }
    public long UserId { get; set; }
    public string Status { get; set; } = PasswordResetRequestStatuses.Pending;
    public DateTime RequestedAt { get; set; }
    public DateTime? ProcessedAt { get; set; }
    public long? ProcessedByUserId { get; set; }
    public string? RejectionReason { get; set; }
    public string? TokenHash { get; set; }
    public DateTime? TokenExpiresAt { get; set; }
    public DateTime? TokenUsedAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }

    public User User { get; set; } = null!;
    public User? ProcessedByUser { get; set; }
}

public static class PasswordResetRequestStatuses
{
    public const string Pending = "PENDING";
    public const string Approved = "APPROVED";
    public const string Rejected = "REJECTED";
    public const string Completed = "COMPLETED";
    public const string Expired = "EXPIRED";
}
