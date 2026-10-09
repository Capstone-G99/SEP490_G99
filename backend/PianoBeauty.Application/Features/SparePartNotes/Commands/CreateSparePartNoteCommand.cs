using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.SparePartNotes.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.SparePartNotes.Commands;

public sealed record CreateSparePartNoteCommand(CreateSparePartNoteDto Dto)
    : IRequest<Result<SparePartNoteDto>>;

public sealed class CreateSparePartNoteCommandHandler
    : IRequestHandler<CreateSparePartNoteCommand, Result<SparePartNoteDto>>
{
    private readonly ISparePartNoteRepository _noteRepository;
    private readonly ISparePartRepository _sparePartRepository;
    private readonly IWarehouseRepository _warehouseRepository;
    private readonly ISupplierRepository _supplierRepository;
    private readonly ICurrentUserService _currentUser;

    public CreateSparePartNoteCommandHandler(
        ISparePartNoteRepository noteRepository,
        ISparePartRepository sparePartRepository,
        IWarehouseRepository warehouseRepository,
        ISupplierRepository supplierRepository,
        ICurrentUserService currentUser)
    {
        _noteRepository = noteRepository;
        _sparePartRepository = sparePartRepository;
        _warehouseRepository = warehouseRepository;
        _supplierRepository = supplierRepository;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Tạo Note đề xuất mua Linh kiện theo UC-XX (FE4 trong specs/features.md).
    ///   - Rule A: User phải authenticated (401 nếu thiếu).
    ///   - Rule B: Warehouse phải tồn tại (404).
    ///   - Rule C: PreferredSupplier nếu có phải tồn tại (404).
    ///   - Rule D: Mỗi SparePartId trong Items phải tồn tại (404 nếu không).
    ///   - Rule E: Snapshot tên/đơn vị từ SparePart tại thời điểm tạo (giữ lịch sử).
    /// Trả 201 + DTO khi OK; 400/401/404 khi vi phạm rule.
    /// </summary>
    public async Task<Result<SparePartNoteDto>> Handle(
        CreateSparePartNoteCommand request,
        CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
            return Result<SparePartNoteDto>.Failure("Chưa đăng nhập", 401);

        var dto = request.Dto;

        if (!await _warehouseRepository.ExistsAsync(dto.WarehouseId))
            return Result<SparePartNoteDto>.Failure("Không tìm thấy kho", 404);

        if (dto.PreferredSupplierId.HasValue &&
            !await _supplierRepository.ExistsAsync(dto.PreferredSupplierId.Value))
            return Result<SparePartNoteDto>.Failure("Không tìm thấy nhà cung cấp", 404);

        var now = DateTime.UtcNow;
        var noteEntity = new SparePartNote
        {
            Title = dto.Title.Trim(),
            Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description.Trim(),
            WarehouseId = dto.WarehouseId,
            PreferredSupplierId = dto.PreferredSupplierId,
            Status = "Draft",
            CreatedBy = _currentUser.UserId.Value,
            CreatedAt = now,
            UpdatedAt = now
        };

        foreach (var item in dto.Items ?? [])
        {
            var sp = await _sparePartRepository.GetByIdAsync(item.SparePartId, cancellationToken);
            if (sp is null)
                return Result<SparePartNoteDto>.Failure(
                    $"Không tìm thấy linh kiện #{item.SparePartId}", 404);

            noteEntity.Items.Add(new SparePartNoteItem
            {
                SparePartId = sp.SparePartId,
                PartNameSnapshot = sp.PartName,
                UnitSnapshot = sp.Unit,
                RecommendedQuantity = item.RecommendedQuantity,
                EstimatedUnitPrice = item.EstimatedUnitPrice,
                Note = string.IsNullOrWhiteSpace(item.Note) ? null : item.Note.Trim()
            });
        }

        var created = await _noteRepository.AddAsync(noteEntity, cancellationToken);
        return Result<SparePartNoteDto>.Success(SparePartNoteMapper.ToDto(created), 201);
    }
}

public sealed class CreateSparePartNoteCommandValidator
    : AbstractValidator<CreateSparePartNoteCommand>
{
    public CreateSparePartNoteCommandValidator()
    {
        RuleFor(x => x.Dto.Title)
            .NotEmpty().WithMessage("Tiêu đề Note không được để trống")
            .MaximumLength(200).WithMessage("Tiêu đề không vượt quá 200 ký tự");
        RuleFor(x => x.Dto.Description).MaximumLength(2000);
        RuleFor(x => x.Dto.WarehouseId).GreaterThan(0);
        RuleFor(x => x.Dto.Items).NotEmpty().WithMessage("Phải có ít nhất một dòng linh kiện");
        RuleForEach(x => x.Dto.Items).SetValidator(new CreateSparePartNoteItemDtoValidator());
    }
}

public sealed class CreateSparePartNoteItemDtoValidator
    : AbstractValidator<CreateSparePartNoteItemDto>
{
    public CreateSparePartNoteItemDtoValidator()
    {
        RuleFor(x => x.SparePartId).GreaterThan(0);
        RuleFor(x => x.RecommendedQuantity).GreaterThan(0).WithMessage("Số lượng đề xuất phải lớn hơn 0");
        RuleFor(x => x.EstimatedUnitPrice)
            .GreaterThanOrEqualTo(0).WithMessage("Đơn giá ước tính phải ≥ 0");
        RuleFor(x => x.Note).MaximumLength(2000);
    }
}