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

    public CreateBatchCommandHandler(IBatchRepository repository, ISupplierRepository supplierRepository, IInstrumentModelRepository modelRepository)
    {
        _repository = repository;
        _supplierRepository = supplierRepository;
        _modelRepository = modelRepository;
    }

    public async Task<Result<BatchDto>> Handle(CreateBatchCommand request, CancellationToken cancellationToken = default)
    {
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
    }
}
