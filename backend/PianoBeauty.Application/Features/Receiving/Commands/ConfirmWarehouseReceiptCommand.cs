using System;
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
/// UC-58A — Business Owner confirms that the instruments physically entered the
/// warehouse. The receiving record moves from
/// <c>AwaitingWarehouseConfirmation</c> to <c>Completed</c> and the linked PO
/// batch is closed.
/// </summary>
public record ConfirmWarehouseReceiptCommand(long ReceivingRecordId)
    : IRequest<Result<ReceivingRecordDto>>;

public sealed class ConfirmWarehouseReceiptCommandHandler
    : IRequestHandler<ConfirmWarehouseReceiptCommand, Result<ReceivingRecordDto>>
{
    private readonly IUnitOfWork _uow;
    private readonly IUserRepository _users;
    private readonly ICurrentUserService _currentUser;

    public ConfirmWarehouseReceiptCommandHandler(
        IUnitOfWork uow,
        IUserRepository users,
        ICurrentUserService currentUser)
    {
        _uow = uow;
        _users = users;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Business Owner xác nhận nhập kho thành công (UC-58A).
    ///   - Rule: Chỉ Business Owner / ADMIN được xác nhận → 403 nếu sai role.
    ///   - Rule: Phiếu nhập phải tồn tại → 404.
    ///   - Rule: Phiếu phải đang ở trạng thái "chờ xác nhận nhập kho" → 409 nếu
    ///     chưa tới bước đó (hoặc đã xác nhận rồi — idempotent trả 200).
    ///   - Side-effect: <c>ReceivingRecord.Status = Completed</c> và đóng lô PO
    ///     liên quan qua <see cref="PurchaseOrderReceivingStatus.CompleteAsync"/>.
    /// Trả 200 + DTO phiếu đã cập nhật.
    /// </summary>
    /// <param name="request">Command chứa id phiếu nhập cần xác nhận.</param>
    /// <param name="cancellationToken">Token hủy từ pipeline.</param>
    /// <returns>Result&lt;ReceivingRecordDto&gt; mô tả phiếu sau khi xác nhận.</returns>
    public async Task<Result<ReceivingRecordDto>> Handle(
        ConfirmWarehouseReceiptCommand request,
        CancellationToken cancellationToken = default)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
        {
            return Result<ReceivingRecordDto>.Failure("Chưa đăng nhập", 401);
        }

        // Role check đọc từ database: không tin role do frontend gửi lên.
        var actor = await _users.GetByIdAsync(_currentUser.UserId.Value, cancellationToken);
        if (actor is null)
        {
            return Result<ReceivingRecordDto>.Failure("Không tìm thấy người dùng hiện tại", 401);
        }

        if (!WarehousePlacementTaskMapping.IsManagerRole(actor.Role?.RoleCode))
        {
            return Result<ReceivingRecordDto>.Failure(
                "Chỉ Business Owner mới được xác nhận nhập kho thành công", 403);
        }

        var record = await _uow.ReceivingRecords.GetByIdWithDetailsAsync(
            request.ReceivingRecordId, cancellationToken);
        if (record is null)
        {
            return Result<ReceivingRecordDto>.Failure("Không tìm thấy phiếu nhập", 404);
        }

        // Idempotent: đã xác nhận rồi thì trả về trạng thái hiện tại.
        if (record.Status == ReceivingRecordStatus.Completed)
        {
            return Result<ReceivingRecordDto>.Success(BuildDto(record), 200);
        }

        if (!ReceivingRecordStatus.IsAwaitingWarehouseConfirmation(record.Status))
        {
            return Result<ReceivingRecordDto>.Failure(
                "Phiếu nhập chưa ở trạng thái chờ xác nhận nhập kho", 409);
        }

        var now = DateTime.UtcNow;

        await _uow.ExecuteInTransactionAsync(async ct =>
        {
            record.Status = ReceivingRecordStatus.Completed;
            record.UpdatedAt = now;
            await _uow.ReceivingRecords.UpdateAsync(record, ct);

            await PurchaseOrderReceivingStatus.CompleteAsync(_uow, record);

            await _uow.SaveChangesAsync(ct);
        }, cancellationToken);

        return Result<ReceivingRecordDto>.Success(BuildDto(record), 200);
    }

    private static ReceivingRecordDto BuildDto(ReceivingRecord r)
    {
        return new ReceivingRecordDto
        {
            ReceivingRecordId = r.ReceivingRecordId,
            ReceivingCode = r.ReceivingCode,
            SupplierId = r.SupplierId,
            SupplierName = r.Supplier?.SupplierName,
            BatchId = r.BatchId,
            BatchCode = r.Batch?.BatchCode,
            Notes = r.Notes,
            Status = r.Status,
            CreatedBy = r.CreatedBy,
            CreatedByUsername = r.CreatedByUser?.Username,
            AssignedTechnicianId = r.AssignedTechnicianId,
            AssignedTechnicianName = r.AssignedTechnician?.FullName,
            AssignedTechnicianUsername = r.AssignedTechnician?.Username,
            ReceivedDate = r.ReceivedDate,
            CreatedAt = r.CreatedAt,
            UpdatedAt = r.UpdatedAt,
            Instruments = r.Instruments
                .OrderBy(i => i.ReceivingInstrumentId)
                .Select(i => new ReceivingInstrumentDto
                {
                    ReceivingInstrumentId = i.ReceivingInstrumentId,
                    ReceivingRecordId = i.ReceivingRecordId,
                    InstrumentTypeId = i.InstrumentTypeId,
                    InstrumentTypeName = i.InstrumentType?.TypeName,
                    ModelId = i.ModelId,
                    ModelName = i.Model?.ModelName,
                    SerialNumber = i.SerialNumber,
                    Color = i.Color,
                    Size = i.Size,
                    Condition = i.Condition,
                    PurchasePrice = i.PurchasePrice,
                    IsSurplus = i.MaterialisedInstrument?.IsSurplus ?? false,
                    CurrentCostPrice = i.CurrentCostPrice,
                    InspectionResult = i.InspectionResult,
                    DiscrepancyReason = i.DiscrepancyReason,
                    Notes = i.Notes,
                    MaterialisedInstrumentId = i.MaterialisedInstrumentId,
                    IsRepairable = i.IsRepairable,
                    CreatedAt = i.CreatedAt,
                    UpdatedAt = i.UpdatedAt
                })
                .ToList(),
            QuantityComparisons =
                PianoBeauty.Application.Features.Receiving.Queries.GetReceivingRecordByIdQueryHandler
                    .BuildQuantityComparisons(r),
            BatchItems = r.Batch?.BatchItems
                .OrderBy(bi => bi.BatchItemId)
                .Select(bi => new ReceivingBatchItemDto
                {
                    BatchItemId = bi.BatchItemId,
                    Condition = bi.Condition,
                    InstrumentTypeId = bi.InstrumentTypeId,
                    ModelId = bi.ModelId,
                    InstrumentName = bi.InstrumentName,
                    Quantity = bi.Quantity,
                    ProposedPurchasePrice = bi.ProposedPurchasePrice,
                    SparePartId = bi.SparePartId,
                    SparePartCode = bi.SparePart != null ? bi.SparePart.PartCode : null,
                    IsSparePart = bi.IsSparePart,
                    PackageQuantity = bi.PackageQuantity,
                    QuantityPerPackage = bi.QuantityPerPackage
                })
                .ToList() ?? new List<ReceivingBatchItemDto>()
        };
    }
}

public sealed class ConfirmWarehouseReceiptCommandValidator
    : AbstractValidator<ConfirmWarehouseReceiptCommand>
{
    public ConfirmWarehouseReceiptCommandValidator()
    {
        RuleFor(x => x.ReceivingRecordId)
            .GreaterThan(0).WithMessage("ID phiếu nhập không hợp lệ");
    }
}
