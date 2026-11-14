using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Application.Features.Receiving.PlacementTasks;

namespace PianoBeauty.Application.Features.Receiving.Queries;

/// <summary>
/// Paged, filterable list of warehouse-placement tasks for the
/// "Danh sách phiếu xếp kho" screen (FE6.1 / UC-58A).
/// </summary>
public record GetWarehousePlacementTasksQuery(
    long? ReceivingRecordId = null,
    long? AssignedToUserId = null,
    string? Status = null,
    string? Search = null,
    int Page = 1,
    int PageSize = 20) : IRequest<Result<PagedResult<WarehousePlacementTaskSummaryDto>>>;

public sealed class GetWarehousePlacementTasksQueryHandler
    : IRequestHandler<GetWarehousePlacementTasksQuery, Result<PagedResult<WarehousePlacementTaskSummaryDto>>>
{
    private readonly IUnitOfWork _uow;
    private readonly IUserRepository _users;
    private readonly ICurrentUserService _currentUser;

    public GetWarehousePlacementTasksQueryHandler(
        IUnitOfWork uow,
        IUserRepository users,
        ICurrentUserService currentUser)
    {
        _uow = uow;
        _users = users;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Lấy danh sách phiếu xếp kho theo UC-58A trong specs/features.md.
    ///   - Rule: Business Owner (và ADMIN) xem được toàn bộ phiếu.
    ///   - Rule: Warehouse Staff chỉ xem được các phiếu được giao cho chính mình —
    ///     bộ lọc assignee được ghi đè server-side, không tin tham số từ frontend.
    ///   - Rule: Hỗ trợ lọc theo phiếu nhập, người được giao, trạng thái và tìm kiếm
    ///     theo mã phiếu / mã phiếu nhập / tên nhân viên.
    /// Trả 200 + PagedResult khi thành công, 401 khi chưa đăng nhập.
    /// </summary>
    /// <param name="request">Query chứa các bộ lọc và phân trang.</param>
    /// <param name="cancellationToken">Token hủy từ pipeline.</param>
    /// <returns>Result&lt;PagedResult&lt;WarehousePlacementTaskSummaryDto&gt;&gt; trang dữ liệu phiếu xếp kho.</returns>
    public async Task<Result<PagedResult<WarehousePlacementTaskSummaryDto>>> Handle(
        GetWarehousePlacementTasksQuery request,
        CancellationToken cancellationToken = default)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
        {
            return Result<PagedResult<WarehousePlacementTaskSummaryDto>>.Failure("Chưa đăng nhập", 401);
        }

        var page = request.Page < 1 ? 1 : request.Page;
        var pageSize = request.PageSize < 1 ? 20 : request.PageSize > 100 ? 100 : request.PageSize;

        var actor = await _users.GetByIdAsync(_currentUser.UserId.Value, cancellationToken);
        if (actor is null)
        {
            return Result<PagedResult<WarehousePlacementTaskSummaryDto>>.Failure(
                "Không tìm thấy người dùng hiện tại", 401);
        }

        // Chỉ Business Owner xem được toàn bộ; mọi role khác bị giới hạn theo assignee.
        var assignedToUserId = request.AssignedToUserId;
        if (!WarehousePlacementTaskMapping.IsManagerRole(actor.Role?.RoleCode))
        {
            assignedToUserId = actor.UserId;
        }

        var total = await _uow.WarehousePlacementTasks.CountAsync(
            request.ReceivingRecordId, assignedToUserId, request.Status, request.Search, cancellationToken);

        var tasks = await _uow.WarehousePlacementTasks.GetAllAsync(
            request.ReceivingRecordId, assignedToUserId, request.Status, request.Search,
            page, pageSize, cancellationToken);

        var dtos = tasks.Select(WarehousePlacementTaskMapping.ToSummaryDto).ToList();

        return Result<PagedResult<WarehousePlacementTaskSummaryDto>>.Success(
            new PagedResult<WarehousePlacementTaskSummaryDto>(dtos, total, page, pageSize));
    }
}
