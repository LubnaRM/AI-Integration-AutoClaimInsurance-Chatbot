using RagApi.Models;

namespace RagApi.Data;

/// <summary>
/// Comprehensive demo seed: economy → mid-range → luxury vehicles across multiple brands.
/// </summary>
public static class DemoSeedData
{
    public static IReadOnlyList<Customer> Customers { get; } =
    [
        new() { Id = G(1, 1), Name = "Jane Smith", PolicyNumber = "POL-2024-001234" },
        new() { Id = G(1, 2), Name = "Robert Johnson", PolicyNumber = "POL-2024-005678" },
        new() { Id = G(1, 3), Name = "John Doe", PolicyNumber = "POL-2024-009999" },
        new() { Id = G(1, 4), Name = "Sarah Chen", PolicyNumber = "POL-2024-002100" },
        new() { Id = G(1, 5), Name = "Michael Torres", PolicyNumber = "POL-2024-002200" },
        new() { Id = G(1, 6), Name = "Emily Watson", PolicyNumber = "POL-2024-002300" },
        new() { Id = G(1, 7), Name = "David Kim", PolicyNumber = "POL-2024-002400" },
        new() { Id = G(1, 8), Name = "Lisa Nguyen", PolicyNumber = "POL-2024-002500" },
        new() { Id = G(1, 9), Name = "James Miller", PolicyNumber = "POL-2024-002600" },
        new() { Id = G(1, 10), Name = "Maria Santos", PolicyNumber = "POL-2024-002700" },
        new() { Id = G(1, 11), Name = "Tom Harris", PolicyNumber = "POL-2024-002800" },
        new() { Id = G(1, 12), Name = "Ashley Brown", PolicyNumber = "POL-2024-002900" },
        new() { Id = G(1, 13), Name = "Carlos Mendez", PolicyNumber = "POL-2024-003000" },
        new() { Id = G(1, 14), Name = "Priya Patel", PolicyNumber = "POL-2024-003100" },
    ];

    public static IReadOnlyList<Claim> Claims { get; } =
    [
        // Jane Smith — Ford Mustang
        C(G(2, 1), G(1, 1), "collision", 2021, "Ford", "Mustang", "rear bumper", 4500, 4200, "paid", D(2023, 8, 12)),
        C(G(2, 2), G(1, 1), "weather", 2021, "Ford", "Mustang", "windshield", 680, 430, "paid", D(2024, 2, 3)),
        // Robert Johnson — Honda CR-V
        C(G(2, 3), G(1, 2), "collision", 2019, "Honda", "CR-V", "driver door", 3200, 2800, "paid", D(2024, 5, 20)),
        C(G(2, 4), G(1, 2), "vandalism", 2019, "Honda", "CR-V", "side mirror", 420, 380, "paid", D(2023, 11, 2)),
        // Sarah Chen — BMW 3 Series
        C(G(2, 5), G(1, 4), "collision", 2022, "BMW", "330i", "front bumper", 8900, 4100, "paid", D(2024, 1, 15)),
        C(G(2, 6), G(1, 4), "hit-and-run", 2022, "BMW", "330i", "quarter panel", 5200, 4800, "paid", D(2023, 9, 8)),
        // Michael Torres — Porsche 911 (high claim denied historically)
        C(G(2, 7), G(1, 5), "collision", 2023, "Porsche", "911 Carrera", "front bumper", 22000, 8200, "denied_partial", D(2024, 3, 22)),
        C(G(2, 8), G(1, 5), "collision", 2023, "Porsche", "911 Carrera", "headlight assembly", 4500, 4200, "paid", D(2023, 6, 10)),
        // Emily Watson — Mercedes
        C(G(2, 9), G(1, 6), "collision", 2022, "Mercedes-Benz", "C300", "front bumper", 12000, 4700, "denied_partial", D(2024, 4, 5)),
        // David Kim — Audi
        C(G(2, 10), G(1, 7), "collision", 2021, "Audi", "A4", "rear bumper", 6800, 3700, "paid", D(2024, 6, 18)),
        // Lisa Nguyen — Lexus
        C(G(2, 11), G(1, 8), "weather", 2023, "Lexus", "ES 350", "hood", 3100, 2900, "paid", D(2024, 7, 1)),
        // James Miller — Chevy Malibu (mid)
        C(G(2, 12), G(1, 9), "collision", 2020, "Chevrolet", "Malibu", "front bumper", 2400, 1750, "paid", D(2024, 8, 9)),
        // Maria Santos — Nissan Versa (economy)
        C(G(2, 13), G(1, 10), "collision", 2018, "Nissan", "Versa", "front bumper", 1800, 920, "paid", D(2023, 12, 14)),
        // Tom Harris — Kia Rio (economy)
        C(G(2, 14), G(1, 11), "collision", 2019, "Kia", "Rio", "rear bumper", 1500, 850, "paid", D(2024, 2, 28)),
        // Carlos Mendez — Toyota Camry (mid)
        C(G(2, 15), G(1, 13), "collision", 2022, "Toyota", "Camry", "front bumper", 3500, 2100, "paid", D(2024, 9, 12)),
        // Priya Patel — Hyundai Accent (economy, glass)
        C(G(2, 16), G(1, 14), "weather", 2020, "Hyundai", "Accent", "windshield", 520, 480, "paid", D(2024, 10, 3)),
    ];

