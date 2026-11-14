using System;
using System.Threading;
using System.Threading.Tasks;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Application.Features.Receiving.PlacementTasks;

namespace PianoBeauty.Application.Features.Receiving.Queries;

/// <summary>
/// Loads one warehouse-placement task with all of its placement items
/// (FE6.1 / UC-58A).
/// </summary>
public record GetWarehousePlacementTaskByIdQuery(long PlacementTaskId)
    : IRequest<Result<WarehousePlacementTaskDto>>;

public sealed class GetWarehousePlacementTaskByIdQueryHandler
    : IRequestHandler<GetWarehousePlacementTaskByIdQuery, Result<WarehousePlacementTaskDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly IUserRepository _users;
    private readonly ICurrentUserService _currentUser;

    public GetWarehousePlacementTaskByIdQueryHandler(
        IUnitOfWork uow,
        IUserRepository users,
        ICurrentUserService currentUser)
    {
        _uow = uow;
        _users = users;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Lấy chi tiết một phiếu xếp kho kèm các mục xếp kho theo UC-58A.
    ///   - Rule: Business Owner (và ADMIN) xem được mọi phiếu.
    ///   - Rule: Warehouse Staff chỉ xem được phiếu được giao cho chính mình → 403 nếu khác.
    /// Trả 200 + DTO khi thành công, 401 khi chưa đăng nhập, 403 khi không được phép xem,
    /// 404 khi không tìm thấy phiếu.
    /// </summary>
    /// <param name="request">Query chứa id phiếu xếp kho.</param>
    /// <param name="cancellationToken">Token hủy từ pipeline.</param>
    /// <returns>Result&lt;WarehousePlacementTaskDto&gt; mô tả phiếu và từng mục xếp kho.</returns>
    public async Task<Result<WarehousePlacementTaskDto>> Handle(
        GetWarehousePlacementTaskByIdQuery request,
        CancellationToken cancellationToken = default)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
        {
            return Result<WarehousePlacementTaskDto>.Failure("Chưa đăng nhập", 401);
        }

        var task = await _uow.WarehousePlacementTasks.GetByIdAsync(
            request.PlacementTaskId, cancellationToken);
        if (task is null)
        {
            return Result<WarehousePlacementTaskDto>.Failure("Không tìm thấy phiếu xếp kho", 404);
        }

        var actor = await _users.GetByIdAsync(_currentUser.UserId.Value, cancellationToken);
        if (actor is null)
        {
            return Result<WarehousePlacementTaskDto>.Failure("Không tìm thấy người dùng hiện tại", 401);
        }

        if (!WarehousePlacementTaskMapping.IsManagerRole(actor.Role?.RoleCode)
            && task.AssignedToUserId != actor.UserId)
        {
            return Result<WarehousePlacementTaskDto>.Failure(
                "Bạn không được phép xem phiếu xếp kho này", 403);
        }

        return Result<WarehousePlacementTaskDto>.Success(
            WarehousePlacementTaskMapping.ToDto(task));
    }
}
