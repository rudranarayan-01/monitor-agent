import { execFile } from 'child_process';
import { promisify } from 'util';
import { extractDomainFromAddress, extractTabTitle } from './browserParser.js';

const execFileAsync = promisify(execFile);

export interface WindowsSnapshot {
  appName: string;
  windowTitle: string;
  domain: string;
  tabTitle: string;
  idleSeconds: number;
}

interface RawPsSnapshot {
  appName: string;
  windowTitle: string;
  addressBar: string;
  idleSeconds: number;
}

const BROWSER_PROCS = new Set(['brave.exe', 'chrome.exe', 'msedge.exe', 'firefox.exe']);

const PS_SCRIPT = `
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes

Add-Type @"
using System;
using System.Runtime.InteropServices;
using System.Text;

public class Win32Telemetry {
    [StructLayout(LayoutKind.Sequential)]
    public struct LASTINPUTINFO {
        public uint cbSize;
        public uint dwTime;
    }

    [DllImport("user32.dll")]
    public static extern IntPtr GetForegroundWindow();

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

    [DllImport("user32.dll")]
    public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll")]
    public static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);

    [DllImport("kernel32.dll")]
    public static extern uint GetTickCount();
}
"@

function Get-BrowserAddress([IntPtr]$hwnd) {
    if ($hwnd -eq [IntPtr]::Zero) { return "" }
    try {
        $root = [System.Windows.Automation.AutomationElement]::FromHandle($hwnd)
        if ($null -eq $root) { return "" }

        $editCondition = New-Object System.Windows.Automation.PropertyCondition(
            [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
            [System.Windows.Automation.ControlType]::Edit
        )
        $edits = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $editCondition)

        foreach ($el in $edits) {
            $rawName = $el.Current.Name
            if ($null -eq $rawName) { $rawName = "" }
            $name = $rawName.ToString().ToLower()
            $isAddressLike = $name -match "address|search|url|location|omnibox"
            if (-not $isAddressLike) { continue }

            $valPattern = $null
            if ($el.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$valPattern)) {
                $val = $valPattern.Current.Value
                if (-not [string]::IsNullOrWhiteSpace($val)) {
                    return $val
                }
            }

            $legPattern = $null
            if ($el.TryGetCurrentPattern([System.Windows.Automation.LegacyIAccessiblePattern]::Pattern, [ref]$legPattern)) {
                $val = $legPattern.Current.Value
                if (-not [string]::IsNullOrWhiteSpace($val)) {
                    return $val
                }
            }
        }
    } catch {
        return ""
    }
    return ""
}

$hwnd = [Win32Telemetry]::GetForegroundWindow()
$sb = New-Object System.Text.StringBuilder 512
[void][Win32Telemetry]::GetWindowText($hwnd, $sb, $sb.Capacity)
$title = $sb.ToString()

$pidOut = 0
[void][Win32Telemetry]::GetWindowThreadProcessId($hwnd, [ref]$pidOut)

$procName = "unknown"
if ($pidOut -ne 0) {
    try {
        $proc = Get-Process -Id $pidOut -ErrorAction Stop
        $procName = ($proc.ProcessName + ".exe").ToLower()
    } catch {
        $procName = "unknown"
    }
}

$addressBar = ""
if ($procName -in @("brave.exe", "chrome.exe", "msedge.exe")) {
    $addressBar = Get-BrowserAddress -hwnd $hwnd
}

$lii = New-Object Win32Telemetry+LASTINPUTINFO
$lii.cbSize = [System.Runtime.InteropServices.Marshal]::SizeOf($lii)
$idleSec = 0
if ([Win32Telemetry]::GetLastInputInfo([ref]$lii)) {
    $nowTick = [Win32Telemetry]::GetTickCount()
    $elapsedMs = [uint32]($nowTick - $lii.dwTime)
    $idleSec = [int][Math]::Floor($elapsedMs / 1000.0)
}

@{
    appName = $procName
    windowTitle = $title
    addressBar = $addressBar
    idleSeconds = $idleSec
} | ConvertTo-Json -Compress
`;

export async function getWindowsSnapshot(): Promise<WindowsSnapshot> {
  if (process.platform !== 'win32') {
    return {
      appName: 'non-windows',
      windowTitle: '',
      domain: '',
      tabTitle: '',
      idleSeconds: 0,
    };
  }

  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', PS_SCRIPT],
    { timeout: 5000, windowsHide: true },
  );

  const parsed = JSON.parse(stdout.trim()) as RawPsSnapshot;
  const appName = (parsed.appName || 'unknown').toLowerCase();
  const windowTitle = parsed.windowTitle || '';
  const isBrowser = BROWSER_PROCS.has(appName);

  return {
    appName,
    windowTitle,
    tabTitle: isBrowser ? extractTabTitle(appName, windowTitle) : '',
    domain: isBrowser ? extractDomainFromAddress(parsed.addressBar || '') : '',
    idleSeconds: Number.isFinite(parsed.idleSeconds) ? parsed.idleSeconds : 0,
  };
}