# Installs prebuilt pgvector for PostgreSQL 17 on Windows (requires Administrator).
# Usage (run PowerShell as Administrator):
#   .\scripts\install-pgvector.ps1 -Password "your_postgres_password"
param(
    [Parameter(Mandatory = $false)]
    [string]$Password
)

$ErrorActionPreference = "Stop"
$pg = "C:\Program Files\PostgreSQL\17"
if (-not (Test-Path $pg)) {
    throw "PostgreSQL 17 not found at $pg"
}

$tmp = Join-Path $env:TEMP "pgvector-install"
New-Item -ItemType Directory -Force -Path $tmp | Out-Null
$zip = Join-Path $tmp "vector-pg17.zip"
$url = "https://github.com/andreiramani/pgvector_pgsql_windows/releases/download/0.8.2_17.6/vector.v0.8.2-pg17.zip"

if (-not (Test-Path (Join-Path $tmp "lib\vector.dll"))) {
    Write-Host "Downloading pgvector for PostgreSQL 17..."
    Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing
    Expand-Archive -Path $zip -DestinationPath $tmp -Force
}

Write-Host "Copying to $pg ..."
Copy-Item (Join-Path $tmp "lib\vector.dll") (Join-Path $pg "lib\vector.dll") -Force
Copy-Item (Join-Path $tmp "share\extension\*") (Join-Path $pg "share\extension\") -Force
$incDest = Join-Path $pg "include\server\extension\vector"
New-Item -ItemType Directory -Force -Path $incDest | Out-Null
Copy-Item (Join-Path $tmp "include\server\extension\vector\*") $incDest -Force

if (-not $Password) {
    $secure = Read-Host "PostgreSQL password for user postgres" -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try { $Password = [Runtime.InteropServices.Marshal]::PtrToStringAuto($ptr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}

$env:PGPASSWORD = $Password
Write-Host "Enabling extension in auto_claim_rag..."
& "$pg\bin\psql.exe" -U postgres -h localhost -d auto_claim_rag -c "CREATE EXTENSION IF NOT EXISTS vector;"

Write-Host "pgvector installed. Restart npm start."
