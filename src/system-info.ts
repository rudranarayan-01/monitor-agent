import { execFile } from 'node:child_process';
import os from 'node:os';
import { promisify } from 'node:util';
import { app } from 'electron';

const execFileAsync = promisify(execFile);

export interface SystemInventory {
  deviceId: string;
  hostname: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
  hardwareUuid: string;
  osName: string;
  osVersion: string;
  osBuild: string;
  arch: string;
  cpuModel: string;
  cpuCores: number;
  totalRamGb: number;
  macAddress: string;
  agentVersion: string;
}

let cachedInventory: SystemInventory | null = null;

function getPrimaryMacAddress(): string {
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const net of entries) {
      if (!net.internal && net.mac && net.mac !== '00:00:00:00:00:00') {
        return net.mac.toUpperCase();
      }
    }
  }
  return '';
}

async function runPowerShellJson(script: string): Promise<Record<string, unknown> | null> {
  const encoded = Buffer.from(script, 'utf16le').toString('base64');
  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
    { timeout: 10000, windowsHide: true },
  );

  const trimmed = stdout.trim();
  if (!trimmed) return null;
  const jsonStart = trimmed.indexOf('{');
  const jsonEnd = trimmed.lastIndexOf('}');
  if (jsonStart === -1 || jsonEnd === -1) return null;

  return JSON.parse(trimmed.slice(jsonStart, jsonEnd + 1)) as Record<string, unknown>;
}

function cleanStr(val: unknown): string {
  if (val === null || val === undefined) return '';
  const s = String(val).trim();
  if (!s || s.toLowerCase() === 'to be filled by o.e.m.' || s.toLowerCase() === 'default string') {
    return '';
  }
  return s;
}

export async function collectSystemInventory(
  deviceId: string,
  forceRefresh = false,
): Promise<SystemInventory> {
  if (cachedInventory && !forceRefresh) {
    return cachedInventory;
  }

  const cpus = os.cpus();
  const result: SystemInventory = {
    deviceId,
    hostname: os.hostname(),
    manufacturer: '',
    model: '',
    serialNumber: '',
    hardwareUuid: '',
    osName: `${os.type()} ${os.release()}`,
    osVersion: os.release(),
    osBuild: os.release(),
    arch: os.arch(),
    cpuModel: cpus[0]?.model?.trim() ?? '',
    cpuCores: cpus.length,
    totalRamGb: Math.round((os.totalmem() / 1024 ** 3) * 10) / 10,
    macAddress: getPrimaryMacAddress(),
    agentVersion: app.getVersion(),
  };

  if (process.platform === 'win32') {
    const psScript = `
$ErrorActionPreference = 'SilentlyContinue'
$cs = Get-CimInstance -ClassName Win32_ComputerSystem
$bios = Get-CimInstance -ClassName Win32_BIOS
$csp = Get-CimInstance -ClassName Win32_ComputerSystemProduct
$winOs = Get-CimInstance -ClassName Win32_OperatingSystem
$reg = Get-ItemProperty -Path 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion'

$out = [PSCustomObject]@{
  manufacturer = $cs.Manufacturer
  model        = $cs.Model
  serialNumber = $bios.SerialNumber
  hardwareUuid = $csp.UUID
  osName       = $winOs.Caption
  osVersion    = if ($reg.DisplayVersion) { $reg.DisplayVersion } else { $winOs.Version }
  osBuild      = if ($reg.CurrentBuildNumber) {
                   if ($reg.UBR) { "$($reg.CurrentBuildNumber).$($reg.UBR)" } else { $reg.CurrentBuildNumber }
                 } else { $winOs.BuildNumber }
}
$out | ConvertTo-Json -Compress
`;

    try {
      const parsed = await runPowerShellJson(psScript);
      if (parsed) {
        result.manufacturer = cleanStr(parsed.manufacturer);
        result.model = cleanStr(parsed.model);
        result.serialNumber = cleanStr(parsed.serialNumber);
        result.hardwareUuid = cleanStr(parsed.hardwareUuid);

        const osName = cleanStr(parsed.osName);
        const osVersion = cleanStr(parsed.osVersion);
        const osBuild = cleanStr(parsed.osBuild);

        if (osName) result.osName = osName;
        if (osVersion) result.osVersion = osVersion;
        if (osBuild) result.osBuild = osBuild;
      }
    } catch (err) {
      console.warn('[SystemInfo] Primary PowerShell inventory query failed:', err);
    }

    // Fallback to wmic if serialNumber or model is still empty
    if (!result.serialNumber || !result.model || !result.manufacturer) {
      try {
        const { stdout: biosOut } = await execFileAsync(
          'wmic',
          ['bios', 'get', 'serialnumber', '/value'],
          { timeout: 6000, windowsHide: true },
        );
        const snMatch = biosOut.match(/SerialNumber=(.+)/i);
        if (snMatch && !result.serialNumber) {
          result.serialNumber = cleanStr(snMatch[1]);
        }

        const { stdout: csOut } = await execFileAsync(
          'wmic',
          ['computersystem', 'get', 'manufacturer,model', '/value'],
          { timeout: 6000, windowsHide: true },
        );
        const mfgMatch = csOut.match(/Manufacturer=(.+)/i);
        const mdlMatch = csOut.match(/Model=(.+)/i);
        if (mfgMatch && !result.manufacturer) {
          result.manufacturer = cleanStr(mfgMatch[1]);
        }
        if (mdlMatch && !result.model) {
          result.model = cleanStr(mdlMatch[1]);
        }
      } catch (wmicErr) {
        console.warn('[SystemInfo] wmic fallback failed:', wmicErr);
      }
    }
  }

  // Only cache if we got hardware details; otherwise allow retry on next sync
  if (result.manufacturer || result.model || result.serialNumber) {
    cachedInventory = result;
  }

  return result;
}