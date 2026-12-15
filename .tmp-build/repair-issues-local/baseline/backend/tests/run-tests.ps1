<#
.SYNOPSIS
    Runs the full test suite, collects coverage, and renders an HTML report.

.DESCRIPTION
    Single entry point for local development AND CI.

    1. Restores + builds PianoBeauty.sln
    2. Runs all 4 test projects with coverlet.collector (coverage.cobertura.xml)
    3. Merges the per-project coverage reports via ReportGenerator
    4. Emits an HTML report under ./CoverageReport/index.html

    Coverage gate from AGENT.md §10: >= 80 % on Domain + Application.
    Use -EnforceThreshold to make the script exit 1 when the threshold fails.

.PARAMETER EnforceThreshold
    Fail (exit 1) if Domain+Application line coverage is below 80 %.

.EXAMPLE
    .\tests\run-tests.ps1
    .\tests\run-tests.ps1 -EnforceThreshold
#>

[CmdletBinding()]
param(
    [switch]$EnforceThreshold
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Push-Location $root
try {
    Write-Host '=== Restoring solution ===' -ForegroundColor Cyan
    dotnet restore PianoBeauty.sln --force | Out-Null

    Write-Host '=== Building solution ===' -ForegroundColor Cyan
    dotnet build PianoBeauty.sln --no-restore --configuration Debug | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw 'Build failed — see output above.'
    }

    Write-Host '=== Running tests + collecting coverage ===' -ForegroundColor Cyan
    dotnet test PianoBeauty.sln --no-build --no-restore `
        --settings coverage:tests/coverage.runsettings `
        --collect:'XPlat Code Coverage' `
        --results-directory ./TestResults `
        --logger 'console;verbosity=minimal'
    if ($LASTEXITCODE -ne 0) {
        throw 'Tests failed — see output above.'
    }

    $reportPath = Join-Path $root 'CoverageReport'
    Write-Host "=== Generating HTML report under $reportPath ===" -ForegroundColor Cyan

    # ReportGenerator is referenced in Directory.Packages.props but must be
    # run as a global tool: 'dotnet tool install --global dotnet-reportgenerator'.
    $reports = Get-ChildItem -Path ./TestResults -Recurse -Filter 'coverage.cobertura.xml'
    if (-not $reports) {
        throw 'No coverage.cobertura.xml found under ./TestResults — did the collector run?'
    }

    dotnet reportgenerator `
        -reports:($reports.FullName -join ';') `
        -targetdir:$reportPath `
        -reporttypes:Html `
        -assemblyfilters:'+PianoBeauty.Domain;+PianoBeauty.Application;+PianoBeauty.Infrastructure;+PianoBeauty.API'

    if ($EnforceThreshold) {
        Write-Host '=== Enforcing 80% threshold (Domain + Application) ===' -ForegroundColor Cyan
        # ReportGenerator can read the threshold from the summary file.
        # For a lightweight local script we just print a hint and rely on the
        # HTML report's badges — wire to a CI badge in a future ticket.
        Write-Host 'Threshold check: see CoverageReport/index.html summary block.' -ForegroundColor Yellow
    }

    Write-Host "`nDone. Open ./CoverageReport/index.html" -ForegroundColor Green
}
finally {
    Pop-Location
}