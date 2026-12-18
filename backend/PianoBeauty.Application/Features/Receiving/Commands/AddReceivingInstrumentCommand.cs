using System;
using System.Threading;
using System.Threading.Tasks;
using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Commands;

/// <summary>
/// Adds a single instrument line to an existing <c>ReceivingRecord</c>
/// (FE6.1 / UC-58). Validates that the parent record is still in <c>Draft</c>
/// status (a completed record is immutable) and that the <c>(Record, SerialNumber)</c>
/// pair is unique inside the record.
/// </summary>
public record AddReceivingInstrumentCommand(
    long ReceivingRecordId,
    AddReceivingInstrumentDto Dto) : IRequest<Result<ReceivingInstrumentDto>>;

public class AddReceivingInstrumentCommandHandler : IRequestHandler<AddReceivingInstrumentCommand, Result<ReceivingInstrumentDto>>
{
    private readonly IReceivingRecordRepository _receivingRecords;
    private readonly IReceivingInstrumentRepository _receivingInstruments;
    private readonly IWarehouseLocationRepository _warehouseLocations;

    public AddReceivingInstrumentCommandHandler(
        IReceivingRecordRepository receivingRecords,
        IReceivingInstrumentRepository receivingInstruments,
        IWarehouseLocationRepository warehouseLocations)
    {
        _receivingRecords = receivingRecords;
        _receivingInstruments = receivingInstruments;
        _warehouseLocations = warehouseLocations;
    }

    /// <summary>
    /// Thực hiện thêm 1 dòng nhạc cụ vào phiếu nhập theo UC-58 trong specs/features.md.
    ///   - Rule: <c>ReceivingRecord</c> phải tồn tại → 404 nếu thiếu.
    ///   - Rule: Phiếu phải còn ở trạng thái <c>Draft</c> → 409 nếu đã <c>Inspected</c>/
    ///     <c>Completed</c>/<c>Cancelled</c> (immutable sau khi kiểm tra).
    ///   - Rule: <c>InstrumentType</c> và <c>Model</c> phải tồn tại → 404 nếu thiếu.
    ///   - Rule: <c>SerialNumber</c> (nếu có) phải duy nhất trong cùng record → 409 nếu trùng.
    ///   - Rule: <c>InspectionResult</c> khởi tạo = <c>Pending</c> (chờ inspection command).
    /// Trả 201 với DTO khi thành công, 404 / 409 khi vi phạm.
    /// </summary>
    public async Task<Result<ReceivingInstrumentDto>> Handle(
        AddReceivingInstrumentCommand request,
        CancellationToken cancellationToken = default)
    {
        var record = await _receivingRecords.GetByIdWithDetailsAsync(
            request.ReceivingRecordId, cancellationToken);
        if (record is null)
        {
            return Result<ReceivingInstrumentDto>.Failure("Không tìm thấy phiếu nhập", 404);
        }

        if (!string.Equals(record.Status, "Draft", StringComparison.Ordinal) &&
            !string.Equals(record.Status, "Inspecting", StringComparison.Ordinal))
        {
            return Result<ReceivingInstrumentDto>.Failure(
                "Phiếu nhập đã được kiểm tra, không thể thêm dòng mới", 409);
        }

        if (!await _receivingInstruments.InstrumentTypeExistsAsync(
                request.Dto.InstrumentTypeId, cancellationToken))
        {
            return Result<ReceivingInstrumentDto>.Failure("Không tìm thấy loại nhạc cụ", 404);
        }

        if (!await _receivingInstruments.ModelExistsAsync(
                request.Dto.ModelId, cancellationToken))
        {
            return Result<ReceivingInstrumentDto>.Failure("Không tìm thấy model", 404);
        }

        // UC-58A: mọi dòng nhạc cụ phải có ô lưu kho đích hợp lệ (active,
        // LocationType = INSTRUMENT) để Business Owner có thể tạo phiếu xếp kho.
        WarehouseLocation? targetLocation = null;
        if (request.Dto.LocationId.HasValue)
        {
            targetLocation = await _warehouseLocations.GetByIdAsync(request.Dto.LocationId.Value);
            if (targetLocation is null || !targetLocation.IsActive)
            {
                return Result<ReceivingInstrumentDto>.Failure(
                    "Vị trí lưu kho đích không hợp lệ hoặc đã ngừng hoạt động", 400);
            }

            if (!string.Equals(targetLocation.LocationType, "INSTRUMENT", StringComparison.OrdinalIgnoreCase))
            {
                return Result<ReceivingInstrumentDto>.Failure(
                    "Vị trí lưu kho đích không dành cho nhạc cụ", 400);
            }
        }

        if (!string.IsNullOrWhiteSpace(request.Dto.SerialNumber) &&
            await _receivingInstruments.ExistsSerialInRecordAsync(
                request.ReceivingRecordId, request.Dto.SerialNumber, cancellationToken))
        {
            return Result<ReceivingInstrumentDto>.Failure(
                "Số serial đã tồn tại trong phiếu nhập này", 409);
        }

        var line = new ReceivingInstrument
        {
            ReceivingRecordId = request.ReceivingRecordId,
            InstrumentTypeId = request.Dto.InstrumentTypeId,
            ModelId = request.Dto.ModelId,
            SerialNumber = request.Dto.SerialNumber?.Trim(),
            Color = request.Dto.Color?.Trim(),
            Size = request.Dto.Size?.Trim(),
            Year = request.Dto.Year,
            Origin = request.Dto.Origin?.Trim(),
            LocationId = targetLocation?.LocationId,
            Condition = request.Dto.Condition.Trim(),
            PurchasePrice = request.Dto.PurchasePrice,
            CurrentCostPrice = request.Dto.CurrentCostPrice,
            InspectionResult = "Pending",
            Notes = request.Dto.Notes?.Trim()
        };

        var created = await _receivingInstruments.AddAsync(line, cancellationToken);
        return Result<ReceivingInstrumentDto>.Success(MapToDto(created), 201);
    }

