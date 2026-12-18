using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Inventory.Commands;
using PianoBeauty.Application.Features.Inventory.DTOs;
using PianoBeauty.Domain.Entities;
using Microsoft.EntityFrameworkCore;

namespace PianoBeauty.Application.UnitTests.Features.Inventory;

public class CreateOutboundOrderCommandHandlerTests
{
    private readonly Mock<IUnitOfWork> _uow = new();
    private readonly Mock<IOutboundOrderRepository> _orders = new();
    private readonly Mock<IInstrumentRepository> _instruments = new();
    private readonly Mock<IRepairOrderRepository> _repairOrders = new();
    private readonly Mock<IOrderHandoverRepository> _handovers = new();
    private readonly Mock<ICurrentUserService> _currentUser = new();
    private readonly Mock<IUserRepository> _users = new();

    private readonly CreateOutboundOrderCommandHandler _handler;

    private readonly User _warehouseStaff = new()
    {
        UserId = 10,
        Username = "warehouse01",
        FullName = "Nguyễn Văn Mạnh",
        IsActive = true,
        Role = new Role
        {
            RoleCode = "WAREHOUSE_STAFF"
        }
    };

    private readonly User _technician = new()
    {
        UserId = 20,
        Username = "technician01",
        FullName = "Nguyễn Văn Thái",
        IsActive = true,
        Role = new Role
        {
            RoleCode = "REPAIR_TECHNICIAN"
        }
    };

