using Abacasa.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace Abacasa.Infrastructure.Persistence.EntityConfigurations;

public class MarketPriceConfiguration : IEntityTypeConfiguration<MarketPrice>
{
    public void Configure(EntityTypeBuilder<MarketPrice> builder)
    {
        builder.ToTable("MarketPrices");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Key)
            .IsRequired()
            .HasMaxLength(40);

        builder.Property(x => x.Buying)
            .IsRequired()
            .HasPrecision(18, 4);

        builder.Property(x => x.Selling)
            .IsRequired()
            .HasPrecision(18, 4);

        builder.Property(x => x.SourceUpdatedAt)
            .IsRequired();

        builder.Property(x => x.FetchedAt)
            .IsRequired();

        builder.Property(x => x.IsDeleted)
            .IsRequired();

        builder.Property(x => x.CreatedDate)
            .IsRequired();

        // Anahtar başına tek canlı kayıt (her çekişte güncellenir)
        builder.HasIndex(x => x.Key)
            .IsUnique()
            .HasFilter("\"IsDeleted\" = false");
    }
}
