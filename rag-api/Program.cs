using Microsoft.EntityFrameworkCore;
using RagApi.Data;
using RagApi.Services;

var builder = WebApplication.CreateBuilder(args);
builder.Configuration.AddJsonFile("appsettings.Local.json", optional: true, reloadOnChange: true);
LoadEnvFile(Path.Combine(builder.Environment.ContentRootPath, "..", ".env.local"));

var connectionString = ResolveConnectionString(builder.Configuration);
Console.WriteLine($"Database target: {MaskConnectionString(connectionString)}");

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(connectionString, o => o.UseVector()));

builder.Services.AddHttpClient("OpenRouter");
builder.Services.AddScoped<IEmbeddingService, OpenRouterEmbeddingService>();
builder.Services.AddScoped<DocumentIngestionService>();
builder.Services.AddScoped<RagSearchService>();
builder.Services.AddScoped<ClaimsService>();
builder.Services.AddScoped<PartsService>();
builder.Services.AddScoped<ClaimEvaluationService>();
builder.Services.AddScoped<RelevantInformationService>();
builder.Services.AddScoped<DatabaseSeedService>();

builder.Services.AddControllers();
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());
});

var app = builder.Build();

app.UseCors();
app.MapControllers();

using (var scope = app.Services.CreateScope())
{
    var seed = scope.ServiceProvider.GetRequiredService<DatabaseSeedService>();
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    try
    {
        if (await db.Database.CanConnectAsync())
        {
            await seed.SeedAsync();
            Console.WriteLine("PostgreSQL connected and seed ensured.");
        }
        else
        {
            Console.WriteLine("WARNING: Cannot connect to PostgreSQL. Run scripts/setup-postgres.ps1 with your password.");
        }
    }
    catch (Exception ex)
    {
        var logger = scope.ServiceProvider.GetRequiredService<ILogger<Program>>();
        logger.LogWarning(ex, "Database seed skipped — run scripts/setup-postgres.ps1 -Password \"YOUR_PASSWORD\"");
        Console.WriteLine($"WARNING: Database error: {ex.Message.Split('\n')[0]}");
    }
}

app.Run();

static string ResolveConnectionString(IConfiguration config)
{
    var url = config["DATABASE_URL"] ?? Environment.GetEnvironmentVariable("DATABASE_URL");
    if (!string.IsNullOrWhiteSpace(url)) return url;

    var pgPass = Environment.GetEnvironmentVariable("PGPASSWORD");
    if (!string.IsNullOrWhiteSpace(pgPass))
    {
        var host = Environment.GetEnvironmentVariable("PGHOST") ?? "localhost";
        var port = Environment.GetEnvironmentVariable("PGPORT") ?? "5432";
        var user = Environment.GetEnvironmentVariable("PGUSER") ?? "postgres";
        var db = Environment.GetEnvironmentVariable("PGDATABASE") ?? "auto_claim_rag";
        return $"Host={host};Port={port};Database={db};Username={user};Password={pgPass}";
    }

    return "Host=localhost;Port=5432;Database=auto_claim_rag;Username=postgres;Password=postgres";
}

static string MaskConnectionString(string cs) =>
    System.Text.RegularExpressions.Regex.Replace(cs, @"Password=[^;]*", "Password=***");

static void LoadEnvFile(string path)
{
    if (!File.Exists(path)) return;
    foreach (var raw in File.ReadAllLines(path))
    {
        var line = raw.Trim();
        if (line.Length == 0 || line.StartsWith('#')) continue;
        var eq = line.IndexOf('=');
        if (eq <= 0) continue;
        var key = line[..eq].Trim();
        var value = line[(eq + 1)..].Trim().Trim('"');
        if (string.IsNullOrEmpty(Environment.GetEnvironmentVariable(key)))
            Environment.SetEnvironmentVariable(key, value);
    }
}
