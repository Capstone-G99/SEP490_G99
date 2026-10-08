using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IReceivingQuantityEntryRepository
{
    Task<ReceivingQuantityEntry?> GetByIdAsync(
        long entryId,
        CancellationToken cancellationToken = default);
    Task<ReceivingQuantityEntry> AddAsync(
        ReceivingQuantityEntry entry,
        CancellationToken cancellationToken = default);
    Task UpdateAsync(
        ReceivingQuantityEntry entry,
        CancellationToken cancellationToken = default);
    Task RemoveAsync(
        ReceivingQuantityEntry entry,
        CancellationToken cancellationToken = default);
}
