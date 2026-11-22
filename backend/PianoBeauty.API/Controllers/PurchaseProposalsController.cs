using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;

namespace PianoBeauty.API.Controllers;

/// <summary>Compatibility endpoint for the removed purchase-planning workflow.</summary>
[ApiController]
[Route("api/v1/purchase-proposals")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
public sealed class PurchaseProposalsController : ControllerBase
{
    [AcceptVerbs("GET", "POST", "PUT", "PATCH", "DELETE")]
    [Route("{**path}")]
    public IActionResult Removed() => StatusCode(StatusCodes.Status410Gone, new
    {
        error = new
        {
            code = "PURCHASE_PROPOSALS_REMOVED",
            message = "Chức năng đề xuất mua hàng đã được gỡ bỏ. Vui lòng sử dụng Sales Contract và Commercial Invoice."
        }
    });
}
