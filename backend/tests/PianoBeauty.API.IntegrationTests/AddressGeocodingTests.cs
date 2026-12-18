using PianoBeauty.Infrastructure;
using System.Net;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using PianoBeauty.API.Controllers;
using PianoBeauty.API.Services;
using PianoBeauty.Application.Features.Inventory.DTOs;

namespace PianoBeauty.API.IntegrationTests;

public class AddressGeocodingTests
{
    private const string Feature = """
        {"features":[{"type":"Feature","properties":{"osm_id":42,"osm_type":"N","name":"Nhà hát Thành phố","housenumber":"7","street":"Công Trường Lam Sơn","city":"Hồ Chí Minh","state":"Hồ Chí Minh","country":"Việt Nam"},"geometry":{"type":"Point","coordinates":[106.703,10.776]}}]}
        """;

    private sealed class FakeHttp : HttpMessageHandler, IHttpClientFactory
    {
        public int Calls; public Uri? LastUri; public HttpStatusCode Status = HttpStatusCode.OK;
        public HttpClient CreateClient(string name) => new(this, disposeHandler: false);
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken ct)
        {
            Calls++;
            LastUri = request.RequestUri;
            return Task.FromResult(new HttpResponseMessage(Status) { Content = new StringContent(Feature, Encoding.UTF8, "application/json") });
        }
    }

    private static AddressGeocodingService Service(FakeHttp http) => new(http, new ConfigurationBuilder().Build());

    [Fact]
    public async Task AddressGeocoding_SearchEncodesVietnameseAndCachesResults()
    {
        using var http = new FakeHttp();
        using var service = Service(http);
        var results = await service.SearchAsync("Nhà hát & phố", default);
        results.Should().ContainSingle();
        results[0].Label.Should().Be("Nhà hát Thành phố, 7 Công Trường Lam Sơn, Hồ Chí Minh, Việt Nam");
        results[0].Latitude.Should().Be(10.776);
        results[0].Longitude.Should().Be(106.703);
        http.LastUri!.Query.Should().Contain("countrycode=VN").And.Contain("%26");
        (await service.SearchAsync("Nhà hát & phố", default)).Should().BeEquivalentTo(results);
        http.Calls.Should().Be(1);
    }

    [Fact]
    public async Task AddressGeocoding_ControllerRejectsInvalidInputsWithoutCallingProvider()
    {
        using var http = new FakeHttp();
        using var service = Service(http);
        var controller = new AddressesController(ControllerTestSender.ForAddresses(service));
        (await controller.Search("ab", default)).Should().BeOfType<OkObjectResult>();
        (await controller.Search(new string('a', 201), default)).Should().BeOfType<BadRequestObjectResult>();
        (await controller.Reverse(null, 10, default)).Should().BeOfType<BadRequestObjectResult>();
        (await controller.Reverse(91, 10, default)).Should().BeOfType<BadRequestObjectResult>();
        (await controller.Reverse(10, double.NaN, default)).Should().BeOfType<BadRequestObjectResult>();
        http.Calls.Should().Be(0);
    }

    [Fact]
    public async Task AddressGeocoding_ReverseUsesInvariantCoordinatesAndHandlesUnavailableService()
    {
        using var http = new FakeHttp();
        using var service = Service(http);
        (await new AddressesController(ControllerTestSender.ForAddresses(service)).Reverse(10.776, 106.703, default)).Should().BeOfType<OkObjectResult>();
        http.LastUri!.AbsolutePath.Should().Be("/reverse");
        http.LastUri.Query.Should().Contain("lat=10.776000").And.Contain("lon=106.703000");
        using var unavailableHttp = new FakeHttp { Status = HttpStatusCode.TooManyRequests };
        using var unavailable = Service(unavailableHttp);
        var result = (await new AddressesController(ControllerTestSender.ForAddresses(unavailable)).Search("Địa chỉ", default)).Should().BeAssignableTo<ObjectResult>().Subject;
        result.StatusCode.Should().Be(503);
    }

    [Fact]
    public void AddressGeocoding_IgnoresMalformedFeaturesAndValidatesSavedCoordinatePairs()
    {
        using var malformed = JsonDocument.Parse("""
            {"features":[null,{"geometry":{"coordinates":["106",10]}},{"geometry":{"coordinates":[106,95]},"properties":{}}]}
            """);
        AddressGeocodingService.ParseFeatures(malformed.RootElement).Should().BeEmpty();
        var validator = new DeliveryCoordinatesValidator();
        validator.Validate(new OrderHandoverDeliveryInfoDto()).IsValid.Should().BeTrue();
        validator.Validate(new OrderHandoverDeliveryInfoDto { Latitude = 10 }).IsValid.Should().BeFalse();
        validator.Validate(new OrderHandoverDeliveryInfoDto { Latitude = 10, Longitude = 181 }).IsValid.Should().BeFalse();
        validator.Validate(new OrderHandoverDeliveryInfoDto { Latitude = 0, Longitude = 0 }).IsValid.Should().BeTrue();
        validator.Validate(new OrderHandoverDeliveryInfoDto { Latitude = 10.776m, Longitude = 106.703m, GeocodedAddress = "Hồ Chí Minh" }).IsValid.Should().BeTrue();
        validator.Validate(new OrderHandoverDeliveryInfoDto { AddressDetails = new string('a', 1001) }).IsValid.Should().BeFalse();
    }
}
