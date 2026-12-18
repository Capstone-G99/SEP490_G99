using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Suppliers.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Suppliers.Commands;

public record UpdateSupplierCommand(long Id, UpdateSupplierDto Dto) : IRequest<Result<SupplierDto>>;

public class UpdateSupplierCommandHandler : IRequestHandler<UpdateSupplierCommand, Result<SupplierDto>>
{
    private readonly ISupplierRepository _repository;

    public UpdateSupplierCommandHandler(ISupplierRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<SupplierDto>> Handle(
        UpdateSupplierCommand request,
        CancellationToken cancellationToken = default)
    {
        var supplier = await _repository.GetByIdAsync(request.Id);
        if (supplier == null)
        {
            return Result<SupplierDto>.Failure("Không tìm thấy nhà cung cấp", 404);
        }

        if (await _repository.ExistsByNameAsync(request.Dto.SupplierName, request.Id))
        {
            return Result<SupplierDto>.Failure("Tên nhà cung cấp đã tồn tại", 409);
        }

        if (!string.IsNullOrEmpty(request.Dto.SupplierCode) &&
            await _repository.ExistsByCodeAsync(request.Dto.SupplierCode, request.Id))
        {
            return Result<SupplierDto>.Failure("Mã nhà cung cấp đã tồn tại", 409);
        }

        supplier.SupplierCode = request.Dto.SupplierCode;
        supplier.SupplierName = request.Dto.SupplierName;
        supplier.Phone = request.Dto.Phone;
        supplier.Email = request.Dto.Email;
        supplier.Address = request.Dto.Address;
        supplier.Status = request.Dto.Status;

        await _repository.UpdateAsync(supplier);

        var dto = new SupplierDto
        {
            SupplierId = supplier.SupplierId,
            SupplierCode = supplier.SupplierCode,
            SupplierName = supplier.SupplierName,
            Phone = supplier.Phone,
            Email = supplier.Email,
            Address = supplier.Address,
            Status = supplier.Status,
            CreatedAt = supplier.CreatedAt,
            UpdatedAt = supplier.UpdatedAt
        };

        return Result<SupplierDto>.Success(dto);
    }
}

public class UpdateSupplierCommandValidator : AbstractValidator<UpdateSupplierCommand>
{
    public UpdateSupplierCommandValidator()
    {
        RuleFor(x => x.Id)
            .GreaterThan(0).WithMessage("ID không hợp lệ");

        RuleFor(x => x.Dto.SupplierName)
            .NotEmpty().WithMessage("Tên nhà cung cấp không được để trống")
            .MaximumLength(255).WithMessage("Tên nhà cung cấp không được vượt quá 255 ký tự");

        RuleFor(x => x.Dto.SupplierCode)
            .MaximumLength(50).WithMessage("Mã nhà cung cấp không được vượt quá 50 ký tự");

        RuleFor(x => x.Dto.Email)
            .EmailAddress().When(x => !string.IsNullOrEmpty(x.Dto.Email))
            .WithMessage("Email không hợp lệ");

        RuleFor(x => x.Dto.Phone)
            .MaximumLength(30).WithMessage("Số điện thoại không được vượt quá 30 ký tự");

        RuleFor(x => x.Dto.Address)
            .MaximumLength(500).WithMessage("Địa chỉ không được vượt quá 500 ký tự");

        RuleFor(x => x.Dto.Status)
            .Must(s => s == "Active" || s == "Inactive")
            .WithMessage("Trạng thái phải là Active hoặc Inactive");
    }
}
