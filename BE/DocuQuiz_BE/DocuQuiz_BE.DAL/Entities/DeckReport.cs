namespace DocuQuiz_BE.DAL.Entities;

public class DeckReport
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid DeckId { get; set; }
    public Guid ReporterId { get; set; }
    public DeckReportReason Reason { get; set; }
    public string? Details { get; set; }
    public DeckReportStatus Status { get; set; } = DeckReportStatus.Pending;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ReviewedAt { get; set; }
    public Guid? ReviewedByAdminId { get; set; }

    public Deck Deck { get; set; } = null!;
    public User Reporter { get; set; } = null!;
    public User? ReviewedByAdmin { get; set; }
}
