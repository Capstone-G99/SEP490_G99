using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Commands;

public sealed record CreateStocktakeCommand(CreateStocktakeDto Input) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class CreateStocktakeCommandHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<CreateStocktakeCommand, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(CreateStocktakeCommand request, CancellationToken ct)
    {
        return repository.CreateStocktakeAsync(request.Input, ct);
    }
}

public sealed record SubmitStocktakeCountCommand(long Id, List<StocktakeCountDto> Input, bool IsAdmin) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class SubmitStocktakeCountCommandHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<SubmitStocktakeCountCommand, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(SubmitStocktakeCountCommand request, CancellationToken ct)
    {
        return repository.SubmitStocktakeCountAsync(request.Id, request.Input, request.IsAdmin, ct);
    }
}

public sealed record ReviewStocktakeCountCommand(long Id, ReviewBusinessInventoryDto Input) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class ReviewStocktakeCountCommandHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<ReviewStocktakeCountCommand, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(ReviewStocktakeCountCommand request, CancellationToken ct)
    {
        return repository.ReviewStocktakeCountAsync(request.Id, request.Input, ct);
    }
}
