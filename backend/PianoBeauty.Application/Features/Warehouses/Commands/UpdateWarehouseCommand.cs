using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Warehouses.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Warehouses.Commands;

public record UpdateWarehouseCommand(long Id, UpdateWarehouseDto Dto) : IRequest<Result<WarehouseDto>>;

public class UpdateWarehouseCommandHandler : IRequestHandler<UpdateWarehouseCommand, Result<WarehouseDto>>
{
    private readonly IWarehouseRepository _repository;

    public UpdateWarehouseCommandHandler(IWarehouseRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<WarehouseDto>> Handle(
        UpdateWarehouseCommand request,
        CancellationToken cancellationToken = default)
    {
        var warehouse = await _repository.GetByIdAsync(request.Id);
        if (warehouse == null)
        {
            return Result<WarehouseDto>.Failure("Không tìm thấy kho", 404);
        }

        warehouse.Address = request.Dto.Address;
        warehouse.Status = request.Dto.Status;

        await _repository.UpdateAsync(warehouse);

        var dto = new WarehouseDto
        {
            WarehouseId = warehouse.WarehouseId,
            WarehouseCode = warehouse.WarehouseCode,
            WarehouseName = warehouse.WarehouseName,
            Address = warehouse.Address,
            Status = warehouse.Status,
            CreatedAt = warehouse.CreatedAt,
            UpdatedAt = warehouse.UpdatedAt
        };

        return Result<WarehouseDto>.Success(dto);
    }
}

public class UpdateWarehouseCommandValidator : AbstractValidator<UpdateWarehouseCommand>
{
    public UpdateWarehouseCommandValidator()
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

        RuleFor(x => x.Dto.Address)
            .MaximumLength(500).WithMessage("Địa chỉ không được vượt quá 500 ký tự");

        RuleFor(x => x.Dto.Status)
            .Must(s => s == "Active" || s == "Inactive")
            .WithMessage("Trạng thái phải là Active hoặc Inactive");
    }
}
