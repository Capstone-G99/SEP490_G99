namespace PianoBeauty.Application.Common.Interfaces;

public interface IPasswordResetEmailQueue
{
    void Enqueue(long requestId, string email, string fullName, string token, DateTime expiresAt);
}
