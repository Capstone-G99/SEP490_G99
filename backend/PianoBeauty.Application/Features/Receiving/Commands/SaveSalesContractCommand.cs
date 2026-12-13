using MediatR;
using FluentValidation;
using Mapster;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public sealed record SaveSalesContractCommand(SalesContractDto Document) : IRequest<Result<SalesContractDto>>;

public sealed class SaveSalesContractCommandValidator : AbstractValidator<SaveSalesContractCommand>
{
    public SaveSalesContractCommandValidator() => RuleFor(r => r.Document.ContractNo).NotEmpty()
        .WithMessage("Mã số hợp đồng không được để trống");
}

public sealed class SaveSalesContractCommandHandler(IInboundDocumentRepository store) : IRequestHandler<SaveSalesContractCommand, Result<SalesContractDto>>
{
    /// <summary>UC-56: saves a new agreement (201) or pre-invoice reimport (200); active invoice linkage rejects mutation with409 before any supplier/document change.</summary>
    public async Task<Result<SalesContractDto>> Handle(SaveSalesContractCommand request, CancellationToken ct)
    {
        var contract = request.Document.Adapt<SalesContract>();

        var existing = await store.FindContractForSaveAsync(contract, ct);
        if (existing != null && await store.HasActiveContractInvoiceAsync(existing.ContractId, existing.ContractNo, ct))
            return Result<SalesContractDto>.Failure("Không thể ghi đè hợp đồng đã có Commercial Invoice đang hoạt động", 409);

        await EnsureSupplierExistsAsync(contract.SellerName, contract.SellerPhone, contract.SellerAddress, ct);

        if (existing != null)
        {
            existing.ContractDate = contract.ContractDate;
            existing.SellerName = contract.SellerName;
            existing.SellerAddress = contract.SellerAddress;
            existing.SellerPhone = contract.SellerPhone;
            existing.SellerFax = contract.SellerFax;
            existing.BuyerName = contract.BuyerName;
            existing.BuyerAddress = contract.BuyerAddress;
            existing.BuyerPhone = contract.BuyerPhone;
            existing.BuyerTaxCode = contract.BuyerTaxCode;
            existing.PortOfLoading = contract.PortOfLoading;
            existing.PortOfDischarge = contract.PortOfDischarge;
            existing.TermsOfPayment = contract.TermsOfPayment;
            existing.DateOfShipment = contract.DateOfShipment;
            existing.TotalUnits = contract.TotalUnits;
            existing.TotalAmount = contract.TotalAmount;
            existing.Currency = contract.Currency ?? "JPY";
            existing.ContainerInfo = contract.ContainerInfo;
            if (!string.IsNullOrWhiteSpace(contract.Status)) existing.Status = contract.Status;
            existing.ShortageNotes = contract.ShortageNotes;
            existing.BankDetails = contract.BankDetails;
            existing.ItemsJson = contract.ItemsJson;
            existing.UpdatedAt = DateTime.UtcNow;

            await store.SaveAsync(ct);
            return Result<SalesContractDto>.Success(existing.Adapt<SalesContractDto>());
        }
        else
        {
            contract.CreatedAt = DateTime.UtcNow;
            contract.UpdatedAt = DateTime.UtcNow;
            if (string.IsNullOrWhiteSpace(contract.Status)) contract.Status = "Confirmed";

            store.AddContract(contract);
            await store.SaveAsync(ct);
            return Result<SalesContractDto>.Success(contract.Adapt<SalesContractDto>(), 201);
        }
    }

    private async Task EnsureSupplierExistsAsync(string? sellerName, string? sellerPhone, string? sellerAddress, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(sellerName)) return;

        var trimmedName = sellerName.Trim();
        var exists = await store.SupplierExistsAsync(trimmedName, ct);

        if (!exists)
        {
            var cleanLetters = new string(trimmedName
                .Where(c => char.IsLetterOrDigit(c) || char.IsWhiteSpace(c))
                .ToArray())
                .Split(' ', StringSplitOptions.RemoveEmptyEntries);

            string codePart = cleanLetters.Length >= 2
                ? string.Concat(cleanLetters.Select(w => w[0])).ToUpper()
                : (cleanLetters.Length == 1 ? cleanLetters[0].Substring(0, Math.Min(6, cleanLetters[0].Length)).ToUpper() : "SUP");

            string baseCode = $"NCC-{codePart}";
            string finalCode = baseCode;
            int counter = 1;
            while (await store.SupplierCodeExistsAsync(finalCode, ct))
            {
                finalCode = $"{baseCode}-{counter++}";
            }

            var newSupplier = new Supplier
            {
                SupplierCode = finalCode,
                SupplierName = trimmedName,
                Phone = !string.IsNullOrWhiteSpace(sellerPhone) ? (sellerPhone.Length > 30 ? sellerPhone.Substring(0, 30) : sellerPhone) : null,
                Address = !string.IsNullOrWhiteSpace(sellerAddress) ? (sellerAddress.Length > 500 ? sellerAddress.Substring(0, 500) : sellerAddress) : null,
                Status = "Active",
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            store.AddSupplier(newSupplier);
        }
    }

}
