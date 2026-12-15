using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;

namespace PianoBeauty.API.Controllers;

/// <summary>Compatibility endpoint for the removed PO discrepancy-report workflow.</summary>
[ApiController]
[Route("api/v1/receiving/discrepancies")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
public sealed class ReceivingDiscrepanciesController : ControllerBase
{
    [AcceptVerbs("GET", "POST", "PUT", "PATCH", "DELETE")]
    [Route("{**path}")]
    public IActionResult Removed() => StatusCode(StatusCodes.Status410Gone, new
    {
        error = new
        {
            code = "DISCREPANCY_REPORTS_REMOVED",
            message = "Báo cáo sai lệch theo PO đã được gỡ bỏ. Kết quả kiểm hàng hiện được lưu trong ReceivingInspections."
        }
    });
}
