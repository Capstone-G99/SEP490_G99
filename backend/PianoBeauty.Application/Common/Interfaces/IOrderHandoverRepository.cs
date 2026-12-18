using System.Collections.Generic;
using System.Threading;
using System.Threading.Tasks;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IOrderHandoverRepository
{
    Task<IReadOnlyList<OrderHandover>> GetAllAsync(
        string? status = null,
        string? search = null,
        CancellationToken cancellationToken = default);

    Task<OrderHandover?> GetByIdAsync(long id, CancellationToken cancellationToken = default);
    Task<OrderHandover?> GetByOutboundOrderIdAsync(long outboundOrderId, CancellationToken cancellationToken = default);
    Task<bool> CodeExistsAsync(
        string code,
        long? excludeId = null,
        CancellationToken cancellationToken = default);
    Task<OrderHandover> AddAsync(OrderHandover handover, CancellationToken cancellationToken = default);
    Task UpdateAsync(OrderHandover handover, CancellationToken cancellationToken = default);
    Task DeleteAsync(OrderHandover handover, CancellationToken cancellationToken = default);
}
