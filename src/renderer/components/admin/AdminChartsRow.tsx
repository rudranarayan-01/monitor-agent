import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatClockTime, formatSecondsHuman } from "@/lib/formatters";
import type {
  AdminActivityBucket,
  AdminOrgAppShare,
} from "@/types/workspace";

interface AdminChartsRowProps {
  hourlyActivity: AdminActivityBucket[];
  appDistribution: AdminOrgAppShare[];
}

export function AdminChartsRow({
  hourlyActivity,
  appDistribution,
}: AdminChartsRowProps) {
  const maxBucketSec = Math.max(
    1,
    ...hourlyActivity.map((b) => b.activeSec + b.idleSec),
  );
  const maxAppSec = Math.max(1, ...appDistribution.map((a) => a.activeSec));

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Activity Over Time */}
      <Card className="rounded-md border-zinc-800/90 bg-[#111114] shadow-none">
        <CardHeader className="border-b border-zinc-800/70 px-4 py-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
              Active vs. Idle Over Time
            </CardTitle>
            <div className="flex items-center gap-3 text-[11px] text-zinc-400">
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-xs bg-emerald-500" />
                Active
              </span>
              <span className="flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 rounded-xs bg-amber-500/80" />
                Idle
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-4">
          {hourlyActivity.length === 0 ? (
            <div className="flex h-44 items-center justify-center text-xs text-zinc-500">
              No time buckets in selected window.
            </div>
          ) : (
            <div className="flex h-44 items-end gap-1 overflow-x-auto pt-4">
              {hourlyActivity.map((bucket) => {
                const total = bucket.activeSec + bucket.idleSec;
                const heightPct = Math.min(100, (total / maxBucketSec) * 100);
                const activeSharePct =
                  total > 0 ? (bucket.activeSec / total) * 100 : 100;

                return (
                  <div
                    key={bucket.bucketStart}
                    title={`${formatClockTime(bucket.bucketStart)} – ${formatClockTime(bucket.bucketEnd)} | Active: ${formatSecondsHuman(bucket.activeSec)}, Idle: ${formatSecondsHuman(bucket.idleSec)}`}
                    className="group flex h-full min-w-[18px] flex-1 flex-col items-center justify-end"
                  >
                    <div
                      style={{ height: `${Math.max(total > 0 ? 6 : 2, heightPct)}%` }}
                      className="flex w-full flex-col overflow-hidden rounded-t-xs bg-zinc-900"
                    >
                      {bucket.idleSec > 0 && (
                        <div
                          style={{ height: `${100 - activeSharePct}%` }}
                          className="w-full bg-amber-500/80"
                        />
                      )}
                      {bucket.activeSec > 0 && (
                        <div
                          style={{ height: `${activeSharePct}%` }}
                          className="w-full bg-emerald-500"
                        />
                      )}
                    </div>
                    <span className="mt-1.5 truncate font-mono text-[10px] text-zinc-500">
                      {formatClockTime(bucket.bucketStart).replace(/:00\s/, " ")}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Top Apps Share */}
      <Card className="rounded-md border-zinc-800/90 bg-[#111114] shadow-none">
        <CardHeader className="border-b border-zinc-800/70 px-4 py-3">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
            Top Applications Share
          </CardTitle>
        </CardHeader>
        <CardContent className="p-4">
          {appDistribution.length === 0 ? (
            <div className="flex h-44 items-center justify-center text-xs text-zinc-500">
              No application usage recorded.
            </div>
          ) : (
            <div className="h-44 space-y-2.5 overflow-y-auto pr-1">
              {appDistribution.slice(0, 6).map((app) => {
                const widthPct = Math.max(
                  2,
                  Math.min(100, (app.activeSec / maxAppSec) * 100),
                );
                const label = app.domain
                  ? `${app.domain} (${app.appName})`
                  : app.appName;

                return (
                  <div
                    key={`${app.source}-${app.appName}-${app.domain}`}
                    className="space-y-1"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="truncate font-mono text-zinc-200">
                        {label}
                      </span>
                      <span className="ml-2 shrink-0 font-mono tabular-nums text-zinc-400">
                        {formatSecondsHuman(app.activeSec)} · {app.sharePercent}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-xs bg-zinc-900">
                      <div
                        style={{ width: `${widthPct}%` }}
                        className="h-full bg-sky-500"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}