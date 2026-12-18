namespace PianoBeauty.Application.Common.Interfaces;

public interface IOutboundSelectionRepository
{
    Task<string?> GetAuditConflictAsync(IReadOnlyCollection<long> instrumentIds, CancellationToken ct);
    Task<long[]> RefreshAsync(long userId, Guid session, CancellationToken ct);
    Task<(bool Success, string? Error)> HoldAsync(
        long userId,
        Guid session,
        long instrumentId,
        CancellationToken ct);
    Task ReleaseAsync(
        long userId,
        Guid session,
        long? instrumentId,
        CancellationToken ct);
    Task<bool> ValidateAsync(
        Guid? session,
        long? userId,
        IEnumerable<long> instrumentIds,
        CancellationToken ct);
    Task ConsumeAsync(
        Guid? session,
        long? userId,
        IEnumerable<long> instrumentIds,
        CancellationToken ct);
}
