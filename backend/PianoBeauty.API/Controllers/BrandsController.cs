using MediatR;
using Microsoft.AspNetCore.Mvc;
using PianoBeauty.API.Authorization;
using PianoBeauty.Application.Common.Models;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Application.Features.Brands.Commands;
using PianoBeauty.Application.Features.Brands.DTOs;
using PianoBeauty.Application.Features.Brands.Queries;

namespace PianoBeauty.API.Controllers;

[ApiController]
[Route("api/v1/brands")]
[PermissionAuthorize(PermissionCodes.MasterDataRead)]
public class BrandsController : ControllerBase
{
    private readonly IMediator _mediator;

    public BrandsController(IMediator mediator)
    {
        _mediator = mediator;
    }

    [HttpGet]
    [ProducesResponseType(typeof(IReadOnlyList<BrandDto>), 200)]
    public async Task<IActionResult> GetAll([FromQuery] bool? isActive = null)
    {
        var result = await _mediator.Send(new GetAllBrandsQuery(isActive));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "BRAND_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpGet("{id}")]
    [ProducesResponseType(typeof(BrandDetailDto), 200)]
    public async Task<IActionResult> GetById(long id)
    {
        var result = await _mediator.Send(new GetBrandByIdQuery(id));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "BRAND_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpPost]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(BrandDto), 201)]
    public async Task<IActionResult> Create([FromBody] CreateBrandDto dto)
    {
        var result = await _mediator.Send(new CreateBrandCommand(dto));
        return result.IsSuccess
            ? StatusCode(result.StatusCode, result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "BRAND_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpPut("{id}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(typeof(BrandDto), 200)]
    public async Task<IActionResult> Update(long id, [FromBody] UpdateBrandDto dto)
    {
        var result = await _mediator.Send(new UpdateBrandCommand(id, dto));
        return result.IsSuccess
            ? Ok(result.Data)
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "BRAND_ERROR",
                    message = result.Error
                }
            });
    }

    [HttpDelete("{id}")]
    [PermissionAuthorize(PermissionCodes.MasterDataWrite)]
    [ProducesResponseType(204)]
    public async Task<IActionResult> Delete(long id)
    {
        var result = await _mediator.Send(new DeleteBrandCommand(id));
        return result.IsSuccess
            ? NoContent()
            : StatusCode(result.StatusCode, new
            {
                error = new
                {
                    code = "BRAND_ERROR",
                    message = result.Error
                }
            });
    }
}
