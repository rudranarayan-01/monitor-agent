import os from "os";
import path from "path";
import { app, BrowserWindow, ipcMain } from "electron";
import {
  clearSession,
  loadSession,
  saveSession,
  type StoredSession,
} from "./auth/authStore.js";
import { getWindowsSnapshot } from "./telemetry/windowsTelemetry.js";
import { TelemetryBatcher } from "./telemetry/telemetrySender.js";
import {
  collectSystemInventory,
  getDeterministicDeviceId,
} from "./system-info.js";
import type { AppSessionView } from "./preload.js";

const API_BASE_URL = process.env.API_BASE_URL || "http://localhost:3000";
const AGENT_API_KEY = process.env.AGENT_API_KEY || "dev-agent-secret-key-12345";
const COMPANY_NAME = process.env.COMPANY_NAME || "System Monitor";
const HOSTNAME = os.hostname();

let mainWindow: BrowserWindow | null = null;
let monitorTimer: NodeJS.Timeout | null = null;
let flushTimer: NodeJS.Timeout | null = null;
let isTickRunning = false;
let currentDeviceId = HOSTNAME;

let currentSession: StoredSession | null = null;
let shiftStartedAt = new Date().toISOString();

const batcher = new TelemetryBatcher(
  currentDeviceId,
  `${API_BASE_URL}/telemetry/batch`,
  AGENT_API_KEY,
);

function buildViewState(): AppSessionView {
  return {
    authenticated: Boolean(currentSession),
    email: currentSession?.email,
    role: currentSession?.role,
    companyName: COMPANY_NAME,
    deviceName: currentDeviceId,
    shiftStartedAt,
    dailyTargetMinutes: 480,
  };
}

async function syncDeviceProfileToBackend(): Promise<void> {
  if (!currentSession?.accessToken) return;

  try {
    const inventory = await collectSystemInventory();
    if (inventory.deviceId) {
      currentDeviceId = inventory.deviceId;
      batcher.setDeviceId(currentDeviceId);
    }

    const res = await fetch(`${API_BASE_URL}/users/me/device`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${currentSession.accessToken}`,
      },
      body: JSON.stringify(inventory),
    });

    if (!res.ok) {
      console.warn(
        `[SystemInfo] Device sync returned non-OK status: ${res.status}`,
      );
    }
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
    if (!currentSession || isTickRunning) return;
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
    if (!currentSession) return;
    void batcher.flush(false);
  }, 15000);
}

function ensureAdminAccess():
  | { ok: true; token: string }
  | { ok: false; message: string } {
  if (!currentSession?.accessToken) {
    return { ok: false, message: "Not authenticated." };
  }
  if (currentSession.role !== "admin" && currentSession.role !== "manager") {
    return {
      ok: false,
      message: "Forbidden: admin or manager role required.",
    };
  }
  return { ok: true, token: currentSession.accessToken };
}

ipcMain.handle("app:get-state", () => buildViewState());

ipcMain.handle("system:get-inventory", () => collectSystemInventory());

ipcMain.handle(
  "auth:login",
  async (_event, credentials: { email: string; password: string }) => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      });

      if (!res.ok) {
        return { ok: false, message: "Invalid email or password." };
      }

      const data = (await res.json()) as {
        accessToken: string;
        role: string;
      };

      currentSession = {
        accessToken: data.accessToken,
        role: data.role,
        email: credentials.email,
      };
      shiftStartedAt = new Date().toISOString();

      saveSession(currentSession);
      batcher.setBearerToken(currentSession.accessToken);
      void syncDeviceProfileToBackend();

      return { ok: true, state: buildViewState() };
    } catch {
      return {
        ok: false,
        message: "Unable to connect to authentication server.",
      };
    }
  },
);

ipcMain.handle("auth:logout", async () => {
  await batcher.flush(true);
  clearSession();
  currentSession = null;
  batcher.setBearerToken(null);
  return buildViewState();
});

ipcMain.handle(
  "admin:get-telemetry",
  async (_event, params?: { deviceId?: string; limit?: number }) => {
    const auth = ensureAdminAccess();
    if (!auth.ok) return { ok: false, message: auth.message };

    try {
      const url = new URL(`${API_BASE_URL}/telemetry`);
      if (params?.deviceId) url.searchParams.set("deviceId", params.deviceId);
      url.searchParams.set("limit", String(params?.limit ?? 40));

      const res = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${auth.token}` },
      });

      if (!res.ok) {
        return {
          ok: false,
          message: `Failed to load telemetry (${res.status}).`,
        };
      }

      const records = await res.json();
      return { ok: true, records };
    } catch {
      return { ok: false, message: "Unable to reach telemetry API." };
    }
  },
);

