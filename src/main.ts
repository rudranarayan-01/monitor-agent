import os from "os";
import path from "path";
import { app, BrowserWindow, ipcMain } from "electron";
import { apiClient, ApiError } from "./api/apiClient.js";
import { getWindowsSnapshot } from "./telemetry/windowsTelemetry.js";
import { TelemetryBatcher } from "./telemetry/telemetrySender.js";
import {
  collectSystemInventory,
  getDeterministicDeviceId,
} from "./system-info.js";
import type { AdminOverviewPayload, AppSessionView } from "./preload.js";

const API_BASE_URL = process.env.API_BASE_URL || "http://localhost:3000";
const AGENT_API_KEY = process.env.AGENT_API_KEY || "dev-agent-secret-key-12345";
const COMPANY_NAME = process.env.COMPANY_NAME || "System Monitor";
const HOSTNAME = os.hostname();

let mainWindow: BrowserWindow | null = null;
let monitorTimer: NodeJS.Timeout | null = null;
let flushTimer: NodeJS.Timeout | null = null;
let isTickRunning = false;
let currentDeviceId = HOSTNAME;
let shiftStartedAt = new Date().toISOString();

const batcher = new TelemetryBatcher(
  currentDeviceId,
  `${API_BASE_URL}/telemetry/batch`,
  AGENT_API_KEY,
);

function buildViewState(): AppSessionView {
  const session = apiClient.getSession();
  return {
    authenticated: Boolean(session),
    email: session?.email,
    role: session?.role,
    companyName: COMPANY_NAME,
    deviceName: currentDeviceId,
    shiftStartedAt,
    dailyTargetMinutes: 480,
  };
}

async function syncDeviceProfileToBackend(): Promise<void> {
  if (!apiClient.getSession()) return;

  try {
    const inventory = await collectSystemInventory();
    if (inventory.deviceId) {
      currentDeviceId = inventory.deviceId;
      batcher.setDeviceId(currentDeviceId);
    }

    await apiClient.patch("/users/me/device", inventory);
  } catch (err) {
    console.warn("[SystemInfo] Device sync failed:", err);
  }
}

