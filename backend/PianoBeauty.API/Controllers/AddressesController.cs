using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Features.Addresses;
using MediatR;
using PianoBeauty.Application.Common.Security;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/addresses")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
public sealed class AddressesController(ISender sender) : ControllerBase
{
    [HttpGet("search")]
    public async Task<IActionResult> Search([FromQuery] string? query, CancellationToken cancellationToken)
    {
        query = query?.Trim();
        if (string.IsNullOrWhiteSpace(query) || query.Length < 3)
        {
            return Ok(Array.Empty<AddressSuggestion>());
        }

        if (query.Length > 200)
        {
            return BadRequest("Địa chỉ tìm kiếm không được vượt quá 200 ký tự.");
        }

        try
        {
            var results = await sender.Send(new SearchAddressesQuery(query), cancellationToken);
            return Ok(results);
        }
        catch (HttpRequestException) { return Unavailable(); }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested) { return Unavailable(); }
        catch (System.Text.Json.JsonException) { return Unavailable(); }
    }

    [HttpGet("reverse")]
    public async Task<IActionResult> Reverse(
        [FromQuery] double? latitude,
        [FromQuery] double? longitude,
        CancellationToken cancellationToken)
    {
        if (!latitude.HasValue || !longitude.HasValue || !double.IsFinite(latitude.Value) || !double.IsFinite(longitude.Value)
            || latitude is < -90 or > 90 || longitude is < -180 or > 180)
        {
            return BadRequest("Tọa độ không hợp lệ.");
        }

        try
        {
            var result = await sender.Send(new ReverseAddressQuery(latitude.Value, longitude.Value), cancellationToken);
            return result is null ? NotFound("Chưa tìm thấy địa chỉ tại vị trí này. Bạn có thể nhập địa chỉ thủ công.") : Ok(result);
        }
        catch (HttpRequestException) { return Unavailable(); }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested) { return Unavailable(); }
        catch (System.Text.Json.JsonException) { return Unavailable(); }
    }

    private ObjectResult Unavailable()
    {
        return StatusCode(503, new
        {
            message = "Dịch vụ địa chỉ chưa phản hồi. Bạn vẫn có thể nhập địa chỉ thủ công."
        });
    }
}
