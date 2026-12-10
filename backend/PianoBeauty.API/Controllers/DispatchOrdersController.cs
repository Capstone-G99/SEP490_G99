using System.Security.Claims;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/dispatch-orders")]
[Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,WAREHOUSE_STAFF,STAFF,ACCOUNTANT,REPAIR_TECHNICIAN,TECHNICIAN,SALE_STAFF,SALE")]
public sealed class DispatchOrdersController(ISender sender) : ControllerBase
{
    public record AccessoryReturnInput(long OrderHandoverItemId, long LocationId);
    public record ReturnInspectionInput(long InstrumentId, string Decision, long LocationId, string? Notes = null);
    public record UpdateInput(int Revision, string? Status = null, string? PaymentStatus = null,
        decimal? DepositAmount = null, long? ReturnLocationId = null,
        string? ReturnCondition = null, string? ReturnStatus = null,
        string? DeliveryInfo = null, string? OnSiteRepair = null,
        string? DirectReturn = null, bool ReceiveIntoLiquidation = false, bool CancelReturn = false,
        IReadOnlyList<AccessoryReturnInput>? AccessoryReturns = null, bool ReceiveReturnAccessoriesOnly = false,
        long? InspectionLocationId = null, long? ReturnInspectionTechnicianId = null,
        IReadOnlyList<ReturnInspectionInput>? ReturnInspectionResults = null, bool IssueOnSiteParts = false);
    public record RefundItemsInput(int Revision, IReadOnlyList<long> InstrumentIds);
    public record ReturnArrivalInput(int Revision);
    public record AssignReturnInput(int Revision, long TechnicianId, long LocationId,
        IReadOnlyList<ReturnInspectionInput>? Items = null, long WarehouseStaffId = 0);
    public record StoreReturnInput(int Revision, IReadOnlyList<ReturnInspectionInput> Items,
        IReadOnlyList<AccessoryReturnInput>? Accessories = null);
    public record StoreOnSiteFailureInput(int Revision, long LocationId, IReadOnlyList<AccessoryReturnInput>? Accessories = null);
    public record WarrantyRequestInput(int Revision, long InstrumentId, long TechnicianId, string IssueDescription,
        IReadOnlyList<long>? InstrumentIds = null);
    public record WarrantyPartInput(long SparePartId, int Quantity);
    public record WarrantyReportInput(int Revision, string Result, IReadOnlyList<WarrantyPartInput>? Parts);

    [NonAction]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,MANAGER,WAREHOUSE_MANAGER,ACCOUNTANT,SALE_STAFF,SALE")]
    public Task<IActionResult> ConfirmRefundItems(long id, RefundItemsInput input, CancellationToken ct) =>
        sender.Send(new ConfirmDispatchRefundRequest(id, input, User), ct);

    [HttpGet]
    public Task<IActionResult> GetAll(CancellationToken ct) =>
        sender.Send(new GetDispatchOrdersRequest(User), ct);

    [HttpPut("{id:long}")]
    public Task<IActionResult> Update(long id, UpdateInput input, CancellationToken ct) =>
        sender.Send(new UpdateDispatchOrderRequest(id, input, User), ct);

    [HttpGet("{id:long}/invoice-export")]
    public Task<IActionResult> ExportInvoice(long id, CancellationToken ct, [FromQuery] bool includeSellerDetails = false) =>
        sender.Send(new ExportDispatchInvoiceRequest(id, includeSellerDetails, User), ct);

    [HttpPost("{id:long}/onsite-liquidation")]
    [Authorize(Roles = "REPAIR_TECHNICIAN,TECHNICIAN")]
    public Task<IActionResult> StoreOnSiteFailure(long id, StoreOnSiteFailureInput input, CancellationToken ct) =>
        sender.Send(new StoreOnSiteFailureRequest(id, input, User), ct);

    [HttpGet("{id:long}/return-tasks")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN,WAREHOUSE_STAFF,STAFF")]
    public Task<IActionResult> GetReturnTasks(long id, CancellationToken ct) =>
        sender.Send(new GetDispatchReturnTasksRequest(id, User), ct);

    [HttpPost("{id:long}/return-arrived")]
    [Authorize(Roles = "SALE_STAFF,SALE")]
    public Task<IActionResult> ConfirmReturnArrival(long id, ReturnArrivalInput input, CancellationToken ct) =>
        sender.Send(new ConfirmDispatchReturnArrivalRequest(id, input, User), ct);

    [HttpPost("{id:long}/assign-return")]
    [Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
    public Task<IActionResult> AssignReturnedRepair(long id, AssignReturnInput input, CancellationToken ct) =>
        sender.Send(new AssignDispatchReturnRequest(id, input, User), ct);

    [HttpPost("{id:long}/store-return")]
    [Authorize(Roles = "WAREHOUSE_STAFF,STAFF")]
    public Task<IActionResult> StoreReturnedRepair(long id, StoreReturnInput input, CancellationToken ct) =>
        sender.Send(new StoreDispatchReturnRequest(id, input, User), ct);

    [HttpPost("{id:long}/warranty")]
    [Authorize(Roles = "SALE_STAFF,SALE")]
    public Task<IActionResult> CreateWarranty(long id, WarrantyRequestInput input, CancellationToken ct) =>
        sender.Send(new CreateDispatchWarrantyRequest(id, input, User), ct);

    [HttpPost("{id:long}/warranty/{requestId}/report")]
    [Authorize(Roles = "REPAIR_TECHNICIAN,TECHNICIAN")]
    public Task<IActionResult> ReportWarranty(long id, string requestId, WarrantyReportInput input, CancellationToken ct) =>
        sender.Send(new ReportDispatchWarrantyRequest(id, requestId, input, User), ct);
}

public sealed record ConfirmDispatchRefundRequest(long Id, DispatchOrdersController.RefundItemsInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record GetDispatchOrdersRequest(ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record UpdateDispatchOrderRequest(long Id, DispatchOrdersController.UpdateInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record ExportDispatchInvoiceRequest(long Id, bool IncludeSellerDetails, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record StoreOnSiteFailureRequest(long Id, DispatchOrdersController.StoreOnSiteFailureInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record GetDispatchReturnTasksRequest(long Id, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record ConfirmDispatchReturnArrivalRequest(long Id, DispatchOrdersController.ReturnArrivalInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record AssignDispatchReturnRequest(long Id, DispatchOrdersController.AssignReturnInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record StoreDispatchReturnRequest(long Id, DispatchOrdersController.StoreReturnInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record CreateDispatchWarrantyRequest(long Id, DispatchOrdersController.WarrantyRequestInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record ReportDispatchWarrantyRequest(long Id, string RequestId, DispatchOrdersController.WarrantyReportInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
