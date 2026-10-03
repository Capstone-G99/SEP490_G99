using Microsoft.EntityFrameworkCore.Storage;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public class UnitOfWork : IUnitOfWork
{
    private readonly PianoBeautyDbContext _context;
    private IDbContextTransaction? _transaction;
    private bool _disposed;

    private IBrandRepository? _brands;
    private IInstrumentTypeRepository? _instrumentTypes;
    private IInstrumentModelRepository? _instrumentModels;
    private ISupplierRepository? _suppliers;
    private IBatchRepository? _batches;
    private IWarehouseRepository? _warehouses;
    private IWarehouseLocationRepository? _warehouseLocations;
    private IInstrumentRepository? _instruments;

    public UnitOfWork(PianoBeautyDbContext context)
    {
        _context = context;
    }

    public IBrandRepository Brands => _brands ??= new BrandRepository(_context);
    public IInstrumentTypeRepository InstrumentTypes => _instrumentTypes ??= new InstrumentTypeRepository(_context);
    public IInstrumentModelRepository InstrumentModels => _instrumentModels ??= new InstrumentModelRepository(_context);
    public ISupplierRepository Suppliers => _suppliers ??= new SupplierRepository(_context);
    public IBatchRepository Batches => _batches ??= new BatchRepository(_context);
    public IWarehouseRepository Warehouses => _warehouses ??= new WarehouseRepository(_context);
    public IWarehouseLocationRepository WarehouseLocations => _warehouseLocations ??= new WarehouseLocationRepository(_context);
    public IInstrumentRepository Instruments => _instruments ??= new InstrumentRepository(_context);

    public async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
    {
        return await _context.SaveChangesAsync(cancellationToken);
    }

    public async Task BeginTransactionAsync(CancellationToken cancellationToken = default)
    {
        _transaction = await _context.Database.BeginTransactionAsync(cancellationToken);
    }

    public async Task CommitTransactionAsync(CancellationToken cancellationToken = default)
    {
        if (_transaction != null)
        {
            await _transaction.CommitAsync(cancellationToken);
            await _transaction.DisposeAsync();
            _transaction = null;
        }
    }

    public async Task RollbackTransactionAsync(CancellationToken cancellationToken = default)
    {
        if (_transaction != null)
        {
            await _transaction.RollbackAsync(cancellationToken);
            await _transaction.DisposeAsync();
            _transaction = null;
        }
    }

    protected virtual void Dispose(bool disposing)
    {
        if (!_disposed && disposing)
        {
            _transaction?.Dispose();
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
