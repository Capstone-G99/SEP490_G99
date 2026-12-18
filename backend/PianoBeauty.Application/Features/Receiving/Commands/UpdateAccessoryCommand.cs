using MediatR;
using Mapster;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public sealed record UpdateAccessoryCommand(long Id, UpdateAccessoryDto Input) : IRequest<AccessoryDto?>;

public sealed class UpdateAccessoryCommandHandler(IAccessoryRepository store)
    : IRequestHandler<UpdateAccessoryCommand, AccessoryDto?>
{
    public async Task<AccessoryDto?> Handle(UpdateAccessoryCommand request, CancellationToken ct)
    {
        var item = await store.GetByIdAsync(request.Id, ct);
        if (item == null)
        {
            return null;
        }

        var dto = request.Input;
        if (!string.IsNullOrWhiteSpace(dto.AccessoryCode))
        {
            item.AccessoryCode = dto.AccessoryCode.Trim();
        }

        if (!string.IsNullOrWhiteSpace(dto.AccessoryName))
        {
            item.AccessoryName = dto.AccessoryName.Trim();
        }

        if (dto.Category != null)
        {
            item.Category = dto.Category.Trim();
        }

        if (dto.Brand != null)
        {
            item.Brand = string.IsNullOrWhiteSpace(dto.Brand) ? null : dto.Brand.Trim();
        }

        if (!string.IsNullOrWhiteSpace(dto.Unit))
        {
            item.Unit = dto.Unit.Trim();
        }

        if (dto.StockQuantity.HasValue)
        {
            item.StockQuantity = Math.Max(0, dto.StockQuantity.Value);
        }

        if (dto.PurchasePrice.HasValue)
        {
            item.PurchasePrice = Math.Max(0, dto.PurchasePrice.Value);
        }

        if (dto.UnitPrice.HasValue)
        {
            item.UnitPrice = Math.Max(0, dto.UnitPrice.Value);
        }

        if (dto.LocationId.HasValue)
        {
            item.LocationId = dto.LocationId.Value <= 0 ? null : dto.LocationId.Value;
        }

        if (dto.Notes != null)
        {
            item.Notes = dto.Notes;
        }

        item.UpdatedAt = DateTime.UtcNow;


        await store.UpdateAsync(item, ct);
        return item.Adapt<AccessoryDto>();
    }
}
