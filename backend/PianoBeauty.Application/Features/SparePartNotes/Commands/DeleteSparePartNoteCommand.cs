using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.Application.Features.SparePartNotes.Commands;

public sealed record DeleteSparePartNoteCommand(long Id) : IRequest<Result<bool>>;

public sealed class DeleteSparePartNoteCommandHandler
    : IRequestHandler<DeleteSparePartNoteCommand, Result<bool>>
{
    private readonly ISparePartNoteRepository _noteRepository;

    public DeleteSparePartNoteCommandHandler(ISparePartNoteRepository noteRepository)
    {
        _noteRepository = noteRepository;
    }

    /// <summary>
    /// Xóa Note đề xuất (UC-XX).
    ///   - Rule A: Note phải tồn tại (404).
    ///   - Rule B: Chỉ cho xóa Note ở trạng thái Draft/Archived; Converted KHÔNG cho xóa (giữ audit trail) → 409.
    /// Trả 204 khi OK; 404/409 khi vi phạm rule.
    /// </summary>
    public async Task<Result<bool>> Handle(
        DeleteSparePartNoteCommand request,
        CancellationToken cancellationToken)
    {
        var note = await _noteRepository.GetByIdAsync(request.Id, cancellationToken);
        if (note is null)
        {
            return Result<bool>.Failure("Không tìm thấy Note", 404);
        }

        if (string.Equals(note.Status, "Converted", StringComparison.OrdinalIgnoreCase))
        {
            return Result<bool>.Failure(
                        "Note đã được chuyển thành đề xuất; không thể xóa (giữ lịch sử)", 409);
        }

        var deleted = await _noteRepository.DeleteAsync(request.Id, cancellationToken);
        return deleted
            ? Result<bool>.Success(true, 204)
            : Result<bool>.Failure("Không thể xóa Note", 500);
    }
}
