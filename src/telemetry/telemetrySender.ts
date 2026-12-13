import os from "os";
import { app } from "electron";

export interface TelemetrySessionPayload {
  deviceId: string;
  source: "desktop_window" | "browser_tab";
  appName: string;
  windowTitle: string;
  domain?: string;
  tabTitle?: string;
  status: "active" | "idle";
  startedAt: string;
  endedAt: string;
  durationSec: number;
}

export class TelemetryBatcher {
  private current: TelemetrySessionPayload | null = null;
  private outbox: TelemetrySessionPayload[] = [];
  private isFlushing = false;
  private bearerToken: string | null = null;
  private readonly maxOutboxSize = 500;

  constructor(
    private deviceId: string,
    private readonly endpointUrl: string,
    private readonly agentApiKey: string,
  ) {}

  setDeviceId(deviceId: string): void {
    const normalized = deviceId.trim();
    if (!normalized || normalized === this.deviceId) return;

    this.deviceId = normalized;
    if (this.current) {
      this.current.deviceId = normalized;
    }
    for (const item of this.outbox) {
      item.deviceId = normalized;
    }
  }

  setBearerToken(token: string | null): void {
    this.bearerToken = token;
  }

  recordSnapshot(
    snapshot: {
      appName: string;
      windowTitle: string;
      domain?: string;
      tabTitle?: string;
      idleSeconds: number;
    },
    now: Date = new Date(),
  ) {
    const status: "active" | "idle" =
      snapshot.idleSeconds >= 300 ? "idle" : "active";
    const isoNow = now.toISOString();
    const domain = snapshot.domain ?? "";
    const tabTitle = snapshot.tabTitle ?? "";

    if (!this.current) {
      this.current = {
        deviceId: this.deviceId,
        source: "desktop_window",
        appName: snapshot.appName,
        windowTitle: snapshot.windowTitle,
        domain,
        tabTitle,
        status,
        startedAt: isoNow,
        endedAt: isoNow,
        durationSec: 0,
      };
      return;
    }

    const sameState =
      this.current.appName === snapshot.appName &&
      this.current.windowTitle === snapshot.windowTitle &&
      (this.current.domain ?? "") === domain &&
      (this.current.tabTitle ?? "") === tabTitle &&
      this.current.status === status;

    if (sameState) {
      this.current.endedAt = isoNow;
      this.current.durationSec = Math.max(
        0,
        Math.round(
          (new Date(this.current.endedAt).getTime() -
            new Date(this.current.startedAt).getTime()) /
            1000,
        ),
      );
      return;
    }

    this.current.endedAt = isoNow;
    this.current.durationSec = Math.max(
      1,
      Math.round(
        (new Date(this.current.endedAt).getTime() -
          new Date(this.current.startedAt).getTime()) /
          1000,
      ),
    );
    this.outbox.push(this.current);

    this.current = {
      deviceId: this.deviceId,
      source: "desktop_window",
      appName: snapshot.appName,
      windowTitle: snapshot.windowTitle,
      domain,
      tabTitle,
      status,
      startedAt: isoNow,
      endedAt: isoNow,
      durationSec: 0,
    };
  }

  private enqueueFailedBatch(batch: TelemetrySessionPayload[]): void {
    this.outbox.unshift(...batch);
    if (this.outbox.length > this.maxOutboxSize) {
      const overflow = this.outbox.length - this.maxOutboxSize;
      this.outbox.splice(0, overflow);
      console.warn(
        `[Sync] Outbox exceeded ${this.maxOutboxSize}; dropped ${overflow} oldest events.`,
      );
    }
  }

  async flush(includeActive = false): Promise<void> {
    if (this.isFlushing) return;
    this.isFlushing = true;

    try {
      if (includeActive && this.current) {
        const nowIso = new Date().toISOString();
        this.current.endedAt = nowIso;
        this.current.durationSec = Math.max(
          0,
          Math.round(
            (new Date(this.current.endedAt).getTime() -
              new Date(this.current.startedAt).getTime()) /
              1000,
          ),
        );
        this.outbox.push({ ...this.current });
        this.current.startedAt = nowIso;
        this.current.endedAt = nowIso;
        this.current.durationSec = 0;
      }

      while (this.outbox.length > 0) {
        const batchToSend = this.outbox.splice(0, 50);

        const headers: Record<string, string> = {
          "Content-Type": "application/json",
          "x-device-id": this.deviceId,
        };

        if (this.bearerToken) {
          headers.Authorization = `Bearer ${this.bearerToken}`;
        } else {
          headers["x-agent-key"] = this.agentApiKey;
        }

        const deviceMeta = {
          hostname: os.hostname(),
          platform: os.platform(),
          osRelease: os.release(),
          arch: os.arch(),
          agentVersion: app.getVersion(),
        };

        try {
          const res = await fetch(this.endpointUrl, {
            method: "POST",
            headers,
            body: JSON.stringify({
              deviceMeta,
              events: batchToSend,
            }),
          });

          if (!res.ok) {
            throw new Error(`Telemetry request failed with status ${res.status}`);
          }

          const result = await res.json();
          console.log("[Sync] Flushed batch to MongoDB:", result);
        } catch (error) {
          this.enqueueFailedBatch(batchToSend);
          console.warn("[Sync] Failed to flush telemetry batch.", error);
          break;
        }
      }
    } finally {
      this.isFlushing = false;
    }
  }
}