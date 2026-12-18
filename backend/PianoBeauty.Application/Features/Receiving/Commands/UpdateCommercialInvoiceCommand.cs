using MediatR;
using Mapster;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public sealed record UpdateCommercialInvoiceCommand(string Id, UpdateInvoiceDto Input) : IRequest<Result<CommercialInvoiceDto>>;

public sealed class UpdateCommercialInvoiceCommandHandler(IInboundDocumentRepository store)
    : IRequestHandler<UpdateCommercialInvoiceCommand, Result<CommercialInvoiceDto>>
{
    public async Task<Result<CommercialInvoiceDto>> Handle(UpdateCommercialInvoiceCommand request, CancellationToken ct)
    {
        var dto = request.Input;
        var invoice = await store.FindInvoiceAsync(request.Id, ct);
        if (invoice == null)
        {
            return Result<CommercialInvoiceDto>.Failure("Không tìm thấy hóa đơn", 404);
        }

        if (string.Equals(invoice.Status, "Cancelled", StringComparison.OrdinalIgnoreCase)
                    && ((!string.IsNullOrWhiteSpace(dto.Status) && !string.Equals(dto.Status, "Cancelled", StringComparison.OrdinalIgnoreCase))
                        || (!string.IsNullOrWhiteSpace(dto.ContractStatus) && !string.Equals(dto.ContractStatus, "Cancelled", StringComparison.OrdinalIgnoreCase))))
        {
            return Result<CommercialInvoiceDto>.Failure("Invoice đã bị hủy. Vui lòng import lại Invoice để đối chiếu.", 409);
        }
        if (!string.IsNullOrWhiteSpace(dto.Status))
        {
            invoice.Status = dto.Status;
        }

        if (dto.FinalTotalAmount.HasValue)
        {
            invoice.FinalTotalAmount = dto.FinalTotalAmount.Value;
        }

        if (dto.ShortageResolution != null)
        {
            invoice.ShortageResolution = dto.ShortageResolution;
        }

        if (dto.ShortageDeductedAmount.HasValue)
        {
            invoice.ShortageDeductedAmount = dto.ShortageDeductedAmount.Value;
        }

        if (dto.ExchangeRate.HasValue)
        {
            invoice.ExchangeRate = dto.ExchangeRate.Value;
        }

        if (dto.ReceivingRecordId.HasValue)
        {
            invoice.ReceivingRecordId = dto.ReceivingRecordId.Value;
        }

        if (!string.IsNullOrWhiteSpace(dto.ReceivingCode))
        {
            invoice.ReceivingCode = dto.ReceivingCode;
        }

        if (dto.CompensationStatus != null)
        {
            invoice.CompensationStatus = dto.CompensationStatus;
        }

        if (dto.CompensationNote != null)
        {
            invoice.CompensationNote = dto.CompensationNote;
        }

        if (dto.ReceivingRecordJson != null)
        {
            invoice.ReceivingRecordJson = dto.ReceivingRecordJson;
        }

        if (dto.PaymentNoteJson != null)
        {
            invoice.PaymentNoteJson = dto.PaymentNoteJson;
        }

        invoice.UpdatedAt = DateTime.UtcNow;


        var contractStatus = !string.IsNullOrWhiteSpace(dto.ContractStatus) ? dto.ContractStatus
            : (dto.Status == "WaitingDelivery" ? "InvoiceConfirmed" : dto.Status);
        async Task<SalesContract?> GetContractAsync() => invoice.ContractId.HasValue
            ? await store.GetContractByIdAsync(invoice.ContractId.Value, ct)
            : await store.GetContractByNumberAsync(invoice.ContractNo, ct);
        if (!string.IsNullOrWhiteSpace(contractStatus))
        {
            var contract = await GetContractAsync();
            if (contract != null)
            {
                contract.Status = contractStatus;
                contract.UpdatedAt = DateTime.UtcNow;
            }
        }

        if (!string.IsNullOrWhiteSpace(invoice.ReceivingCode))
        {
            try
            {
                var existingRec = await store.FindReceiptByCodeAsync(invoice.ReceivingCode, ct);
                var sourceContract = await GetContractAsync();
                var supplierId = await store.FindSupplierIdAsync(invoice.SellerName, ct);
                var portOfLoading = invoice.PortOfLoading ?? sourceContract?.PortOfLoading;
                var portOfDischarge = invoice.PortOfDischarge ?? sourceContract?.PortOfDischarge;
                var containerName = sourceContract?.ContainerInfo;

                if (existingRec == null)
                {
                    // Phiếu nhập phát sinh từ hóa đơn thương mại được tạo qua
                    // ReceivingController (UC-57) với trạng thái "Draft" rồi đi qua
                    // luồng "Chờ xếp kho" → "Đang chuyển vào kho" → "Chờ xác nhận
                    // nhập kho" → "Hoàn tất". Ở đây chỉ tạo bản ghi dự phòng khi
                    // hóa đơn được gắn mã phiếu mà chưa có bản ghi nào; KHÔNG đặt
                    // "Completed" vì sẽ phá vỡ vòng đời xếp kho (UC-58A).
                    var newRec = new ReceivingRecord
                    {
                        ReceivingCode = invoice.ReceivingCode,
                        SupplierId = supplierId,
                        InvoiceNo = invoice.InvoiceNo,
                        ContractNo = invoice.ContractNo,
                        Notes = invoice.CompensationNote ?? $"Phiếu nhập kho cho hóa đơn {invoice.InvoiceNo}",
                        Status = "Draft",
                        CreatedBy = 1,
                        ReceivedDate = DateTime.UtcNow,
                        CreatedAt = DateTime.UtcNow,
                        UpdatedAt = DateTime.UtcNow,
                        CifTotal = invoice.FinalTotalAmount ?? invoice.TotalAmount,
                        PortOfLoading = portOfLoading,
                        PortOfDischarge = portOfDischarge,
                        ContainerName = containerName
                    };
                    store.AddReceipt(newRec);
                }
                else
                {
                    // Không ghi đè Status của phiếu nhập đang chạy: vòng đời
                    // Draft → PendingPlacement → InTransitToWarehouse →
                    // AwaitingWarehouseConfirmation → Completed do nghiệp vụ quyết định.
                    existingRec.CifTotal = invoice.FinalTotalAmount ?? invoice.TotalAmount;
                    existingRec.SupplierId = supplierId ?? existingRec.SupplierId;
                    existingRec.PortOfLoading = portOfLoading ?? existingRec.PortOfLoading;
                    existingRec.PortOfDischarge = portOfDischarge ?? existingRec.PortOfDischarge;
                    existingRec.ContainerName = containerName ?? existingRec.ContainerName;
                    existingRec.UpdatedAt = DateTime.UtcNow;
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                Console.WriteLine($"[UpdateCommercialInvoice] Warning syncing receiving record: {ex.Message}");
            }
        }


        await store.SaveAsync(ct);
        return Result<CommercialInvoiceDto>.Success(invoice.Adapt<CommercialInvoiceDto>());
    }
}
