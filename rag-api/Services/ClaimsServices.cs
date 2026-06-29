using Microsoft.EntityFrameworkCore;
using Pgvector;
using RagApi.Data;
using RagApi.Dtos;
using RagApi.Models;

namespace RagApi.Services;

public class ClaimsService(AppDbContext db)
{
    public async Task<ClaimHistoryResponse> GetHistoryAsync(string policyNumber, CancellationToken ct = default)
    {
        var normalized = policyNumber.Trim().ToUpperInvariant();
        var customer = await db.Customers
            .Include(c => c.Claims)
            .FirstOrDefaultAsync(c => c.PolicyNumber == normalized, ct);

        if (customer == null)
        {
            return new ClaimHistoryResponse(
                false, normalized, "", 0, 0, []
            );
        }

        var claims = customer.Claims
            .OrderByDescending(c => c.ClaimDate)
            .Select(c => new ClaimSummary(
                c.IncidentType,
                $"{c.VehicleYear} {c.VehicleMake} {c.VehicleModel}".Trim(),
                c.DamagedPart,
                c.ClaimAmountRequested,
                c.AmountPaid,
                c.Status,
                c.ClaimDate
            ))
            .ToList();

        return new ClaimHistoryResponse(
            true,
            customer.PolicyNumber,
            customer.Name,
            claims.Count,
            claims.Sum(c => c.AmountPaid),
            claims
        );
    }

    public async Task<CreateClaimResponse> SaveApprovedClaimAsync(CreateClaimRequest request, CancellationToken ct = default)
    {
        var normalized = request.PolicyNumber.Trim().ToUpperInvariant();

        if (string.IsNullOrWhiteSpace(request.IncidentType) || string.IsNullOrWhiteSpace(request.DamagedPart))
        {
            return new CreateClaimResponse(
                false, null, normalized,
                "Incident type and damaged part are required to save a claim.",
                null, null);
        }

        if (request.AmountPaid <= 0)
        {
            return new CreateClaimResponse(
                false, null, normalized,
                "Approved amount paid must be greater than zero.",
                null, null);
        }

        return await SaveClaimAsync(request, "paid", ct);
    }

    public async Task<CreateClaimResponse> SaveClaimAsync(CreateClaimRequest request, string? statusOverride = null, CancellationToken ct = default)
    {
        var normalized = request.PolicyNumber.Trim().ToUpperInvariant();
        var status = (statusOverride ?? request.Status ?? "paid").Trim().ToLowerInvariant();
        var allowed = new[] { "paid", "pending", "denied", "denied_partial" };
        if (!allowed.Contains(status))
            status = "paid";

        if (string.IsNullOrWhiteSpace(request.IncidentType))
        {
            return new CreateClaimResponse(
                false, null, normalized,
                "Incident type is required to save a claim.",
                null, null);
        }

        if (status == "paid" && request.AmountPaid <= 0)
        {
            return new CreateClaimResponse(
                false, null, normalized,
                "Amount paid must be greater than zero for paid/approved claims.",
                null, null);
        }

        if (status is "denied" or "pending" && request.AmountPaid < 0)
        {
            return new CreateClaimResponse(
                false, null, normalized,
                "Amount paid cannot be negative.",
                null, null);
        }

        var damagedPart = string.IsNullOrWhiteSpace(request.DamagedPart) ? "general repair" : request.DamagedPart.Trim();

        var customer = await db.Customers
            .FirstOrDefaultAsync(c => c.PolicyNumber == normalized, ct);

        if (customer == null)
        {
            return new CreateClaimResponse(
                false, null, normalized,
                $"Policy {normalized} not found — claim cannot be saved.",
                null, null);
        }

        var claim = new Claim
        {
            Id = Guid.NewGuid(),
            CustomerId = customer.Id,
            IncidentType = request.IncidentType.Trim().ToLowerInvariant(),
            VehicleYear = request.VehicleYear,
            VehicleMake = request.VehicleMake?.Trim() ?? "",
            VehicleModel = request.VehicleModel?.Trim() ?? "",
            DamagedPart = damagedPart,
            ClaimAmountRequested = request.ClaimAmountRequested,
            AmountPaid = request.AmountPaid,
            Status = status,
            ClaimDate = (request.ClaimDate ?? DateTime.UtcNow).Date,
        };

        db.Claims.Add(claim);
        await db.SaveChangesAsync(ct);

        var summary = new ClaimSummary(
            claim.IncidentType,
            $"{claim.VehicleYear} {claim.VehicleMake} {claim.VehicleModel}".Trim(),
            claim.DamagedPart,
            claim.ClaimAmountRequested,
            claim.AmountPaid,
            claim.Status,
            claim.ClaimDate
        );

        var history = await GetHistoryAsync(normalized, ct);

        return new CreateClaimResponse(
            true,
            claim.Id,
            normalized,
            $"Claim saved with status \"{status}\". Amount paid: ${claim.AmountPaid:N2}.",
            summary,
            history
        );
    }

