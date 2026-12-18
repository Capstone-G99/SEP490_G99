using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.PermissionGroups;

namespace PianoBeauty.Application.Common.Interfaces;

public interface IPermissionGroupsRepository
{
    Task<OperationOutcome> GetAllAsync(CancellationToken cancellationToken);
    Task<OperationOutcome> CreateAsync(PermissionGroupRequest request, CancellationToken cancellationToken);
    Task<OperationOutcome> UpdateAsync(
        long id,
        PermissionGroupRequest request,
        CancellationToken cancellationToken);
    Task<OperationOutcome> DeleteAsync(long id, CancellationToken cancellationToken);
}
