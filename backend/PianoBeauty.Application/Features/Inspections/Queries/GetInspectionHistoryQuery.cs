using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inspections.DTOs;

namespace PianoBeauty.Application.Features.Inspections.Queries;

public sealed record GetInspectionHistoryQuery(long InstrumentId)
    : IRequest<Result<IReadOnlyList<InspectionDto>>>;

public sealed class GetInspectionHistoryQueryHandler
    : IRequestHandler<GetInspectionHistoryQuery, Result<IReadOnlyList<InspectionDto>>>
{
    private readonly IInspectionRepository _inspectionRepository;

    public GetInspectionHistoryQueryHandler(IInspectionRepository inspectionRepository)
    {
        _inspectionRepository = inspectionRepository;
    }

    public async Task<Result<IReadOnlyList<InspectionDto>>> Handle(
        GetInspectionHistoryQuery request,
        CancellationToken cancellationToken)
    {
        if (!await _inspectionRepository.InstrumentExistsAsync(
                request.InstrumentId,
                cancellationToken))
        {
            return Result<IReadOnlyList<InspectionDto>>.Failure(
                "Không tìm thấy instrument",
                404);
        }

        var inspections = await _inspectionRepository.GetHistoryAsync(
            request.InstrumentId,
            cancellationToken);

        return Result<IReadOnlyList<InspectionDto>>.Success(
            inspections.Select(InspectionMappings.ToDto).ToList());
    }
}

public sealed class GetInspectionHistoryQueryValidator
    : AbstractValidator<GetInspectionHistoryQuery>
{
    public GetInspectionHistoryQueryValidator()
    {
        RuleFor(request => request.InstrumentId)
            .GreaterThan(0).WithMessage("Instrument không hợp lệ");
    }
}
