using Microsoft.EntityFrameworkCore;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;
using PianoBeauty.Infrastructure.Persistence.Repositories;

namespace PianoBeauty.API.IntegrationTests;

public class LegacyDiscrepancyRepositoryTests
{
    [Fact] // UT-DIS-017, 037, 038, 039, 040, 042: the retired table never supplies rows.
    public async Task ReadsReturnEmptyResultsForRemovedPoWorkflow()
    {
        using var db = new PianoBeautyDbContext(new DbContextOptionsBuilder<PianoBeautyDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        var repository = new DiscrepancyReportRepository(db);
        (await repository.GetAllAsync()).Should().BeEmpty();
        (await repository.GetByIdAsync(1)).Should().BeNull();
        (await repository.GetPendingByReceivingRecordIdAsync(1)).Should().BeNull();
    }

    [Fact]
    public async Task WritesIdentifyReceivingInspectionsAsReplacement()
    {
        using var db = new PianoBeautyDbContext(new DbContextOptionsBuilder<PianoBeautyDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString()).Options);
        var repository = new DiscrepancyReportRepository(db);
        var report = new DiscrepancyReport();
        Func<Task> add = () => repository.AddAsync(report);
        Func<Task> update = () => repository.UpdateAsync(report);
        await add.Should().ThrowAsync<InvalidOperationException>().WithMessage("*ReceivingInspections*");
        await update.Should().ThrowAsync<InvalidOperationException>().WithMessage("*ReceivingInspections*");
    }
}
