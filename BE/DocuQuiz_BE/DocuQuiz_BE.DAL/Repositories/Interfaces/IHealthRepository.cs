namespace DocuQuiz_BE.DAL.Repositories.Interfaces;

public interface IHealthRepository
{
    Task<bool> CanConnectAsync(CancellationToken cancellationToken = default);
}
