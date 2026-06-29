using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RagApi.Data;
using RagApi.Dtos;
using RagApi.Services;

namespace RagApi.Controllers;

[ApiController]
[Route("api/documents")]
public class DocumentsController(DocumentIngestionService ingestion) : ControllerBase
{
    [HttpPost("ingest")]
    [RequestSizeLimit(20 * 1024 * 1024)]
    public async Task<ActionResult<IngestResponse>> Ingest(
        IFormFile file,
        [FromForm] string category = "general",
        CancellationToken ct = default)
    {
        if (file == null || file.Length == 0)
            return BadRequest(new { error = "File is required." });

        var allowed = new[] { ".pdf", ".txt", ".md" };
        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!allowed.Contains(ext))
            return BadRequest(new { error = "Allowed types: PDF, TXT, MD" });

        await using var stream = file.OpenReadStream();
        var result = await ingestion.IngestAsync(stream, file.FileName, file.ContentType, category, ct);
        return Ok(result);
    }

    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<DocumentListItem>>> List(CancellationToken ct)
        => Ok(await ingestion.ListAsync(ct));
}

[ApiController]
[Route("api/rag")]
public class RagController(RagSearchService rag) : ControllerBase
{
    [HttpPost("search")]
    public async Task<ActionResult<RagSearchResponse>> Search([FromBody] RagSearchRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Query))
            return BadRequest(new { error = "query is required" });

        return Ok(await rag.SearchAsync(request.Query.Trim(), Math.Clamp(request.TopK, 1, 20), ct));
    }

    [HttpPost("relevant")]
    public async Task<ActionResult<RelevantInformationResponse>> Relevant(
        [FromBody] RelevantInformationRequest request,
        [FromServices] RelevantInformationService service,
        CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Query))
            return BadRequest(new { error = "query is required" });

        return Ok(await service.GetAsync(request, ct));
    }
}

[ApiController]
[Route("api/claims")]
public class ClaimsController(ClaimsService claims, ClaimEvaluationService evaluation) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<AdminClaimListItem>>> ListAll(CancellationToken ct)
        => Ok(await claims.GetAllClaimsAsync(ct));

    [HttpGet("history/{policyNumber}")]
    public async Task<ActionResult<ClaimHistoryResponse>> History(string policyNumber, CancellationToken ct)
        => Ok(await claims.GetHistoryAsync(policyNumber, ct));

    [HttpPost("evaluate")]
    public async Task<ActionResult<ClaimEvaluateResponse>> Evaluate([FromBody] ClaimEvaluateRequest request, CancellationToken ct)
        => Ok(await evaluation.EvaluateAsync(request, ct));

    [HttpPost]
    public async Task<ActionResult<CreateClaimResponse>> Create([FromBody] CreateClaimRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.PolicyNumber))
            return BadRequest(new { error = "policyNumber is required" });

        var status = request.Status?.Trim().ToLowerInvariant();
        if (status is "pending" or "denied" or "denied_partial")
            return Ok(await claims.SaveClaimAsync(request, status, ct));

        return Ok(await claims.SaveApprovedClaimAsync(request, ct));
    }

    [HttpPut("{claimId:guid}")]
    public async Task<ActionResult<CreateClaimResponse>> Update(Guid claimId, [FromBody] UpdateClaimRequest request, CancellationToken ct)
        => Ok(await claims.UpdateClaimAsync(claimId, request, ct));

    [HttpDelete("{claimId:guid}")]
    public async Task<ActionResult<DeleteClaimResponse>> Delete(Guid claimId, CancellationToken ct)
    {
        var result = await claims.DeleteClaimAsync(claimId, ct);
        if (!result.Success)
            return NotFound(result);
        return Ok(result);
    }
}

[ApiController]
[Route("api/customers")]
public class CustomersController(ClaimsService claims) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<CustomerListItem>>> List(CancellationToken ct)
        => Ok(await claims.ListCustomersAsync(ct));
}

[ApiController]
[Route("api/parts")]
public class PartsController(PartsService parts) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<PartLookupResponse>>> List(CancellationToken ct)
        => Ok(await parts.ListAllAsync(ct));

    [HttpGet("{partCode}")]
    public async Task<ActionResult<PartLookupResponse>> Lookup(string partCode, CancellationToken ct)
        => Ok(await parts.LookupAsync(partCode, ct));
}

[ApiController]
[Route("api/health")]
public class HealthController(IConfiguration config, AppDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<IActionResult> Get(CancellationToken ct)
    {
        var hasOpenRouter = !string.IsNullOrWhiteSpace(config["OPENROUTER_API_KEY"] ?? Environment.GetEnvironmentVariable("OPENROUTER_API_KEY"));
        var dbConnected = false;
        string? dbError = null;
        try
        {
            dbConnected = await db.Database.CanConnectAsync(ct);
        }
        catch (Exception ex)
        {
            dbError = ex.Message.Split('\n')[0];
        }

        return Ok(new
        {
            status = dbConnected && hasOpenRouter ? "ready" : dbConnected ? "db_only" : "not_configured",
            database = dbConnected ? "connected" : "disconnected",
            dbError,
            rag = true,
            minSimilarity = RagConstants.MinSimilarity,
            embeddingModel = RagConstants.EmbeddingModel,
        });
    }
}
