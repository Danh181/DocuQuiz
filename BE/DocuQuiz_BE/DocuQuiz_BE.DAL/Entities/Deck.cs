namespace DocuQuiz_BE.DAL.Entities;

public class Deck
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid OwnerId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public string? SourceDocumentName { get; set; }
    public DeckSourceType SourceType { get; set; } = DeckSourceType.Manual;
    public bool IsPublic { get; set; }
    public string ShareSlug { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public User Owner { get; set; } = null!;
    public ICollection<Question> Questions { get; set; } = new List<Question>();
    public ICollection<DeckReport> Reports { get; set; } = new List<DeckReport>();
    public ICollection<DeckRating> Ratings { get; set; } = new List<DeckRating>();
    public ICollection<DeckBookmark> Bookmarks { get; set; } = new List<DeckBookmark>();
}
