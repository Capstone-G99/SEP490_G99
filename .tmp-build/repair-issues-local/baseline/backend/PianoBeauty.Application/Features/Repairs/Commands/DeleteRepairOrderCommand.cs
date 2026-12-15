using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Repairs.Commands;

public sealed record DeleteRepairOrderCommand(long Id) : IRequest<Result>;

public sealed class DeleteRepairOrderCommandHandler
    : IRequestHandler<DeleteRepairOrderCommand, Result>
{
    private readonly IRepairOrderRepository _repairOrderRepository;

    public DeleteRepairOrderCommandHandler(IRepairOrderRepository repairOrderRepository)
    {
        _repairOrderRepository = repairOrderRepository;
    }

    public async Task<Result> Handle(
        DeleteRepairOrderCommand request,
        CancellationToken cancellationToken)
    {
        var repairOrder = await _repairOrderRepository.GetByIdAsync(
            request.Id,
            cancellationToken);
        if (repairOrder is null)
        {
            return Result.Failure("Không tìm thấy repair order", 404);
        }

        return Result.Failure(
            "Không thể xóa repair order vì đây là dữ liệu lịch sử",
            409);
    }
}

public sealed class DeleteRepairOrderCommandValidator
    : AbstractValidator<DeleteRepairOrderCommand>
{
    public DeleteRepairOrderCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");
    }
}
