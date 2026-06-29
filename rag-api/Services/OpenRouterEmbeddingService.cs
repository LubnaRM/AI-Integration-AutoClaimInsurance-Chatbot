using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace RagApi.Services;

public interface IEmbeddingService
{
    Task<float[]> EmbedAsync(string text, CancellationToken ct = default);
    Task<IReadOnlyList<float[]>> EmbedBatchAsync(IReadOnlyList<string> texts, CancellationToken ct = default);
}

public class OpenRouterEmbeddingService(IConfiguration config, IHttpClientFactory httpFactory, ILogger<OpenRouterEmbeddingService> logger)
    : IEmbeddingService
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.SnakeCaseLower,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    public async Task<float[]> EmbedAsync(string text, CancellationToken ct = default)
    {
        var batch = await EmbedBatchAsync([text], ct);
        return batch[0];
    }

    public async Task<IReadOnlyList<float[]>> EmbedBatchAsync(IReadOnlyList<string> texts, CancellationToken ct = default)
    {
        var apiKey = config["OPENROUTER_API_KEY"] ?? Environment.GetEnvironmentVariable("OPENROUTER_API_KEY");
        if (string.IsNullOrWhiteSpace(apiKey))
            throw new InvalidOperationException("OPENROUTER_API_KEY is not configured.");

        var client = httpFactory.CreateClient("OpenRouter");
        using var request = new HttpRequestMessage(HttpMethod.Post, "https://openrouter.ai/api/v1/embeddings");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
        request.Headers.TryAddWithoutValidation("HTTP-Referer", "http://localhost:5000");
        request.Headers.TryAddWithoutValidation("X-Title", "Auto Insurance RAG API");

        var body = new { model = RagConstants.EmbeddingModel, input = texts };
        request.Content = new StringContent(JsonSerializer.Serialize(body, JsonOpts), Encoding.UTF8, "application/json");

        var response = await client.SendAsync(request, ct);
        var json = await response.Content.ReadAsStringAsync(ct);

        if (!response.IsSuccessStatusCode)
        {
            logger.LogError("OpenRouter embedding failed: {Status} {Body}", response.StatusCode, Sanitize(json));
            throw new InvalidOperationException("Embedding request failed.");
        }

        using var doc = JsonDocument.Parse(json);
        var data = doc.RootElement.GetProperty("data");
        var results = new List<(int Index, float[] Vector)>();

        foreach (var item in data.EnumerateArray())
        {
            var index = item.GetProperty("index").GetInt32();
            var embedding = item.GetProperty("embedding").EnumerateArray().Select(e => (float)e.GetDouble()).ToArray();
            if (embedding.Length != RagConstants.EmbeddingDimensions)
                throw new InvalidOperationException($"Unexpected embedding size: {embedding.Length}");
            results.Add((index, embedding));
        }

        return results.OrderBy(r => r.Index).Select(r => r.Vector).ToList();
    }

    private static string Sanitize(string text) =>
        System.Text.RegularExpressions.Regex.Replace(text, @"sk-or-[A-Za-z0-9_-]+", "[redacted]");
}
