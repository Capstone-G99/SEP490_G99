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
/// Completes a warehouse-placement task once every placement item is confirmed
/// (FE6.1 / UC-58A): <c>InProgress</c> → <c>Completed</c>.
///
/// Completing the task is the moment the instruments physically enter the
/// warehouse: every not-yet-materialised line is written to
/// <see cref="Instrument"/> plus an append-only
/// <see cref="InventoryTransaction"/>(<c>Receipt</c>) entry, the receiving
/// record moves to <c>AwaitingWarehouseConfirmation</c> and the Business Owner
/// gets the "xác nhận nhập kho thành công" action.
/// </summary>
public record CompleteWarehousePlacementTaskCommand(long PlacementTaskId)
    : IRequest<Result<WarehousePlacementTaskDto>>;

public sealed class CompleteWarehousePlacementTaskCommandHandler
    : IRequestHandler<CompleteWarehousePlacementTaskCommand, Result<WarehousePlacementTaskDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly ICurrentUserService _currentUser;

    public CompleteWarehousePlacementTaskCommandHandler(
        IUnitOfWork uow,
        ICurrentUserService currentUser)
    {
        _uow = uow;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Hoàn thành phiếu xếp kho theo UC-58A trong specs/features.md.
    ///   - Rule: Chỉ nhân viên được chỉ định mới được hoàn thành phiếu → 403 nếu là người khác.
    ///   - Rule: Chỉ hoàn thành được khi **mọi** item đã Completed → 409 nếu còn item Pending.
    ///   - Rule: Idempotent — gọi lại khi phiếu đã Completed trả 200 và giữ nguyên.
    ///   - Rule: Đàn chỉ được ghi vào kho tại thời điểm này (không phải lúc tạo
    ///     phiếu hay lúc xác nhận số lượng): mỗi dòng nhạc cụ chưa có
    ///     <c>MaterialisedInstrumentId</c> sẽ được materialize thành
    ///     <see cref="Instrument"/> + ledger <c>Receipt</c>.
    ///   - Rule: Sau khi đàn vào kho, phiếu nhập chuyển sang
    ///     <c>AwaitingWarehouseConfirmation</c> để Business Owner xác nhận.
    /// Trả 200 + DTO khi thành công, 401 khi chưa đăng nhập, 403 khi không phải người được giao,
    /// 404 khi không tìm thấy phiếu, 409 khi còn item chưa xác nhận.
    /// </summary>
    /// <param name="request">Command chứa id phiếu xếp kho cần hoàn thành.</param>
    /// <param name="cancellationToken">Token hủy từ pipeline.</param>
    /// <returns>Result&lt;WarehousePlacementTaskDto&gt; mô tả phiếu sau khi hoàn thành.</returns>
    public async Task<Result<WarehousePlacementTaskDto>> Handle(
        CompleteWarehousePlacementTaskCommand request,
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

        // Idempotent: đã hoàn thành rồi thì trả về trạng thái hiện tại.
        if (task.Status == WarehousePlacementTaskMapping.StatusCompleted)
        {
            return await BuildSuccessAsync(task, cancellationToken);
        }

        var pendingCount = task.Items.Count(
            i => i.Status != WarehousePlacementTaskMapping.ItemStatusCompleted);
        if (pendingCount > 0)
        {
            return Result<WarehousePlacementTaskDto>.Failure(
                $"Còn {pendingCount} nhạc cụ chưa được xác nhận xếp kho", 409);
        }

        var now = DateTime.UtcNow;

        // Đàn vào kho tại thời điểm này: ghi Instrument + ledger Receipt cho mọi
        // dòng chưa materialize, rồi chuyển phiếu nhập sang "chờ xác nhận nhập kho".
        // Toàn bộ nằm trong một transaction để không có trạng thái nửa vời
        // (đàn đã vào kho nhưng phiếu vẫn "đang chuyển").
        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            var record = task.ReceivingRecord
                ?? await _uow.ReceivingRecords.GetByIdWithDetailsAsync(
                    task.ReceivingRecordId, ct);
            if (record is null)
            {
                return;
            }

            var lines = record.Instruments
                .OrderBy(i => i.ReceivingInstrumentId)
                .ToList();

            // Vị trí đích lấy từ snapshot của phiếu xếp kho: đó là ô mà nhân viên
            // kho thực tế đã xếp đàn vào, không phải giá trị có thể đã bị sửa trên
            // phiếu nhập sau khi tạo phiếu xếp kho.
            var targetLocationOverrides = task.Items
                .Where(i => i.TargetLocationId > 0)
                .GroupBy(i => i.ReceivingInstrumentId)
                .ToDictionary(g => g.Key, g => g.First().TargetLocationId);

            var toMaterialise = lines
                .Where(l => !l.MaterialisedInstrumentId.HasValue)
                .ToList();

            if (toMaterialise.Count > 0)
            {
                var outcome = await ReceivingMaterialisation.MaterialiseAsync(
                    _uow, record, toMaterialise, targetLocationOverrides,
                    _currentUser.UserId.Value, ct);

                await ReceivingSparePartStock.ApplyAsync(_uow, record, ct);

                // Dòng không materialize được (ví dụ đã có Instrument) vẫn phải được
                // đánh dấu để trạng thái "hoàn thành" nhất quán với việc đàn đã vào kho.
                foreach (var line in lines)
                {
                    if (line.MaterialisedInstrumentId.HasValue)
                    {
                        continue;
                    }
                    line.InspectionResult = "Passed";
                    await _uow.ReceivingInstruments.UpdateAsync(line, ct);
                }

                _ = outcome;
            }

            task.Status = WarehousePlacementTaskMapping.StatusCompleted;
            task.CompletedAt = now;
            task.UpdatedAt = now;
            await _uow.WarehousePlacementTasks.UpdateAsync(task, ct);

            record.Status = ReceivingRecordStatus.AwaitingWarehouseConfirmation;
            record.UpdatedAt = now;
            await _uow.ReceivingRecords.UpdateAsync(record, ct);

            await _uow.SaveChangesAsync(ct);
        }, cancellationToken);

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

public sealed class CompleteWarehousePlacementTaskCommandValidator
    : AbstractValidator<CompleteWarehousePlacementTaskCommand>
{
    public CompleteWarehousePlacementTaskCommandValidator()
    {
        RuleFor(x => x.PlacementTaskId)
            .GreaterThan(0).WithMessage("ID phiếu xếp kho không hợp lệ");
    }
}
