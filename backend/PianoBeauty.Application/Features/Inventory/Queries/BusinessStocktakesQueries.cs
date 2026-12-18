using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Queries;

public sealed record GetStocktakesQuery(bool Owner) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class GetStocktakesQueryHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<GetStocktakesQuery, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(GetStocktakesQuery request, CancellationToken ct)
    {
        return repository.GetStocktakesAsync(request.Owner, ct);
    }
}
