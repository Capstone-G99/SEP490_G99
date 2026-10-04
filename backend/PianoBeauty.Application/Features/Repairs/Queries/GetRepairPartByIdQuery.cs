using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;

namespace PianoBeauty.Application.Features.Repairs.Queries;

public sealed record GetRepairPartByIdQuery(long Id)
    : IRequest<Result<RepairPartDto>>;

public sealed class GetRepairPartByIdQueryHandler
    : IRequestHandler<GetRepairPartByIdQuery, Result<RepairPartDto>>
{
    private readonly IRepairPartRepository _repairPartRepository;

    public GetRepairPartByIdQueryHandler(IRepairPartRepository repairPartRepository)
    {
        _repairPartRepository = repairPartRepository;
    }

    public async Task<Result<RepairPartDto>> Handle(
        GetRepairPartByIdQuery request,
        CancellationToken cancellationToken)
    {
        var part = await _repairPartRepository.GetByIdAsync(
            request.Id,
            cancellationToken);

        return part is null
            ? Result<RepairPartDto>.Failure("Không tìm thấy repair part", 404)
            : Result<RepairPartDto>.Success(RepairMappings.ToPartDto(part));
    }
}

public sealed class GetRepairPartByIdQueryValidator
    : AbstractValidator<GetRepairPartByIdQuery>
{
    public GetRepairPartByIdQueryValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");
    }
}
