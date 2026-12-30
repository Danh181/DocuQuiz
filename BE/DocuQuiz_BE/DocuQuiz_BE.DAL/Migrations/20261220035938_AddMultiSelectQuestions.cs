using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DocuQuiz_BE.DAL.Migrations
{
    /// <inheritdoc />
    public partial class AddMultiSelectQuestions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CorrectOptionIndicesJson",
                table: "questions",
                type: "jsonb",
                nullable: false,
                defaultValueSql: "'[]'::jsonb");

            migrationBuilder.Sql(
                """
                UPDATE questions
                SET "CorrectOptionIndicesJson" = jsonb_build_array("CorrectOptionIndex")
                WHERE "CorrectOptionIndicesJson" = '[]'::jsonb;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CorrectOptionIndicesJson",
                table: "questions");
        }
    }
}
