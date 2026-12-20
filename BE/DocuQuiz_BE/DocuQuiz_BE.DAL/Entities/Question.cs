namespace DocuQuiz_BE.DAL.Entities;

public class Question
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid DeckId { get; set; }
    public string Content { get; set; } = string.Empty;
    public string OptionsJson { get; set; } = "[]";
    public int CorrectOptionIndex { get; set; }
    public string CorrectOptionIndicesJson { get; set; } = "[0]";
    public string? Explanation { get; set; }
    public string? SourceReference { get; set; }
    public int OrderIndex { get; set; }

    public Deck Deck { get; set; } = null!;
}
