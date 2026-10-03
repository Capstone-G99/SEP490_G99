using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inspections.DTOs;

namespace PianoBeauty.Application.Features.Inspections.Queries;

public sealed record GetAllInspectionsQuery(
    long? InstrumentId = null,
    long? InspectorId = null,
    string? Result = null) : IRequest<Result<IReadOnlyList<InspectionDto>>>;

public sealed class GetAllInspectionsQueryHandler
    : IRequestHandler<GetAllInspectionsQuery, Result<IReadOnlyList<InspectionDto>>>
{
    private readonly IInspectionRepository _inspectionRepository;

    public GetAllInspectionsQueryHandler(IInspectionRepository inspectionRepository)
    {
        _inspectionRepository = inspectionRepository;
    }

    public async Task<Result<IReadOnlyList<InspectionDto>>> Handle(
        GetAllInspectionsQuery request,
        CancellationToken cancellationToken)
    {
        var inspections = await _inspectionRepository.GetAllAsync(
            request.InstrumentId,
            request.InspectorId,
            string.IsNullOrWhiteSpace(request.Result)
                ? null
                : request.Result.Trim().ToUpperInvariant(),
            cancellationToken);

        return Result<IReadOnlyList<InspectionDto>>.Success(
            inspections.Select(InspectionMappings.ToDto).ToList());
    }
}

public sealed class GetAllInspectionsQueryValidator : AbstractValidator<GetAllInspectionsQuery>
{
    public GetAllInspectionsQueryValidator()
    {
        RuleFor(request => request.InstrumentId)
            .GreaterThan(0).When(request => request.InstrumentId.HasValue)
            .WithMessage("Instrument không hợp lệ");

        RuleFor(request => request.InspectorId)
            .GreaterThan(0).When(request => request.InspectorId.HasValue)
            .WithMessage("Inspector không hợp lệ");

        RuleFor(request => request.Result)
            .Must(InspectionRules.IsValidResult)
            .When(request => !string.IsNullOrWhiteSpace(request.Result))
            .WithMessage("Result chỉ nhận PASSED hoặc FAILED");
    }
}
