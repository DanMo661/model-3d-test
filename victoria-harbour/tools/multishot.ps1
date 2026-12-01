# Multi-view real-time screenshots in one Chrome session.
#   powershell -ExecutionPolicy Bypass -File tools/multishot.ps1 -Views tools\views\sheetA.json -OutDir shots\sheetA [-WaitMs 12000] [-W 1280] [-H 640] [-Dpr 1]
param(
  [string]$Views = 'tools\views\sheetA.json',
  [string]$OutDir = 'shots\sheetA',
  [int]$WaitMs = 12000,
  [int]$W = 1280,
  [int]$H = 640,
  [string]$Dpr = '1'
)
$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$node = 'C:\Users\Administrator\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
$chrome = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$port = 9400 + (Get-Random -Maximum 400)
$profile = Join-Path $root "tools\cdp-profile-$port"
New-Item -ItemType Directory -Force -Path $profile | Out-Null
$cargs = @('--headless=new', "--remote-debugging-port=$port", "--user-data-dir=$profile", "--window-size=$W,$H", "--force-device-scale-factor=$Dpr",
  '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--no-default-browser-check', '--hide-scrollbars',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding')
$p = Start-Process -FilePath $chrome -ArgumentList ($cargs + @('about:blank')) -PassThru
$env:CDP_PORT = "$port"; $env:CDP_NO_SPAWN = '1'
& $node (Join-Path $root 'tools\multishot.mjs') $Views $OutDir $WaitMs $W $H $Dpr 2>&1 | Out-String -Width 1000
if (-not $p.HasExited) { $p.Kill() }
Start-Sleep -Milliseconds 500
Remove-Item -Recurse -Force $profile -ErrorAction SilentlyContinue
