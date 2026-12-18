using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.SpareParts.DTOs;

namespace PianoBeauty.Application.Features.SpareParts.Commands;

public sealed record UpdateSparePartCommand(long Id, UpdateSparePartDto Dto)
    : IRequest<Result<SparePartDto>>;

public sealed class UpdateSparePartCommandHandler
    : IRequestHandler<UpdateSparePartCommand, Result<SparePartDto>>
{
    private readonly ISparePartRepository _repository;

    public UpdateSparePartCommandHandler(ISparePartRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<SparePartDto>> Handle(
        UpdateSparePartCommand request,
        CancellationToken cancellationToken)
    {
        var entity = await _repository.GetByIdAsync(request.Id, cancellationToken);
        if (entity is null)
        {
            return Result<SparePartDto>.Failure("Không tìm thấy linh kiện", 404);
        }

        if (!string.IsNullOrWhiteSpace(request.Dto.PartCode))
        {
            if (await _repository.ExistsByCodeAsync(request.Dto.PartCode.Trim(), request.Id, cancellationToken))
            {
                return Result<SparePartDto>.Failure("Mã linh kiện đã tồn tại", 409);
            }

            entity.PartCode = request.Dto.PartCode.Trim();
        }

        if (!string.IsNullOrWhiteSpace(request.Dto.PartName))
        {
            entity.PartName = request.Dto.PartName.Trim();
        }

        if (request.Dto.Description != null)
        {
            entity.Description = string.IsNullOrWhiteSpace(request.Dto.Description) ? null : request.Dto.Description.Trim();
        }

        if (request.Dto.Category != null)
        {
            entity.Category = string.IsNullOrWhiteSpace(request.Dto.Category) ? null : request.Dto.Category.Trim();
        }

        if (!string.IsNullOrWhiteSpace(request.Dto.Unit))
        {
            entity.Unit = request.Dto.Unit.Trim();
        }

        if (request.Dto.MinStockThreshold.HasValue)
        {
            entity.MinStockThreshold = request.Dto.MinStockThreshold.Value;
        }

        if (request.Dto.UnitPrice.HasValue)
        {
            entity.UnitPrice = request.Dto.UnitPrice.Value;
        }

        if (request.Dto.LocationId.HasValue)
        {
            entity.LocationId = request.Dto.LocationId.Value == 0 ? null : request.Dto.LocationId.Value;
        }

        var updated = await _repository.UpdateAsync(entity, cancellationToken);
        return Result<SparePartDto>.Success(MapToDto(updated));
    }

    private static SparePartDto MapToDto(Domain.Entities.SparePart sp)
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

public sealed class UpdateSparePartCommandValidator
    : AbstractValidator<UpdateSparePartCommand>
{
    public UpdateSparePartCommandValidator()
    {
        RuleFor(x => x.Id).GreaterThan(0);
        RuleFor(x => x.Dto.PartCode).MaximumLength(50).When(x => x.Dto.PartCode != null);
        RuleFor(x => x.Dto.PartName).MaximumLength(200).When(x => x.Dto.PartName != null);
        RuleFor(x => x.Dto.Unit).MaximumLength(50).When(x => x.Dto.Unit != null);
        RuleFor(x => x.Dto.Category).MaximumLength(100).When(x => x.Dto.Category != null);
        RuleFor(x => x.Dto.Description).MaximumLength(2000).When(x => x.Dto.Description != null);
        RuleFor(x => x.Dto.MinStockThreshold)
            .GreaterThanOrEqualTo(0).When(x => x.Dto.MinStockThreshold.HasValue)
            .WithMessage("Ngưỡng tồn kho tối thiểu không được âm");
        RuleFor(x => x.Dto.UnitPrice)
            .GreaterThanOrEqualTo(0).When(x => x.Dto.UnitPrice.HasValue)
            .WithMessage("Đơn giá không được âm");
    }
}
