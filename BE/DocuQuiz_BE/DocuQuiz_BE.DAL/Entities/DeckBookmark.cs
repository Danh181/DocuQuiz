namespace DocuQuiz_BE.DAL.Entities;

public class DeckBookmark
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid UserId { get; set; }
    public Guid DeckId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public User User { get; set; } = null!;
    public Deck Deck { get; set; } = null!;
}
