using Microsoft.EntityFrameworkCore;
using RagApi.Data;
using RagApi.Models;

namespace RagApi.Services;

public class DatabaseSeedService(AppDbContext db, DocumentIngestionService ingestion, IWebHostEnvironment env, ILogger<DatabaseSeedService> logger)
{
    public async Task SeedAsync(CancellationToken ct = default)
    {
        var vectorAvailable = false;
        try
        {
            await db.Database.ExecuteSqlRawAsync("CREATE EXTENSION IF NOT EXISTS vector", ct);
            vectorAvailable = true;
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "pgvector extension unavailable — claims will work; RAG embeddings need scripts/install-pgvector.ps1 (run as Administrator).");
        }

        if (vectorAvailable)
        {
            await db.Database.EnsureCreatedAsync(ct);
        }
        else
        {
            await EnsureClaimsSchemaAsync(db, ct);
        }

        await UpsertStructuredDataAsync(ct);
        if (vectorAvailable)
            await SeedDocumentsAsync(ct);
        else
            logger.LogWarning("Skipping document embedding seed until pgvector is installed.");
    }

    private static async Task EnsureClaimsSchemaAsync(AppDbContext db, CancellationToken ct)
    {
        const string sql = """
            CREATE TABLE IF NOT EXISTS customers (
                id uuid NOT NULL PRIMARY KEY,
                name text NOT NULL,
                policynumber character varying(32) NOT NULL,
                createdat timestamp with time zone NOT NULL
            );
            CREATE UNIQUE INDEX IF NOT EXISTS ix_customers_policynumber ON customers (policynumber);

            CREATE TABLE IF NOT EXISTS partscatalog (
                id uuid NOT NULL PRIMARY KEY,
                partcode character varying(64) NOT NULL,
                description text NOT NULL,
                make text NOT NULL,
                model text NOT NULL,
                yearfrom integer NULL,
                yearto integer NULL,
                aftermarketvalue numeric(12,2) NOT NULL,
                notes text NOT NULL
            );
            CREATE UNIQUE INDEX IF NOT EXISTS ix_partscatalog_partcode ON partscatalog (partcode);

            CREATE TABLE IF NOT EXISTS claims (
                id uuid NOT NULL PRIMARY KEY,
                customerid uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
                incidenttype text NOT NULL,
                vehicleyear integer NULL,
                vehiclemake text NOT NULL,
                vehiclemodel text NOT NULL,
                damagedpart text NOT NULL,
                claimamountrequested numeric(12,2) NOT NULL,
                amountpaid numeric(12,2) NOT NULL,
                status text NOT NULL,
                claimdate timestamp with time zone NOT NULL
            );
            """;

        await db.Database.ExecuteSqlRawAsync(sql, ct);
    }

    private async Task UpsertStructuredDataAsync(CancellationToken ct)
    {
        var added = 0;

        foreach (var customer in DemoSeedData.Customers)
        {
            if (!await db.Customers.AnyAsync(c => c.PolicyNumber == customer.PolicyNumber, ct))
            {
                db.Customers.Add(customer);
                added++;
            }
        }
        await db.SaveChangesAsync(ct);

        foreach (var claim in DemoSeedData.Claims)
        {
            if (!await db.Claims.AnyAsync(c => c.Id == claim.Id, ct))
            {
                db.Claims.Add(claim);
                added++;
            }
        }
        await db.SaveChangesAsync(ct);

        foreach (var part in DemoSeedData.Parts)
        {
            if (!await db.PartsCatalog.AnyAsync(p => p.PartCode == part.PartCode, ct))
            {
                db.PartsCatalog.Add(part);
                added++;
            }
        }
        await db.SaveChangesAsync(ct);

        logger.LogInformation(
            "Demo seed ensured: {Customers} customers, {Claims} claims, {Parts} parts in catalog (added {New} new records this run)",
            await db.Customers.CountAsync(ct),
            await db.Claims.CountAsync(ct),
            await db.PartsCatalog.CountAsync(ct),
            added);
    }

    private async Task SeedDocumentsAsync(CancellationToken ct)
    {
        var hasKey = !string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("OPENROUTER_API_KEY"));
        if (!hasKey)
        {
            logger.LogWarning("OPENROUTER_API_KEY not set — skipping document embedding seed");
            return;
        }

        var seedDir = Path.Combine(env.ContentRootPath, "SeedData");
        if (!Directory.Exists(seedDir))
        {
            logger.LogWarning("SeedData directory not found — skipping document seed");
            return;
        }

        foreach (var file in Directory.GetFiles(seedDir, "*.*"))
        {
            var ext = Path.GetExtension(file).ToLowerInvariant();
            if (ext is not (".md" or ".txt")) continue;

            var filename = Path.GetFileName(file);
            if (await db.Documents.AnyAsync(d => d.Filename == filename, ct))
                continue;

            try
            {
                await using var stream = File.OpenRead(file);
                await ingestion.IngestAsync(stream, filename, "text/markdown", "seed", ct);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Failed to seed document {File}", file);
            }
        }
    }
}
