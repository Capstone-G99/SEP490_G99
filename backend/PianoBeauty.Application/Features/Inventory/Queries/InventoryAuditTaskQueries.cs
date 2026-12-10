using System.Text.Json.Nodes;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Queries;

public sealed record GetInventoryAuditTasksQuery(InventoryAuditActorDto Actor)
    : IRequest<Result<InventoryAuditTaskListDto>>;

public sealed class GetInventoryAuditTasksQueryHandler(IInventoryAuditTaskWorkflow workflow)
    : IRequestHandler<GetInventoryAuditTasksQuery, Result<InventoryAuditTaskListDto>>
{
    public Task<Result<InventoryAuditTaskListDto>> Handle(
        GetInventoryAuditTasksQuery request,
        CancellationToken cancellationToken) => workflow.GetAllAsync(request.Actor, cancellationToken);
}

public sealed record GetInventoryAuditItemHistoryQuery(string TaskId, string ItemKey, InventoryAuditActorDto Actor)
    : IRequest<Result<JsonObject>>;

public sealed class GetInventoryAuditItemHistoryQueryHandler(IInventoryAuditTaskWorkflow workflow)
    : IRequestHandler<GetInventoryAuditItemHistoryQuery, Result<JsonObject>>
{
    public Task<Result<JsonObject>> Handle(
        GetInventoryAuditItemHistoryQuery request,
        CancellationToken cancellationToken) =>
        workflow.GetItemHistoryAsync(request.TaskId, request.ItemKey, request.Actor, cancellationToken);
}
