using MediatR;
using Mapster;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public sealed record UpdateInvoiceStatusCommand(string Id, string Status, string? ContractStatus) : IRequest<Result<CommercialInvoiceDto>>;

public sealed class UpdateInvoiceStatusHandler(IInboundDocumentRepository store)
    : IRequestHandler<UpdateInvoiceStatusCommand, Result<CommercialInvoiceDto>>
{
    /// <summary>Update the invoice and linked contract status without posting inventory.</summary>
    public async Task<Result<CommercialInvoiceDto>> Handle(UpdateInvoiceStatusCommand dto, CancellationToken ct)
    {
        var invoice = await store.FindInvoiceAsync(dto.Id, ct);
        if (invoice == null)
        {
            return Result<CommercialInvoiceDto>.Failure("Không tìm thấy hóa đơn", 404);
        }

        if (string.Equals(invoice.Status, "Cancelled", StringComparison.OrdinalIgnoreCase)
                    && !string.Equals(dto.Status, "Cancelled", StringComparison.OrdinalIgnoreCase))
        {
            return Result<CommercialInvoiceDto>.Failure("Invoice đã bị hủy. Vui lòng import lại Invoice để đối chiếu.", 409);
        }
        invoice.Status = dto.Status;
        invoice.UpdatedAt = DateTime.UtcNow;

        // Cascade status to linked Sales Contract
        var contractStatus = !string.IsNullOrWhiteSpace(dto.ContractStatus) ? dto.ContractStatus : (dto.Status == "WaitingDelivery" ? "InvoiceConfirmed" : dto.Status);
        var contract = invoice.ContractId.HasValue
            ? await store.GetContractByIdAsync(invoice.ContractId.Value, ct)
            : await store.GetContractByNumberAsync(invoice.ContractNo, ct);
        if (contract != null)
        {
            contract.Status = contractStatus;
            contract.UpdatedAt = DateTime.UtcNow;
        }
        await store.SaveAsync(ct);
        return Result<CommercialInvoiceDto>.Success(invoice.Adapt<CommercialInvoiceDto>());
    }
}
