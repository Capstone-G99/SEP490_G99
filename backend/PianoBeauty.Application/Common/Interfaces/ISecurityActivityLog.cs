namespace PianoBeauty.Application.Common.Interfaces;

public sealed record SecurityActivityDto(long Id, long ActorId, string Action, DateTime OccurredAt);

public interface ISecurityActivityLog
{
    Task RecordAsync(long actorId, string action, CancellationToken cancellationToken);
    Task<IReadOnlyList<SecurityActivityDto>> GetOwnAsync(long actorId, CancellationToken cancellationToken);
}
