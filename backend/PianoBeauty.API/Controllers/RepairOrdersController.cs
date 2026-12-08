using System.Security.Claims;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Repairs.DTOs;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/repair-orders")]
[PermissionAuthorize(PermissionCodes.RepairRead)]
public sealed class RepairOrdersController(ISender sender) : ControllerBase
{
    public sealed record RepairableReportPart(long SparePartId, int Quantity);
    public sealed record RepairableReportInput(string Description, string? Notes, List<RepairableReportPart> Items);
    public sealed record AssignmentInput(List<long> InstrumentIds, long TechnicianId, DateTimeOffset Deadline, string? Notes);
    public sealed record OverdueInput(string Reason);
    public sealed record ResolveOverdueInput(string Action, DateTimeOffset? Deadline, long? TechnicianId);

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<RepairOrderDto>), StatusCodes.Status200OK)]
    public Task<IActionResult> GetAll([FromQuery] long? instrumentId = null, [FromQuery] long? technicianId = null,
        [FromQuery] string? status = null, CancellationToken cancellationToken = default) =>
        sender.Send(new GetRepairOrdersRequest(instrumentId, technicianId, status, User), cancellationToken);

    [HttpGet("{id:long}")]
    [ProducesResponseType(typeof(RepairOrderDto), StatusCodes.Status200OK)]
    public Task<IActionResult> GetById(long id, CancellationToken cancellationToken) =>
        sender.Send(new GetRepairOrderRequest(id, User), cancellationToken);

    [HttpGet("{id:long}/history")]
    [Authorize(Roles = "BUSINESS_OWNER,OWNER,ADMIN")]
    public Task<IActionResult> GetHistory(long id, CancellationToken cancellationToken) =>
        sender.Send(new GetRepairHistoryRequest(id, User), cancellationToken);

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    [ProducesResponseType(typeof(RepairOrderDto), StatusCodes.Status201Created)]
    public Task<IActionResult> Create([FromBody] CreateRepairOrderDto dto, CancellationToken cancellationToken) =>
        sender.Send(new CreateRepairOrderRequest(dto, User), cancellationToken);

    [HttpPut("{id:long}")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    [ProducesResponseType(typeof(RepairOrderDto), StatusCodes.Status200OK)]
    public Task<IActionResult> Update(long id, [FromBody] UpdateRepairOrderDto dto, CancellationToken cancellationToken) =>
        sender.Send(new UpdateRepairOrderRequest(id, dto, User), cancellationToken);

    [HttpPost("{id:long}/complete")]
    [PermissionAuthorize(PermissionCodes.RepairComplete)]
    [ProducesResponseType(typeof(RepairOrderDto), StatusCodes.Status200OK)]
    public Task<IActionResult> Complete(long id, [FromBody] CompleteRepairDto dto, CancellationToken cancellationToken) =>
        sender.Send(new CompleteRepairOrderRequest(id, dto, User), cancellationToken);

    [HttpPost("{id:long}/repairable-report")]
    [Authorize(Roles = "REPAIR_TECHNICIAN,BUSINESS_OWNER,ADMIN")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    public Task<IActionResult> SubmitRepairableReport(long id,
        [FromBody(EmptyBodyBehavior = Microsoft.AspNetCore.Mvc.ModelBinding.EmptyBodyBehavior.Allow)] RepairableReportInput? input,
        CancellationToken ct) => sender.Send(new SubmitRepairableReportRequest(id, input, User), ct);

    [HttpDelete("{id:long}")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public Task<IActionResult> Delete(long id, CancellationToken cancellationToken) =>
        sender.Send(new DeleteRepairOrderRequest(id, User), cancellationToken);

    [HttpGet("assignments/{id:long}/history")]
    [Authorize(Roles = "BUSINESS_OWNER,OWNER,ADMIN")]
    public Task<IActionResult> GetAssignmentHistory(long id, CancellationToken ct) =>
        sender.Send(new GetRepairAssignmentHistoryRequest(id, User), ct);

    [HttpPost("assignments")]
    [Authorize(Roles = "BUSINESS_OWNER,OWNER")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    public Task<IActionResult> CreateAssignment(AssignmentInput input, CancellationToken ct) =>
        sender.Send(new CreateRepairAssignmentRequest(input, User), ct);

    [HttpPost("assignments/{id:long}/overdue-request")]
    [Authorize(Roles = "REPAIR_TECHNICIAN")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    public Task<IActionResult> RequestOverdue(long id, OverdueInput input, CancellationToken ct) =>
        sender.Send(new RequestRepairOverdueRequest(id, input, User), ct);

    [HttpPost("assignments/{id:long}/overdue-resolution")]
    [Authorize(Roles = "BUSINESS_OWNER,OWNER")]
    [PermissionAuthorize(PermissionCodes.RepairWrite)]
    public Task<IActionResult> ResolveOverdue(long id, ResolveOverdueInput input, CancellationToken ct) =>
        sender.Send(new ResolveRepairOverdueRequest(id, input, User), ct);
}

public sealed record GetRepairOrdersRequest(long? InstrumentId, long? TechnicianId, string? Status, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record GetRepairOrderRequest(long Id, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record GetRepairHistoryRequest(long Id, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record CreateRepairOrderRequest(CreateRepairOrderDto Dto, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record UpdateRepairOrderRequest(long Id, UpdateRepairOrderDto Dto, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record CompleteRepairOrderRequest(long Id, CompleteRepairDto Dto, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record SubmitRepairableReportRequest(long Id, RepairOrdersController.RepairableReportInput? Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record DeleteRepairOrderRequest(long Id, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record GetRepairAssignmentHistoryRequest(long Id, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record CreateRepairAssignmentRequest(RepairOrdersController.AssignmentInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record RequestRepairOverdueRequest(long Id, RepairOrdersController.OverdueInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
public sealed record ResolveRepairOverdueRequest(long Id, RepairOrdersController.ResolveOverdueInput Input, ClaimsPrincipal User) : IRequest<IActionResult>;
