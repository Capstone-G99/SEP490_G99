using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Suppliers.Commands;

public record DeleteSupplierCommand(long Id) : IRequest<Result>;

public class DeleteSupplierCommandHandler : IRequestHandler<DeleteSupplierCommand, Result>
{
    private readonly ISupplierRepository _repository;

    public DeleteSupplierCommandHandler(ISupplierRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result> Handle(
        DeleteSupplierCommand request,
        CancellationToken cancellationToken = default)
    {
        var supplier = await _repository.GetByIdAsync(request.Id);
        if (supplier == null)
        {
            return Result.Failure("Không tìm thấy nhà cung cấp", 404);
        }

        // Soft delete - set status to Inactive (archived, never deleted)
        supplier.Status = "Inactive";
        await _repository.UpdateAsync(supplier);

        return Result.Success(204);
    }
}

public class DeleteSupplierCommandValidator : AbstractValidator<DeleteSupplierCommand>
{
    public DeleteSupplierCommandValidator()
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");
    }
}
