using DocuQuiz_BE.DAL.Entities;
using Microsoft.EntityFrameworkCore;

namespace DocuQuiz_BE.DAL.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options)
    {
    }

    public DbSet<User> Users => Set<User>();
    public DbSet<Deck> Decks => Set<Deck>();
    public DbSet<Question> Questions => Set<Question>();
    public DbSet<DocumentCache> DocumentCaches => Set<DocumentCache>();
    public DbSet<PaymentOrder> PaymentOrders => Set<PaymentOrder>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<DeckReport> DeckReports => Set<DeckReport>();
    public DbSet<DeckRating> DeckRatings => Set<DeckRating>();
    public DbSet<CreditPackage> CreditPackages => Set<CreditPackage>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<EmailOtp> EmailOtps => Set<EmailOtp>();
    public DbSet<DeckBookmark> DeckBookmarks => Set<DeckBookmark>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.HasPostgresExtension("unaccent");
        modelBuilder.HasDbFunction(
                typeof(PostgresDbFunctions).GetMethod(nameof(PostgresDbFunctions.Unaccent), [typeof(string)])!)
            .HasName("vn_unaccent")
            .HasSchema("public");

        modelBuilder.Entity<User>(entity =>
        {
            entity.ToTable("users");
            entity.HasKey(u => u.Id);

            entity.Property(u => u.Email)
                .IsRequired()
                .HasMaxLength(255);

            entity.Property(u => u.PasswordHash)
                .HasMaxLength(512);

            entity.Property(u => u.GoogleId)
                .HasMaxLength(128);

            entity.Property(u => u.DisplayName)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(u => u.Role)
                .HasConversion<string>()
                .HasMaxLength(32)
                .IsRequired();

            entity.Property(u => u.Status)
                .HasConversion<string>()
                .HasMaxLength(32)
                .HasDefaultValue(UserStatus.Active)
                .IsRequired();

            entity.Property(u => u.DailyFreeUsed)
                .HasDefaultValue(0);

            entity.Property(u => u.PaidCredits)
                .HasDefaultValue(0);

            entity.HasIndex(u => u.Email)
                .IsUnique();

            entity.HasIndex(u => u.GoogleId)
                .IsUnique()
                .HasFilter("\"GoogleId\" IS NOT NULL");

            entity.HasIndex(u => u.Status);
        });

        modelBuilder.Entity<Deck>(entity =>
        {
            entity.ToTable("decks");
            entity.HasKey(d => d.Id);

            entity.Property(d => d.Title)
                .IsRequired()
                .HasMaxLength(255);

            entity.Property(d => d.Description)
                .HasMaxLength(2000);

            entity.Property(d => d.SourceDocumentName)
                .HasMaxLength(255);

            entity.Property(d => d.SourceType)
                .HasConversion<string>()
                .HasMaxLength(32)
                .IsRequired();

            entity.Property(d => d.ShareSlug)
                .IsRequired()
                .HasMaxLength(100);

            entity.HasIndex(d => d.OwnerId);
            entity.HasIndex(d => d.IsPublic);
            entity.HasIndex(d => d.ShareSlug)
                .IsUnique();

            entity.HasOne(d => d.Owner)
                .WithMany(u => u.Decks)
                .HasForeignKey(d => d.OwnerId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<Question>(entity =>
        {
            entity.ToTable("questions");
            entity.HasKey(q => q.Id);

            entity.Property(q => q.Content)
                .IsRequired();

            entity.Property(q => q.OptionsJson)
                .IsRequired()
                .HasColumnType("jsonb");

            entity.Property(q => q.CorrectOptionIndicesJson)
                .IsRequired()
                .HasColumnType("jsonb")
                .HasDefaultValueSql("'[]'::jsonb");

            entity.Property(q => q.SourceReference)
                .HasMaxLength(300);

            entity.HasIndex(q => new { q.DeckId, q.OrderIndex });

            entity.HasOne(q => q.Deck)
                .WithMany(d => d.Questions)
                .HasForeignKey(q => q.DeckId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<DocumentCache>(entity =>
        {
            entity.ToTable("document_caches");
            entity.HasKey(c => c.Id);

            entity.Property(c => c.FileHashSha256)
                .IsRequired()
                .HasMaxLength(64);

            entity.Property(c => c.TocJson)
                .IsRequired()
                .HasColumnType("jsonb");

            entity.HasIndex(c => c.FileHashSha256)
                .IsUnique();
        });

        modelBuilder.Entity<PaymentOrder>(entity =>
        {
            entity.ToTable("payment_orders");
            entity.HasKey(p => p.Id);

            entity.Property(p => p.OrderCode)
                .IsRequired()
                .HasMaxLength(64);

            entity.Property(p => p.Status)
                .HasConversion<string>()
                .HasMaxLength(32)
                .IsRequired();

            entity.HasIndex(p => p.UserId);
            entity.HasIndex(p => p.OrderCode)
                .IsUnique();

            entity.HasOne(p => p.User)
                .WithMany(u => u.PaymentOrders)
                .HasForeignKey(p => p.UserId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<RefreshToken>(entity =>
        {
            entity.ToTable("refresh_tokens");
            entity.HasKey(r => r.Id);

            entity.Property(r => r.TokenHash)
                .IsRequired()
                .HasMaxLength(64);

            entity.HasIndex(r => r.UserId);
            entity.HasIndex(r => r.TokenHash)
                .IsUnique();

            entity.HasOne(r => r.User)
                .WithMany(u => u.RefreshTokens)
                .HasForeignKey(r => r.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<DeckReport>(entity =>
        {
            entity.ToTable("deck_reports");
            entity.HasKey(r => r.Id);

            entity.Property(r => r.Reason)
                .HasConversion<string>()
                .HasMaxLength(32)
                .IsRequired();

            entity.Property(r => r.Details)
                .HasMaxLength(500);

            entity.Property(r => r.Status)
                .HasConversion<string>()
                .HasMaxLength(32)
                .HasDefaultValue(DeckReportStatus.Pending)
                .IsRequired();

            entity.HasIndex(r => new { r.DeckId, r.ReporterId })
                .IsUnique();

            entity.HasIndex(r => new { r.DeckId, r.Status });
            entity.HasIndex(r => new { r.Status, r.CreatedAt });

            entity.HasOne(r => r.Deck)
                .WithMany(d => d.Reports)
                .HasForeignKey(r => r.DeckId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(r => r.Reporter)
                .WithMany()
                .HasForeignKey(r => r.ReporterId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(r => r.ReviewedByAdmin)
                .WithMany()
                .HasForeignKey(r => r.ReviewedByAdminId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<DeckRating>(entity =>
        {
            entity.ToTable("deck_ratings", t =>
                t.HasCheckConstraint("CK_deck_ratings_Stars", "\"Stars\" >= 1 AND \"Stars\" <= 5"));
            entity.HasKey(r => r.Id);

            entity.Property(r => r.Stars)
                .IsRequired();

            entity.HasIndex(r => new { r.DeckId, r.UserId })
                .IsUnique();

            entity.HasIndex(r => r.DeckId);

            entity.HasOne(r => r.Deck)
                .WithMany(d => d.Ratings)
                .HasForeignKey(r => r.DeckId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(r => r.User)
                .WithMany()
                .HasForeignKey(r => r.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<CreditPackage>(entity =>
        {
            entity.ToTable("credit_packages", t =>
            {
                t.HasCheckConstraint("CK_credit_packages_Credits", "\"Credits\" > 0");
                t.HasCheckConstraint("CK_credit_packages_AmountVnd", "\"AmountVnd\" >= 1000");
            });

            entity.HasKey(p => p.Id);

            entity.Property(p => p.Code)
                .IsRequired()
                .HasMaxLength(32);

            entity.Property(p => p.Name)
                .IsRequired()
                .HasMaxLength(100);

            entity.Property(p => p.Description)
                .HasMaxLength(500);

            entity.Property(p => p.IsActive)
                .HasDefaultValue(true);

            entity.Property(p => p.DisplayOrder)
                .HasDefaultValue(0);

            entity.HasIndex(p => p.Code)
                .IsUnique();

            entity.HasIndex(p => new { p.IsActive, p.DisplayOrder });

            var seededAt = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);
            entity.HasData(
                new CreditPackage
                {
                    Id = Guid.Parse("11111111-1111-1111-1111-111111111101"),
                    Code = "STARTER",
                    Name = "Gói Starter",
                    Credits = 20,
                    AmountVnd = 20_000,
                    Description = "20 lượt tạo Quiz AI vĩnh viễn không hết hạn.",
                    IsActive = true,
                    DisplayOrder = 1,
                    CreatedAt = seededAt
                },
                new CreditPackage
                {
                    Id = Guid.Parse("11111111-1111-1111-1111-111111111102"),
                    Code = "STANDARD",
                    Name = "Gói Standard",
                    Credits = 50,
                    AmountVnd = 45_000,
                    Description = "50 lượt tạo Quiz AI vĩnh viễn (tiết kiệm 10%).",
                    IsActive = true,
                    DisplayOrder = 2,
                    CreatedAt = seededAt
                },
                new CreditPackage
                {
                    Id = Guid.Parse("11111111-1111-1111-1111-111111111103"),
                    Code = "PRO",
                    Name = "Gói Pro",
                    Credits = 150,
                    AmountVnd = 120_000,
                    Description = "150 lượt tạo Quiz AI vĩnh viễn (tiết kiệm 20%).",
                    IsActive = true,
                    DisplayOrder = 3,
                    CreatedAt = seededAt
                });
        });

        modelBuilder.Entity<Notification>(entity =>
        {
            entity.ToTable("notifications");
            entity.HasKey(n => n.Id);

            entity.Property(n => n.Type)
                .HasConversion<string>()
                .HasMaxLength(32)
                .IsRequired();

            entity.Property(n => n.Title)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(n => n.Message)
                .IsRequired()
                .HasMaxLength(500);

            entity.Property(n => n.LinkUrl)
                .HasMaxLength(255);

            entity.Property(n => n.IsRead)
                .HasDefaultValue(false);

            entity.HasIndex(n => new { n.UserId, n.IsRead, n.CreatedAt });
            entity.HasIndex(n => new { n.UserId, n.CreatedAt });

            entity.HasOne(n => n.User)
                .WithMany()
                .HasForeignKey(n => n.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<EmailOtp>(entity =>
        {
            entity.ToTable("email_otps");
            entity.HasKey(o => o.Id);

            entity.Property(o => o.Email)
                .IsRequired()
                .HasMaxLength(255);

            entity.Property(o => o.Purpose)
                .HasConversion<string>()
                .HasMaxLength(32)
                .IsRequired();

            entity.Property(o => o.CodeHash)
                .IsRequired()
                .HasMaxLength(64);

            entity.Property(o => o.FailedAttempts)
                .HasDefaultValue(0);

            entity.HasIndex(o => new { o.Email, o.Purpose, o.CreatedAt });
            entity.HasIndex(o => o.ExpiresAtUtc);
        });

        modelBuilder.Entity<DeckBookmark>(entity =>
        {
            entity.ToTable("deck_bookmarks");
            entity.HasKey(b => b.Id);

            entity.HasIndex(b => new { b.UserId, b.DeckId })
                .IsUnique();

            entity.HasIndex(b => new { b.UserId, b.CreatedAt });

            entity.HasOne(b => b.User)
                .WithMany(u => u.Bookmarks)
                .HasForeignKey(b => b.UserId)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasOne(b => b.Deck)
                .WithMany(d => d.Bookmarks)
                .HasForeignKey(b => b.DeckId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
