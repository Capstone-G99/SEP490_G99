using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Suppliers.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.Suppliers.Commands;

public record CreateSupplierCommand(CreateSupplierDto Dto) : IRequest<Result<SupplierDto>>;

public class CreateSupplierCommandHandler : IRequestHandler<CreateSupplierCommand, Result<SupplierDto>>
{
    private readonly ISupplierRepository _repository;

    public CreateSupplierCommandHandler(ISupplierRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result<SupplierDto>> Handle(CreateSupplierCommand request, CancellationToken cancellationToken = default)
    {
        if (await _repository.ExistsByNameAsync(request.Dto.SupplierName))
        {
            return Result<SupplierDto>.Failure("Nhà cung cấp với tên này đã tồn tại", 409);
        }

        if (!string.IsNullOrEmpty(request.Dto.SupplierCode) &&
            await _repository.ExistsByCodeAsync(request.Dto.SupplierCode))
        {
            return Result<SupplierDto>.Failure("Mã nhà cung cấp đã tồn tại", 409);
        }

        var supplier = new Supplier
        {
            SupplierCode = request.Dto.SupplierCode,
            SupplierName = request.Dto.SupplierName,
            Phone = request.Dto.Phone,
            Email = request.Dto.Email,
            Address = request.Dto.Address,
            Status = request.Dto.Status ?? "Active"
        };

        var created = await _repository.AddAsync(supplier);

        var dto = new SupplierDto
        {
            SupplierId = created.SupplierId,
            SupplierCode = created.SupplierCode,
            SupplierName = created.SupplierName,
            Phone = created.Phone,
            Email = created.Email,
            Address = created.Address,
            Status = created.Status,
            CreatedAt = created.CreatedAt,
            UpdatedAt = created.UpdatedAt
        };

        return Result<SupplierDto>.Success(dto, 201);
    }
}

public class CreateSupplierCommandValidator : AbstractValidator<CreateSupplierCommand>
{
    public CreateSupplierCommandValidator()
    {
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
