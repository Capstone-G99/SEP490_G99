using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;

namespace PianoBeauty.Application.Features.Repairs.Commands;

public sealed record SubmitRepairableReportCommand(
    long RepairOrderId,
    RepairableReportDto? Report,
    bool RestrictToCurrentTechnician)
    : IRequest<Result<RepairStatusUpdateDto>>;

public sealed class SubmitRepairableReportCommandHandler(IRepairableReportWorkflow reports)
    : IRequestHandler<SubmitRepairableReportCommand, Result<RepairStatusUpdateDto>>
{
    public Task<Result<RepairStatusUpdateDto>> Handle(
        SubmitRepairableReportCommand request,
        CancellationToken cancellationToken) => reports.SubmitAsync(
            request.RepairOrderId,
            request.Report,
            request.RestrictToCurrentTechnician,
            cancellationToken);
}

public sealed record CreateRepairAssignmentCommand(RepairAssignmentDto Assignment)
    : IRequest<Result<RepairAssignmentCreatedDto>>;

public sealed class CreateRepairAssignmentCommandHandler(IRepairWorkflow workflow)
    : IRequestHandler<CreateRepairAssignmentCommand, Result<RepairAssignmentCreatedDto>>
{
    public Task<Result<RepairAssignmentCreatedDto>> Handle(
        CreateRepairAssignmentCommand request,
        CancellationToken cancellationToken) =>
        workflow.CreateAssignmentAsync(request.Assignment, cancellationToken);
}

public sealed record RequestRepairOverdueCommand(
    long RepairAssignmentId,
    RepairOverdueRequestDto Request) : IRequest<Result<RepairOverdueRequestedDto>>;

public sealed class RequestRepairOverdueCommandHandler(IRepairWorkflow workflow)
    : IRequestHandler<RequestRepairOverdueCommand, Result<RepairOverdueRequestedDto>>
{
    public Task<Result<RepairOverdueRequestedDto>> Handle(
        RequestRepairOverdueCommand request,
        CancellationToken cancellationToken) =>
        workflow.RequestOverdueAsync(request.RepairAssignmentId, request.Request, cancellationToken);
}

public sealed record ResolveRepairOverdueCommand(
    long RepairAssignmentId,
    ResolveRepairOverdueDto Resolution) : IRequest<Result<RepairOverdueResolutionDto>>;

public sealed class ResolveRepairOverdueCommandHandler(IRepairWorkflow workflow)
    : IRequestHandler<ResolveRepairOverdueCommand, Result<RepairOverdueResolutionDto>>
{
    public Task<Result<RepairOverdueResolutionDto>> Handle(
        ResolveRepairOverdueCommand request,
        CancellationToken cancellationToken) =>
        workflow.ResolveOverdueAsync(request.RepairAssignmentId, request.Resolution, cancellationToken);
}
