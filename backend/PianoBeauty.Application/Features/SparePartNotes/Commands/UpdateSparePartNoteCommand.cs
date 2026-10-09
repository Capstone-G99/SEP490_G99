using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.SparePartNotes.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.SparePartNotes.Commands;

public sealed record UpdateSparePartNoteCommand(long Id, UpdateSparePartNoteDto Dto)
    : IRequest<Result<SparePartNoteDto>>;

public sealed class UpdateSparePartNoteCommandHandler
    : IRequestHandler<UpdateSparePartNoteCommand, Result<SparePartNoteDto>>
{
    private readonly ISparePartNoteRepository _noteRepository;
    private readonly IWarehouseRepository _warehouseRepository;
    private readonly ISupplierRepository _supplierRepository;
    private readonly ISparePartRepository _sparePartRepository;

    public UpdateSparePartNoteCommandHandler(
        ISparePartNoteRepository noteRepository,
        IWarehouseRepository warehouseRepository,
        ISupplierRepository supplierRepository,
        ISparePartRepository sparePartRepository)
    {
        _noteRepository = noteRepository;
        _warehouseRepository = warehouseRepository;
        _supplierRepository = supplierRepository;
        _sparePartRepository = sparePartRepository;
    }

    /// <summary>
    /// Cập nhật Note đề xuất (UC-XX).
    ///   - Rule A: Note phải tồn tại (404).
    ///   - Rule B: Warehouse + PreferredSupplier phải tồn tại (404).
    ///   - Rule C: Chỉ Status=Draft mới cho phép thay items; với Status=Converted/Archived chỉ sửa Title/Description.
    ///   - Rule D: Mỗi SparePartId trong Items phải tồn tại (404).
    ///   - Rule E: Khi thay items, snapshot lại PartName/Unit từ SparePart hiện tại.
    /// Trả 200 + DTO khi OK; 404/400/401 khi vi phạm rule.
    /// </summary>
    public async Task<Result<SparePartNoteDto>> Handle(
        UpdateSparePartNoteCommand request,
        CancellationToken cancellationToken)
    {
        var existing = await _noteRepository.GetByIdAsync(request.Id, cancellationToken);
        if (existing is null)
            return Result<SparePartNoteDto>.Failure("Không tìm thấy Note", 404);

        if (!await _warehouseRepository.ExistsAsync(request.Dto.WarehouseId))
            return Result<SparePartNoteDto>.Failure("Không tìm thấy kho", 404);

        if (request.Dto.PreferredSupplierId.HasValue &&
            !await _supplierRepository.ExistsAsync(request.Dto.PreferredSupplierId.Value))
            return Result<SparePartNoteDto>.Failure("Không tìm thấy nhà cung cấp", 404);

        existing.Title = request.Dto.Title.Trim();
        existing.Description = string.IsNullOrWhiteSpace(request.Dto.Description)
            ? null : request.Dto.Description.Trim();
        existing.WarehouseId = request.Dto.WarehouseId;
        existing.PreferredSupplierId = request.Dto.PreferredSupplierId;

        var canEditItems = existing.Status == "Draft";
        if (canEditItems)
        {
            existing.Items.Clear();
            foreach (var item in request.Dto.Items ?? [])
            {
                var sp = await _sparePartRepository.GetByIdAsync(item.SparePartId, cancellationToken);
                if (sp is null)
                    return Result<SparePartNoteDto>.Failure(
                        $"Không tìm thấy linh kiện #{item.SparePartId}", 404);

                existing.Items.Add(new SparePartNoteItem
                {
                    SparePartId = sp.SparePartId,
                    PartNameSnapshot = sp.PartName,
                    UnitSnapshot = sp.Unit,
                    RecommendedQuantity = item.RecommendedQuantity,
                    EstimatedUnitPrice = item.EstimatedUnitPrice,
                    Note = string.IsNullOrWhiteSpace(item.Note) ? null : item.Note.Trim()
                });
            }
        }

        var updated = await _noteRepository.UpdateAsync(existing, cancellationToken);
        return Result<SparePartNoteDto>.Success(SparePartNoteMapper.ToDto(updated));
    }
}

public sealed class UpdateSparePartNoteCommandValidator
    : AbstractValidator<UpdateSparePartNoteCommand>
{
    public UpdateSparePartNoteCommandValidator()
    {
        RuleFor(x => x.Id).GreaterThan(0);
        RuleFor(x => x.Dto.Title)
            .NotEmpty().WithMessage("Tiêu đề Note không được để trống")
            .MaximumLength(200);
        RuleFor(x => x.Dto.Description).MaximumLength(2000);
        RuleFor(x => x.Dto.WarehouseId).GreaterThan(0);
        RuleFor(x => x.Dto.Items).NotEmpty().WithMessage("Phải có ít nhất một dòng linh kiện");
        RuleForEach(x => x.Dto.Items).SetValidator(new CreateSparePartNoteItemDtoValidator());
    }
}