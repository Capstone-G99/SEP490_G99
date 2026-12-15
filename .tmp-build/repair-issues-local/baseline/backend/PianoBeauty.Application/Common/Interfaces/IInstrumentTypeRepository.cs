using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IInstrumentTypeRepository
{
    Task<InstrumentType?> GetByIdAsync(long id);
    Task<InstrumentType?> GetByNameAsync(string name);
    Task<IReadOnlyList<InstrumentType>> GetAllAsync();
    Task<InstrumentType> AddAsync(InstrumentType instrumentType);
    Task UpdateAsync(InstrumentType instrumentType);
    Task<bool> ExistsAsync(long id);
    Task<bool> ExistsByNameAsync(string name, long? excludeId = null);
    Task<int> CountAsync();
}
