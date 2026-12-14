import { useCallback, useEffect, useState } from "react";
import { AdminChartsRow } from "@/components/admin/AdminChartsRow";
import { AdminOverviewKpis } from "@/components/admin/AdminOverviewKpis";
import { TopAppsByUserPanel } from "@/components/admin/TopAppsByUserPanel";
import { UserTimelineDrawer } from "@/components/admin/UserTimelineDrawer";
import { AppTopbar } from "@/components/layout/AppTopbar";
import { SessionDetailsCard } from "@/components/shift/SessionDetailsCard";
import { ShiftMetricsGrid } from "@/components/shift/ShiftMetricsGrid";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  AdminOverviewPayload,
  AdminTimelineBlock,
  AdminUserTopApps,
  AppSessionView,
  SystemInventory,
} from "@/types/workspace";

interface AdminDashboardPageProps {
  state: AppSessionView;
  inventory: SystemInventory | null;
  onLogout: () => void;
}

function toDatetimeLocalValue(date: Date): string {
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function AdminDashboardPage({
  state,
  inventory,
  onLogout,
}: AdminDashboardPageProps) {
  const [deviceFilter, setDeviceFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<"active" | "idle" | "all">(
    "active",
  );

  const [fromInput, setFromInput] = useState(() =>
    toDatetimeLocalValue(new Date(Date.now() - 24 * 60 * 60 * 1000)),
  );
  const [toInput, setToInput] = useState(() =>
    toDatetimeLocalValue(new Date()),
  );

  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [statusMsg, setStatusMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const [inspectedUser, setInspectedUser] = useState<AdminUserTopApps | null>(
    null,
  );
  const [timelineBlocks, setTimelineBlocks] = useState<AdminTimelineBlock[]>([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);

  const loadOverview = useCallback(
    async (overrideRange?: { fromIso: string; toIso: string }) => {
      setLoading(true);
      setStatusMsg("");

      const fromIso =
        overrideRange?.fromIso ??
        (fromInput ? new Date(fromInput).toISOString() : undefined);
      const toIso =
        overrideRange?.toIso ??
        (toInput ? new Date(toInput).toISOString() : undefined);

      try {
        const res = await window.workspaceApi.getAdminOverview({
          from: fromIso,
          to: toIso,
          deviceId: deviceFilter.trim() || undefined,
          status: statusFilter,
          topN: 5,
        });

        if (res.ok && res.overview) {
          setOverview(res.overview);
          setStatusMsg(
            `${res.overview.users.length} users · ${res.overview.kpis.activeDevicesCount} devices (${res.overview.range.bucketMinutes}m buckets)`,
          );
        } else {
          setStatusMsg(res.message || "Failed to load admin overview.");
        }
      } catch {
        setStatusMsg("Unable to reach telemetry overview API.");
      } finally {
        setLoading(false);
      }
    },
    [deviceFilter, fromInput, statusFilter, toInput],
  );

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  function handlePresetSelect(presetHours: number) {
    const now = new Date();
    const fromDate = new Date(now.getTime() - presetHours * 60 * 60 * 1000);
    setFromInput(toDatetimeLocalValue(fromDate));
    setToInput(toDatetimeLocalValue(now));
    void loadOverview({
      fromIso: fromDate.toISOString(),
      toIso: now.toISOString(),
    });
  }

  async function handleInspectTimeline(user: AdminUserTopApps) {
    setInspectedUser(user);
    setTimelineBlocks([]);
    setLoadingTimeline(true);

    try {
      const res = await window.workspaceApi.getAdminUserTimeline({
        from: fromInput ? new Date(fromInput).toISOString() : undefined,
        to: toInput ? new Date(toInput).toISOString() : undefined,
        userEmail: user.email !== "—" ? user.email : undefined,
        deviceId: user.devices[0] || undefined,
        limit: 250,
      });
      if (res.ok) {
        setTimelineBlocks(res.blocks ?? []);
      }
    } finally {
      setLoadingTimeline(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 text-zinc-100">
      <AppTopbar
        companyName={state.companyName}
        subtitle={`${state.email ?? "admin@company.local"} • Admin Console`}
        role={state.role}
        onRefresh={() => void loadOverview()}
        isRefreshing={loading}
        onLogout={onLogout}
      />

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-4 p-5">
        <Tabs defaultValue="console" className="w-full">
          <TabsList className="rounded-md border border-zinc-800 bg-[#111114]">
            <TabsTrigger value="console" className="text-xs">
              Team Operations
            </TabsTrigger>
            <TabsTrigger value="my-shift" className="text-xs">
              My Shift &amp; Device
            </TabsTrigger>
          </TabsList>

          <TabsContent value="console" className="mt-4 space-y-4">
            <AdminOverviewKpis kpis={overview?.kpis ?? null} />

            <AdminChartsRow
              hourlyActivity={overview?.hourlyActivity ?? []}
              appDistribution={overview?.appDistribution ?? []}
            />

            <UserTimelineDrawer
              user={inspectedUser}
              blocks={timelineBlocks}
              loading={loadingTimeline}
              onClose={() => setInspectedUser(null)}
            />

            <TopAppsByUserPanel
              fromInput={fromInput}
              toInput={toInput}
              onFromChange={setFromInput}
              onToChange={setToInput}
              onPresetSelect={handlePresetSelect}
              deviceFilter={deviceFilter}
              onDeviceFilterChange={setDeviceFilter}
              statusFilter={statusFilter}
              onStatusFilterChange={setStatusFilter}
              onApply={() => void loadOverview()}
              onInspectTimeline={(u) => void handleInspectTimeline(u)}
              users={overview?.users ?? []}
              statusMessage={statusMsg}
              loading={loading}
            />
          </TabsContent>

          <TabsContent value="my-shift" className="mt-4 space-y-4">
            <ShiftMetricsGrid
              shiftStartedAt={state.shiftStartedAt}
              dailyTargetMinutes={state.dailyTargetMinutes}
            />
            <SessionDetailsCard
              companyName={state.companyName}
              email={state.email}
              role={state.role}
              deviceId={inventory?.deviceId || state.deviceName}
              inventory={inventory}
            />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}