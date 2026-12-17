namespace DocuQuiz_BE.DAL.Entities;

public class DocumentCache
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public string FileHashSha256 { get; set; } = string.Empty;
    public string TocJson { get; set; } = "[]";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
