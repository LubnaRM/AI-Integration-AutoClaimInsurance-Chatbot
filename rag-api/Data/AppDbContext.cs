using Microsoft.EntityFrameworkCore;
using Pgvector.EntityFrameworkCore;
using RagApi.Models;

namespace RagApi.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<Claim> Claims => Set<Claim>();
    public DbSet<PartCatalog> PartsCatalog => Set<PartCatalog>();
    public DbSet<Document> Documents => Set<Document>();
    public DbSet<DocumentChunk> DocumentChunks => Set<DocumentChunk>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasPostgresExtension("vector");

        modelBuilder.Entity<Customer>(e =>
        {
            e.ToTable("customers");
            e.Property(c => c.Id).HasColumnName("id");
            e.Property(c => c.Name).HasColumnName("name");
            e.Property(c => c.PolicyNumber).HasColumnName("policynumber").HasMaxLength(32);
            e.Property(c => c.CreatedAt).HasColumnName("createdat");
            e.HasIndex(c => c.PolicyNumber).IsUnique();
        });

        modelBuilder.Entity<PartCatalog>(e =>
        {
            e.ToTable("partscatalog");
            e.Property(p => p.Id).HasColumnName("id");
            e.Property(p => p.PartCode).HasColumnName("partcode").HasMaxLength(64);
            e.Property(p => p.Description).HasColumnName("description");
            e.Property(p => p.Make).HasColumnName("make");
            e.Property(p => p.Model).HasColumnName("model");
            e.Property(p => p.YearFrom).HasColumnName("yearfrom");
            e.Property(p => p.YearTo).HasColumnName("yearto");
            e.Property(p => p.AftermarketValue).HasColumnName("aftermarketvalue").HasPrecision(12, 2);
            e.Property(p => p.Notes).HasColumnName("notes");
            e.HasIndex(p => p.PartCode).IsUnique();
        });

        modelBuilder.Entity<Claim>(e =>
        {
            e.ToTable("claims");
            e.Property(c => c.Id).HasColumnName("id");
            e.Property(c => c.CustomerId).HasColumnName("customerid");
            e.Property(c => c.IncidentType).HasColumnName("incidenttype");
            e.Property(c => c.VehicleYear).HasColumnName("vehicleyear");
            e.Property(c => c.VehicleMake).HasColumnName("vehiclemake");
            e.Property(c => c.VehicleModel).HasColumnName("vehiclemodel");
            e.Property(c => c.DamagedPart).HasColumnName("damagedpart");
            e.Property(c => c.ClaimAmountRequested).HasColumnName("claimamountrequested").HasPrecision(12, 2);
            e.Property(c => c.AmountPaid).HasColumnName("amountpaid").HasPrecision(12, 2);
            e.Property(c => c.Status).HasColumnName("status");
            e.Property(c => c.ClaimDate).HasColumnName("claimdate");
            e.HasOne(c => c.Customer).WithMany(c => c.Claims).HasForeignKey(c => c.CustomerId);
        });

        modelBuilder.Entity<DocumentChunk>(e =>
        {
            e.Property(c => c.Embedding).HasColumnType($"vector({RagConstants.EmbeddingDimensions})");
            e.HasIndex(c => c.DocumentId);
        });
    }
}
