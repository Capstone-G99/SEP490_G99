using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

/// <summary>Compatibility stub for the removed PurchaseProposal tables.</summary>
public sealed class PurchaseProposalRepository : IPurchaseProposalRepository
{
    public PurchaseProposalRepository(PianoBeautyDbContext context) { }

    public Task<IReadOnlyList<PurchaseProposal>> GetAllAsync(string? status = null, CancellationToken cancellationToken = default) =>
        Task.FromResult<IReadOnlyList<PurchaseProposal>>(Array.Empty<PurchaseProposal>());
    public Task<int> CountForDateAsync(DateOnly date, CancellationToken cancellationToken = default) => Task.FromResult(0);
    public Task<PurchaseProposal?> GetByIdAsync(long id, CancellationToken cancellationToken = default) => Task.FromResult<PurchaseProposal?>(null);
    public Task<bool> ExistsAsync(long id, CancellationToken cancellationToken = default) => Task.FromResult(false);
    public Task<bool> ModelBelongsToTypeAsync(long modelId, long instrumentTypeId, CancellationToken cancellationToken = default) => Task.FromResult(false);
    public Task<PurchaseProposal> CreateAsync(PurchaseProposal proposal, CancellationToken cancellationToken = default) => Removed<PurchaseProposal>();
    public Task<PurchaseProposal> UpdateAsync(PurchaseProposal proposal, CancellationToken cancellationToken = default) => Removed<PurchaseProposal>();

    private static Task<T> Removed<T>() => Task.FromException<T>(
        new InvalidOperationException("Purchase Proposal workflow has been removed."));
}
