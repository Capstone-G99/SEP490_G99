using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/permission-groups")]
[PermissionAuthorize(PermissionCodes.PermissionManage)]
public sealed class PermissionGroupsController : ControllerBase
{
    private readonly PianoBeautyDbContext _db;
    public PermissionGroupsController(PianoBeautyDbContext db) => _db = db;

    [HttpGet]
    public async Task<IActionResult> GetAll(CancellationToken cancellationToken)
    {
        var groups = await _db.PermissionGroups.AsNoTracking()
            .OrderBy(item => item.GroupName)
            .Select(item => new { item.PermissionGroupId, item.GroupCode, item.GroupName, item.Description, PermissionCount = item.Permissions.Count })
            .ToListAsync(cancellationToken);
        return Ok(groups);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] PermissionGroupRequest request, CancellationToken cancellationToken)
    {
        var code = NormalizeCode(request.GroupCode);
        if (!Valid(request, code, out var error)) return BadRequest(Error(error));
        if (await _db.PermissionGroups.AnyAsync(item => item.GroupCode == code, cancellationToken)) return Conflict(Error("Mã nhóm đã tồn tại"));
        var group = new PermissionGroup { GroupCode = code, GroupName = request.GroupName.Trim(), Description = request.Description?.Trim() };
        _db.PermissionGroups.Add(group); await _db.SaveChangesAsync(cancellationToken);
        return StatusCode(201, group);
    }

    [HttpPut("{id:long}")]
    public async Task<IActionResult> Update(long id, [FromBody] PermissionGroupRequest request, CancellationToken cancellationToken)
    {
        var group = await _db.PermissionGroups.FindAsync([id], cancellationToken);
        if (group is null) return NotFound(Error("Không tìm thấy nhóm quyền"));
        if (string.IsNullOrWhiteSpace(request.GroupName)) return BadRequest(Error("Tên nhóm không được để trống"));
        group.GroupName = request.GroupName.Trim(); group.Description = request.Description?.Trim();
        await _db.SaveChangesAsync(cancellationToken); return Ok(group);
    }

    [HttpDelete("{id:long}")]
    public async Task<IActionResult> Delete(long id, CancellationToken cancellationToken)
    {
        var group = await _db.PermissionGroups.FindAsync([id], cancellationToken);
        if (group is null) return NotFound(Error("Không tìm thấy nhóm quyền"));
        _db.PermissionGroups.Remove(group); await _db.SaveChangesAsync(cancellationToken); return NoContent();
    }

    private static string NormalizeCode(string? value) => (value ?? "").Trim().ToLowerInvariant();
    private static bool Valid(PermissionGroupRequest request, string code, out string error)
    {
        if (string.IsNullOrWhiteSpace(request.GroupName)) { error = "Tên nhóm không được để trống"; return false; }
        if (code.Length is 0 or > 50 || !code.All(ch => char.IsLetterOrDigit(ch) || ch is '_' or '-')) { error = "Mã nhóm không hợp lệ"; return false; }
        error = ""; return true;
    }
    private static object Error(string message) => new { error = new { code = "PERMISSION_GROUP_ERROR", message } };
}

public sealed class PermissionGroupRequest
{
    public string GroupCode { get; set; } = "";
    public string GroupName { get; set; } = "";
    public string? Description { get; set; }
}
