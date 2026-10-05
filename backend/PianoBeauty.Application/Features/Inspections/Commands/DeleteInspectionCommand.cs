using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Inspections.Commands;

public sealed record DeleteInspectionCommand(long Id) : IRequest<Result>;

public sealed class DeleteInspectionCommandHandler : IRequestHandler<DeleteInspectionCommand, Result>
{
    private readonly IInspectionRepository _inspectionRepository;

    public DeleteInspectionCommandHandler(IInspectionRepository inspectionRepository)
    {
        _inspectionRepository = inspectionRepository;
    }

    public async Task<Result> Handle(
        DeleteInspectionCommand request,
        CancellationToken cancellationToken)
    {
        var inspection = await _inspectionRepository.GetByIdAsync(request.Id, cancellationToken);
        if (inspection is null)
        {
            return Result.Failure("Không tìm thấy inspection", 404);
        }

        return Result.Failure(
            "Không thể xóa inspection vì đây là dữ liệu lịch sử; hãy tạo bản ghi điều chỉnh mới",
            409);
    }
}

public sealed class DeleteInspectionCommandValidator : AbstractValidator<DeleteInspectionCommand>
{
    public DeleteInspectionCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");
    }
}
