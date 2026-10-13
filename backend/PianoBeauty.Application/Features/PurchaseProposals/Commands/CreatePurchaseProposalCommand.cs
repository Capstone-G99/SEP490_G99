using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.PurchaseProposals.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.PurchaseProposals.Commands;

public sealed record CreatePurchaseProposalCommand(CreatePurchaseProposalDto Dto)
    : IRequest<Result<PurchaseProposalDto>>;

public sealed class CreatePurchaseProposalCommandHandler
    : IRequestHandler<CreatePurchaseProposalCommand, Result<PurchaseProposalDto>>
{
    private readonly IPurchaseProposalRepository _repository;
    private readonly ICurrentUserService _currentUser;
    private readonly IInstrumentTypeRepository _typeRepository;
    private readonly IInstrumentModelRepository _modelRepository;
    private readonly IBrandRepository _brandRepository;
    private readonly ISparePartRepository _sparePartRepository;

    public CreatePurchaseProposalCommandHandler(
        IPurchaseProposalRepository repository,
        ICurrentUserService currentUser,
        IInstrumentTypeRepository typeRepository,
        IInstrumentModelRepository modelRepository,
        IBrandRepository brandRepository,
        ISparePartRepository sparePartRepository)
    {
        _repository = repository;
        _currentUser = currentUser;
        _typeRepository = typeRepository;
        _modelRepository = modelRepository;
        _brandRepository = brandRepository;
        _sparePartRepository = sparePartRepository;
    }

    public async Task<Result<PurchaseProposalDto>> Handle(
        CreatePurchaseProposalCommand request,
        CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
            return Result<PurchaseProposalDto>.Failure("Chưa đăng nhập", 401);

        var dto = request.Dto;

        // Must have at least one item (either instrument or spare part)
        var hasInstrumentItems = dto.Items?.Count > 0;
        var hasSparePartItems = dto.SparePartItems?.Count > 0;
        if (!hasInstrumentItems && !hasSparePartItems)
            return Result<PurchaseProposalDto>.Failure("Phải thêm ít nhất một dòng sản phẩm (đàn hoặc linh kiện)", 400);

        // --- Process Instrument Items ---
        var resolvedItems = new List<(CreatePurchaseProposalItemDto Source, InstrumentType Type, InstrumentModel Model)>();
        foreach (var item in dto.Items ?? [])
        {
            if (string.IsNullOrWhiteSpace(item.InstrumentName))
            {
                var inferredName = $"{item.BrandName} {item.ModelName}".Trim();
                item.InstrumentName = string.IsNullOrWhiteSpace(inferredName) ? (item.ModelName ?? "Piano") : inferredName;
            }

            Brand? brand = null;
            if (item.BrandId.GetValueOrDefault() > 0)
                brand = await _brandRepository.GetByIdAsync(item.BrandId!.Value);
            if (brand is null && !string.IsNullOrWhiteSpace(item.BrandName))
                brand = await _brandRepository.GetByNameAsync(item.BrandName.Trim());

            if (item.ModelId.GetValueOrDefault() <= 0 && brand is null)
            {
                if (string.IsNullOrWhiteSpace(item.BrandName))
                    return Result<PurchaseProposalDto>.Failure("Model mới cần nhập Hãng sản xuất", 400);
                brand = await _brandRepository.AddAsync(new Brand
                {
                    BrandName = item.BrandName.Trim(),
                    Description = "Được tạo tự động từ Purchase Proposal",
                    IsActive = true
                });
            }

            InstrumentType? type = null;
            if (item.InstrumentTypeId.GetValueOrDefault() > 0)
                type = await _typeRepository.GetByIdAsync(item.InstrumentTypeId!.Value);
            if (type is null && !string.IsNullOrWhiteSpace(item.InstrumentTypeName))
                type = await _typeRepository.GetByNameAsync(item.InstrumentTypeName.Trim());
            if (type is null)
            {
                if (string.IsNullOrWhiteSpace(item.InstrumentTypeName))
                    return Result<PurchaseProposalDto>.Failure("Vui lòng nhập loại đàn", 400);
                type = await _typeRepository.AddAsync(new InstrumentType
                {
                    TypeName = item.InstrumentTypeName.Trim(),
                    Description = "Được tạo tự động từ Purchase Proposal",
                    IsActive = true
                });
            }

            InstrumentModel? model = null;
            if (item.ModelId.GetValueOrDefault() > 0)
                model = await _modelRepository.GetByIdAsync(item.ModelId!.Value);

            if (model is not null && model.InstrumentTypeId != type.InstrumentTypeId)
                return Result<PurchaseProposalDto>.Failure("Model không thuộc loại đàn đã chọn", 400);

            if (model is null)
            {
                if (string.IsNullOrWhiteSpace(item.ModelName))
                    return Result<PurchaseProposalDto>.Failure("Vui lòng nhập Model", 400);

                var modelName = item.ModelName.Trim();
                var sameNameModels = (await _modelRepository.GetByTypeIdAsync(type.InstrumentTypeId))
                    .Where(existing => string.Equals(existing.ModelName.Trim(), modelName, StringComparison.OrdinalIgnoreCase))
                    .ToList();
                if (brand is not null)
                    model = sameNameModels.FirstOrDefault(existing => existing.BrandId == brand.BrandId);
                else if (sameNameModels.Count == 1)
                    model = sameNameModels[0];
                else if (sameNameModels.Count > 1)
                    return Result<PurchaseProposalDto>.Failure("Có nhiều Model trùng tên; vui lòng chọn đúng Model trong danh sách gợi ý", 409);

                if (model is null)
                {
                    if (brand is null)
                        return Result<PurchaseProposalDto>.Failure("Model mới cần nhập Hãng sản xuất", 400);
                    if (await _modelRepository.ExistsByBrandAndNameAsync(brand.BrandId, modelName))
                        return Result<PurchaseProposalDto>.Failure("Model đã tồn tại ở một loại đàn khác; vui lòng chọn dữ liệu có sẵn", 409);

                    model = await _modelRepository.AddAsync(new InstrumentModel
                    {
                        BrandId = brand.BrandId,
                        InstrumentTypeId = type.InstrumentTypeId,
                        ModelName = modelName,
                        Description = "Được tạo tự động từ Purchase Proposal",
                        IsActive = true
                    });
                }
            }

            resolvedItems.Add((item, type, model));
        }

        var uniqueKeys = resolvedItems.Select(item => $"{item.Model.ModelId}:{item.Source.Condition.Trim().ToUpperInvariant()}:{item.Source.InstrumentName.Trim().ToUpperInvariant()}").ToArray();
        if (uniqueKeys.Distinct().Count() != uniqueKeys.Length)
            return Result<PurchaseProposalDto>.Failure(
                "Đã tồn tại dòng đàn cùng Model và tình trạng trong đơn đề xuất",
                409);

        // --- Process Spare Part Items ---
        var resolvedSpareParts = new List<(CreatePurchaseProposalSparePartItemDto Source, SparePart SparePart)>();
        foreach (var spareItem in dto.SparePartItems ?? [])
        {
            SparePart? sp = null;
            if (spareItem.SparePartId.GetValueOrDefault() > 0)
                sp = await _sparePartRepository.GetByIdAsync(spareItem.SparePartId!.Value, cancellationToken);

            if (sp is null && !string.IsNullOrWhiteSpace(spareItem.PartCode))
                sp = await _sparePartRepository.GetByCodeAsync(spareItem.PartCode.Trim(), cancellationToken);

            if (sp is null)
            {
                if (string.IsNullOrWhiteSpace(spareItem.PartName))
                    return Result<PurchaseProposalDto>.Failure("Vui lòng nhập tên linh kiện", 400);
                if (string.IsNullOrWhiteSpace(spareItem.Unit))
                    return Result<PurchaseProposalDto>.Failure("Vui lòng nhập đơn vị tính cho linh kiện", 400);

                // Create new spare part
                var now = DateTime.UtcNow;
                sp = new SparePart
                {
                    PartCode = string.IsNullOrWhiteSpace(spareItem.PartCode)
                        ? $"AUTO-{now:yyyyMMddHHmmss}-{Guid.NewGuid().ToString()[..8].ToUpper()}"
                        : spareItem.PartCode.Trim(),
                    PartName = spareItem.PartName.Trim(),
                    Description = "Được tạo tự động từ Purchase Proposal",
                    Category = string.IsNullOrWhiteSpace(spareItem.Category) ? null : spareItem.Category.Trim(),
                    Unit = spareItem.Unit.Trim(),
                    StockQuantity = 0,
                    MinStockThreshold = 0,
                    UnitPrice = spareItem.PurchasePrice,
                    CreatedAt = now,
                    UpdatedAt = now
                };
                sp = await _sparePartRepository.AddAsync(sp, cancellationToken);
            }

            resolvedSpareParts.Add((spareItem, sp));
        }

        // --- Build Proposal ---
        var now2 = DateTime.UtcNow;
        var dailyCount = await _repository.CountForDateAsync(DateOnly.FromDateTime(now2), cancellationToken);
        var proposal = new PurchaseProposal
        {
            ProposalCode = $"PP-{now2:yyyyMMdd}-{dailyCount + 1:D4}",
            Title = dto.Title.Trim(),
            Description = string.IsNullOrWhiteSpace(dto.Description)
                ? null
                : dto.Description.Trim(),
            Status = "PendingApproval",
            CreatedBy = _currentUser.UserId.Value,
            CreatedAt = now2,
            UpdatedAt = now2
        };

        // Add instrument items
        foreach (var resolved in resolvedItems)
        {
            var item = resolved.Source;
            proposal.Items.Add(new PurchaseProposalItem
            {
                InstrumentTypeId = resolved.Type.InstrumentTypeId,
                ModelId = resolved.Model.ModelId,
                InstrumentName = item.InstrumentName.Trim(),
                Condition = item.Condition.Trim(),
                RecommendedQuantity = item.RecommendedQuantity,
                PurchasePrice = item.PurchasePrice,
                NoteSnapshot = string.IsNullOrWhiteSpace(item.Note)
                    ? "Dòng đàn được thêm trực tiếp vào Purchase Proposal."
                    : item.Note.Trim()
            });
        }

        // Add spare part items (auto New)
        foreach (var resolved in resolvedSpareParts)
        {
            var item = resolved.Source;
            var recommendedQty = (item.PackageQuantity.HasValue && item.QuantityPerPackage.HasValue && item.PackageQuantity.Value > 0 && item.QuantityPerPackage.Value > 0)
                ? item.PackageQuantity.Value * item.QuantityPerPackage.Value
                : item.RecommendedQuantity;

            proposal.SparePartItems.Add(new PurchaseProposalSparePartItem
            {
                SparePartId = resolved.SparePart.SparePartId,
                PartName = resolved.SparePart.PartName,
                Category = resolved.SparePart.Category,
                Unit = resolved.SparePart.Unit,
                PackageQuantity = item.PackageQuantity,
                QuantityPerPackage = item.QuantityPerPackage,
                RecommendedQuantity = recommendedQty,
                PurchasePrice = item.PurchasePrice,
                NoteSnapshot = string.IsNullOrWhiteSpace(item.Note)
                    ? "Dòng linh kiện được thêm trực tiếp vào Purchase Proposal."
                    : item.Note.Trim()
            });
        }

        var created = await _repository.CreateAsync(proposal, cancellationToken);
        return Result<PurchaseProposalDto>.Success(PurchaseProposalMapper.ToDto(created), 201);
    }
}

