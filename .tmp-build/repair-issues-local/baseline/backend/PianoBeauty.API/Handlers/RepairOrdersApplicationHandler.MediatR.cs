using System.Security.Claims;
using MediatR;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Controllers;

namespace PianoBeauty.API.Handlers;

public sealed partial class RepairOrdersApplicationHandler :
    IRequestHandler<GetRepairOrdersRequest, IActionResult>,
    IRequestHandler<GetRepairOrderRequest, IActionResult>,
    IRequestHandler<GetRepairHistoryRequest, IActionResult>,
    IRequestHandler<CreateRepairOrderRequest, IActionResult>,
    IRequestHandler<UpdateRepairOrderRequest, IActionResult>,
    IRequestHandler<CompleteRepairOrderRequest, IActionResult>,
    IRequestHandler<SubmitRepairableReportRequest, IActionResult>,
    IRequestHandler<DeleteRepairOrderRequest, IActionResult>,
    IRequestHandler<GetRepairAssignmentHistoryRequest, IActionResult>,
    IRequestHandler<CreateRepairAssignmentRequest, IActionResult>,
    IRequestHandler<RequestRepairOverdueRequest, IActionResult>,
    IRequestHandler<ResolveRepairOverdueRequest, IActionResult>
{
    private void UseUser(ClaimsPrincipal user) => ControllerContext = new ControllerContext
    {
        HttpContext = new DefaultHttpContext { User = user }
    };

    public Task<IActionResult> Handle(GetRepairOrdersRequest request, CancellationToken ct)
    { UseUser(request.User); return GetAll(request.InstrumentId, request.TechnicianId, request.Status, ct); }
    public Task<IActionResult> Handle(GetRepairOrderRequest request, CancellationToken ct)
    { UseUser(request.User); return GetById(request.Id, ct); }
    public Task<IActionResult> Handle(GetRepairHistoryRequest request, CancellationToken ct)
    { UseUser(request.User); return GetHistory(request.Id, _db, ct); }
    public Task<IActionResult> Handle(CreateRepairOrderRequest request, CancellationToken ct)
    { UseUser(request.User); return Create(request.Dto, ct); }
    public Task<IActionResult> Handle(UpdateRepairOrderRequest request, CancellationToken ct)
    { UseUser(request.User); return Update(request.Id, request.Dto, ct); }
    public Task<IActionResult> Handle(CompleteRepairOrderRequest request, CancellationToken ct)
    { UseUser(request.User); return Complete(request.Id, request.Dto, ct); }
    public Task<IActionResult> Handle(SubmitRepairableReportRequest request, CancellationToken ct)
    { UseUser(request.User); return SubmitRepairableReport(request.Id, request.Input, _db, ct); }
    public Task<IActionResult> Handle(DeleteRepairOrderRequest request, CancellationToken ct)
    { UseUser(request.User); return Delete(request.Id, ct); }
    public Task<IActionResult> Handle(GetRepairAssignmentHistoryRequest request, CancellationToken ct)
    { UseUser(request.User); return GetAssignmentHistory(request.Id, _db, ct); }
    public Task<IActionResult> Handle(CreateRepairAssignmentRequest request, CancellationToken ct)
    { UseUser(request.User); return CreateAssignment(request.Input, _db, ct); }
    public Task<IActionResult> Handle(RequestRepairOverdueRequest request, CancellationToken ct)
    { UseUser(request.User); return RequestOverdue(request.Id, request.Input, _db, ct); }
    public Task<IActionResult> Handle(ResolveRepairOverdueRequest request, CancellationToken ct)
    { UseUser(request.User); return ResolveOverdue(request.Id, request.Input, _db, ct); }
}
