using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public enum RepairTarget
{
    Order, Detail, Part
}

public interface IRepairAccessRepository
{
    Task<RepairOrder?> FindOrderAsync(RepairTarget target, long id, CancellationToken ct);
}
