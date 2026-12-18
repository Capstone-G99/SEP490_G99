using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Warehouses.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Warehouses.Commands;

public record CreateWarehouseCommand(CreateWarehouseDto Dto) : IRequest<Result<WarehouseDto>>;

public class CreateWarehouseCommandHandler : IRequestHandler<CreateWarehouseCommand, Result<WarehouseDto>>
{
    private readonly IWarehouseRepository _repository;

    public CreateWarehouseCommandHandler(IWarehouseRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<WarehouseDto>> Handle(
        CreateWarehouseCommand request,
        CancellationToken cancellationToken = default)
    {
        if (await _repository.ExistsByCodeAsync(request.Dto.WarehouseCode))
        {
            return Result<WarehouseDto>.Failure("Mã kho đã tồn tại", 409);
        }

        if (await _repository.ExistsByNameAsync(request.Dto.WarehouseName))
        {
            return Result<WarehouseDto>.Failure("Tên kho đã tồn tại", 409);
        }

        var warehouse = new Warehouse
        {
            WarehouseCode = request.Dto.WarehouseCode,
            WarehouseName = request.Dto.WarehouseName,
            Address = request.Dto.Address,
            Status = request.Dto.Status ?? "Active"
        };

        var created = await _repository.AddAsync(warehouse);

        var dto = new WarehouseDto
        {
            WarehouseId = created.WarehouseId,
            WarehouseCode = created.WarehouseCode,
            WarehouseName = created.WarehouseName,
            Address = created.Address,
            Status = created.Status,
            CreatedAt = created.CreatedAt,
            UpdatedAt = created.UpdatedAt
        };

        return Result<WarehouseDto>.Success(dto, 201);
    }
}

public class CreateWarehouseCommandValidator : AbstractValidator<CreateWarehouseCommand>
{
    public CreateWarehouseCommandValidator()
    {
        RuleFor(x => x.Dto.WarehouseCode)
            .NotEmpty().WithMessage("Mã kho không được để trống")
            .MaximumLength(50).WithMessage("Mã kho không được vượt quá 50 ký tự");

        RuleFor(x => x.Dto.WarehouseName)
            .NotEmpty().WithMessage("Tên kho không được để trống")
            .MaximumLength(150).WithMessage("Tên kho không được vượt quá 150 ký tự");

        RuleFor(x => x.Dto.Address)
            .MaximumLength(500).WithMessage("Địa chỉ không được vượt quá 500 ký tự");

        RuleFor(x => x.Dto.Status)
            .Must(s => s == "Active" || s == "Inactive")
            .WithMessage("Trạng thái phải là Active hoặc Inactive");
    }
}
