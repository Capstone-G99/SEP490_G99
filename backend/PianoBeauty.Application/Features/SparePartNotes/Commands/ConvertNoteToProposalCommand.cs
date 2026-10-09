using FluentValidation;
using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.PurchaseProposals.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Features.SparePartNotes.Commands;

/// <summary>
/// Lệnh chuyển Note → PurchaseProposal. Đây là luồng chính của tính năng Note đề xuất (FE4):
/// Manager chọn các Linh kiện dưới ngưỡng, lưu vào Note, sau đó 1 click Convert sẽ tạo
/// PurchaseProposal (Status=Draft/PendingApproval) với sparePartItems pre-filled.
/// </summary>
public sealed record ConvertNoteToProposalCommand(long SparePartNoteId)
    : IRequest<Result<PurchaseProposalDto>>;

public sealed class ConvertNoteToProposalCommandHandler
    : IRequestHandler<ConvertNoteToProposalCommand, Result<PurchaseProposalDto>>
{
    private readonly ISparePartNoteRepository _noteRepository;
    private readonly IPurchaseProposalRepository _proposalRepository;
    private readonly ICurrentUserService _currentUser;

    public ConvertNoteToProposalCommandHandler(
        ISparePartNoteRepository noteRepository,
        IPurchaseProposalRepository proposalRepository,
        ICurrentUserService currentUser)
    {
        _noteRepository = noteRepository;
        _proposalRepository = proposalRepository;
        _currentUser = currentUser;
    }

    /// <summary>
    /// Convert Note đề xuất Linh kiện thành PurchaseProposal theo UC-XX (FE4).
    ///   - Rule A: User phải authenticated (401).
    ///   - Rule B: Note phải tồn tại (404).
    ///   - Rule C: Note phải ở trạng thái Draft (409 nếu Converted/Archived — không convert lặp).
    ///   - Rule D: Note phải có ít nhất 1 item (400 nếu rỗng).
    ///   - Rule E: Tạo PurchaseProposal với Status="PendingApproval", sparePartItems map từ Note items.
    ///   - Rule F: Snapshot PartName/Unit từ NoteItem vào PurchaseProposalSparePartItem.NoteSnapshot.
    ///   - Rule G: Sau khi convert, đánh dấu Note.Status="Converted", ConvertedToProposalId, ConvertedAt.
    /// Trả 201 + PurchaseProposalDto khi OK.
    /// </summary>
    public async Task<Result<PurchaseProposalDto>> Handle(
        ConvertNoteToProposalCommand request,
        CancellationToken cancellationToken)
    {
        if (!_currentUser.IsAuthenticated || _currentUser.UserId is null)
            return Result<PurchaseProposalDto>.Failure("Chưa đăng nhập", 401);

        var note = await _noteRepository.GetByIdAsync(request.SparePartNoteId, cancellationToken);
        if (note is null)
            return Result<PurchaseProposalDto>.Failure("Không tìm thấy Note", 404);

        if (!string.Equals(note.Status, "Draft", StringComparison.OrdinalIgnoreCase))
            return Result<PurchaseProposalDto>.Failure(
                $"Note đã ở trạng thái {note.Status}; chỉ Note Draft mới có thể convert", 409);

        if (note.Items.Count == 0)
            return Result<PurchaseProposalDto>.Failure(
                "Note phải có ít nhất một dòng linh kiện để tạo đề xuất", 400);

        var now = DateTime.UtcNow;
        var dailyCount = await _proposalRepository.CountForDateAsync(
            DateOnly.FromDateTime(now), cancellationToken);
        var proposal = new PurchaseProposal
        {
            ProposalCode = $"PP-{now:yyyyMMdd}-{dailyCount + 1:D4}",
            WarehouseId = note.WarehouseId,
            Title = note.Title,
            Description = string.IsNullOrWhiteSpace(note.Description)
                ? $"Tạo tự động từ Note #{note.SparePartNoteId}"
                : note.Description,
            Status = "PendingApproval",
            CreatedBy = _currentUser.UserId.Value,
            CreatedAt = now,
            UpdatedAt = now
        };

        foreach (var item in note.Items)
        {
            proposal.SparePartItems.Add(new PurchaseProposalSparePartItem
            {
                SparePartId = item.SparePartId,
                PartName = item.PartNameSnapshot,
                Category = null,
                Unit = item.UnitSnapshot,
                RecommendedQuantity = item.RecommendedQuantity,
                PurchasePrice = item.EstimatedUnitPrice,
                NoteSnapshot = string.IsNullOrWhiteSpace(item.Note)
                    ? $"Dòng linh kiện từ Note #{note.SparePartNoteId}."
                    : item.Note
            });
        }

        var createdProposal = await _proposalRepository.CreateAsync(proposal, cancellationToken);
        await _noteRepository.MarkConvertedAsync(note.SparePartNoteId, createdProposal.PurchaseProposalId, cancellationToken);
        return Result<PurchaseProposalDto>.Success(
            PurchaseProposalMapper.ToDto(createdProposal), 201);
    }
}

public sealed class ConvertNoteToProposalCommandValidator
    : AbstractValidator<ConvertNoteToProposalCommand>
{
    public ConvertNoteToProposalCommandValidator()
    {
        RuleFor(x => x.SparePartNoteId).GreaterThan(0);
    }
}