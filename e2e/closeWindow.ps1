# Closes the window of a process as a person does, and answers its question; or -How 'shutdown', what Windows
# sends when it is turned off, and 'return', minimizing and restoring it. For e2e/program.js.
# Prints { closed, ms, asked }: `asked` holds the texts of the question, when there is one.
param([int]$Id, [string]$Answer = '', [int]$Times = 1, [string]$How = 'close')
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
Add-Type @'
using System; using System.Text; using System.Runtime.InteropServices;
public static class Win {
  delegate bool Each(IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(Each f, IntPtr l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr w, out int id);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr w, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr w);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr w, int m, IntPtr a, IntPtr b);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr w, int how);
  public static IntPtr Dialog(int id) {
    var found = IntPtr.Zero;
    EnumWindows((w, l) => { int p; GetWindowThreadProcessId(w, out p); var s = new StringBuilder(64); GetClassName(w, s, 64);
      if (p == id && IsWindowVisible(w) && s.ToString() == "#32770") found = w; return found == IntPtr.Zero; }, IntPtr.Zero);
    return found;
  }
}
'@
$process = Get-Process -Id $Id
$window = $process.MainWindowHandle
if ($How -eq 'return') {
  [void][Win]::ShowWindow($window, 6)
  Start-Sleep -Milliseconds 500
  [void][Win]::ShowWindow($window, 9)
  '{}'
  exit
}
$message, $limit = if ($How -eq 'shutdown') { 0x11, 2500 } else { 0x10, 12000 } # WM_QUERYENDSESSION, WM_CLOSE
$clock = [Diagnostics.Stopwatch]::StartNew()
1..$Times | ForEach-Object { [void][Win]::PostMessage($window, $message, 0, 0) }
$asked = @()
$questions = 0
while ($clock.ElapsedMilliseconds -lt $limit -and -not $process.HasExited) {
  $dialog = [Win]::Dialog($Id)
  if ($dialog -ne 0) {
    Start-Sleep -Milliseconds 300
    $parts = [Windows.Automation.AutomationElement]::FromHandle($dialog).FindAll('Descendants', [Windows.Automation.Condition]::TrueCondition)
    $asked += $parts | ForEach-Object { $_.Current.Name } | Where-Object { $_ }
    $questions++
    if (-not $Answer) { break }
    $button = $parts | Where-Object { $_.Current.Name -eq $Answer -and $_.Current.NativeWindowHandle } | Select-Object -First 1
    if (-not $button) { throw "no button $Answer in: $asked" }
    [void][Win]::PostMessage($button.Current.NativeWindowHandle, 0xF5, 0, 0) # BM_CLICK
    Start-Sleep -Milliseconds 500
    if ($Answer -eq 'Cancelar') { Start-Sleep -Milliseconds 700; if ([Win]::Dialog($Id) -eq 0) { break } }
  }
  Start-Sleep -Milliseconds 50
}
@{ closed = $process.HasExited; ms = $clock.ElapsedMilliseconds; asked = ($asked -join ' | '); questions = $questions } | ConvertTo-Json -Compress