    public async Task<CreateClaimResponse> UpdateClaimAsync(Guid claimId, UpdateClaimRequest request, CancellationToken ct = default)
    {
        var claim = await db.Claims.Include(c => c.Customer).FirstOrDefaultAsync(c => c.Id == claimId, ct);
        if (claim == null)
        {
            return new CreateClaimResponse(
                false, null, "",
                "Claim not found.",
                null, null);
        }

        if (!string.IsNullOrWhiteSpace(request.IncidentType))
            claim.IncidentType = request.IncidentType.Trim().ToLowerInvariant();
        if (!string.IsNullOrWhiteSpace(request.DamagedPart))
            claim.DamagedPart = request.DamagedPart.Trim();
        if (request.ClaimAmountRequested.HasValue)
            claim.ClaimAmountRequested = request.ClaimAmountRequested.Value;
        if (request.AmountPaid.HasValue)
            claim.AmountPaid = request.AmountPaid.Value;
        if (request.VehicleYear.HasValue)
            claim.VehicleYear = request.VehicleYear;
        if (request.VehicleMake != null)
            claim.VehicleMake = request.VehicleMake.Trim();
        if (request.VehicleModel != null)
            claim.VehicleModel = request.VehicleModel.Trim();
        if (request.ClaimDate.HasValue)
            claim.ClaimDate = request.ClaimDate.Value.Date;

        if (!string.IsNullOrWhiteSpace(request.Status))
        {
            var status = request.Status.Trim().ToLowerInvariant();
            var allowed = new[] { "paid", "pending", "denied", "denied_partial" };
            if (allowed.Contains(status))
            {
                if (status == "paid" && claim.AmountPaid <= 0)
                {
                    return new CreateClaimResponse(
                        false, claimId, claim.Customer.PolicyNumber,
                        "Amount paid must be greater than zero for paid/approved claims.",
                        null, null);
                }
                claim.Status = status;
            }
        }

        await db.SaveChangesAsync(ct);

        var summary = new ClaimSummary(
            claim.IncidentType,
            $"{claim.VehicleYear} {claim.VehicleMake} {claim.VehicleModel}".Trim(),
            claim.DamagedPart,
            claim.ClaimAmountRequested,
            claim.AmountPaid,
            claim.Status,
            claim.ClaimDate
        );

        var history = await GetHistoryAsync(claim.Customer.PolicyNumber, ct);

        return new CreateClaimResponse(
            true,
            claim.Id,
            claim.Customer.PolicyNumber,
            $"Claim updated — status \"{claim.Status}\", amount paid ${claim.AmountPaid:N2}.",
            summary,
            history
        );
    }

    public async Task<DeleteClaimResponse> DeleteClaimAsync(Guid claimId, CancellationToken ct = default)
    {
        var claim = await db.Claims.Include(c => c.Customer).FirstOrDefaultAsync(c => c.Id == claimId, ct);
        if (claim == null)
            return new DeleteClaimResponse(false, "Claim not found.", null);

        var policy = claim.Customer.PolicyNumber;
        var label = $"{claim.IncidentType} ({claim.ClaimDate:yyyy-MM-dd})";
        db.Claims.Remove(claim);
        await db.SaveChangesAsync(ct);

        return new DeleteClaimResponse(true, $"Claim deleted: {label}.", policy);
    }

