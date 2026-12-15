using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public class WarehouseRepository : IWarehouseRepository
{
    private static readonly Warehouse DefaultWarehouse = new()
    {
        WarehouseId = 1,
        WarehouseCode = "PB-01",
        WarehouseName = "PianoBeauty",
        Address = "Kho PianoBeauty",
        Status = "Active",
        CreatedAt = DateTime.UtcNow,
        UpdatedAt = DateTime.UtcNow
    };

    public Task<Warehouse?> GetByIdAsync(long id) => Task.FromResult<Warehouse?>(DefaultWarehouse);

    public Task<Warehouse?> GetByCodeAsync(string code) => Task.FromResult<Warehouse?>(DefaultWarehouse);

    public Task<IReadOnlyList<Warehouse>> GetAllAsync() => Task.FromResult<IReadOnlyList<Warehouse>>(new[] { DefaultWarehouse });

    public Task<IReadOnlyList<Warehouse>> GetByStatusAsync(string status) => Task.FromResult<IReadOnlyList<Warehouse>>(new[] { DefaultWarehouse });

    public Task<Warehouse> AddAsync(Warehouse warehouse) => Task.FromResult(warehouse);

    public Task UpdateAsync(Warehouse warehouse) => Task.CompletedTask;

    public Task<bool> ExistsAsync(long id) => Task.FromResult(true);

    public Task<bool> ExistsByCodeAsync(string code, long? excludeId = null) => Task.FromResult(false);

    public Task<bool> ExistsByNameAsync(string name, long? excludeId = null) => Task.FromResult(false);

    public Task<int> CountAsync() => Task.FromResult(1);
}