function createMainWindow(): void {
  mainWindow = new BrowserWindow({
    width: 980,
    height: 660,
    minWidth: 760,
    minHeight: 540,
    title: `${COMPANY_NAME} — Workspace`,
    backgroundColor: "#09090b",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  void mainWindow.loadFile(path.join(__dirname, "ui", "index.html"));

  mainWindow.webContents.on(
    "did-fail-load",
    (_event, errorCode, errorDescription, validatedURL) => {
      console.error("[UI Load Failed]", {
        errorCode,
        errorDescription,
        validatedURL,
      });
    },
  );

  mainWindow.webContents.on(
    "console-message",
    (_event, level, message, line, sourceId) => {
      if (level >= 2) {
        console.error("[UI Console Error]", message, `${sourceId}:${line}`);
      }
    },
  );

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

function startSilentTelemetry(): void {
  monitorTimer = setInterval(async () => {
    if (!apiClient.getSession() || isTickRunning) return;
    isTickRunning = true;

    try {
      const snapshot = await getWindowsSnapshot();
      batcher.recordSnapshot(snapshot);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("telemetry:tick", snapshot);
      }
    } catch (err) {
      console.error("[Telemetry Error]", err);
    } finally {
      isTickRunning = false;
    }
  }, 5000);

  flushTimer = setInterval(() => {
    if (!apiClient.getSession()) return;
    void batcher.flush(false);
  }, 15000);
}

function ensureAdminAccess(): string | null {
  const session = apiClient.getSession();
  if (!session?.accessToken) {
    return "Not authenticated.";
  }
  if (session.role !== "admin" && session.role !== "manager") {
    return "Forbidden: admin or manager role required.";
  }
  return null;
}

ipcMain.handle("app:get-state", () => buildViewState());

ipcMain.handle("system:get-inventory", () => collectSystemInventory());

ipcMain.handle(
  "auth:login",
  async (_event, credentials: { email: string; password: string }) => {
    try {
      const data = await apiClient.post<{
        accessToken: string;
        refreshToken?: string;
        role: string;
        email?: string;
      }>("/auth/login", credentials, { skipAuth: true });

      apiClient.setSession({
        accessToken: data.accessToken,
        refreshToken: data.refreshToken,
        role: data.role,
        email: data.email ?? credentials.email,
      });

      shiftStartedAt = new Date().toISOString();
      void syncDeviceProfileToBackend();

      return { ok: true, state: buildViewState() };
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return { ok: false, message: "Invalid email or password." };
      }
      return {
        ok: false,
        message: "Unable to connect to authentication server.",
      };
    }
  },
);

ipcMain.handle("auth:logout", async () => {
  await batcher.flush(true);
  apiClient.clearAuth();
  return buildViewState();
});

ipcMain.handle(
  "admin:get-telemetry",
  async (_event, params?: { deviceId?: string; limit?: number }) => {
    const authErr = ensureAdminAccess();
    if (authErr) return { ok: false, message: authErr };

    try {
      const records = await apiClient.get("/telemetry", {
        query: {
          deviceId: params?.deviceId,
          limit: params?.limit ?? 40,
        },
      });
      return { ok: true, records };
    } catch (err) {
      return {
        ok: false,
        message:
          err instanceof Error ? err.message : "Unable to reach telemetry API.",
      };
    }
  },
);

ipcMain.handle(
  "admin:get-summary",
  async (_event, params?: { deviceId?: string; hours?: number }) => {
    const authErr = ensureAdminAccess();
    if (authErr) return { ok: false, message: authErr };

    try {
      const users = await apiClient.get("/telemetry/summary", {
        query: {
          deviceId: params?.deviceId,
          hours: params?.hours ?? 24,
        },
      });
      return { ok: true, users };
    } catch (err) {
      return {
        ok: false,
        message:
          err instanceof Error ? err.message : "Unable to reach telemetry API.",
      };
    }
  },
);

ipcMain.handle(
  "admin:get-top-apps",
  async (
    _event,
    params?: {
      from?: string;
      to?: string;
      hours?: number;
      deviceId?: string;
      userEmail?: string;
      status?: "active" | "idle" | "all";
      topN?: number;
    },
  ) => {
    const authErr = ensureAdminAccess();
    if (authErr) return { ok: false, message: authErr };

    try {
      const payload = await apiClient.get<{
        range?: { from: string; to: string };
        users?: unknown[];
      }>("/telemetry/top-apps", {
        query: {
          from: params?.from,
          to: params?.to,
          hours: params?.hours,
          deviceId: params?.deviceId,
          userEmail: params?.userEmail,
          status: params?.status,
          topN: params?.topN,
        },
      });

      return {
        ok: true,
        range: payload.range,
        users: payload.users ?? [],
      };
    } catch (err) {
      return {
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : "Unable to reach top-apps endpoint.",
      };
    }
  },
);

ipcMain.handle(
  "admin:get-user-timeline",
  async (
    _event,
    params?: {
      from?: string;
      to?: string;
      hours?: number;
      deviceId?: string;
      userEmail?: string;
      limit?: number;
    },
  ) => {
    const authErr = ensureAdminAccess();
    if (authErr) return { ok: false, message: authErr };

    try {
      const payload = await apiClient.get<{
        range?: { from: string; to: string };
        blocks?: unknown[];
      }>("/telemetry/user-timeline", {
        query: {
          from: params?.from,
          to: params?.to,
          hours: params?.hours,
          deviceId: params?.deviceId,
          userEmail: params?.userEmail,
          limit: params?.limit,
        },
      });

      return {
        ok: true,
        range: payload.range,
        blocks: payload.blocks ?? [],
      };
    } catch (err) {
      return {
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : "Unable to reach user-timeline endpoint.",
      };
    }
  },
);
function ensureAdminRole(): string | null {
  const session = apiClient.getSession();
  if (!session?.accessToken) {
    return "Not authenticated.";
  }
  if (session.role !== "admin" && session.role !== "manager") {
    return "Forbidden: admin or manager role required.";
  }
  return null;
}
ipcMain.handle(
  "admin:get-overview",
  async (
    _event,
    params?: {
      from?: string;
      to?: string;
      hours?: number;
      bucketMinutes?: number;
      deviceId?: string;
      userEmail?: string;
      status?: "active" | "idle" | "all";
      topN?: number;
    },
  ) => {
    const authErr = ensureAdminRole();
    if (authErr) return { ok: false, message: authErr };

    try {
      const overview = await apiClient.get<AdminOverviewPayload>(
        "/telemetry/admin-overview",
        {
          query: {
            from: params?.from,
            to: params?.to,
            hours: params?.hours,
            bucketMinutes: params?.bucketMinutes,
            deviceId: params?.deviceId,
            userEmail: params?.userEmail,
            status: params?.status,
            topN: params?.topN,
          },
        },
      );

      return { ok: true, overview };
    } catch (err) {
      return {
        ok: false,
        message:
          err instanceof Error
            ? err.message
            : "Unable to load admin overview.",
      };
    }
  },
);

app.whenReady().then(async () => {
  currentDeviceId = await getDeterministicDeviceId();
  batcher.setDeviceId(currentDeviceId);

  const restored = apiClient.initFromDisk(() => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send("auth:session-expired");
    }
  });

  if (restored) {
    void syncDeviceProfileToBackend();
  }

  createMainWindow();
  startSilentTelemetry();
});

app.on("window-all-closed", async () => {
  await batcher.flush(true);
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("will-quit", () => {
  if (monitorTimer) clearInterval(monitorTimer);
  if (flushTimer) clearInterval(flushTimer);
});