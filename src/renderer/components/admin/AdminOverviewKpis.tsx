import { Card, CardContent } from "@/components/ui/card";
import { formatSecondsHuman } from "@/lib/formatters";
import type { AdminOverviewPayload } from "@/types/workspace";

interface AdminOverviewKpisProps {
  kpis: AdminOverviewPayload["kpis"] | null;
}

export function AdminOverviewKpis({ kpis }: AdminOverviewKpisProps) {
  const topAppLabel = kpis?.topOrgApp
    ? kpis.topOrgApp.domain
      ? `${kpis.topOrgApp.domain} (${kpis.topOrgApp.appName})`
      : kpis.topOrgApp.appName
    : "—";

  const items = [
    {
      label: "Tracked Users",
      value: kpis ? String(kpis.trackedUsersCount) : "0",
      sub: kpis ? `${kpis.activeDevicesCount} devices` : "0 devices",
    },
    {
      label: "Active Time",
      value: formatSecondsHuman(kpis?.totalActiveSec ?? 0),
      sub: `${kpis?.focusRatioPercent ?? 0}% focus ratio`,
    },
    {
      label: "Idle Time",
      value: formatSecondsHuman(kpis?.totalIdleSec ?? 0),
      sub: "Across selected range",
    },
    {
      label: "Top Org App",
      value: topAppLabel,
      sub: kpis?.topOrgApp
        ? `${formatSecondsHuman(kpis.topOrgApp.activeSec)} (${kpis.topOrgApp.sharePercent}%)`
        : "No usage data",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((item) => (
        <Card
          key={item.label}
          className="rounded-md border-zinc-800/90 bg-[#111114] shadow-none"
        >
          <CardContent className="p-4">
            <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
              {item.label}
            </div>
            <div className="mt-1.5 truncate font-mono text-lg font-semibold tabular-nums text-zinc-100">
              {item.value}
            </div>
            <div className="mt-1 text-xs text-zinc-400">{item.sub}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}