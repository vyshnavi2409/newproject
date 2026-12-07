'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Database,
  Lock,
  Mail,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Search,
  UploadCloud,
  PackageCheck,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { ScenicHorizonBackdrop } from '@/components/ScenicHorizonBackdrop';
import { GoogleAuthButton } from '@/components/GoogleAuthButton';

const SUPER_ADMIN_DEMO = {
  label: 'Super Admin Demo Login',
  email: 'admin@dataintel.local',
  pass: 'Admin@12345',
  desc: 'Full platform governance, Excel imports, verification, CRM & approvals',
};

const HIGHLIGHTS = [
  { icon: UploadCloud, title: '10-Step Staging', desc: 'Clean imports from Excel, CSV & Sheets' },
  { icon: ShieldCheck, title: 'DNS MX & Field Audit', desc: 'Continuous verification & dedup' },
  { icon: Search, title: 'AI Search Engine', desc: 'Natural-language queries over 200k+ rows' },
  { icon: PackageCheck, title: 'Isolated Portals', desc: 'Checksummed customer deliveries' },
];

const OAUTH_MESSAGES: Record<string, string> = {
  google_not_configured: 'Google OAuth requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in backend .env.',
  invalid_state: 'Google sign-in session expired. Please try again.',
  token_exchange_failed: 'Could not verify Google token. Check your OAuth redirect URI settings.',
  unverified_google_email: 'Your Google account email must be verified to sign in.',
  google_auth_failed: 'Google authentication failed. Please try again or use email sign-in.',
};

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const errKey = params.get('oauth_error');
    if (errKey && OAUTH_MESSAGES[errKey]) {
      setError(OAUTH_MESSAGES[errKey]);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email, password);
      router.push(user.roleCode === 'customer' ? '/portal' : '/');
    } catch (err: any) {
      setError(err.message || 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-white text-zinc-900">
      <ScenicHorizonBackdrop />

      {/* Full-width Top Bar so actions sit in the top-right corner */}
      <header className="relative z-10 flex w-full items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1B1926] text-white shadow-sm">
            <Database className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-zinc-900">DataIntel</div>
            <div className="text-[11px] text-zinc-500">Enterprise Data OS</div>
          </div>
        </Link>
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-xl border border-zinc-200/80 bg-white/90 px-3.5 py-2 text-xs font-medium text-zinc-600 backdrop-blur-sm transition hover:bg-white hover:text-zinc-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
          </Link>
          <Link
            href="/signup"
            className="rounded-xl bg-[#1B1926] px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-zinc-800"
          >
            Sign Up
          </Link>
        </div>
      </header>

      {/* Centered Editorial Glass Workspace Stage */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-4 pb-16 pt-4 sm:px-6 lg:px-8">
        <div className="grid w-full items-center gap-10 lg:grid-cols-12">
          {/* Left Editorial Statement */}
          <div className="hidden space-y-6 lg:col-span-6 lg:block">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200/80 bg-white/90 px-3 py-1 text-[11px] font-semibold text-[#0284C7] shadow-sm backdrop-blur-sm">
              Welcome Back
            </span>
            <h1 className="font-editorial text-5xl font-normal leading-[1.02] tracking-tight text-zinc-900">
              One trusted hub
              <span className="block text-zinc-500">for clean institutional data.</span>
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-zinc-600">
              Sign in as Platform Admin to manage ingestion, DNS MX checks, and customer exports—or enter your isolated Customer Portal.
            </p>

            <div className="grid max-w-lg grid-cols-2 gap-3 pt-2">
              {HIGHLIGHTS.map((h) => {
                const Icon = h.icon;
                return (
                  <div
                    key={h.title}
                    className="rounded-2xl border border-white/90 bg-white/80 p-3.5 shadow-[0_4px_20px_rgba(27,25,38,0.04)] backdrop-blur-md"
                  >
                    <div className="mb-1.5 inline-flex rounded-lg border border-sky-100 bg-[#F0F9FF] p-1.5 text-[#0284C7]">
                      <Icon className="h-3.5 w-3.5" />
                    </div>
                    <div className="text-xs font-semibold text-zinc-900">{h.title}</div>
                    <p className="mt-0.5 text-[11px] text-zinc-500">{h.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Frosted Glass Auth Card */}
          <div className="mx-auto w-full max-w-md lg:col-span-6 lg:ml-auto lg:mr-0">
            <div className="rounded-3xl border border-white/90 bg-white/70 p-2.5 shadow-[0_28px_70px_rgba(27,25,38,0.12)] backdrop-blur-xl">
              <div className="rounded-2xl border border-zinc-200/75 border-t-2 border-t-[#0284C7] bg-white p-7 sm:p-8">
                <div className="mb-5">
                  <h2 className="font-editorial text-3xl font-normal tracking-tight text-zinc-900">
                    Sign in to DataIntel
                  </h2>
                  <p className="mt-1 text-xs text-zinc-500">
                    Continue with Google or sign in with your workspace email.
                  </p>
                </div>

                {error && (
                  <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                    {error}
                  </div>
                )}

                <GoogleAuthButton label="Continue with Google" />

                <div className="my-5 flex items-center gap-3">
                  <div className="h-px flex-1 bg-zinc-200/80" />
                  <span className="text-[11px] font-medium text-zinc-400">or with email</span>
                  <div className="h-px flex-1 bg-zinc-200/80" />
                </div>

                <form onSubmit={handleSubmit} className="space-y-3.5">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-700">Email Address</label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-3 h-3.5 w-3.5 text-zinc-400" />
                      <input
                        type="email"
                        name="email"
                        autoComplete="email"
                        placeholder="you@company.com"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="exec-input w-full pl-9"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-zinc-700">Password</label>
                    <div className="relative">
                      <Lock className="absolute left-3.5 top-3 h-3.5 w-3.5 text-zinc-400" />
                      <input
                        type="password"
                        name="password"
                        autoComplete="current-password"
                        placeholder="Enter password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="exec-input w-full pl-9"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="exec-btn-primary mt-1 w-full py-2.5 text-xs font-semibold"
                  >
                    {submitting ? 'Signing in...' : 'Sign In'} <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </form>

                <div className="mt-6 border-t border-zinc-100 pt-5">
                  <div className="mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    Fixed Super Admin Demo Login
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEmail(SUPER_ADMIN_DEMO.email);
                      setPassword(SUPER_ADMIN_DEMO.pass);
                    }}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      email === SUPER_ADMIN_DEMO.email
                        ? 'border-[#0284C7] bg-[#F0F9FF] ring-2 ring-[#0284C7]/15'
                        : 'border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-900">{SUPER_ADMIN_DEMO.label}</span>
                      <span className="font-mono text-[10px] text-[#0369A1]">{SUPER_ADMIN_DEMO.email}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-zinc-500">{SUPER_ADMIN_DEMO.desc}</div>
                  </button>
                  <div className="mt-4 text-center text-xs text-zinc-500">
                    New organization?{' '}
                    <Link href="/signup" className="font-semibold text-[#0284C7] hover:underline">
                      Sign Up as Customer
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
