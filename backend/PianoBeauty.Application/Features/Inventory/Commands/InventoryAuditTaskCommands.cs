using System.Text.Json.Nodes;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Commands;

public sealed record CreateInventoryAuditTaskCommand(JsonObject Input, InventoryAuditActorDto Actor)
    : IRequest<Result<JsonObject>>;

public sealed class CreateInventoryAuditTaskCommandHandler(IInventoryAuditTaskRepository repository)
    : IRequestHandler<CreateInventoryAuditTaskCommand, Result<JsonObject>>
{
    public Task<Result<JsonObject>> Handle(
        CreateInventoryAuditTaskCommand request,
        CancellationToken cancellationToken)
    {
        return repository.CreateAsync(request.Input, request.Actor, cancellationToken);
    }
}

public sealed record ImportInventoryAuditTasksCommand(InventoryAuditLegacyDataDto Input, InventoryAuditActorDto Actor)
    : IRequest<Result<InventoryAuditImportResultDto>>;

public sealed class ImportInventoryAuditTasksCommandHandler(IInventoryAuditTaskRepository repository)
    : IRequestHandler<ImportInventoryAuditTasksCommand, Result<InventoryAuditImportResultDto>>
{
    public Task<Result<InventoryAuditImportResultDto>> Handle(
        ImportInventoryAuditTasksCommand request,
        CancellationToken cancellationToken)
    {
        return repository.ImportAsync(request.Input, request.Actor, cancellationToken);
    }
}

public sealed record RequestInventoryAuditExtensionCommand(string TaskId, JsonObject Input, InventoryAuditActorDto Actor)
    : IRequest<Result<JsonObject>>;

public sealed class RequestInventoryAuditExtensionCommandHandler(IInventoryAuditTaskRepository repository)
    : IRequestHandler<RequestInventoryAuditExtensionCommand, Result<JsonObject>>
{
    public Task<Result<JsonObject>> Handle(
        RequestInventoryAuditExtensionCommand request,
        CancellationToken cancellationToken)
    {
        return repository.RequestExtensionAsync(request.TaskId, request.Input, request.Actor, cancellationToken);
    }
}

public sealed record RejectInventoryAuditExtensionCommand(string TaskId, InventoryAuditActorDto Actor)
    : IRequest<Result<InventoryAuditExtensionRejectionDto>>;

public sealed class RejectInventoryAuditExtensionCommandHandler(IInventoryAuditTaskRepository repository)
    : IRequestHandler<RejectInventoryAuditExtensionCommand, Result<InventoryAuditExtensionRejectionDto>>
{
    public Task<Result<InventoryAuditExtensionRejectionDto>> Handle(
        RejectInventoryAuditExtensionCommand request,
        CancellationToken cancellationToken)
    {
        return repository.RejectExtensionAsync(request.TaskId, request.Actor, cancellationToken);
    }
}

public sealed record UpdateInventoryAuditTaskCommand(string TaskId, JsonObject Updates, InventoryAuditActorDto Actor)
    : IRequest<Result<JsonObject>>;

public sealed class UpdateInventoryAuditTaskCommandHandler(IInventoryAuditTaskRepository repository)
    : IRequestHandler<UpdateInventoryAuditTaskCommand, Result<JsonObject>>
{
    public Task<Result<JsonObject>> Handle(
        UpdateInventoryAuditTaskCommand request,
        CancellationToken cancellationToken)
    {
        return repository.UpdateAsync(request.TaskId, request.Updates, request.Actor, cancellationToken);
    }
}

public sealed record SubmitInventoryAuditReportCommand(string TaskId, JsonObject Input, InventoryAuditActorDto Actor)
    : IRequest<Result<JsonObject>>;

public sealed class SubmitInventoryAuditReportCommandHandler(IInventoryAuditTaskRepository repository)
    : IRequestHandler<SubmitInventoryAuditReportCommand, Result<JsonObject>>
{
    public Task<Result<JsonObject>> Handle(
        SubmitInventoryAuditReportCommand request,
        CancellationToken cancellationToken)
    {
        return repository.SubmitReportAsync(request.TaskId, request.Input, request.Actor, cancellationToken);
    }
}

public sealed record DeleteInventoryAuditTaskCommand(string TaskId, InventoryAuditActorDto Actor) : IRequest<Result>;

public sealed class DeleteInventoryAuditTaskCommandHandler(IInventoryAuditTaskRepository repository)
    : IRequestHandler<DeleteInventoryAuditTaskCommand, Result>
{
    public Task<Result> Handle(
        DeleteInventoryAuditTaskCommand request,
        CancellationToken cancellationToken)
    {
        return repository.DeleteAsync(request.TaskId, request.Actor, cancellationToken);
    }
}
