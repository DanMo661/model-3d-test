# Screenshot helper (main page by default; -Page test uses the isolated test page).
#   powershell -ExecutionPolicy Bypass -File shots/tst/shot.ps1 -Name a1 -Time dusk -Cam 520,10,-250,640,20,-400,60 [-Preset central] [-Extra "hide=buildings"] [-Page test] [-Wait 6000] [-W 1280 -H 640]
param([string]$Name = 'shot', [string]$Time = 'dusk', [string]$Cam = '', [string]$Preset = '', [int]$W = 1280, [int]$H = 640, [string]$Extra = '', [int]$Wait = 9000, [string]$Page = '', [int]$Port = 9433)
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$url = "http://127.0.0.1:8125/" + $(if ($Page -eq 'test') { 'shots/tst/test.html' } else { '' }) + "?hud=0&time=$Time"
if ($Cam) { $c = $Cam.Split(','); $url += "&cx=$($c[0])&cy=$($c[1])&cz=$($c[2])&tx=$($c[3])&ty=$($c[4])&tz=$($c[5])&fov=$($c[6])" }
if ($Preset) { $url += "&cam=$Preset" }
if ($Extra) { $url += "&$Extra" }
$out = Join-Path $PSScriptRoot "$Name.png"
$o = & powershell -ExecutionPolicy Bypass -File (Join-Path $root 'tools\cdp-shot.ps1') -Url $url -Out $out -WaitMs $Wait -W $W -H $H -Dpr 1 2>&1
$o | Out-String -Width 300
