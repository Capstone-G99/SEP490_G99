using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Application.Features.Receiving.PlacementTasks;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Commands;

/// <summary>
/// Creates and assigns a warehouse-placement task for one receiving record
/// (FE6.1 / UC-58A).
/// </summary>
public record CreateWarehousePlacementTaskCommand(
    long ReceivingRecordId,
    CreateWarehousePlacementTaskDto Dto) : IRequest<Result<WarehousePlacementTaskDto>>;

public sealed class CreateWarehousePlacementTaskCommandHandler
    : IRequestHandler<CreateWarehousePlacementTaskCommand, Result<WarehousePlacementTaskDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly IUserRepository _users;
    private readonly ICurrentUserService _currentUser;

    public CreateWarehousePlacementTaskCommandHandler(
        IUnitOfWork uow,
        IUserRepository users,
        ICurrentUserService currentUser)
    {
        _uow = uow;
        _users = users;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Tạo phiếu xếp kho cho 1 phiếu nhập theo UC-58A trong specs/features.md.
    ///   - Rule: Chỉ Business Owner (hoặc ADMIN) được tạo phiếu xếp kho → 403 nếu sai role.
    ///   - Rule: Phiếu nhập phải tồn tại → 404.
    ///   - Rule: Phiếu nhập phải có ít nhất một dòng nhạc cụ → 400.
    ///   - Rule: Mọi dòng nhạc cụ phải có vị trí đích hợp lệ (active, LocationType = INSTRUMENT) → 400.
    ///   - Rule: Nhân viên được giao phải đang hoạt động và có role WAREHOUSE_STAFF (hoặc legacy STAFF) → 400.
    ///   - Rule: Mỗi phiếu nhập chỉ được có tối đa một phiếu xếp kho chưa Completed → 409.
    ///   - Rule: Client không được gửi danh sách item; backend tự sinh item từ receiving aggregate
    ///     và snapshot vị trí đích tại thời điểm tạo.
    ///   - Rule: Sinh <c>TaskCode</c> server-side theo format <c>WPT-yyyyMMdd-NNNN</c>.
    /// Trả 201 + DTO khi thành công, 401 khi chưa đăng nhập, 403 khi sai role,
    /// 404 khi thiếu phiếu nhập, 400 khi dữ liệu không hợp lệ, 409 khi trùng phiếu đang mở.
    /// </summary>
    /// <param name="request">Command chứa id phiếu nhập + nhân viên được giao + ghi chú.</param>
    /// <param name="cancellationToken">Token hủy từ pipeline.</param>
    /// <returns>Result&lt;WarehousePlacementTaskDto&gt; mô tả phiếu vừa tạo.</returns>
    public async Task<Result<WarehousePlacementTaskDto>> Handle(
        CreateWarehousePlacementTaskCommand request,
        CancellationToken cancellationToken = default)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
        {
            return Result<WarehousePlacementTaskDto>.Failure("Chưa đăng nhập", 401);
        }

        // Role check phải đọc từ database: không tin role do frontend gửi lên.
        var actor = await _users.GetByIdAsync(_currentUser.UserId.Value, cancellationToken);
        if (actor is null)
        {
            return Result<WarehousePlacementTaskDto>.Failure("Không tìm thấy người dùng hiện tại", 401);
        }

        if (!WarehousePlacementTaskMapping.IsManagerRole(actor.Role?.RoleCode))
        {
            return Result<WarehousePlacementTaskDto>.Failure(
                "Chỉ Business Owner mới được tạo phiếu xếp kho", 403);
        }

        var record = await _uow.ReceivingRecords.GetByIdWithDetailsAsync(
            request.ReceivingRecordId, cancellationToken);
        if (record is null)
        {
            return Result<WarehousePlacementTaskDto>.Failure("Không tìm thấy phiếu nhập", 404);
        }

        if (record.Instruments.Count == 0)
        {
            return Result<WarehousePlacementTaskDto>.Failure(
                "Phiếu nhập chưa có nhạc cụ nào để sắp xếp", 400);
        }

        // Phiếu đã hoàn tất hoặc đã hủy thì không thể tạo phiếu xếp kho nữa.
        if (record.Status == ReceivingRecordStatus.Completed
            || record.Status == ReceivingRecordStatus.Cancelled
            || record.Status == ReceivingRecordStatus.Discrepancy)
        {
            return Result<WarehousePlacementTaskDto>.Failure(
                "Phiếu nhập đã kết thúc, không thể tạo phiếu xếp kho", 409);
        }

        // Phiếu phải ở trạng thái "Chờ xếp kho": Owner đã xác nhận đủ số lượng
        // thực tế và đã xếp kho thủ công (chọn vị trí đích cho mọi dàn).
        if (!ReceivingRecordStatus.IsPendingPlacement(record.Status))
        {
            return Result<WarehousePlacementTaskDto>.Failure(
                "Phiếu nhập phải ở trạng thái \"Chờ xếp kho\" trước khi gửi yêu cầu xếp kho. "
                + "Hãy xác nhận đủ số lượng thực tế và chọn vị trí lưu kho cho mọi nhạc cụ trước.", 409);
        }

        var assignee = await _users.GetByIdAsync(request.Dto.AssignedToUserId, cancellationToken);
        if (assignee is null || !assignee.IsActive)
        {
            return Result<WarehousePlacementTaskDto>.Failure(
                "Nhân viên được giao không tồn tại hoặc đã ngừng hoạt động", 400);
        }

        if (!WarehousePlacementTaskMapping.IsAssignableRole(assignee.Role?.RoleCode))
        {
            return Result<WarehousePlacementTaskDto>.Failure(
                "Nhân viên được giao phải là Nhân viên kho (WAREHOUSE_STAFF)", 400);
        }

        // Mọi dòng nhạc cụ phải có vị trí đích hợp lệ trước khi tạo phiếu xếp kho.
        var lines = record.Instruments
            .OrderBy(i => i.ReceivingInstrumentId)
            .ToList();

        var missingLocation = lines.FirstOrDefault(i => !i.LocationId.HasValue);
        if (missingLocation is not null)
        {
            return Result<WarehousePlacementTaskDto>.Failure(
                "Còn nhạc cụ chưa được chọn vị trí đích, không thể tạo phiếu xếp kho", 400);
        }

        var locationIds = lines.Select(i => i.LocationId!.Value).Distinct().ToList();
        var locations = await _uow.WarehouseLocations.GetAllAsync();
        var locationMap = locations
            .Where(l => locationIds.Contains(l.LocationId))
            .ToDictionary(l => l.LocationId);

        foreach (var line in lines)
        {
            var locationId = line.LocationId!.Value;
            var location = line.Location ?? locationMap.GetValueOrDefault(locationId);
            if (location is null)
            {
                return Result<WarehousePlacementTaskDto>.Failure(
                    "Vị trí đích của một nhạc cụ không tồn tại", 400);
            }

            if (!location.IsActive)
            {
                return Result<WarehousePlacementTaskDto>.Failure(
                    $"Vị trí đích '{location.LocationCode}' đã ngừng hoạt động", 400);
            }

            if (!string.Equals(location.LocationType, "INSTRUMENT", StringComparison.OrdinalIgnoreCase))
            {
                return Result<WarehousePlacementTaskDto>.Failure(
                    $"Vị trí đích '{location.LocationCode}' không dành cho nhạc cụ", 400);
            }
        }

        var now = DateTime.UtcNow;

        WarehousePlacementTask? created = null;
        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            // At most one non-completed task per receiving record (UC-58A).
            var existing = await _uow.WarehousePlacementTasks.GetActiveByReceivingRecordIdAsync(
                request.ReceivingRecordId, ct);
            if (existing is not null)
            {
                return;
            }

            // Mã phiếu sinh server-side trong transaction để tránh trùng khi
            // hai phiếu được tạo đồng thời trong cùng ngày UTC.
            var todayCount = await _uow.WarehousePlacementTasks.CountForDateAsync(
                DateOnly.FromDateTime(now), ct);
            var taskCode = $"WPT-{now:yyyyMMdd}-{todayCount + 1:D4}";

            var task = new WarehousePlacementTask
            {
                TaskCode = taskCode,
                ReceivingRecordId = request.ReceivingRecordId,
                AssignedToUserId = assignee.UserId,
                CreatedByUserId = actor.UserId,
                Status = WarehousePlacementTaskMapping.StatusAssigned,
                Notes = request.Dto.Notes?.Trim(),
                CreatedAt = now,
                UpdatedAt = now
            };

            // Items are generated server-side; the client cannot submit arbitrary items.
            task.Items = lines
                .Select(line => new WarehousePlacementTaskItem
                {
                    ReceivingInstrumentId = line.ReceivingInstrumentId,
                    TargetLocationId = line.LocationId!.Value,
                    Status = WarehousePlacementTaskMapping.ItemStatusPending,
                    CreatedAt = now,
                    UpdatedAt = now
                })
                .ToList();

            created = await _uow.WarehousePlacementTasks.AddAsync(task, ct);

            // Phiếu nhập chuyển sang "Đang chuyển vào kho": đàn đang được vận chuyển
            // tới ô đích, CHƯA ghi vào tồn kho. Đàn chỉ được materialize vào
            // Instrument + InventoryTransaction(Receipt) khi nhân viên kho bấm
            // "Hoàn thành" phiếu xếp kho (xem CompleteWarehousePlacementTaskCommand).
            if (!ReceivingRecordStatus.IsInTransit(record.Status)
                && !ReceivingRecordStatus.IsAwaitingWarehouseConfirmation(record.Status))
            {
                record.Status = ReceivingRecordStatus.InTransitToWarehouse;
                record.UpdatedAt = now;
                await _uow.ReceivingRecords.UpdateAsync(record, ct);
            }
        }, cancellationToken);

        if (created is null)
        {
            return Result<WarehousePlacementTaskDto>.Failure(
                "Phiếu nhập này đã có phiếu xếp kho đang thực hiện", 409);
        }

        var hydrated = await _uow.WarehousePlacementTasks.GetByIdAsync(
            created.WarehousePlacementTaskId, cancellationToken) ?? created;

        return Result<WarehousePlacementTaskDto>.Success(
            WarehousePlacementTaskMapping.ToDto(hydrated), 201);
    }
}

public sealed class CreateWarehousePlacementTaskCommandValidator
    : AbstractValidator<CreateWarehousePlacementTaskCommand>
{
    public CreateWarehousePlacementTaskCommandValidator()
    {
        RuleFor(x => x.ReceivingRecordId)
            .GreaterThan(0).WithMessage("ID phiếu nhập không hợp lệ");

        RuleFor(x => x.Dto.AssignedToUserId)
            .GreaterThan(0).WithMessage("ID nhân viên được giao không hợp lệ");

        RuleFor(x => x.Dto.Notes)
            .MaximumLength(1000).WithMessage("Ghi chú không được vượt quá 1000 ký tự");
    }
}
