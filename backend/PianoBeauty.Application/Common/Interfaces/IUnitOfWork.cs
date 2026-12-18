using System;
using System.Threading;
using System.Threading.Tasks;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IUnitOfWork : IDisposable
{
    IBrandRepository Brands
    {
        get;
    }
    IInstrumentTypeRepository InstrumentTypes
    {
        get;
    }
    IInstrumentModelRepository InstrumentModels
    {
        get;
    }
    ISupplierRepository Suppliers
    {
        get;
    }
    IBatchRepository Batches
    {
        get;
    }
    IWarehouseLocationRepository WarehouseLocations
    {
        get;
    }
    IInstrumentRepository Instruments
    {
        get;
    }
    IReceivingRecordRepository ReceivingRecords
    {
        get;
    }
    IReceivingInstrumentRepository ReceivingInstruments
    {
        get;
    }
    IReceivingQuantityEntryRepository ReceivingQuantityEntries
    {
        get;
    }
    IReceivingInspectionRepository ReceivingInspections
    {
        get;
    }
    IInventoryTransactionRepository InventoryTransactions
    {
        get;
    }
    IStockAdjustmentRepository StockAdjustments
    {
        get;
    }
    ISparePartRepository SpareParts
    {
        get;
    }
    IOutboundOrderRepository OutboundOrders
    {
        get;
    }
    IRepairOrderRepository RepairOrders
    {
        get;
    }
    IOrderHandoverRepository OrderHandovers
    {
        get;
    }
    IAccessoryRepository Accessories
    {
        get;
    }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
    Task RecordSparePartLotsAsync(
        PianoBeauty.Domain.Entities.ReceivingRecord record,
        CancellationToken cancellationToken = default);

    /// <summary>
    /// Runs <paramref name="operation"/> inside a database transaction that is
    /// committed when the delegate completes and rolled back when it throws.
    ///
    /// The whole delegate — including any query and every
    /// <c>SaveChangesAsync</c> issued through the repositories — runs inside
    /// <c>Database.CreateExecutionStrategy()</c>. This is required because the
    /// provider is configured with <c>EnableRetryOnFailure</c> (AGENT.md §4), and
    /// a retrying execution strategy rejects user-initiated transactions plus any
    /// query issued while a transaction is open. Exposing separate
    /// Begin/Commit/Rollback methods cannot satisfy that constraint, which is why
    /// the transaction boundary is expressed as a single callback.
    /// </summary>
    /// <remarks>
    /// When the provider retries (transient error), <paramref name="operation"/>
    /// may run more than once, so it must be idempotent.
    /// </remarks>
    /// <exception cref="Exception">
    /// Rethrown after the rollback, so the caller keeps the original failure and
    /// the API layer maps it through <c>GlobalExceptionMiddleware</c>.
    /// </exception>
    Task ExecuteInTransactionAsync(
        Func<CancellationToken, Task> operation,
        CancellationToken cancellationToken = default);
}
