using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.WarehouseLocations.Commands;

public record DeleteWarehouseLocationCommand(long Id) : IRequest<Result>;

public class DeleteWarehouseLocationCommandHandler : IRequestHandler<DeleteWarehouseLocationCommand, Result>
{
    private readonly IWarehouseLocationRepository _repository;
    private readonly IInstrumentRepository _instrumentRepository;

    public DeleteWarehouseLocationCommandHandler(
        IWarehouseLocationRepository repository,
        IInstrumentRepository instrumentRepository)
    {
        _repository = repository;
        _instrumentRepository = instrumentRepository;
    }

    public async Task<Result> Handle(
        DeleteWarehouseLocationCommand request,
        CancellationToken cancellationToken = default)
    {
        var location = await _repository.GetByIdAsync(request.Id);
        if (location == null)
        {
            return Result.Failure("Không tìm thấy vị trí", 404);
        }

        if (location.IsActive && await _repository.HasStockOrPendingMovementAsync([location.LocationId], cancellationToken))
        {
            return Result.Failure("Không thể xóa vị trí đang chứa hàng hoặc có giao dịch chưa hoàn tất.", 409);
        }

        if (string.Equals(location.LocationType, "INSTRUMENT", StringComparison.OrdinalIgnoreCase))
        {
            var occupied = await _instrumentRepository.GetOccupiedLocationIdsAsync(
                [location.LocationId], cancellationToken: cancellationToken);
            if (occupied.Contains(location.LocationId))
            {
                return Result.Failure("Không thể xóa ô đang chứa đàn. Hãy chuyển đàn sang ô khác trước", 409);
            }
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
