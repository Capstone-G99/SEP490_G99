using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Queries;

public sealed record GetRepairMaterialRequestsQuery() : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class GetRepairMaterialRequestsQueryHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<GetRepairMaterialRequestsQuery, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(GetRepairMaterialRequestsQuery request, CancellationToken ct) =>
        repository.GetRepairMaterialRequestsAsync(ct);
}

public sealed record GetRepairReviewQuery(long Id) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class GetRepairReviewQueryHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<GetRepairReviewQuery, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(GetRepairReviewQuery request, CancellationToken ct) =>
        repository.GetRepairReviewAsync(request.Id, ct);
}

public sealed record GetRepairMaterialsQuery(long? RepairOrderId, bool IsTechnician) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class GetRepairMaterialsQueryHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<GetRepairMaterialsQuery, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(GetRepairMaterialsQuery request, CancellationToken ct) =>
        repository.GetRepairMaterialsAsync(request.RepairOrderId, request.IsTechnician, ct);
}

public sealed record GetOnSiteRepairMaterialsQuery(bool IsTechnician) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class GetOnSiteRepairMaterialsQueryHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<GetOnSiteRepairMaterialsQuery, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(GetOnSiteRepairMaterialsQuery request, CancellationToken ct) =>
        repository.GetOnSiteRepairMaterialsAsync(request.IsTechnician, ct);
}

public sealed record GetSparePartIssuesQuery(bool IsTechnician) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class GetSparePartIssuesQueryHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<GetSparePartIssuesQuery, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(GetSparePartIssuesQuery request, CancellationToken ct) =>
        repository.GetSparePartIssuesAsync(request.IsTechnician, ct);
}
