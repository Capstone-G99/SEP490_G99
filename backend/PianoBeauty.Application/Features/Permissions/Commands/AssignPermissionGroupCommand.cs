using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.Permissions.Commands;

public sealed class AssignPermissionGroupDto
{
    public List<long> PermissionIds { get; set; } = [];
}

public sealed record AssignPermissionGroupCommand(string GroupCode, AssignPermissionGroupDto Dto)
    : IRequest<Result>;

public sealed class AssignPermissionGroupCommandHandler
    : IRequestHandler<AssignPermissionGroupCommand, Result>
{
    private readonly IPermissionRepository _repository;

    public AssignPermissionGroupCommandHandler(IPermissionRepository repository)
    {
        _repository = repository;
    }

    public async Task<Result> Handle(AssignPermissionGroupCommand request, CancellationToken cancellationToken)
    {
        var permissionIds = request.Dto.PermissionIds.Distinct().ToList();
        if (!await _repository.AllExistAsync(permissionIds, cancellationToken))
        {
            return Result.Failure("Một hoặc nhiều quyền không tồn tại", 404);
        }

        await _repository.AssignGroupAsync(request.GroupCode.Trim().ToLowerInvariant(), permissionIds, cancellationToken);
        return Result.Success();
    }
}

public sealed class AssignPermissionGroupCommandValidator : AbstractValidator<AssignPermissionGroupCommand>
{
    public AssignPermissionGroupCommandValidator()
    {
        RuleFor(request => request.GroupCode)
            .NotEmpty().MaximumLength(50).Matches("^[A-Za-z0-9_-]+$");
        RuleFor(request => request.Dto.PermissionIds)
            .NotNull().Must(ids => ids.All(id => id > 0));
    }
}
