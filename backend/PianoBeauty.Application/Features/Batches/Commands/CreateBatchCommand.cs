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
    private readonly IBrandRepository _brandRepository;
    private readonly IInstrumentTypeRepository _typeRepository;
    private readonly IPurchaseProposalRepository _proposalRepository;
    private readonly ISparePartRepository _sparePartRepository;

    public CreateBatchCommandHandler(
        IBatchRepository repository,
        ISupplierRepository supplierRepository,
        IInstrumentModelRepository modelRepository,
        IBrandRepository brandRepository,
        IInstrumentTypeRepository typeRepository,
        IPurchaseProposalRepository proposalRepository,
        ISparePartRepository sparePartRepository)
    {
        _repository = repository;
        _supplierRepository = supplierRepository;
        _modelRepository = modelRepository;
        _brandRepository = brandRepository;
        _typeRepository = typeRepository;
        _proposalRepository = proposalRepository;
        _sparePartRepository = sparePartRepository;
    }

    public async Task<Result<BatchDto>> Handle(CreateBatchCommand request, CancellationToken cancellationToken = default)
    {
        if (request.Dto.BatchItems.Where(i => !i.IsSparePart).GroupBy(i => (i.ModelId,
            PianoBeauty.Domain.InventoryLifecycle.NormalizeCondition(i.Condition))).Any(g => g.Select(i => i.ProposedPurchasePrice).Distinct().Count() > 1))
            return Result<BatchDto>.Failure("Cùng Condition–Model trong một PO phải có cùng giá nhập", 400);

        // Nếu có PurchaseProposalId truyền lên thì kiểm tra, nếu không thì cho phép tạo PO trực tiếp
        string? proposalCode = null;
        string? proposalTitle = null;
        if (request.Dto.PurchaseProposalId.HasValue && request.Dto.PurchaseProposalId.Value > 0)
        {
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
            proposalCode = proposal.ProposalCode;
            proposalTitle = proposal.Title;
        }

        var now = DateTime.UtcNow;
        var sequence = await _repository.CountAsync() + 1;
        var batchCode = string.IsNullOrWhiteSpace(request.Dto.BatchCode)
            ? $"PO-{now:yyyyMMdd}-{sequence:D4}"
            : request.Dto.BatchCode.Trim();

        if (await _repository.ExistsByCodeAsync(batchCode))
        {
            return Result<BatchDto>.Failure("Mã lô hàng / đơn đặt hàng đã tồn tại", 409);
        }

        if (request.Dto.SupplierId.HasValue &&
            !await _supplierRepository.ExistsAsync(request.Dto.SupplierId.Value))
        {
            return Result<BatchDto>.Failure("Không tìm thấy nhà cung cấp", 404);
        }

        var batch = new Batch
        {
            BatchCode = batchCode,
            Source = request.Dto.Source ?? (request.Dto.PurchaseProposalId.HasValue ? "PurchaseProposal" : "DirectPO"),
            SupplierId = request.Dto.SupplierId,
            ReceivedDate = request.Dto.ReceivedDate,
            Notes = request.Dto.Notes,
            OrderDate = request.Dto.OrderDate ?? now,
            PaymentMethod = request.Dto.PaymentMethod,
            ExpectedShipDate = request.Dto.ExpectedShipDate,
            TotalQuantity = request.Dto.TotalQuantity,
            Status = string.IsNullOrWhiteSpace(request.Dto.Status) ? "PendingSend" : request.Dto.Status,
            PurchaseProposalId = request.Dto.PurchaseProposalId,
            ParentBatchId = request.Dto.ParentBatchId,
            BatchItems = new List<BatchItem>()
        };

        foreach (var item in request.Dto.BatchItems)
        {
            long typeId = item.InstrumentTypeId;
            string instrumentName = item.InstrumentName ?? string.Empty;

            if (item.IsSparePart || item.SparePartId.HasValue)
            {
                long? resolvedSparePartId = item.SparePartId;
                SparePart? sp = null;
                if (resolvedSparePartId.HasValue && resolvedSparePartId.Value > 0)
                {
                    sp = await _sparePartRepository.GetByIdAsync(resolvedSparePartId.Value, cancellationToken);
                }
                else
                {
                    if (!string.IsNullOrWhiteSpace(item.PartCode))
                    {
                        sp = await _sparePartRepository.GetByCodeAsync(item.PartCode.Trim(), cancellationToken);
                    }
                    if (sp == null && !string.IsNullOrWhiteSpace(instrumentName))
                    {
                        var allParts = await _sparePartRepository.GetAllAsync(cancellationToken: cancellationToken);
                        sp = allParts.FirstOrDefault(p => string.Equals(p.PartName?.Trim(), instrumentName.Trim(), StringComparison.OrdinalIgnoreCase));
                    }

                    if (sp == null && !string.IsNullOrWhiteSpace(instrumentName))
                    {
                        var code = string.IsNullOrWhiteSpace(item.PartCode)
                            ? $"SP-{DateTime.UtcNow:yyyyMMdd}-{new Random().Next(1000, 9999)}"
                            : item.PartCode.Trim();

                        if (await _sparePartRepository.ExistsByCodeAsync(code, cancellationToken: cancellationToken))
                        {
                            code = $"{code}-{new Random().Next(100, 999)}";
                        }

                        var newSp = new SparePart
                        {
                            PartCode = code,
                            PartName = instrumentName.Trim(),
                            Category = string.IsNullOrWhiteSpace(item.Category) ? "Linh kiện" : item.Category.Trim(),
                            Unit = string.IsNullOrWhiteSpace(item.Unit) ? "Cái" : item.Unit.Trim(),
                            StockQuantity = 0,
                            MinStockThreshold = 0,
                            UnitPrice = item.ProposedPurchasePrice > 0 ? item.ProposedPurchasePrice : 0,
                            CreatedAt = DateTime.UtcNow,
                            UpdatedAt = DateTime.UtcNow
                        };
                        sp = await _sparePartRepository.AddAsync(newSp, cancellationToken);
                    }
                }

                if (sp != null)
                {
                    resolvedSparePartId = sp.SparePartId;
                    if (string.IsNullOrWhiteSpace(instrumentName))
                    {
                        instrumentName = sp.PartName;
                    }
                }

                long modelId = item.ModelId;
                if (modelId <= 0)
                {
                    var firstModel = (await _modelRepository.GetAllAsync()).FirstOrDefault();
                    if (firstModel != null)
                    {
                        modelId = firstModel.ModelId;
                        typeId = firstModel.InstrumentTypeId;
                    }
                    else
                    {
                        var defaultType = (await _typeRepository.GetAllAsync()).FirstOrDefault() ??
                            await _typeRepository.AddAsync(new InstrumentType
                            {
                                TypeName = "Upright Piano",
                                Description = "Mặc định",
                                IsActive = true,
                                CreatedAt = DateTime.UtcNow,
                                UpdatedAt = DateTime.UtcNow
                            });
                        var defaultBrand = (await _brandRepository.GetAllAsync()).FirstOrDefault() ??
                            await _brandRepository.AddAsync(new Brand
                            {
                                BrandName = "Yamaha",
                                Description = "Mặc định",
                                IsActive = true,
                                CreatedAt = DateTime.UtcNow,
                                UpdatedAt = DateTime.UtcNow
                            });
                        var createdModel = await _modelRepository.AddAsync(new InstrumentModel
                        {
                            BrandId = defaultBrand.BrandId,
                            InstrumentTypeId = defaultType.InstrumentTypeId,
                            ModelName = "Standard",
                            IsActive = true,
                            CreatedAt = DateTime.UtcNow,
                            UpdatedAt = DateTime.UtcNow
                        });
                        modelId = createdModel.ModelId;
                        typeId = createdModel.InstrumentTypeId;
                    }
                }
                else if (typeId <= 0)
                {
                    var m = await _modelRepository.GetByIdAsync(modelId);
                    typeId = m?.InstrumentTypeId ?? 1;
                }

                int finalQuantity = item.Quantity;
                if (finalQuantity <= 0 && (item.PackageQuantity ?? 0) > 0 && (item.QuantityPerPackage ?? 0) > 0)
                {
                    finalQuantity = item.PackageQuantity!.Value * item.QuantityPerPackage!.Value;
                }

                batch.BatchItems.Add(new BatchItem
                {
                    Condition = string.IsNullOrWhiteSpace(item.Condition) ? "New" : item.Condition,
                    InstrumentTypeId = typeId,
                    ModelId = modelId,
                    InstrumentName = instrumentName,
                    Quantity = finalQuantity > 0 ? finalQuantity : 1,
                    ProposedPurchasePrice = item.ProposedPurchasePrice,
                    IsSparePart = true,
                    SparePartId = resolvedSparePartId,
                    PackageQuantity = item.PackageQuantity,
                    QuantityPerPackage = item.QuantityPerPackage
                });
            }
            else
            {
                long modelId = item.ModelId;
                typeId = item.InstrumentTypeId;
                string? brandName = item.BrandName?.Trim();
                string? modelName = item.ModelName?.Trim();

                // 1. Resolve or Create Brand
                Brand? brand = null;
                if (item.BrandId.HasValue && item.BrandId.Value > 0)
                {
                    brand = await _brandRepository.GetByIdAsync(item.BrandId.Value);
                }
                if (brand == null && !string.IsNullOrWhiteSpace(brandName))
                {
                    var allBrands = await _brandRepository.GetAllAsync();
                    brand = allBrands.FirstOrDefault(b => string.Equals(b.BrandName?.Trim(), brandName, StringComparison.OrdinalIgnoreCase));
                    if (brand == null)
                    {
                        brand = await _brandRepository.AddAsync(new Brand
                        {
                            BrandName = brandName,
                            IsActive = true,
                            CreatedAt = DateTime.UtcNow,
                            UpdatedAt = DateTime.UtcNow
                        });
                    }
                }

                // If brand is still null, but instrumentName was provided, see if instrumentName starts with an existing brand
                if (brand == null && !string.IsNullOrWhiteSpace(instrumentName))
                {
                    var allBrands = await _brandRepository.GetAllAsync();
                    brand = allBrands.FirstOrDefault(b =>
                        !string.IsNullOrWhiteSpace(b.BrandName) &&
                        (instrumentName.StartsWith(b.BrandName.Trim(), StringComparison.OrdinalIgnoreCase) ||
                         instrumentName.IndexOf(b.BrandName.Trim(), StringComparison.OrdinalIgnoreCase) >= 0));
                }

                // If brand is still null, fallback to brandName if any, or create/use "Khác"
                if (brand == null)
                {
                    var nameToUse = !string.IsNullOrWhiteSpace(brandName) ? brandName : "Khác";
                    var allBrands = await _brandRepository.GetAllAsync();
                    brand = allBrands.FirstOrDefault(b => string.Equals(b.BrandName?.Trim(), nameToUse, StringComparison.OrdinalIgnoreCase));
                    if (brand == null)
                    {
                        brand = await _brandRepository.AddAsync(new Brand
                        {
                            BrandName = nameToUse,
                            IsActive = true,
                            CreatedAt = DateTime.UtcNow,
                            UpdatedAt = DateTime.UtcNow
                        });
                    }
                }

                // 2. Resolve InstrumentType
                InstrumentType? instType = null;
                if (typeId > 0)
                {
                    instType = await _typeRepository.GetByIdAsync(typeId);
                }
                if (instType == null && !string.IsNullOrWhiteSpace(item.InstrumentTypeName))
                {
                    instType = await _typeRepository.GetByNameAsync(item.InstrumentTypeName.Trim());
                    if (instType == null)
                    {
                        var allTypes = await _typeRepository.GetAllAsync();
                        instType = allTypes.FirstOrDefault(t => string.Equals(t.TypeName?.Trim(), item.InstrumentTypeName.Trim(), StringComparison.OrdinalIgnoreCase));
                    }
                    if (instType == null)
                    {
                        instType = await _typeRepository.AddAsync(new InstrumentType
                        {
                            TypeName = item.InstrumentTypeName.Trim(),
                            Description = "Được tạo tự động từ đơn đặt hàng PO",
                            IsActive = true,
                            CreatedAt = DateTime.UtcNow,
                            UpdatedAt = DateTime.UtcNow
                        });
                    }
                }
                if (instType == null)
                {
                    var allTypes = await _typeRepository.GetAllAsync();
                    instType = allTypes.FirstOrDefault();
                    if (instType == null)
                    {
                        instType = await _typeRepository.AddAsync(new InstrumentType
                        {
                            TypeName = "Upright Piano",
                            Description = "Được tạo tự động từ đơn đặt hàng PO",
                            IsActive = true,
                            CreatedAt = DateTime.UtcNow,
                            UpdatedAt = DateTime.UtcNow
                        });
                    }
                }
                typeId = instType.InstrumentTypeId;

                // 3. Resolve or Create InstrumentModel STRICTLY scoped to this Brand
                InstrumentModel? model = null;
                // Only accept candidate modelId if it belongs to this brand!
                if (modelId > 0)
                {
                    var candidate = await _modelRepository.GetByIdAsync(modelId);
                    if (candidate != null && candidate.BrandId == brand.BrandId)
                    {
                        model = candidate;
                    }
                }

                // If not found by ID or candidate belonged to another brand, look up by modelName strictly for this brand!
                if (model == null && !string.IsNullOrWhiteSpace(modelName))
                {
                    var brandModels = await _modelRepository.GetByBrandIdAsync(brand.BrandId);
                    model = brandModels.FirstOrDefault(m => string.Equals(m.ModelName?.Trim(), modelName, StringComparison.OrdinalIgnoreCase));
                }

                // If model is still null, try matching with instrumentName strictly for this brand!
                if (model == null && !string.IsNullOrWhiteSpace(instrumentName))
                {
                    var brandModels = await _modelRepository.GetByBrandIdAsync(brand.BrandId);
                    model = brandModels.FirstOrDefault(m =>
                        string.Equals(m.ModelName?.Trim(), instrumentName.Trim(), StringComparison.OrdinalIgnoreCase) ||
                        (!string.IsNullOrWhiteSpace(m.ModelName) && instrumentName.EndsWith(m.ModelName.Trim(), StringComparison.OrdinalIgnoreCase)));
                }

                // If model is STILL not found, CREATE NEW InstrumentModel under THIS brand!
                if (model == null)
                {
                    var finalModelName = !string.IsNullOrWhiteSpace(modelName)
                        ? modelName
                        : (instrumentName.StartsWith(brand.BrandName, StringComparison.OrdinalIgnoreCase)
                            ? instrumentName[brand.BrandName.Length..].Trim()
                            : instrumentName.Trim());

                    if (string.IsNullOrWhiteSpace(finalModelName))
                    {
                        finalModelName = "Standard";
                    }

                    model = await _modelRepository.AddAsync(new InstrumentModel
                    {
                        BrandId = brand.BrandId,
                        InstrumentTypeId = typeId,
                        ModelName = finalModelName,
                        IsActive = true,
                        CreatedAt = DateTime.UtcNow,
                        UpdatedAt = DateTime.UtcNow
                    });
                }

                modelId = model.ModelId;
                typeId = model.InstrumentTypeId;
                if (string.IsNullOrWhiteSpace(instrumentName) || !instrumentName.Contains(brand.BrandName, StringComparison.OrdinalIgnoreCase))
                {
                    instrumentName = $"{brand.BrandName} {model.ModelName}".Trim();
                }

                batch.BatchItems.Add(new BatchItem
                {
                    Condition = string.IsNullOrWhiteSpace(item.Condition) ? "New" : item.Condition,
                    InstrumentTypeId = typeId,
                    ModelId = modelId,
                    InstrumentName = instrumentName,
                    SerialNumber = item.SerialNumber,
                    Quantity = item.Quantity,
                    Year = item.Year,
                    Origin = item.Origin,
                    ProposedPurchasePrice = item.ProposedPurchasePrice
                });
            }
        }

        if (batch.TotalQuantity <= 0)
        {
            batch.TotalQuantity = batch.BatchItems.Sum(x => x.Quantity);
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
            PaymentMethod = created.PaymentMethod,
            ExpectedShipDate = created.ExpectedShipDate,
            TotalQuantity = created.TotalQuantity,
            Status = created.Status,
            PurchaseProposalId = created.PurchaseProposalId,
            PurchaseProposalCode = proposalCode,
            PurchaseProposalTitle = proposalTitle,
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
            .MaximumLength(100).WithMessage("Mã lô hàng không được vượt quá 100 ký tự");

        RuleFor(x => x.Dto.Source)
            .MaximumLength(100).WithMessage("Nguồn gốc không được vượt quá 100 ký tự");
    }
}
