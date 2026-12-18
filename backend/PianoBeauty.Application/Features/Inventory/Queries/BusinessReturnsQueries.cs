using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Queries;

public sealed record GetCustomerReturnsQuery() : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class GetCustomerReturnsQueryHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<GetCustomerReturnsQuery, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(GetCustomerReturnsQuery request, CancellationToken ct)
    {
        return repository.GetCustomerReturnsAsync(ct);
    }
}