ipcMain.handle(
  "admin:get-summary",
  async (_event, params?: { deviceId?: string; hours?: number }) => {
    const auth = ensureAdminAccess();
    if (!auth.ok) return { ok: false, message: auth.message };

    try {
      const url = new URL(`${API_BASE_URL}/telemetry/summary`);
      if (params?.deviceId) url.searchParams.set("deviceId", params.deviceId);
      url.searchParams.set("hours", String(params?.hours ?? 24));

      const res = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${auth.token}` },
      });

      if (!res.ok) {
        return {
          ok: false,
          message: `Failed to load summary (${res.status}).`,
        };
      }

      const users = await res.json();
      return { ok: true, users };
    } catch {
      return { ok: false, message: "Unable to reach telemetry API." };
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
    const auth = ensureAdminAccess();
    if (!auth.ok) return { ok: false, message: auth.message };

    try {
      const url = new URL(`${API_BASE_URL}/telemetry/top-apps`);
      if (params?.from) url.searchParams.set("from", params.from);
      if (params?.to) url.searchParams.set("to", params.to);
      if (params?.hours) url.searchParams.set("hours", String(params.hours));
      if (params?.deviceId) url.searchParams.set("deviceId", params.deviceId);
      if (params?.userEmail) url.searchParams.set("userEmail", params.userEmail);
      if (params?.status) url.searchParams.set("status", params.status);
      if (params?.topN) url.searchParams.set("topN", String(params.topN));

      const res = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${auth.token}` },
      });

      if (!res.ok) {
        return {
          ok: false,
          message: `Failed to load top apps (${res.status}).`,
        };
      }

      const payload = (await res.json()) as {
        range?: { from: string; to: string };
        users?: unknown[];
      };

      return {
        ok: true,
        range: payload.range,
        users: payload.users ?? [],
      };
    } catch {
      return { ok: false, message: "Unable to reach top-apps endpoint." };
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
    const auth = ensureAdminAccess();
    if (!auth.ok) return { ok: false, message: auth.message };

    try {
      const url = new URL(`${API_BASE_URL}/telemetry/user-timeline`);
      if (params?.from) url.searchParams.set("from", params.from);
      if (params?.to) url.searchParams.set("to", params.to);
      if (params?.hours) url.searchParams.set("hours", String(params.hours));
      if (params?.deviceId) url.searchParams.set("deviceId", params.deviceId);
      if (params?.userEmail) url.searchParams.set("userEmail", params.userEmail);
      if (params?.limit) url.searchParams.set("limit", String(params.limit));

      const res = await fetch(url.toString(), {
        headers: { Authorization: `Bearer ${auth.token}` },
      });

      if (!res.ok) {
        return {
          ok: false,
          message: `Failed to load user timeline (${res.status}).`,
        };
      }

      const payload = (await res.json()) as {
        range?: { from: string; to: string };
        blocks?: unknown[];
      };

      return {
        ok: true,
        range: payload.range,
        blocks: payload.blocks ?? [],
      };
    } catch {
      return { ok: false, message: "Unable to reach user-timeline endpoint." };
    }
  },
);

app.whenReady().then(async () => {
  currentDeviceId = await getDeterministicDeviceId();
  batcher.setDeviceId(currentDeviceId);

  currentSession = loadSession();
  if (currentSession?.accessToken) {
    batcher.setBearerToken(currentSession.accessToken);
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