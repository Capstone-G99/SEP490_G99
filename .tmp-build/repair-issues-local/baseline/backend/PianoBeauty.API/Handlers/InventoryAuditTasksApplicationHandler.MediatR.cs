using System.Security.Claims;
using MediatR;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Controllers;

namespace PianoBeauty.API.Handlers;

public sealed partial class InventoryAuditTasksApplicationHandler :
    IRequestHandler<GetInventoryAuditTasksRequest, IActionResult>,
    IRequestHandler<CreateInventoryAuditTaskRequest, IActionResult>,
    IRequestHandler<ImportInventoryAuditTasksRequest, IActionResult>,
    IRequestHandler<RequestInventoryAuditExtensionRequest, IActionResult>,
    IRequestHandler<RejectInventoryAuditExtensionRequest, IActionResult>,
    IRequestHandler<UpdateInventoryAuditTaskRequest, IActionResult>,
    IRequestHandler<SubmitInventoryAuditReportRequest, IActionResult>,
    IRequestHandler<GetInventoryAuditItemHistoryRequest, IActionResult>,
    IRequestHandler<DeleteInventoryAuditTaskRequest, IActionResult>
{
    private void UseUser(ClaimsPrincipal user) => ControllerContext = new ControllerContext
    { HttpContext = new DefaultHttpContext { User = user } };

    public Task<IActionResult> Handle(GetInventoryAuditTasksRequest r, CancellationToken ct) { UseUser(r.User); return GetAll(ct); }
    public Task<IActionResult> Handle(CreateInventoryAuditTaskRequest r, CancellationToken ct) { UseUser(r.User); return Create(r.Input, ct); }
    public Task<IActionResult> Handle(ImportInventoryAuditTasksRequest r, CancellationToken ct) { UseUser(r.User); return Import(r.Input, ct); }
    public Task<IActionResult> Handle(RequestInventoryAuditExtensionRequest r, CancellationToken ct) { UseUser(r.User); return RequestExtension(r.TaskId, r.Input); }
    public Task<IActionResult> Handle(RejectInventoryAuditExtensionRequest r, CancellationToken ct) { UseUser(r.User); return RejectExtension(r.TaskId); }
    public Task<IActionResult> Handle(UpdateInventoryAuditTaskRequest r, CancellationToken ct) { UseUser(r.User); return Update(r.TaskId, r.Updates); }
    public Task<IActionResult> Handle(SubmitInventoryAuditReportRequest r, CancellationToken ct) { UseUser(r.User); return Submit(r.TaskId, r.Input); }
    public Task<IActionResult> Handle(GetInventoryAuditItemHistoryRequest r, CancellationToken ct) { UseUser(r.User); return ItemHistory(r.TaskId, r.ItemKey, ct); }
    public Task<IActionResult> Handle(DeleteInventoryAuditTaskRequest r, CancellationToken ct) { UseUser(r.User); return Delete(r.TaskId); }
}
