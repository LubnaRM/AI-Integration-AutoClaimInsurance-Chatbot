using UglyToad.PdfPig;

namespace RagApi.Services;

public static class TextExtractor
{
    public static async Task<string> ExtractAsync(Stream stream, string contentType, string filename, CancellationToken ct = default)
    {
        if (contentType.Contains("pdf", StringComparison.OrdinalIgnoreCase) ||
            filename.EndsWith(".pdf", StringComparison.OrdinalIgnoreCase))
        {
            return ExtractPdf(stream);
        }

        using var reader = new StreamReader(stream);
        return await reader.ReadToEndAsync(ct);
    }

    private static string ExtractPdf(Stream stream)
    {
        using var doc = PdfDocument.Open(stream);
        var sb = new System.Text.StringBuilder();
        foreach (var page in doc.GetPages())
            sb.AppendLine(page.Text);
        return sb.ToString();
    }
}

public static class TextChunker
{
    public static IReadOnlyList<string> Chunk(string text, int chunkSize = RagConstants.DefaultChunkSize, int overlap = RagConstants.ChunkOverlap)
    {
        var normalized = text.Replace("\r\n", "\n").Trim();
        if (string.IsNullOrWhiteSpace(normalized)) return [];

        var chunks = new List<string>();
        var start = 0;
        while (start < normalized.Length)
        {
            var length = Math.Min(chunkSize, normalized.Length - start);
            var chunk = normalized.Substring(start, length).Trim();
            if (chunk.Length > 0) chunks.Add(chunk);
            if (start + length >= normalized.Length) break;
            start += chunkSize - overlap;
        }
        return chunks;
    }
}
