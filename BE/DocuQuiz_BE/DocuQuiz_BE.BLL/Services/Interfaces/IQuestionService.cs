using DocuQuiz_BE.BLL.DTOs.Questions;

namespace DocuQuiz_BE.BLL.Services.Interfaces;

public interface IQuestionService
{
    Task<IReadOnlyList<QuestionResponse>> GetByDeckIdAsync(Guid deckId, Guid? requesterUserId, bool isAdmin = false, CancellationToken cancellationToken = default);
    Task<QuestionResponse> AddQuestionAsync(Guid ownerId, Guid deckId, QuestionUpsertRequest request, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<QuestionResponse>> AddBulkQuestionsAsync(Guid ownerId, Guid deckId, BulkCreateQuestionsRequest request, CancellationToken cancellationToken = default);
    Task<QuestionResponse> UpdateQuestionAsync(Guid ownerId, Guid deckId, Guid questionId, QuestionUpsertRequest request, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<QuestionResponse>> ReorderQuestionsAsync(Guid ownerId, Guid deckId, ReorderQuestionsRequest request, CancellationToken cancellationToken = default);
    Task DeleteQuestionAsync(Guid ownerId, Guid deckId, Guid questionId, CancellationToken cancellationToken = default);
}
