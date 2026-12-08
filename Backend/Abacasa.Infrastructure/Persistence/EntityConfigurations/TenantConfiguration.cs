using Abacasa.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Abacasa.Infrastructure.Persistence.EntityConfigurations
{
    public class TenantConfiguration : IEntityTypeConfiguration<Tenant>
{
    public void Configure(EntityTypeBuilder<Tenant> builder)
    {
        builder.ToTable("Tenants");

        builder.HasKey(x => x.Id);

        // Hane adı benzersiz değildir: farklı kullanıcıların (ya da aynı kullanıcının) aynı adlı haneleri olabilir
        builder.Property(x => x.Name)
            .IsRequired()
            .HasMaxLength(100);

        builder.Property(x => x.Description)
            .HasMaxLength(500);

        builder.Property(x => x.Domain)
            .HasMaxLength(100);

        builder.HasIndex(x => x.Domain)
            .IsUnique()
            .HasFilter("\"Domain\" IS NOT NULL");

        builder.Property(x => x.IsActive)
            .IsRequired()
            .HasDefaultValue(true);

        // Varsayılan değer yok (entity'de false); mevcut haneler migration'da SQL ile açıldı
        builder.Property(x => x.DonationExtrasEnabled)
            .IsRequired();

        // Modüller: varsayılan değer yok (entity'de false); mevcut hanelerde verisi olanlar migration'da açıldı
        builder.Property(x => x.DebtsEnabled).IsRequired();
        builder.Property(x => x.DonationsEnabled).IsRequired();
        builder.Property(x => x.BudgetsEnabled).IsRequired();
        builder.Property(x => x.LedgerEnabled).IsRequired();
        builder.Property(x => x.VehiclesEnabled).IsRequired();
        builder.Property(x => x.PropertiesEnabled).IsRequired();
        builder.Property(x => x.AssetsEnabled).IsRequired();

        builder.Property(x => x.ContactEmail)
            .HasMaxLength(100);

        builder.Property(x => x.ContactPhone)
            .HasMaxLength(20);

        builder.Property(x => x.CreatedDate)
            .IsRequired();

        builder.Property(x => x.IsDeleted)
            .IsRequired()
            .HasDefaultValue(false);

        // Relationships
        builder.HasMany(x => x.Users)
            .WithOne(x => x.Tenant)
            .HasForeignKey(x => x.TenantId)
            .OnDelete(DeleteBehavior.SetNull); // Tenant silinirse User'ların TenantId'si null olur
    }
}
}