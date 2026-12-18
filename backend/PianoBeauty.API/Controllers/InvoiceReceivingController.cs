using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Application.Features.Receiving.DTOs;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/receiving/records/finalize-invoice")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
[PermissionAuthorize(PermissionCodes.InventoryWrite)]
public sealed class InvoiceReceivingController(ISender sender, IAuthorizationService authorization) : ControllerBase
{
    [HttpPost("{recordId:long}/recover-deduction")]
    public async Task<IActionResult> RecoverDeduction(long recordId, CancellationToken cancellationToken)
    {
        var command = new RecoverInvoiceDeductionCommand(recordId);
        var result = await sender.Send(command, cancellationToken);
        return ToHttp(result);
    }

    [HttpPost]
    public async Task<IActionResult> FinalizeInvoice(FinalizeInvoiceDto input, CancellationToken cancellationToken)
    {
        var canReceiveSpareParts = false;
        if (input.SpareParts.Count > 0)
        {
            var read = await authorization.AuthorizeAsync(User, PermissionCodes.PolicyPrefix + PermissionCodes.MasterDataRead);
            var write = await authorization.AuthorizeAsync(User, PermissionCodes.PolicyPrefix + PermissionCodes.MasterDataWrite);
            canReceiveSpareParts = read.Succeeded && write.Succeeded;
        }

        return ToHttp(await sender.Send(new FinalizeInvoiceCommand(input, canReceiveSpareParts), cancellationToken));
    }

    private IActionResult ToHttp(Result<CompletedReceiptDto> result)
    {
        if (result.IsSuccess)
        {
            return Ok(result.Data);
        }

        if (result.StatusCode == 403)
        {
            return Forbid();
        }

        return StatusCode(result.StatusCode, new
        {
            message = result.Error
        });
    }
}
