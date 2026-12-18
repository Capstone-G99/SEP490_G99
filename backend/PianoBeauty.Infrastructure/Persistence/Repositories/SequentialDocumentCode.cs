using System.Data;
using Microsoft.EntityFrameworkCore;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

internal static class SequentialDocumentCode
{
    public static async Task SaveAsync(
        PianoBeautyDbContext context,
        Func<Task> insert,
        Func<Task> assign,
        CancellationToken cancellationToken)
    {
        async Task SaveBothAsync()
        {
            await insert();
            await context.SaveChangesAsync(cancellationToken);
            await assign();
            await context.SaveChangesAsync(cancellationToken);
        }

        if (!context.Database.IsRelational() || context.Database.CurrentTransaction != null)
        {
            await SaveBothAsync();
        }
        else
        {
            await context.Database.CreateExecutionStrategy().ExecuteAsync(async () =>
                    {
                        await using var transaction = await context.Database.BeginTransactionAsync(IsolationLevel.Serializable, cancellationToken);
                        await SaveBothAsync();
                        await transaction.CommitAsync(cancellationToken);
                    });
        }
    }
}
