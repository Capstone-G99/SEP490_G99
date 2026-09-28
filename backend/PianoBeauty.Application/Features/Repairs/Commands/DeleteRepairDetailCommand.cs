using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Repairs.Commands;

public sealed record DeleteRepairDetailCommand(long Id) : IRequest<Result>;

public sealed class DeleteRepairDetailCommandHandler
    : IRequestHandler<DeleteRepairDetailCommand, Result>
{
    private readonly IRepairDetailRepository _repairDetailRepository;

    public DeleteRepairDetailCommandHandler(IRepairDetailRepository repairDetailRepository)
    {
        _repairDetailRepository = repairDetailRepository;
    }

    public async Task<Result> Handle(
        DeleteRepairDetailCommand request,
        CancellationToken cancellationToken)
    {
        var detail = await _repairDetailRepository.GetByIdAsync(
            request.Id,
            cancellationToken);
        if (detail is null)
        {
            return Result.Failure("Không tìm thấy repair detail", 404);
        }

        return Result.Failure(
            "Không thể xóa repair detail vì đây là dữ liệu lịch sử",
            409);
    }
}

public sealed class DeleteRepairDetailCommandValidator
    : AbstractValidator<DeleteRepairDetailCommand>
{
    public DeleteRepairDetailCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");
    }
}
