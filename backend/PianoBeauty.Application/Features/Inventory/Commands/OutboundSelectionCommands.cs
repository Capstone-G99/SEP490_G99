using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.Application.Features.Inventory.Commands;

public sealed record RefreshSelectionCommand(long UserId, Guid Session) : IRequest<long[]>;
public sealed record HoldInstrumentCommand(long UserId, Guid Session, long InstrumentId)
    : IRequest<(bool Success, string? Error)>;
public sealed record ReleaseSelectionCommand(long UserId, Guid Session, long? InstrumentId) : IRequest;

public sealed class OutboundSelectionHandler(IOutboundSelectionRepository selections)
    : IRequestHandler<RefreshSelectionCommand, long[]>,
      IRequestHandler<HoldInstrumentCommand, (bool Success, string? Error)>,
      IRequestHandler<ReleaseSelectionCommand>
{
    public Task<long[]> Handle(RefreshSelectionCommand request, CancellationToken ct)
    {
        return selections.RefreshAsync(request.UserId, request.Session, ct);
    }

    public Task<(bool Success, string? Error)> Handle(HoldInstrumentCommand request, CancellationToken ct)
    {
        return selections.HoldAsync(request.UserId, request.Session, request.InstrumentId, ct);
    }

    public Task Handle(ReleaseSelectionCommand request, CancellationToken ct)
    {
        return selections.ReleaseAsync(request.UserId, request.Session, request.InstrumentId, ct);
    }
}

public sealed record CreateSelectedOutboundOrderCommand(CreateOutboundOrderDto Dto, Guid? Session)
    : IRequest<Result<OutboundOrderSummaryDto>>;
public sealed record CreateSelectedHandoverCommand(CreateOrderHandoverDto Dto, Guid? Session)
    : IRequest<Result<OrderHandoverSummaryDto>>;

public sealed class CreateSelectedOrderHandler(
    IOutboundSelectionRepository selections,
        ICurrentUserService actor,
        ISender sender)
    : IRequestHandler<CreateSelectedOutboundOrderCommand, Result<OutboundOrderSummaryDto>>,
      IRequestHandler<CreateSelectedHandoverCommand, Result<OrderHandoverSummaryDto>>
{
    public Task<Result<OutboundOrderSummaryDto>> Handle(CreateSelectedOutboundOrderCommand request, CancellationToken ct)
    {
        return CreateAsync(
            request.Session,
            request.Dto.Items
            .Where(item => item.InstrumentId.HasValue)
            .Select(item => item.InstrumentId!.Value)
                .ToArray(),
                new CreateOutboundOrderCommand(request.Dto),
                ct);
    }

    public Task<Result<OrderHandoverSummaryDto>> Handle(CreateSelectedHandoverCommand request, CancellationToken ct)
    {
        return CreateAsync(
            request.Session,
            request.Dto.Items
            .Where(item => item.InstrumentId.HasValue)
            .Select(item => item.InstrumentId!.Value)
                .Distinct()
                .ToArray(),
                new CreateOrderHandoverCommand(request.Dto),
                ct);
    }

    private async Task<Result<T>> CreateAsync<T>(
        Guid? session,
        long[] ids,
        IRequest<Result<T>> command,
        CancellationToken ct)
    {
        if (ids.Length > 0 && actor.UserId.HasValue)
        {
            var auditConflict = await selections.GetAuditConflictAsync(ids, ct);
            if (auditConflict != null)
            {
                return Result<T>.Failure(auditConflict, 409);
            }
        }

        if (!await selections.ValidateAsync(session, actor.UserId, ids, ct))
        {
            return Result<T>.Failure("Giữ chỗ đã hết hạn hoặc đàn đang được chọn trong đơn khác. Vui lòng bỏ chọn rồi chọn lại.", 409);
        }

        var result = await sender.Send(command, ct);
        if (result.IsSuccess)
        {
            await selections.ConsumeAsync(session, actor.UserId, ids, ct);
        }

        return result;
    }
}
