using Microsoft.EntityFrameworkCore;
using Pgvector;
using RagApi.Data;
using RagApi.Dtos;
using RagApi.Models;

namespace RagApi.Services;

public class DocumentIngestionService(AppDbContext db, IEmbeddingService embeddings, ILogger<DocumentIngestionService> logger)
{
    public async Task<IngestResponse> IngestAsync(Stream stream, string filename, string contentType, string category, CancellationToken ct = default)
    {
        var doc = new Document
        {
            Id = Guid.NewGuid(),
            Filename = filename,
            ContentType = contentType,
            Category = category,
            Status = "processing",
            UploadedAt = DateTime.UtcNow,
        };
        db.Documents.Add(doc);
        await db.SaveChangesAsync(ct);

        try
        {
            var text = await TextExtractor.ExtractAsync(stream, contentType, filename, ct);
            var chunks = TextChunker.Chunk(text);
            if (chunks.Count == 0)
            {
                doc.Status = "empty";
                await db.SaveChangesAsync(ct);
                return new IngestResponse(doc.Id, filename, 0, doc.Status);
            }

            var vectors = await embeddings.EmbedBatchAsync(chunks, ct);
            for (var i = 0; i < chunks.Count; i++)
            {
                db.DocumentChunks.Add(new DocumentChunk
                {
                    Id = Guid.NewGuid(),
                    DocumentId = doc.Id,
                    ChunkIndex = i,
                    Content = chunks[i],
                    Embedding = new Vector(vectors[i]),
                });
            }

            doc.Status = "ready";
            await db.SaveChangesAsync(ct);
            logger.LogInformation("Ingested {File} with {Count} chunks", filename, chunks.Count);
            return new IngestResponse(doc.Id, filename, chunks.Count, doc.Status);
        }
        catch (Exception ex)
        {
            doc.Status = "failed";
            await db.SaveChangesAsync(ct);
            logger.LogError(ex, "Failed to ingest {File}", filename);
            throw;
        }
    }

    public async Task<IReadOnlyList<DocumentListItem>> ListAsync(CancellationToken ct = default)
    {
        return await db.Documents
            .OrderByDescending(d => d.UploadedAt)
            .Select(d => new DocumentListItem(
                d.Id, d.Filename, d.Category, d.Status, d.UploadedAt,
                d.Chunks.Count))
            .ToListAsync(ct);
    }
}
