using System.Security.Cryptography;

namespace PianoBeauty.Domain;

public static class BusinessDocumentCode
{
    public static string Create(string prefix)
    {
        const string alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
        Span<char> suffix = stackalloc char[10];
        for (var index = 0; index < suffix.Length; index++)
        {
            suffix[index] = alphabet[RandomNumberGenerator.GetInt32(alphabet.Length)];
        }

        return $"{prefix}-{new string(suffix)}";
    }
}
