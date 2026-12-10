#requires -Version 5.1
$ErrorActionPreference = 'Stop'
$root = 'D:\ARMADA_SYSTEM\ArmadaCMS'
$node = Join-Path $root 'runtime\node-v26.14.0\node.exe'
$cli = Join-Path $root 'current\dist\cli\create-admin.js'

$email = (Read-Host 'Email admin (contoh: admin@armada.co.id)').Trim()
$securePassword = Read-Host 'Password BARU minimal 12 karakter (input disembunyikan)' -AsSecureString
$credential = [PSCredential]::new($email, $securePassword)
$plainPassword = $credential.GetNetworkCredential().Password
try {
  if ($plainPassword.Length -lt 12) { throw 'Password kurang dari 12 karakter.' }
  & $node $cli $email $plainPassword
  if ($LASTEXITCODE -ne 0) { throw "Pembuatan admin gagal (exit $LASTEXITCODE)." }
} finally {
  $plainPassword = $null
  $credential = $null
  $securePassword = $null
}
