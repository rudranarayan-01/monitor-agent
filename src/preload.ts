import { contextBridge, ipcRenderer } from 'electron';

export interface AppSessionView {
  authenticated: boolean;
  email?: string;
  role?: 'admin' | 'manager' | 'user' | string;
  companyName: string;
  deviceName: string;
  shiftStartedAt: string;
  dailyTargetMinutes: number;
}

export interface AdminTelemetryRecord {
  _id?: string;
  deviceId: string;
  source: string;
  appName: string;
  windowTitle: string;
  domain?: string;
  tabTitle?: string;
  status: 'active' | 'idle';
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

contextBridge.exposeInMainWorld('workspaceApi', {
  getInitialState: (): Promise<AppSessionView> =>
    ipcRenderer.invoke('app:get-state'),
  login: (credentials: { email: string; password: string }): Promise<{
    ok: boolean;
    message?: string;
    state?: AppSessionView;
  }> => ipcRenderer.invoke('auth:login', credentials),
  logout: (): Promise<AppSessionView> => ipcRenderer.invoke('auth:logout'),
  getAdminTelemetry: (params?: { deviceId?: string; limit?: number }): Promise<{
    ok: boolean;
    records?: AdminTelemetryRecord[];
    message?: string;
  }> => ipcRenderer.invoke('admin:get-telemetry', params),

  getAdminSummary: (params?: { deviceId?: string; hours?: number }): Promise<{
    ok: boolean;
    users?: AdminUserSummary[];
    message?: string;
  }> => ipcRenderer.invoke('admin:get-summary', params),
});