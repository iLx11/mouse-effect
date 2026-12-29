param([string]$Wix = "$env:LOCALAPPDATA\tauri\WixTools314")
$ErrorActionPreference='Stop'
Push-Location (Split-Path $PSScriptRoot -Parent)
try {
  $version = (Get-Content -Raw src-tauri/tauri.conf.json | ConvertFrom-Json).version
  New-Item -Force -ItemType Directory "release/$version",.temp | Out-Null
  Copy-Item -LiteralPath 'src-tauri/target/release/flux-trails.exe' -Destination "release/$version/Flux-Trails.exe"
  & "$Wix\candle.exe" -nologo -arch x64 "-dAppVersion=$version" -out .temp\installer.wixobj tools\installer.wxs
  if($LASTEXITCODE){throw 'MSI compilation failed'}
  & "$Wix\light.exe" -nologo -spdb -out "release\$version\Flux-Trails-x64.msi" .temp\installer.wixobj
  if($LASTEXITCODE){throw 'MSI linking failed'}
} finally {Pop-Location}
