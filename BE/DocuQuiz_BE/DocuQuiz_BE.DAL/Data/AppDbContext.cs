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

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<User>(entity =>
        {
            entity.ToTable("users");
            entity.HasKey(u => u.Id);

            entity.Property(u => u.Email)
                .IsRequired()
                .HasMaxLength(255);

            entity.Property(u => u.PasswordHash)
                .IsRequired()
                .HasMaxLength(512);

            entity.Property(u => u.DisplayName)
                .IsRequired()
                .HasMaxLength(150);

            entity.Property(u => u.Role)
                .HasConversion<string>()
                .HasMaxLength(32)
                .IsRequired();

            entity.Property(u => u.DailyFreeUsed)
                .HasDefaultValue(0);

            entity.Property(u => u.PaidCredits)
                .HasDefaultValue(0);

            entity.HasIndex(u => u.Email)
                .IsUnique();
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
    }
}
