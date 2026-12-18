using System;
using System.Collections.Generic;
using System.Linq;
using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Threading.Tasks;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using PianoBeauty.Application.Common.Security;
using PianoBeauty.Domain.Entities;
using PianoBeauty.Infrastructure.Persistence;

namespace PianoBeauty.API.IntegrationTests;

/// <summary>
/// HTTP-level integration tests for the six FE6.1 receiving endpoints, running
/// against a real MySQL 8 container (see <see cref="MySqlApiFactory"/>).
///
/// Unlike the unit tests, these exercise the whole pipeline: routing, the
/// MediatR + FluentValidation behaviours, JWT claim resolution, the
/// <c>RolePermissions</c> authorization lookup and the real transaction used by
/// <c>POST /{id}/inspect</c> to materialise instruments. The E2E test also reads
/// the MySQL rows back directly to prove the transaction committed.
///
/// Every test early-returns when Docker is unavailable so the suite stays green
/// on machines without a Docker daemon (same convention as
/// <c>Infrastructure.IntegrationTests</c>).
/// </summary>
public sealed class ReceivingEndpointsTests : IClassFixture<ReceivingWorkflowApiFactory>, IAsyncLifetime
{
    private const string ManagerRole = "WAREHOUSE_MANAGER";
    private const string ReadOnlyRole = "WAREHOUSE_STAFF";

    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private readonly ReceivingWorkflowApiFactory _factory;

    public ReceivingEndpointsTests(ReceivingWorkflowApiFactory factory)
    {
        _factory = factory;
    }

    public async Task InitializeAsync()
    {
        if (_factory.IsDockerAvailable)
        {
            await _factory.SeedAsync();
        }
    }

    public Task DisposeAsync() => Task.CompletedTask;

    private bool Skip => !_factory.IsDockerAvailable;

    private HttpClient ManagerClient() =>
        _factory.CreateAuthenticatedClient(_factory.Seeded.ManagerUserId, ManagerRole);

    private HttpClient ReadOnlyClient() =>
        _factory.CreateAuthenticatedClient(_factory.Seeded.ReadOnlyUserId, ReadOnlyRole);

    [Fact]
    public async Task ContractSerialPrecheck_BlocksExistingStock_AndCorrectedContractCanImportInvoice()
    {
        if (Skip)
            return;
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        var role = await db.Roles.SingleAsync(role => role.RoleCode == ManagerRole);
        foreach (var code in new[] { PermissionCodes.SalesContractRead, PermissionCodes.SalesContractManage })
        {
            var permission = await db.Permissions.SingleOrDefaultAsync(permission => permission.PermissionCode == code);
            if (permission is null)
            {
                permission = new Permission { PermissionCode = code, PermissionName = code };
                db.Permissions.Add(permission);
                await db.SaveChangesAsync();
            }
            if (!await db.RolePermissions.AnyAsync(entry => entry.RoleId == role.RoleId && entry.PermissionId == permission.PermissionId))
                db.RolePermissions.Add(new RolePermission { RoleId = role.RoleId, PermissionId = permission.PermissionId });
        }
        await db.SaveChangesAsync();

        using var client = ManagerClient();
        const string endpoint = "/api/v1/sales-contracts";
        var contractNo = $"LOCAL-{Guid.NewGuid():N}";
        var existing = await db.Instruments
            .Where(item => item.InstrumentId == _factory.Seeded.InstrumentId)
            .Select(item => item.SerialNumber)
                .SingleAsync();
        var duplicate = $" {existing!.ToLowerInvariant()} ";
        var preview = await client.PostAsJsonAsync($"{endpoint}/validate-serials", new[] { new { lineNo = 1, serialNo = duplicate } });
        preview.StatusCode.Should().Be(HttpStatusCode.OK, await preview.Content.ReadAsStringAsync());
        var previewBody = await preview.Content.ReadFromJsonAsync<JsonElement>();
        previewBody.GetProperty("conflicts")[0].GetProperty("code").GetString().Should().Be("SERIAL_ALREADY_IN_STOCK");

        object Contract(string serial) => new
        {
            contractNo,
            sellerName = contractNo,
            itemsJson = JsonSerializer.Serialize(new[] { new { isPiano = true, modelNo = "U3", serialNo = serial } })
        };
        var rejected = await client.PostAsJsonAsync(endpoint, Contract(duplicate));
        rejected.StatusCode.Should().Be(HttpStatusCode.Conflict, await rejected.Content.ReadAsStringAsync());
        var rejectedBody = await rejected.Content.ReadFromJsonAsync<JsonElement>();
        rejectedBody.GetProperty("error").GetProperty("code").GetString().Should().Be("CONTRACT_SERIAL_CONFLICT");
        (await db.SalesContracts.AnyAsync(contract => contract.ContractNo == contractNo)).Should().BeFalse();
        (await db.Suppliers.AnyAsync(supplier => supplier.SupplierName == contractNo)).Should().BeFalse();

        var validSerial = $"S-{Guid.NewGuid():N}";
        var created = await client.PostAsJsonAsync(endpoint, Contract(validSerial));
        created.StatusCode.Should().Be(HttpStatusCode.Created, await created.Content.ReadAsStringAsync());
        var body = await created.Content.ReadFromJsonAsync<JsonElement>();
        var invoice = await client.PostAsJsonAsync("/api/v1/invoices", new
        {
            invoiceNo = contractNo,
            contractNo,
            contractId = body.GetProperty("contractId").GetInt64()
        });
        invoice.StatusCode.Should().Be(HttpStatusCode.Created, await invoice.Content.ReadAsStringAsync());
    }

