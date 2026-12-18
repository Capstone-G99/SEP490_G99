using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Queries;

public sealed record GetPartGroupsQuery() : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class GetPartGroupsQueryHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<GetPartGroupsQuery, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(GetPartGroupsQuery request, CancellationToken ct)
    {
        return repository.GetPartGroupsAsync(ct);
    }
}

public sealed record GetPartRecommendationsQuery(long Id, int Quantity) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class GetPartRecommendationsQueryHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<GetPartRecommendationsQuery, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(GetPartRecommendationsQuery request, CancellationToken ct)
    {
        return repository.GetPartRecommendationsAsync(request.Id, request.Quantity, ct);
    }
}

public sealed record GetRemovedLotSourcesQuery : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class GetRemovedLotSourcesQueryHandler : IRequestHandler<GetRemovedLotSourcesQuery, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(GetRemovedLotSourcesQuery request, CancellationToken ct)
    {
        return Task.FromResult(Result<BusinessInventoryResponseDto>.Failure("Nguồn lô theo Batch/PO đã được gỡ bỏ.", 410));
    }
}
