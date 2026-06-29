using Microsoft.EntityFrameworkCore;
using Pgvector;
using Pgvector.EntityFrameworkCore;
using RagApi.Data;
using RagApi.Dtos;

namespace RagApi.Services;

public class RagSearchService(AppDbContext db, IEmbeddingService embeddings)
{
    public async Task<RagSearchResponse> SearchAsync(string query, int topK = 5, CancellationToken ct = default)
    {
        var queryVector = new Vector(await embeddings.EmbedAsync(query, ct));

        var candidates = await db.DocumentChunks
            .AsNoTracking()
            .Include(c => c.Document)
            .Where(c => c.Embedding != null && c.Document.Status == "ready")
            .OrderBy(c => c.Embedding!.CosineDistance(queryVector))
            .Take(topK)
            .Select(c => new
            {
                c.Content,
                c.DocumentId,
                c.Document.Filename,
                c.Document.Category,
                Similarity = 1 - c.Embedding!.CosineDistance(queryVector),
            })
            .ToListAsync(ct);

        var maxSim = candidates.Count > 0 ? candidates.Max(c => c.Similarity) : 0;
        var filtered = candidates
            .Where(c => c.Similarity >= RagConstants.MinSimilarity)
            .Select(c => new RagChunkResult(c.Content, c.Similarity, c.Filename, c.Category, c.DocumentId))
            .ToList();

        return new RagSearchResponse(filtered.Count > 0, maxSim, filtered);
    }
}
