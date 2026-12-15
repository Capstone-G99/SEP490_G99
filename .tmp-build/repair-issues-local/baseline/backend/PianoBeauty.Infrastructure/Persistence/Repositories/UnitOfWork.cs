using System;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public class UnitOfWork : IUnitOfWork
{
    private readonly PianoBeautyDbContext _context;
    private bool _disposed;

    private IBrandRepository? _brands;
    private IInstrumentTypeRepository? _instrumentTypes;
    private IInstrumentModelRepository? _instrumentModels;
    private ISupplierRepository? _suppliers;
    private IBatchRepository? _batches;
    private IWarehouseLocationRepository? _warehouseLocations;
    private IInstrumentRepository? _instruments;
    private IReceivingRecordRepository? _receivingRecords;
    private IReceivingInstrumentRepository? _receivingInstruments;
    private IReceivingQuantityEntryRepository? _receivingQuantityEntries;
    private IReceivingInspectionRepository? _receivingInspections;
    private IWarehousePlacementTaskRepository? _warehousePlacementTasks;
    private IInventoryTransactionRepository? _inventoryTransactions;
    private IStockAdjustmentRepository? _stockAdjustments;
    private ISparePartRepository? _spareParts;
    private IOutboundOrderRepository? _outboundOrders;
    private IRepairOrderRepository? _repairOrders;
    private IOrderHandoverRepository? _orderHandovers;
    private IAccessoryRepository? _accessories;

    public UnitOfWork(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public IBrandRepository Brands => _brands ??= new BrandRepository(_context);
    public IInstrumentTypeRepository InstrumentTypes => _instrumentTypes ??= new InstrumentTypeRepository(_context);
    public IInstrumentModelRepository InstrumentModels => _instrumentModels ??= new InstrumentModelRepository(_context);
    public ISupplierRepository Suppliers => _suppliers ??= new SupplierRepository(_context);
    public IBatchRepository Batches => _batches ??= new BatchRepository(_context);
    public IWarehouseLocationRepository WarehouseLocations => _warehouseLocations ??= new WarehouseLocationRepository(_context);
    public IInstrumentRepository Instruments => _instruments ??= new InstrumentRepository(_context);
    public IReceivingRecordRepository ReceivingRecords => _receivingRecords ??= new ReceivingRecordRepository(_context);
    public IReceivingInstrumentRepository ReceivingInstruments => _receivingInstruments ??= new ReceivingInstrumentRepository(_context);
    public IReceivingQuantityEntryRepository ReceivingQuantityEntries => _receivingQuantityEntries ??= new ReceivingQuantityEntryRepository(_context);
    public IReceivingInspectionRepository ReceivingInspections => _receivingInspections ??= new ReceivingInspectionRepository(_context);
    public IWarehousePlacementTaskRepository WarehousePlacementTasks => _warehousePlacementTasks ??= new WarehousePlacementTaskRepository(_context);
    public IInventoryTransactionRepository InventoryTransactions => _inventoryTransactions ??= new InventoryTransactionRepository(_context);
    public IStockAdjustmentRepository StockAdjustments => _stockAdjustments ??= new StockAdjustmentRepository(_context);
    public ISparePartRepository SpareParts => _spareParts ??= new SparePartRepository(_context);
    public IOutboundOrderRepository OutboundOrders => _outboundOrders ??= new OutboundOrderRepository(_context);
    public IRepairOrderRepository RepairOrders => _repairOrders ??= new RepairOrderRepository(_context);
    public IOrderHandoverRepository OrderHandovers => _orderHandovers ??= new OrderHandoverRepository(_context);
    public IAccessoryRepository Accessories => _accessories ??= new AccessoryRepository(_context);

    public async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        return await _context.SaveChangesAsync(cancellationToken);
    }
    public Task RecordSparePartLotsAsync(PianoBeauty.Domain.Entities.ReceivingRecord record, CancellationToken cancellationToken = default)
        => InventoryValuation.CreateReceivedLotsAsync(_context, record, cancellationToken);

    /// <summary>
    /// Runs <paramref name="operation"/> in a single committed transaction.
    ///
    /// The execution strategy wrapper is mandatory: the provider is registered
    /// with <c>EnableRetryOnFailure</c> (AGENT.md §4), and
    /// <c>MySqlRetryingExecutionStrategy</c> throws
    /// "does not support user-initiated transactions" if a transaction is opened
    /// outside of <see cref="Microsoft.EntityFrameworkCore.Storage.IExecutionStrategy.ExecuteAsync{TState,TResult}"/>.
    /// It also rejects any query issued while that transaction is open, so the
    /// whole unit of work — reads included — has to live inside the callback.
    /// This mirrors <c>RepairOrderRepository.UpdateAndRecalculateCostAsync</c>.
    /// </summary>
    public async Task ExecuteInTransactionAsync(
        Func<CancellationToken, Task> operation,
        CancellationToken cancellationToken = default)
    {
        ArgumentNullException.ThrowIfNull(operation);
        if (_context.Database.CurrentTransaction != null)
        {
            await operation(cancellationToken);
            return;
        }

        var executionStrategy = _context.Database.CreateExecutionStrategy();

        await executionStrategy.ExecuteAsync(async () =>
        {
            await using var transaction = await _context.Database
                .BeginTransactionAsync(cancellationToken);

            try
            {
                await operation(cancellationToken);
                await transaction.CommitAsync(cancellationToken);
            }
            catch
            {
                await transaction.RollbackAsync(cancellationToken);
                throw;
            }
        });
    }

    protected virtual void Dispose(bool disposing)
    {
        if (!_disposed && disposing)
        {
            _context.Dispose();
        }

        _disposed = true;
    }

    public void Dispose()
    {
        Dispose(true);
        GC.SuppressFinalize(this);
    }
}
