using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

/// <summary>
/// Persistence boundary for individual <see cref="ReceivingInstrument"/> lines
/// inside a <see cref="ReceivingRecord"/> (FE6.1 / UC-58).
/// </summary>
public interface IReceivingInstrumentRepository
{
    Task<ReceivingInstrument?> GetByIdAsync(
        long receivingInstrumentId,
        CancellationToken cancellationToken = default);

    /// <summary>Returns all lines for a record in the order they were added.</summary>
    Task<IReadOnlyList<ReceivingInstrument>> GetByRecordIdAsync(
        long receivingRecordId,
        CancellationToken cancellationToken = default);

    Task<ReceivingInstrument> AddAsync(
        ReceivingInstrument line,
        CancellationToken cancellationToken = default);

    /// <summary>Updates mutable line fields (inspection result, discrepancy, materialised link).</summary>
    Task UpdateAsync(
        ReceivingInstrument line,
        CancellationToken cancellationToken = default);

    /// <summary>True if the record already contains a line with this serial number (case-sensitive).</summary>
    Task<bool> ExistsSerialInRecordAsync(
        long receivingRecordId,
        string serialNumber,
        CancellationToken cancellationToken = default);

    /// <summary>True if any active receiving record contains this serial number, optionally excluding specific instrument lines.</summary>
    Task<bool> ExistsSerialAsync(
        string serialNumber,
        IEnumerable<long>? excludeInstrumentIds = null,
        CancellationToken cancellationToken = default);
    Task<IReadOnlySet<string>> FindExistingSerialNumbersAsync(
        IEnumerable<string> serialNumbers,
        IEnumerable<long>? excludeInstrumentIds = null,
        CancellationToken cancellationToken = default);

    Task<bool> ModelExistsAsync(long modelId, CancellationToken cancellationToken = default);

    Task<bool> InstrumentTypeExistsAsync(long instrumentTypeId, CancellationToken cancellationToken = default);

    Task RemoveRangeAsync(
        IEnumerable<ReceivingInstrument> instruments,
        CancellationToken cancellationToken = default);
}
