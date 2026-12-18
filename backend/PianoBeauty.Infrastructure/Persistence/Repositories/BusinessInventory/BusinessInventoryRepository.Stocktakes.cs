using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed partial class BusinessInventoryRepository
{
    public async Task<Result<BusinessInventoryResponseDto>> GetStocktakesAsync(bool owner, CancellationToken ct)
    {
        return Ok(await db.StocktakeSessions
            .AsNoTracking()
            .Where(s => owner || s.AssignedTo == actor.UserId)
            .OrderByDescending(s => s.CreatedAt)
            .Select(s => new
            {
                s.StocktakeSessionId,
                s.Title,
                s.AssignedTo,
                s.CreatedBy,
                s.Status,
                s.CreatedAt,
                s.ReviewedBy,
                Lines = s.Lines
                    .Select(l => new
                {
                    l.StocktakeLineId,
                    l.InstrumentId,
                    l.SparePartLotId,
                    l.LocationId,
                    l.ExpectedQuantity,
                    l.CountedQuantity,
                    l.IsDamaged,
                    l.Notes,
                    l.SnapshotStatus,
                    l.SnapshotCondition,
                    Label = l.InstrumentId.HasValue ? db.Instruments
                        .Where(i => i.InstrumentId == l.InstrumentId)
                        .Select(i => i.InventoryNumber)
                        .FirstOrDefault()
                        : db.SparePartLots
                            .Where(p => p.SparePartLotId == l.SparePartLotId)
                            .Select(p => p.ContainerName)
                            .FirstOrDefault()
                })
                    .ToList()
            })
                .ToListAsync(ct));
    }

    public async Task<Result<BusinessInventoryResponseDto>> CreateStocktakeAsync(CreateStocktakeDto input, CancellationToken ct)
    {
        if (!await db.Users.AnyAsync(u => u.UserId == input.AssignedTo && u.IsActive && (u.Role.RoleCode == "WAREHOUSE_STAFF" || u.Role.RoleCode == "STAFF"), ct))
        {
            return BadRequest("Nhân viên kho không hợp lệ.");
        }

        var instruments = await db.Instruments
            .Where(i => i.LocationId != null && input.LocationIds.Contains(i.LocationId.Value))
            .ToListAsync(ct);
        var lots = await db.SparePartLots
            .Where(l => l.LocationId != null && input.LocationIds.Contains(l.LocationId.Value))
            .ToListAsync(ct);
        var session = new StocktakeSession { Title = input.Title.Trim(), AssignedTo = input.AssignedTo, CreatedBy = actor.UserId!.Value };
        foreach (var i in instruments)
        {
            session.Lines.Add(new StocktakeLine
            {
                InstrumentId = i.InstrumentId,
                LocationId = i.LocationId,
                ExpectedQuantity = 1,
                SnapshotStatus = i.Status,
                SnapshotCondition = i.Condition,
                SnapshotUpdatedAt = i.UpdatedAt
            });
        }

        foreach (var l in lots)
        {
            session.Lines.Add(new StocktakeLine { SparePartLotId = l.SparePartLotId, LocationId = l.LocationId, ExpectedQuantity = l.RemainingQuantity, LotRevision = l.Revision });
        }

        if (session.Lines.Count == 0)
        {
            return BadRequest("Phạm vi kiểm kê không có sản phẩm.");
        }

        db.StocktakeSessions.Add(session);
        await db.SaveChangesAsync(ct);
        return Ok(new
        {
            session.StocktakeSessionId
        });
    }

    public async Task<Result<BusinessInventoryResponseDto>> SubmitStocktakeCountAsync(
        long id,
        List<StocktakeCountDto> input,
        bool isAdmin,
        CancellationToken ct)
    {
        var session = await db.StocktakeSessions
            .Include(s => s.Lines)
            .SingleOrDefaultAsync(s => s.StocktakeSessionId == id, ct);
        if (session is null)
        {
            return NotFound();
        }

        if (session.AssignedTo != actor.UserId && !isAdmin)
        {
            return Forbid();
        }

        if (session.Status is not ("Assigned" or "Rejected"))
        {
            return Conflict("Nhiệm vụ đã gửi/chốt.");
        }

        if (input.Count != session.Lines.Count || input.Select(i => i.StocktakeLineId).Distinct().Count() != input.Count
                    || input.Any(i => i.CountedQuantity < 0 || i.Notes.Length > 2000 || !session.Lines.Any(l => l.StocktakeLineId == i.StocktakeLineId)))
        {
            return BadRequest("Cần nhập đủ các dòng kiểm kê.");
        }

        foreach (var count in input)
        {
            var line = session.Lines.Single(l => l.StocktakeLineId == count.StocktakeLineId);
            if (line.InstrumentId.HasValue && count.CountedQuantity > 1)
            {
                return BadRequest("Mỗi đàn có số lượng 0 hoặc 1.");
            }

            line.CountedQuantity = count.CountedQuantity;
            line.IsDamaged = count.IsDamaged;
            line.Notes = count.Notes;
        }
        session.Status = "Submitted";
        await db.SaveChangesAsync(ct);
        return Ok();
    }

    public async Task<Result<BusinessInventoryResponseDto>> ReviewStocktakeCountAsync(long id, ReviewBusinessInventoryDto input, CancellationToken ct)
    {
        Result<BusinessInventoryResponseDto>? failure = null;
        await db.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
        {
            await using var tx = await db.Database.BeginTransactionAsync(ct);
            var session = await db.StocktakeSessions
                .Include(s => s.Lines)
                .SingleOrDefaultAsync(s => s.StocktakeSessionId == id, ct);
            if (session is null)
            {
                failure = NotFound();
                return;
            }
            if (session.Status != "Submitted")
            {
                failure = Conflict("Nhiệm vụ chưa gửi hoặc đã chốt.");
                return;
            }
            if (input.Approve)
            {
                foreach (var line in session.Lines)
                {
                    if (line.InstrumentId.HasValue)
                    {
                        var instrument = await db.Instruments.FindAsync([line.InstrumentId.Value], ct);
                        if (instrument is null || instrument.LocationId != line.LocationId || instrument.UpdatedAt != line.SnapshotUpdatedAt
                            || instrument.Status != line.SnapshotStatus || instrument.Condition != line.SnapshotCondition)
                        {
                            failure = Conflict("Nhạc cụ đã thay đổi sau khi lập phiếu; cần kiểm kê lại.");
                            return;
                        }
                        if (line.CountedQuantity == 0)
                        {
                            instrument.Status = "Lost";
                            instrument.LocationId = null;
                        }
                        else if (line.IsDamaged)
                        {
                            instrument.Condition = "Used";
                            instrument.Status = "Out-for-repair";
                        }
                        if (line.CountedQuantity == 0 || line.IsDamaged)
                        {
                            instrument.UpdatedAt = DateTime.UtcNow;
                            await InventoryValuation.AssignVersionAsync(db, instrument, ct);
                            AddMovement(instrument, "Adjustment", "StocktakeSession", id, line.Notes);
                        }
                    }
                    else if (line.SparePartLotId.HasValue)
                    {
                        var lot = await db.SparePartLots
                            .Include(l => l.SparePart)
                            .SingleAsync(l => l.SparePartLotId == line.SparePartLotId.Value, ct);
                        if (lot.Revision != line.LotRevision || lot.LocationId != line.LocationId)
                        {
                            failure = Conflict("Thùng đã thay đổi sau khi lập phiếu; cần kiểm kê lại.");
                            return;
                        }
                        var difference = line.CountedQuantity!.Value - lot.RemainingQuantity;
                        lot.RemainingQuantity = line.CountedQuantity.Value;
                        lot.Revision++;
                        lot.SparePart.StockQuantity += difference;
                        lot.SparePart.UpdatedAt = DateTime.UtcNow;
                    }
                }
            }
            session.Status = input.Approve ? "Approved" : "Rejected";
            session.ReviewedBy = actor.UserId;
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
        });
        return failure ?? Ok();
    }

    private void AddMovement(
        Instrument instrument,
        string type,
        string reference,
        long id,
        string notes)
    {
        db.InventoryTransactions.Add(new InventoryTransaction
        {
            InstrumentId = instrument.InstrumentId,
            TransactionType = type,
            ToLocationId = instrument.LocationId,
            ReferenceType = reference,
            ReferenceId = id,
            PerformedBy = actor.UserId!.Value,
            TransactionDate = DateTime.UtcNow,
            Notes = notes
        });
    }
}
