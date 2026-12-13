import { useCallback, useEffect, useState } from "react";
import { AdminKpiGrid } from "@/components/admin/AdminKpiGrid";
import { TopAppsByUserPanel } from "@/components/admin/TopAppsByUserPanel";
import { UserTimelineDrawer } from "@/components/admin/UserTimelineDrawer";
import { UserUsagePanel } from "@/components/admin/UserUsagePanel";
import { AppTopbar } from "@/components/layout/AppTopbar";
import { SessionDetailsCard } from "@/components/shift/SessionDetailsCard";
import { ShiftMetricsGrid } from "@/components/shift/ShiftMetricsGrid";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  AdminTimelineBlock,
  AdminUserSummary,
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
  const [hours, setHours] = useState(24);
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

  const [summaryUsers, setSummaryUsers] = useState<AdminUserSummary[]>([]);
  const [summaryMsg, setSummaryMsg] = useState("");
  const [loadingSummary, setLoadingSummary] = useState(false);

  const [topAppUsers, setTopAppUsers] = useState<AdminUserTopApps[]>([]);
  const [topAppsMsg, setTopAppsMsg] = useState("");
  const [loadingTopApps, setLoadingTopApps] = useState(false);

  const [inspectedUser, setInspectedUser] = useState<AdminUserTopApps | null>(
    null,
  );
  const [timelineBlocks, setTimelineBlocks] = useState<AdminTimelineBlock[]>([]);
  const [loadingTimeline, setLoadingTimeline] = useState(false);

  const loadSummaryAndTopApps = useCallback(
    async (overrideRange?: { fromIso: string; toIso: string }) => {
      setLoadingSummary(true);
      setLoadingTopApps(true);
      setSummaryMsg("");
      setTopAppsMsg("");

      const fromIso =
        overrideRange?.fromIso ??
        (fromInput ? new Date(fromInput).toISOString() : undefined);
      const toIso =
        overrideRange?.toIso ??
        (toInput ? new Date(toInput).toISOString() : undefined);
      const trimmedDevice = deviceFilter.trim() || undefined;

      try {
        const [summaryRes, topAppsRes] = await Promise.all([
          window.workspaceApi.getAdminSummary({
            hours,
            deviceId: trimmedDevice,
          }),
          window.workspaceApi.getAdminTopApps?.({
            from: fromIso,
            to: toIso,
            deviceId: trimmedDevice,
            status: statusFilter,
            topN: 5,
          }),
        ]);

        if (summaryRes.ok) {
          const list = summaryRes.users ?? [];
          setSummaryUsers(list);
          setSummaryMsg(
            `Showing ${list.length} tracked ${list.length === 1 ? "account" : "accounts"} in the last ${hours}h.`,
          );
        } else {
          setSummaryMsg(summaryRes.message || "Failed to load summary.");
        }

        if (topAppsRes?.ok) {
          const ranked = topAppsRes.users ?? [];
          setTopAppUsers(ranked);
          setTopAppsMsg(
            `Ranked top apps across ${ranked.length} ${ranked.length === 1 ? "user" : "users"} for selected window.`,
          );
        } else if (topAppsRes) {
          setTopAppsMsg(topAppsRes.message || "Failed to load top apps.");
        }
      } catch {
        setSummaryMsg("Unable to reach telemetry API.");
        setTopAppsMsg("Unable to reach telemetry API.");
      } finally {
        setLoadingSummary(false);
        setLoadingTopApps(false);
      }
    },
    [deviceFilter, fromInput, hours, statusFilter, toInput],
  );

  useEffect(() => {
    void loadSummaryAndTopApps();
  }, [loadSummaryAndTopApps]);

  function handlePresetSelect(presetHours: number) {
    const now = new Date();
    const fromDate = new Date(now.getTime() - presetHours * 60 * 60 * 1000);
    setHours(presetHours);
    setFromInput(toDatetimeLocalValue(fromDate));
    setToInput(toDatetimeLocalValue(now));
    void loadSummaryAndTopApps({
      fromIso: fromDate.toISOString(),
      toIso: now.toISOString(),
    });
  }

  async function handleInspectTimeline(user: AdminUserTopApps) {
    setInspectedUser(user);
    setTimelineBlocks([]);
    if (!window.workspaceApi.getAdminUserTimeline) return;

    setLoadingTimeline(true);
    try {
      const res = await window.workspaceApi.getAdminUserTimeline({
        from: fromInput ? new Date(fromInput).toISOString() : undefined,
        to: toInput ? new Date(toInput).toISOString() : undefined,
        userEmail: user.email !== "—" ? user.email : undefined,
        deviceId: user.devices[0] || undefined,
        limit: 200,
      });
      if (res.ok) {
        setTimelineBlocks(res.blocks ?? []);
      }
    } finally {
      setLoadingTimeline(false);
    }
  }

  const totalActiveSec = summaryUsers.reduce(
    (sum, u) => sum + (u.activeDurationSec ?? 0),
    0,
  );
  const totalIdleSec = summaryUsers.reduce(
    (sum, u) => sum + (u.idleDurationSec ?? 0),
    0,
  );

  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 text-zinc-100">
      <AppTopbar
        companyName={state.companyName}
        subtitle={`${state.email ?? "admin@company.com"} • Admin Console`}
        role={state.role}
        onRefresh={() => void loadSummaryAndTopApps()}
        isRefreshing={loadingSummary || loadingTopApps}
        onLogout={onLogout}
      />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-5 p-6">
        <Tabs defaultValue="console" className="w-full">
          <TabsList className="border border-zinc-800 bg-[#111114]">
            <TabsTrigger value="console" className="text-xs">
              Team Monitoring
            </TabsTrigger>
            <TabsTrigger value="my-shift" className="text-xs">
              My Shift &amp; Device
            </TabsTrigger>
          </TabsList>

          <TabsContent value="console" className="mt-4 space-y-5">
            <AdminKpiGrid
              usersCount={summaryUsers.length}
              totalActiveSec={totalActiveSec}
              totalIdleSec={totalIdleSec}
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
              onApply={() => void loadSummaryAndTopApps()}
              onInspectTimeline={(u) => void handleInspectTimeline(u)}
              users={topAppUsers}
              statusMessage={topAppsMsg}
              loading={loadingTopApps}
            />

            <UserTimelineDrawer
              user={inspectedUser}
              blocks={timelineBlocks}
              loading={loadingTimeline}
              onClose={() => setInspectedUser(null)}
            />

            <UserUsagePanel
              hours={hours}
              onHoursChange={setHours}
              deviceFilter={deviceFilter}
              onDeviceFilterChange={setDeviceFilter}
              onApplyFilter={() => void loadSummaryAndTopApps()}
              statusMessage={summaryMsg}
              users={summaryUsers}
              loading={loadingSummary}
            />
          </TabsContent>

          <TabsContent value="my-shift" className="mt-4 space-y-5">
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