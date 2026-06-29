namespace RagApi.Models;

public class Claim
{
    public Guid Id { get; set; }
    public Guid CustomerId { get; set; }
    public Customer Customer { get; set; } = null!;
    public string IncidentType { get; set; } = string.Empty;
    public int? VehicleYear { get; set; }
    public string VehicleMake { get; set; } = string.Empty;
    public string VehicleModel { get; set; } = string.Empty;
    public string DamagedPart { get; set; } = string.Empty;
    public decimal ClaimAmountRequested { get; set; }
    public decimal AmountPaid { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime ClaimDate { get; set; }
}
