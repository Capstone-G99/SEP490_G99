using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;

namespace PianoBeauty.Application.Features.Repairs.Queries;

public sealed record GetRepairCostSummaryQuery(
    long? RepairOrderId = null,
    long? InstrumentId = null) : IRequest<Result<RepairCostSummaryDto>>;

public sealed class GetRepairCostSummaryQueryHandler
    : IRequestHandler<GetRepairCostSummaryQuery, Result<RepairCostSummaryDto>>
{
    private readonly IRepairPartRepository _repairPartRepository;

    public GetRepairCostSummaryQueryHandler(IRepairPartRepository repairPartRepository)
    {
        _repairPartRepository = repairPartRepository;
    }

    public async Task<Result<RepairCostSummaryDto>> Handle(
        GetRepairCostSummaryQuery request,
        CancellationToken cancellationToken)
    {
        var calculation = request.RepairOrderId.HasValue
            ? await _repairPartRepository.GetCostByRepairOrderIdAsync(
                request.RepairOrderId.Value,
                cancellationToken)
            : await _repairPartRepository.GetCostByInstrumentIdAsync(
                request.InstrumentId!.Value,
                cancellationToken);

        return calculation is null
            ? Result<RepairCostSummaryDto>.Failure(
                request.RepairOrderId.HasValue
                    ? "Không tìm thấy repair order"
                    : "Không tìm thấy instrument",
                404)
            : Result<RepairCostSummaryDto>.Success(
                RepairMappings.ToCostSummaryDto(calculation));
    }
}

public sealed class GetRepairCostSummaryQueryValidator
    : AbstractValidator<GetRepairCostSummaryQuery>
{
    public GetRepairCostSummaryQueryValidator()
    {
        RuleFor(request => request)
            .Must(request => request.RepairOrderId.HasValue ^ request.InstrumentId.HasValue)
            .WithMessage("Phải truyền đúng một trong repairOrderId hoặc instrumentId");

        RuleFor(request => request.RepairOrderId)
            .GreaterThan(0)
            .When(request => request.RepairOrderId.HasValue)
            .WithMessage("Repair order không hợp lệ");

        RuleFor(request => request.InstrumentId)
            .GreaterThan(0)
            .When(request => request.InstrumentId.HasValue)
            .WithMessage("Instrument không hợp lệ");
    }
}
