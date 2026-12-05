using Abacasa.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Abacasa.Infrastructure.Persistence.EntityConfigurations;

public class AssetConfiguration : IEntityTypeConfiguration<Asset>
{
    public void Configure(EntityTypeBuilder<Asset> builder)
    {
        builder.ToTable("Assets");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Name)
            .IsRequired()
            .HasMaxLength(100);

        builder.Property(x => x.Kind)
            .IsRequired();

        builder.Property(x => x.Valuation)
            .IsRequired();

        builder.Property(x => x.Quantity)
            .IsRequired()
            .HasColumnType("decimal(18,4)");

        builder.Property(x => x.ManualValue)
            .HasColumnType("decimal(18,2)");

        builder.Property(x => x.Note)
            .HasMaxLength(200);

        builder.Property(x => x.IsDeleted)
            .IsRequired();

        builder.Property(x => x.CreatedDate)
            .IsRequired();

        builder.HasIndex(x => x.TenantId);
        builder.HasIndex(x => x.OwnerPersonId);
        builder.HasIndex(x => x.AssetPriceId);

        // Tenant navigation property yok; sadece FK
        builder.HasOne<Tenant>()
            .WithMany()
            .HasForeignKey(x => x.TenantId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.OwnerPerson)
            .WithMany()
            .HasForeignKey(x => x.OwnerPersonId)
            .OnDelete(DeleteBehavior.Restrict);

        // Bağlı canlı varlığı olan fiyat kaydı silinemez (handler 409 döner)
        builder.HasOne(x => x.AssetPrice)
            .WithMany()
            .HasForeignKey(x => x.AssetPriceId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