    public async Task<IReadOnlyList<AdminClaimListItem>> GetAllClaimsAsync(CancellationToken ct = default)
    {
        return await db.Claims
            .AsNoTracking()
            .Include(c => c.Customer)
            .OrderByDescending(c => c.ClaimDate)
            .Select(c => new AdminClaimListItem(
                c.Id,
                c.Customer.PolicyNumber,
                c.Customer.Name,
                c.IncidentType,
                $"{c.VehicleYear} {c.VehicleMake} {c.VehicleModel}".Trim(),
                c.DamagedPart,
                c.ClaimAmountRequested,
                c.AmountPaid,
                c.Status,
                c.ClaimDate
            ))
            .ToListAsync(ct);
    }

    public async Task<IReadOnlyList<CustomerListItem>> ListCustomersAsync(CancellationToken ct = default)
    {
        return await db.Customers
            .AsNoTracking()
            .OrderBy(c => c.Name)
            .Select(c => new CustomerListItem(
                c.PolicyNumber,
                c.Name,
                c.Claims.Count
            ))
            .ToListAsync(ct);
    }
}

public class PartsService(AppDbContext db)
{
    public async Task<PartLookupResponse> LookupAsync(string partCode, CancellationToken ct = default)
    {
        var normalized = partCode.Trim().ToUpperInvariant();
        var part = await db.PartsCatalog.FirstOrDefaultAsync(p => p.PartCode == normalized, ct);

        if (part == null)
        {
            return new PartLookupResponse(false, normalized, "", "", "", 0, "");
        }

        return ToResponse(part);
    }

    public async Task<PartLookupResponse?> ResolveFromQueryAsync(string query, CancellationToken ct = default)
    {
        var q = query.ToLowerInvariant();
        var parts = await db.PartsCatalog.AsNoTracking().ToListAsync(ct);

        PartCatalog? best = null;
        var bestScore = 0;

        foreach (var part in parts)
        {
            var score = 0;
            if (q.Contains(part.Make.ToLowerInvariant())) score += 3;
            if (q.Contains(part.Model.ToLowerInvariant().Split(' ')[0])) score += 3;
            if (q.Contains("bumper") && part.Description.Contains("bumper", StringComparison.OrdinalIgnoreCase)) score += 4;
            if (q.Contains("windshield") && part.Description.Contains("windshield", StringComparison.OrdinalIgnoreCase)) score += 4;
            if (q.Contains("door") && part.Description.Contains("door", StringComparison.OrdinalIgnoreCase)) score += 4;
            if (q.Contains("hood") && part.Description.Contains("hood", StringComparison.OrdinalIgnoreCase)) score += 4;
            if (q.Contains("headlight") && part.Description.Contains("headlight", StringComparison.OrdinalIgnoreCase)) score += 4;
            if (q.Contains("quarter") && part.Description.Contains("quarter", StringComparison.OrdinalIgnoreCase)) score += 3;
            if (q.Contains("mustang") && part.Model.Contains("Mustang", StringComparison.OrdinalIgnoreCase)) score += 5;
            if (q.Contains("porsche") && part.Make.Contains("Porsche", StringComparison.OrdinalIgnoreCase)) score += 5;
            if (q.Contains("versa") && part.Model.Contains("Versa", StringComparison.OrdinalIgnoreCase)) score += 5;
            if (q.Contains("911") && part.Model.Contains("911", StringComparison.OrdinalIgnoreCase)) score += 4;

            if (score > bestScore)
            {
                bestScore = score;
                best = part;
            }
        }

        return bestScore >= 4 ? ToResponse(best!) : null;
    }

    private static PartLookupResponse ToResponse(PartCatalog part) =>
        new(true, part.PartCode, part.Description, part.Make, part.Model, part.AftermarketValue, part.Notes);

    public async Task<IReadOnlyList<PartLookupResponse>> ListAllAsync(CancellationToken ct = default)
    {
        return await db.PartsCatalog
            .AsNoTracking()
            .OrderBy(p => p.Make)
            .ThenBy(p => p.PartCode)
            .Select(p => new PartLookupResponse(true, p.PartCode, p.Description, p.Make, p.Model, p.AftermarketValue, p.Notes))
            .ToListAsync(ct);
    }
}

