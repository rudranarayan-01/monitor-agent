import { useEffect, useState } from 'react';
import { AdminDashboardPage } from '@/pages/AdminDashboardPage';
import { EmployeeDashboardPage } from '@/pages/EmployeeDashboardPage';
import { LoginPage } from '@/pages/LoginPage';
import type { AppSessionView, SystemInventory } from '@/types/workspace';

export function App() {
  const [state, setState] = useState<AppSessionView | null>(null);
  const [inventory, setInventory] = useState<SystemInventory | null>(null);

  useEffect(() => {
    void window.workspaceApi.getInitialState().then(setState);
    void window.workspaceApi.getInventory?.().then((inv) => {
      if (inv) setInventory(inv);
    });
  }, []);

  async function handleLogout() {
    const nextState = await window.workspaceApi.logout();
    setState(nextState);
  }

  if (!state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-xs text-zinc-500">
        Initializing workspace...
      </div>
    );
  }

  const activeDeviceName = inventory?.deviceId || state.deviceName;

  if (!state.authenticated) {
    return (
      <LoginPage
        companyName={state.companyName}
        deviceName={activeDeviceName}
        onSuccess={(nextState) => {
          setState(nextState);
          void window.workspaceApi.getInventory?.().then((inv) => {
            if (inv) setInventory(inv);
          });
        }}
      />
    );
  }

  const isPrivileged = state.role === 'admin' || state.role === 'manager';

  if (isPrivileged) {
    return (
      <AdminDashboardPage
        state={state}
        inventory={inventory}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <EmployeeDashboardPage
      state={state}
      inventory={inventory}
      onLogout={handleLogout}
    />
  );
}