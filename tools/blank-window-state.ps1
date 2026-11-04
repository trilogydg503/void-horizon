# Read-only snapshot of a running VOID HORIZON (BUG-132). Sends no window messages, so a
# blank window stays blank. Prints process roles, renderer priority and CPU, and window state.
# Renderer priority is a useful signal: Chromium lowers it for pages it considers hidden.
# Run: powershell -NoProfile -ExecutionPolicy Bypass -File ".\tools\blank-window-state.ps1"
#
# -Nudge is NOT read-only: it moves the window 1 px, then resizes it 1 px, restoring each time,
# and reports renderer priority and screen pixels after every step. Pixels stay in memory.
# Run: powershell -NoProfile -ExecutionPolicy Bypass -File ".\tools\blank-window-state.ps1" -Nudge
param([switch]$Nudge)

$lines = @(
  'using System; using System.Text; using System.Collections.Generic; using System.Runtime.InteropServices;',
  'public static class BlankState {',
  '  public delegate bool Enum(IntPtr h, IntPtr l);',
  '  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }',
  '  [DllImport("user32.dll")] public static extern bool EnumWindows(Enum e, IntPtr l);',
  '  [DllImport("user32.dll")] public static extern bool EnumChildWindows(IntPtr p, Enum e, IntPtr l);',
  '  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);',
  '  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);',
  '  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);',
  '  [DllImport("user32.dll")] public static extern bool IsHungAppWindow(IntPtr h);',
  '  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();',
  '  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);',
  '  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);',
  '  [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int n);',
  '  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();',
  '  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int cy, uint flags);',
  '  public static int[] Box(IntPtr h) { RECT r; GetWindowRect(h, out r); return new int[] { r.L, r.T, r.R - r.L, r.B - r.T }; }',
  '  public static List<IntPtr> Top() { var o = new List<IntPtr>(); EnumWindows((h, l) => { o.Add(h); return true; }, IntPtr.Zero); return o; }',
  '  public static List<IntPtr> Kids(IntPtr p) { var o = new List<IntPtr>(); EnumChildWindows(p, (h, l) => { o.Add(h); return true; }, IntPtr.Zero); return o; }',
  '  public static uint Owner(IntPtr h) { uint p; GetWindowThreadProcessId(h, out p); return p; }',
  '  public static string Cls(IntPtr h) { var s = new StringBuilder(128); GetClassName(h, s, 128); return s.ToString(); }',
  '  public static string Rect(IntPtr h) { RECT r; GetWindowRect(h, out r); return r.L + "," + r.T + " " + (r.R - r.L) + "x" + (r.B - r.T); }',
  '  public static int Cloaked(IntPtr h) { int v = 0; DwmGetWindowAttribute(h, 14, out v, 4); return v; }',
  '}'
)
Add-Type -TypeDefinition ($lines -join "`n")
[void][BlankState]::SetProcessDPIAware()

$processes = @(Get-CimInstance Win32_Process -Filter "Name='VOID HORIZON.exe' OR Name='electron.exe'")
if ($processes.Count -eq 0) { 'No VOID HORIZON or Electron process is running.'; exit 0 }

function RoleOf($commandLine) {
  if ($commandLine -match '--type=(\S+)') {
    $role = $Matches[1]
    if ($commandLine -match '--utility-sub-type=(\S+)') { $role += ":$($Matches[1])" }
    return $role
  }
  return 'browser'
}

$first = @{}
foreach ($p in $processes) { try { $first[[int]$p.ProcessId] = (Get-Process -Id $p.ProcessId -ErrorAction Stop).TotalProcessorTime.TotalMilliseconds } catch { } }
Start-Sleep -Seconds 5

'--- processes (CPU ms over 5 s)'
$rows = foreach ($p in $processes) {
  $priority = 'unreadable'; $cpu = ''; $workingMb = ''
  try {
    $live = Get-Process -Id $p.ProcessId -ErrorAction Stop
    $workingMb = [math]::Round($live.WorkingSet64 / 1MB)
    if ($first.ContainsKey([int]$p.ProcessId)) { $cpu = [math]::Round($live.TotalProcessorTime.TotalMilliseconds - $first[[int]$p.ProcessId]) }
    $priority = $live.PriorityClass
  } catch { }
  [pscustomobject]@{ Pid = $p.ProcessId; Role = RoleOf $p.CommandLine; Started = $p.CreationDate.ToString('MM-dd HH:mm:ss'); Priority = $priority; CpuMs = $cpu; MB = $workingMb }
}
$rows | Sort-Object Started | Format-Table -AutoSize | Out-String -Width 140

