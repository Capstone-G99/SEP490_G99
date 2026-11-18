using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Domain;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/instrument-selling-prices")]
[Authorize(Roles = "BUSINESS_OWNER,ADMIN")]
public class InstrumentSellingPricesController(PianoBeautyDbContext db, ICurrentUserService actor) : ControllerBase
{
    public record PriceInput(long ModelId, string Condition, decimal Price, long? BrandId = null);

    [HttpPut]
    public async Task<IActionResult> SetPrice(PriceInput input, CancellationToken ct)
    {
        await Task.CompletedTask;
        return StatusCode(StatusCodes.Status410Gone, "Chức năng giá bán theo nhóm đã được gỡ bỏ.");
    }
}