public class ClaimEvaluationService(RagSearchService rag, ClaimsService claims, PartsService parts)
{
    private static decimal EstimateHighLevelBenchmark(string? query, string? incidentType)
    {
        var q = (query ?? "").ToLowerInvariant();
        var inc = (incidentType ?? "").ToLowerInvariant();

        if (inc.Contains("glass") || q.Contains("windshield") || q.Contains("glass")) return 450;
        if (q.Contains("mirror")) return 380;
        if (q.Contains("bumper") || q.Contains("fender")) return 2500;
        if (q.Contains("door") || q.Contains("quarter")) return 3500;
        if (q.Contains("hood")) return 2900;
        if (q.Contains("headlight")) return 4200;
        if (inc.Contains("theft")) return 8000;
        if (inc.Contains("weather") || q.Contains("hail")) return 2000;
        if (inc.Contains("vandalism")) return 1200;
        return 3000;
    }

    private static ClaimEvaluateResponse BuildEvaluation(
        decimal requested,
        decimal aftermarket,
        bool isHighLevelEstimate,
        string priorSummary,
        PartLookupResponse? partInfo,
        RagSearchResponse? supporting,
        ClaimHistoryResponse? history)
    {
        var overage = requested - aftermarket;
        var variance = aftermarket > 0 ? Math.Round(overage / aftermarket * 100, 1) : 0;
        var benchmarkLabel = isHighLevelEstimate ? "high-level repair estimate" : "aftermarket research";

        string recommendation;
        string decisionSummary;
        decimal? proposed;
        string offerSummary;
        string? denialReason;

        if (requested <= aftermarket * 1.15m)
        {
            recommendation = "approve";
            decisionSummary = "CLAIM APPROVED — within approved benchmark range.";
            proposed = requested;
            offerSummary = $"Based on {benchmarkLabel}, the benchmark is ${aftermarket:N0}. Your request of ${requested:N0} is within range and can be approved.";
            denialReason = null;
        }
        else if (overage >= 10000 || requested > aftermarket * 2m)
        {
            recommendation = "deny";
            decisionSummary = "CLAIM DENIED — requested amount far exceeds benchmark.";
            proposed = aftermarket;
            offerSummary =
                $"Based on {benchmarkLabel}, the approved benchmark is **${aftermarket:N0}**. " +
                $"You are requesting **${requested:N0}**. **Your claim at that amount is denied.** " +
                $"The maximum we can offer is **${aftermarket:N0}**.";
            denialReason = offerSummary;
        }
        else
        {
            recommendation = "counter_offer";
            decisionSummary = "COUNTER-OFFER — requested amount exceeds benchmark.";
            proposed = aftermarket;
            offerSummary =
                $"Based on {benchmarkLabel}, the benchmark is **${aftermarket:N0}**. " +
                $"We cannot approve **${requested:N0}**, but we can offer **${aftermarket:N0}**.";
            denialReason = null;
        }

        if (isHighLevelEstimate)
            offerSummary += " (High-level estimate — no exact part code matched; adjuster may refine with part catalog.)";

        return new ClaimEvaluateResponse(
            recommendation,
            decisionSummary,
            proposed,
            requested,
            aftermarket,
            variance,
            offerSummary,
            denialReason,
            priorSummary,
            partInfo,
            supporting,
            history
        );
    }