    public CreateOutboundOrderCommandHandlerTests()
    {
        _uow.Setup(x => x.OutboundOrders)
            .Returns(_orders.Object);

        _uow.Setup(x => x.Instruments)
            .Returns(_instruments.Object);

        _uow.Setup(x => x.RepairOrders)
            .Returns(_repairOrders.Object);

        _uow.Setup(x => x.OrderHandovers)
            .Returns(_handovers.Object);

        _currentUser.Setup(x => x.IsAuthenticated)
            .Returns(true);

        _currentUser.Setup(x => x.UserId)
            .Returns(5);

        _users.Setup(x => x.GetByIdAsync(
                10,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(_warehouseStaff);

        _uow.Setup(x => x.ExecuteInTransactionAsync(
                It.IsAny<Func<CancellationToken, Task>>(),
                It.IsAny<CancellationToken>()))
            .Returns((
                Func<CancellationToken, Task> operation,
                CancellationToken token) => operation(token));

        _handler = new CreateOutboundOrderCommandHandler(
            _uow.Object,
            _currentUser.Object,
            _users.Object);
    }

    [Theory]
    [InlineData("Kiểm tra phím\nĐóng gói cẩn thận")]
    [InlineData(null)]
    public async Task SalesOrderStoresCustomerOnceAndOnlyTagsNonEmptyNotes(string? notes)
    {
        ArrangeStock(CreateInstrument());
        var dto = new CreateOutboundOrderDto
        {
            CustomerName = "Nguyễn An",
            CustomerPhone = "0900000000",
            DeliveryAddress = "Hà Nội",
            Notes = notes,
            Items = [new() { InstrumentId = 101, Quantity = 1 }]
        };

        var result = await _handler.Handle(new CreateOutboundOrderCommand(dto), default);

        result.StatusCode.Should().Be(201);
        result.Data!.CustomerName.Should().Be(dto.CustomerName);
        result.Data.CustomerPhone.Should().Be(dto.CustomerPhone);
        result.Data.DeliveryAddress.Should().Be(dto.DeliveryAddress);
        var order = (OutboundOrder)_orders.Invocations.Single(call => call.Method.Name == "AddAsync").Arguments[0];
        var prefix = notes == null ? "" : $"[SALE_NOTES:{notes}:SALE_NOTES]\n";
        order.WorkflowData.Should().StartWith(prefix + "[DELIVERY_INFO:");
        order.WorkflowData.Should().Contain("[EXPECTED_DELIVERY_DATE:");
    }

    private void ArrangeStock(params Instrument[] stock)
    {
        _instruments.Setup(repository => repository.GetByIdAsync(It.IsAny<long>()))
            .ReturnsAsync((long id) => stock.SingleOrDefault(instrument => instrument.InstrumentId == id));
    }

    private static Instrument CreateInstrument(
        long id = 101,
        string condition = "New",
        string status = "Available",
        DateTime? receivedAt = null)
    {
        return new Instrument
        {
            InstrumentId = id,
            InventoryNumber = $"INS-{id}",
            SerialNumber = $"SERIAL-{id}",
            ModelId = 1,
            Condition = condition,
            Status = status,
            LocationId = 1,
            ReceivedAt = receivedAt ?? new DateTime(2026, 11, 1),
            SellingPrice = 12_000_000
        };
    }

    private static CreateOutboundOrderCommand CreateCommand(
        List<long>? instrumentIds = null,
        long assignedTo = 10,
        long? technicianId = null,
        long? handoverId = null,
        bool isLiquidation = false,
        string referenceDocument = "PXK-001")
    {
        return new CreateOutboundOrderCommand(
            new CreateOutboundOrderDto
            {
                SalesChannel = "Retail",
                IsLiquidation = isLiquidation,
                InstrumentIds = instrumentIds ?? [101],
                ReferenceDocument = referenceDocument,
                AssignedTo = assignedTo,
                TechnicianId = technicianId,
                HandoverId = handoverId
            });
    }

    /// <summary>
    /// UTC015
    /// </summary>
    /// <returns></returns>
    [Fact]
    public async Task Handle_WhenUserIsNotAuthenticated_Returns401()
    {
        _currentUser.Setup(x => x.IsAuthenticated)
            .Returns(false);

        var result = await _handler.Handle(
            CreateCommand(),
            CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(401);
        result.Error.Should().Be("Chưa đăng nhập");

        _orders.Verify(
            x => x.AddAsync(
                It.IsAny<OutboundOrder>(),
                It.IsAny<CancellationToken>()),
            Times.Never);
    }

    /// <summary>
    /// UTC016
    /// </summary>
    /// <returns></returns>
    [Fact]
    public async Task Handle_WhenCurrentUserIdIsNull_Returns401()
    {
        _currentUser.Setup(x => x.UserId)
            .Returns((long?)null);

        var result = await _handler.Handle(
            CreateCommand(),
            CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(401);
        result.Error.Should().Be("Chưa đăng nhập");
    }

    /// <summary>
    /// UTC017
    /// </summary>
    /// <returns></returns>

    [Fact]
    public async Task Handle_WhenOrderCodeAlreadyExists_Returns409()
    {
        _orders.Setup(x => x.CodeExistsAsync(
                "PXK-001",
                null,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(true);

        var result = await _handler.Handle(
            CreateCommand(),
            CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(409);
        result.Error.Should().Be("Mã phiếu xuất đã tồn tại");

        _instruments.Verify(
            x => x.GetByIdAsync(It.IsAny<long>()),
            Times.Never);
    }


    /// <summary>
    /// UTC018
    /// </summary>
    /// <returns></returns>
    [Fact]
    public async Task Handle_WhenInstrumentDoesNotExist_Returns404()
    {
        ArrangeStock();

        var result = await _handler.Handle(
            CreateCommand(),
            CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(404);
        result.Error.Should().Be(
            "Không tìm thấy nhạc cụ ID 101");
    }


    /// <summary>
    /// UTC019
    /// </summary>
    /// <returns></returns>
    [Theory]
    [InlineData("Sold")]
    [InlineData("Reserved")]
    [InlineData("Under-repair")]
    [InlineData("Lost")]
    [InlineData("Scrapped")]
    public async Task Handle_WhenInstrumentIsNotAvailable_Returns409(
    string status)
    {
        var instrument = CreateInstrument(status: status);

        ArrangeStock(instrument);

        var result = await _handler.Handle(
            CreateCommand(),
            CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(409);
        result.Error.Should().Contain("không sẵn sàng");

        _orders.Verify(
            x => x.AddAsync(
                It.IsAny<OutboundOrder>(),
                It.IsAny<CancellationToken>()),
            Times.Never);
    }


    /// <summary>
    /// UTC020
    /// </summary>
    /// <returns></returns>
    [Fact]
    public async Task Handle_WhenAssignedStaffDoesNotExist_Returns400()
    {
        var instrument = CreateInstrument();

        ArrangeStock(instrument);

        _users.Setup(x => x.GetByIdAsync(
                10,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync((User?)null);

        var result = await _handler.Handle(
            CreateCommand(),
            CancellationToken.None);

        result.StatusCode.Should().Be(400);
        result.Error.Should()
            .Be("Nhân viên được phân công không hợp lệ");
    }

    /// <summary>
    /// UTC021
    /// </summary>
    /// <returns></returns>
    [Fact]
    public async Task Handle_WhenAssignedStaffIsInactive_Returns400()
    {
        var instrument = CreateInstrument();

        ArrangeStock(instrument);

        _warehouseStaff.IsActive = false;

        var result = await _handler.Handle(
            CreateCommand(),
            CancellationToken.None);

        result.StatusCode.Should().Be(400);
        result.Error.Should()
            .Be("Nhân viên được phân công không hợp lệ");
    }


    /// <summary>
    /// UTC022
    /// </summary>
    /// <returns></returns>
    [Fact]
    public async Task Handle_WhenAssignedStaffRoleIsInvalid_Returns400()
    {
        var instrument = CreateInstrument();

        ArrangeStock(instrument);

        _warehouseStaff.Role.RoleCode = "SALE_STAFF";

        var result = await _handler.Handle(
            CreateCommand(),
            CancellationToken.None);

        result.StatusCode.Should().Be(400);
        result.Error.Should().Contain(
            "Nhân viên kho hoặc Kỹ thuật viên");
    }


    /// <summary>
    /// UTC023
    /// </summary>
    /// <returns></returns>
    [Fact]
    public async Task Handle_WhenSpecifiedTechnicianIsInvalid_Returns400()
    {
        var usedInstrument = CreateInstrument(
            condition: "Used",
            status: "Available");

        ArrangeStock(usedInstrument);

        _users.Setup(x => x.GetByIdAsync(
                20,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(new User
            {
                UserId = 20,
                IsActive = true,
                Role = new Role
                {
                    RoleCode = "WAREHOUSE_STAFF"
                }
            });

        var result = await _handler.Handle(
            CreateCommand(technicianId: 20),
            CancellationToken.None);

        result.StatusCode.Should().Be(400);
        result.Error.Should().Be(
            "Kỹ thuật viên sửa chữa được chỉ định không hợp lệ");
    }


    /// <summary>
    /// UTC024
    /// </summary>
    /// <returns></returns>
    [Fact]
    public async Task Handle_WhenUsedInstrumentHasNoTechnician_Returns400()
    {
        var usedInstrument = CreateInstrument(
            condition: "Used",
            status: "Available");

        ArrangeStock(usedInstrument);

        _users.Setup(x => x.GetAllAsync(
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(new List<User>
            {
            _warehouseStaff
            });

        var result = await _handler.Handle(
            CreateCommand(),
            CancellationToken.None);

        result.StatusCode.Should().Be(400);
        result.Error.Should().Contain(
            "cần phân công Kỹ thuật viên");
    }

    /// <summary>
    /// UTC025
    /// </summary>
    /// <returns></returns>
    [Fact]
    public async Task Handle_WhenRequestIsValid_CreatesOutboundOrder()
    {
        var instrument = CreateInstrument();

        ArrangeStock(instrument);

        var result = await _handler.Handle(
            CreateCommand(),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.StatusCode.Should().Be(201);
        result.Data.Should().NotBeNull();
        result.Data!.OrderCode.Should().Be("PXK-001");
        result.Data.Status.Should().Be("Assigned");
        result.Data.InstrumentIds.Should()
                    .ContainSingle()
                    .Which.Should().Be(101L);

        instrument.Status.Should().Be("Reserved");

        _orders.Verify(
            x => x.AddAsync(
                It.Is<OutboundOrder>(order =>
                    order.OrderCode == "PXK-001"
                    && order.Status == "Assigned"
                    && order.AssignedTo == 10),
                It.IsAny<CancellationToken>()),
            Times.Once);

        _uow.Verify(
            x => x.SaveChangesAsync(
                It.IsAny<CancellationToken>()),
            Times.Once);
    }

    /// <summary>
    /// UTC026
    /// </summary>
    /// <returns></returns>
    [Fact]
    public async Task Handle_WhenNewerInstrumentIsSelected_DoesNotCheckFifo()
    {
        var older = CreateInstrument(
            id: 101,
            receivedAt: new DateTime(2026, 10, 1));

        var newer = CreateInstrument(
            id: 102,
            receivedAt: new DateTime(2026, 11, 1));

        ArrangeStock(newer);

        var result = await _handler.Handle(
            CreateCommand(instrumentIds: [102]),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.StatusCode.Should().Be(201);
        newer.Status.Should().Be("Reserved");
        older.Status.Should().Be("Available");

        // Handler không được lấy toàn bộ kho để so sánh FIFO.
        _instruments.Verify(
            x => x.GetAllAsync(),
            Times.Never);
    }


    /// <summary>
    /// UTC027
    /// </summary>
    /// <returns></returns>
    [Fact]
    public async Task Handle_WhenUsedInstrumentNeedsRepair_CreatesRepairOrder()
    {
        var usedInstrument = CreateInstrument(
            condition: "Used",
            status: "Available");

        ArrangeStock(usedInstrument);

        _users.Setup(x => x.GetByIdAsync(
                20,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(_technician);

        _repairOrders.Setup(x => x.AddAsync(
                It.IsAny<RepairOrder>(),
                It.IsAny<CancellationToken>()))
            .Callback<RepairOrder, CancellationToken>(
                (repair, _) => repair.RepairOrderId = 500)
            .ReturnsAsync((RepairOrder repair, CancellationToken _) =>
                repair);

        var result = await _handler.Handle(
            CreateCommand(technicianId: 20),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();

        _repairOrders.Verify(
            x => x.AddAsync(
                It.Is<RepairOrder>(repair =>
                    repair.InstrumentId == 101
                    && repair.TechnicianId == 20
                    && repair.Status == "PENDING"),
                It.IsAny<CancellationToken>()),
            Times.Once);

        _orders.Verify(
            x => x.AddAsync(
                It.Is<OutboundOrder>(order =>
                    order.Items.Single().RepairOrderId == 500),
                It.IsAny<CancellationToken>()),
            Times.Once);
    }

    /// <summary>
    /// UTC028
    /// </summary>
    /// <returns></returns>
    [Fact]
    public async Task Handle_WhenAssignedStaffIsTechnician_UsesStaffAsTechnician()
    {
        var usedInstrument = CreateInstrument(
            condition: "Used",
            status: "Available");

        ArrangeStock(usedInstrument);

        _users.Setup(x => x.GetByIdAsync(
                20,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(_technician);

        var result = await _handler.Handle(
            CreateCommand(
                assignedTo: 20,
                technicianId: null),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();

        _repairOrders.Verify(
            x => x.AddAsync(
                It.Is<RepairOrder>(repair =>
                    repair.TechnicianId == 20),
                It.IsAny<CancellationToken>()),
            Times.Once);

        _users.Verify(
            x => x.GetAllAsync(
                It.IsAny<CancellationToken>()),
            Times.Never);
    }

    /// <summary>
    /// UTC029
    /// </summary>
    /// <returns></returns>
    [Fact]
    public async Task Handle_WithLegacyHandoverId_SavesOnlyOutboundOrder()
    {
        var instrument = CreateInstrument();

        var handover = new OrderHandover
        {
            OrderHandoverId = 50,
            HandoverCode = "BG-001",
            Status = "PENDING"
        };

        ArrangeStock(instrument);

        _handovers.Setup(x => x.GetByIdAsync(
                50,
                It.IsAny<CancellationToken>()))
            .ReturnsAsync(handover);

        var result = await _handler.Handle(
            CreateCommand(handoverId: 50),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        handover.Status.Should().Be("PENDING");
        handover.OutboundOrder.Should().BeNull();

        _handovers.Verify(
            x => x.UpdateAsync(
                handover,
                It.IsAny<CancellationToken>()),
            Times.Never);

        _uow.Verify(
            x => x.SaveChangesAsync(
                It.IsAny<CancellationToken>()),
            Times.Once);
    }

    /// <summary>
    /// UTC030
    /// </summary>
    /// <returns></returns>
    [Fact]
    public async Task Handle_WhenInstrumentIsUnrepairable_MarksOrderAsLiquidation()
    {
        var instrument = CreateInstrument(
            condition: "Unrepairable",
            status: "PendingDisposal");

        ArrangeStock(instrument);

        var result = await _handler.Handle(
            CreateCommand(isLiquidation: false),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data!.IsLiquidation.Should().BeTrue();

        _orders.Verify(
            x => x.AddAsync(
                It.Is<OutboundOrder>(order =>
                    order.IsLiquidation),
                It.IsAny<CancellationToken>()),
            Times.Once);
    }

    /// <summary>
    /// UTC031
    /// </summary>
    /// <returns></returns>
    [Fact]
    public async Task Handle_WhenInstrumentHasSellingPrice_CopiesPriceToItem()
    {
        var instrument = CreateInstrument();
        instrument.SellingPrice = 15_000_000;

        ArrangeStock(instrument);

        var result = await _handler.Handle(
            CreateCommand(),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();

        _orders.Verify(
            x => x.AddAsync(
                It.Is<OutboundOrder>(order =>
                    order.Items.Single().SalePrice == 15_000_000),
                It.IsAny<CancellationToken>()),
            Times.Once);
    }

    /// <summary>
    /// UTC032
    /// </summary>
    /// <returns></returns>
    [Fact]
    public async Task Handle_WhenInstrumentIdsContainDuplicates_CreatesOneItem()
    {
        var instrument = CreateInstrument();

        ArrangeStock(instrument);

        var result = await _handler.Handle(
            CreateCommand(instrumentIds: [101, 101]),
            CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.Data!.ItemCount.Should().Be(1);

        _instruments.Verify(
            x => x.GetByIdAsync(101),
            Times.Once);
    }

    [Fact]
    public async Task Handle_WhenInstrumentWasReservedConcurrently_Returns409()
    {
        ArrangeStock(CreateInstrument());
        _uow.Setup(x => x.ExecuteInTransactionAsync(
                It.IsAny<Func<CancellationToken, Task>>(),
                It.IsAny<CancellationToken>()))
            .ThrowsAsync(new DbUpdateConcurrencyException());

        var result = await _handler.Handle(CreateCommand(), CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(409);
        result.Error.Should().Contain("được chọn cho đơn khác");
    }
}
