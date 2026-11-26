# Real-time test harness: launches headless Chrome with a DevTools port, lets the page run for N seconds of REAL time,
# collects console messages / exceptions / WebGL diagnostics, then screenshots.
#   powershell -ExecutionPolicy Bypass -File tools/cdp-shot.ps1 -Url <url> -Out <png> [-WaitMs 20000] [-W 2541] [-H 1258] [-Dpr 1.5] [-Edge] [-Extra "--flag"]
param(
  [string]$Url = 'http://127.0.0.1:8124/?hud=0',
  [string]$Out = 'D:\Work_Project\pelican-saturn-bus\shots\cdp.png',
  [int]$WaitMs = 20000,
  [int]$W = 2541,
  [int]$H = 1258,
  [string]$Dpr = '1.5',
  [switch]$Edge,
  [string]$Extra = '',
  [string]$Browser = ''
)
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$node = $env:PELICAN_NODE
if (-not $node) { $node = 'C:\Users\Administrator\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe' }
$chrome = if ($Browser) { $Browser } elseif ($Edge) { 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe' } else { 'C:\Program Files\Google\Chrome\Application\chrome.exe' }
$port = 9400 + (Get-Random -Maximum 400)
$profile = Join-Path $root "tools\cdp-profile-$port"
New-Item -ItemType Directory -Force -Path $profile | Out-Null
$out = [System.IO.Path]::GetFullPath($Out)
New-Item -ItemType Directory -Force -Path (Split-Path $out) | Out-Null
$cargs = @('--headless=new', "--remote-debugging-port=$port", "--user-data-dir=$profile", "--window-size=$W,$H", "--force-device-scale-factor=$Dpr",
  '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding')
if ($Extra) { $cargs += ($Extra -split ' ') }
$p = Start-Process -FilePath $chrome -ArgumentList ($cargs + @('about:blank')) -PassThru
$env:CDP_PORT = "$port"; $env:CDP_NO_SPAWN = '1'
& $node (Join-Path $root 'tools\cdp-shot.mjs') $Url $out $WaitMs $W $H $Dpr $chrome 2>&1 | Out-String -Width 400
if (-not $p.HasExited) { $p.Kill() }
Start-Sleep -Milliseconds 500
Remove-Item -Recurse -Force $profile -ErrorAction SilentlyContinue
