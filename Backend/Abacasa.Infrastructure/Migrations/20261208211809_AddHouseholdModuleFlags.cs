using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Abacasa.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddHouseholdModuleFlags : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "AssetsEnabled",
                table: "Tenants",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "BudgetsEnabled",
                table: "Tenants",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "DebtsEnabled",
                table: "Tenants",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "DonationsEnabled",
                table: "Tenants",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "LedgerEnabled",
                table: "Tenants",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "PropertiesEnabled",
                table: "Tenants",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "VehiclesEnabled",
                table: "Tenants",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            // Mevcut haneler: verisi olan modül açık başlar (kullanılan hiçbir bölüm kaybolmaz); verisi olmayan kapalı.
            // Yeni hanelerde hepsi kapalı (HouseholdSetup).
            migrationBuilder.Sql("""
                UPDATE "Tenants" t SET
                    "DebtsEnabled" = EXISTS (SELECT 1 FROM "Debts" x WHERE x."TenantId" = t."Id"),
                    "DonationsEnabled" = EXISTS (SELECT 1 FROM "Donations" x WHERE x."TenantId" = t."Id")
                        OR EXISTS (SELECT 1 FROM "DonationTargets" x WHERE x."TenantId" = t."Id")
                        OR EXISTS (SELECT 1 FROM "DonationFunds" x WHERE x."TenantId" = t."Id")
                        OR EXISTS (SELECT 1 FROM "RecurringPayments" x WHERE x."TenantId" = t."Id" AND x."Kind" = 4),
                    "BudgetsEnabled" = EXISTS (SELECT 1 FROM "Budgets" x WHERE x."TenantId" = t."Id"),
                    "LedgerEnabled" = EXISTS (SELECT 1 FROM "LedgerItems" x WHERE x."TenantId" = t."Id"),
                    "VehiclesEnabled" = EXISTS (SELECT 1 FROM "Vehicles" x WHERE x."TenantId" = t."Id"),
                    "PropertiesEnabled" = EXISTS (SELECT 1 FROM "Properties" x WHERE x."TenantId" = t."Id"),
                    "AssetsEnabled" = EXISTS (SELECT 1 FROM "Assets" x WHERE x."TenantId" = t."Id");
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AssetsEnabled",
                table: "Tenants");

            migrationBuilder.DropColumn(
                name: "BudgetsEnabled",
                table: "Tenants");

            migrationBuilder.DropColumn(
                name: "DebtsEnabled",
                table: "Tenants");

            migrationBuilder.DropColumn(
                name: "DonationsEnabled",
                table: "Tenants");

            migrationBuilder.DropColumn(
                name: "LedgerEnabled",
                table: "Tenants");

            migrationBuilder.DropColumn(
                name: "PropertiesEnabled",
                table: "Tenants");

            migrationBuilder.DropColumn(
                name: "VehiclesEnabled",
                table: "Tenants");
        }
    }
}
