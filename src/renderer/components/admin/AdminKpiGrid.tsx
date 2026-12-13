import { Activity, PauseCircle, Users } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatSecondsHuman } from '@/lib/formatters';

interface AdminKpiGridProps {
  usersCount: number;
  totalActiveSec: number;
  totalIdleSec: number;
}

export function AdminKpiGrid({
  usersCount,
  totalActiveSec,
  totalIdleSec,
}: AdminKpiGridProps) {
  return (
    <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <Card className="border-zinc-800/80 bg-[#111114]">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
            <Users className="h-3.5 w-3.5 text-zinc-400" />
            Users Tracked
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="font-mono text-2xl font-semibold tabular-nums text-zinc-50">
            {usersCount}
          </div>
          <p className="mt-1 text-xs text-zinc-500">Active accounts in window</p>
        </CardContent>
      </Card>

      <Card className="border-zinc-800/80 bg-[#111114]">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
            <Activity className="h-3.5 w-3.5 text-emerald-400" />
            Total Active Time
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="font-mono text-2xl font-semibold tabular-nums text-zinc-50">
            {formatSecondsHuman(totalActiveSec)}
          </div>
          <p className="mt-1 text-xs text-zinc-500">Combined active usage</p>
        </CardContent>
      </Card>

      <Card className="border-zinc-800/80 bg-[#111114]">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
            <PauseCircle className="h-3.5 w-3.5 text-amber-400" />
            Total Idle Time
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="font-mono text-2xl font-semibold tabular-nums text-zinc-50">
            {formatSecondsHuman(totalIdleSec)}
          </div>
          <p className="mt-1 text-xs text-zinc-500">Combined idle duration</p>
        </CardContent>
      </Card>
    </section>
  );
}