import { X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatClockTime, formatSecondsHuman } from "@/lib/formatters";
import type { AdminTimelineBlock, AdminUserTopApps } from "@/types/workspace";

interface UserTimelineDrawerProps {
  user: AdminUserTopApps | null;
  blocks: AdminTimelineBlock[];
  loading: boolean;
  onClose: () => void;
}

export function UserTimelineDrawer({
  user,
  blocks,
  loading,
  onClose,
}: UserTimelineDrawerProps) {
  if (!user) return null;

  return (
    <Card className="border-zinc-700/80 bg-[#111114]">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <div>
          <CardTitle className="text-sm font-medium text-zinc-100">
            Time-to-Time Activity Timeline — {user.email !== "—" ? user.email : user.userName}
          </CardTitle>
          <p className="mt-0.5 font-mono text-xs text-zinc-400">
            Devices: {user.devices.join(", ") || "—"}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          className="h-8 border-zinc-800 bg-zinc-900 text-xs text-zinc-300 hover:bg-zinc-800"
        >
          <X className="mr-1 h-3.5 w-3.5" />
          Close
        </Button>
      </CardHeader>

      <CardContent>
        {loading ? (
          <div className="py-8 text-center text-xs text-zinc-500">
            Loading chronological blocks...
          </div>
        ) : blocks.length === 0 ? (
          <div className="py-8 text-center text-xs text-zinc-500">
            No timeline blocks found for this user in the selected range.
          </div>
        ) : (
          <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
            {blocks.map((block, idx) => (
              <div
                key={`${block.startedAt}-${block.appName}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-zinc-800/80 bg-zinc-950/80 px-3 py-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-zinc-400">
                      {formatClockTime(block.startedAt)} –{" "}
                      {formatClockTime(block.endedAt)}
                    </span>
                    <span className="truncate font-mono font-medium text-zinc-100">
                      {block.domain
                        ? `${block.domain} (${block.appName})`
                        : block.appName}
                    </span>
                    <Badge
                      variant="outline"
                      className={
                        block.status === "idle"
                          ? "border-amber-500/30 bg-amber-500/10 text-[10px] text-amber-300"
                          : "border-emerald-500/30 bg-emerald-500/10 text-[10px] text-emerald-300"
                      }
                    >
                      {block.status}
                    </Badge>
                  </div>
                  {(block.windowTitle || block.tabTitle) && (
                    <p className="mt-0.5 truncate text-[11px] text-zinc-500">
                      {block.tabTitle || block.windowTitle}
                    </p>
                  )}
                </div>

                <span className="font-mono text-xs tabular-nums text-zinc-300">
                  {formatSecondsHuman(block.durationSec)}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}