using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Batches.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Batches.Commands;

public record CreateBatchCommand(CreateBatchDto Dto) : IRequest<Result<BatchDto>>;

public class CreateBatchCommandHandler : IRequestHandler<CreateBatchCommand, Result<BatchDto>>
{
    private readonly IBatchRepository _repository;
    private readonly ISupplierRepository _supplierRepository;
    private readonly IInstrumentModelRepository _modelRepository;
    private readonly IPurchaseProposalRepository _proposalRepository;

    public CreateBatchCommandHandler(
        IBatchRepository repository,
        ISupplierRepository supplierRepository,
        IInstrumentModelRepository modelRepository,
        IPurchaseProposalRepository proposalRepository)
    {
        _repository = repository;
        _supplierRepository = supplierRepository;
        _modelRepository = modelRepository;
        _proposalRepository = proposalRepository;
    }

    public async Task<Result<BatchDto>> Handle(CreateBatchCommand request, CancellationToken cancellationToken = default)
    {
        // Business rule: Batch (Purchase Order) phải được tạo thông qua Purchase Proposal.
        // Endpoint này chỉ dùng cho lương lai (ví dụ: parent batch, supplemental batch, internal transfer).
        // Với PO thông thường, dùng POST /api/v1/purchase-proposals/{id}/purchase-order.
        if (!request.Dto.PurchaseProposalId.HasValue || request.Dto.PurchaseProposalId.Value <= 0)
        {
            return Result<BatchDto>.Failure(
                "Đơn đặt hàng (PO) phải được tạo thông qua đơn đề xuất mua hàng (Purchase Proposal). Vui lòng tạo đề xuất trước.",
                400);
        }

        // Verify Purchase Proposal exists and is approved
        var proposal = await _proposalRepository.GetByIdAsync(request.Dto.PurchaseProposalId.Value, cancellationToken);
        if (proposal is null)
        {
            return Result<BatchDto>.Failure(
                $"Không tìm thấy đơn đề xuất mua hàng với ID {request.Dto.PurchaseProposalId.Value}",
                404);
        }

        if (!string.Equals(proposal.Status, "Approved", StringComparison.OrdinalIgnoreCase))
        {
            return Result<BatchDto>.Failure(
                $"Đơn đề xuất mua hàng phải được duyệt (Approved) trước khi tạo PO. Trạng thái hiện tại: {proposal.Status}",
                409);
        }

        if (await _repository.ExistsByCodeAsync(request.Dto.BatchCode))
        {
            return Result<BatchDto>.Failure("Mã lô hàng đã tồn tại", 409);
        }

        if (request.Dto.SupplierId.HasValue &&
            !await _supplierRepository.ExistsAsync(request.Dto.SupplierId.Value))
        {
            return Result<BatchDto>.Failure("Không tìm thấy nhà cung cấp", 404);
        }

        var batch = new Batch
        {
            BatchCode = request.Dto.BatchCode,
            Source = request.Dto.Source,
            SupplierId = request.Dto.SupplierId,
            ReceivedDate = request.Dto.ReceivedDate,
            Notes = request.Dto.Notes,
            OrderDate = request.Dto.OrderDate,
            WarehouseId = request.Dto.WarehouseId,
            PaymentMethod = request.Dto.PaymentMethod,
            ExpectedShipDate = request.Dto.ExpectedShipDate,
            TotalQuantity = request.Dto.TotalQuantity,
            Status = request.Dto.Status,
            PurchaseProposalId = request.Dto.PurchaseProposalId,
            ParentBatchId = request.Dto.ParentBatchId,
            BatchItems = new List<BatchItem>()
        };

        foreach (var item in request.Dto.BatchItems)
        {
            var model = await _modelRepository.GetByIdAsync(item.ModelId);
            if (model == null) 
            {
                return Result<BatchDto>.Failure($"Không tìm thấy Model với ID {item.ModelId}", 400);
            }
            long typeId = model.InstrumentTypeId;
            batch.BatchItems.Add(new BatchItem
            {
                Condition = item.Condition,
                InstrumentTypeId = typeId,
                ModelId = item.ModelId,
                InstrumentName = item.InstrumentName ?? model.ModelName,
                SerialNumber = item.SerialNumber,
                Quantity = item.Quantity,
                Year = item.Year,
                Origin = item.Origin,
                ProposedPurchasePrice = item.ProposedPurchasePrice
            });
        }


        var created = await _repository.AddAsync(batch);

        var dto = new BatchDto
        {
            BatchId = created.BatchId,
            BatchCode = created.BatchCode,
            Source = created.Source,
            SupplierId = created.SupplierId,
            ReceivedDate = created.ReceivedDate,
            Notes = created.Notes,
            OrderDate = created.OrderDate,
            WarehouseId = created.WarehouseId,
            PaymentMethod = created.PaymentMethod,
            ExpectedShipDate = created.ExpectedShipDate,
            TotalQuantity = created.TotalQuantity,
            Status = created.Status,
            PurchaseProposalId = created.PurchaseProposalId,
            ParentBatchId = created.ParentBatchId,
            CreatedAt = created.CreatedAt,
            UpdatedAt = created.UpdatedAt
        };

        return Result<BatchDto>.Success(dto, 201);
    }
}

public class CreateBatchCommandValidator : AbstractValidator<CreateBatchCommand>
{
    public CreateBatchCommandValidator()
    {
        RuleFor(x => x.Dto.BatchCode)
            .NotEmpty().WithMessage("Mã lô hàng không được để trống")
            .MaximumLength(100).WithMessage("Mã lô hàng không được vượt quá 100 ký tự");

        RuleFor(x => x.Dto.Source)
            .MaximumLength(100).WithMessage("Nguồn gốc không được vượt quá 100 ký tự");

        // Business rule: PO bắt buộc phải liên kết với Purchase Proposal
        RuleFor(x => x.Dto.PurchaseProposalId)
            .NotNull().WithMessage("Đơn đặt hàng phải liên kết với một đơn đề xuất mua hàng")
            .GreaterThan(0).WithMessage("Mã đề xuất mua hàng không hợp lệ");
    }
}
