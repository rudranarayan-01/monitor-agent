import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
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
let cachedDeviceId: string | null = null;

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

function cleanStr(val: unknown): string {
  if (val === null || val === undefined) return '';
  const s = String(val).trim();
  const lower = s.toLowerCase();
  if (
    !s ||
    lower === 'to be filled by o.e.m.' ||
    lower === 'default string' ||
    lower === 'ffffffff-ffff-ffff-ffff-ffffffffffff' ||
    lower === '00000000-0000-0000-0000-000000000000'
  ) {
    return '';
  }
  return s;
}

function normalizeAlphaPrefix(raw: string, length = 5): string {
  const lettersOnly = raw.toUpperCase().replace(/[^A-Z]/g, '');
  return lettersOnly.slice(0, length).padEnd(length, 'X');
}

function normalizeFullSerialSuffix(input: {
  serialNumber?: string;
  model?: string;
  hardwareUuid?: string;
  macAddress?: string;
  cpuModel?: string;
  cpuCores?: number;
  totalRamBytes?: number;
}): string {
  const cleanedSerial = cleanStr(input.serialNumber)
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');

  if (cleanedSerial) {
    return cleanedSerial;
  }

  // Deterministic fallback when BIOS serial number is unavailable
  const fallbackCandidates = [
    cleanStr(input.hardwareUuid).toUpperCase().replace(/[^A-Z0-9]/g, ''),
    cleanStr(input.model).toUpperCase().replace(/[^A-Z0-9]/g, ''),
    cleanStr(input.macAddress).toUpperCase().replace(/[^A-Z0-9]/g, ''),
  ].filter(Boolean);

  if (fallbackCandidates.length > 0) {
    return fallbackCandidates[0];
  }

  const hashSource = [
    cleanStr(input.cpuModel ?? ''),
    String(input.cpuCores ?? 0),
    String(input.totalRamBytes ?? 0),
  ].join('|');

  return createHash('sha256')
    .update(hashSource)
    .digest('hex')
    .toUpperCase()
    .slice(0, 16);
}

export function computeDeterministicDeviceId(input: {
  labelOrHostname?: string;
  serialNumber?: string;
  model?: string;
  hardwareUuid?: string;
  macAddress?: string;
  cpuModel?: string;
  cpuCores?: number;
  totalRamBytes?: number;
}): string {
  const cpus = os.cpus();
  const prefix = normalizeAlphaPrefix(
    input.labelOrHostname ?? os.hostname(),
    5,
  );
  const suffix = normalizeFullSerialSuffix({
    serialNumber: input.serialNumber,
    model: input.model,
    hardwareUuid: input.hardwareUuid,
    macAddress: input.macAddress,
    cpuModel: input.cpuModel ?? cpus[0]?.model ?? '',
    cpuCores: input.cpuCores ?? cpus.length,
    totalRamBytes: input.totalRamBytes ?? os.totalmem(),
  });

  return `${prefix}_${suffix}`;
}

async function runPowerShellJson(
  script: string,
): Promise<Record<string, unknown> | null> {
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

  return JSON.parse(trimmed.slice(jsonStart, jsonEnd + 1)) as Record<
    string,
    unknown
  >;
}

export async function collectSystemInventory(
  forceRefresh = false,
): Promise<SystemInventory> {
  if (cachedInventory && !forceRefresh) {
    return cachedInventory;
  }

  const cpus = os.cpus();
  const totalRamBytes = os.totalmem();
  const macAddress = getPrimaryMacAddress();
  const cpuModel = cpus[0]?.model?.trim() ?? '';
  const cpuCores = cpus.length;

  const result: SystemInventory = {
    deviceId: '',
    hostname: os.hostname(),
    manufacturer: '',
    model: '',
    serialNumber: '',
    hardwareUuid: '',
    osName: `${os.type()} ${os.release()}`,
    osVersion: os.release(),
    osBuild: os.release(),
    arch: os.arch(),
    cpuModel,
    cpuCores,
    totalRamGb: Math.round((totalRamBytes / 1024 ** 3) * 10) / 10,
    macAddress,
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

[PSCustomObject]@{
  manufacturer = $cs.Manufacturer
  model        = $cs.Model
  serialNumber = $bios.SerialNumber
  hardwareUuid = $csp.UUID
  osName       = $winOs.Caption
  osVersion    = if ($reg.DisplayVersion) { $reg.DisplayVersion } else { $winOs.Version }
  osBuild      = if ($reg.CurrentBuildNumber) {
                   if ($reg.UBR) { "$($reg.CurrentBuildNumber).$($reg.UBR)" } else { $reg.CurrentBuildNumber }
                 } else { $winOs.BuildNumber }
} | ConvertTo-Json -Compress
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

  result.deviceId = computeDeterministicDeviceId({
    labelOrHostname: result.hostname,
    serialNumber: result.serialNumber,
    model: result.model,
    hardwareUuid: result.hardwareUuid,
    macAddress: result.macAddress,
    cpuModel: result.cpuModel,
    cpuCores: result.cpuCores,
    totalRamBytes,
  });

  cachedDeviceId = result.deviceId;
  if (
    result.manufacturer ||
    result.model ||
    result.serialNumber ||
    result.hardwareUuid
  ) {
    cachedInventory = result;
  }

  return result;
}

export async function getDeterministicDeviceId(): Promise<string> {
  if (cachedDeviceId) {
    return cachedDeviceId;
  }
  const inv = await collectSystemInventory();
  return inv.deviceId;
}