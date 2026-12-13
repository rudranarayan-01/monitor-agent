import { Clock, Target } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useShiftTimer } from '@/hooks/useShiftTimer';
import {
  formatClockTime,
  formatMinutesCompact,
  formatStopwatch,
} from '@/lib/formatters';

interface ShiftMetricsGridProps {
  shiftStartedAt: string;
  dailyTargetMinutes: number;
}

export function ShiftMetricsGrid({
  shiftStartedAt,
  dailyTargetMinutes,
}: ShiftMetricsGridProps) {
  const { elapsedSec, progressPercent, remainingMinutes } = useShiftTimer(
    shiftStartedAt,
    dailyTargetMinutes,
  );

  return (
    <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <Card className="border-zinc-800/80 bg-[#111114]">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
            <Clock className="h-3.5 w-3.5 text-zinc-400" />
            Current Shift Duration
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-zinc-50">
            {formatStopwatch(elapsedSec)}
          </div>
          <p className="mt-1.5 text-xs text-zinc-400">
            Started today at{' '}
            <span className="font-mono text-zinc-200">
              {formatClockTime(shiftStartedAt)}
            </span>
          </p>
        </CardContent>
      </Card>

      <Card className="border-zinc-800/80 bg-[#111114]">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-zinc-400">
            <Target className="h-3.5 w-3.5 text-zinc-400" />
            Standard Daily Schedule
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-baseline justify-between">
            <div className="font-mono text-3xl font-semibold tracking-tight tabular-nums text-zinc-50">
              {formatMinutesCompact(dailyTargetMinutes)}
            </div>
            <span className="font-mono text-xs tabular-nums text-zinc-400">
              {progressPercent}%
            </span>
          </div>

          <div
            className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800"
            aria-hidden="true"
          >
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <p className="mt-2 text-xs text-zinc-400">
            {remainingMinutes > 0
              ? `${formatMinutesCompact(remainingMinutes)} remaining in standard shift`
              : 'Standard daily shift target completed'}
          </p>
        </CardContent>
      </Card>
    </section>
  );
}