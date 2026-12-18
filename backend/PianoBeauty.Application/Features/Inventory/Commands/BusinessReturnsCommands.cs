using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Commands;

public sealed record RequestCustomerReturnCommand(CreateCustomerReturnDto Input) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class RequestCustomerReturnCommandHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<RequestCustomerReturnCommand, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(RequestCustomerReturnCommand request, CancellationToken ct)
    {
        return repository.RequestCustomerReturnAsync(request.Input, ct);
    }
}

public sealed record ReceiveCustomerReturnCommand(long Id, ReceiveCustomerReturnDto Input) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class ReceiveCustomerReturnCommandHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<ReceiveCustomerReturnCommand, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(ReceiveCustomerReturnCommand request, CancellationToken ct)
    {
        return repository.ReceiveCustomerReturnAsync(request.Id, request.Input, ct);
    }
}

public sealed record InspectCustomerReturnCommand(long Id, InspectCustomerReturnDto Input) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class InspectCustomerReturnCommandHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<InspectCustomerReturnCommand, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(InspectCustomerReturnCommand request, CancellationToken ct)
    {
        return repository.InspectCustomerReturnAsync(request.Id, request.Input, ct);
    }
}
