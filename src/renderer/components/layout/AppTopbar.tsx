import { LogOut, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface AppTopbarProps {
  companyName: string;
  subtitle: string;
  role?: string;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onLogout: () => void;
}

export function AppTopbar({
  companyName,
  subtitle,
  role,
  onRefresh,
  isRefreshing,
  onLogout,
}: AppTopbarProps) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-zinc-800/80 bg-[#0c0c0e] px-6">
      <div className="flex items-center gap-3">
        <div className="flex h-7 w-7 items-center justify-center rounded-md border border-zinc-800 bg-zinc-900">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold tracking-tight text-zinc-100">
              {companyName}
            </span>
            {role && (
              <Badge
                variant="outline"
                className="h-5 border-zinc-800 bg-zinc-900/90 px-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400"
              >
                {role}
              </Badge>
            )}
          </div>
          <p className="text-xs text-zinc-400">{subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {onRefresh && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="h-8 border-zinc-800 bg-zinc-900/80 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100"
          >
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onLogout}
          className="h-8 border-zinc-800 bg-zinc-900/80 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100"
        >
          <LogOut className="mr-1.5 h-3.5 w-3.5" />
          Sign Out
        </Button>
      </div>
    </header>
  );
}