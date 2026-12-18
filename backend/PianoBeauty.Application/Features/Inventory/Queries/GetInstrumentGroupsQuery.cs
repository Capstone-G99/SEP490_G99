using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Inventory.Queries;

public sealed record GetInstrumentGroupsQuery : IRequest<IReadOnlyList<InstrumentGroupDto>>;

public sealed class GetInstrumentGroupsQueryHandler(IInstrumentGroupRepository repository)
    : IRequestHandler<GetInstrumentGroupsQuery, IReadOnlyList<InstrumentGroupDto>>
{
    public async Task<IReadOnlyList<InstrumentGroupDto>> Handle(GetInstrumentGroupsQuery request, CancellationToken ct)
    {
        var instruments = await repository.GetPricedInstrumentsAsync(ct);
        return instruments
            .GroupBy(i => new { i.ModelId, i.Condition, i.InstrumentPriceVersionId, i.IsSurplus, i.PurchasePrice })
            .Select(ToGroup)
            .ToArray();
    }

    private static InstrumentGroupDto ToGroup(IEnumerable<Instrument> group)
    {
        var first = group.First();
        var items = group
            .OrderBy(i => i.ReceivedAt ?? i.CreatedAt)
            .ThenBy(i => i.InstrumentId)
            .Select(i => new InstrumentGroupItemDto(
                i.InstrumentId,
                    i.InventoryNumber,
                    i.SerialNumber,
                    i.Status,
                    i.LocationId,
                i.ReceivedAt ?? i.CreatedAt,
                    i.CurrentCostPrice,
                    i.SellingPrice,
                i.GroupSellingPrice,
                    i.SellingPriceOverride))
            .ToArray();

        return new InstrumentGroupDto(
            first.ModelId,
                first.Condition,
                first.InstrumentPriceVersionId,
            first.Model.BrandId,
                first.Model.Brand.BrandName,
                first.Model.ModelName,
            InstrumentPricing.ConditionKey(first.Condition),
            Version: null,
            PurchasePrice: first.PurchasePrice,
            SellingPrice: first.GroupSellingPrice,
            IsSurplus: first.IsSurplus,
            Quantity: items.Length,
            Legacy: first.InstrumentPriceVersionId is null,
            Instruments: items);
    }
}
