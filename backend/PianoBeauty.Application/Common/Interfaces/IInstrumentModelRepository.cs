using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IInstrumentModelRepository
{
    Task<InstrumentModel?> GetByIdAsync(long id);
    Task<InstrumentModel?> GetByIdWithDetailsAsync(long id);
    Task<IReadOnlyList<InstrumentModel>> GetAllAsync();
    Task<IReadOnlyList<InstrumentModel>> GetByBrandIdAsync(long brandId);
    Task<IReadOnlyList<InstrumentModel>> GetByTypeIdAsync(long typeId);
    Task<InstrumentModel> AddAsync(InstrumentModel model);
    Task UpdateAsync(InstrumentModel model);
    Task<bool> ExistsAsync(long id);
    Task<bool> ExistsByBrandAndNameAsync(long brandId, string name, long? excludeId = null);
    Task<int> CountAsync();
}
