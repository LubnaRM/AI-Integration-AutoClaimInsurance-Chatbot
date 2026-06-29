namespace RagApi.Models;

public class PartCatalog
{
    public Guid Id { get; set; }
    public string PartCode { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public string Make { get; set; } = string.Empty;
    public string Model { get; set; } = string.Empty;
    public int? YearFrom { get; set; }
    public int? YearTo { get; set; }
    public decimal AftermarketValue { get; set; }
    public string Notes { get; set; } = string.Empty;
}
