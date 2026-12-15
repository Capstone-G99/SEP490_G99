using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;

namespace PianoBeauty.Application.Features.Repairs.Queries;

public sealed record GetRepairDetailByIdQuery(long Id)
    : IRequest<Result<RepairDetailDto>>;

public sealed class GetRepairDetailByIdQueryHandler
    : IRequestHandler<GetRepairDetailByIdQuery, Result<RepairDetailDto>>
{
    private readonly IRepairDetailRepository _repairDetailRepository;

    public GetRepairDetailByIdQueryHandler(IRepairDetailRepository repairDetailRepository)
    {
        _repairDetailRepository = repairDetailRepository;
    }

    public async Task<Result<RepairDetailDto>> Handle(
        GetRepairDetailByIdQuery request,
        CancellationToken cancellationToken)
    {
        var detail = await _repairDetailRepository.GetByIdAsync(
            request.Id,
            cancellationToken);
        return detail is null
            ? Result<RepairDetailDto>.Failure("Không tìm thấy repair detail", 404)
            : Result<RepairDetailDto>.Success(RepairMappings.ToDetailDto(detail));
    }
}

public sealed class GetRepairDetailByIdQueryValidator
    : AbstractValidator<GetRepairDetailByIdQuery>
{
    public GetRepairDetailByIdQueryValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");
    }
}
