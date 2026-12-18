using MediatR;
using FluentValidation;
using Mapster;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public sealed record SaveCommercialInvoiceCommand(CommercialInvoiceDto Document) : IRequest<Result<CommercialInvoiceDto>>;

public sealed class SaveCommercialInvoiceCommandValidator : AbstractValidator<SaveCommercialInvoiceCommand>
{
    public SaveCommercialInvoiceCommandValidator() => RuleFor(r => r.Document.InvoiceNo).NotEmpty()
        .WithMessage("Mã số hóa đơn không được để trống");
}

public sealed class SaveCommercialInvoiceCommandHandler(IInboundDocumentRepository store) : IRequestHandler<SaveCommercialInvoiceCommand, Result<CommercialInvoiceDto>>
{
    /// <summary>Save the inbound document and preserve its import lifecycle. A new document returns 201.</summary>
    public async Task<Result<CommercialInvoiceDto>> Handle(SaveCommercialInvoiceCommand request, CancellationToken ct)
    {
        var invoice = request.Document.Adapt<CommercialInvoice>();

        invoice.InvoiceNo = invoice.InvoiceNo.Trim();
        invoice.ContractNo = invoice.ContractNo?.Trim();
        var existing = await store.FindInvoiceForImportAsync(invoice, ct);

        if (existing != null)
        {
            if (string.Equals(existing.Status, "Cancelled", StringComparison.OrdinalIgnoreCase)
                && string.Equals(invoice.Status, "PendingConfirmation", StringComparison.OrdinalIgnoreCase))
            {
                existing.PaymentNoteJson = null;
                existing.FinalTotalAmount = null;
                existing.ShortageResolution = null;
                existing.ShortageDeductedAmount = null;
                existing.ExchangeRate = null;
                existing.ReceivingRecordId = null;
                existing.ReceivingCode = null;
                existing.ReceivingRecordJson = null;
                existing.CompensationStatus = null;
                existing.CompensationNote = null;
            }
            existing.ContractNo = invoice.ContractNo;
            existing.ContractId = invoice.ContractId;
            existing.InvoiceDate = invoice.InvoiceDate;
            existing.SellerName = invoice.SellerName;
            existing.SellerAddress = invoice.SellerAddress;
            existing.BuyerName = invoice.BuyerName;
            existing.BuyerAddress = invoice.BuyerAddress;
            existing.PortOfLoading = invoice.PortOfLoading;
            existing.PortOfDischarge = invoice.PortOfDischarge;
            existing.TotalUnits = invoice.TotalUnits;
            existing.TotalAmount = invoice.TotalAmount;
            existing.Currency = invoice.Currency ?? "JPY";
            existing.ReconciliationStatus = invoice.ReconciliationStatus ?? "PENDING";
            existing.ReconciliationSummary = invoice.ReconciliationSummary;
            if (!string.IsNullOrWhiteSpace(invoice.Status))
            {
                existing.Status = invoice.Status;
            }

            existing.ItemsJson = invoice.ItemsJson;
            if (invoice.PaymentNoteJson != null)
            {
                existing.PaymentNoteJson = invoice.PaymentNoteJson;
            }

            if (invoice.FinalTotalAmount.HasValue)
            {
                existing.FinalTotalAmount = invoice.FinalTotalAmount;
            }

            if (!string.IsNullOrWhiteSpace(invoice.ShortageResolution))
            {
                existing.ShortageResolution = invoice.ShortageResolution;
            }

            if (invoice.ShortageDeductedAmount.HasValue)
            {
                existing.ShortageDeductedAmount = invoice.ShortageDeductedAmount;
            }

            if (invoice.ExchangeRate.HasValue)
            {
                existing.ExchangeRate = invoice.ExchangeRate;
            }

            if (invoice.ReceivingRecordId.HasValue)
            {
                existing.ReceivingRecordId = invoice.ReceivingRecordId;
            }

            if (!string.IsNullOrWhiteSpace(invoice.ReceivingCode))
            {
                existing.ReceivingCode = invoice.ReceivingCode;
            }

            if (!string.IsNullOrWhiteSpace(invoice.CompensationStatus))
            {
                existing.CompensationStatus = invoice.CompensationStatus;
            }

            if (invoice.CompensationNote != null)
            {
                existing.CompensationNote = invoice.CompensationNote;
            }

            if (invoice.ReceivingRecordJson != null)
            {
                existing.ReceivingRecordJson = invoice.ReceivingRecordJson;
            }

            existing.UpdatedAt = DateTime.UtcNow;

            await store.SaveAsync(ct);
            return Result<CommercialInvoiceDto>.Success(existing.Adapt<CommercialInvoiceDto>());
        }
        else
        {
            invoice.CreatedAt = DateTime.UtcNow;
            invoice.UpdatedAt = DateTime.UtcNow;
            if (string.IsNullOrWhiteSpace(invoice.Status))
            {
                invoice.Status = "PendingConfirmation";
            }

            store.AddInvoice(invoice);
            await store.SaveAsync(ct);
            return Result<CommercialInvoiceDto>.Success(invoice.Adapt<CommercialInvoiceDto>(), 201);
        }
    }

}
