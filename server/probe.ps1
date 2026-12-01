# CORE DEFENDER telemetry probe: emits one JSON line per sample on stdout.
# Uses .NET PerformanceCounter (PDH) handles kept open between samples, so each
# sample is cheap. Runs at below-normal priority. Fields missing => unavailable.
$ErrorActionPreference = 'SilentlyContinue'
try { (Get-Process -Id $PID).PriorityClass = 'BelowNormal' } catch {}
$interval = 1000
if ($args.Count -gt 0) { $interval = [int]$args[0] }
# the companion server's PID: Core Defender's own process tree is never reported as a culprit
$rootPid = 0
if ($args.Count -gt 1) { $rootPid = [int]$args[1] }
$logical = [Environment]::ProcessorCount

function New-PC($cat, $ctr, $inst) {
  try { $c = New-Object System.Diagnostics.PerformanceCounter($cat, $ctr, $inst, $true); [void]$c.NextValue(); return $c } catch { return $null }
}
$diskBytes = New-PC 'PhysicalDisk' 'Disk Bytes/sec' '_Total'
$diskIdle  = New-PC 'PhysicalDisk' '% Idle Time' '_Total'
$procs     = New-PC 'System' 'Processes' ''
$cpuTotal  = New-PC 'Processor Information' '% Processor Utility' '_Total'
$net = @()
$gpu = @()
$lastScan = [DateTime]::MinValue

function Rescan {
  $script:net = @()
  try {
    $cat = New-Object System.Diagnostics.PerformanceCounterCategory('Network Interface')
    foreach ($i in $cat.GetInstanceNames()) { $c = New-PC 'Network Interface' 'Bytes Total/sec' $i; if ($c) { $script:net += $c } }
  } catch {}
  $script:gpu = @()
  try {
    $cat = New-Object System.Diagnostics.PerformanceCounterCategory('GPU Engine')
    foreach ($i in $cat.GetInstanceNames()) {
      if ($i -match 'engtype_(3D|Compute|VideoEncode|VideoDecode|Copy)') {
        $t = $Matches[1]
        $gp = 0; if ($i -match 'pid_(\d+)_') { $gp = [int]$Matches[1] }
        $c = New-PC 'GPU Engine' 'Utilization Percentage' $i
        if ($c) { $script:gpu += [pscustomobject]@{ t = $t; c = $c; pid = $gp } }
      }
    }
  } catch {}
  $script:lastScan = Get-Date
}

# ---- who is busy: per-process CPU (from processor-time deltas, grouped by name) and memory,
# sampled slowly; Core Defender's own process tree is excluded by PID
$ownPids = @{}
$lastOwnScan = [DateTime]::MinValue
function Get-OwnTree {
  $script:ownPids = @{}
  if ($rootPid -le 0) { return }
  try {
    $all = Get-CimInstance Win32_Process -Property ProcessId, ParentProcessId
    $kids = @{}
    foreach ($p in $all) { $pp = [int]$p.ParentProcessId; if (-not $kids.ContainsKey($pp)) { $kids[$pp] = New-Object System.Collections.ArrayList }; [void]$kids[$pp].Add([int]$p.ProcessId) }
    $stack = New-Object System.Collections.Stack; $stack.Push($rootPid)
    while ($stack.Count -gt 0) { $x = $stack.Pop(); if ($script:ownPids.ContainsKey($x)) { continue }; $script:ownPids[$x] = $true; if ($kids.ContainsKey($x)) { foreach ($k in $kids[$x]) { $stack.Push($k) } } }
  } catch {}
  $script:lastOwnScan = Get-Date
}
$procCat = New-Object System.Diagnostics.PerformanceCounterCategory('Process')
$prevRaw = @{}
$prevTs = 0
$pidName = @{}
$lastTop = $null
function Top3($h) {
  # largest three entries of a name->value table, without the slow pipeline cmdlets
  $res = New-Object System.Collections.ArrayList; $used = @{}
  for ($k = 0; $k -lt 3; $k++) {
    $bn = $null; $bv = -1.0
    foreach ($e in $h.GetEnumerator()) { if ($e.Value -gt $bv -and -not $used.ContainsKey($e.Key)) { $bv = $e.Value; $bn = $e.Key } }
    if ($null -eq $bn) { break }
    $used[$bn] = $true
    [void]$res.Add(@($bn, $bv))
  }
  return ,$res
}
function Get-Top {
  if (((Get-Date) - $script:lastOwnScan).TotalSeconds -gt 60) { Get-OwnTree }
  # one snapshot of every process's counters (far cheaper than opening each process)
  $data = $procCat.ReadCategory()
  $cpuC = $data['% processor time']; $memC = $data['working set - private']; $idC = $data['id process']
  if (-not $cpuC -or -not $idC) { return $null }
  $cpuBy = @{}; $memBy = @{}; $raw = @{}; $ts = 0
  foreach ($inst in $idC.Keys) {
    if ($inst -eq '_Total' -or $inst -eq 'Idle' -or $inst -eq 'System' -or $inst -eq 'Memory Compression') { continue }
    $id = [int]$idC[$inst].RawValue
    if ($id -le 4 -or $script:ownPids.ContainsKey($id)) { continue }
    $n = $inst -replace '#\d+$', ''
    $script:pidName[$id] = $n
    $cs = $cpuC[$inst]
    if ($cs) {
      $raw[$inst] = $cs.RawValue; $ts = $cs.Sample.TimeStamp100nSec
      if ($script:prevRaw.ContainsKey($inst)) { $d = $cs.RawValue - $script:prevRaw[$inst]; if ($d -gt 0) { $cpuBy[$n] = [double]$cpuBy[$n] + $d } }
    }
    if ($memC) { $ms = $memC[$inst]; if ($ms) { $memBy[$n] = [double]$memBy[$n] + $ms.RawValue } }
  }
  $out = $null
  if ($script:prevTs -gt 0 -and $ts -gt $script:prevTs) {
    $el = ($ts - $script:prevTs) * $logical
    $c = Top3 $cpuBy; $m = Top3 $memBy
    $cl = New-Object System.Collections.ArrayList; foreach ($x in $c) { [void]$cl.Add(@($x[0], [Math]::Round(100.0 * $x[1] / $el, 1))) }
    $ml = New-Object System.Collections.ArrayList; foreach ($x in $m) { [void]$ml.Add(@($x[0], [Math]::Round($x[1] / 1MB))) }
    $out = @{ cpu = $cl; ram = $ml }
  }
  $script:prevRaw = $raw; $script:prevTs = $ts
  return $out
}
$sysDrive = $env:SystemDrive
$lastDisk = [DateTime]::MinValue
$diskFree = $null

