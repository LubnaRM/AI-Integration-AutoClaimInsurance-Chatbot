# One-time PostgreSQL setup for the claims RAG app.
# Usage:
#   .\scripts\setup-postgres.ps1 -Password "your_postgres_password"
#   .\scripts\setup-postgres.ps1   # prompts securely for password
param(
    [Parameter(Mandatory = $false)]
    [string]$Password
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)

if (-not $Password) {
    $secure = Read-Host "Enter your PostgreSQL password for user 'postgres'" -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try {
        $Password = [Runtime.InteropServices.Marshal]::PtrToStringAuto($ptr)
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    }
}

if ([string]::IsNullOrWhiteSpace($Password)) {
    throw "Password is required."
}
$psql = "C:\Program Files\PostgreSQL\17\bin\psql.exe"
if (-not (Test-Path $psql)) {
    $found = Get-ChildItem "C:\Program Files\PostgreSQL" -Recurse -Filter psql.exe -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($found) { $psql = $found.FullName } else { throw "psql.exe not found. Install PostgreSQL or add psql to PATH." }
}

$env:PGPASSWORD = $Password
Write-Host "Testing PostgreSQL connection..."
& $psql -U postgres -h localhost -p 5432 -d postgres -c "SELECT 1 AS ok;" | Out-Null
if ($LASTEXITCODE -ne 0) {
    throw "Could not connect to PostgreSQL. Check that the service is running and the password is correct."
}

Write-Host "Creating database auto_claim_rag (if missing)..."
& $psql -U postgres -h localhost -p 5432 -d postgres -c "CREATE DATABASE auto_claim_rag;" 2>$null
& $psql -U postgres -h localhost -p 5432 -d auto_claim_rag -c "CREATE EXTENSION IF NOT EXISTS vector;" 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "WARNING: pgvector extension is not installed yet."
    Write-Host "Claims will not persist until pgvector is installed."
    Write-Host "Run PowerShell AS ADMINISTRATOR, then:"
    Write-Host "  .\scripts\install-pgvector.ps1"
    Write-Host ""
}

$conn = "Host=localhost;Port=5432;Database=auto_claim_rag;Username=postgres;Password=$Password"
$localJson = Join-Path $root "rag-api\appsettings.Local.json"
@{
    DATABASE_URL = $conn
} | ConvertTo-Json | Set-Content -Path $localJson -Encoding UTF8

Write-Host ""
Write-Host "Wrote $localJson"
Write-Host ""
Write-Host "Also set for this PowerShell session before npm start:"
Write-Host "  `$env:DATABASE_URL = `"$conn`""
Write-Host ""
Write-Host "Then restart: npm start"
