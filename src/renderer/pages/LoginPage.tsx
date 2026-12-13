import { useState, type FormEvent } from 'react';
import { Lock, Monitor } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { AppSessionView } from '@/types/workspace';

interface LoginPageProps {
  companyName: string;
  deviceName: string;
  onSuccess: (nextState: AppSessionView) => void;
}

export function LoginPage({ companyName, deviceName, onSuccess }: LoginPageProps) {
  const [email, setEmail] = useState('admin@email.local');
  const [password, setPassword] = useState('Admin@12345');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter your work email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await window.workspaceApi.login({
        email: email.trim(),
        password,
      });

      if (!res.ok || !res.state) {
        setError(res.message || 'Invalid email or password.');
        return;
      }

      onSuccess(res.state);
    } catch {
      setError('Unable to connect to authentication server.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-950 p-6 text-zinc-100">
      <Card className="w-full max-w-sm border-zinc-800/90 bg-[#111114] shadow-2xl">
        <CardHeader className="space-y-1.5 pb-4">
          <div className="flex items-center gap-2 text-xs font-medium text-zinc-400">
            <span className="flex h-6 w-6 items-center justify-center rounded-md border border-zinc-800 bg-zinc-900">
              <Lock className="h-3.5 w-3.5 text-zinc-200" />
            </span>
            <span>{companyName}</span>
          </div>
          <h1 className="pt-2 text-lg font-semibold tracking-tight text-zinc-50">
            Sign in to your workspace
          </h1>
          <p className="text-xs text-zinc-400">
            Use your organization credentials to start your work session.
          </p>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="emailInput" className="text-xs text-zinc-300">
                Work email
              </Label>
              <Input
                id="emailInput"
                type="email"
                autoComplete="username"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-9 border-zinc-800 bg-zinc-950 text-sm text-zinc-100 placeholder:text-zinc-600"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="passwordInput" className="text-xs text-zinc-300">
                Password
              </Label>
              <Input
                id="passwordInput"
                type="password"
                autoComplete="current-password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-9 border-zinc-800 bg-zinc-950 text-sm text-zinc-100 placeholder:text-zinc-600"
                required
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300"
              >
                {error}
              </p>
            )}

            <Button
              type="submit"
              disabled={submitting}
              className="h-9 w-full bg-zinc-100 text-xs font-semibold text-zinc-950 hover:bg-white"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>
        </CardContent>

        <CardFooter className="flex items-center justify-between border-t border-zinc-800/80 pt-3.5 text-xs text-zinc-500">
          <span className="flex items-center gap-1.5">
            <Monitor className="h-3.5 w-3.5" />
            Workstation
          </span>
          <span className="font-mono text-zinc-300">{deviceName || '—'}</span>
        </CardFooter>
      </Card>
    </main>
  );
}