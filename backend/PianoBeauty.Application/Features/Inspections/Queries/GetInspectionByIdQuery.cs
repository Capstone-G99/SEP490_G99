using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inspections.DTOs;

namespace PianoBeauty.Application.Features.Inspections.Queries;

public sealed record GetInspectionByIdQuery(long Id) : IRequest<Result<InspectionDto>>;

public sealed class GetInspectionByIdQueryHandler
    : IRequestHandler<GetInspectionByIdQuery, Result<InspectionDto>>
{
    private readonly IInspectionRepository _inspectionRepository;

    public GetInspectionByIdQueryHandler(IInspectionRepository inspectionRepository)
    {
        _inspectionRepository = inspectionRepository;
    }

    public async Task<Result<InspectionDto>> Handle(
        GetInspectionByIdQuery request,
        CancellationToken cancellationToken)
    {
        var inspection = await _inspectionRepository.GetByIdAsync(request.Id, cancellationToken);
        return inspection is null
            ? Result<InspectionDto>.Failure("Không tìm thấy inspection", 404)
            : Result<InspectionDto>.Success(InspectionMappings.ToDto(inspection));
    }
}
