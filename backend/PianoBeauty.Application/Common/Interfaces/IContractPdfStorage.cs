namespace PianoBeauty.Application.Common.Interfaces;

public interface IContractPdfStorage
{
    /// <summary>Writes the original PDF and returns a path relative to the document storage directory.</summary>
    Task<string> SaveAsync(long contractId, Stream content, CancellationToken ct);

    /// <summary>Resolves a stored reference only if it belongs to the contract and the file exists.</summary>
    string? FindPath(long contractId, string storagePath);
}
