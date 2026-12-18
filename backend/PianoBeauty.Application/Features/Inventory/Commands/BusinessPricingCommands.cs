using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Commands;

public sealed record UpdateOutboundOrderPricesCommand(long Id, UpdateOutboundOrderPricesDto Input) : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class UpdateOutboundOrderPricesCommandHandler(IBusinessInventoryRepository repository)
    : IRequestHandler<UpdateOutboundOrderPricesCommand, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(UpdateOutboundOrderPricesCommand request, CancellationToken ct)
    {
        return repository.UpdateOutboundOrderPricesAsync(request.Id, request.Input, ct);
    }
}

public sealed record ReconcileRemovedLotCommand : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class ReconcileRemovedLotCommandHandler : IRequestHandler<ReconcileRemovedLotCommand, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(ReconcileRemovedLotCommand request, CancellationToken ct)
    {
        return Task.FromResult(Result<BusinessInventoryResponseDto>.Failure("Đối chiếu lô theo Batch/PO đã được gỡ bỏ.", 410));
    }
}

public sealed record UpdateRemovedSellingPriceCommand : IRequest<Result<BusinessInventoryResponseDto>>;

public sealed class UpdateRemovedSellingPriceCommandHandler : IRequestHandler<UpdateRemovedSellingPriceCommand, Result<BusinessInventoryResponseDto>>
{
    public Task<Result<BusinessInventoryResponseDto>> Handle(UpdateRemovedSellingPriceCommand request, CancellationToken ct)
    {
        return Task.FromResult(Result<BusinessInventoryResponseDto>.Failure("Chức năng giá bán theo phiên bản đã được gỡ bỏ.", 410));
    }
}