public sealed class CreatePurchaseProposalCommandValidator
    : AbstractValidator<CreatePurchaseProposalCommand>
{
    public CreatePurchaseProposalCommandValidator()
    {
        RuleFor(item => item.Dto.Title)
            .NotEmpty().WithMessage("Tiêu đề Proposal không được để trống")
            .MaximumLength(200).WithMessage("Tiêu đề không được vượt quá 200 ký tự");
        RuleFor(item => item.Dto.Description)
            .MaximumLength(2000).WithMessage("Mô tả không được vượt quá 2000 ký tự");
        RuleFor(item => item.Dto)
            .Must(dto => (dto.Items?.Count ?? 0) > 0 || (dto.SparePartItems?.Count ?? 0) > 0)
            .WithMessage("Phải thêm ít nhất một dòng sản phẩm (đàn hoặc linh kiện)");
        RuleFor(item => item.Dto)
            .Must(dto => (dto.Items?.Count ?? 0) + (dto.SparePartItems?.Count ?? 0) <= 200)
            .WithMessage("Mỗi Proposal chỉ được chứa tối đa 200 dòng");
        RuleForEach(item => item.Dto.Items)
            .SetValidator(new CreatePurchaseProposalItemDtoValidator());
        RuleForEach(item => item.Dto.SparePartItems)
            .SetValidator(new CreatePurchaseProposalSparePartItemDtoValidator());
    }
}

