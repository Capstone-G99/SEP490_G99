namespace PianoBeauty.Domain;

public sealed class BusinessRuleException(string message) : InvalidOperationException(message);
