using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.WarehouseLocations.Commands;

public record DeleteWarehouseLocationCommand(long Id) : IRequest<Result>;

public class DeleteWarehouseLocationCommandHandler : IRequestHandler<DeleteWarehouseLocationCommand, Result>
{
    private readonly IWarehouseLocationRepository _repository;

    public DeleteWarehouseLocationCommandHandler(IWarehouseLocationRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result> Handle(DeleteWarehouseLocationCommand request, CancellationToken cancellationToken = default)
    {
        var location = await _repository.GetByIdAsync(request.Id);
        if (location == null)
        {
            return Result.Failure("Không tìm thấy vị trí", 404);
        }

        // Soft delete - archived, never deleted
        location.IsActive = false;
        await _repository.UpdateAsync(location);

        return Result.Success(204);
    }
}

public class DeleteWarehouseLocationCommandValidator : AbstractValidator<DeleteWarehouseLocationCommand>
{
    public DeleteWarehouseLocationCommandValidator()
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");
    }
}
