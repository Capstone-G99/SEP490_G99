using FluentAssertions;
using Moq;
using PianoBeauty.Application.Common.Interfaces;
using PianoBeauty.Application.Features.SparePartNotes.Commands;
using PianoBeauty.Domain.Entities;

namespace PianoBeauty.Application.UnitTests.Features.SparePartNotes;

/// <summary>
/// Unit tests cho <see cref="DeleteSparePartNoteCommandHandler"/>:
///   - Note phải tồn tại (404).
///   - Converted KHÔNG cho xóa (409, giữ audit trail).
///   - Draft/Archived cho xóa (204).
/// </summary>
public sealed class DeleteSparePartNoteCommandHandlerTests
{
    private readonly Mock<ISparePartNoteRepository> _repo = new(MockBehavior.Strict);
    private readonly DeleteSparePartNoteCommandHandler _sut;

    public DeleteSparePartNoteCommandHandlerTests()
    {
        _sut = new DeleteSparePartNoteCommandHandler(_repo.Object);
    }

    [Fact]
    public async Task Handle_NoteNotFound_Returns404()
    {
        _repo.Setup(r => r.GetByIdAsync(1, It.IsAny<CancellationToken>()))
             .ReturnsAsync((SparePartNote?)null);

        var result = await _sut.Handle(new DeleteSparePartNoteCommand(1), CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(404);
    }

    [Fact]
    public async Task Handle_ConvertedNote_Returns409_DoesNotDelete()
    {
        _repo.Setup(r => r.GetByIdAsync(2, It.IsAny<CancellationToken>()))
             .ReturnsAsync(new SparePartNote { SparePartNoteId = 2, Status = "Converted" });

        var result = await _sut.Handle(new DeleteSparePartNoteCommand(2), CancellationToken.None);

        result.IsSuccess.Should().BeFalse();
        result.StatusCode.Should().Be(409);
        _repo.Verify(r => r.DeleteAsync(It.IsAny<long>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Handle_DraftNote_Returns204_CallsDelete()
    {
        _repo.Setup(r => r.GetByIdAsync(3, It.IsAny<CancellationToken>()))
             .ReturnsAsync(new SparePartNote { SparePartNoteId = 3, Status = "Draft" });
        _repo.Setup(r => r.DeleteAsync(3, It.IsAny<CancellationToken>())).ReturnsAsync(true);

        var result = await _sut.Handle(new DeleteSparePartNoteCommand(3), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.StatusCode.Should().Be(204);
        _repo.Verify(r => r.DeleteAsync(3, It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Handle_ArchivedNote_Returns204_CallsDelete()
    {
        _repo.Setup(r => r.GetByIdAsync(4, It.IsAny<CancellationToken>()))
             .ReturnsAsync(new SparePartNote { SparePartNoteId = 4, Status = "Archived" });
        _repo.Setup(r => r.DeleteAsync(4, It.IsAny<CancellationToken>())).ReturnsAsync(true);

        var result = await _sut.Handle(new DeleteSparePartNoteCommand(4), CancellationToken.None);

        result.IsSuccess.Should().BeTrue();
        result.StatusCode.Should().Be(204);
    }
}
