using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DocuQuiz_BE.DAL.Migrations
{
    /// <inheritdoc />
    public partial class AddSourceCitations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "SourceReference",
                table: "questions",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "SourceDocumentName",
                table: "decks",
                type: "character varying(255)",
                maxLength: 255,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "SourceReference",
                table: "questions");

            migrationBuilder.DropColumn(
                name: "SourceDocumentName",
                table: "decks");
        }
    }
}
