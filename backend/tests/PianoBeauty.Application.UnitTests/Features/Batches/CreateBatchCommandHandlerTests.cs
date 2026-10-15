using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.Batches.Commands;
using PianoBeauty.Application.Features.Batches.DTOs;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.Batches;

public sealed class CreateBatchCommandHandlerTests
{
    private readonly Mock<IBatchRepository> _batchRepository = new(MockBehavior.Loose);
    private readonly Mock<ISupplierRepository> _supplierRepository = new(MockBehavior.Loose);
    private readonly Mock<IInstrumentModelRepository> _modelRepository = new(MockBehavior.Loose);
    private readonly Mock<IBrandRepository> _brandRepository = new(MockBehavior.Loose);
    private readonly Mock<IInstrumentTypeRepository> _typeRepository = new(MockBehavior.Loose);
    private readonly Mock<IPurchaseProposalRepository> _proposalRepository = new(MockBehavior.Loose);
    private readonly Mock<ISparePartRepository> _sparePartRepository = new(MockBehavior.Loose);

    private readonly List<Brand> _brands = new();
    private readonly List<InstrumentModel> _models = new();
    private readonly List<InstrumentType> _types = new();
    private Batch? _savedBatch;
    private long _nextBrandId = 10;
    private long _nextModelId = 100;

    public CreateBatchCommandHandlerTests()
    {
        var yamaha = new Brand { BrandId = 1, BrandName = "Yamaha", IsActive = true };
        _brands.Add(yamaha);

        var upright = new InstrumentType { InstrumentTypeId = 1, TypeName = "Upright Piano", IsActive = true };
        _types.Add(upright);

        var yamahaU1 = new InstrumentModel
        {
            ModelId = 1,
            BrandId = 1,
            InstrumentTypeId = 1,
            ModelName = "U1",
            IsActive = true
        };
        _models.Add(yamahaU1);

        _brandRepository.Setup(r => r.GetAllAsync()).ReturnsAsync(_brands);
        _brandRepository.Setup(r => r.GetByIdAsync(It.IsAny<long>())).ReturnsAsync((long id) => _brands.FirstOrDefault(b => b.BrandId == id));
        _brandRepository.Setup(r => r.AddAsync(It.IsAny<Brand>())).ReturnsAsync((Brand b) =>
        {
            b.BrandId = _nextBrandId++;
            _brands.Add(b);
            return b;
        });

        _modelRepository.Setup(r => r.GetAllAsync()).ReturnsAsync(_models);
        _modelRepository.Setup(r => r.GetByIdAsync(It.IsAny<long>())).ReturnsAsync((long id) => _models.FirstOrDefault(m => m.ModelId == id));
        _modelRepository.Setup(r => r.GetByBrandIdAsync(It.IsAny<long>())).ReturnsAsync((long bId) => _models.Where(m => m.BrandId == bId).ToList());
        _modelRepository.Setup(r => r.AddAsync(It.IsAny<InstrumentModel>())).ReturnsAsync((InstrumentModel m) =>
        {
            m.ModelId = _nextModelId++;
            _models.Add(m);
            return m;
        });

        _typeRepository.Setup(r => r.GetAllAsync()).ReturnsAsync(_types);
        _typeRepository.Setup(r => r.GetByIdAsync(It.IsAny<long>())).ReturnsAsync((long id) => _types.FirstOrDefault(t => t.InstrumentTypeId == id));

        _batchRepository.Setup(r => r.CountAsync()).ReturnsAsync(0);
        _batchRepository.Setup(r => r.ExistsByCodeAsync(It.IsAny<string>(), It.IsAny<long?>())).ReturnsAsync(false);
        _batchRepository.Setup(r => r.AddAsync(It.IsAny<Batch>())).ReturnsAsync((Batch b) =>
        {
            b.BatchId = 1;
            _savedBatch = b;
            return b;
        });
    }

    [Fact]
    public async Task Handle_WithNewBrandAndSameModelName_CreatesModelUnderNewBrand_NotReusingExistingBrandModel()
    {
        // Arrange
        var handler = new CreateBatchCommandHandler(
            _batchRepository.Object,
            _supplierRepository.Object,
            _modelRepository.Object,
            _brandRepository.Object,
            _typeRepository.Object,
            _proposalRepository.Object,
            _sparePartRepository.Object);

        var dto = new CreateBatchDto
        {
            BatchCode = "PO-TEST-001",
            BatchItems = new List<CreateBatchItemDto>
            {
                new()
                {
                    BrandName = "Kawai", // Brand does not exist yet
                    ModelName = "U1",    // Model name already exists under Yamaha!
                    Condition = "New",
                    Quantity = 2,
                    ProposedPurchasePrice = 60_000_000
                }
            }
        };

        // Act
        var result = await handler.Handle(new CreateBatchCommand(dto), CancellationToken.None);

        // Assert
        result.IsSuccess.Should().BeTrue();
        _savedBatch.Should().NotBeNull();
        _savedBatch!.BatchItems.Should().HaveCount(1);

        var item = _savedBatch.BatchItems.First();
        // Must NOT be the Yamaha U1 (ModelId = 1)
        item.ModelId.Should().NotBe(1);

        // Model must exist under the new Kawai brand
        var savedModel = _models.FirstOrDefault(m => m.ModelId == item.ModelId);
        savedModel.Should().NotBeNull();
        savedModel!.ModelName.Should().Be("U1");

        var kawaiBrand = _brands.FirstOrDefault(b => b.BrandName == "Kawai");
        kawaiBrand.Should().NotBeNull();
        savedModel.BrandId.Should().Be(kawaiBrand!.BrandId);
    }

    [Fact]
    public async Task Handle_WithCandidateModelIdBelongingToDifferentBrand_RejectsCandidateAndCreatesUnderNewBrand()
    {
        // Arrange
        var handler = new CreateBatchCommandHandler(
            _batchRepository.Object,
            _supplierRepository.Object,
            _modelRepository.Object,
            _brandRepository.Object,
            _typeRepository.Object,
            _proposalRepository.Object,
            _sparePartRepository.Object);

        var dto = new CreateBatchDto
        {
            BatchCode = "PO-TEST-002",
            BatchItems = new List<CreateBatchItemDto>
            {
                new()
                {
                    BrandName = "NgnHung 123", // New Brand
                    ModelId = 1,              // Frontend erroneously had ModelId = 1 (Yamaha U1)
                    ModelName = "Đàn gảy tai trâu",
                    Condition = "New",
                    Quantity = 1,
                    ProposedPurchasePrice = 50_000_000
                }
            }
        };

        // Act
        var result = await handler.Handle(new CreateBatchCommand(dto), CancellationToken.None);

        // Assert
        result.IsSuccess.Should().BeTrue();
        _savedBatch.Should().NotBeNull();
        var item = _savedBatch!.BatchItems.First();

        // Must reject ModelId 1 because Model 1 belongs to Yamaha (BrandId 1), not "NgnHung 123"
        item.ModelId.Should().NotBe(1);

        var newBrand = _brands.FirstOrDefault(b => b.BrandName == "NgnHung 123");
        newBrand.Should().NotBeNull();

        var resolvedModel = _models.FirstOrDefault(m => m.ModelId == item.ModelId);
        resolvedModel.Should().NotBeNull();
        resolvedModel!.BrandId.Should().Be(newBrand!.BrandId);
        resolvedModel.ModelName.Should().Be("Đàn gảy tai trâu");
    }
}
