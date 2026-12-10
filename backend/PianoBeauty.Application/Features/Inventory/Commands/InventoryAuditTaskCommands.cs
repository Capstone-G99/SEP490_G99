using System.Text.Json.Nodes;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Commands;

public sealed record CreateInventoryAuditTaskCommand(JsonObject Input, InventoryAuditActorDto Actor)
    : IRequest<Result<JsonObject>>;

public sealed class CreateInventoryAuditTaskCommandHandler(IInventoryAuditTaskWorkflow workflow)
    : IRequestHandler<CreateInventoryAuditTaskCommand, Result<JsonObject>>
{
    public Task<Result<JsonObject>> Handle(CreateInventoryAuditTaskCommand request, CancellationToken cancellationToken) =>
        workflow.CreateAsync(request.Input, request.Actor, cancellationToken);
}

public sealed record ImportInventoryAuditTasksCommand(InventoryAuditLegacyDataDto Input, InventoryAuditActorDto Actor)
    : IRequest<Result<InventoryAuditImportResultDto>>;

public sealed class ImportInventoryAuditTasksCommandHandler(IInventoryAuditTaskWorkflow workflow)
    : IRequestHandler<ImportInventoryAuditTasksCommand, Result<InventoryAuditImportResultDto>>
{
    public Task<Result<InventoryAuditImportResultDto>> Handle(
        ImportInventoryAuditTasksCommand request,
        CancellationToken cancellationToken) => workflow.ImportAsync(request.Input, request.Actor, cancellationToken);
}

public sealed record RequestInventoryAuditExtensionCommand(string TaskId, JsonObject Input, InventoryAuditActorDto Actor)
    : IRequest<Result<JsonObject>>;

public sealed class RequestInventoryAuditExtensionCommandHandler(IInventoryAuditTaskWorkflow workflow)
    : IRequestHandler<RequestInventoryAuditExtensionCommand, Result<JsonObject>>
{
    public Task<Result<JsonObject>> Handle(
        RequestInventoryAuditExtensionCommand request,
        CancellationToken cancellationToken) =>
        workflow.RequestExtensionAsync(request.TaskId, request.Input, request.Actor, cancellationToken);
}

public sealed record RejectInventoryAuditExtensionCommand(string TaskId, InventoryAuditActorDto Actor)
    : IRequest<Result<InventoryAuditExtensionRejectionDto>>;

public sealed class RejectInventoryAuditExtensionCommandHandler(IInventoryAuditTaskWorkflow workflow)
    : IRequestHandler<RejectInventoryAuditExtensionCommand, Result<InventoryAuditExtensionRejectionDto>>
{
    public Task<Result<InventoryAuditExtensionRejectionDto>> Handle(
        RejectInventoryAuditExtensionCommand request,
        CancellationToken cancellationToken) => workflow.RejectExtensionAsync(request.TaskId, request.Actor, cancellationToken);
}

public sealed record UpdateInventoryAuditTaskCommand(string TaskId, JsonObject Updates, InventoryAuditActorDto Actor)
    : IRequest<Result<JsonObject>>;

public sealed class UpdateInventoryAuditTaskCommandHandler(IInventoryAuditTaskWorkflow workflow)
    : IRequestHandler<UpdateInventoryAuditTaskCommand, Result<JsonObject>>
{
    public Task<Result<JsonObject>> Handle(
        UpdateInventoryAuditTaskCommand request,
        CancellationToken cancellationToken) =>
        workflow.UpdateAsync(request.TaskId, request.Updates, request.Actor, cancellationToken);
}

public sealed record SubmitInventoryAuditReportCommand(string TaskId, JsonObject Input, InventoryAuditActorDto Actor)
    : IRequest<Result<JsonObject>>;

public sealed class SubmitInventoryAuditReportCommandHandler(IInventoryAuditTaskWorkflow workflow)
    : IRequestHandler<SubmitInventoryAuditReportCommand, Result<JsonObject>>
{
    public Task<Result<JsonObject>> Handle(
        SubmitInventoryAuditReportCommand request,
        CancellationToken cancellationToken) =>
        workflow.SubmitReportAsync(request.TaskId, request.Input, request.Actor, cancellationToken);
}

public sealed record DeleteInventoryAuditTaskCommand(string TaskId, InventoryAuditActorDto Actor) : IRequest<Result>;

public sealed class DeleteInventoryAuditTaskCommandHandler(IInventoryAuditTaskWorkflow workflow)
    : IRequestHandler<DeleteInventoryAuditTaskCommand, Result>
{
    public Task<Result> Handle(DeleteInventoryAuditTaskCommand request, CancellationToken cancellationToken) =>
        workflow.DeleteAsync(request.TaskId, request.Actor, cancellationToken);
}
