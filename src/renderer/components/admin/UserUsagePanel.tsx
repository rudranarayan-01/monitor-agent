import { Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { formatSecondsHuman } from '@/lib/formatters';
import type { UserTelemetrySummary } from '@/types/workspace';

interface UserUsagePanelProps {
  hours: number;
  onHoursChange: (hours: number) => void;
  deviceFilter: string;
  onDeviceFilterChange: (value: string) => void;
  onApplyFilter: () => void;
  statusMessage: string;
  users: UserTelemetrySummary[];
  loading: boolean;
}

export function UserUsagePanel({
  hours,
  onHoursChange,
  deviceFilter,
  onDeviceFilterChange,
  onApplyFilter,
  statusMessage,
  users,
  loading,
}: UserUsagePanelProps) {
  return (
    <Card className="border-zinc-800/80 bg-[#111114]">
      <CardHeader className="flex flex-col gap-3 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-sm font-medium text-zinc-100">
            User-Wise Application Usage
          </CardTitle>
          {statusMessage && (
            <p className="mt-1 text-xs text-zinc-400">{statusMessage}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Time window"
            value={hours}
            onChange={(e) => onHoursChange(Number(e.target.value))}
            className="h-8 rounded-md border border-zinc-800 bg-zinc-950 px-2.5 text-xs text-zinc-200 focus:border-zinc-600 focus:outline-none"
          >
            <option value={24}>Last 24h</option>
            <option value={168}>Last 7 days</option>
            <option value={720}>Last 30 days</option>
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-500" />
            <Input
              type="text"
              value={deviceFilter}
              onChange={(e) => onDeviceFilterChange(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && onApplyFilter()}
              placeholder="Filter by deviceId..."
              className="h-8 w-44 border-zinc-800 bg-zinc-950 pl-8 font-mono text-xs text-zinc-200 placeholder:text-zinc-500"
            />
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onApplyFilter}
            disabled={loading}
            className="h-8 border-zinc-800 bg-zinc-900 text-xs text-zinc-200 hover:bg-zinc-800"
          >
            Apply
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        {users.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-800 py-10 text-center text-xs text-zinc-500">
            {loading ? 'Loading telemetry summary...' : 'No usage summary loaded yet.'}
          </div>
        ) : (
          <div className="space-y-3">
            {users.map((u, idx) => (
              <div
                key={`${u.deviceId}-${u.email ?? idx}`}
                className="rounded-lg border border-zinc-800/80 bg-zinc-950/70 p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-medium text-zinc-100">
                      {u.email || u.userId || 'Unassigned Session'}
                    </span>
                    <Badge
                      variant="outline"
                      className="border-zinc-800 bg-zinc-900 font-mono text-[11px] text-zinc-300"
                    >
                      {u.deviceId || 'UNKNOWN_DEVICE'}
                    </Badge>
                  </div>

                  <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                    <span className="text-emerald-400">
                      Active: {formatSecondsHuman(u.activeSec)}
                    </span>
                    <span className="text-amber-400">
                      Idle: {formatSecondsHuman(u.idleSec)}
                    </span>
                  </div>
                </div>

                {u.topApps && u.topApps.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-zinc-800/60 pt-2.5">
                    {u.topApps.slice(0, 6).map((appItem, appIdx) => (
                      <span
                        key={`${appItem.appName}-${appIdx}`}
                        className="inline-flex items-center gap-1.5 rounded border border-zinc-800/80 bg-zinc-900/90 px-2 py-0.5 text-[11px] text-zinc-300"
                      >
                        <span className="max-w-[140px] truncate font-medium">
                          {appItem.domain || appItem.appName}
                        </span>
                        <span className="font-mono text-zinc-500">
                          {formatSecondsHuman(appItem.activeSec)}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}