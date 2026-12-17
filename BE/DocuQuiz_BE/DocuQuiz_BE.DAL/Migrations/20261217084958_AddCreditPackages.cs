using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace DocuQuiz_BE.DAL.Migrations
{
    /// <inheritdoc />
    public partial class AddCreditPackages : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "credit_packages",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    Code = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                    Name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Credits = table.Column<int>(type: "integer", nullable: false),
                    AmountVnd = table.Column<long>(type: "bigint", nullable: false),
                    Description = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: true),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    DisplayOrder = table.Column<int>(type: "integer", nullable: false, defaultValue: 0),
                    CreatedAt = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_credit_packages", x => x.Id);
                    table.CheckConstraint("CK_credit_packages_AmountVnd", "\"AmountVnd\" >= 1000");
                    table.CheckConstraint("CK_credit_packages_Credits", "\"Credits\" > 0");
                });

            migrationBuilder.InsertData(
                table: "credit_packages",
                columns: new[] { "Id", "AmountVnd", "Code", "CreatedAt", "Credits", "Description", "DisplayOrder", "IsActive", "Name" },
                values: new object[,]
                {
                    { new Guid("11111111-1111-1111-1111-111111111101"), 20000L, "STARTER", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), 20, "20 lượt tạo Quiz AI vĩnh viễn không hết hạn.", 1, true, "Gói Starter" },
                    { new Guid("11111111-1111-1111-1111-111111111102"), 45000L, "STANDARD", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), 50, "50 lượt tạo Quiz AI vĩnh viễn (tiết kiệm 10%).", 2, true, "Gói Standard" },
                    { new Guid("11111111-1111-1111-1111-111111111103"), 120000L, "PRO", new DateTime(2026, 1, 1, 0, 0, 0, 0, DateTimeKind.Utc), 150, "150 lượt tạo Quiz AI vĩnh viễn (tiết kiệm 20%).", 3, true, "Gói Pro" }
                });

            migrationBuilder.CreateIndex(
                name: "IX_credit_packages_Code",
                table: "credit_packages",
                column: "Code",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_credit_packages_IsActive_DisplayOrder",
                table: "credit_packages",
                columns: new[] { "IsActive", "DisplayOrder" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "credit_packages");
        }
    }
}
