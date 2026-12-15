using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Application.Features.Receiving.Queries;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public record ConfirmReceivingQuantityCommand(long ReceivingRecordId)
    : IRequest<Result<ReceivingRecordDto>>;

public sealed class ConfirmReceivingQuantityCommandHandler
    : IRequestHandler<ConfirmReceivingQuantityCommand, Result<ReceivingRecordDto>>
{
    private readonly IReceivingRecordRepository _records;
    private readonly ISender _sender;

    public ConfirmReceivingQuantityCommandHandler(IReceivingRecordRepository records, ISender sender)
    {
        _records = records;
        _sender = sender;
    }

    public async Task<Result<ReceivingRecordDto>> Handle(
        ConfirmReceivingQuantityCommand request,
        CancellationToken cancellationToken)
    {
        var record = await _records.GetByIdWithDetailsAsync(request.ReceivingRecordId, cancellationToken);
        if (record is null)
            return Result<ReceivingRecordDto>.Failure("Không tìm thấy phiếu nhập", 404);

        var comparisons = GetReceivingRecordByIdQueryHandler.BuildQuantityComparisons(record);
        // Phiếu nhập phát sinh từ hóa đơn thương mại không gắn PO (Batch) nên
        // không có bảng so sánh số lượng — khi đó chỉ cần đủ sản phẩm thực nhận.
        if (comparisons.Any(item => item.BatchItemId.HasValue && item.Difference < 0))
            return Result<ReceivingRecordDto>.Failure(
                "Chỉ có thể hoàn tất nhập kho khi mọi sản phẩm trong PO đạt đủ hoặc vượt số lượng", 409);

        if (record.Instruments.Count == 0)
            return Result<ReceivingRecordDto>.Failure("Phiếu nhập chưa có sản phẩm thực nhận", 400);

        // Owner đã xác nhận đủ số lượng thực tế → phiếu chuyển sang "Chờ xếp kho"
        // (PendingPlacement). Đàn CHƯA được ghi vào kho; đàn sẽ vào kho khi nhân
        // viên kho hoàn thành phiếu xếp kho (CompleteWarehousePlacementTaskCommand)
        // và Owner xác nhận nhập kho thành công.
        return await _sender.Send(new InspectReceivingRecordCommand(
            request.ReceivingRecordId,
            new InspectReceivingRecordDto
            {
                Result = "Passed",
                Notes = "Tổng số lượng thực nhận đã đáp ứng đủ số lượng PO (chờ xếp kho).",
                SkipMaterialisation = true,
                LineResults = record.Instruments.Select(line => new ReceivingLineInspectionItemDto
                {
                    ReceivingInstrumentId = line.ReceivingInstrumentId,
                    Result = "Passed"
                }).ToList()
            }), cancellationToken);
    }
}
