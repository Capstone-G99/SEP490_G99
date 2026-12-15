using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Queries;

public sealed record BusinessInventoryQuery(
    BusinessInventoryOperation Operation,
    object? Payload,
    BusinessInventoryActorDto Actor) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class BusinessInventoryQueryHandler(IBusinessInventoryWorkflow workflow)
    : IRequestHandler<BusinessInventoryQuery, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(BusinessInventoryQuery request, CancellationToken ct) =>
        workflow.ExecuteAsync(request.Operation, request.Payload, request.Actor, ct);
}
