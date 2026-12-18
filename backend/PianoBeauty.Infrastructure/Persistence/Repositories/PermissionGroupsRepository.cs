using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Features.PermissionGroups;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Infrastructure.Persistence.Repositories;

public sealed class PermissionGroupsRepository : IPermissionGroupsRepository
{
    private readonly PianoBeautyDbContext _db;
    public PermissionGroupsRepository(PianoBeautyDbContext db) => _db = db;

    public async Task<OperationOutcome> GetAllAsync(CancellationToken cancellationToken)
    {
        var groups = await _db.PermissionGroups
            .AsNoTracking()
            .OrderBy(item => item.GroupName)
            .Select(item => new { item.PermissionGroupId, item.GroupCode, item.GroupName, item.Description, PermissionCount = item.Permissions.Count })
            .ToListAsync(cancellationToken);
        return OperationOutcome.Success(groups);
    }

    public async Task<OperationOutcome> CreateAsync(PermissionGroupRequest request, CancellationToken cancellationToken)
    {
        var code = NormalizeCode(request.GroupCode);
        if (!Valid(request, code, out var error))
        {
            return OperationOutcome.Invalid(Error(error));
        }

        if (await _db.PermissionGroups.AnyAsync(item => item.GroupCode == code, cancellationToken))
        {
            return OperationOutcome.Conflict(Error("Mã nhóm đã tồn tại"));
        }

        var group = new PermissionGroup { GroupCode = code, GroupName = request.GroupName.Trim(), Description = request.Description?.Trim() };
        _db.PermissionGroups.Add(group);
        await _db.SaveChangesAsync(cancellationToken);
        return OperationOutcome.WithBody(201, group);
    }

    public async Task<OperationOutcome> UpdateAsync(
        long id,
        PermissionGroupRequest request,
        CancellationToken cancellationToken)
    {
        var group = await _db.PermissionGroups.FindAsync([id], cancellationToken);
        if (group is null)
        {
            return OperationOutcome.Missing(Error("Không tìm thấy nhóm quyền"));
        }

        if (string.IsNullOrWhiteSpace(request.GroupName))
        {
            return OperationOutcome.Invalid(Error("Tên nhóm không được để trống"));
        }

        group.GroupName = request.GroupName.Trim();
        group.Description = request.Description?.Trim();
        await _db.SaveChangesAsync(cancellationToken);
        return OperationOutcome.Success(group);
    }

    public async Task<OperationOutcome> DeleteAsync(long id, CancellationToken cancellationToken)
    {
        var group = await _db.PermissionGroups.FindAsync([id], cancellationToken);
        if (group is null)
        {
            return OperationOutcome.Missing(Error("Không tìm thấy nhóm quyền"));
        }

        _db.PermissionGroups.Remove(group);
        await _db.SaveChangesAsync(cancellationToken);
        return OperationOutcome.Empty();
    }

    private static string NormalizeCode(string? value)
    {
        return (value ?? "").Trim().ToLowerInvariant();
    }
    private static bool Valid(PermissionGroupRequest request, string code, out string error)
    {
        if (string.IsNullOrWhiteSpace(request.GroupName))
        {
            error = "Tên nhóm không được để trống";
            return false;
        }
        if (code.Length is 0 or > 50 || !code.All(ch => char.IsLetterOrDigit(ch) || ch is '_' or '-'))
        {
            error = "Mã nhóm không hợp lệ";
            return false;
        }
        error = "";
        return true;
    }
    private static object Error(string message)
    {
        return new
        {
            error = new
            {
                code = "PERMISSION_GROUP_ERROR",
                message
            }
        };
    }
}
