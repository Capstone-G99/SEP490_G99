namespace PianoBeauty.Application.Features.Receiving.DTOs;

public sealed record ContractPdfDto(string? PhysicalPath, byte[]? LegacyContent, string ContentType, string FileName);
