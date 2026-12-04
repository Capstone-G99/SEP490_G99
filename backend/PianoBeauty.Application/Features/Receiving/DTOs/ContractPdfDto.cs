namespace PianoBeauty.Application.Features.Receiving.DTOs;

public sealed record ContractPdfDto(byte[] Content, string ContentType, string FileName);
