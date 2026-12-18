using Microsoft.AspNetCore.Mvc;
using PianoBeauty.Application.Common.Models;

namespace PianoBeauty.API;

internal static class OperationOutcomeExtensions
{
    public static IActionResult ToStatusResult(this OperationOutcome outcome)
    {
        if (outcome.StatusCode >= 400 && outcome.HasBody)
        {
            return new ObjectResult(outcome.Data) { StatusCode = outcome.StatusCode };
        }

        return outcome.ToActionResult();
    }

    public static IActionResult ToActionResult(this OperationOutcome outcome)
    {
        if (!outcome.HasBody)
        {
            return outcome.StatusCode switch
            {
                200 => new OkResult(),
                204 => new NoContentResult(),
                400 => new BadRequestResult(),
                401 => new UnauthorizedResult(),
                403 => new ForbidResult(),
                404 => new NotFoundResult(),
                _ => new StatusCodeResult(outcome.StatusCode)
            };
        }

        return outcome.StatusCode switch
        {
            200 => new OkObjectResult(outcome.Data),
            400 => new BadRequestObjectResult(outcome.Data),
            404 => new NotFoundObjectResult(outcome.Data),
            409 => new ConflictObjectResult(outcome.Data),
            _ => new ObjectResult(outcome.Data) { StatusCode = outcome.StatusCode }
        };
    }
}
