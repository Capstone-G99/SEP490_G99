using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IBatchRepository
{
    Task<Batch?> GetByIdAsync(long id);
    Task<Batch?> GetByIdWithInstrumentsAsync(long id);
    Task<Batch?> GetByCodeAsync(string code);
    Task<Batch?> GetByProposalIdAsync(long purchaseProposalId);
    Task<IReadOnlyList<Batch>> GetAllAsync();
    Task<IReadOnlyList<Batch>> GetBySupplierIdAsync(long supplierId);
    Task<IReadOnlyList<Batch>> GetByParentBatchIdAsync(long parentBatchId);
    Task<Batch> AddAsync(Batch batch);
    Task UpdateAsync(Batch batch);
    Task<bool> ExistsAsync(long id);
    Task<bool> ExistsByCodeAsync(string code, long? excludeId = null);
    Task<int> CountAsync();
    Task<int> CountForDateAsync(DateOnly date);
}
