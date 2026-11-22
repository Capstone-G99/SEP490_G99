using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

/// <summary>Compatibility stub for the removed Batch tables.</summary>
public sealed class BatchRepository : IBatchRepository
{
    public BatchRepository(PianoBeautyDbContext context) { }

    public Task<Batch?> GetByIdAsync(long id) => Task.FromResult<Batch?>(null);
    public Task<Batch?> GetByIdWithInstrumentsAsync(long id) => Task.FromResult<Batch?>(null);
    public Task<Batch?> GetByCodeAsync(string code) => Task.FromResult<Batch?>(null);
    public Task<Batch?> GetByProposalIdAsync(long purchaseProposalId) => Task.FromResult<Batch?>(null);
    public Task<IReadOnlyList<Batch>> GetAllAsync() => Empty();
    public Task<IReadOnlyList<Batch>> GetBySupplierIdAsync(long supplierId) => Empty();
    public Task<IReadOnlyList<Batch>> GetByParentBatchIdAsync(long parentBatchId) => Empty();
    public Task<bool> ExistsAsync(long id) => Task.FromResult(false);
    public Task<bool> ExistsByCodeAsync(string code, long? excludeId = null) => Task.FromResult(false);
    public Task<int> CountAsync() => Task.FromResult(0);
    public Task<int> CountForDateAsync(DateOnly date) => Task.FromResult(0);

    public Task<Batch> AddAsync(Batch batch) => Removed<Batch>();
    public Task UpdateAsync(Batch batch) => Removed();

    private static Task<IReadOnlyList<Batch>> Empty() =>
        Task.FromResult<IReadOnlyList<Batch>>(Array.Empty<Batch>());
    private static Task<T> Removed<T>() => Task.FromException<T>(RemovedException());
    private static Task Removed() => Task.FromException(RemovedException());
    private static InvalidOperationException RemovedException() =>
        new("Batch/PO workflow has been removed.");
}
