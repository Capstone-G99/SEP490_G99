using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Queries;

public record ValidateReceivingSerialsQuery(
    long ReceivingRecordId,
    ValidateReceivingSerialsDto Dto) : IRequest<Result<ValidateReceivingSerialsResultDto>>;

public class ValidateReceivingSerialsQueryHandler
    : IRequestHandler<ValidateReceivingSerialsQuery, Result<ValidateReceivingSerialsResultDto>>
{
    private readonly IUnitOfWork _uow;

    public ValidateReceivingSerialsQueryHandler(IUnitOfWork uow)
    {
        _uow = uow;
    }

    public async Task<Result<ValidateReceivingSerialsResultDto>> Handle(
        ValidateReceivingSerialsQuery request,
        CancellationToken cancellationToken)
    {
        var rawSerials = request.Dto.SerialNumbers ?? new List<string>();
        var cleanSerials = rawSerials
            .Where(s => !string.IsNullOrWhiteSpace(s))
            .Select(s => s.Trim())
            .ToList();

        var result = new ValidateReceivingSerialsResultDto
        {
            IsValid = true
        };

        if (cleanSerials.Count == 0)
        {
            return Result<ValidateReceivingSerialsResultDto>.Success(result);
        }

        // 1. Kiểm tra trùng lặp trong chính danh sách gửi lên
        var duplicateGroups = cleanSerials
            .GroupBy(s => s, StringComparer.OrdinalIgnoreCase)
            .Where(g => g.Count() > 1)
            .ToList();

        foreach (var group in duplicateGroups)
        {
            var dup = group.First();
            result.DuplicatedSerials.Add(dup);
            result.Errors.Add($"Số serial '{dup}' bị trùng lặp trong danh sách sản phẩm.");
        }

        // 2. Chuẩn bị danh sách ID nhạc cụ cần loại trừ (nếu đang chỉnh sửa 1 đợt nhận đã lưu)
        List<long>? excludeInstrumentIds = null;
        if (request.Dto.CurrentEntryId.HasValue)
        {
            var record = await _uow.ReceivingRecords.GetByIdWithDetailsAsync(
                request.ReceivingRecordId, cancellationToken);

            if (record != null)
            {
                var entry = record.QuantityEntries
                    .FirstOrDefault(e => e.ReceivingQuantityEntryId == request.Dto.CurrentEntryId.Value);

                if (entry != null)
                {
                    var isEntryOutside = !entry.BatchItemId.HasValue || (entry.Notes != null && entry.Notes.ToLower().Contains("ngoài po"));
                    var existingInstruments = record.Instruments
                        .Where(i => i.InstrumentTypeId == entry.InstrumentTypeId &&
                                    i.ModelId == entry.ModelId &&
                                    i.InspectionResult == "Pending" &&
                                    (i.Notes != null && i.Notes.Contains($"Container: {entry.ContainerName}")) &&
                                    (isEntryOutside 
                                        ? (i.Notes != null && i.Notes.ToLower().Contains("ngoài po"))
                                        : (i.Notes == null || !i.Notes.ToLower().Contains("ngoài po"))))
                        .Take(entry.Quantity)
                        .ToList();

                    excludeInstrumentIds = existingInstruments.Select(i => i.ReceivingInstrumentId).ToList();
                }
            }
        }

        // 3. Kiểm tra từng số serial xem đã tồn tại trong database chưa
        var distinctSerials = cleanSerials.Distinct(StringComparer.OrdinalIgnoreCase).ToList();
        var existingInventorySerials = await _uow.Instruments.FindExistingSerialNumbersAsync(
            distinctSerials, cancellationToken: cancellationToken);
        var existingReceivingSerials = await _uow.ReceivingInstruments.FindExistingSerialNumbersAsync(
            distinctSerials, excludeInstrumentIds, cancellationToken);
        foreach (var serial in distinctSerials)
        {
            // Kiểm tra trong bảng Instruments (kho đàn)
            var existsInInstruments = existingInventorySerials.Contains(serial);

            if (existsInInstruments)
            {
                result.ExistingSerialsInDb.Add(serial);
                result.Errors.Add($"Số serial '{serial}' đã tồn tại trong kho hàng (database).");
                continue;
            }

            // Kiểm tra trong bảng ReceivingInstruments (các phiếu nhập kho)
            var existsInReceiving = existingReceivingSerials.Contains(serial);

            if (existsInReceiving)
            {
                result.ExistingSerialsInDb.Add(serial);
                result.Errors.Add($"Số serial '{serial}' đã tồn tại trong phiếu nhập kho khác hoặc container khác.");
            }
        }

        result.IsValid = result.Errors.Count == 0;
        return Result<ValidateReceivingSerialsResultDto>.Success(result);
    }
}

