using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Queries;

public record GetOutboundOrdersQuery : IRequest<Result<IReadOnlyList<OutboundOrderSummaryDto>>>;
public record GetOutboundOrderByIdQuery(long Id) : IRequest<Result<OutboundOrderDetailDto>>;

public sealed class GetOutboundOrdersQueryHandler
    : IRequestHandler<GetOutboundOrdersQuery, Result<IReadOnlyList<OutboundOrderSummaryDto>>>
{
    private readonly IOutboundOrderRepository _repository;
    public GetOutboundOrdersQueryHandler(IOutboundOrderRepository repository) => _repository = repository;

    public async Task<Result<IReadOnlyList<OutboundOrderSummaryDto>>> Handle(GetOutboundOrdersQuery request, CancellationToken cancellationToken)
    {
        var orders = await _repository.GetAllAsync(cancellationToken);
        return Result<IReadOnlyList<OutboundOrderSummaryDto>>.Success(orders.Select(Map).ToArray());
    }

    internal static OutboundOrderSummaryDto Map(PianoBeauty.Domain.Entities.OutboundOrder order) => new()
    {
        OutboundOrderId = order.OutboundOrderId,
        DispatchOrderId = order.DispatchOrder?.DispatchOrderId,
        OrderCode = order.OrderCode,
        OutboundDate = order.OutboundDate,
        SalesChannel = order.SalesChannel,
        IsLiquidation = order.IsLiquidation,
        Status = order.Status,
        Remarks = order.Remarks,
        ItemCount = order.Items.Count,
        CreatedAt = order.CreatedAt,
        UpdatedAt = order.UpdatedAt,
        AssignedTo = order.AssignedTo,
        AssignedStaffName = order.AssignedStaff?.FullName ?? order.AssignedStaff?.Username
    };
}

public sealed class GetOutboundOrderByIdQueryHandler
    : IRequestHandler<GetOutboundOrderByIdQuery, Result<OutboundOrderDetailDto>>
{
    private readonly IOutboundOrderRepository _repository;
    public GetOutboundOrderByIdQueryHandler(IOutboundOrderRepository repository) => _repository = repository;

    public async Task<Result<OutboundOrderDetailDto>> Handle(GetOutboundOrderByIdQuery request, CancellationToken cancellationToken)
    {
        var order = await _repository.GetByIdAsync(request.Id, cancellationToken);
        if (order is null) return Result<OutboundOrderDetailDto>.Failure("Không tìm thấy đơn xuất kho", 404);
        var allDtos = order.Items.Select(item => new OutboundOrderItemDto
        {
            OutboundOrderItemId = item.OutboundOrderItemId,
            InstrumentId = item.InstrumentId,
            SalePrice = item.SalePrice,
            CostPrice = item.CostPrice,
            WasIssued = item.WasIssued,
            InventoryNumber = item.Instrument?.InventoryNumber ?? "",
            SerialNumber = item.Instrument?.SerialNumber,
            Condition = item.Instrument?.Condition,
            InstrumentStatus = item.Instrument?.Status,
            FromLocationId = item.FromLocationId,
            InventoryTransactionId = item.InventoryTransactionId,
            Status = item.Status,
            Notes = item.Notes,
            ReplacedByItemId = item.ReplacedByItemId
        }).ToList();

        var dtoMap = allDtos.ToDictionary(x => x.OutboundOrderItemId);
        foreach (var dto in allDtos)
        {
            if (dto.ReplacedByItemId.HasValue && dtoMap.TryGetValue(dto.ReplacedByItemId.Value, out var parent))
            {
                parent.ReplacementHistory.Add(dto);
            }
        }

        var activeDtos = allDtos.Where(x => x.ReplacedByItemId == null).ToList();

        return Result<OutboundOrderDetailDto>.Success(new OutboundOrderDetailDto
        {
            OutboundOrderId = order.OutboundOrderId,
            DispatchOrderId = order.DispatchOrder?.DispatchOrderId,
            OrderCode = order.OrderCode,
            OutboundDate = order.OutboundDate,
            SalesChannel = order.SalesChannel,
        IsLiquidation = order.IsLiquidation,
        Status = order.Status,
            Remarks = order.Remarks,
            ItemCount = activeDtos.Count > 0 ? activeDtos.Count : order.Items.Count,
            CreatedBy = order.CreatedBy,
            CreatedAt = order.CreatedAt,
            UpdatedAt = order.UpdatedAt,
            AssignedTo = order.AssignedTo,
            AssignedStaffName = order.AssignedStaff?.FullName ?? order.AssignedStaff?.Username,
            Items = activeDtos.ToArray(),
            AllItems = allDtos.ToArray()
        });
    }
}
