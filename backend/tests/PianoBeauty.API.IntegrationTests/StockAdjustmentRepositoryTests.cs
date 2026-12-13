using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

public sealed class StockAdjustmentRepositoryTests : IDisposable
{
    private readonly PianoBeautyDbContext _db = new(new DbContextOptionsBuilder<PianoBeautyDbContext>()
        .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
    private readonly StockAdjustmentRepository _repository;
    private static readonly DateTime Start = new(2026, 11, 6, 0, 0, 0, DateTimeKind.Utc);

    public StockAdjustmentRepositoryTests() => _repository = new(_db);

    private StockAdjustment Row(int id, int instrument, string type, string status, DateTime created) => new()
    {
        StockAdjustmentId = id, AdjustmentCode = $"ADJ-{id}", InstrumentId = instrument,
        AdjustmentType = type, Status = status, CreatedAt = created, UpdatedAt = created, Reason = "Count", Quantity = 1, CreatedBy = 1
    };

    [Fact] // UT-ADJ-039, UT-ADJ-040, UT-ADJ-041
    public async Task CombinedFilters_IncludeWindowEndpointsAndBreakTiesByDescendingId()
    {
        var end = Start.AddDays(1);
        _db.StockAdjustments.AddRange(
            Row(1, 100, "Lost", "Pending", Start), Row(2, 100, "Lost", "Pending", end),
            Row(3, 100, "Lost", "Pending", end), Row(4, 100, "Lost", "Pending", Start.AddTicks(-1)),
            Row(5, 100, "Lost", "Pending", end.AddTicks(1)), Row(6, 101, "Lost", "Pending", end),
            Row(7, 100, "Damaged", "Pending", end), Row(8, 100, "Lost", "Approved", end));
        await _db.SaveChangesAsync();
        var count = await _repository.CountAsync(100, "Lost", "Pending", Start, end);
        var first = await _repository.GetAllAsync(100, "Lost", "Pending", Start, end, 1, 2);
        var second = await _repository.GetAllAsync(100, "Lost", "Pending", Start, end, 2, 2);
        count.Should().Be(3);
        first.Select(a => a.StockAdjustmentId).Should().Equal(3L, 2L);
        second.Should().ContainSingle().Which.StockAdjustmentId.Should().Be(1);
    }

    [Fact] // UT-ADJ-046, UT-ADJ-047
    public async Task PendingAndDailyCount_RespectInstrumentStatusAndUtcBoundaries()
    {
        _db.StockAdjustments.AddRange(Row(1, 107, "Lost", "Pending", Start), Row(2, 108, "Lost", "Approved", Start.AddHours(6)),
            Row(3, 108, "Damaged", "Rejected", Start.AddDays(1).AddTicks(-1)), Row(4, 108, "Lost", "Approved", Start.AddDays(1)));
        await _db.SaveChangesAsync();
        (await _repository.HasPendingAsync(107)).Should().BeTrue();
        (await _repository.HasPendingAsync(108)).Should().BeFalse();
        (await _repository.HasPendingAsync(109)).Should().BeFalse();
        (await _repository.CountForDateAsync(DateOnly.FromDateTime(Start))).Should().Be(3);
    }

    [Fact] // UT-ADJ-048
    public async Task CreateAndUpdate_SetUtcTimestampsAndPreserveCreationTime()
    {
        var entity = Row(43, 107, "Lost", "Pending", Start);
        var start = DateTime.UtcNow;
        await _repository.AddAsync(entity);
        entity.CreatedAt.Should().BeOnOrAfter(start);
        entity.UpdatedAt.Should().BeOnOrAfter(start);
        var created = entity.CreatedAt;
        var updateStart = DateTime.UtcNow;
        entity.Status = "Approved";
        await _repository.UpdateAsync(entity);
        entity.UpdatedAt.Should().BeOnOrAfter(updateStart);
        await _db.SaveChangesAsync();
        _db.ChangeTracker.Clear();
        var saved = await _db.StockAdjustments.SingleAsync();
        saved.Status.Should().Be("Approved");
        saved.CreatedAt.Should().Be(created);
    }

    public void Dispose() => _db.Dispose();
}
