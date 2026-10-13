using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.WarehouseLocations.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.WarehouseLocations.Commands;

public record CreateWarehouseLocationCommand(CreateWarehouseLocationDto Dto) : IRequest<Result<WarehouseLocationDto>>;

public class CreateWarehouseLocationCommandHandler : IRequestHandler<CreateWarehouseLocationCommand, Result<WarehouseLocationDto>>
{
    private readonly IWarehouseLocationRepository _locationRepository;

    public CreateWarehouseLocationCommandHandler(IWarehouseLocationRepository locationRepository)
    {
        _locationRepository = locationRepository;
    }

    public async Task<Result<WarehouseLocationDto>> Handle(CreateWarehouseLocationCommand request, CancellationToken cancellationToken = default)
    {
        if (await _locationRepository.ExistsByCodeAsync(request.Dto.LocationCode))
        {
            return Result<WarehouseLocationDto>.Failure("Mã vị trí đã tồn tại", 409);
        }

        var locationType = string.Equals(request.Dto.LocationType, "SPARE_PART", StringComparison.OrdinalIgnoreCase)
            ? "SPARE_PART"
            : "INSTRUMENT";

        var location = new WarehouseLocation
        {
            LocationCode = request.Dto.LocationCode.Trim(),
            LocationName = request.Dto.LocationName?.Trim(),
            Description = request.Dto.Description?.Trim(),
            LocationType = locationType,
            Zone = request.Dto.Zone?.Trim(),
            Aisle = locationType == "SPARE_PART" ? request.Dto.Aisle?.Trim() : null,
            Rack = locationType == "SPARE_PART" ? request.Dto.Rack?.Trim() : null,
            QuantityBox = locationType == "SPARE_PART" ? request.Dto.QuantityBox : null,
            IsActive = true
        };

        var created = await _locationRepository.AddAsync(location);

        var dto = new WarehouseLocationDto
        {
            LocationId = created.LocationId,
            LocationCode = created.LocationCode,
            LocationName = created.LocationName,
            Description = created.Description,
            LocationType = created.LocationType,
            Zone = created.Zone,
            Aisle = created.Aisle,
            Rack = created.Rack,
            QuantityBox = created.QuantityBox,
            IsActive = created.IsActive
        };

        return Result<WarehouseLocationDto>.Success(dto, 201);
    }
}

public class CreateWarehouseLocationCommandValidator : AbstractValidator<CreateWarehouseLocationCommand>
{
    public CreateWarehouseLocationCommandValidator()
    {
        RuleFor(x => x.Dto.LocationCode)
            .NotEmpty().WithMessage("Mã vị trí không được để trống")
            .MaximumLength(50).WithMessage("Mã vị trí không được vượt quá 50 ký tự");

        RuleFor(x => x.Dto.LocationName)
            .MaximumLength(150).WithMessage("Tên vị trí không được vượt quá 150 ký tự");

        RuleFor(x => x.Dto.Description)
            .MaximumLength(500).WithMessage("Mô tả không được vượt quá 500 ký tự");

        RuleFor(x => x.Dto.Zone)
            .MaximumLength(100).WithMessage("Khu vực (Zone) không được vượt quá 100 ký tự");

        RuleFor(x => x.Dto.Aisle)
            .MaximumLength(50).WithMessage("Dãy (Aisle) không được vượt quá 50 ký tự");

        RuleFor(x => x.Dto.Rack)
            .MaximumLength(50).WithMessage("Kệ (Rack) không được vượt quá 50 ký tự");

        RuleFor(x => x.Dto.QuantityBox)
            .GreaterThanOrEqualTo(0).When(x => x.Dto.QuantityBox.HasValue).WithMessage("Số lượng thùng (QuantityBox) phải lớn hơn hoặc bằng 0");
    }
}
