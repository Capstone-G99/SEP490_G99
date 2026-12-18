using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Receiving.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Receiving;

public class AccessoryCommandTests
{
    [Theory]
    [InlineData(-1, -1, null)]
    [InlineData(0, 0, null)]
    [InlineData(3, 8, 8)]
    public async Task Update_TrimsTextAndClampsNumericValues(int value, int location, int? expectedLocation)
    {
        var item = new Accessory { AccessoryId = 5, StockQuantity = 10, PurchasePrice = 10, UnitPrice = 10, LocationId = 9 };
        var store = new Mock<IAccessoryRepository>();
        store.Setup(s => s.GetByIdAsync(5, default)).ReturnsAsync(item);
        var result = await new UpdateAccessoryCommandHandler(store.Object).Handle(new(5, new()
        {
            AccessoryCode = " ACC ",
            AccessoryName = " Bench ",
            Category = " Seat ",
            Brand = " ",
            Unit = " Piece ",
            StockQuantity = value,
            PurchasePrice = value,
            UnitPrice = value,
            LocationId = location,
            Notes = " note "
        }), default);
        result.Should().NotBeNull();
        item.AccessoryCode.Should().Be("ACC");
        item.AccessoryName.Should().Be("Bench");
        item.Category.Should().Be("Seat");
        item.Brand.Should().BeNull();
        item.Unit.Should().Be("Piece");
        item.StockQuantity.Should().Be(Math.Max(0, value));
        item.PurchasePrice.Should().Be(Math.Max(0, value));
        item.UnitPrice.Should().Be(Math.Max(0, value));
        item.LocationId.Should().Be(expectedLocation);
        item.Notes.Should().Be(" note ");
        store.Verify(s => s.UpdateAsync(item, default), Times.Once());
    }

    [Fact]
    public async Task Update_OmittedFieldsPreservePersistedValues()
    {
        var item = new Accessory
        {
            AccessoryCode = "ACC",
            AccessoryName = "Bench",
            Category = "Seat",
            Brand = "Yamaha",
            Unit = "Piece",
            StockQuantity = 2,
            PurchasePrice = 100,
            UnitPrice = 200,
            LocationId = 8,
            Notes = "original"
        };
        var store = new Mock<IAccessoryRepository>();
        store.Setup(s => s.GetByIdAsync(5, default)).ReturnsAsync(item);
        var result = await new UpdateAccessoryCommandHandler(store.Object).Handle(new(5, new()), default);
        result.Should().NotBeNull();
        item.Should().BeEquivalentTo(new
        {
            AccessoryCode = "ACC",
            AccessoryName = "Bench",
            Category = "Seat",
            Brand = "Yamaha",
            Unit = "Piece",
            StockQuantity = 2,
            PurchasePrice = 100m,
            UnitPrice = 200m,
            LocationId = (long?)8,
            Notes = "original"
        });
    }

    [Fact]
    public async Task Update_MissingAccessoryDoesNotWrite()
    {
        var store = new Mock<IAccessoryRepository>(MockBehavior.Strict);
        store.Setup(s => s.GetByIdAsync(5, default)).ReturnsAsync((Accessory?)null);
        (await new UpdateAccessoryCommandHandler(store.Object).Handle(new(5, new()), default)).Should().BeNull();
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Delete_OnlyRemovesExistingAccessory(bool exists)
    {
        var item = new Accessory { AccessoryId = 5 };
        var store = new Mock<IAccessoryRepository>();
        store.Setup(s => s.GetByIdAsync(5, default)).ReturnsAsync(exists ? item : null);
        (await new DeleteAccessoryCommandHandler(store.Object).Handle(new(5), default)).Should().Be(exists);
        store.Verify(s => s.RemoveAsync(item, default), exists ? Times.Once() : Times.Never());
    }

    [Theory]
    [InlineData(null, null, null)]
    [InlineData(" ACC ", " Yamaha ", " Piece ")]
    public async Task Create_NormalizesFieldsAndReturnsPersistedCode(string? code, string? brand, string? unit)
    {
        const long accessoryId = 42;
        const string generatedCode = "PK-0042";
        var store = new Mock<IAccessoryRepository>();
        store.Setup(s => s.AddAsync(It.IsAny<Accessory>(), default))
            .Callback<Accessory, CancellationToken>((accessory, _) =>
            {
                accessory.AccessoryId = accessoryId;
                if (code is null)
                {
                    accessory.AccessoryCode.Should().MatchRegex(@"^AUTO-PK-[a-f0-9]{32}$");
                    accessory.AccessoryCode = generatedCode;
                }
            })
            .Returns(Task.CompletedTask);
        var result = await new CreateAccessoryCommandHandler(store.Object).Handle(new(new()
        {
            AccessoryName = " Bench ",
            AccessoryCode = code,
            Brand = brand,
            Unit = unit,
            StockQuantity = 0
        }), default);
        result.StatusCode.Should().Be(201);
        result.Data!.AccessoryName.Should().Be("Bench");
        result.Data.AccessoryId.Should().Be(accessoryId);
        result.Data.AccessoryCode.Should().Be(code?.Trim() ?? generatedCode);
        result.Data.Brand.Should().Be(brand?.Trim());
        result.Data.Unit.Should().Be(unit?.Trim() ?? "Cái");
        result.Data.StockQuantity.Should().Be(1);
        store.Verify(s => s.AddAsync(It.Is<Accessory>(a => a.AccessoryName == "Bench" && a.StockQuantity == 1), default), Times.Once());
    }
}
