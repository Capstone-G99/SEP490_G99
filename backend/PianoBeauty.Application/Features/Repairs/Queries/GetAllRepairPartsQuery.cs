using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;

namespace PianoBeauty.Application.Features.Repairs.Queries;

public sealed record GetAllRepairPartsQuery(
    long? RepairDetailId = null,
    long? RepairOrderId = null,
    long? InstrumentId = null) : IRequest<Result<IReadOnlyList<RepairPartDto>>>;

public sealed class GetAllRepairPartsQueryHandler
    : IRequestHandler<GetAllRepairPartsQuery, Result<IReadOnlyList<RepairPartDto>>>
{
    private readonly IRepairPartRepository _repairPartRepository;

    public GetAllRepairPartsQueryHandler(IRepairPartRepository repairPartRepository)
    {
        _repairPartRepository = repairPartRepository;
    }

    public async Task<Result<IReadOnlyList<RepairPartDto>>> Handle(
        GetAllRepairPartsQuery request,
        CancellationToken cancellationToken)
    {
        var parts = await _repairPartRepository.GetAllAsync(
            request.RepairDetailId,
            request.RepairOrderId,
            request.InstrumentId,
            cancellationToken);

        return Result<IReadOnlyList<RepairPartDto>>.Success(
            parts.Select(RepairMappings.ToPartDto).ToList());
    }
}

public sealed class GetAllRepairPartsQueryValidator
    : AbstractValidator<GetAllRepairPartsQuery>
{
    public GetAllRepairPartsQueryValidator()
    {
        RuleFor(request => request.RepairDetailId)
            .GreaterThan(0)
            .When(request => request.RepairDetailId.HasValue)
            .WithMessage("Repair detail không hợp lệ");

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
