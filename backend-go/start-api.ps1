# start-api.ps1
# Builds and starts the FlowState Go API server.
#
# Uses DATABASE_URL when set; otherwise expects PostgreSQL on localhost:5432 with a
# "flowstate" database (see README "Running locally").

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

if (-not $env:DATABASE_URL) {
    Write-Host "DATABASE_URL is not set; checking for PostgreSQL on localhost:5432..." -ForegroundColor Cyan
    $pgRunning = (Test-NetConnection -ComputerName 127.0.0.1 -Port 5432 -WarningAction SilentlyContinue).TcpTestSucceeded
    if (-not $pgRunning) {
        Write-Host "PostgreSQL is not reachable on localhost:5432." -ForegroundColor Red
        Write-Host "Start your local PostgreSQL service, or set DATABASE_URL, for example:" -ForegroundColor Yellow
        Write-Host '  $env:DATABASE_URL = "postgres://postgres:postgres@localhost:5432/flowstate?sslmode=disable"' -ForegroundColor Yellow
        Write-Host "Then apply the migrations in db/migrations (see README) and run this script again." -ForegroundColor Yellow
        exit 1
    }
    Write-Host "PostgreSQL is reachable." -ForegroundColor Green
}

Write-Host "Building FlowState API..." -ForegroundColor Cyan
go build -o api.exe ./cmd/api
if ($LASTEXITCODE -ne 0) {
    Write-Host "Build failed." -ForegroundColor Red
    exit 1
}

$port = if ($env:PORT) { $env:PORT } else { "8080" }
Write-Host "Starting FlowState API on http://localhost:$port ..." -ForegroundColor Green
Write-Host "Press Ctrl+C to stop." -ForegroundColor DarkGray
.\api.exe
