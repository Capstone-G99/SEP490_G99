using System;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Application.Features.Receiving.PlacementTasks;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Commands;

/// <summary>
/// Confirms that one instrument of a placement task has been physically placed
/// in its snapshotted target location (FE6.1 / UC-58A).
/// </summary>
public record CompleteWarehousePlacementTaskItemCommand(
    long PlacementTaskId,
    long PlacementTaskItemId,
    string? Note = null) : IRequest<Result<WarehousePlacementTaskDto>>;

public sealed class CompleteWarehousePlacementTaskItemCommandHandler
    : IRequestHandler<CompleteWarehousePlacementTaskItemCommand, Result<WarehousePlacementTaskDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public CompleteWarehousePlacementTaskItemCommandHandler(
        IUnitOfWork uow,
        ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Xác nhận một đàn đã được xếp vào vị trí đích theo UC-58A trong specs/features.md.
    ///   - Rule: Chỉ nhân viên được chỉ định mới được xác nhận → 403 nếu là người khác.
    ///   - Rule: Item phải thuộc đúng phiếu → 404 nếu không tìm thấy.
    ///   - Rule: Chuyển <c>Pending</c> → <c>Completed</c>; ghi nhận người xác nhận và thời điểm.
    ///   - Rule: Idempotent — xác nhận lại item đã Completed trả 200 và giữ nguyên dữ liệu cũ.
    ///   - Rule: Không được xác nhận item của phiếu đã Completed → 409.
    /// Trả 200 + DTO khi thành công, 401 khi chưa đăng nhập, 403 khi không phải người được giao,
    /// 404 khi thiếu phiếu/item, 409 khi trạng thái không hợp lệ.
    /// </summary>
    /// <param name="request">Command chứa id phiếu, id item và ghi chú tuỳ chọn.</param>
    /// <param name="cancellationToken">Token hủy từ pipeline.</param>
    /// <returns>Result&lt;WarehousePlacementTaskDto&gt; mô tả phiếu sau khi xác nhận item.</returns>
    public async Task<Result<WarehousePlacementTaskDto>> Handle(
        CompleteWarehousePlacementTaskItemCommand request,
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

        var item = task.Items.FirstOrDefault(
            i => i.WarehousePlacementTaskItemId == request.PlacementTaskItemId);
        if (item is null)
        {
            return Result<WarehousePlacementTaskDto>.Failure(
                "Không tìm thấy mục xếp kho trong phiếu này", 404);
        }

        if (task.Status == WarehousePlacementTaskMapping.StatusCompleted)
        {
            return Result<WarehousePlacementTaskDto>.Failure(
                "Phiếu xếp kho đã hoàn thành, không thể xác nhận thêm", 409);
        }

        // Idempotent: item đã Completed thì trả về trạng thái hiện tại.
        if (item.Status == WarehousePlacementTaskMapping.ItemStatusCompleted)
        {
            return await BuildSuccessAsync(task, cancellationToken);
        }

        var now = DateTime.UtcNow;
        item.Status = WarehousePlacementTaskMapping.ItemStatusCompleted;
        item.CompletedByUserId = _currentUser.UserId.Value;
        item.CompletedAt = now;
        item.Note = request.Note?.Trim() ?? item.Note;
        item.UpdatedAt = now;

        await _uow.WarehousePlacementTasks.UpdateItemAsync(item, cancellationToken);

        return await BuildSuccessAsync(task, cancellationToken);
    }

    private async Task<Result<WarehousePlacementTaskDto>> BuildSuccessAsync(
        WarehousePlacementTask task,
        CancellationToken cancellationToken)
    {
        var hydrated = await _uow.WarehousePlacementTasks.GetByIdAsync(
            task.WarehousePlacementTaskId, cancellationToken) ?? task;

        return Result<WarehousePlacementTaskDto>.Success(
            WarehousePlacementTaskMapping.ToDto(hydrated));
    }
}

public sealed class CompleteWarehousePlacementTaskItemCommandValidator
    : AbstractValidator<CompleteWarehousePlacementTaskItemCommand>
{
    public CompleteWarehousePlacementTaskItemCommandValidator()
    {
        RuleFor(x => x.PlacementTaskId)
            .GreaterThan(0).WithMessage("ID phiếu xếp kho không hợp lệ");

        RuleFor(x => x.PlacementTaskItemId)
            .GreaterThan(0).WithMessage("ID mục xếp kho không hợp lệ");

        RuleFor(x => x.Note)
            .MaximumLength(500).WithMessage("Ghi chú không được vượt quá 500 ký tự");
    }
}
