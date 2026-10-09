using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.SparePartNotes.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.SparePartNotes;

/// <summary>
/// Unit tests cho <see cref="ConvertNoteToProposalCommandHandler"/> — UC-XX (FE4):
///   - User phải authenticated (401).
///   - Note phải tồn tại (404).
///   - Note phải ở trạng thái Draft (409 nếu Converted/Archived).
///   - Note phải có ít nhất 1 item (400 nếu rỗng).
///   - Convert thành công → tạo PurchaseProposal + đánh dấu Note.Converted.
/// </summary>
public sealed class ConvertNoteToProposalCommandHandlerTests
{
    private readonly Mock<ISparePartNoteRepository> _noteRepo = new(MockBehavior.Strict);
    private readonly Mock<IPurchaseProposalRepository> _proposalRepo = new(MockBehavior.Strict);
    private readonly Mock<ICurrentUserService> _currentUser = new(MockBehavior.Strict);
    private readonly ConvertNoteToProposalCommandHandler _sut;

    public ConvertNoteToProposalCommandHandlerTests()
    {
        _sut = new ConvertNoteToProposalCommandHandler(
            _noteRepo.Object, _proposalRepo.Object, _currentUser.Object);
    }

    private void Authenticate(long userId = 42)
    {
        _currentUser.Setup(c => c.IsAuthenticated).Returns(true);
        _currentUser.Setup(c => c.UserId).Returns(userId);
    }

    [Fact]
    public async Task Handle_Anonymous_Returns401()
    {
        _currentUser.Setup(c => c.IsAuthenticated).Returns(false);

        var result = await _sut.Handle(new ConvertNoteToProposalCommand(1), CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(401);
        result.Error.Should().Contain("Chưa đăng nhập");
    }

    [Fact]
    public async Task Handle_NoteNotFound_Returns404()
    {
        Authenticate();
        _noteRepo.Setup(r => r.GetByIdAsync(999, It.IsAny<CancellationToken>()))
                 .ReturnsAsync((SparePartNote?)null);

        var result = await _sut.Handle(new ConvertNoteToProposalCommand(999), CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(404);
    }

    [Fact]
    public async Task Handle_ConvertedNote_Returns409()
    {
        Authenticate();
        _noteRepo.Setup(r => r.GetByIdAsync(5, It.IsAny<CancellationToken>()))
                 .ReturnsAsync(MakeNote(5, "Converted"));

        var result = await _sut.Handle(new ConvertNoteToProposalCommand(5), CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(409);
        result.Error.Should().Contain("Converted");
    }

    [Fact]
    public async Task Handle_ArchivedNote_Returns409()
    {
        Authenticate();
        _noteRepo.Setup(r => r.GetByIdAsync(6, It.IsAny<CancellationToken>()))
                 .ReturnsAsync(MakeNote(6, "Archived"));

        var result = await _sut.Handle(new ConvertNoteToProposalCommand(6), CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(409);
    }

    [Fact]
    public async Task Handle_EmptyNote_Returns400()
    {
        Authenticate();
        var note = MakeNote(7, "Draft", items: []);
        _noteRepo.Setup(r => r.GetByIdAsync(7, It.IsAny<CancellationToken>())).ReturnsAsync(note);

        var result = await _sut.Handle(new ConvertNoteToProposalCommand(7), CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(400);
        result.Error.Should().Contain("ít nhất một dòng");
    }

    [Fact]
    public async Task Handle_HappyPath_CreatesProposal_CallsMarkConverted()
    {
        Authenticate();
        var note = MakeNote(8, "Draft", items: new List<SparePartNoteItem>
        {
            new()
            {
                SparePartNoteItemId = 1,
                SparePartId = 11,
                PartNameSnapshot = "Dây đàn Yamaha U1",
                UnitSnapshot = "Bộ",
                RecommendedQuantity = 3,
                EstimatedUnitPrice = 1500000
            }
        });
        _noteRepo.Setup(r => r.GetByIdAsync(8, It.IsAny<CancellationToken>())).ReturnsAsync(note);
        _proposalRepo.Setup(p => p.CountForDateAsync(It.IsAny<DateOnly>(), It.IsAny<CancellationToken>()))
                    .ReturnsAsync(2);

        PurchaseProposal? captured = null;
        _proposalRepo
            .Setup(p => p.CreateAsync(It.IsAny<PurchaseProposal>(), It.IsAny<CancellationToken>()))
            .Callback<PurchaseProposal, CancellationToken>((pp, _) => captured = pp)
            .ReturnsAsync((PurchaseProposal pp, CancellationToken _) =>
            {
                pp.PurchaseProposalId = 100;
                return pp;
            });

        _noteRepo.Setup(r => r.MarkConvertedAsync(8, 100, It.IsAny<CancellationToken>()))
                 .ReturnsAsync(note);

        var result = await _sut.Handle(new ConvertNoteToProposalCommand(8), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.StatusCode.Should().Be(201);

        captured.Should().NotBeNull();
        captured!.Status.Should().Be("PendingApproval");
        captured.WarehouseId.Should().Be(note.WarehouseId);
        captured.Title.Should().Be(note.Title);
        captured.CreatedBy.Should().Be(42);
        captured.SparePartItems.Should().HaveCount(1);
        var sp = captured.SparePartItems.First();
        sp.SparePartId.Should().Be(11);
        sp.PartName.Should().Be("Dây đàn Yamaha U1");
        sp.Unit.Should().Be("Bộ");
        sp.RecommendedQuantity.Should().Be(3);
        sp.PurchasePrice.Should().Be(1500000);

        _noteRepo.Verify(r => r.MarkConvertedAsync(8, 100, It.IsAny<CancellationToken>()), Times.Once);
    }

    private static SparePartNote MakeNote(long id, string status, List<SparePartNoteItem>? items = null)
    {
        var n = new SparePartNote
        {
            SparePartNoteId = id,
            Title = $"Note #{id}",
            Description = null,
            WarehouseId = 1,
            PreferredSupplierId = null,
            Status = status,
            CreatedBy = 1,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow,
            Items = items ?? new List<SparePartNoteItem>()
        };
        return n;
    }
}