'use client';

import { ArrowRight, Eye, EyeOff, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

interface AdminLoginFormProps {
  initialSetupRequired: boolean;
  nextPath: string;
}

function sanitizeNextPath(raw: string): string {
  if (!raw || !raw.startsWith('/admin') || raw.startsWith('//') || raw.startsWith('/admin/login')) {
    return '/admin';
  }
  return raw;
}

export function AdminLoginForm({
  initialSetupRequired,
  nextPath,
}: AdminLoginFormProps) {
  const router = useRouter();
  const [setupMode, setSetupMode] = useState(initialSetupRequired);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const safeNext = sanitizeNextPath(nextPath);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Enter a valid administrator email address.');
      return;
    }

    if (!password) {
      setError('Enter your password.');
      return;
    }

    if (setupMode) {
      if (password.length < 10) {
        setError('Administrator password must be at least 10 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const endpoint = setupMode ? '/api/admin/auth/setup' : '/api/admin/auth/login';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'mirelle-admin',
        },
        credentials: 'same-origin',
        body: JSON.stringify({ email: trimmedEmail, password }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        setupRequired?: boolean;
      };

      if (!response.ok || !payload.ok) {
        if (payload.setupRequired) {
          setSetupMode(true);
        }
        setError(payload.error ?? 'Authentication failed. Check your credentials and try again.');
        setSubmitting(false);
        return;
      }

      router.replace(safeNext);
      router.refresh();
    } catch {
      setError('Unable to reach the server. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-[420px]">
      <div className="rounded-[20px] border border-[#292929] bg-[#121212] p-7 sm:p-9 shadow-[0_32px_80px_-36px_rgba(0,0,0,0.9)]">
        {/* Mirelle Monogram + Private Console Eyebrow */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#C6A783]/35 bg-[#C6A783]/10 mb-4">
            <span aria-hidden="true" className="font-serif text-[26px] leading-none text-[#C6A783]">
              M
            </span>
          </div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[#C6A783]">
            Mirelle · Private Console
          </p>
          <h1 className="mt-2 font-serif text-[28px] leading-[1.12] tracking-[-0.015em] text-[#F2F0EC]">
            {setupMode ? 'Claim admin access' : 'Administrator sign in'}
          </h1>
          <p className="mt-2 text-[13px] leading-[1.55] text-[#A5A19B]">
            {setupMode
              ? 'No administrator credentials are configured yet. Set the initial password for this preview session.'
              : 'Restricted studio console for catalogue, eyewear, and styling curation.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="admin-email"
              className="block text-[11.5px] font-medium uppercase tracking-[0.12em] text-[#A5A19B]"
            >
              Email
            </label>
            <input
              id="admin-email"
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              disabled={submitting}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@mirelle.studio"
              className="w-full h-11 rounded-xl border border-[#292929] bg-[#0B0B0B] px-3.5 text-[14px] text-[#F2F0EC] placeholder:text-[#66625D] transition-colors focus:border-[#C6A783] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-password"
              className="block text-[11.5px] font-medium uppercase tracking-[0.12em] text-[#A5A19B]"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="admin-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={setupMode ? 'new-password' : 'current-password'}
                required
                disabled={submitting}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={setupMode ? 'At least 10 characters' : 'Enter password'}
                className="w-full h-11 rounded-xl border border-[#292929] bg-[#0B0B0B] pl-3.5 pr-11 text-[14px] text-[#F2F0EC] placeholder:text-[#66625D] transition-colors focus:border-[#C6A783] focus:outline-none disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#8C8882] hover:text-[#F2F0EC] hover:bg-[#1E1E1E] transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {setupMode && (
            <div className="space-y-1.5">
              <label
                htmlFor="admin-password-confirm"
                className="block text-[11.5px] font-medium uppercase tracking-[0.12em] text-[#A5A19B]"
              >
                Confirm password
              </label>
              <input
                id="admin-password-confirm"
                name="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                required
                disabled={submitting}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="w-full h-11 rounded-xl border border-[#292929] bg-[#0B0B0B] px-3.5 text-[14px] text-[#F2F0EC] placeholder:text-[#66625D] transition-colors focus:border-[#C6A783] focus:outline-none disabled:opacity-60"
              />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-400/30 bg-red-950/35 px-3.5 py-2.5 text-[12.5px] leading-[1.5] text-red-200"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-[#C6A783] px-5 text-[13.5px] font-semibold text-[#080808] transition-colors hover:bg-[#D4B999] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{setupMode ? 'Creating session...' : 'Signing in...'}</span>
              </>
            ) : (
              <>
                <span>{setupMode ? 'Set password & enter console' : 'Sign in'}</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#242424] flex items-center justify-center gap-2 text-[11.5px] text-[#8C8882]">
          {setupMode ? (
            <>
              <ShieldCheck className="h-3.5 w-3.5 text-[#C6A783]" />
              <span>One-time setup · Locks automatically after saving</span>
            </>
          ) : (
            <>
              <Lock className="h-3.5 w-3.5 text-[#C6A783]" />
              <span>Private administrator access only</span>
            </>
          )}
        </div>
      </div>

      {setupMode && (
        <p className="mt-4 px-2 text-center text-[11.5px] leading-[1.55] text-[#7D7973]">
          For persistent production sign-in, set <code className="text-[#C6A783]">ADMIN_EMAIL</code> and{' '}
          <code className="text-[#C6A783]">ADMIN_PASSWORD</code> in server environment variables.
        </p>
      )}
    </div>
  );
}
