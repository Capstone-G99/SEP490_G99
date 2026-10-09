using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class SparePartNoteRepository : ISparePartNoteRepository
{
    private readonly PianoBeautyDbContext _context;

    public SparePartNoteRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<IReadOnlyList<SparePartNote>> GetAllAsync(
        string? status = null,
        CancellationToken cancellationToken = default)
    {
        var query = _context.SparePartNotes
            .AsNoTracking()
            .Include(n => n.Items)
            .Include(n => n.Warehouse)
            .Include(n => n.Creator)
            .Include(n => n.PreferredSupplier);

        if (!string.IsNullOrWhiteSpace(status))
            return await query
                .Where(n => n.Status == status)
                .OrderByDescending(n => n.CreatedAt)
                .ToListAsync(cancellationToken);

        return await query
            .OrderByDescending(n => n.CreatedAt)
            .ToListAsync(cancellationToken);
    }

    public Task<SparePartNote?> GetByIdAsync(long id, CancellationToken cancellationToken = default) =>
        _context.SparePartNotes
            .Include(n => n.Items)
            .Include(n => n.Warehouse)
            .Include(n => n.Creator)
            .Include(n => n.PreferredSupplier)
            .FirstOrDefaultAsync(n => n.SparePartNoteId == id, cancellationToken);

    public async Task<SparePartNote> AddAsync(SparePartNote note, CancellationToken cancellationToken = default)
    {
        _context.SparePartNotes.Add(note);
        await _context.SaveChangesAsync(cancellationToken);
        return note;
    }

    public async Task<SparePartNote> UpdateAsync(SparePartNote note, CancellationToken cancellationToken = default)
    {
        note.UpdatedAt = DateTime.UtcNow;

        // Replace items strategy: load existing, clear, add new from input
        var existing = await _context.SparePartNotes
            .Include(n => n.Items)
            .FirstOrDefaultAsync(n => n.SparePartNoteId == note.SparePartNoteId, cancellationToken);

        if (existing is null)
            throw new InvalidOperationException($"SparePartNote {note.SparePartNoteId} not found");

        existing.Title = note.Title;
        existing.Description = note.Description;
        existing.WarehouseId = note.WarehouseId;
        existing.PreferredSupplierId = note.PreferredSupplierId;
        existing.Status = note.Status;
        existing.UpdatedAt = note.UpdatedAt;

        _context.SparePartNoteItems.RemoveRange(existing.Items);
        foreach (var item in note.Items)
        {
            item.SparePartNoteItemId = 0;
            item.SparePartNoteId = existing.SparePartNoteId;
            _context.SparePartNoteItems.Add(item);
        }

        await _context.SaveChangesAsync(cancellationToken);
        return existing;
    }

    public async Task<bool> DeleteAsync(long id, CancellationToken cancellationToken = default)
    {
        var note = await _context.SparePartNotes
            .Include(n => n.Items)
            .FirstOrDefaultAsync(n => n.SparePartNoteId == id, cancellationToken);
        if (note is null) return false;

        _context.SparePartNotes.Remove(note);
        await _context.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task<SparePartNote> MarkConvertedAsync(
        long noteId,
        long proposalId,
        CancellationToken cancellationToken = default)
    {
        var note = await _context.SparePartNotes
            .FirstOrDefaultAsync(n => n.SparePartNoteId == noteId, cancellationToken)
            ?? throw new InvalidOperationException($"SparePartNote {noteId} not found");

        note.Status = "Converted";
        note.ConvertedToProposalId = proposalId;
        note.ConvertedAt = DateTime.UtcNow;
        note.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync(cancellationToken);
        return note;
    }
}