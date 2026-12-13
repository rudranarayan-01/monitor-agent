import { useState } from "react";
import { Award, Clock, Layers, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatClockTime, formatSecondsHuman } from "@/lib/formatters";
import type { AdminUserTopApps } from "@/types/workspace";

interface TopAppsByUserPanelProps {
  fromInput: string;
  toInput: string;
  onFromChange: (val: string) => void;
  onToChange: (val: string) => void;
  onPresetSelect: (presetHours: number) => void;
  deviceFilter: string;
  onDeviceFilterChange: (val: string) => void;
  statusFilter: "active" | "idle" | "all";
  onStatusFilterChange: (val: "active" | "idle" | "all") => void;
  onApply: () => void;
  onInspectTimeline: (user: AdminUserTopApps) => void;
  users: AdminUserTopApps[];
  statusMessage: string;
  loading: boolean;
}

export function TopAppsByUserPanel({
  fromInput,
  toInput,
  onFromChange,
  onToChange,
  onPresetSelect,
  deviceFilter,
  onDeviceFilterChange,
  statusFilter,
  onStatusFilterChange,
  onApply,
  onInspectTimeline,
  users,
  statusMessage,
  loading,
}: TopAppsByUserPanelProps) {
  const [selectedUserKey, setSelectedUserKey] = useState<string | null>(null);

  return (
    <Card className="border-zinc-800/80 bg-[#111114]">
      <CardHeader className="space-y-3 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-sm font-medium text-zinc-100">
              Most Used App &amp; Time Windows by User
            </CardTitle>
            {statusMessage && (
              <p className="mt-1 text-xs text-zinc-400">{statusMessage}</p>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {[
              { label: "Last 24h", hours: 24 },
              { label: "Last 7d", hours: 168 },
              { label: "Last 30d", hours: 720 },
            ].map((p) => (
              <Button
                key={p.hours}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onPresetSelect(p.hours)}
                className="h-7 border-zinc-800 bg-zinc-950 px-2.5 text-[11px] text-zinc-300 hover:bg-zinc-800"
              >
                {p.label}
              </Button>
            ))}
          </div>
        </div>

        {/* Custom Time Range & Filters */}
        <div className="grid grid-cols-1 gap-2.5 rounded-lg border border-zinc-800/70 bg-zinc-950/60 p-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1">
            <label className="block text-[11px] text-zinc-500">From Time</label>
            <Input
              type="datetime-local"
              value={fromInput}
              onChange={(e) => onFromChange(e.target.value)}
              className="h-8 border-zinc-800 bg-zinc-900 text-xs text-zinc-200"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] text-zinc-500">To Time</label>
            <Input
              type="datetime-local"
              value={toInput}
              onChange={(e) => onToChange(e.target.value)}
              className="h-8 border-zinc-800 bg-zinc-900 text-xs text-zinc-200"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] text-zinc-500">Usage Mode</label>
            <select
              value={statusFilter}
              onChange={(e) =>
                onStatusFilterChange(
                  e.target.value as "active" | "idle" | "all",
                )
              }
              className="h-8 w-full rounded-md border border-zinc-800 bg-zinc-900 px-2.5 text-xs text-zinc-200"
            >
              <option value="active">Active Only</option>
              <option value="all">Active + Idle</option>
              <option value="idle">Idle Only</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] text-zinc-500">Device ID</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-500" />
              <Input
                type="text"
                value={deviceFilter}
                onChange={(e) => onDeviceFilterChange(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && onApply()}
                placeholder="RUDRA_..."
                className="h-8 border-zinc-800 bg-zinc-900 pl-8 font-mono text-xs text-zinc-200"
              />
            </div>
          </div>

          <div className="flex items-end">
            <Button
              type="button"
              onClick={onApply}
              disabled={loading}
              className="h-8 w-full bg-zinc-100 text-xs font-semibold text-zinc-950 hover:bg-white"
            >
              {loading ? "Loading..." : "Apply Range"}
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {users.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-800 py-10 text-center text-xs text-zinc-500">
            {loading
              ? "Aggregating user app usage..."
              : "No telemetry records found in this time range."}
          </div>
        ) : (
          <div className="space-y-3.5">
            {users.map((u) => {
              const isExpanded = selectedUserKey === u.userKey;
              const top = u.mostUsedApp;

              return (
                <div
                  key={u.userKey}
                  className="rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-zinc-100">
                          {u.email !== "—" ? u.email : u.userName}
                        </span>
                        {u.devices.map((dev) => (
                          <Badge
                            key={dev}
                            variant="outline"
                            className="border-zinc-800 bg-zinc-900 font-mono text-[11px] text-zinc-300"
                          >
                            {dev}
                          </Badge>
                        ))}
                      </div>
                      <p className="mt-1 font-mono text-xs text-zinc-400">
                        Active: {formatSecondsHuman(u.totalActiveSec)} · Idle:{" "}
                        {formatSecondsHuman(u.totalIdleSec)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setSelectedUserKey(isExpanded ? null : u.userKey)
                        }
                        className="h-7 border-zinc-800 bg-zinc-900 text-xs text-zinc-300 hover:bg-zinc-800"
                      >
                        <Layers className="mr-1 h-3 w-3" />
                        {isExpanded
                          ? "Hide Top Apps"
                          : `Top Apps (${u.topApps.length})`}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onInspectTimeline(u)}
                        className="h-7 border-zinc-800 bg-zinc-900 text-xs text-zinc-300 hover:bg-zinc-800"
                      >
                        <Clock className="mr-1 h-3 w-3" />
                        Timeline
                      </Button>
                    </div>
                  </div>

                  {/* Most Used App Highlight + Exact Time Windows */}
                  {top ? (
                    <div className="mt-3 rounded-md border border-zinc-800/70 bg-[#111114] p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Award className="h-4 w-4 text-emerald-400" />
                          <span className="text-xs font-medium text-zinc-400">
                            Most Used:
                          </span>
                          <span className="font-mono text-xs font-semibold text-zinc-100">
                            {top.domain ? `${top.domain} (${top.appName})` : top.appName}
                          </span>
                        </div>

                        <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                          <span className="text-emerald-400">
                            {formatSecondsHuman(top.activeSec)} active
                          </span>
                          <span className="text-zinc-500">
                            ({top.sharePercent}%)
                          </span>
                        </div>
                      </div>

                      {top.windows.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-zinc-500">
                            Time slots:
                          </span>
                          {top.windows.map((win, wIdx) => (
                            <span
                              key={`${win.from}-${wIdx}`}
                              className="rounded border border-zinc-800 bg-zinc-950 px-2 py-0.5 font-mono text-[11px] text-zinc-300"
                            >
                              {formatClockTime(win.from)} –{" "}
                              {formatClockTime(win.to)} (
                              {formatSecondsHuman(win.durationSec)})
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-zinc-500">
                      No matching app usage recorded in this window.
                    </p>
                  )}

                  {/* Expanded Top Apps Breakdown */}
                  {isExpanded && u.topApps.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-zinc-800/70 pt-3">
                      {u.topApps.map((appItem, idx) => (
                        <div
                          key={`${appItem.appName}-${appItem.domain}-${idx}`}
                          className="flex flex-wrap items-center justify-between gap-2 rounded border border-zinc-800/60 bg-zinc-900/50 px-3 py-2 text-xs"
                        >
                          <div>
                            <span className="font-mono font-medium text-zinc-200">
                              #{idx + 1} {appItem.appName}
                            </span>
                            {appItem.domain && (
                              <span className="ml-2 text-zinc-400">
                                ({appItem.domain})
                              </span>
                            )}
                          </div>
                          <div className="font-mono tabular-nums text-zinc-300">
                            {formatSecondsHuman(appItem.activeSec)} active ·{" "}
                            {appItem.sharePercent}%
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}