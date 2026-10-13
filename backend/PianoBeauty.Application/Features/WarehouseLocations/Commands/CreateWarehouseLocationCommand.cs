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
    private readonly IWarehouseRepository _warehouseRepository;

    public CreateWarehouseLocationCommandHandler(
        IWarehouseLocationRepository locationRepository,
        IWarehouseRepository warehouseRepository)
    {
        _locationRepository = locationRepository;
        _warehouseRepository = warehouseRepository;
    }

    public async Task<Result<WarehouseLocationDto>> Handle(CreateWarehouseLocationCommand request, CancellationToken cancellationToken = default)
    {
        var zoneCode = WarehouseLocationCode.NormalizePart(request.Dto.ZoneCode);
        var aisleCode = WarehouseLocationCode.NormalizeAisle(request.Dto.AisleCode);
        var rackCode = WarehouseLocationCode.NormalizePrefixed(request.Dto.RackCode, "R");
        var binCode = WarehouseLocationCode.NormalizePrefixed(request.Dto.BinCode, "B");
        var storageType = string.IsNullOrEmpty(aisleCode)
            ? (string.Equals(request.Dto.StorageType, "Instrument", StringComparison.OrdinalIgnoreCase) ? "Instrument" : "Structure")
            : binCode is not null
                ? "SparePart"
                : "Structure";
        var locationCode = WarehouseLocationCode.Build(storageType, zoneCode, aisleCode, rackCode, binCode);
        if (!await _warehouseRepository.ExistsAsync(request.Dto.WarehouseId))
        {
            return Result<WarehouseLocationDto>.Failure("Không tìm thấy kho", 404);
        }

        if (await _locationRepository.ExistsByWarehouseAndCodeAsync(request.Dto.WarehouseId, locationCode))
        {
            return Result<WarehouseLocationDto>.Failure("Mã vị trí đã tồn tại trong kho này", 409);
        }

        var parentCode = binCode is not null
            ? WarehouseLocationCode.Build("Structure", zoneCode, aisleCode, rackCode, null)
            : rackCode is not null
                ? WarehouseLocationCode.Build("Instrument", zoneCode, aisleCode, null, null)
                : !string.IsNullOrEmpty(aisleCode) ? zoneCode : null;
        if (parentCode is not null && !await _locationRepository.ExistsByWarehouseAndCodeAsync(request.Dto.WarehouseId, parentCode))
        {
            return Result<WarehouseLocationDto>.Failure($"Phải tạo vị trí cấp cha {parentCode} trước", 400);
        }

        var location = new WarehouseLocation
        {
            WarehouseId = request.Dto.WarehouseId,
            LocationCode = locationCode,
            StorageType = storageType,
            ZoneCode = zoneCode,
            AisleCode = aisleCode,
            RackCode = rackCode,
            BinCode = binCode,
            LocationName = request.Dto.LocationName,
            Description = request.Dto.Description,
            IsActive = true
        };

        var created = await _locationRepository.AddAsync(location);

        var dto = new WarehouseLocationDto
        {
            LocationId = created.LocationId,
            WarehouseId = created.WarehouseId,
            LocationCode = created.LocationCode,
            StorageType = created.StorageType,
            ZoneCode = created.ZoneCode,
            AisleCode = created.AisleCode,
            RackCode = created.RackCode,
            BinCode = created.BinCode,
            LocationName = created.LocationName,
            Description = created.Description,
            IsActive = created.IsActive
        };

        return Result<WarehouseLocationDto>.Success(dto, 201);
    }
}

public class CreateWarehouseLocationCommandValidator : AbstractValidator<CreateWarehouseLocationCommand>
{
    public CreateWarehouseLocationCommandValidator()
    {
        RuleFor(x => x.Dto.WarehouseId)
            .GreaterThan(0).WithMessage("Kho không hợp lệ");

        RuleFor(x => x.Dto.ZoneCode).NotEmpty().MaximumLength(10);
        RuleFor(x => x.Dto.AisleCode).MaximumLength(10);
        RuleFor(x => x.Dto.RackCode).MaximumLength(10);
        RuleFor(x => x.Dto.BinCode).MaximumLength(10);
        RuleFor(x => x.Dto.AisleCode)
            .NotEmpty().WithMessage("Phải nhập Dãy trước khi nhập Kệ")
            .When(x => !string.IsNullOrWhiteSpace(x.Dto.RackCode));
        RuleFor(x => x.Dto.RackCode)
            .NotEmpty().WithMessage("Phải nhập Kệ trước khi nhập Ngăn")
            .When(x => !string.IsNullOrWhiteSpace(x.Dto.BinCode));

        RuleFor(x => x.Dto.LocationName)
            .MaximumLength(150).WithMessage("Tên vị trí không được vượt quá 150 ký tự");

        RuleFor(x => x.Dto.Description)
            .MaximumLength(500).WithMessage("Mô tả không được vượt quá 500 ký tự");
    }
}

internal static class WarehouseLocationCode
{
    internal static string NormalizeStorageType(string value) => value.Trim() == "SparePart" ? "SparePart" : "Instrument";
    internal static string NormalizePart(string? value) => value?.Trim().ToUpperInvariant() ?? string.Empty;
    internal static string NormalizeAisle(string? value) => int.TryParse(value?.Trim(), out var number) ? number.ToString("D2") : NormalizePart(value);
    internal static string? NormalizePrefixed(string? value, string prefix)
    {
        var normalized = NormalizePart(value);
        if (string.IsNullOrEmpty(normalized)) return null;
        if (normalized.StartsWith(prefix)) normalized = normalized[prefix.Length..];
        return int.TryParse(normalized, out var number) ? $"{prefix}{number:D2}" : $"{prefix}{normalized}";
    }
    internal static string Build(string storageType, string zone, string aisle, string? rack, string? bin) =>
        string.Join("-", new[] { zone, aisle, rack, bin }.Where(part => !string.IsNullOrWhiteSpace(part)));
}