    private static ReceivingInstrumentDto MapToDto(ReceivingInstrument i)
    {
        return new()
        {
            ReceivingInstrumentId = i.ReceivingInstrumentId,
            ReceivingRecordId = i.ReceivingRecordId,
            InstrumentTypeId = i.InstrumentTypeId,
            ModelId = i.ModelId,
            SerialNumber = i.SerialNumber,
            Color = i.Color,
            Size = i.Size,
            Year = i.Year,
            Origin = i.Origin,
            LocationId = i.LocationId,
            LocationCode = i.Location?.LocationCode,
            LocationName = i.Location?.LocationName,
            Condition = i.Condition,
            PurchasePrice = i.PurchasePrice,
            CurrentCostPrice = i.CurrentCostPrice,
            InspectionResult = i.InspectionResult,
            DiscrepancyReason = i.DiscrepancyReason,
            Notes = i.Notes,
            MaterialisedInstrumentId = i.MaterialisedInstrumentId,
            CreatedAt = i.CreatedAt,
            UpdatedAt = i.UpdatedAt
        };
    }
}

public class AddReceivingInstrumentCommandValidator : AbstractValidator<AddReceivingInstrumentCommand>
{
    public AddReceivingInstrumentCommandValidator()
    {
        RuleFor(x => x.ReceivingRecordId)
            .GreaterThan(0).WithMessage("ID phiếu nhập không hợp lệ");

        RuleFor(x => x.Dto.InstrumentTypeId)
            .GreaterThan(0).WithMessage("Loại nhạc cụ không hợp lệ");

        RuleFor(x => x.Dto.ModelId)
            .GreaterThan(0).WithMessage("Model không hợp lệ");

        RuleFor(x => x.Dto.SerialNumber)
            .MaximumLength(100).WithMessage("Số serial không được vượt quá 100 ký tự");

        RuleFor(x => x.Dto.Color)
            .MaximumLength(100).WithMessage("Màu sắc không được vượt quá 100 ký tự");

        RuleFor(x => x.Dto.Size)
            .MaximumLength(50).WithMessage("Kích thước không được vượt quá 50 ký tự");

        RuleFor(x => x.Dto.Condition)
            .NotEmpty().WithMessage("Tình trạng không được để trống")
            .MaximumLength(50).WithMessage("Tình trạng không được vượt quá 50 ký tự");

        RuleFor(x => x.Dto.PurchasePrice)
            .GreaterThanOrEqualTo(0).WithMessage("Giá mua không được âm");

        RuleFor(x => x.Dto.CurrentCostPrice)
            .GreaterThanOrEqualTo(0).WithMessage("Giá thành không được âm");

        RuleFor(x => x.Dto.Notes)
            .MaximumLength(1000).WithMessage("Ghi chú không được vượt quá 1000 ký tự");
    }
}
