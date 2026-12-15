using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Batches.Queries;
using PianoBeauty.Application.Features.Inventory.Queries;
using PianoBeauty.Domain.Entities;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace PianoBeauty.Application.UnitTests.Features.Inventory
{
    public class GetOutboundOrdersQueryHandlerTests
    {
        private readonly Mock<IOutboundOrderRepository> _repository;
        private readonly GetOutboundOrdersQueryHandler _handler;

        public GetOutboundOrdersQueryHandlerTests()
        {
            _repository = new Mock<IOutboundOrderRepository>();
            _handler = new GetOutboundOrdersQueryHandler(_repository.Object);
        }

        /// <summary>
        ///
        /// </summary>
        [Fact]
        public async Task Handle_WhenRepositoryIsEmpty_ReturnEmptyList()
        {
            //Arrange
            _repository
                .Setup(repo => repo.GetAllAsync(
                    It.IsAny<CancellationToken>()))
                .ReturnsAsync(Array.Empty<OutboundOrder>);

            var query = new GetOutboundOrdersQuery();


            //Act
            var result = await _handler.Handle(query, CancellationToken.None);

            //Assert
            result.IsSuccess.Should().BeTrue();
            result.StatusCode.Should().Be(200);
            result.Data.Should().NotBeNull();
            result.Data.Should().BeEmpty();

            _repository.Verify(
                repo => repo.GetAllAsync(
                    It.IsAny<CancellationToken>()), Times.Once);

        }

        [Fact]
        public async Task Handle_WhenOneOrderExists_ReturnsMappedOrder()
        {
            // Arrange
            var order = CreateOrder(
                id: 1,
                code: "PXK-001",
                status: "Assigned");

            _repository
                .Setup(repository => repository.GetAllAsync(
                    It.IsAny<CancellationToken>()))
                .ReturnsAsync(new[] { order });

            // Act
            var result = await _handler.Handle(
                new GetOutboundOrdersQuery(),
                CancellationToken.None);

            // Assert
            result.IsSuccess.Should().BeTrue();
            result.Data.Should().ContainSingle();

            var dto = result.Data!.Single();

            dto.OutboundOrderId.Should().Be(1);
            dto.OrderCode.Should().Be("PXK-001");
            dto.Status.Should().Be("Assigned");
            dto.SalesChannel.Should().Be("Retail");
        }

        [Fact]
        public async Task Handle_WhenMultipleOrdersExist_ReturnsAllOrders()
        {
            // Arrange
            var orders = new[]
            {
            CreateOrder(1, "PXK-001", "Assigned"),
            CreateOrder(2, "PXK-002", "Picking")
        };

            _repository
                .Setup(repository => repository.GetAllAsync(
                    It.IsAny<CancellationToken>()))
                .ReturnsAsync(orders);

            // Act
            var result = await _handler.Handle(
                new GetOutboundOrdersQuery(),
                CancellationToken.None);

            // Assert
            result.IsSuccess.Should().BeTrue();
            result.Data.Should().HaveCount(2);

            result.Data!
                .Select(order => order.OrderCode)
                .Should()
                .ContainInOrder("PXK-001", "PXK-002");
        }

        [Fact]
        public async Task Handle_ShouldCalculateItemCountAndExcludeReplacementHistory()
        {
            // Arrange
            var order = CreateOrder(1, "PXK-001", "Picking");

            order.Items =
            [
                new OutboundOrderItem
            {
                OutboundOrderItemId = 1,
                InstrumentId = 101
            },
            new OutboundOrderItem
            {
                OutboundOrderItemId = 2,
                InstrumentId = 102
            },
            new OutboundOrderItem
            {
                OutboundOrderItemId = 3,
                InstrumentId = 103,

                // Item 103 là lịch sử đã được thay thế.
                ReplacedByItemId = 1
            }
            ];

            _repository
                .Setup(repository => repository.GetAllAsync(
                    It.IsAny<CancellationToken>()))
                .ReturnsAsync(new[] { order });

            // Act
            var result = await _handler.Handle(
                new GetOutboundOrdersQuery(),
                CancellationToken.None);

            // Assert
            var dto = result.Data!.Single();

            dto.ItemCount.Should().Be(2);
            dto.InstrumentIds.Should().BeEquivalentTo([101L, 102L]);
            dto.InstrumentIds.Should().NotContain(103);
        }

        [Fact]
        public async Task Handle_ShouldUseEarliestIssuedTransactionDate()
        {
            // Arrange
            var earliestIssuedAt =
                new DateTime(2026, 11, 5, 8, 0, 0, DateTimeKind.Utc);

            var laterIssuedAt =
                new DateTime(2026, 11, 5, 8, 30, 0, DateTimeKind.Utc);

            var order = CreateOrder(1, "PXK-001", "Completed");

            order.Items =
            [
                new OutboundOrderItem
            {
                InstrumentId = 101,
                WasIssued = true,
                InventoryTransaction = new InventoryTransaction
                {
                    TransactionDate = laterIssuedAt
                }
            },
            new OutboundOrderItem
            {
                InstrumentId = 102,
                WasIssued = true,
                InventoryTransaction = new InventoryTransaction
                {
                    TransactionDate = earliestIssuedAt
                }
            }
            ];

            _repository
                .Setup(repository => repository.GetAllAsync(
                    It.IsAny<CancellationToken>()))
                .ReturnsAsync(new[] { order });

            // Act
            var result = await _handler.Handle(
                new GetOutboundOrdersQuery(),
                CancellationToken.None);

            // Assert
            result.Data!.Single().IssuedAt.Should().Be(earliestIssuedAt);
        }

        [Fact]
        public async Task Handle_WhenOneOfTwoItemsIsReturned_ReturnsPartiallyReturned()
        {
            // Arrange
            var order = CreateOrder(1, "PXK-001", "Failed");

            order.Items =
            [
                new OutboundOrderItem
            {
                InstrumentId = 101,
                WasIssued = true,
                Notes = "[CUSTOMER_RETURN_RECEIVED]"
            },
            new OutboundOrderItem
            {
                InstrumentId = 102,
                WasIssued = true
            }
            ];

            _repository
                .Setup(repository => repository.GetAllAsync(
                    It.IsAny<CancellationToken>()))
                .ReturnsAsync(new[] { order });

            // Act
            var result = await _handler.Handle(
                new GetOutboundOrdersQuery(),
                CancellationToken.None);

            // Assert
            result.IsSuccess.Should().BeTrue();
            result.Data!.Single()
                .ReturnStatus.Should().Be("PartiallyReturned");
        }

        [Fact]
        public async Task Handle_WhenAllItemsAreReturned_ReturnsReturned()
        {
            // Arrange
            var order = CreateOrder(1, "PXK-001", "Failed");

            order.Items =
            [
                new OutboundOrderItem
            {
                InstrumentId = 101,
                WasIssued = true,
                Notes = "[CUSTOMER_RETURN_RECEIVED]"
            },
            new OutboundOrderItem
            {
                InstrumentId = 102,
                WasIssued = true,
                Notes = "[CUSTOMER_RETURN_RECEIVED]"
            }
            ];

            _repository
                .Setup(repository => repository.GetAllAsync(
                    It.IsAny<CancellationToken>()))
                .ReturnsAsync(new[] { order });

            // Act
            var result = await _handler.Handle(
                new GetOutboundOrdersQuery(),
                CancellationToken.None);

            // Assert
            result.IsSuccess.Should().BeTrue();
            result.Data!.Single()
                .ReturnStatus.Should().Be("Returned");
        }

        [Fact]
        public void GetReturnStatus_WhenOrderStatusIsReturning_ReturnsReturning()
        {
            var order = new OutboundOrder
            {
                Status = "Returning"
            };

            var result =
                GetOutboundOrdersQueryHandler.GetReturnStatus(order);

            result.Should().Be("Returning");
        }

        [Fact]
        public void GetReturnStatus_WhenNoIssuedItemsWereReturned_ReturnsNull()
        {
            var order = new OutboundOrder
            {
                Status = "Completed",
                Items =
                [
                    new OutboundOrderItem
                    {
                        InstrumentId = 101,
                        WasIssued = true
                    },
                    new OutboundOrderItem
                    {
                        InstrumentId = 102,
                        WasIssued = true
                    }
                ]
            };

            var result =
                GetOutboundOrdersQueryHandler.GetReturnStatus(order);

            result.Should().BeNull();
        }

        [Fact]
        public void Map_WhenAssignedStaffHasFullName_UsesFullName()
        {
            var order = new OutboundOrder
            {
                OrderCode = "PXK-001",
                AssignedStaff = new User
                {
                    Username = "warehouse01",
                    FullName = "Nguyễn Văn Thái"
                }
            };

            var dto = GetOutboundOrdersQueryHandler.Map(order);

            dto.AssignedStaffName.Should().Be("Nguyễn Văn Thái");
        }

        [Fact]
        public void Map_WhenTechnicianAppearsMoreThanOnce_ReturnsDistinctNames()
        {
            var technician = new User
            {
                UserId = 20,
                Role = new Role { RoleCode = "REPAIR_TECHNICIAN" },
                Username = "technician01",
                FullName = "Nguyễn Sỹ Hùng"
            };

            var order = new OutboundOrder
            {
                OrderCode = "PXK-001",
                Items =
                [
                    new OutboundOrderItem
            {
                InstrumentId = 101,
                RepairOrder = new RepairOrder
                {
                    Technician = technician
                }
            },
            new OutboundOrderItem
            {
                InstrumentId = 102,
                RepairOrder = new RepairOrder
                {
                    Technician = technician
                }
            }
                ]
            };

            var dto = GetOutboundOrdersQueryHandler.Map(order);

            dto.RepairTechnicianNames.Should().ContainSingle();
            dto.RepairTechnicianNames.Single()
                .Should().Be("Nguyễn Sỹ Hùng");
        }

        [Fact]
        public void Map_WhenCancelledOrderHasItemsWaitingForRestock_ReturnsCorrectCount()
        {
            // Arrange
            var order = new OutboundOrder
            {
                OutboundOrderId = 1,
                OrderCode = "PXK-001",
                Status = "Cancelled",
                Items =
                [
                    new OutboundOrderItem
            {
                InstrumentId = 101,
                Status = "restock_pending"
            },
            new OutboundOrderItem
            {
                InstrumentId = 102,
                Status = "pass"
            },
            new OutboundOrderItem
            {
                InstrumentId = 103,
                Status = "failed"
            }
                ]
            };

            // Act
            var dto = GetOutboundOrdersQueryHandler.Map(order);

            // Assert
            dto.RestockPendingCount.Should().Be(2);
        }

        [Fact]
        public void Map_WhenAssignedStaffFullNameIsNull_UsesUsername()
        {
            // Arrange
            var order = new OutboundOrder
            {
                OutboundOrderId = 1,
                OrderCode = "PXK-001",
                AssignedStaff = new User
                {
                    Username = "warehouse01",
                    FullName = null
                }
            };

            // Act
            var dto = GetOutboundOrdersQueryHandler.Map(order);

            // Assert
            dto.AssignedStaffName.Should().Be("warehouse01");
        }

        [Fact]
        public void Map_WhenItemsHaveMissingOrBlankTechnicians_ReturnsOnlyValidNames()
        {
            // Arrange
            var order = new OutboundOrder
            {
                OutboundOrderId = 1,
                OrderCode = "PXK-001",
                Items =
                [
                    // Không có RepairOrder và Technician.
                    new OutboundOrderItem
            {
                InstrumentId = 101
            },

            // Có Technician nhưng không có tên hợp lệ.
            new OutboundOrderItem
            {
                InstrumentId = 102,
                RepairOrder = new RepairOrder
                {
                    Technician = new User
                    {
                        FullName = null,
                        Username = ""
                    }
                }
            },

            // Có Technician hợp lệ.
            new OutboundOrderItem
            {
                InstrumentId = 103,
                RepairOrder = new RepairOrder
                {
                    Technician = new User
                    {
                        FullName = "Nguyễn Văn Sửa",
                        Role = new Role { RoleCode = "REPAIR_TECHNICIAN" },
                        Username = "technician03"
                    }
                }
            }
                ]
            };

            // Act
            var dto = GetOutboundOrdersQueryHandler.Map(order);

            // Assert
            dto.RepairTechnicianNames.Should().ContainSingle();
            dto.RepairTechnicianNames.Should().NotContainNulls();
            dto.RepairTechnicianNames.Should()
                .NotContain(name => string.IsNullOrWhiteSpace(name));

            dto.RepairTechnicianNames.Single()
                .Should().Be("Nguyễn Văn Sửa");
        }
        [Fact]
        public void Map_SumsActiveAccessoryQuantities()
        {
            var order = CreateOrder(1, "PXK-0001", "PendingReview");
            order.WorkflowData = "[ACCESSORY_ITEMS:[{\"accessoryId\":1,\"quantity\":2},{\"accessoryId\":2,\"quantity\":3},{\"accessoryId\":3,\"quantity\":4,\"notes\":\"[REMOVED_FROM_HANDOVER]\"}]:ACCESSORY_ITEMS]";

            GetOutboundOrdersQueryHandler.Map(order).AccessoryCount.Should().Be(5);
        }

        private static OutboundOrder CreateOrder(
        long id,
        string code,
        string status)
        {
            return new OutboundOrder
            {
                OutboundOrderId = id,
                OrderCode = code,
                Status = status,
                SalesChannel = "Retail",
                OutboundDate = new DateTime(
                    2026, 11, 5, 8, 0, 0, DateTimeKind.Utc),
                CreatedAt = new DateTime(
                    2026, 11, 5, 7, 30, 0, DateTimeKind.Utc),
                UpdatedAt = new DateTime(
                    2026, 11, 5, 8, 30, 0, DateTimeKind.Utc),
                Items = new List<OutboundOrderItem>()
            };
        }
    }
}
