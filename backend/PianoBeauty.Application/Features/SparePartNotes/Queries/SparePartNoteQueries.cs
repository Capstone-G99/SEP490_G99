using MediatR;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.SparePartNotes.DTOs;

namespace PianoBeauty.Application.Features.SparePartNotes.Queries;

public sealed record GetSparePartNotesQuery(string? Status = null)
    : IRequest<Result<IReadOnlyList<SparePartNoteDto>>>;

public sealed class GetSparePartNotesQueryHandler
    : IRequestHandler<GetSparePartNotesQuery, Result<IReadOnlyList<SparePartNoteDto>>>
{
    private readonly ISparePartNoteRepository _repository;

    public GetSparePartNotesQueryHandler(ISparePartNoteRepository repository)
    {
        _repository = repository;
    }

    /// <summary>
    /// Truy vấn danh sách Note đề xuất Linh kiện (UC-XX).
    ///   - Rule A: Lọc theo `status` chính xác; null/empty = trả tất cả.
    ///   - Rule B: Sắp xếp theo CreatedAt desc.
    /// Trả 200 + danh sách DTO.
    /// </summary>
    public async Task<Result<IReadOnlyList<SparePartNoteDto>>> Handle(
        GetSparePartNotesQuery request,
        CancellationToken cancellationToken)
    {
        var notes = await _repository.GetAllAsync(request.Status, cancellationToken);
        return Result<IReadOnlyList<SparePartNoteDto>>.Success(
            notes.Select(SparePartNoteMapper.ToDto).ToList());
    }
}

public sealed record GetSparePartNoteByIdQuery(long Id)
    : IRequest<Result<SparePartNoteDto>>;

public sealed class GetSparePartNoteByIdQueryHandler
    : IRequestHandler<GetSparePartNoteByIdQuery, Result<SparePartNoteDto>>
{
    private readonly ISparePartNoteRepository _repository;

    public GetSparePartNoteByIdQueryHandler(ISparePartNoteRepository repository)
    {
        _repository = repository;
    }

    /// <summary>
    /// Truy vấn chi tiết một Note (UC-XX). Trả 404 nếu không tìm thấy.
    /// </summary>
    public async Task<Result<SparePartNoteDto>> Handle(
        GetSparePartNoteByIdQuery request,
        CancellationToken cancellationToken)
    {
        var note = await _repository.GetByIdAsync(request.Id, cancellationToken);
        if (note is null)
        {
            return Result<SparePartNoteDto>.Failure("Không tìm thấy Note", 404);
        }

        return Result<SparePartNoteDto>.Success(SparePartNoteMapper.ToDto(note));
    }
}
