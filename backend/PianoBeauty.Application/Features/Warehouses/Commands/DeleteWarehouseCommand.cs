using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Warehouses.Commands;

public record DeleteWarehouseCommand(long Id) : IRequest<Result>;

public class DeleteWarehouseCommandHandler : IRequestHandler<DeleteWarehouseCommand, Result>
{
    private readonly IWarehouseRepository _repository;

    public DeleteWarehouseCommandHandler(IWarehouseRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result> Handle(
        DeleteWarehouseCommand request,
        CancellationToken cancellationToken = default)
    {
        var warehouse = await _repository.GetByIdAsync(request.Id);
        if (warehouse == null)
        {
            return Result.Failure("Không tìm thấy kho", 404);
        }

        // Soft delete - set status to Inactive (archived, never deleted)
        warehouse.Status = "Inactive";
        await _repository.UpdateAsync(warehouse);

        return Result.Success(204);
    }
}

public class DeleteWarehouseCommandValidator : AbstractValidator<DeleteWarehouseCommand>
{
    public DeleteWarehouseCommandValidator()
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");
    }
}
