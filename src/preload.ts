import { contextBridge, ipcRenderer } from "electron";

export interface AppSessionView {
  authenticated: boolean;
  email?: string;
  role?: "admin" | "manager" | "user" | string;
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

export interface AdminTelemetryRecord {
  _id?: string;
  deviceId: string;
  source: string;
  appName: string;
  windowTitle: string;
  domain?: string;
  tabTitle?: string;
  status: "active" | "idle";
  startedAt: string;
  endedAt: string;
  durationSec: number;
  metadata?: {
    user?: { email?: string; role?: string };
    device?: { hostname?: string; platform?: string; ipAddress?: string };
  };
}

export interface AdminAppUsage {
  appName: string;
  domain: string;
  source: string;
  durationSec: number;
  activeSec: number;
  idleSec: number;
  eventCount: number;
}

export interface AdminUserSummary {
  userKey: string;
  userName: string;
  email: string;
  role: string;
  devices: string[];
  totalDurationSec: number;
  activeDurationSec: number;
  idleDurationSec: number;
  lastSeenAt: string;
  apps: AdminAppUsage[];
}

export interface AppTimeWindow {
  from: string;
  to: string;
  durationSec: number;
}

export interface AdminTopAppDetail extends AdminAppUsage {
  sharePercent: number;
  firstUsedAt: string;
  lastUsedAt: string;
  windows: AppTimeWindow[];
}

export interface AdminUserTopApps {
  userKey: string;
  userName: string;
  email: string;
  role: string;
  devices: string[];
  totalActiveSec: number;
  totalIdleSec: number;
  mostUsedApp: AdminTopAppDetail | null;
  topApps: AdminTopAppDetail[];
}

export interface AdminTimelineBlock {
  deviceId: string;
  source: string;
  appName: string;
  domain: string;
  windowTitle: string;
  tabTitle: string;
  status: "active" | "idle";
  startedAt: string;
  endedAt: string;
  durationSec: number;
}

contextBridge.exposeInMainWorld("workspaceApi", {
  getInitialState: (): Promise<AppSessionView> =>
    ipcRenderer.invoke("app:get-state"),
  getInventory: (): Promise<SystemInventory> =>
    ipcRenderer.invoke("system:get-inventory"),
  login: (credentials: { email: string; password: string }): Promise<{
    ok: boolean;
    message?: string;
    state?: AppSessionView;
  }> => ipcRenderer.invoke("auth:login", credentials),
  logout: (): Promise<AppSessionView> => ipcRenderer.invoke("auth:logout"),
  getAdminTelemetry: (params?: { deviceId?: string; limit?: number }): Promise<{
    ok: boolean;
    records?: AdminTelemetryRecord[];
    message?: string;
  }> => ipcRenderer.invoke("admin:get-telemetry", params),
  getAdminSummary: (params?: { deviceId?: string; hours?: number }): Promise<{
    ok: boolean;
    users?: AdminUserSummary[];
    message?: string;
  }> => ipcRenderer.invoke("admin:get-summary", params),
  getAdminTopApps: (params?: {
    from?: string;
    to?: string;
    hours?: number;
    deviceId?: string;
    userEmail?: string;
    status?: "active" | "idle" | "all";
    topN?: number;
  }): Promise<{
    ok: boolean;
    range?: { from: string; to: string };
    users?: AdminUserTopApps[];
    message?: string;
  }> => ipcRenderer.invoke("admin:get-top-apps", params),
  getAdminUserTimeline: (params?: {
    from?: string;
    to?: string;
    hours?: number;
    deviceId?: string;
    userEmail?: string;
    limit?: number;
  }): Promise<{
    ok: boolean;
    range?: { from: string; to: string };
    blocks?: AdminTimelineBlock[];
    message?: string;
  }> => ipcRenderer.invoke("admin:get-user-timeline", params),
});