Start-Sleep -Milliseconds 300
while ($true) {
  $sw = [Diagnostics.Stopwatch]::StartNew()
  if (((Get-Date) - $lastScan).TotalSeconds -gt 120) { Rescan; Start-Sleep -Milliseconds 200 }
  $o = @{}
  if ($cpuTotal) { $o.cpuUtil = [Math]::Round([double]$cpuTotal.NextValue(), 1) }
  if ($diskBytes) { $o.diskBps = [Math]::Round([double]$diskBytes.NextValue()) }
  if ($diskIdle) { $o.diskBusy = [Math]::Round([Math]::Max(0, 100 - [Math]::Min(100, [double]$diskIdle.NextValue())), 1) }
  if ($procs) { $o.procs = [int]$procs.NextValue() }
  $ns = 0.0; foreach ($c in $net) { try { $ns += $c.NextValue() } catch {} }
  $o.netBps = [Math]::Round($ns)
  # GPU engines are numerous (one per process); read them every fourth sample
  $script:tick = [int]$script:tick + 1
  if ($gpu.Count -gt 0 -and ($script:tick % 4 -eq 1 -or $null -eq $script:lastGpu)) {
    $by = @{}; $byPid = @{}
    foreach ($g in $gpu) { try { $v = $g.c.NextValue(); $by[$g.t] = [double]$by[$g.t] + $v; if ($g.pid -gt 0 -and -not $ownPids.ContainsKey($g.pid)) { $byPid[$g.pid] = [double]$byPid[$g.pid] + $v } } catch {} }
    $mx = 0.0; foreach ($k in $by.Keys) { if ($by[$k] -gt $mx) { $mx = $by[$k] } }
    $script:lastGpu = [Math]::Round([Math]::Min(100, $mx), 1)
    $script:gpuTop = $null
    $bp = 0; $bv = 0.0; foreach ($k in $byPid.Keys) { if ($byPid[$k] -gt $bv) { $bv = $byPid[$k]; $bp = $k } }
    if ($bp -gt 0 -and $bv -ge 1) {
      $gn = $pidName[$bp]; if (-not $gn) { try { $gn = (Get-Process -Id $bp).ProcessName } catch {} }
      if ($gn) { $script:gpuTop = @($gn, [Math]::Round([Math]::Min(100, $bv), 1)) }
    }
  }
  if ($null -ne $script:lastGpu) { $o.gpu = $script:lastGpu }
  # every ~12 s: who is busy (cheap enough at below-normal priority)
  if ($script:tick % [Math]::Max(1, [int](12000 / $interval)) -eq 2 -or $null -eq $script:lastTop) {
    $tp = Get-Top
    if ($tp) { if ($script:gpuTop) { $tp.gpu = $script:gpuTop }; $script:lastTop = $tp }
  }
  if ($script:lastTop) { $o.top = $script:lastTop }
  # free space on the system drive, once a minute
  if (((Get-Date) - $script:lastDisk).TotalSeconds -gt 60) {
    try { $d = New-Object System.IO.DriveInfo($sysDrive); $script:diskFree = @([Math]::Round(100.0 * $d.AvailableFreeSpace / $d.TotalSize, 1), [Math]::Round($d.AvailableFreeSpace / 1GB, 1), $sysDrive) } catch {}
    $script:lastDisk = Get-Date
  }
  if ($script:diskFree) { $o.diskFree = $script:diskFree }
  $o.probeMs = $sw.ElapsedMilliseconds
  [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress -Depth 5))
  [Console]::Out.Flush()
  $rest = $interval - $sw.ElapsedMilliseconds
  if ($rest -gt 50) { Start-Sleep -Milliseconds $rest }
}
