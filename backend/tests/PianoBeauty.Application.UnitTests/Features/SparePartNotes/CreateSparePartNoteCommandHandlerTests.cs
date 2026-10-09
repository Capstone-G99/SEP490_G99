using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.SparePartNotes.Commands;
using PianoBeauty.Application.Features.SparePartNotes.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.SparePartNotes;

/// <summary>
/// Unit tests cho <see cref="CreateSparePartNoteCommandHandler"/>:
///   - User phải authenticated (401).
///   - Warehouse phải tồn tại (404).
///   - PreferredSupplier (nếu có) phải tồn tại (404).
///   - Mỗi SparePartId trong Items phải tồn tại (404).
///   - Happy path: tạo Note với snapshot PartName/Unit từ SparePart.
/// </summary>
public sealed class CreateSparePartNoteCommandHandlerTests
{
    private readonly Mock<ISparePartNoteRepository> _noteRepo = new(MockBehavior.Strict);
    private readonly Mock<ISparePartRepository> _spRepo = new(MockBehavior.Strict);
    private readonly Mock<IWarehouseRepository> _warehouseRepo = new(MockBehavior.Strict);
    private readonly Mock<ISupplierRepository> _supplierRepo = new(MockBehavior.Strict);
    private readonly Mock<ICurrentUserService> _currentUser = new(MockBehavior.Strict);
    private readonly CreateSparePartNoteCommandHandler _sut;

    public CreateSparePartNoteCommandHandlerTests()
    {
        _sut = new CreateSparePartNoteCommandHandler(
            _noteRepo.Object, _spRepo.Object, _warehouseRepo.Object,
            _supplierRepo.Object, _currentUser.Object);
    }

    private void Authenticate(long userId = 1)
    {
        _currentUser.Setup(c => c.IsAuthenticated).Returns(true);
        _currentUser.Setup(c => c.UserId).Returns(userId);
    }

    [Fact]
    public async Task Handle_Anonymous_Returns401()
    {
        _currentUser.Setup(c => c.IsAuthenticated).Returns(false);

        var result = await _sut.Handle(
            new CreateSparePartNoteCommand(new CreateSparePartNoteDto { Title = "T", WarehouseId = 1 }),
            CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(401);
    }

    [Fact]
    public async Task Handle_WarehouseNotFound_Returns404()
    {
        Authenticate();
        _warehouseRepo.Setup(w => w.ExistsAsync(99)).ReturnsAsync(false);

        var result = await _sut.Handle(
            new CreateSparePartNoteCommand(new CreateSparePartNoteDto { Title = "T", WarehouseId = 99 }),
            CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(404);
        result.Error.Should().Contain("kho");
    }

    [Fact]
    public async Task Handle_SupplierNotFound_Returns404()
    {
        Authenticate();
        _warehouseRepo.Setup(w => w.ExistsAsync(1)).ReturnsAsync(true);
        _supplierRepo.Setup(s => s.ExistsAsync(99)).ReturnsAsync(false);

        var result = await _sut.Handle(
            new CreateSparePartNoteCommand(new CreateSparePartNoteDto
            {
                Title = "T", WarehouseId = 1, PreferredSupplierId = 99
            }),
            CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(404);
        result.Error.Should().Contain("nhà cung cấp");
    }

    [Fact]
    public async Task Handle_SparePartNotFound_Returns404()
    {
        Authenticate();
        _warehouseRepo.Setup(w => w.ExistsAsync(1)).ReturnsAsync(true);
        _spRepo.Setup(s => s.GetByIdAsync(88, It.IsAny<CancellationToken>()))
               .ReturnsAsync((SparePart?)null);

        var result = await _sut.Handle(
            new CreateSparePartNoteCommand(new CreateSparePartNoteDto
            {
                Title = "T", WarehouseId = 1,
                Items = new List<CreateSparePartNoteItemDto>
                {
                    new() { SparePartId = 88, RecommendedQuantity = 1, EstimatedUnitPrice = 100 }
                }
            }),
            CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(404);
        result.Error.Should().Contain("linh kiện");
    }

    [Fact]
    public async Task Handle_HappyPath_CreatesNote_SnapshotsPartNameAndUnit()
    {
        Authenticate(userId: 7);
        _warehouseRepo.Setup(w => w.ExistsAsync(1)).ReturnsAsync(true);

        var sp = new SparePart
        {
            SparePartId = 11,
            PartCode = "LK-001",
            PartName = "Dây đàn Yamaha U1",
            Unit = "Bộ",
            StockQuantity = 2,
            MinStockThreshold = 5,
            UnitPrice = 1500000
        };
        _spRepo.Setup(s => s.GetByIdAsync(11, It.IsAny<CancellationToken>())).ReturnsAsync(sp);

        SparePartNote? captured = null;
        _noteRepo
            .Setup(n => n.AddAsync(It.IsAny<SparePartNote>(), It.IsAny<CancellationToken>()))
            .Callback<SparePartNote, CancellationToken>((n, _) =>
            {
                n.SparePartNoteId = 99;
                captured = n;
            })
            .ReturnsAsync((SparePartNote n, CancellationToken _) => n);

        var result = await _sut.Handle(
            new CreateSparePartNoteCommand(new CreateSparePartNoteDto
            {
                Title = "Note Q4",
                Description = "Mô tả",
                WarehouseId = 1,
                Items = new List<CreateSparePartNoteItemDto>
                {
                    new() { SparePartId = 11, RecommendedQuantity = 3, EstimatedUnitPrice = 1500000 }
                }
            }),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.StatusCode.Should().Be(201);

        captured.Should().NotBeNull();
        captured!.Title.Should().Be("Note Q4");
        captured.Status.Should().Be("Draft");
        captured.CreatedBy.Should().Be(7);
        captured.Items.Should().HaveCount(1);
        captured.Items.First().PartNameSnapshot.Should().Be("Dây đàn Yamaha U1");
        captured.Items.First().UnitSnapshot.Should().Be("Bộ");
    }
}