    public static IReadOnlyList<PartCatalog> Parts { get; } =
    [
        // Economy
        P(G(3, 1), "NV-FB-2018", "Front bumper — aftermarket (Nissan Versa 2015-2019)", "Nissan", "Versa", 2015, 2019, 950),
        P(G(3, 2), "KR-RB-2019", "Rear bumper — aftermarket (Kia Rio 2018-2020)", "Kia", "Rio", 2018, 2020, 875),
        P(G(3, 3), "HY-FB-2020", "Front bumper — aftermarket (Hyundai Accent 2018-2022)", "Hyundai", "Accent", 2018, 2022, 825),
        P(G(3, 4), "HY-WB-2020", "Windshield — aftermarket (Hyundai Accent 2018-2022)", "Hyundai", "Accent", 2018, 2022, 380),
        P(G(3, 5), "CH-SP-FB-2019", "Front bumper — aftermarket (Chevy Spark 2016-2022)", "Chevrolet", "Spark", 2016, 2022, 720),
        // Mid-range
        P(G(3, 10), "FD-MU-FB-2021", "Front bumper — aftermarket (Ford Mustang 2021-2023)", "Ford", "Mustang", 2021, 2023, 3200),
        P(G(3, 11), "FD-MU-RB-2021", "Rear bumper — aftermarket (Ford Mustang 2021-2023)", "Ford", "Mustang", 2021, 2023, 2800),
        P(G(3, 12), "HN-CRV-DR-2019", "Driver door shell — aftermarket (Honda CR-V 2017-2022)", "Honda", "CR-V", 2017, 2022, 1100),
        P(G(3, 13), "TY-CAM-FB-2022", "Front bumper — aftermarket (Toyota Camry 2018-2024)", "Toyota", "Camry", 2018, 2024, 2100),
        P(G(3, 14), "TY-WB-2021", "Windshield — aftermarket (Toyota Camry 2018-2024)", "Toyota", "Camry", 2018, 2024, 450),
        P(G(3, 15), "CH-MAL-FB-2020", "Front bumper — aftermarket (Chevy Malibu 2019-2023)", "Chevrolet", "Malibu", 2019, 2023, 1800),
        P(G(3, 16), "FD-F150-FB-2021", "Front bumper — aftermarket (Ford F-150 2021-2023)", "Ford", "F-150", 2021, 2023, 2400),
        // Luxury
        P(G(3, 20), "BM-330-FB-2022", "Front bumper — aftermarket (BMW 330i 2019-2023)", "BMW", "330i", 2019, 2023, 4200),
        P(G(3, 21), "BM-330-QP-2022", "Quarter panel — aftermarket (BMW 330i 2019-2023)", "BMW", "330i", 2019, 2023, 4800),
        P(G(3, 22), "PR-911-FB-2023", "Front bumper — aftermarket (Porsche 911 2019-2024)", "Porsche", "911", 2019, 2024, 8500),
        P(G(3, 23), "PR-911-HL-2023", "Headlight assembly — aftermarket (Porsche 911 2019-2024)", "Porsche", "911", 2019, 2024, 4200),
        P(G(3, 24), "MB-C300-FB-2022", "Front bumper — aftermarket (Mercedes C300 2022-2024)", "Mercedes-Benz", "C300", 2022, 2024, 4800),
        P(G(3, 25), "AU-A4-FB-2021", "Front bumper — aftermarket (Audi A4 2020-2024)", "Audi", "A4", 2020, 2024, 3900),
        P(G(3, 26), "AU-A4-RB-2021", "Rear bumper — aftermarket (Audi A4 2020-2024)", "Audi", "A4", 2020, 2024, 3600),
        P(G(3, 27), "LX-ES-FB-2023", "Front bumper — aftermarket (Lexus ES 350 2019-2024)", "Lexus", "ES 350", 2019, 2024, 3600),
        P(G(3, 28), "LX-ES-HD-2023", "Hood panel — aftermarket (Lexus ES 350 2019-2024)", "Lexus", "ES 350", 2019, 2024, 2900),
        // Legacy codes (backward compatible)
        P(G(3, 30), "MB-FB-2021", "Front bumper assembly — aftermarket (Ford Mustang 2021-2023)", "Ford", "Mustang", 2021, 2023, 3200),
        P(G(3, 31), "MB-RB-2021", "Rear bumper assembly — aftermarket (Ford Mustang 2021-2023)", "Ford", "Mustang", 2021, 2023, 2800),
    ];

    private static Guid G(int series, int n) =>
        Guid.Parse($"{series:D8}-1111-1111-1111-{n:D12}");

    private static DateTime D(int y, int m, int d) => new(y, m, d, 0, 0, 0, DateTimeKind.Utc);

    private static Claim C(Guid id, Guid customerId, string incident, int year, string make, string model,
        string part, decimal requested, decimal paid, string status, DateTime date) => new()
    {
        Id = id, CustomerId = customerId, IncidentType = incident,
        VehicleYear = year, VehicleMake = make, VehicleModel = model,
        DamagedPart = part, ClaimAmountRequested = requested, AmountPaid = paid,
        Status = status, ClaimDate = date,
    };

    private static PartCatalog P(Guid id, string code, string desc, string make, string model,
        int yearFrom, int yearTo, decimal value) => new()
    {
        Id = id, PartCode = code, Description = desc, Make = make, Model = model,
        YearFrom = yearFrom, YearTo = yearTo, AftermarketValue = value,
        Notes = "CAPA-certified aftermarket per company parts catalog.",
    };
}
