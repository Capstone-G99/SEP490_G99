namespace PianoBeauty.Application.Common.Interfaces;

public interface IUnitOfWork : IDisposable
{
    IBrandRepository Brands { get; }
    IInstrumentTypeRepository InstrumentTypes { get; }
    IInstrumentModelRepository InstrumentModels { get; }
    ISupplierRepository Suppliers { get; }
    IBatchRepository Batches { get; }
    IWarehouseRepository Warehouses { get; }
    IWarehouseLocationRepository WarehouseLocations { get; }
    IInstrumentRepository Instruments { get; }
    IReceivingRecordRepository ReceivingRecords { get; }
    IReceivingInstrumentRepository ReceivingInstruments { get; }
    IReceivingInspectionRepository ReceivingInspections { get; }
    IInventoryTransactionRepository InventoryTransactions { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
    Task BeginTransactionAsync(CancellationToken cancellationToken = default);
    Task CommitTransactionAsync(CancellationToken cancellationToken = default);
    Task RollbackTransactionAsync(CancellationToken cancellationToken = default);
}
