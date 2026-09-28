using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;

namespace PianoBeauty.Application.Features.Repairs.Queries;

public sealed record GetRepairOrderByIdQuery(long Id)
    : IRequest<Result<RepairOrderDto>>;

public sealed class GetRepairOrderByIdQueryHandler
    : IRequestHandler<GetRepairOrderByIdQuery, Result<RepairOrderDto>>
{
    private readonly IRepairOrderRepository _repairOrderRepository;
    private readonly IRepairDetailRepository _repairDetailRepository;

    public GetRepairOrderByIdQueryHandler(
        IRepairOrderRepository repairOrderRepository,
        IRepairDetailRepository repairDetailRepository)
    {
        _repairOrderRepository = repairOrderRepository;
        _repairDetailRepository = repairDetailRepository;
    }

    public async Task<Result<RepairOrderDto>> Handle(
        GetRepairOrderByIdQuery request,
        CancellationToken cancellationToken)
    {
        var order = await _repairOrderRepository.GetByIdAsync(
            request.Id,
            cancellationToken);
        if (order is null)
        {
            return Result<RepairOrderDto>.Failure("Không tìm thấy repair order", 404);
        }

        var details = await _repairDetailRepository.GetAllAsync(
            request.Id,
            cancellationToken: cancellationToken);

        return Result<RepairOrderDto>.Success(
            RepairMappings.ToOrderDto(order, details));
    }
}

public sealed class GetRepairOrderByIdQueryValidator
    : AbstractValidator<GetRepairOrderByIdQuery>
{
    public GetRepairOrderByIdQueryValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");
    }
}
