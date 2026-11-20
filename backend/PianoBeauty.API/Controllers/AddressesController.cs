using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.API.Services;
using PianoBeauty.Application.Common.Security;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/addresses")]
[PermissionAuthorize(PermissionCodes.InventoryRead)]
public sealed class AddressesController(AddressGeocodingService geocoding) : ControllerBase
{
    [HttpGet("search")]
    public async Task<IActionResult> Search([FromQuery] string? query, CancellationToken ct)
    {
        query = query?.Trim();
        if (string.IsNullOrWhiteSpace(query) || query.Length < 3) return Ok(Array.Empty<AddressSuggestion>());
        if (query.Length > 200) return BadRequest("Địa chỉ tìm kiếm không được vượt quá 200 ký tự.");
        try { return Ok(await geocoding.SearchAsync(query, ct)); }
        catch (HttpRequestException) { return Unavailable(); }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested) { return Unavailable(); }
        catch (System.Text.Json.JsonException) { return Unavailable(); }
    }

    [HttpGet("reverse")]
    public async Task<IActionResult> Reverse([FromQuery] double? latitude, [FromQuery] double? longitude, CancellationToken ct)
    {
        if (!latitude.HasValue || !longitude.HasValue || !double.IsFinite(latitude.Value) || !double.IsFinite(longitude.Value)
            || latitude is < -90 or > 90 || longitude is < -180 or > 180)
            return BadRequest("Tọa độ không hợp lệ.");
        try
        {
            var result = (await geocoding.ReverseAsync(latitude.Value, longitude.Value, ct)).FirstOrDefault();
            return result is null ? NotFound("Chưa tìm thấy địa chỉ tại vị trí này. Bạn có thể nhập địa chỉ thủ công.") : Ok(result);
        }
        catch (HttpRequestException) { return Unavailable(); }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested) { return Unavailable(); }
        catch (System.Text.Json.JsonException) { return Unavailable(); }
    }

    private ObjectResult Unavailable() => StatusCode(503, new { message = "Dịch vụ địa chỉ chưa phản hồi. Bạn vẫn có thể nhập địa chỉ thủ công." });
}
