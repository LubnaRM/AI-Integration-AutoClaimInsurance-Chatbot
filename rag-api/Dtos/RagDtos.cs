namespace RagApi.Dtos;

public record RagSearchRequest(string Query, int TopK = 5);

public record RagChunkResult(
    string Content,
    double Similarity,
    string Filename,
    string Category,
    Guid DocumentId
);

public record RagSearchResponse(
    bool PassedThreshold,
    double MaxSimilarity,
    IReadOnlyList<RagChunkResult> Chunks
);

public record ClaimHistoryResponse(
    bool Found,
    string PolicyNumber,
    string CustomerName,
    int PriorClaimCount,
    decimal TotalAmountPaid,
    IReadOnlyList<ClaimSummary> Claims
);

public record ClaimSummary(
    string IncidentType,
    string Vehicle,
    string DamagedPart,
    decimal ClaimAmountRequested,
    decimal AmountPaid,
    string Status,
    DateTime ClaimDate
);

public record UpdateClaimRequest(
    string? IncidentType,
    string? DamagedPart,
    decimal? ClaimAmountRequested,
    decimal? AmountPaid,
    int? VehicleYear,
    string? VehicleMake,
    string? VehicleModel,
    string? Status,
    DateTime? ClaimDate
);

public record DeleteClaimResponse(
    bool Success,
    string Message,
    string? PolicyNumber
);

public record CreateClaimRequest(
    string PolicyNumber,
    string IncidentType,
    string DamagedPart,
    decimal ClaimAmountRequested,
    decimal AmountPaid,
    int? VehicleYear,
    string? VehicleMake,
    string? VehicleModel,
    string? PartCode,
    DateTime? ClaimDate,
    string? Status
);

public record AdminClaimListItem(
    Guid Id,
    string PolicyNumber,
    string CustomerName,
    string IncidentType,
    string Vehicle,
    string DamagedPart,
    decimal ClaimAmountRequested,
    decimal AmountPaid,
    string Status,
    DateTime ClaimDate
);

public record CustomerListItem(
    string PolicyNumber,
    string Name,
    int ClaimCount
);

public record CreateClaimResponse(
    bool Success,
    Guid? ClaimId,
    string PolicyNumber,
    string Message,
    ClaimSummary? Claim,
    ClaimHistoryResponse? UpdatedHistory
);

public record PartLookupResponse(
    bool Found,
    string PartCode,
    string Description,
    string Make,
    string Model,
    decimal AftermarketValue,
    string Notes
);

public record ClaimEvaluateRequest(
    string? PolicyNumber,
    string? PartCode,
    decimal? ClaimAmountRequested,
    string? Query,
    string? IncidentType
);

public record ClaimEvaluateResponse(
    string Recommendation,
    string DecisionSummary,
    decimal? CompanyProposedAmount,
    decimal ClaimAmountRequested,
    decimal AftermarketValue,
    decimal VariancePercent,
    string OfferSummary,
    string? DenialReason,
    string PriorClaimsSummary,
    PartLookupResponse? PartInfo,
    RagSearchResponse? SupportingDocuments,
    ClaimHistoryResponse? ClaimHistory
);

public record DocumentListItem(
    Guid Id,
    string Filename,
    string Category,
    string Status,
    DateTime UploadedAt,
    int ChunkCount
);

public record IngestResponse(Guid DocumentId, string Filename, int ChunksCreated, string Status);

public record RelevantInformationRequest(
    string Query,
    string? PolicyNumber,
    string? PartCode,
    decimal? ClaimAmountRequested
);

public record RelevantInformationResponse(
    RagSearchResponse RagResults,
    ClaimHistoryResponse? ClaimHistory,
    PartLookupResponse? PartInfo,
    ClaimEvaluateResponse? Evaluation,
    IReadOnlyList<string> Warnings
);
