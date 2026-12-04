using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Security;

namespace PianoBeauty.API.Controllers;

/// <summary>Compatibility endpoint for the removed batch/purchase-order workflow.</summary>
[ApiController]
[Route("api/v1/batches")]
[PermissionAuthorize(PermissionCodes.MasterDataRead)]
public sealed class BatchesController : ControllerBase
{
    [AcceptVerbs("GET", "POST", "PUT", "PATCH", "DELETE")]
    [Route("{**path}")]
    public IActionResult Removed() => StatusCode(StatusCodes.Status410Gone, new
    {
        error = new
        {
            code = "BATCHES_REMOVED",
            message = "Chức năng Batch/PO đã được gỡ bỏ. Vui lòng sử dụng quy trình nhập hàng theo Commercial Invoice."
        }
    });
}