    [Theory]
    [InlineData("full", false)]
    [InlineData("deduct", true)]
    [InlineData("compensation", false)]
    public async Task FinalizeInvoice_RecordsStockAndCompletesReceiptOnce(string resolution, bool accessoriesOnly)
    {
        if (Skip)
            return;
        var invoiceNo = $"INVOICE-{Guid.NewGuid():N}";
        var serial = $"SER-{Guid.NewGuid():N}";
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        var contract = new PianoBeauty.Domain.Entities.SalesContract { ContractNo = invoiceNo, Status = "AwaitingReceiving" };
        db.SalesContracts.Add(contract);
        await db.SaveChangesAsync();
        db.CommercialInvoices.Add(new()
        {
            InvoiceNo = invoiceNo,
            ContractNo = contract.ContractNo,
            ContractId = contract.ContractId,
            Status = "AwaitingReceiving"
        });
        var location = new PianoBeauty.Domain.Entities.WarehouseLocation
        {
            LocationCode = $"LOC-{Guid.NewGuid():N}",
            LocationType = "INSTRUMENT",
            IsActive = true
        };
        db.WarehouseLocations.Add(location);
        await db.SaveChangesAsync();

        var payload = new
        {
            invoiceNo,
            resolution,
            exchangeRate = 165,
            finalTotalAmount = 2000,
            shortageDeductedAmount = resolution == "deduct" ? 500 : 0,
            pendingCompensationItems = resolution == "compensation" ? new[] { new { quantity = 1 } } : [],
            instruments = accessoriesOnly ? [] : new[] { new
            {
                instrumentTypeId = _factory.Seeded.InstrumentTypeId, modelId = _factory.Seeded.ModelId,
                locationId = location.LocationId, instrumentName = "Piano", containerName = "CTN-1",
                quantity = 1, purchaseUnitPrice = 1200, condition = "New",
                items = new[] { new { serialNumber = serial, locationId = location.LocationId } }
            } },
            accessories = accessoriesOnly ? new[] { new { accessoryName = "Piano bench", stockQuantity = 2, locationId = location.LocationId } } : [],
            spareParts = Array.Empty<object>()
        };

        using var client = ManagerClient();
        const string endpoint = "/api/v1/receiving/records/finalize-invoice";
        var response = await client.PostAsJsonAsync(endpoint, payload);
        response.StatusCode.Should().Be(HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
        var body = await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        var recordId = body.GetProperty("receivingRecordId").GetInt64();
        body.GetProperty("status").GetString().Should().Be("Completed");

        var retry = await client.PostAsJsonAsync(endpoint, payload);
        retry.StatusCode.Should().Be(HttpStatusCode.OK);
        var retryBody = await retry.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        retryBody.GetProperty("receivingRecordId").GetInt64().Should().Be(recordId);

        var invoice = await db.CommercialInvoices
            .AsNoTracking()
            .SingleAsync(i => i.InvoiceNo == invoiceNo);
        invoice.ReceivingRecordId.Should().Be(recordId);
        invoice.Status.Should().Be("Completed");
        (await db.SalesContracts
            .AsNoTracking()
            .SingleAsync(c => c.ContractId == contract.ContractId)).Status.Should().Be("Completed");
        invoice.ShortageResolution.Should().Be(resolution);
        invoice.CompensationStatus.Should().Be(resolution == "compensation" ? "PendingCompensation" : "None");
        (await db.ReceivingRecords.CountAsync(r => r.InvoiceNo == invoiceNo)).Should().Be(1);
        (await db.Instruments.CountAsync(i => i.SerialNumber == serial && i.LocationId == location.LocationId)).Should().Be(accessoriesOnly ? 0 : 1);
        (await db.Accessories.CountAsync(a => a.LocationId == location.LocationId)).Should().Be(accessoriesOnly ? 1 : 0);

        if (accessoriesOnly)
        {
            var stock = await db.Accessories.SingleAsync(a => a.LocationId == location.LocationId);
            stock.StockQuantity = 0;
            await db.SaveChangesAsync();
        }
        var detail = await client.GetFromJsonAsync<JsonElement>($"/api/v1/receiving/records/{recordId}", JsonOptions);
        var received = detail.GetProperty("items").EnumerateArray().Single();
        received.GetProperty("category").GetString().Should().Be(accessoriesOnly ? "ACCESSORY" : "PIANO");
        received.GetProperty("quantity").GetInt32().Should().Be(accessoriesOnly ? 2 : 1);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task RecoverDeduction_UsesReceiptLedgerForEligibilityAndPosting(bool alreadyPosted)
    {
        if (Skip)
            return;
        using var client = ManagerClient();
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        var created = await CreateRecordAsync(client);
        var recordId = created.GetProperty("receivingRecordId").GetInt64();
        var record = await db.ReceivingRecords.SingleAsync(r => r.ReceivingRecordId == recordId);
        var invoiceNo = $"DED-{Guid.NewGuid():N}";
        var serial = $"SER-{Guid.NewGuid():N}";
        var now = DateTime.UtcNow;
        var location = new WarehouseLocation
        {
            LocationCode = $"LOC-{Guid.NewGuid():N}",
            LocationType = "INSTRUMENT",
            IsActive = true
        };
        db.WarehouseLocations.Add(location);
        record.InvoiceNo = invoiceNo;
        db.CommercialInvoices.Add(new CommercialInvoice
        {
            InvoiceNo = invoiceNo,
            ReceivingRecordId = recordId,
            ReceivingCode = record.ReceivingCode,
            Status = "AwaitingReceiving",
            ShortageResolution = "deduct",
            ShortageDeductedAmount = 500,
            FinalTotalAmount = 2000,
            ExchangeRate = 165
        });
        record.Instruments.Add(new ReceivingInstrument
        {
            InstrumentTypeId = _factory.Seeded.InstrumentTypeId,
            ModelId = _factory.Seeded.ModelId,
            SerialNumber = serial,
            Location = location,
            Condition = "New",
            InspectionResult = "Pending",
            PurchasePrice = 200_000,
            CurrentCostPrice = 200_000,
            CreatedAt = now,
            UpdatedAt = now
        });
        record.QuantityEntries.Add(new ReceivingQuantityEntry
        {
            InstrumentTypeId = _factory.Seeded.InstrumentTypeId,
            ModelId = _factory.Seeded.ModelId,
            InstrumentName = "Piano",
            ContainerName = "CTN-1",
            Quantity = 1,
            Location = location,
            CreatedBy = _factory.Seeded.ManagerUserId,
            ReceivedAt = now,
            CreatedAt = now
        });
        db.InventoryTransactions.Add(new InventoryTransaction
        {
            TransactionType = "Receipt",
            ReferenceType = "ReceivingRecord",
            ReferenceId = alreadyPosted ? recordId : 0,
            InstrumentId = _factory.Seeded.InstrumentId,
            PerformedBy = _factory.Seeded.ManagerUserId,
            TransactionDate = now
        });
        await db.SaveChangesAsync();

        var detailUrl = $"/api/v1/receiving/records/{recordId}";
        var recoveryUrl = $"/api/v1/receiving/records/finalize-invoice/{recordId}/recover-deduction";
        var detail = await client.GetFromJsonAsync<JsonElement>(detailUrl, JsonOptions);
        detail.GetProperty("canRecoverInvoiceDeduction").GetBoolean().Should().Be(!alreadyPosted);

        if (alreadyPosted)
        {
            var conflict = await client.PostAsync(recoveryUrl, null);
            conflict.StatusCode.Should().Be(HttpStatusCode.Conflict, await conflict.Content.ReadAsStringAsync());
        }
        else
        {
            var attempts = await Task.WhenAll(client.PostAsync(recoveryUrl, null), client.PostAsync(recoveryUrl, null));
            attempts.Should().Contain(response => response.StatusCode == HttpStatusCode.OK);
            attempts.Should().OnlyContain(response =>
                response.StatusCode == HttpStatusCode.OK || response.StatusCode == HttpStatusCode.Conflict);
            var retry = await client.PostAsync(recoveryUrl, null);
            retry.StatusCode.Should().Be(HttpStatusCode.OK);
            var retriedReceipt = await retry.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
            retriedReceipt.GetProperty("receivingRecordId").GetInt64().Should().Be(recordId);
        }

        (await db.InventoryTransactions.CountAsync(t => t.TransactionType == "Receipt"
            && t.ReferenceType == "ReceivingRecord" && t.ReferenceId == recordId)).Should().Be(1);
        (await db.Instruments.CountAsync(i => i.SerialNumber == serial && i.LocationId == location.LocationId))
            .Should().Be(alreadyPosted ? 0 : 1);
        var updated = await client.GetFromJsonAsync<JsonElement>(detailUrl, JsonOptions);
        updated.GetProperty("status").GetString().Should().Be(alreadyPosted ? "Draft" : "Completed");
        updated.GetProperty("canRecoverInvoiceDeduction").GetBoolean().Should().BeFalse();
        if (!alreadyPosted)
            updated.GetProperty("items").EnumerateArray().Single().GetProperty("serialNo").GetString().Should().Be(serial);
    }

    [Fact]
    public async Task FinalizeInvoice_ReusesMatchingAccessoryAndPreservesEachReceiptQuantity()
    {
        if (Skip)
            return;
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        var location = new PianoBeauty.Domain.Entities.WarehouseLocation
        {
            LocationCode = $"LOC-{Guid.NewGuid():N}",
            LocationType = "INSTRUMENT",
            IsActive = true
        };
        var otherLocation = new PianoBeauty.Domain.Entities.WarehouseLocation
        {
            LocationCode = $"LOC-{Guid.NewGuid():N}",
            LocationType = "INSTRUMENT",
            IsActive = true
        };
        var firstNo = $"INVOICE-{Guid.NewGuid():N}";
        var secondNo = $"INVOICE-{Guid.NewGuid():N}";
        db.WarehouseLocations.AddRange(location, otherLocation);
        db.CommercialInvoices.AddRange(
            new()
            {
                InvoiceNo = firstNo,
                Status = "AwaitingReceiving"
            },
            new()
            {
                InvoiceNo = secondNo,
                Status = "AwaitingReceiving"
            });
        await db.SaveChangesAsync();

        object Payload(string invoiceNo, object[] accessories) => new
        {
            invoiceNo,
            resolution = "full",
            exchangeRate = 165,
            finalTotalAmount = 2000,
            shortageDeductedAmount = 0,
            pendingCompensationItems = Array.Empty<object>(),
            instruments = Array.Empty<object>(),
            accessories,
            spareParts = Array.Empty<object>()
        };
        var first = Payload(firstNo, [new { accessoryName = "PIANO BENCH", stockQuantity = 2, locationId = location.LocationId }]);
        var second = Payload(secondNo,
        [
            new { accessoryName = " piano bench ", stockQuantity = 3, locationId = location.LocationId },
            new { accessoryName = "PIANO BENCH", stockQuantity = 4, locationId = otherLocation.LocationId }
        ]);
        using var client = ManagerClient();
        const string endpoint = "/api/v1/receiving/records/finalize-invoice";
        var firstResponse = await client.PostAsJsonAsync(endpoint, first);
        firstResponse.StatusCode.Should().Be(HttpStatusCode.OK, await firstResponse.Content.ReadAsStringAsync());
        var firstId = (await firstResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions)).GetProperty("receivingRecordId").GetInt64();
        var secondResponse = await client.PostAsJsonAsync(endpoint, second);
        secondResponse.StatusCode.Should().Be(HttpStatusCode.OK, await secondResponse.Content.ReadAsStringAsync());
        var secondId = (await secondResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions)).GetProperty("receivingRecordId").GetInt64();
        (await client.PostAsJsonAsync(endpoint, second)).StatusCode.Should().Be(HttpStatusCode.OK);

        var stock = await db.Accessories
            .AsNoTracking()
            .Where(a => a.LocationId == location.LocationId || a.LocationId == otherLocation.LocationId)
            .ToListAsync();
        stock.Should().HaveCount(2);
        stock.Single(a => a.LocationId == location.LocationId).StockQuantity.Should().Be(5);
        stock.Single(a => a.LocationId == otherLocation.LocationId).StockQuantity.Should().Be(4);
        var firstDetail = await client.GetFromJsonAsync<JsonElement>($"/api/v1/receiving/records/{firstId}", JsonOptions);
        var secondDetail = await client.GetFromJsonAsync<JsonElement>($"/api/v1/receiving/records/{secondId}", JsonOptions);
        firstDetail.GetProperty("items").EnumerateArray().Single().GetProperty("quantity").GetInt32().Should().Be(2);
        secondDetail
            .GetProperty("items")
            .EnumerateArray()
            .Select(i => i.GetProperty("quantity").GetInt32())
            .Should()
            .Equal(3, 4);
    }

