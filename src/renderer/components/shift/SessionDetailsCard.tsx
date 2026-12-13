import { Building2, Cpu, Laptop, Mail, Shield } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import type { SystemInventory } from '@/types/workspace';

interface SessionDetailsCardProps {
  companyName: string;
  email?: string;
  role?: string;
  deviceId: string;
  inventory: SystemInventory | null;
}

export function SessionDetailsCard({
  companyName,
  email,
  role,
  deviceId,
  inventory,
}: SessionDetailsCardProps) {
  return (
    <Card className="border-zinc-800/80 bg-[#111114]">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="text-sm font-medium text-zinc-100">
          Session &amp; Workstation Details
        </CardTitle>
        <Badge
          variant="outline"
          className="border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
        >
          <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400" />
          Clocked In
        </Badge>
      </CardHeader>

      <Separator className="bg-zinc-800/80" />

      <CardContent className="pt-4">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-zinc-800/70 bg-zinc-950/60 p-3">
            <dt className="flex items-center gap-1.5 text-xs text-zinc-500">
              <Building2 className="h-3.5 w-3.5" />
              Organization
            </dt>
            <dd className="mt-1 text-sm font-medium text-zinc-100">{companyName}</dd>
          </div>

          <div className="rounded-lg border border-zinc-800/70 bg-zinc-950/60 p-3">
            <dt className="flex items-center gap-1.5 text-xs text-zinc-500">
              <Mail className="h-3.5 w-3.5" />
              Signed-in Account
            </dt>
            <dd className="mt-1 truncate text-sm font-medium text-zinc-100">
              {email || '—'}
            </dd>
          </div>

          <div className="rounded-lg border border-zinc-800/70 bg-zinc-950/60 p-3">
            <dt className="flex items-center gap-1.5 text-xs text-zinc-500">
              <Shield className="h-3.5 w-3.5" />
              Access Role
            </dt>
            <dd className="mt-1 text-sm font-medium capitalize text-zinc-100">
              {role || '—'}
            </dd>
          </div>

          <div className="rounded-lg border border-zinc-800/70 bg-zinc-950/60 p-3">
            <dt className="flex items-center gap-1.5 text-xs text-zinc-500">
              <Laptop className="h-3.5 w-3.5" />
              Assigned Device ID
            </dt>
            <dd className="mt-1 font-mono text-sm font-medium text-zinc-100">
              {inventory?.deviceId || deviceId || '—'}
            </dd>
          </div>

          {inventory && (
            <div className="rounded-lg border border-zinc-800/70 bg-zinc-950/60 p-3 sm:col-span-2">
              <dt className="flex items-center gap-1.5 text-xs text-zinc-500">
                <Cpu className="h-3.5 w-3.5" />
                Hardware &amp; OS Fingerprint
              </dt>
              <dd className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-300">
                <span>{inventory.model || inventory.hostname}</span>
                <span className="text-zinc-600">•</span>
                <span className="font-mono text-zinc-400">
                  SN: {inventory.serialNumber || 'N/A'}
                </span>
                <span className="text-zinc-600">•</span>
                <span>
                  {inventory.osName} ({inventory.osVersion})
                </span>
                <span className="text-zinc-600">•</span>
                <span>
                  {inventory.cpuCores} Cores / {inventory.totalRamGb} GB RAM
                </span>
              </dd>
            </div>
          )}
        </dl>
      </CardContent>
    </Card>
  );
}