using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;

namespace PianoBeauty.Application.Features.Repairs.Queries;

public sealed record GetAllRepairOrdersQuery(
    long? InstrumentId = null,
    long? TechnicianId = null,
    string? Status = null) : IRequest<Result<IReadOnlyList<RepairOrderDto>>>;

public sealed class GetAllRepairOrdersQueryHandler
    : IRequestHandler<GetAllRepairOrdersQuery, Result<IReadOnlyList<RepairOrderDto>>>
{
    private readonly IRepairOrderRepository _repairOrderRepository;

    public GetAllRepairOrdersQueryHandler(IRepairOrderRepository repairOrderRepository)
    {
        _repairOrderRepository = repairOrderRepository;
    }

    public async Task<Result<IReadOnlyList<RepairOrderDto>>> Handle(
        GetAllRepairOrdersQuery request,
        CancellationToken cancellationToken)
    {
        var orders = await _repairOrderRepository.GetAllAsync(
            request.InstrumentId,
            request.TechnicianId,
            string.IsNullOrWhiteSpace(request.Status)
                ? null
                : request.Status.Trim().ToUpperInvariant(),
            cancellationToken);

        return Result<IReadOnlyList<RepairOrderDto>>.Success(
            orders.Select(order => RepairMappings.ToOrderDto(order)).ToList());
    }
}

public sealed class GetAllRepairOrdersQueryValidator
    : AbstractValidator<GetAllRepairOrdersQuery>
{
    public GetAllRepairOrdersQueryValidator()
    {
        RuleFor(request => request.InstrumentId)
            .GreaterThan(0).When(request => request.InstrumentId.HasValue)
            .WithMessage("Instrument không hợp lệ");

        RuleFor(request => request.TechnicianId)
            .GreaterThan(0).When(request => request.TechnicianId.HasValue)
            .WithMessage("Technician không hợp lệ");

        RuleFor(request => request.Status)
            .Must(RepairRules.IsValidStatus)
            .When(request => !string.IsNullOrWhiteSpace(request.Status))
            .WithMessage("Status không hợp lệ");
    }
}
