# Headless screenshot via Chrome.
# Usage:  powershell -ExecutionPolicy Bypass -File tools/shot.ps1 -Url <url> -Out <png> [-W 1912] [-H 948] [-Budget 9000] [-Software]
param(
  [string]$Url = 'http://127.0.0.1:8124/?hud=0',
  [string]$Out = 'D:\Work_Project\pelican-saturn-bus\shots\shot.png',
  [int]$W = 1912,
  [int]$H = 948,
  [int]$Budget = 9000,
  [switch]$Software,
  [string]$Chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
)
$ErrorActionPreference = 'Continue'
Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
$profile = 'D:\Work_Project\pelican-saturn-bus\tools\chrome-profile'
New-Item -ItemType Directory -Force -Path (Split-Path $Out), $profile | Out-Null
Remove-Item $Out, "$Out.log", "$Out.err.log" -ErrorAction SilentlyContinue
$gl = if ($Software) { @('--use-angle=swiftshader', '--enable-gpu') } else { @('--use-angle=d3d11', '--enable-gpu') }
$cargs = @(
  '--headless=new', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
  "--user-data-dir=$profile", "--window-size=$W,$H", '--force-device-scale-factor=1',
  '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--run-all-compositor-stages-before-draw',
  "--virtual-time-budget=$Budget", '--enable-logging=stderr', '--v=0',
  "--screenshot=$Out"
) + $gl + @($Url)
$o = "$Out.log"; $e = "$Out.err.log"
$p = Start-Process -FilePath $Chrome -ArgumentList $cargs -PassThru -Wait -RedirectStandardOutput $o -RedirectStandardError $e
"exit: $($p.ExitCode)"
if (Test-Path $e) {
  Get-Content $e | Where-Object { $_ -match 'CONSOLE|rror|WebGL|Fallback|swiftshader|ANGLE|Multiple' } | Select-Object -First 60 | ForEach-Object { $_.Substring(0, [Math]::Min(500, $_.Length)) }
}
if (Test-Path $Out) { "saved: $Out ($((Get-Item $Out).Length) bytes)" } else { 'NO SCREENSHOT' }
