using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.PurchaseProposals.DTOs;

namespace PianoBeauty.Application.Features.PurchaseProposals.Queries;

public sealed record GetPurchaseProposalsQuery(string? Status = null)
    : IRequest<Result<IReadOnlyList<PurchaseProposalDto>>>;

public sealed class GetPurchaseProposalsQueryHandler
    : IRequestHandler<GetPurchaseProposalsQuery, Result<IReadOnlyList<PurchaseProposalDto>>>
{
    private readonly IPurchaseProposalRepository _repository;

    public GetPurchaseProposalsQueryHandler(IPurchaseProposalRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<IReadOnlyList<PurchaseProposalDto>>> Handle(
        GetPurchaseProposalsQuery request,
        CancellationToken cancellationToken)
    {
        var items = await _repository.GetAllAsync(request.Status, cancellationToken);
        return Result<IReadOnlyList<PurchaseProposalDto>>.Success(
            items.Select(PurchaseProposalMapper.ToDto).ToList());
    }
}
