using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;

namespace PianoBeauty.Application.Features.Repairs.Queries;

public sealed record GetAllRepairDetailsQuery(
    long? RepairOrderId = null,
    string? Status = null) : IRequest<Result<IReadOnlyList<RepairDetailDto>>>;

public sealed class GetAllRepairDetailsQueryHandler
    : IRequestHandler<GetAllRepairDetailsQuery, Result<IReadOnlyList<RepairDetailDto>>>
{
    private readonly IRepairDetailRepository _repairDetailRepository;

    public GetAllRepairDetailsQueryHandler(IRepairDetailRepository repairDetailRepository)
    {
        _repairDetailRepository = repairDetailRepository;
    }

    public async Task<Result<IReadOnlyList<RepairDetailDto>>> Handle(
        GetAllRepairDetailsQuery request,
        CancellationToken cancellationToken)
    {
        var details = await _repairDetailRepository.GetAllAsync(
            request.RepairOrderId,
            string.IsNullOrWhiteSpace(request.Status)
                ? null
                : request.Status.Trim().ToUpperInvariant(),
            cancellationToken);

        return Result<IReadOnlyList<RepairDetailDto>>.Success(
            details.Select(RepairMappings.ToDetailDto).ToList());
    }
}

public sealed class GetAllRepairDetailsQueryValidator
    : AbstractValidator<GetAllRepairDetailsQuery>
{
    public GetAllRepairDetailsQueryValidator()
    {
        RuleFor(request => request.RepairOrderId)
            .GreaterThan(0).When(request => request.RepairOrderId.HasValue)
            .WithMessage("Repair order không hợp lệ");

        RuleFor(request => request.Status)
            .Must(RepairRules.IsValidStatus)
            .When(request => !string.IsNullOrWhiteSpace(request.Status))
            .WithMessage("Status không hợp lệ");
    }
}
