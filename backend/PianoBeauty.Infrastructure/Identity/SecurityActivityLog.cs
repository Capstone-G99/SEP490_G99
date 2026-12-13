using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Identity;

public sealed class SecurityActivityLog(PianoBeautyDbContext context) : ISecurityActivityLog
{
    public async Task RecordAsync(long actorId, string action, CancellationToken cancellationToken)
    {
        context.BusinessAuditEntries.Add(new BusinessAuditEntry
        {
            EntityType = "SecurityActivity", EntityId = actorId, PerformedBy = actorId,
            Action = action, OccurredAt = DateTime.UtcNow
        });
        await context.SaveChangesAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<SecurityActivityDto>> GetOwnAsync(long actorId, CancellationToken cancellationToken) =>
        await context.BusinessAuditEntries.AsNoTracking()
            .Where(entry => entry.EntityType == "SecurityActivity" && entry.EntityId == actorId)
            .OrderByDescending(entry => entry.OccurredAt).ThenByDescending(entry => entry.BusinessAuditEntryId)
            .Take(100)
            .Select(entry => new SecurityActivityDto(entry.BusinessAuditEntryId, entry.PerformedBy, entry.Action, entry.OccurredAt))
            .ToListAsync(cancellationToken);
}
