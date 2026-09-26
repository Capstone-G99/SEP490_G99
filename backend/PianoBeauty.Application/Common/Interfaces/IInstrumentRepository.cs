using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IInstrumentRepository
{
    Task<Instrument?> GetByIdAsync(long id);
    Task<Instrument?> GetByIdWithDetailsAsync(long id);
    Task<Instrument?> GetByInventoryNumberAsync(string inventoryNumber);
    Task<Instrument?> GetBySerialNumberAsync(string serialNumber);
    Task<IReadOnlyList<Instrument>> GetAllAsync();
    Task<Instrument> AddAsync(Instrument instrument);
    Task UpdateAsync(Instrument instrument);
    Task<bool> ExistsAsync(long id);
    Task<bool> ExistsByInventoryNumberAsync(string inventoryNumber, long? excludeId = null);
    Task<bool> ExistsBySerialNumberAsync(string serialNumber, long? excludeId = null);
    Task<int> CountAsync();
}
