using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Commands;

public sealed record BusinessInventoryCommand(
    BusinessInventoryOperation Operation,
    object? Payload,
    BusinessInventoryActorDto Actor) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class BusinessInventoryCommandHandler(IBusinessInventoryWorkflow workflow)
    : IRequestHandler<BusinessInventoryCommand, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(BusinessInventoryCommand request, CancellationToken ct) =>
        workflow.ExecuteAsync(request.Operation, request.Payload, request.Actor, ct);
}
