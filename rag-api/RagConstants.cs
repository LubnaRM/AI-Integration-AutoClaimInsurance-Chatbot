namespace RagApi;

public static class RagConstants
{
    public const int EmbeddingDimensions = 1536;
    public const double MinSimilarity = 0.50;
    public const string EmbeddingModel = "openai/text-embedding-3-small";
    public const int DefaultChunkSize = 800;
    public const int ChunkOverlap = 100;
}
