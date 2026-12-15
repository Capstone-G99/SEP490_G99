using FluentValidation;
using MediatR;
using Mapster;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.Application.Features.Receiving.Commands;

public sealed record CreateAccessoryCommand(CreateAccessoryDto Input) : IRequest<Result<AccessoryDto>>;

public sealed class CreateAccessoryCommandHandler(IAccessoryRepository store)
    : IRequestHandler<CreateAccessoryCommand, Result<AccessoryDto>>
{
    public async Task<Result<AccessoryDto>> Handle(CreateAccessoryCommand request, CancellationToken ct)
    {
        var item = request.Input.ToEntity();
        await store.AddAsync(item, ct);
        return Result<AccessoryDto>.Success(item.Adapt<AccessoryDto>(), 201);
    }
}

public sealed class CreateAccessoryCommandValidator : AbstractValidator<CreateAccessoryCommand>
{
    public CreateAccessoryCommandValidator() => RuleFor(r => r.Input.AccessoryName)
        .NotEmpty().WithMessage("Tên phụ kiện không được để trống");
}
