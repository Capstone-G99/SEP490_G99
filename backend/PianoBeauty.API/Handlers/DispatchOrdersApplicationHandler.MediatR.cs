using System.Security.Claims;
using MediatR;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;

using PianoBeauty.API.Controllers;

namespace PianoBeauty.API.Handlers;

public partial class DispatchOrdersApplicationHandler :
    IRequestHandler<ConfirmDispatchRefundRequest, IActionResult>,
    IRequestHandler<GetDispatchOrdersRequest, IActionResult>,
    IRequestHandler<UpdateDispatchOrderRequest, IActionResult>,
    IRequestHandler<ExportDispatchInvoiceRequest, IActionResult>,
    IRequestHandler<StoreOnSiteFailureRequest, IActionResult>,
    IRequestHandler<GetDispatchReturnTasksRequest, IActionResult>,
    IRequestHandler<ConfirmDispatchReturnArrivalRequest, IActionResult>,
    IRequestHandler<AssignDispatchReturnRequest, IActionResult>,
    IRequestHandler<StoreDispatchReturnRequest, IActionResult>,
    IRequestHandler<CreateDispatchWarrantyRequest, IActionResult>,
    IRequestHandler<ReportDispatchWarrantyRequest, IActionResult>
{
    private void UseUser(ClaimsPrincipal user) => ControllerContext = new ControllerContext
    {
        HttpContext = new DefaultHttpContext { User = user }
    };

    public Task<IActionResult> Handle(ConfirmDispatchRefundRequest request, CancellationToken ct)
    { UseUser(request.User); return ConfirmRefundItems(request.Id, request.Input, ct); }
    public Task<IActionResult> Handle(GetDispatchOrdersRequest request, CancellationToken ct)
    { UseUser(request.User); return GetAll(ct); }
    public Task<IActionResult> Handle(UpdateDispatchOrderRequest request, CancellationToken ct)
    { UseUser(request.User); return Update(request.Id, request.Input, ct); }
    public Task<IActionResult> Handle(ExportDispatchInvoiceRequest request, CancellationToken ct)
    { UseUser(request.User); return ExportInvoice(request.Id, ct, request.IncludeSellerDetails); }
    public Task<IActionResult> Handle(StoreOnSiteFailureRequest request, CancellationToken ct)
    { UseUser(request.User); return StoreOnSiteFailure(request.Id, request.Input, ct); }
    public Task<IActionResult> Handle(GetDispatchReturnTasksRequest request, CancellationToken ct)
    { UseUser(request.User); return GetReturnTasks(request.Id, ct); }
    public Task<IActionResult> Handle(ConfirmDispatchReturnArrivalRequest request, CancellationToken ct)
    { UseUser(request.User); return ConfirmReturnArrival(request.Id, request.Input, ct); }
    public Task<IActionResult> Handle(AssignDispatchReturnRequest request, CancellationToken ct)
    { UseUser(request.User); return AssignReturnedRepair(request.Id, request.Input, ct); }
    public Task<IActionResult> Handle(StoreDispatchReturnRequest request, CancellationToken ct)
    { UseUser(request.User); return StoreReturnedRepair(request.Id, request.Input, ct); }
    public Task<IActionResult> Handle(CreateDispatchWarrantyRequest request, CancellationToken ct)
    { UseUser(request.User); return CreateWarranty(request.Id, request.Input, ct); }
    public Task<IActionResult> Handle(ReportDispatchWarrantyRequest request, CancellationToken ct)
    { UseUser(request.User); return ReportWarranty(request.Id, request.RequestId, request.Input, ct); }
}
