namespace DocuQuiz_BE.DAL.Entities;

public class DeckRating
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid DeckId { get; set; }
    public Guid UserId { get; set; }
    public int Stars { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Deck Deck { get; set; } = null!;
    public User User { get; set; } = null!;
}
