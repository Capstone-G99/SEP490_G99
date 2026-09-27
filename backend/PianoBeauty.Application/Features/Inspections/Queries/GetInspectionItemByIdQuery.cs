using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inspections.DTOs;

namespace PianoBeauty.Application.Features.Inspections.Queries;

public sealed record GetInspectionItemByIdQuery(long Id) : IRequest<Result<InspectionItemDto>>;

public sealed class GetInspectionItemByIdQueryHandler
    : IRequestHandler<GetInspectionItemByIdQuery, Result<InspectionItemDto>>
{
    private readonly IInspectionItemRepository _itemRepository;

    public GetInspectionItemByIdQueryHandler(IInspectionItemRepository itemRepository)
    {
        _itemRepository = itemRepository;
    }

    public async Task<Result<InspectionItemDto>> Handle(
        GetInspectionItemByIdQuery request,
        CancellationToken cancellationToken)
    {
        var item = await _itemRepository.GetByIdAsync(request.Id, cancellationToken);
        return item is null
            ? Result<InspectionItemDto>.Failure("Không tìm thấy inspection item", 404)
            : Result<InspectionItemDto>.Success(InspectionMappings.ToItemDto(item));
    }
}