    public async Task<ClaimEvaluateResponse> EvaluateAsync(ClaimEvaluateRequest request, CancellationToken ct = default)
    {
        ClaimHistoryResponse? history = null;
        if (!string.IsNullOrWhiteSpace(request.PolicyNumber))
        {
            try
            {
                history = await claims.GetHistoryAsync(request.PolicyNumber, ct);
            }
            catch
            {
                history = null;
            }
        }

        PartLookupResponse? partInfo = null;
        try
        {
            if (!string.IsNullOrWhiteSpace(request.PartCode))
                partInfo = await parts.LookupAsync(request.PartCode, ct);
            else if (!string.IsNullOrWhiteSpace(request.Query))
                partInfo = await parts.ResolveFromQueryAsync(request.Query, ct);
        }
        catch
        {
            partInfo = null;
        }

        var query = request.Query ?? BuildDefaultQuery(request, partInfo);

        RagSearchResponse? supporting = null;
        if (!string.IsNullOrWhiteSpace(query))
        {
            try
            {
                supporting = await rag.SearchAsync(query, 5, ct);
            }
            catch
            {
                supporting = new RagSearchResponse(false, 0, []);
            }
        }

        var priorSummary = history switch
        {
            null => "No policy number provided.",
            { Found: false } => $"No customer record found for policy {history.PolicyNumber}. This appears to be a new customer with no prior claims on file.",
            { PriorClaimCount: 0 } => $"{history.CustomerName} ({history.PolicyNumber}) has no prior claims on file.",
            _ => $"{history.CustomerName} ({history.PolicyNumber}) has {history.PriorClaimCount} prior claim(s). Total amount paid by company: ${history.TotalAmountPaid:N2}."
        };

        if (request.ClaimAmountRequested is null or <= 0)
        {
            return new ClaimEvaluateResponse(
                "review",
                "PENDING REVIEW — enter the claim amount to evaluate.",
                null,
                request.ClaimAmountRequested ?? 0,
                partInfo?.AftermarketValue ?? 0,
                0,
                "Provide the amount being requested. Part code and damage details are optional but improve accuracy.",
                null,
                priorSummary,
                partInfo,
                supporting,
                history
            );
        }

        var requested = request.ClaimAmountRequested.Value;

        if (partInfo is { Found: true })
        {
            return BuildEvaluation(requested, partInfo.AftermarketValue, false, priorSummary, partInfo, supporting, history);
        }

        var combined = $"{request.IncidentType} {request.Query}".Trim();
        var highLevel = EstimateHighLevelBenchmark(combined, request.IncidentType);
        return BuildEvaluation(requested, highLevel, true, priorSummary, null, supporting, history);
    }

    private static string BuildDefaultQuery(ClaimEvaluateRequest request, PartLookupResponse? part)
    {
        if (part is { Found: true })
            return $"{part.Make} {part.Model} {part.Description} claim denial aftermarket repair estimate adjuster guidelines";
        return "auto insurance claim denial repair estimate aftermarket parts pricing";
    }
}

public class RelevantInformationService(
    RagSearchService rag,
    ClaimsService claims,
    PartsService parts,
    ClaimEvaluationService evaluation,
    ILogger<RelevantInformationService> logger)
{
    public async Task<RelevantInformationResponse> GetAsync(RelevantInformationRequest request, CancellationToken ct = default)
    {
        var warnings = new List<string>();

        ClaimHistoryResponse? history = null;
        if (!string.IsNullOrWhiteSpace(request.PolicyNumber))
        {
            try
            {
                history = await claims.GetHistoryAsync(request.PolicyNumber, ct);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Claim history lookup failed for {Policy}", request.PolicyNumber);
                warnings.Add("Claim history database lookup failed — check DATABASE_URL and PostgreSQL.");
            }
        }

        RagSearchResponse ragResults;
        try
        {
            ragResults = await rag.SearchAsync(request.Query, 5, ct);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "RAG search failed for query");
            warnings.Add("Document search unavailable — set OPENROUTER_API_KEY for embeddings.");
            ragResults = new RagSearchResponse(false, 0, []);
        }

        PartLookupResponse? partInfo = null;
        try
        {
            if (!string.IsNullOrWhiteSpace(request.PartCode))
                partInfo = await parts.LookupAsync(request.PartCode, ct);
            else if (!string.IsNullOrWhiteSpace(request.Query))
                partInfo = await parts.ResolveFromQueryAsync(request.Query, ct);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Parts lookup failed");
            warnings.Add("Parts catalog lookup failed — check DATABASE_URL.");
        }

        ClaimEvaluateResponse? eval = null;
        if (request.ClaimAmountRequested.HasValue || partInfo is { Found: true })
        {
            try
            {
                eval = await evaluation.EvaluateAsync(new ClaimEvaluateRequest(
                    request.PolicyNumber,
                    request.PartCode,
                    request.ClaimAmountRequested,
                    request.Query,
                    null
                ), ct);
            }
            catch (Exception ex)
            {
                logger.LogWarning(ex, "Claim evaluation failed");
                warnings.Add("Claim evaluation could not complete — database or configuration issue.");
            }
        }

        return new RelevantInformationResponse(ragResults, history, partInfo, eval, warnings);
    }
}
