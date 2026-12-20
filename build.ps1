#Requires -Version 5.1
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$SrcDir = Join-Path $ScriptDir 'src'
$DistDir = Join-Path $ScriptDir 'dist'
$InputPath = Join-Path $SrcDir 'index.html'
$OutputPath = Join-Path $DistDir 'eval-stig-answer.html'
$ChecksumPath = "$OutputPath.sha256"

if (-not (Test-Path -LiteralPath $DistDir)) {
  New-Item -ItemType Directory -Path $DistDir | Out-Null
}

function Get-Sha256Base64([byte[]]$Bytes) {
  $sha = [System.Security.Cryptography.SHA256]::Create()
  try {
    return [Convert]::ToBase64String($sha.ComputeHash($Bytes))
  } finally {
    $sha.Dispose()
  }
}

function Get-Sha256Hex([string]$FilePath) {
  $sha = [System.Security.Cryptography.SHA256]::Create()
  $stream = [System.IO.File]::OpenRead($FilePath)
  try {
    $hashBytes = $sha.ComputeHash($stream)
    return ($hashBytes | ForEach-Object { $_.ToString('x2') }) -join ''
  } finally {
    $stream.Dispose()
    $sha.Dispose()
  }
}

function Read-NormalizedUtf8([string]$FilePath) {
  $raw = [System.IO.File]::ReadAllText($FilePath, [System.Text.UTF8Encoding]::new($false))
  return $raw.Replace("`r`n", "`n").Replace("`r", "`n")
}

Write-Host "Building $OutputPath..."

$utf8NoBom = [System.Text.UTF8Encoding]::new($false)
$cssPattern = '<link\s[^>]*rel="stylesheet"[^>]*href="([^"]+)"'
$jsPattern = '<script\s+src="([^"]+)"'

$styleHashes = New-Object System.Collections.Generic.List[string]
$scriptHashes = New-Object System.Collections.Generic.List[string]
$bodyLines = New-Object System.Collections.Generic.List[string]

$inputContent = Read-NormalizedUtf8 $InputPath
$lines = $inputContent -split "`n", -1
# Avoid emitting an extra blank line for a trailing newline
if ($lines.Count -gt 0 -and $lines[$lines.Count - 1] -eq '') {
  $lines = $lines[0..($lines.Count - 2)]
}

foreach ($line in $lines) {
  if ($line -match $cssPattern) {
    $filename = $Matches[1]
    $filepath = Join-Path $SrcDir $filename
    if (-not (Test-Path -LiteralPath $filepath)) {
      throw "Missing CSS file: $filepath"
    }
    Write-Host "  Inlining CSS: $filename"
    $cssContent = Read-NormalizedUtf8 $filepath
    if ($cssContent -match '(?i)</style(?:\s|>|/|$)') {
      throw "CSS file contains closing </style> tag: $filepath"
    }
    $block = "`n" + $cssContent + "`n"
    $hash = Get-Sha256Base64 ($utf8NoBom.GetBytes($block))
    $styleHashes.Add("'sha256-$hash'")
    $bodyLines.Add("<style>$block</style>")
  } elseif ($line -match $jsPattern) {
    $filename = $Matches[1]
    $filepath = Join-Path $SrcDir $filename
    if (-not (Test-Path -LiteralPath $filepath)) {
      throw "Missing JS file: $filepath"
    }
    Write-Host "  Inlining JS: $filename"
    $jsContent = Read-NormalizedUtf8 $filepath
    if ($jsContent -match '(?i)</script(?:\s|>|/|$)') {
      throw "JS file contains closing </script> tag: $filepath"
    }
    $block = "`n" + $jsContent + "`n"
    $hash = Get-Sha256Base64 ($utf8NoBom.GetBytes($block))
    $scriptHashes.Add("'sha256-$hash'")
    $bodyLines.Add("<script>$block</script>")
  } else {
    $bodyLines.Add($line)
  }
}

$csp = "default-src 'none'; connect-src 'none'; img-src data:; font-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; style-src $($styleHashes -join ' '); script-src $($scriptHashes -join ' ')"

$outputLines = New-Object System.Collections.Generic.List[string]
$cspInjected = $false
foreach ($line in $bodyLines) {
  $outputLines.Add($line)
  if (-not $cspInjected -and $line.Contains('<meta charset="UTF-8">')) {
    $outputLines.Add("  <meta http-equiv=""Content-Security-Policy"" content=""$csp"">")
    $cspInjected = $true
  }
}

if (-not $cspInjected) {
  throw 'Could not find charset meta tag to inject CSP'
}

$finalContent = ($outputLines -join "`n") + "`n"
$tmpOutput = Join-Path $DistDir ('.eval-stig-answer.' + [System.Guid]::NewGuid().ToString('N') + '.tmp')
try {
  [System.IO.File]::WriteAllText($tmpOutput, $finalContent, $utf8NoBom)
  Move-Item -LiteralPath $tmpOutput -Destination $OutputPath -Force
} finally {
  if (Test-Path -LiteralPath $tmpOutput) {
    Remove-Item -LiteralPath $tmpOutput -Force
  }
}

$hex = Get-Sha256Hex $OutputPath
$outputName = Split-Path -Leaf $OutputPath
[System.IO.File]::WriteAllText($ChecksumPath, "$hex  $outputName`n", $utf8NoBom)

$size = (Get-Item -LiteralPath $OutputPath).Length
Write-Host "Done. Output: $OutputPath ($size bytes)"
Write-Host "Checksum: $ChecksumPath"
