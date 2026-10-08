using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.PurchaseProposals.DTOs;

namespace PianoBeauty.Application.Features.PurchaseProposals.Commands;

public sealed class ReviewPurchaseProposalDto
{
    public string? Reason { get; set; }
}

public sealed record ReviewPurchaseProposalCommand(
    long PurchaseProposalId,
    bool Approve,
    string? Reason) : IRequest<Result<PurchaseProposalDto>>;

public sealed class ReviewPurchaseProposalCommandHandler
    : IRequestHandler<ReviewPurchaseProposalCommand, Result<PurchaseProposalDto>>
{
    private readonly IPurchaseProposalRepository _repository;
    private readonly ICurrentUserService _currentUser;

    public ReviewPurchaseProposalCommandHandler(
        IPurchaseProposalRepository repository,
        ICurrentUserService currentUser)
    {
        _repository = repository;
        _currentUser = currentUser;
    }

    public async Task<Result<PurchaseProposalDto>> Handle(
        ReviewPurchaseProposalCommand request,
        CancellationToken cancellationToken)
    {
        if (_currentUser.UserId is null)
            return Result<PurchaseProposalDto>.Failure("Chưa đăng nhập", 401);

        var proposal = await _repository.GetByIdAsync(request.PurchaseProposalId, cancellationToken);
        if (proposal is null)
            return Result<PurchaseProposalDto>.Failure("Không tìm thấy đề xuất mua hàng", 404);

        if (!string.Equals(proposal.Status, "PendingApproval", StringComparison.OrdinalIgnoreCase))
            return Result<PurchaseProposalDto>.Failure("Chỉ đề xuất đang chờ duyệt mới có thể được xử lý", 409);

        if (!request.Approve && string.IsNullOrWhiteSpace(request.Reason))
            return Result<PurchaseProposalDto>.Failure("Phải nhập lý do từ chối", 400);

        proposal.Status = request.Approve ? "Approved" : "Rejected";
        proposal.RejectionReason = request.Approve ? null : request.Reason!.Trim();
        proposal.ReviewedBy = _currentUser.UserId.Value;
        proposal.ReviewedAt = DateTime.UtcNow;

        var updated = await _repository.UpdateAsync(proposal, cancellationToken);
        return Result<PurchaseProposalDto>.Success(PurchaseProposalMapper.ToDto(updated));
    }
}

public sealed class ReviewPurchaseProposalCommandValidator
    : AbstractValidator<ReviewPurchaseProposalCommand>
{
    public ReviewPurchaseProposalCommandValidator()
    {
        RuleFor(item => item.PurchaseProposalId).GreaterThan(0);
        RuleFor(item => item.Reason).MaximumLength(1000);
    }
}
