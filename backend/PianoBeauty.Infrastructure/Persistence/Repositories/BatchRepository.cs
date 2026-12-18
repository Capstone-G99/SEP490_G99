using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

/// <summary>Compatibility stub for the removed Batch tables.</summary>
public sealed class BatchRepository : IBatchRepository
{
    public BatchRepository(PianoBeautyDbContext context)
    {
    }

    public Task<Batch?> GetByIdAsync(long id)
    {
        return Task.FromResult<Batch?>(null);
    }
    public Task<Batch?> GetByIdWithInstrumentsAsync(long id)
    {
        return Task.FromResult<Batch?>(null);
    }
    public Task<Batch?> GetByCodeAsync(string code)
    {
        return Task.FromResult<Batch?>(null);
    }
    public Task<IReadOnlyList<Batch>> GetAllAsync()
    {
        return Empty();
    }
    public Task<IReadOnlyList<Batch>> GetBySupplierIdAsync(long supplierId)
    {
        return Empty();
    }
    public Task<IReadOnlyList<Batch>> GetByParentBatchIdAsync(long parentBatchId)
    {
        return Empty();
    }
    public Task<bool> ExistsAsync(long id)
    {
        return Task.FromResult(false);
    }
    public Task<bool> ExistsByCodeAsync(string code, long? excludeId = null)
    {
        return Task.FromResult(false);
    }
    public Task<int> CountAsync()
    {
        return Task.FromResult(0);
    }
    public Task<int> CountForDateAsync(DateOnly date)
    {
        return Task.FromResult(0);
    }

    public Task<Batch> AddAsync(Batch batch)
    {
        return Removed<Batch>();
    }
    public Task UpdateAsync(Batch batch)
    {
        return Removed();
    }

    private static Task<IReadOnlyList<Batch>> Empty()
    {
        return Task.FromResult<IReadOnlyList<Batch>>(Array.Empty<Batch>());
    }
    private static Task<T> Removed<T>()
    {
        return Task.FromException<T>(RemovedException());
    }
    private static Task Removed()
    {
        return Task.FromException(RemovedException());
    }
    private static InvalidOperationException RemovedException()
    {
        return new("Batch/PO workflow has been removed.");
    }
}
