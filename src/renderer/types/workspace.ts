export type UserRole = 'user' | 'manager' | 'admin' | string;

export interface AppSessionView {
  authenticated: boolean;
  email?: string;
  role?: UserRole;
  companyName: string;
  deviceName: string;
  shiftStartedAt: string;
  dailyTargetMinutes: number;
}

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

export interface AdminAppUsage {
  appName: string;
  domain?: string;
  source?: string;
  durationSec?: number;
  activeSec?: number;
  idleSec?: number;
  eventCount?: number;
}

export interface AdminUserSummary {
  userKey?: string;
  userName?: string;
  email?: string;
  role?: string;
  devices?: string[];
  deviceId?: string;
  totalDurationSec?: number;
  activeDurationSec?: number;
  idleDurationSec?: number;
  activeSec?: number;
  idleSec?: number;
  lastSeenAt?: string;
  apps?: AdminAppUsage[];
  topApps?: AdminAppUsage[];
}

export interface WorkspaceBridge {
  getInitialState: () => Promise<AppSessionView>;
  getInventory?: () => Promise<SystemInventory>;
  login: (credentials: {
    email: string;
    password: string;
  }) => Promise<{ ok: boolean; message?: string; state?: AppSessionView }>;
  logout: () => Promise<AppSessionView>;
  getAdminTelemetry: (params?: {
    deviceId?: string;
    limit?: number;
  }) => Promise<{ ok: boolean; records?: unknown[]; message?: string }>;
  getAdminSummary: (params?: {
    deviceId?: string;
    hours?: number;
  }) => Promise<{ ok: boolean; users?: AdminUserSummary[]; message?: string }>;
}

declare global {
  interface Window {
    workspaceApi: WorkspaceBridge;
  }
}