using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

public class InstrumentStatusAuditTests
{
    private sealed class Actor : ICurrentUserService { public long? UserId => 42; public bool IsAuthenticated => true; }

    [Fact]
    public async Task StatusChangeIsPersistedWithActorAndHistoryReadIsPure()
    {
        await using var db = new PianoBeautyDbContext(new DbContextOptionsBuilder<PianoBeautyDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options, new Actor());
        db.Users.Add(new User { UserId = 42, Username = "reviewer", FullName = "Audit reviewer", Email = "reviewer@test.local", PasswordHash = "not-a-login" });
        var instrument = new Instrument { InstrumentId = 9, InventoryNumber = "AUDIT-9", Condition = "New", Status = "Available" };
        db.Instruments.Add(instrument); await db.SaveChangesAsync();
        Assert.Empty(db.BusinessAuditEntries);
        instrument.Status = "Lost"; await db.SaveChangesAsync();
        var reader = new InstrumentRepository(db);
        var events = await reader.GetStatusHistoryAsync(9);
        var entry = Assert.Single(events);
        Assert.Equal("Available", entry.PreviousStatus); Assert.Equal("Lost", entry.NewStatus);
        Assert.Equal(42, entry.PerformedBy); Assert.Equal("reviewer", entry.PerformedByUsername);
        await reader.GetStatusHistoryAsync(9); await db.SaveChangesAsync();
        Assert.Single(db.BusinessAuditEntries);
        Assert.Empty(db.InventoryTransactions);
    }
}
