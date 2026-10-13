using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Batches.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.PurchaseProposals.Commands;

public sealed class CreatePurchaseOrderFromProposalDto
{
    public long SupplierId { get; set; }
    public DateTime? OrderDate { get; set; }
    public DateTime? ExpectedShipDate { get; set; }
    public string? PaymentMethod { get; set; }
    public string? Notes { get; set; }
}

public sealed record CreatePurchaseOrderFromProposalCommand(
    long PurchaseProposalId,
    CreatePurchaseOrderFromProposalDto Dto) : IRequest<Result<BatchDto>>;

public sealed class CreatePurchaseOrderFromProposalCommandHandler
    : IRequestHandler<CreatePurchaseOrderFromProposalCommand, Result<BatchDto>>
{
    private readonly IPurchaseProposalRepository _proposalRepository;
    private readonly IBatchRepository _batchRepository;
    private readonly ISupplierRepository _supplierRepository;

    public CreatePurchaseOrderFromProposalCommandHandler(
        IPurchaseProposalRepository proposalRepository,
        IBatchRepository batchRepository,
        ISupplierRepository supplierRepository)
    {
        _proposalRepository = proposalRepository;
        _batchRepository = batchRepository;
        _supplierRepository = supplierRepository;
    }

    public async Task<Result<BatchDto>> Handle(
        CreatePurchaseOrderFromProposalCommand request,
        CancellationToken cancellationToken)
    {
        var proposal = await _proposalRepository.GetByIdAsync(request.PurchaseProposalId, cancellationToken);
        if (proposal is null)
            return Result<BatchDto>.Failure("Không tìm thấy đề xuất mua hàng", 404);
        if (!string.Equals(proposal.Status, "Approved", StringComparison.OrdinalIgnoreCase))
            return Result<BatchDto>.Failure("Đề xuất mua hàng phải được duyệt trước khi tạo PO", 409);
        if (proposal.PurchaseOrders.Count > 0 ||
            await _batchRepository.GetByProposalIdAsync(proposal.PurchaseProposalId) is not null)
            return Result<BatchDto>.Failure("Đề xuất mua hàng này đã được tạo PO", 409);
        if (!await _supplierRepository.ExistsAsync(request.Dto.SupplierId))
            return Result<BatchDto>.Failure("Không tìm thấy nhà cung cấp", 404);

        var now = DateTime.UtcNow;
        var sequence = await _batchRepository.CountAsync() + 1;

        // Build BatchItems from Instrument Items (keep original condition)
        var instrumentItems = proposal.Items.Select(item => new BatchItem
        {
            Condition = item.Condition,
            InstrumentTypeId = item.InstrumentTypeId,
            ModelId = item.ModelId,
            InstrumentName = item.InstrumentName,
            Quantity = item.RecommendedQuantity,
            ProposedPurchasePrice = item.PurchasePrice
        }).ToList();

        // Build BatchItems from SparePart Items (auto Condition = "New")
        // SparePart items dùng placeholder InstrumentType/Model để satisfy FK
        // constraints, nhưng cờ IsSparePart = true để nhận biết rõ ràng.
        var sparePartItems = proposal.SparePartItems.Select(item => new BatchItem
        {
            Condition = "New", // Linh kiện luôn là mới
            InstrumentTypeId = 1, // Placeholder cho SparePart
            ModelId = 1, // Placeholder cho SparePart
            InstrumentName = item.PartName,
            Quantity = item.RecommendedQuantity,
            PackageQuantity = item.PackageQuantity,
            QuantityPerPackage = item.QuantityPerPackage,
            ProposedPurchasePrice = item.PurchasePrice,
            IsSparePart = true, // Cờ rõ ràng thay cho magic InstrumentTypeId=1, ModelId=1
            SparePartId = item.SparePartId // Link tới SparePart thực tế để cộng tồn kho khi nhận
        }).ToList();

        var allItems = instrumentItems.Concat(sparePartItems).ToList();

        var batch = new Batch
        {
            BatchCode = $"PO-{now:yyyyMMdd}-{sequence:D4}",
            Source = "PurchaseProposal",
            PurchaseProposalId = proposal.PurchaseProposalId,
            SupplierId = request.Dto.SupplierId,
            OrderDate = request.Dto.OrderDate ?? now,
            ExpectedShipDate = request.Dto.ExpectedShipDate,
            PaymentMethod = string.IsNullOrWhiteSpace(request.Dto.PaymentMethod) ? null : request.Dto.PaymentMethod.Trim(),
            Notes = string.IsNullOrWhiteSpace(request.Dto.Notes)
                ? $"Tạo từ {proposal.ProposalCode} - {proposal.Title}"
                : request.Dto.Notes.Trim(),
            TotalQuantity = allItems.Sum(item => item.Quantity),
            Status = "AwaitingDelivery",
            BatchItems = allItems
        };

        var created = await _batchRepository.AddAsync(batch);

        proposal.Status = "PoCreated";
        proposal.UpdatedAt = now;
        await _proposalRepository.UpdateAsync(proposal, cancellationToken);

        return Result<BatchDto>.Success(new BatchDto
        {
            BatchId = created.BatchId,
            BatchCode = created.BatchCode,
            Source = created.Source,
            SupplierId = created.SupplierId,
            OrderDate = created.OrderDate,
            ExpectedShipDate = created.ExpectedShipDate,
            PaymentMethod = created.PaymentMethod,
            Notes = created.Notes,
            TotalQuantity = created.TotalQuantity,
            Status = created.Status,
            PurchaseProposalId = created.PurchaseProposalId,
            PurchaseProposalCode = proposal.ProposalCode,
            CreatedAt = created.CreatedAt,
            UpdatedAt = created.UpdatedAt
        }, 201);
    }
}

public sealed class CreatePurchaseOrderFromProposalCommandValidator
    : AbstractValidator<CreatePurchaseOrderFromProposalCommand>
{
    public CreatePurchaseOrderFromProposalCommandValidator()
    {
        RuleFor(item => item.PurchaseProposalId).GreaterThan(0);
        RuleFor(item => item.Dto.SupplierId).GreaterThan(0);
        RuleFor(item => item.Dto.PaymentMethod).MaximumLength(100);
        RuleFor(item => item.Dto.Notes).MaximumLength(2000);
    }
}
