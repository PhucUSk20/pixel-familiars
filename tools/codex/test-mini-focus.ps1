# Run on an interactive Windows desktop after npm run package.
$ErrorActionPreference = 'Stop'
if (-not ('SparkFocusTest' -as [type])) {
    Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class SparkFocusTest {
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr hwnd, int index);
    [DllImport("user32.dll")] static extern IntPtr GetTopWindow(IntPtr parent);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr hwnd, int cmd);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    // ShowInTaskbar=false gives the form a hidden owner, so MainWindowHandle can be zero.
    public static IntPtr VisibleWindow(uint pid) {
        for (var h = GetTopWindow(IntPtr.Zero); h != IntPtr.Zero; h = GetWindow(h, 2)) {
            uint owner;
            GetWindowThreadProcessId(h, out owner);
            if (owner == pid && IsWindowVisible(h)) return h;
        }
        return IntPtr.Zero;
    }
}
'@
}

function Assert-SparkFocus([System.Diagnostics.Process]$Player, [IntPtr]$Original, [string]$Stage) {
    $handle = [SparkFocusTest]::VisibleWindow($Player.Id)
    if ($handle -eq [IntPtr]::Zero) { throw "Mini missing during $Stage" }
    $style = [SparkFocusTest]::GetWindowLong($handle, -20)
    # WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE, without WS_EX_APPWINDOW
    if (($style -band 0x08040088) -ne 0x08000088) { throw "Unexpected Mini style $style during $Stage" }
    if ([SparkFocusTest]::GetForegroundWindow() -ne $Original) { throw "Foreground changed during $Stage" }
}

$start = New-Object System.Diagnostics.ProcessStartInfo
$start.FileName = (Resolve-Path -LiteralPath "$PSScriptRoot\..\..\dist\mini\SparkMini.exe").Path
$start.UseShellExecute = $false
$start.RedirectStandardInput = $true
$start.RedirectStandardOutput = $true
$start.CreateNoWindow = $true
$original = [SparkFocusTest]::GetForegroundWindow()
$player = [System.Diagnostics.Process]::Start($start)
try {
    $html = '<body style="background:#152334;color:white">Spark Mini<script>chrome.webview.postMessage("ready")</script>'
    $player.StandardInput.WriteLine('density 1')
    $player.StandardInput.WriteLine([Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($html)))
    $ready = $player.StandardOutput.ReadLineAsync()
    if (-not $ready.Wait(10000) -or $ready.Result -ne 'ready') { throw 'WebView2 failed to start' }
    Assert-SparkFocus $player $original 'startup'
    $player.StandardInput.WriteLine('show')
    Start-Sleep -Milliseconds 350
    Assert-SparkFocus $player $original 'reveal'
} finally {
    $player.StandardInput.Close()
    if (-not $player.WaitForExit(5000)) { $player.Kill() }
    $player.Dispose()
}
Write-Output 'Mini stayed on top without taking focus during startup or reveal.'
