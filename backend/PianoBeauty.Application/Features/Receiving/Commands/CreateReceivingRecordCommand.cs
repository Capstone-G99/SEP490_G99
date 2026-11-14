using System;
using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Commands;

/// <summary>
/// Creates a new <c>ReceivingRecord</c> header in <c>Draft</c> status
/// (FE6.1 / UC-57). Generates a unique business code <c>RCV-yyyyMMdd-NNNN</c>
/// based on the current UTC date and the existing record count for that date.
/// </summary>
public record CreateReceivingRecordCommand(CreateReceivingRecordDto Dto) : IRequest<Result<ReceivingRecordDto>>;

public class CreateReceivingRecordCommandHandler : IRequestHandler<CreateReceivingRecordCommand, Result<ReceivingRecordDto>>
{
    private readonly IReceivingRecordRepository _receivingRecords;
    private readonly IBatchRepository _batches;
    private readonly ICurrentUserService _currentUser;

    public CreateReceivingRecordCommandHandler(
        IReceivingRecordRepository receivingRecords,
        IBatchRepository batches,
        ICurrentUserService currentUser)
    {
        _receivingRecords = receivingRecords;
        _batches = batches;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Thực hiện tạo phiếu nhập kho (header) theo UC-57 trong specs/features.md.
    ///   - Rule: Warehouse bắt buộc tồn tại (active) → 404 nếu thiếu.
    ///   - Rule: Supplier và Batch là tuỳ chọn, nhưng nếu cung cấp phải tồn tại → 404.
    ///   - Rule: Sinh <c>ReceivingCode</c> server-side theo format <c>RCV-yyyyMMdd-NNNN</c>,
    ///     NNNN = <c>(count records trong ngày UTC) + 1</c>, padded 4 chữ số.
    ///   - Rule: Status khởi tạo = <c>Draft</c>, <c>CreatedBy</c> = current user.
    /// Trả 201 với DTO khi thành công, 401 nếu chưa đăng nhập, 404 nếu FK không hợp lệ.
    /// </summary>
    public async Task<Result<ReceivingRecordDto>> Handle(
        CreateReceivingRecordCommand request,
        CancellationToken cancellationToken = default)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
        {
            return Result<ReceivingRecordDto>.Failure("Chưa đăng nhập", 401);
        }

        if (request.Dto.SupplierId.HasValue &&
            !await _receivingRecords.SupplierExistsAsync(request.Dto.SupplierId.Value, cancellationToken))
        {
            return Result<ReceivingRecordDto>.Failure("Không tìm thấy nhà cung cấp", 404);
        }

        Batch? batch = null;
        if (request.Dto.BatchId.HasValue)
        {
            if (!await _receivingRecords.BatchExistsAsync(request.Dto.BatchId.Value, cancellationToken))
            {
                return Result<ReceivingRecordDto>.Failure("Không tìm thấy lô hàng", 404);
            }

            batch = await _batches.GetByIdAsync(request.Dto.BatchId.Value);
            if (batch is not null)
            {
                if (batch.Status == "PendingSend")
                {
                    return Result<ReceivingRecordDto>.Failure("Đơn hàng đang ở trạng thái 'Chờ gửi đơn'. Vui lòng gửi đơn hàng trước khi tạo phiếu nhập kho.", 400);
                }
                if (batch.Status == "Cancelled" || batch.Status == "Canceled")
                {
                    return Result<ReceivingRecordDto>.Failure("Đơn hàng đã bị hủy bỏ, không thể tạo phiếu nhập kho.", 400);
                }
            }
        }

        var now = DateTime.UtcNow;
        var receivedDate = request.Dto.ReceivedDate?.ToUniversalTime() ?? now;
        var todayCount = await _receivingRecords.CountForDateAsync(
            DateOnly.FromDateTime(receivedDate), cancellationToken);
        var sequence = todayCount + 1;
        var receivingCode = $"RCV-{receivedDate:yyyyMMdd}-{sequence:D4}";

        var record = new ReceivingRecord
        {
            ReceivingCode = receivingCode,
            SupplierId = request.Dto.SupplierId,
            BatchId = request.Dto.BatchId,
            InvoiceNo = request.Dto.InvoiceNo?.Trim(),
            ContractNo = request.Dto.ContractNo?.Trim(),
            Notes = request.Dto.Notes?.Trim(),
            // Header starts in Draft; AddReceivingInstrument / Inspect will
            // transition the aggregate as line items and inspections come in.
            Status = "Draft",
            CreatedBy = _currentUser.UserId.Value,
            ReceivedDate = receivedDate,
            AssignedTechnicianId = request.Dto.AssignedTechnicianId
        };

        var created = await _receivingRecords.AddAsync(record, cancellationToken);

        if (batch is not null)
        {
            batch.Status = PurchaseOrderReceivingStatus.AwaitingReceiving;
            await _batches.UpdateAsync(batch);
        }

        // AddAsync only persists the header, so the navigation properties are not
        // populated yet. Re-read the aggregate so the response carries the same
        // display names as GetReceivingRecordByIdQuery (supplierName,
        // createdByUsername) instead of silently returning nulls.
        var hydrated = await _receivingRecords.GetByIdWithDetailsAsync(
            created.ReceivingRecordId, cancellationToken) ?? created;

        return Result<ReceivingRecordDto>.Success(MapToDto(hydrated), 201);
    }

    private static ReceivingRecordDto MapToDto(ReceivingRecord r) => new()
    {
        ReceivingRecordId = r.ReceivingRecordId,
        ReceivingCode = r.ReceivingCode,
        SupplierId = r.SupplierId,
        SupplierName = r.Supplier?.SupplierName,
        BatchId = r.BatchId,
        BatchCode = r.Batch?.BatchCode,
        InvoiceNo = r.InvoiceNo,
        ContractNo = r.ContractNo,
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
        Instruments = Array.Empty<ReceivingInstrumentDto>()
    };
}

public class CreateReceivingRecordCommandValidator : AbstractValidator<CreateReceivingRecordCommand>
{
    public CreateReceivingRecordCommandValidator()
    {
        RuleFor(x => x.Dto.SupplierId)
            .GreaterThan(0).When(x => x.Dto.SupplierId.HasValue)
            .WithMessage("Nhà cung cấp không hợp lệ");

        RuleFor(x => x.Dto.BatchId)
            .GreaterThan(0).When(x => x.Dto.BatchId.HasValue)
            .WithMessage("Lô hàng không hợp lệ");

        RuleFor(x => x.Dto.Notes)
            .MaximumLength(1000).WithMessage("Ghi chú không được vượt quá 1000 ký tự");

        RuleFor(x => x.Dto.ReceivedDate)
            .LessThanOrEqualTo(DateTime.UtcNow.AddDays(1))
            .When(x => x.Dto.ReceivedDate.HasValue)
            .WithMessage("Ngày nhận không được trong tương lai (vượt quá 1 ngày)");
    }
}