$browser = $processes | Where-Object { $_.CommandLine -notmatch '--type=' } | Select-Object -First 1
if ($browser) { "browser exe: $($browser.ExecutablePath)" }
$gpu = $processes | Where-Object { $_.CommandLine -match '--type=gpu-process' }
"gpu processes alive: $(@($gpu).Count)"
if ($gpu -and $gpu[0].CommandLine -match '--disable-features=(\S+)') { "gpu --disable-features: $($Matches[1])" }

'--- windows'
$ids = @($processes | ForEach-Object { [uint32]$_.ProcessId })
$foreground = [BlankState]::GetForegroundWindow()
foreach ($h in [BlankState]::Top()) {
  if ($ids -notcontains [BlankState]::Owner($h)) { continue }
  $visible = [BlankState]::IsWindowVisible($h)
  $cls = [BlankState]::Cls($h)
  if (-not $visible -and $cls -notmatch 'Chrome_WidgetWin') { continue }
  "top pid=$([BlankState]::Owner($h)) class=$cls visible=$visible iconic=$([BlankState]::IsIconic($h)) cloaked=$([BlankState]::Cloaked($h)) hung=$([BlankState]::IsHungAppWindow($h)) foreground=$($h -eq $foreground) rect=$([BlankState]::Rect($h))"
  if ($visible) {
    foreach ($k in [BlankState]::Kids($h)) {
      "  child pid=$([BlankState]::Owner($k)) class=$([BlankState]::Cls($k)) visible=$([BlankState]::IsWindowVisible($k)) rect=$([BlankState]::Rect($k))"
    }
  }
}

if (-not $Nudge) { exit 0 }

Add-Type -AssemblyName System.Drawing
$main = [BlankState]::Top() | Where-Object {
  $ids -contains [BlankState]::Owner($_) -and [BlankState]::IsWindowVisible($_) -and [BlankState]::Cls($_) -eq 'Chrome_WidgetWin_1'
} | Select-Object -First 1
if (-not $main) { 'No visible browser window to nudge.'; exit 1 }
$renderers = @($processes | Where-Object { $_.CommandLine -match '--type=renderer' } | ForEach-Object { [int]$_.ProcessId })

function Report($label) {
  $box = [BlankState]::Box($main)
  $bitmap = New-Object System.Drawing.Bitmap $box[2], $box[3]
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.CopyFromScreen($box[0], $box[1], 0, 0, $bitmap.Size)
  $graphics.Dispose()
  $count = {
    param($fromY, $toY)
    $lit = 0; $total = 0
    for ($row = 0; $row -lt 6; $row++) {
      for ($column = 1; $column -le 30; $column++) {
        $color = $bitmap.GetPixel([int]($box[2] * $column / 31), [int]($fromY + ($toY - $fromY) * $row / 5))
        $total++
        if ($color.R -gt 40 -or $color.G -gt 40 -or $color.B -gt 40) { $lit++ }
      }
    }
    "$lit/$total"
  }
  $toolbar = & $count ($box[3] * 0.08) ($box[3] * 0.22)
  $page = & $count ($box[3] * 0.40) ($box[3] * 0.95)
  $bitmap.Dispose()
  $priorities = ($renderers | ForEach-Object { try { (Get-Process -Id $_ -ErrorAction Stop).PriorityClass } catch { 'gone' } }) -join ','
  "$label | rect=$($box -join ',') foreground=$([BlankState]::GetForegroundWindow() -eq $main) renderers=$priorities toolbarLit=$toolbar pageLit=$page"
}

$NO_ZORDER_NO_ACTIVATE = 0x0014
$start = [BlankState]::Box($main)
$steps = @(
  @('move +1 px', ($start[0] + 1), $start[1], $start[2], $start[3]),
  @('move back', $start[0], $start[1], $start[2], $start[3]),
  @('resize +1 px', $start[0], $start[1], ($start[2] + 1), $start[3]),
  @('resize back', $start[0], $start[1], $start[2], $start[3])
)
'--- nudge'
Report 'before'
foreach ($step in $steps) {
  # Clicks or a minimize mid-run make a step meaningless, and repositioning a minimized window corrupts its size.
  if ([BlankState]::IsIconic($main) -or [BlankState]::GetForegroundWindow() -ne $main) {
    "ABORTED before '$($step[0])': window is minimized or not in front. No result; do not touch it while this runs."
    exit 2
  }
  [void][BlankState]::SetWindowPos($main, [IntPtr]::Zero, $step[1], $step[2], $step[3], $step[4], $NO_ZORDER_NO_ACTIVATE)
  Start-Sleep -Milliseconds 2500
  Report $step[0]
}
