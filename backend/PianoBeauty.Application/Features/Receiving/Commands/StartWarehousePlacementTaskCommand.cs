using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using FluentValidation;
using MediatR;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Application.Features.Receiving.PlacementTasks;

namespace PianoBeauty.Application.Features.Receiving.Commands;

/// <summary>
/// Starts the assigned Warehouse Staff member on a placement task
/// (FE6.1 / UC-58A): <c>Assigned</c> → <c>InProgress</c>.
/// </summary>
public record StartWarehousePlacementTaskCommand(long PlacementTaskId)
    : IRequest<Result<WarehousePlacementTaskDto>>;

public sealed class StartWarehousePlacementTaskCommandHandler
    : IRequestHandler<StartWarehousePlacementTaskCommand, Result<WarehousePlacementTaskDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public StartWarehousePlacementTaskCommandHandler(
        IUnitOfWork uow,
        ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Bắt đầu phiếu xếp kho theo UC-58A trong specs/features.md.
    ///   - Rule: Chỉ nhân viên được chỉ định mới được bắt đầu phiếu → 403 nếu là người khác.
    ///   - Rule: Chuyển <c>Assigned</c> → <c>InProgress</c>; ghi nhận <c>StartedAt</c> ở lần đầu.
    ///   - Rule: Idempotent — gọi lại khi phiếu đã <c>InProgress</c> hoặc <c>Completed</c> trả 200 và giữ nguyên.
    ///   - Rule: Không được bắt đầu phiếu đã hoàn thành → 409.
    /// Trả 200 + DTO khi thành công, 401 khi chưa đăng nhập, 403 khi không phải người được giao,
    /// 404 khi không tìm thấy phiếu, 409 khi trạng thái không hợp lệ.
    /// </summary>
    /// <param name="request">Command chứa id phiếu xếp kho cần bắt đầu.</param>
    /// <param name="cancellationToken">Token hủy từ pipeline.</param>
    /// <returns>Result&lt;WarehousePlacementTaskDto&gt; mô tả phiếu sau khi bắt đầu.</returns>
    public async Task<Result<WarehousePlacementTaskDto>> Handle(
        StartWarehousePlacementTaskCommand request,
        CancellationToken cancellationToken = default)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
        {
            return Result<WarehousePlacementTaskDto>.Failure("Chưa đăng nhập", 401);
        }

        var task = await _uow.WarehousePlacementTasks.GetByIdForUpdateAsync(
            request.PlacementTaskId, cancellationToken);
        if (task is null)
        {
            return Result<WarehousePlacementTaskDto>.Failure("Không tìm thấy phiếu xếp kho", 404);
        }

        if (task.AssignedToUserId != _currentUser.UserId.Value)
        {
            return Result<WarehousePlacementTaskDto>.Failure(
                "Chỉ nhân viên được phân công mới được thao tác phiếu xếp kho này", 403);
        }

        // Idempotent: đã bắt đầu rồi thì trả về trạng thái hiện tại.
        if (task.Status == WarehousePlacementTaskMapping.StatusInProgress ||
            task.Status == WarehousePlacementTaskMapping.StatusCompleted)
        {
            return await BuildSuccessAsync(task, cancellationToken);
        }

        var now = DateTime.UtcNow;
        task.Status = WarehousePlacementTaskMapping.StatusInProgress;
        task.StartedAt ??= now;
        task.UpdatedAt = now;

        await _uow.WarehousePlacementTasks.UpdateAsync(task, cancellationToken);

        return await BuildSuccessAsync(task, cancellationToken);
    }

    private async Task<Result<WarehousePlacementTaskDto>> BuildSuccessAsync(
        Domain.Entities.WarehousePlacementTask task,
        CancellationToken cancellationToken)
    {
        var hydrated = await _uow.WarehousePlacementTasks.GetByIdAsync(
            task.WarehousePlacementTaskId, cancellationToken) ?? task;

        return Result<WarehousePlacementTaskDto>.Success(
            WarehousePlacementTaskMapping.ToDto(hydrated));
    }
}

public sealed class StartWarehousePlacementTaskCommandValidator
    : AbstractValidator<StartWarehousePlacementTaskCommand>
{
    public StartWarehousePlacementTaskCommandValidator()
    {
        RuleFor(x => x.PlacementTaskId)
            .GreaterThan(0).WithMessage("ID phiếu xếp kho không hợp lệ");
    }
}
