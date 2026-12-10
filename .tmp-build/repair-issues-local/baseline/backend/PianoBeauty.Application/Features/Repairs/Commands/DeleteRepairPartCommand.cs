using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Repairs.Commands;

public sealed record DeleteRepairPartCommand(long Id) : IRequest<Result>;

public sealed class DeleteRepairPartCommandHandler
    : IRequestHandler<DeleteRepairPartCommand, Result>
{
    private readonly IRepairPartRepository _repairPartRepository;

    public DeleteRepairPartCommandHandler(IRepairPartRepository repairPartRepository)
    {
        _repairPartRepository = repairPartRepository;
    }

    public async Task<Result> Handle(
        DeleteRepairPartCommand request,
        CancellationToken cancellationToken)
    {
        var part = await _repairPartRepository.GetByIdAsync(
            request.Id,
            cancellationToken);
        if (part is null)
        {
            return Result.Failure("Không tìm thấy repair part", 404);
        }

        return Result.Failure(
            "Không thể xóa repair part vì đây là dữ liệu lịch sử",
            409);
    }
}

public sealed class DeleteRepairPartCommandValidator
    : AbstractValidator<DeleteRepairPartCommand>
{
    public DeleteRepairPartCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");
    }
}
