using FluentValidation;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Application.Features.Inventory.Queries;

namespace PianoBeauty.Application.Features.Inventory.Validators;

public sealed class GetPartRecommendationsQueryValidator : AbstractValidator<GetPartRecommendationsQuery>
{
    public GetPartRecommendationsQueryValidator()
    {
        RuleFor(request => request)
            .Must(request => request.Quantity > 0)
            .WithMessage(BusinessInventoryResponseDto.DefaultError);
    }
}

public sealed class RequestCustomerReturnCommandValidator : AbstractValidator<RequestCustomerReturnCommand>
{
    public RequestCustomerReturnCommandValidator()
    {
        RuleFor(request => request)
            .Must(request => !string.IsNullOrWhiteSpace(request.Input.RequestKey)
                && request.Input.RequestKey.Length <= 100
                && !string.IsNullOrWhiteSpace(request.Input.Reason)
                && request.Input.Reason.Length <= 2000)
            .WithMessage(BusinessInventoryResponseDto.DefaultError);
    }
}

public sealed class InspectCustomerReturnCommandValidator : AbstractValidator<InspectCustomerReturnCommand>
{
    public InspectCustomerReturnCommandValidator()
    {
        RuleFor(request => request)
            .Must(request => request.Input.Result is "Passed" or "NeedsRepair" or "Unrepairable")
            .WithMessage(BusinessInventoryResponseDto.DefaultError);
    }
}

public sealed class CreateStocktakeCommandValidator : AbstractValidator<CreateStocktakeCommand>
{
    public CreateStocktakeCommandValidator()
    {
        RuleFor(request => request)
            .Must(request => !string.IsNullOrWhiteSpace(request.Input.Title)
                && request.Input.Title.Length <= 200
                && request.Input.LocationIds.Count > 0)
            .WithMessage(BusinessInventoryResponseDto.DefaultError);
    }
}
