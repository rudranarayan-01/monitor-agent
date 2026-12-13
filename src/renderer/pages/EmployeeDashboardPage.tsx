import { AppTopbar } from '@/components/layout/AppTopbar';
import { SessionDetailsCard } from '@/components/shift/SessionDetailsCard';
import { ShiftMetricsGrid } from '@/components/shift/ShiftMetricsGrid';
import type { AppSessionView, SystemInventory } from '@/types/workspace';

interface EmployeeDashboardPageProps {
  state: AppSessionView;
  inventory: SystemInventory | null;
  onLogout: () => void;
}

export function EmployeeDashboardPage({
  state,
  inventory,
  onLogout,
}: EmployeeDashboardPageProps) {
  const activeDeviceId = inventory?.deviceId || state.deviceName;

  return (
    <div className="flex min-h-screen flex-col bg-zinc-950 text-zinc-100">
      <AppTopbar
        companyName={state.companyName}
        subtitle={`${state.email ?? 'user@company.com'} • ${activeDeviceId}`}
        role={state.role}
        onLogout={onLogout}
      />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-5 p-6">
        <ShiftMetricsGrid
          shiftStartedAt={state.shiftStartedAt}
          dailyTargetMinutes={state.dailyTargetMinutes}
        />

        <SessionDetailsCard
          companyName={state.companyName}
          email={state.email}
          role={state.role}
          deviceId={activeDeviceId}
          inventory={inventory}
        />
      </main>
    </div>
  );
}