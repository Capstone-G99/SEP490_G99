using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class InventoryTransactionRepository : IInventoryTransactionRepository
{
    private readonly PianoBeautyDbContext _context;

    public InventoryTransactionRepository(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public async Task<InventoryTransaction> AddAsync(
        InventoryTransaction transaction,
        CancellationToken cancellationToken = default)
    {
        if (transaction.TransactionDate == default)
        {
            transaction.TransactionDate = DateTime.UtcNow;
        }

        _context.InventoryTransactions.Add(transaction);
        await _context.SaveChangesAsync(cancellationToken);
        return transaction;
    }
}
