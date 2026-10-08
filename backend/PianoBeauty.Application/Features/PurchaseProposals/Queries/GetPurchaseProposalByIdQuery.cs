using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.PurchaseProposals.DTOs;

namespace PianoBeauty.Application.Features.PurchaseProposals.Queries;

public sealed record GetPurchaseProposalByIdQuery(long Id) : IRequest<Result<PurchaseProposalDto>>;

public sealed class GetPurchaseProposalByIdQueryHandler
    : IRequestHandler<GetPurchaseProposalByIdQuery, Result<PurchaseProposalDto>>
{
    private readonly IPurchaseProposalRepository _repository;

    public GetPurchaseProposalByIdQueryHandler(IPurchaseProposalRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<PurchaseProposalDto>> Handle(
        GetPurchaseProposalByIdQuery request,
        CancellationToken cancellationToken)
    {
        var proposal = await _repository.GetByIdAsync(request.Id, cancellationToken);
        return proposal is null
            ? Result<PurchaseProposalDto>.Failure("Không tìm thấy đề xuất mua hàng", 404)
            : Result<PurchaseProposalDto>.Success(PurchaseProposalMapper.ToDto(proposal));
    }
}
