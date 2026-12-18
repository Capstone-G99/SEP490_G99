using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Commands;

public sealed record IssueRepairMaterialsCommand(long Id, IssueRepairMaterialsDto? Input, bool IsTechnician) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class IssueRepairMaterialsCommandHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<IssueRepairMaterialsCommand, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(IssueRepairMaterialsCommand request, CancellationToken ct)
    {
        return repository.IssueRepairMaterialsAsync(request.Id, request.Input, request.IsTechnician, ct);
    }
}

public sealed record ApproveOrderIncidentsCommand(long Id) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class ApproveOrderIncidentsCommandHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<ApproveOrderIncidentsCommand, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(ApproveOrderIncidentsCommand request, CancellationToken ct)
    {
        return repository.ApproveOrderIncidentsAsync(request.Id, ct);
    }
}

public sealed record UpdateRepairMaterialUsageCommand(long Id, UpdateMaterialUsageDto Input, bool IsTechnician) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class UpdateRepairMaterialUsageCommandHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<UpdateRepairMaterialUsageCommand, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(UpdateRepairMaterialUsageCommand request, CancellationToken ct)
    {
        return repository.UpdateRepairMaterialUsageAsync(request.Id, request.Input, request.IsTechnician, ct);
    }
}