public sealed class CreatePurchaseProposalItemDtoValidator
    : AbstractValidator<CreatePurchaseProposalItemDto>
{
    public CreatePurchaseProposalItemDtoValidator()
    {
        RuleFor(item => item)
            .Must(item => item.InstrumentTypeId.GetValueOrDefault() > 0 || !string.IsNullOrWhiteSpace(item.InstrumentTypeName))
            .WithMessage("Phải nhập hoặc chọn loại đàn");
        RuleFor(item => item.InstrumentTypeName).MaximumLength(150);
        RuleFor(item => item)
            .Must(item => item.ModelId.GetValueOrDefault() > 0 || !string.IsNullOrWhiteSpace(item.ModelName))
            .WithMessage("Phải nhập hoặc chọn Model");
        RuleFor(item => item.ModelName).MaximumLength(150);
        RuleFor(item => item.BrandName).MaximumLength(150);
        RuleFor(item => item.InstrumentName)
            .MaximumLength(200).WithMessage("Tên đàn không được vượt quá 200 ký tự");
        RuleFor(item => item.Condition)
            .NotEmpty().WithMessage("Tình trạng không được để trống")
            .Must(c => c == "New" || c == "Used").WithMessage("Tình trạng chỉ được là New hoặc Used");
        RuleFor(item => item.RecommendedQuantity)
            .GreaterThan(0)
            .WithMessage("Số lượng đề xuất phải lớn hơn 0");
        RuleFor(item => item.PurchasePrice)
            .GreaterThanOrEqualTo(0)
            .WithMessage("Giá nhập phải lớn hơn hoặc bằng 0");
        RuleFor(item => item.Note)
            .MaximumLength(2000)
            .WithMessage("Ghi chú dòng đàn không được vượt quá 2000 ký tự");
    }
}

