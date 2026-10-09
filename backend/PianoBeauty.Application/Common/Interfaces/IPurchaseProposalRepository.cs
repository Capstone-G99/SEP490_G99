using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IPurchaseProposalRepository
{
    Task<IReadOnlyList<PurchaseProposal>> GetAllAsync(
        string? status = null,
        CancellationToken cancellationToken = default);

    Task<int> CountForDateAsync(DateOnly date, CancellationToken cancellationToken = default);
    Task<PurchaseProposal?> GetByIdAsync(long id, CancellationToken cancellationToken = default);
    Task<bool> ExistsAsync(long id, CancellationToken cancellationToken = default);

    Task<bool> WarehouseExistsAsync(long warehouseId, CancellationToken cancellationToken = default);
    Task<bool> ModelBelongsToTypeAsync(long modelId, long instrumentTypeId, CancellationToken cancellationToken = default);

    Task<PurchaseProposal> CreateAsync(
        PurchaseProposal proposal,
        CancellationToken cancellationToken = default);
    Task<PurchaseProposal> UpdateAsync(PurchaseProposal proposal, CancellationToken cancellationToken = default);
}
