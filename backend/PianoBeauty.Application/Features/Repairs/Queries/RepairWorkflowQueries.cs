using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Repairs.DTOs;

namespace PianoBeauty.Application.Features.Repairs.Queries;

public sealed record GetRepairHistoryQuery(long RepairOrderId)
    : IRequest<Result<RepairHistoryDto>>;

public sealed class GetRepairHistoryQueryHandler(IRepairHistoryRepository history)
    : IRequestHandler<GetRepairHistoryQuery, Result<RepairHistoryDto>>
{
    public async Task<Result<RepairHistoryDto>> Handle(
        GetRepairHistoryQuery request,
        CancellationToken cancellationToken)
    {
        var result = await history.GetByRepairOrderIdAsync(request.RepairOrderId, cancellationToken);
        return result is null
            ? Result<RepairHistoryDto>.Failure("Không tìm thấy đơn sửa chữa.", 404)
            : Result<RepairHistoryDto>.Success(result);
    }
}

public sealed record GetRepairAssignmentHistoryQuery(long RepairAssignmentId)
    : IRequest<Result<RepairAssignmentHistoryDto>>;

public sealed class GetRepairAssignmentHistoryQueryHandler(IRepairHistoryRepository history)
    : IRequestHandler<GetRepairAssignmentHistoryQuery, Result<RepairAssignmentHistoryDto>>
{
    public async Task<Result<RepairAssignmentHistoryDto>> Handle(
        GetRepairAssignmentHistoryQuery request,
        CancellationToken cancellationToken)
    {
        var result = await history.GetByAssignmentIdAsync(request.RepairAssignmentId, cancellationToken);
        return result is null
            ? Result<RepairAssignmentHistoryDto>.Failure("Không tìm thấy đơn sửa chữa.", 404)
            : Result<RepairAssignmentHistoryDto>.Success(result);
    }
}
