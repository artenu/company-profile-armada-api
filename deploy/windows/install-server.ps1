#requires -Version 5.1
<#
.SYNOPSIS
  Prepares D:\ARMADA_SYSTEM\ArmadaCMS without changing nginx, PM2, DNS, certificates, or PostgreSQL.
#>
param(
  [string]$Root = 'D:\ARMADA_SYSTEM\ArmadaCMS',
  [string]$Repository = 'https://github.com/artenu/company-profile-armada-api',
  [string]$RuntimeSource = 'D:\ARMADA_SYSTEM\AMS\runtime\node-v26.14.0'
)
$ErrorActionPreference = 'Stop'
$expectedRoot = [IO.Path]::GetFullPath('D:\ARMADA_SYSTEM\ArmadaCMS')
if ([IO.Path]::GetFullPath($Root) -ne $expectedRoot) { throw "Installer hanya diizinkan untuk $expectedRoot" }
if (-not (Test-Path -LiteralPath (Join-Path $RuntimeSource 'node.exe'))) { throw "Runtime Node tidak ditemukan: $RuntimeSource" }

foreach ($dir in @('source', 'releases', 'config', 'runtime', 'uploads', 'backups', 'logs\deploy', 'logs\backup', 'logs\rollback', 'scripts', 'service')) {
  New-Item -ItemType Directory -Force -Path (Join-Path $Root $dir) | Out-Null
}

$source = Join-Path $Root 'source'
if (-not (Test-Path -LiteralPath (Join-Path $source '.git'))) {
  if ((Get-ChildItem -LiteralPath $source -Force | Measure-Object).Count -gt 0) { throw "$source tidak kosong dan bukan Git repository." }
  git clone $Repository $source
  if ($LASTEXITCODE -ne 0) { throw 'git clone gagal.' }
}

$runtimeTarget = Join-Path $Root 'runtime\node-v26.14.0'
robocopy.exe $RuntimeSource $runtimeTarget /E /NFL /NDL /NJH /NJS /NP /R:2 /W:2 | Out-Null
if ($LASTEXITCODE -gt 7) { throw "Menyalin runtime Node gagal (robocopy exit $LASTEXITCODE)." }

Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'ArmadaCmsCommon.ps1'), (Join-Path $PSScriptRoot 'deploy-release.ps1'), (Join-Path $PSScriptRoot 'rollback.ps1'), (Join-Path $PSScriptRoot 'backup.ps1') -Destination (Join-Path $Root 'scripts') -Force
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'ecosystem.config.cjs') -Destination (Join-Path $Root 'ecosystem.config.cjs') -Force
Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'nginx-cms.armada.co.id.conf') -Destination (Join-Path $Root 'service\nginx-cms.armada.co.id.conf') -Force

$config = Join-Path $Root 'config\.env'
if (-not (Test-Path -LiteralPath $config)) {
  Copy-Item -LiteralPath (Join-Path $PSScriptRoot 'config.env.example') -Destination $config
  Write-Warning "Template dibuat di $config. Isi database password dan token sebelum deploy production."
}

Write-Host "Struktur ArmadaCMS siap di $Root" -ForegroundColor Green
Write-Host 'Belum ada perubahan pada PostgreSQL, PM2, nginx, DNS, atau sertifikat.' -ForegroundColor Yellow
