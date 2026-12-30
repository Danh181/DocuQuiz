using DocuQuiz_BE.BLL.DTOs.Questions;
using DocuQuiz_BE.BLL.Exceptions;
using DocuQuiz_BE.BLL.Services.Helpers;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;

namespace DocuQuiz_BE.BLL.Services.Implementations;

public class QuestionService : IQuestionService
{
    private readonly IDeckRepository _deckRepository;
    private readonly IQuestionRepository _questionRepository;
    private readonly IUnitOfWork _unitOfWork;

    public QuestionService(
        IDeckRepository deckRepository,
        IQuestionRepository questionRepository,
        IUnitOfWork unitOfWork)
    {
        _deckRepository = deckRepository;
        _questionRepository = questionRepository;
        _unitOfWork = unitOfWork;
    }

    public async Task<IReadOnlyList<QuestionResponse>> GetByDeckIdAsync(
        Guid deckId,
        Guid? requesterUserId,
        bool isAdmin = false,
        CancellationToken cancellationToken = default)
    {
        var deck = await _deckRepository.GetByIdAsync(deckId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ đề.");

        if (!deck.IsPublic && !isAdmin && deck.OwnerId != requesterUserId)
        {
            if (requesterUserId.HasValue)
            {
                throw new ForbiddenException("Bạn không có quyền xem câu hỏi của bộ đề riêng tư này.");
            }

            throw new NotFoundException("Không tìm thấy bộ đề.");
        }

        var questions = await _questionRepository.GetByDeckIdOrderedAsync(deckId, cancellationToken);
        return questions.Select(q => EntityMapper.ToQuestionResponse(q, deck.SourceDocumentName)).ToList();
    }

    public async Task<QuestionResponse> AddQuestionAsync(
        Guid ownerId,
        Guid deckId,
        QuestionUpsertRequest request,
        CancellationToken cancellationToken = default)
    {
        var deck = await EnsureDeckOwnedByAsync(deckId, ownerId, cancellationToken);

        var orderIndex = request.OrderIndex ?? (await _questionRepository.GetMaxOrderIndexAsync(deckId, cancellationToken) + 1);
        var correctIndices = request.GetResolvedCorrectIndices();
        var question = new Question
        {
            Id = Guid.NewGuid(),
            DeckId = deckId,
            Content = request.Content.Trim(),
            OptionsJson = EntityMapper.SerializeOptions(request.Options),
            CorrectOptionIndex = correctIndices[0],
            CorrectOptionIndicesJson = EntityMapper.SerializeCorrectIndices(correctIndices),
            Explanation = string.IsNullOrWhiteSpace(request.Explanation) ? null : request.Explanation.Trim(),
            SourceReference = string.IsNullOrWhiteSpace(request.SourceReference) ? null : request.SourceReference.Trim(),
            OrderIndex = orderIndex
        };

        await _questionRepository.AddAsync(question, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return EntityMapper.ToQuestionResponse(question, deck.SourceDocumentName);
    }

    public async Task<IReadOnlyList<QuestionResponse>> AddBulkQuestionsAsync(
        Guid ownerId,
        Guid deckId,
        BulkCreateQuestionsRequest request,
        CancellationToken cancellationToken = default)
    {
        var deck = await EnsureDeckOwnedByAsync(deckId, ownerId, cancellationToken);

        var nextOrder = await _questionRepository.GetMaxOrderIndexAsync(deckId, cancellationToken) + 1;
        var entities = new List<Question>(request.Questions.Count);

        foreach (var item in request.Questions)
        {
            var correctIndices = item.GetResolvedCorrectIndices();
            entities.Add(new Question
            {
                Id = Guid.NewGuid(),
                DeckId = deckId,
                Content = item.Content.Trim(),
                OptionsJson = EntityMapper.SerializeOptions(item.Options),
                CorrectOptionIndex = correctIndices[0],
                CorrectOptionIndicesJson = EntityMapper.SerializeCorrectIndices(correctIndices),
                Explanation = string.IsNullOrWhiteSpace(item.Explanation) ? null : item.Explanation.Trim(),
                SourceReference = string.IsNullOrWhiteSpace(item.SourceReference) ? null : item.SourceReference.Trim(),
                OrderIndex = item.OrderIndex ?? nextOrder++
            });
        }

        await _questionRepository.AddRangeAsync(entities, cancellationToken);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return entities.OrderBy(q => q.OrderIndex).Select(q => EntityMapper.ToQuestionResponse(q, deck.SourceDocumentName)).ToList();
    }

    public async Task<QuestionResponse> UpdateQuestionAsync(
        Guid ownerId,
        Guid deckId,
        Guid questionId,
        QuestionUpsertRequest request,
        CancellationToken cancellationToken = default)
    {
        var deck = await EnsureDeckOwnedByAsync(deckId, ownerId, cancellationToken);

        var question = await _questionRepository.GetByIdAndDeckIdAsync(questionId, deckId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy câu hỏi trong bộ đề này.");

        var correctIndices = request.GetResolvedCorrectIndices();
        question.Content = request.Content.Trim();
        question.OptionsJson = EntityMapper.SerializeOptions(request.Options);
        question.CorrectOptionIndex = correctIndices[0];
        question.CorrectOptionIndicesJson = EntityMapper.SerializeCorrectIndices(correctIndices);
        question.Explanation = string.IsNullOrWhiteSpace(request.Explanation) ? null : request.Explanation.Trim();
        question.SourceReference = string.IsNullOrWhiteSpace(request.SourceReference) ? null : request.SourceReference.Trim();
        if (request.OrderIndex.HasValue)
        {
            question.OrderIndex = request.OrderIndex.Value;
        }

        _questionRepository.Update(question);
        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return EntityMapper.ToQuestionResponse(question, deck.SourceDocumentName);
    }

    public async Task<IReadOnlyList<QuestionResponse>> ReorderQuestionsAsync(
        Guid ownerId,
        Guid deckId,
        ReorderQuestionsRequest request,
        CancellationToken cancellationToken = default)
    {
        var deck = await EnsureDeckOwnedByAsync(deckId, ownerId, cancellationToken);

        var questions = await _questionRepository.GetByDeckIdTrackedAsync(deckId, cancellationToken);
        if (questions.Count != request.QuestionIds.Count)
        {
            throw new BadRequestException($"Danh sách QuestionIds phải chứa đủ toàn bộ {questions.Count} câu hỏi của bộ đề.");
        }

        var map = questions.ToDictionary(q => q.Id);
        for (var i = 0; i < request.QuestionIds.Count; i++)
        {
            var qId = request.QuestionIds[i];
            if (!map.TryGetValue(qId, out var q))
            {
                throw new BadRequestException($"Câu hỏi với Id '{qId}' không thuộc bộ đề này.");
            }
            q.OrderIndex = i;
        }

        await _unitOfWork.SaveChangesAsync(cancellationToken);

        return questions.OrderBy(q => q.OrderIndex).Select(q => EntityMapper.ToQuestionResponse(q, deck.SourceDocumentName)).ToList();
    }

    public async Task DeleteQuestionAsync(
        Guid ownerId,
        Guid deckId,
        Guid questionId,
        CancellationToken cancellationToken = default)
    {
        await EnsureDeckOwnedByAsync(deckId, ownerId, cancellationToken);

        var question = await _questionRepository.GetByIdAndDeckIdAsync(questionId, deckId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy câu hỏi trong bộ đề này.");

        _questionRepository.Remove(question);
        await _unitOfWork.SaveChangesAsync(cancellationToken);
    }

    private async Task<Deck> EnsureDeckOwnedByAsync(Guid deckId, Guid ownerId, CancellationToken cancellationToken)
    {
        var deck = await _deckRepository.GetByIdAsync(deckId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ đề.");

        if (deck.OwnerId != ownerId)
        {
            throw new ForbiddenException("Bạn không có quyền thao tác trên câu hỏi của bộ đề này.");
        }

        return deck;
    }
}
