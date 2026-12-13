using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IInstrumentRepository
{
    Task<Instrument?> GetByIdAsync(long id);
    Task<Instrument?> GetByIdWithDetailsAsync(long id);
    Task<Instrument?> GetByInventoryNumberAsync(string inventoryNumber);
    Task<Instrument?> GetBySerialNumberAsync(string serialNumber);
    Task<IReadOnlyList<Instrument>> GetByIdsAsync(
        IReadOnlyCollection<long> ids,
        CancellationToken cancellationToken = default);
    Task<IReadOnlyList<Instrument>> GetAllAsync();
    Task<Instrument> AddAsync(Instrument instrument, CancellationToken cancellationToken = default);
    Task UpdateAsync(Instrument instrument, CancellationToken cancellationToken = default);
    Task UpdateNotesAsync(Instrument instrument, CancellationToken cancellationToken = default);
    /// <summary>Chuyển đàn sang chờ thanh lý mà không chạy lại định giá phiên bản.</summary>
    Task MarkForDisposalAsync(Instrument instrument, CancellationToken cancellationToken = default);
    Task<bool> ExistsAsync(long id, CancellationToken cancellationToken = default);
    Task<bool> ExistsByInventoryNumberAsync(string inventoryNumber, long? excludeId = null, CancellationToken cancellationToken = default);
    Task<bool> ExistsBySerialNumberAsync(string serialNumber, long? excludeId = null, CancellationToken cancellationToken = default);
    Task<IReadOnlySet<string>> FindExistingSerialNumbersAsync(
        IEnumerable<string> serialNumbers,
        IReadOnlyCollection<long>? excludeIds = null,
        CancellationToken cancellationToken = default);
    Task<int> CountAsync(CancellationToken cancellationToken = default);
    /// <summary>Whether archival would detach an instrument from receipt, repair, movement or sales history (UC-05).</summary>
    Task<bool> HasReferencesAsync(long instrumentId, CancellationToken cancellationToken = default);
    /// <summary>UC-06: reads persisted status changes chronologically, without fabricating past transitions.</summary>
    Task<IReadOnlyList<PianoBeauty.Application.Features.Instruments.DTOs.InstrumentStatusHistoryDto>> GetStatusHistoryAsync(
        long instrumentId, CancellationToken cancellationToken = default);
    /// <summary>Returns storage locations that already contain an instrument.</summary>
    Task<IReadOnlySet<long>> GetOccupiedLocationIdsAsync(
        IEnumerable<long> locationIds,
        long? excludeInstrumentId = null,
        CancellationToken cancellationToken = default);

    /// <summary>Count of <c>Instrument</c> rows created on a UTC date — used to
    /// generate the per-day <c>InventoryNumber</c> sequence (e.g. <c>INS-20261004-0001</c>).
    /// </summary>
    Task<int> CountForDateAsync(DateOnly utcDate, CancellationToken cancellationToken = default);
}