public sealed class CreatePurchaseProposalSparePartItemDtoValidator
    : AbstractValidator<CreatePurchaseProposalSparePartItemDto>
{
    public CreatePurchaseProposalSparePartItemDtoValidator()
    {
        RuleFor(item => item.PartName)
            .MaximumLength(200)
            .When(item => string.IsNullOrWhiteSpace(item.SparePartId?.ToString()) || item.SparePartId <= 0)
            .WithMessage("Tên linh kiện không được để trống khi không chọn linh kiện có sẵn");
        RuleFor(item => item.Unit)
            .MaximumLength(50)
            .When(item => string.IsNullOrWhiteSpace(item.SparePartId?.ToString()) || item.SparePartId <= 0)
            .WithMessage("Đơn vị tính không được để trống khi tạo linh kiện mới");
        RuleFor(item => item.Category).MaximumLength(100);
        RuleFor(item => item.PartCode).MaximumLength(50);
        RuleFor(item => item.PackageQuantity)
            .GreaterThan(0)
            .When(item => item.PackageQuantity.HasValue)
            .WithMessage("Số thùng phải lớn hơn 0");
        RuleFor(item => item.QuantityPerPackage)
            .GreaterThan(0)
            .When(item => item.QuantityPerPackage.HasValue)
            .WithMessage("Số lượng mỗi thùng phải lớn hơn 0");
        RuleFor(item => item.RecommendedQuantity)
            .GreaterThan(0)
            .WithMessage("Số lượng đề xuất phải lớn hơn 0");
        RuleFor(item => item.PurchasePrice)
            .GreaterThanOrEqualTo(0)
            .WithMessage("Giá nhập phải lớn hơn hoặc bằng 0");
        RuleFor(item => item.Note)
            .MaximumLength(2000)
            .WithMessage("Ghi chú không được vượt quá 2000 ký tự");
    }
}
