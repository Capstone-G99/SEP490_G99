using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.SpareParts.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.SpareParts.Commands;

public sealed record CreateSparePartCommand(CreateSparePartDto Dto)
    : IRequest<Result<SparePartDto>>;

public sealed class CreateSparePartCommandHandler
    : IRequestHandler<CreateSparePartCommand, Result<SparePartDto>>
{
    private readonly ISparePartRepository _repository;

    public CreateSparePartCommandHandler(ISparePartRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<SparePartDto>> Handle(
        CreateSparePartCommand request,
        CancellationToken cancellationToken)
    {
        if (await _repository.ExistsByCodeAsync(request.Dto.PartCode.Trim(), null, cancellationToken))
        {
            return Result<SparePartDto>.Failure("Mã linh kiện đã tồn tại", 409);
        }

        var now = DateTime.UtcNow;
        var entity = new SparePart
        {
            PartCode = request.Dto.PartCode.Trim(),
            PartName = request.Dto.PartName.Trim(),
            Description = string.IsNullOrWhiteSpace(request.Dto.Description) ? null : request.Dto.Description.Trim(),
            Category = string.IsNullOrWhiteSpace(request.Dto.Category) ? null : request.Dto.Category.Trim(),
            Unit = request.Dto.Unit.Trim(),
            StockQuantity = request.Dto.StockQuantity,
            MinStockThreshold = request.Dto.MinStockThreshold,
            UnitPrice = request.Dto.UnitPrice,
            LocationId = request.Dto.LocationId,
            CreatedAt = now,
            UpdatedAt = now
        };

        var created = await _repository.AddAsync(entity, cancellationToken);
        return Result<SparePartDto>.Success(MapToDto(created), 201);
    }

    private static SparePartDto MapToDto(SparePart sp)
    {
        return new()
        {
            SparePartId = sp.SparePartId,
            PartCode = sp.PartCode,
            PartName = sp.PartName,
            Description = sp.Description,
            Category = sp.Category,
            Unit = sp.Unit,
            StockQuantity = sp.StockQuantity,
            MinStockThreshold = sp.MinStockThreshold,
            UnitPrice = sp.UnitPrice,
            LocationId = sp.LocationId,
            LocationCode = sp.Location?.LocationCode,
            LocationName = sp.Location?.LocationName,
            CreatedAt = sp.CreatedAt,
            UpdatedAt = sp.UpdatedAt
        };
    }
}

public sealed class CreateSparePartCommandValidator
    : AbstractValidator<CreateSparePartCommand>
{
    public CreateSparePartCommandValidator()
    {
        RuleFor(x => x.Dto.PartCode)
            .NotEmpty().WithMessage("Mã linh kiện không được để trống")
            .MaximumLength(50).WithMessage("Mã linh kiện không vượt quá 50 ký tự");
        RuleFor(x => x.Dto.PartName)
            .NotEmpty().WithMessage("Tên linh kiện không được để trống")
            .MaximumLength(200).WithMessage("Tên linh kiện không vượt quá 200 ký tự");
        RuleFor(x => x.Dto.Unit)
            .NotEmpty().WithMessage("Đơn vị tính không được để trống")
            .MaximumLength(50).WithMessage("Đơn vị tính không vượt quá 50 ký tự");
        RuleFor(x => x.Dto.Category).MaximumLength(100).WithMessage("Danh mục không vượt quá 100 ký tự");
        RuleFor(x => x.Dto.Description).MaximumLength(2000).WithMessage("Mô tả không vượt quá 2000 ký tự");
        RuleFor(x => x.Dto.StockQuantity)
            .GreaterThanOrEqualTo(0).WithMessage("Số lượng tồn kho không được âm");
        RuleFor(x => x.Dto.MinStockThreshold)
            .GreaterThanOrEqualTo(0).WithMessage("Ngưỡng tồn kho tối thiểu không được âm");
        RuleFor(x => x.Dto.UnitPrice)
            .GreaterThanOrEqualTo(0).WithMessage("Đơn giá không được âm");
    }
}
