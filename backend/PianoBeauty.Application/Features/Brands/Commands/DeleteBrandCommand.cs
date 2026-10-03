using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Brands.Commands;

public record DeleteBrandCommand(long Id) : IRequest<Result>;

public class DeleteBrandCommandHandler : IRequestHandler<DeleteBrandCommand, Result>
{
    private readonly IBrandRepository _repository;

    public DeleteBrandCommandHandler(IBrandRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result> Handle(DeleteBrandCommand request, CancellationToken cancellationToken = default)
    {
        var brand = await _repository.GetByIdAsync(request.Id);
        if (brand == null)
        {
            return Result.Failure("Không tìm thấy thương hiệu", 404);
        }

        // Soft delete - archived, never deleted per business rule
        brand.IsActive = false;
        await _repository.UpdateAsync(brand);

        return Result.Success(204);
    }
}

public class DeleteBrandCommandValidator : AbstractValidator<DeleteBrandCommand>
{
    public DeleteBrandCommandValidator()
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");
    }
}
