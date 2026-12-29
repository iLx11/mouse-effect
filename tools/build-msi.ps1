param([string]$Wix)
$ErrorActionPreference='Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
  if (!$Wix) {
    $candidates = @("$env:LOCALAPPDATA\tauri\WixTools314")
    if ($env:WIX) {
      $candidates += $env:WIX
      $candidates += (Join-Path $env:WIX 'bin')
    }
    if (${env:ProgramFiles(x86)}) {
      $candidates += (Join-Path ${env:ProgramFiles(x86)} 'WiX Toolset v3.14\bin')
    }
    $candle = Get-Command candle.exe -ErrorAction SilentlyContinue
    if ($candle) { $candidates += (Split-Path -Parent $candle.Source) }
    $Wix = $candidates | Where-Object {
      (Test-Path -LiteralPath (Join-Path $_ 'candle.exe')) -and
      (Test-Path -LiteralPath (Join-Path $_ 'light.exe'))
    } | Select-Object -First 1
  }
  if (!(Test-Path -LiteralPath "$Wix\candle.exe") -or !(Test-Path -LiteralPath "$Wix\light.exe")) {
    throw 'WiX 3.14 was not found. Install it, add its bin folder to PATH, or pass -Wix with the tool directory.'
  }
  $version = (Get-Content -Raw src-tauri/tauri.conf.json | ConvertFrom-Json).version
  $output = '.temp\windows-x64'
  New-Item -Force -ItemType Directory $output | Out-Null
  Copy-Item -LiteralPath 'src-tauri/target/release/flux-trails.exe' -Destination "$output\Flux-Trails.exe"
  & "$Wix\candle.exe" -nologo -sw -arch x64 "-dAppVersion=$version" "-dOutputDir=$output" -out .temp\installer.wixobj tools\installer.wxs
  if($LASTEXITCODE){throw 'MSI compilation failed'}
  & "$Wix\light.exe" -nologo -sw -spdb -out "$output\Flux-Trails-x64.msi" .temp\installer.wixobj
  if($LASTEXITCODE){throw 'MSI linking failed'}
} finally {Pop-Location}
