using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DocuQuiz_BE.DAL.Migrations
{
    /// <inheritdoc />
    public partial class AddDeckReportsAndRatings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "deck_ratings",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    DeckId = table.Column<Guid>(type: "uuid", nullable: false),
                    UserId = table.Column<Guid>(type: "uuid", nullable: false),
                    Stars = table.Column<int>(type: "integer", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_deck_ratings", x => x.Id);
                    table.CheckConstraint("CK_deck_ratings_Stars", "\"Stars\" >= 1 AND \"Stars\" <= 5");
                    table.ForeignKey(
                        name: "FK_deck_ratings_decks_DeckId",
                        column: x => x.DeckId,
                        principalTable: "decks",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_deck_ratings_users_UserId",
                        column: x => x.UserId,
                        principalTable: "users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "deck_reports",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    DeckId = table.Column<Guid>(type: "uuid", nullable: false),
                    ReporterId = table.Column<Guid>(type: "uuid", nullable: false),
                    Reason = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    Details = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    Status = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false, defaultValue: "Pending"),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    ReviewedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: true),
                    ReviewedByAdminId = table.Column<Guid>(type: "uuid", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_deck_reports", x => x.Id);
                    table.ForeignKey(
                        name: "FK_deck_reports_decks_DeckId",
                        column: x => x.DeckId,
                        principalTable: "decks",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_deck_reports_users_ReporterId",
                        column: x => x.ReporterId,
                        principalTable: "users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_deck_reports_users_ReviewedByAdminId",
                        column: x => x.ReviewedByAdminId,
                        principalTable: "users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateIndex(
                name: "IX_deck_ratings_DeckId",
                table: "deck_ratings",
                column: "DeckId");

            migrationBuilder.CreateIndex(
                name: "IX_deck_ratings_DeckId_UserId",
                table: "deck_ratings",
                columns: new[] { "DeckId", "UserId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_deck_ratings_UserId",
                table: "deck_ratings",
                column: "UserId");

            migrationBuilder.CreateIndex(
                name: "IX_deck_reports_DeckId_ReporterId",
                table: "deck_reports",
                columns: new[] { "DeckId", "ReporterId" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_deck_reports_DeckId_Status",
                table: "deck_reports",
                columns: new[] { "DeckId", "Status" });

            migrationBuilder.CreateIndex(
                name: "IX_deck_reports_ReporterId",
                table: "deck_reports",
                column: "ReporterId");

            migrationBuilder.CreateIndex(
                name: "IX_deck_reports_ReviewedByAdminId",
                table: "deck_reports",
                column: "ReviewedByAdminId");

            migrationBuilder.CreateIndex(
                name: "IX_deck_reports_Status_CreatedAt",
                table: "deck_reports",
                columns: new[] { "Status", "CreatedAt" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "deck_ratings");

            migrationBuilder.DropTable(
                name: "deck_reports");
        }
    }
}
