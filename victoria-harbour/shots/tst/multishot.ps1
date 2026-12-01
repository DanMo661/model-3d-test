# Run several screenshots sequentially (same PowerShell session):
#   powershell -ExecutionPolicy Bypass -File shots/tst/multishot.ps1 [-Page test] [-Wait 5000] -List "name|time|cam|preset|extra;..."
param([string]$List, [string]$Page = '', [int]$Wait = 9000)
$rows = $List.Split(';') | Where-Object { $_.Trim() }
foreach ($r in $rows) { $f = $r.Split('|'); $name = $f[0].Trim(); $time = $f[1]; $cam = $f[2]; $preset = $f[3]; $extra = $f[4]
  "===== $name ====="
  & "$PSScriptRoot\shot.ps1" -Name $name -Time $time -Cam $cam -Preset $preset -Extra $extra -Page $Page -Wait $wait }
