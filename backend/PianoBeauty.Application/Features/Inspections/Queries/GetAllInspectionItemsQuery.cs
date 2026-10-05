using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inspections.DTOs;

namespace PianoBeauty.Application.Features.Inspections.Queries;

public sealed record GetAllInspectionItemsQuery(long? InspectionId = null)
    : IRequest<Result<IReadOnlyList<InspectionItemDto>>>;

public sealed class GetAllInspectionItemsQueryHandler
    : IRequestHandler<GetAllInspectionItemsQuery, Result<IReadOnlyList<InspectionItemDto>>>
{
    private readonly IInspectionItemRepository _itemRepository;

    public GetAllInspectionItemsQueryHandler(IInspectionItemRepository itemRepository)
    {
        _itemRepository = itemRepository;
    }

    public async Task<Result<IReadOnlyList<InspectionItemDto>>> Handle(
        GetAllInspectionItemsQuery request,
        CancellationToken cancellationToken)
    {
        var items = await _itemRepository.GetAllAsync(request.InspectionId, cancellationToken);
        return Result<IReadOnlyList<InspectionItemDto>>.Success(
            items.Select(InspectionMappings.ToItemDto).ToList());
    }
}

public sealed class GetAllInspectionItemsQueryValidator
    : AbstractValidator<GetAllInspectionItemsQuery>
{
    public GetAllInspectionItemsQueryValidator()
    {
        RuleFor(request => request.InspectionId)
            .GreaterThan(0).When(request => request.InspectionId.HasValue)
            .WithMessage("Inspection không hợp lệ");
    }
}
