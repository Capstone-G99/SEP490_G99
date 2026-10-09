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

    public CreatePurchaseProposalCommandHandler(
        IPurchaseProposalRepository repository,
        ICurrentUserService currentUser,
        IInstrumentTypeRepository typeRepository,
        IInstrumentModelRepository modelRepository,
        IBrandRepository brandRepository)
    {
        _repository = repository;
        _currentUser = currentUser;
        _typeRepository = typeRepository;
        _modelRepository = modelRepository;
        _brandRepository = brandRepository;
    }

    public async Task<Result<PurchaseProposalDto>> Handle(
        CreatePurchaseProposalCommand request,
        CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
            return Result<PurchaseProposalDto>.Failure("Chưa đăng nhập", 401);

        var dto = request.Dto;
        if (!await _repository.WarehouseExistsAsync(dto.WarehouseId, cancellationToken))
            return Result<PurchaseProposalDto>.Failure("Không tìm thấy kho", 404);

        var resolvedItems = new List<(CreatePurchaseProposalItemDto Source, InstrumentType Type, InstrumentModel Model)>();
        foreach (var item in dto.Items)
        {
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

        var uniqueKeys = resolvedItems.Select(item => $"{item.Model.ModelId}:{item.Source.InstrumentName.Trim().ToUpperInvariant()}").ToArray();
        if (uniqueKeys.Distinct().Count() != uniqueKeys.Length)
            return Result<PurchaseProposalDto>.Failure(
                "Tên đàn trong cùng một Model không được nhập trùng",
                409);

        var now = DateTime.UtcNow;
        var dailyCount = await _repository.CountForDateAsync(DateOnly.FromDateTime(now), cancellationToken);
        var proposal = new PurchaseProposal
        {
            ProposalCode = $"PP-{now:yyyyMMdd}-{dailyCount + 1:D4}",
            WarehouseId = dto.WarehouseId,
            Title = dto.Title.Trim(),
            Description = string.IsNullOrWhiteSpace(dto.Description)
                ? null
                : dto.Description.Trim(),
            Status = "PendingApproval",
            CreatedBy = _currentUser.UserId.Value,
            CreatedAt = now,
            UpdatedAt = now
        };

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
        RuleFor(item => item.Dto.WarehouseId)
            .GreaterThan(0).WithMessage("Kho không hợp lệ");
        RuleFor(item => item.Dto)
            .Must(dto => dto.Items.Count > 0)
            .WithMessage("Phải thêm ít nhất một dòng đàn")
            .Must(dto => dto.Items.Count <= 100)
            .WithMessage("Mỗi Proposal chỉ được chứa tối đa 100 dòng");
        RuleForEach(item => item.Dto.Items)
            .SetValidator(new CreatePurchaseProposalItemDtoValidator());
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
            .NotEmpty().WithMessage("Tên đàn không được để trống")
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
