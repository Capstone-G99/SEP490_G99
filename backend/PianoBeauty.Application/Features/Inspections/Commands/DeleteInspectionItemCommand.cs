using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Inspections.Commands;

public sealed record DeleteInspectionItemCommand(long Id) : IRequest<Result>;

public sealed class DeleteInspectionItemCommandHandler
    : IRequestHandler<DeleteInspectionItemCommand, Result>
{
    private readonly IInspectionItemRepository _itemRepository;

    public DeleteInspectionItemCommandHandler(IInspectionItemRepository itemRepository)
    {
        _itemRepository = itemRepository;
    }

    public async Task<Result> Handle(
        DeleteInspectionItemCommand request,
        CancellationToken cancellationToken)
    {
        var item = await _itemRepository.GetByIdAsync(request.Id, cancellationToken);
        if (item is null)
        {
            return Result.Failure("Không tìm thấy inspection item", 404);
        }

        return Result.Failure(
            "Không thể xóa inspection item vì đây là dữ liệu lịch sử",
            409);
    }
}

public sealed class DeleteInspectionItemCommandValidator
    : AbstractValidator<DeleteInspectionItemCommand>
{
    public DeleteInspectionItemCommandValidator()
    {
        RuleFor(request => request.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");
    }
}