    private static object CreateRecordBody(long? supplierId = null) => new
    {
        supplierId,
        batchId = (long?)null,
        notes = "Integration test shipment"
    };

    private static object AddLineBody(long typeId, long modelId, string? serial) => new
    {
        instrumentTypeId = typeId,
        modelId,
        serialNumber = serial,
        color = "Black",
        size = (string?)null,
        condition = "New",
        purchasePrice = 1000.00m,
        currentCostPrice = 1000.00m,
        notes = "Line from integration test"
    };

    private async Task<JsonElement> CreateRecordAsync(HttpClient client)
    {
        var response = await client.PostAsJsonAsync(
            "/api/v1/receiving/records",
            CreateRecordBody(_factory.Seeded.SupplierId));
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
    }

    private async Task<JsonElement> AddLineAsync(HttpClient client, long recordId, string serial)
    {
        var response = await client.PostAsJsonAsync(
            $"/api/v1/receiving/records/{recordId}/instruments",
            AddLineBody(_factory.Seeded.InstrumentTypeId, _factory.Seeded.ModelId, serial));
        response.StatusCode.Should().Be(HttpStatusCode.Created);
        return await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
    }

    // ---------- authorization ----------

    [Fact]
    public async Task GetRecords_Returns401_WhenNoTokenIsProvided()
    {
        if (Skip)
            return;

        var response = await _factory.CreateClient().GetAsync("/api/v1/receiving/records");

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task CreateRecord_Returns401_WhenNoTokenIsProvided()
    {
        if (Skip)
            return;

        var response = await _factory.CreateClient().PostAsJsonAsync(
            "/api/v1/receiving/records",
            CreateRecordBody());

        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task CreateRecord_Returns403_WhenRoleLacksInventoryWrite()
    {
        if (Skip)
            return;

        // WAREHOUSE_STAFF only holds inventory.read.
        var response = await ReadOnlyClient().PostAsJsonAsync(
            "/api/v1/receiving/records",
            CreateRecordBody());

        response.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task GetRecords_IsAllowed_WhenRoleOnlyHasInventoryRead()
    {
        if (Skip)
            return;

        var response = await ReadOnlyClient().GetAsync("/api/v1/receiving/records");

        response.StatusCode.Should().Be(HttpStatusCode.OK);
    }

    // ---------- validation and not-found ----------

    [Fact]
    public async Task GetRecordById_Returns404_WhenRecordDoesNotExist()
    {
        if (Skip)
            return;

        var response = await ManagerClient().GetAsync("/api/v1/receiving/records/999999");

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        body.GetProperty("error").GetProperty("code").GetString()
            .Should().Be("RECEIVING_ERROR");
    }

    // ---------- end-to-end receiving flow ----------

    [Fact]
    public async Task ReceivingFlow_MaterialisesInstrument_WhenEveryLinePasses()
    {
        if (Skip)
            return;

        var client = ManagerClient();
        var record = await CreateRecordAsync(client);
        var recordId = record.GetProperty("receivingRecordId").GetInt64();
        record.GetProperty("status").GetString().Should().Be("Draft");
        var receivingCode = record.GetProperty("receivingCode").GetString();
        receivingCode.Should().Be($"RCV-{recordId:D4}");
        record.GetProperty("supplierName").GetString().Should().Be("Test Supplier");

        var line = await AddLineAsync(client, recordId, $"E2E-{Guid.NewGuid():N}");
        var lineId = line.GetProperty("receivingInstrumentId").GetInt64();
        line.GetProperty("inspectionResult").GetString().Should().Be("Pending");
        line.GetProperty("materialisedInstrumentId").ValueKind
            .Should().Be(JsonValueKind.Null);

        var inspectResponse = await client.PostAsJsonAsync(
            $"/api/v1/receiving/records/{recordId}/inspect",
            new
            {
                result = "Passed",
                discrepancySummary = (string?)null,
                notes = "All good",
                lineResults = new[]
                {
                    new { receivingInstrumentId = lineId, result = "Passed", discrepancyReason = (string?)null }
                }
            });

        inspectResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var inspected = await inspectResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        inspected.GetProperty("status").GetString().Should().Be("Completed");
        var inspectedLine = inspected.GetProperty("instruments")[0];
        inspectedLine.GetProperty("inspectionResult").GetString().Should().Be("Passed");
        var materialisedId = inspectedLine.GetProperty("materialisedInstrumentId").GetInt64();
        materialisedId.Should().BePositive();
        inspected.GetProperty("latestInspection").GetProperty("result").GetString()
            .Should().Be("Passed");

        // Re-read the aggregate through the detail endpoint.
        var detailResponse = await client.GetAsync($"/api/v1/receiving/records/{recordId}");
        detailResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var detail = await detailResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        detail.GetProperty("status").GetString().Should().Be("Completed");
        detail.GetProperty("instruments")[0]
            .GetProperty("materialisedInstrumentId").GetInt64()
            .Should().Be(materialisedId);

        // Prove the transaction really committed: one Instrument and one
        // append-only Receipt transaction exist in MySQL.
        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();

        var savedCode = await db.ReceivingRecords
            .Where(r => r.ReceivingRecordId == recordId)
            .Select(r => r.ReceivingCode)
                .SingleAsync();
        savedCode.Should().Be(receivingCode);

        var instrument = await db.Instruments
            .AsNoTracking()
            .SingleAsync(i => i.InstrumentId == materialisedId);
        instrument.InventoryNumber.Should().MatchRegex(@"^INS-\d{8}-\d{4}$");
        instrument.SerialNumber.Should().Be(line.GetProperty("serialNumber").GetString());
        instrument.PurchasePrice.Should().Be(1000.00m);

        var receipt = await db.InventoryTransactions
            .AsNoTracking()
            .SingleAsync(t => t.InstrumentId == materialisedId);
        receipt.TransactionType.Should().Be("Receipt");
        receipt.ReferenceType.Should().Be("ReceivingRecord");
        receipt.ReferenceId.Should().Be(recordId);
        receipt.PerformedBy.Should().Be(_factory.Seeded.ManagerUserId);

        var inspection = await db.ReceivingInspections
            .AsNoTracking()
            .SingleAsync(i => i.ReceivingRecordId == recordId);
        inspection.Result.Should().Be("Passed");
        inspection.InspectorId.Should().Be(_factory.Seeded.ManagerUserId);
    }

    [Fact]
    public async Task CreateAccessory_WithoutCode_ReturnsAndPersistsCodeBasedOnId()
    {
        if (Skip)
            return;

        using var client = ManagerClient();
        var response = await client.PostAsJsonAsync("/api/v1/accessories", new
        {
            accessoryName = "Test bench"
        });
        response.StatusCode.Should().Be(HttpStatusCode.Created, await response.Content.ReadAsStringAsync());
        var created = await response.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        var id = created.GetProperty("accessoryId").GetInt64();
        var code = created.GetProperty("accessoryCode").GetString();
        code.Should().Be($"PK-{id:D4}");

        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        var savedCode = await db.Accessories
            .Where(a => a.AccessoryId == id)
            .Select(a => a.AccessoryCode)
                .SingleAsync();
        savedCode.Should().Be(code);
    }

    [Fact]
    public async Task ReceivingFlow_MaterialisesOnlyPassingLines_WhenOneLineFails()
    {
        if (Skip)
            return;

        var client = ManagerClient();
        var record = await CreateRecordAsync(client);
        var recordId = record.GetProperty("receivingRecordId").GetInt64();

        var passingLine = await AddLineAsync(client, recordId, $"E2E-OK-{Guid.NewGuid():N}");
        var failingLine = await AddLineAsync(client, recordId, $"E2E-BAD-{Guid.NewGuid():N}");

        var inspectResponse = await client.PostAsJsonAsync(
            $"/api/v1/receiving/records/{recordId}/inspect",
            new
            {
                result = "Failed",
                discrepancySummary = "One unit arrived damaged",
                notes = (string?)null,
                lineResults = new object[]
                {
                    new
                    {
                        receivingInstrumentId = passingLine.GetProperty("receivingInstrumentId").GetInt64(),
                        result = "Passed",
                        discrepancyReason = (string?)null
                    },
                    new
                    {
                        receivingInstrumentId = failingLine.GetProperty("receivingInstrumentId").GetInt64(),
                        result = "Failed",
                        discrepancyReason = "Scratched body"
                    }
                }
            });

        inspectResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var inspected = await inspectResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        inspected.GetProperty("status").GetString().Should().Be("Discrepancy");
        inspected.GetProperty("latestInspection").GetProperty("result").GetString()
            .Should().Be("Discrepancy");

        var lines = inspected.GetProperty("instruments").EnumerateArray().ToList();
        lines.Should().HaveCount(2);

        var passedLine = lines.Single(l =>
            l.GetProperty("serialNumber").GetString() == passingLine.GetProperty("serialNumber").GetString());
        var failedLine = lines.Single(l =>
            l.GetProperty("serialNumber").GetString() == failingLine.GetProperty("serialNumber").GetString());

        passedLine.GetProperty("inspectionResult").GetString().Should().Be("Passed");
        passedLine.GetProperty("materialisedInstrumentId").GetInt64().Should().BePositive();
        failedLine.GetProperty("inspectionResult").GetString().Should().Be("Failed");
        failedLine.GetProperty("discrepancyReason").GetString().Should().Be("Scratched body");
        failedLine.GetProperty("materialisedInstrumentId").ValueKind.Should().Be(JsonValueKind.Null);

        // Exactly one instrument was materialised for the two lines.
        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<PianoBeautyDbContext>();
        var receipts = await db.InventoryTransactions
            .AsNoTracking()
            .CountAsync(t => t.ReferenceType == "ReceivingRecord" && t.ReferenceId == recordId);
        receipts.Should().Be(1);
    }

    [Fact]
    public async Task AddLine_Returns409_WhenRecordIsNoLongerDraft()
    {
        if (Skip)
            return;

        var client = ManagerClient();
        var record = await CreateRecordAsync(client);
        var recordId = record.GetProperty("receivingRecordId").GetInt64();
        var line = await AddLineAsync(client, recordId, $"E2E-LOCK-{Guid.NewGuid():N}");

        var inspectResponse = await client.PostAsJsonAsync(
            $"/api/v1/receiving/records/{recordId}/inspect",
            new
            {
                result = "Passed",
                discrepancySummary = (string?)null,
                notes = (string?)null,
                lineResults = new[]
                {
                    new
                    {
                        receivingInstrumentId = line.GetProperty("receivingInstrumentId").GetInt64(),
                        result = "Passed",
                        discrepancyReason = (string?)null
                    }
                }
            });
        inspectResponse.StatusCode.Should().Be(HttpStatusCode.OK);

        // Lines are immutable once the record left Draft.
        var secondLine = await client.PostAsJsonAsync(
            $"/api/v1/receiving/records/{recordId}/instruments",
            AddLineBody(_factory.Seeded.InstrumentTypeId, _factory.Seeded.ModelId, $"E2E-LATE-{Guid.NewGuid():N}"));

        secondLine.StatusCode.Should().Be(HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task ReportDiscrepancy_MarksLineFailed_AndInspectResolvesToDiscrepancy()
    {
        if (Skip)
            return;

        var client = ManagerClient();
        var record = await CreateRecordAsync(client);
        var recordId = record.GetProperty("receivingRecordId").GetInt64();
        var line = await AddLineAsync(client, recordId, $"E2E-DISC-{Guid.NewGuid():N}");
        var lineId = line.GetProperty("receivingInstrumentId").GetInt64();

        var discrepancyResponse = await client.PostAsJsonAsync(
            $"/api/v1/receiving/records/{recordId}/discrepancy",
            new
            {
                receivingInstrumentId = lineId,
                discrepancyReason = "  Wrong colour  ",
                notes = (string?)null
            });

        discrepancyResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var flagged = await discrepancyResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        flagged.GetProperty("inspectionResult").GetString().Should().Be("Failed");
        flagged.GetProperty("discrepancyReason").GetString().Should().Be("Wrong colour");

        var inspectResponse = await client.PostAsJsonAsync(
            $"/api/v1/receiving/records/{recordId}/inspect",
            new
            {
                result = "Failed",
                discrepancySummary = "One unit rejected",
                notes = (string?)null,
                lineResults = new[]
                {
                    new { receivingInstrumentId = lineId, result = "Failed", discrepancyReason = "Wrong colour" }
                }
            });

        inspectResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var inspected = await inspectResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        inspected.GetProperty("status").GetString().Should().Be("Discrepancy");
    }

    [Fact]
    public async Task Inspect_Returns409_WhenSerialAlreadyExistsInInventory()
    {
        if (Skip)
            return;

        var client = ManagerClient();

        // First receiving materialises the serial into inventory.
        var firstRecord = await CreateRecordAsync(client);
        var firstRecordId = firstRecord.GetProperty("receivingRecordId").GetInt64();
        var sharedSerial = $"E2E-DUP-{Guid.NewGuid():N}";
        var firstLine = await AddLineAsync(client, firstRecordId, sharedSerial);
        var firstInspect = await client.PostAsJsonAsync(
            $"/api/v1/receiving/records/{firstRecordId}/inspect",
            new
            {
                result = "Passed",
                discrepancySummary = (string?)null,
                notes = (string?)null,
                lineResults = new[]
                {
                    new
                    {
                        receivingInstrumentId = firstLine.GetProperty("receivingInstrumentId").GetInt64(),
                        result = "Passed",
                        discrepancyReason = (string?)null
                    }
                }
            });
        firstInspect.StatusCode.Should().Be(HttpStatusCode.OK);

        // A second record carrying the same serial must be rejected.
        var secondRecord = await CreateRecordAsync(client);
        var secondRecordId = secondRecord.GetProperty("receivingRecordId").GetInt64();
        var secondLine = await AddLineAsync(client, secondRecordId, sharedSerial);
        var secondInspect = await client.PostAsJsonAsync(
            $"/api/v1/receiving/records/{secondRecordId}/inspect",
            new
            {
                result = "Passed",
                discrepancySummary = (string?)null,
                notes = (string?)null,
                lineResults = new[]
                {
                    new
                    {
                        receivingInstrumentId = secondLine.GetProperty("receivingInstrumentId").GetInt64(),
                        result = "Passed",
                        discrepancyReason = (string?)null
                    }
                }
            });

        secondInspect.StatusCode.Should().Be(HttpStatusCode.Conflict);
        var body = await secondInspect.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        body.GetProperty("error").GetProperty("message").GetString()
            .Should().Contain(sharedSerial);
    }

    [Fact]
    public async Task GetRecords_ReturnsPagedResult_FilterableByStatus()
    {
        if (Skip)
            return;

        var client = ManagerClient();
        await CreateRecordAsync(client);

        var draftResponse = await client.GetAsync("/api/v1/receiving/records?status=Draft&page=1&pageSize=5");
        draftResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var draftBody = await draftResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        draftBody.GetProperty("page").GetInt32().Should().Be(1);
        draftBody.GetProperty("pageSize").GetInt32().Should().Be(5);
        draftBody.GetProperty("total").GetInt32().Should().BeGreaterThan(0);
        draftBody.GetProperty("items").GetArrayLength().Should().BeGreaterThan(0);

        var completedResponse = await client.GetAsync("/api/v1/receiving/records?status=Completed");
        var completedBody = await completedResponse.Content.ReadFromJsonAsync<JsonElement>(JsonOptions);
        foreach (var item in completedBody.GetProperty("items").EnumerateArray())
        {
            item.GetProperty("status").GetString().Should().Be("Completed");
        }
    }
}

public sealed class ReceivingWorkflowApiFactory : MySqlApiFactory
{
    protected override bool UseCurrentSchema => true;
}
