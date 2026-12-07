'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Database, Lock, Mail, UploadCloud, ShieldCheck, Search, PackageCheck, ArrowRight, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { ScenicHorizonBackdrop } from '@/components/ScenicHorizonBackdrop';

const DEMO_ACCOUNTS = [
  { label: 'Platform Admin', email: 'admin@dataintel.local', pass: 'Admin@12345', desc: 'Full database, imports, CRM, orders & settings' },
  { label: 'Customer Portal', email: 'customer@acmehire.com', pass: 'Customer@12345', desc: 'Submit requests & download own datasets' },
];

const PILLARS = [
  { icon: UploadCloud, title: '1. Collect Once', desc: 'Ingest Excel, CSV, Google Sheets & WhatsApp exports safely through staging.' },
  { icon: ShieldCheck, title: '2. Verify Continuously', desc: 'Field-level verification, DNS MX checks & human-reviewed fuzzy deduplication.' },
  { icon: Search, title: '3. Retrieve Instantly', desc: 'Natural-language queries & nested AND/OR filters across 200k+ records.' },
  { icon: PackageCheck, title: '4. Distribute Selectively', desc: 'Custom-column exports with checksums, audit logs & customer-isolated portals.' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState('admin@dataintel.local');
  const [password, setPassword] = useState('Admin@12345');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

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
    <div className="grid min-h-screen bg-[#FAF9FE] lg:grid-cols-12">
      {/* Left Editorial Hero with Atmospheric Backdrop */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-zinc-200/80 bg-white p-12 lg:col-span-7 lg:flex">
        <ScenicHorizonBackdrop subtle />

        <div className="relative flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1B1926] text-white shadow-sm">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-semibold tracking-tight text-zinc-900">DataIntel</div>
              <div className="text-xs text-zinc-500">Centralized Data Intelligence &amp; Distribution</div>
            </div>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white/90 px-3 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-white hover:text-zinc-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
          </Link>
        </div>

        <div className="relative max-w-xl space-y-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-200 bg-[#FAF8FF] px-3 py-1 text-[11px] font-semibold text-[#7C5CFC]">
            Enterprise Data OS
          </span>
          <h1 className="font-editorial text-4xl font-normal tracking-tight text-zinc-900 sm:text-5xl sm:leading-[1.08]">
            One source of truth
            <span className="block text-zinc-500">for verified institutional data.</span>
          </h1>
          <p className="text-sm leading-relaxed text-zinc-600">
            Consolidate scattered spreadsheets and channels into a normalized, verified relational platform—then package customized, traceable datasets for every customer requirement.
          </p>

          <div className="grid grid-cols-2 gap-3.5 pt-2">
            {PILLARS.map((p) => {
              const Icon = p.icon;
              return (
                <div key={p.title} className="rounded-xl border border-zinc-200/80 bg-white/90 p-4 backdrop-blur-sm">
                  <div className="mb-2 inline-flex rounded-lg border border-violet-100 bg-[#FAF8FF] p-2 text-[#7C5CFC]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="text-xs font-semibold text-zinc-900">{p.title}</div>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">{p.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative text-xs text-zinc-500">
          PostgreSQL 18 • Prisma ORM • Row-Level Security • Full Export Lineage
        </div>
      </div>

      {/* Right Sign-In Card */}
      <div className="flex items-center justify-center p-6 lg:col-span-5">
        <div className="w-full max-w-md rounded-2xl border border-zinc-200/80 border-t-2 border-t-[#7C5CFC] bg-white p-8 shadow-[0_14px_40px_rgba(27,25,38,0.06)]">
          <div className="mb-4 flex items-center justify-between lg:hidden">
            <Link href="/" className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900">
              <ArrowLeft className="h-3.5 w-3.5" /> Home
            </Link>
            <span className="text-xs font-semibold text-zinc-900">DataIntel</span>
          </div>

          <div className="mb-6">
            <h2 className="font-editorial text-2xl font-normal tracking-tight text-zinc-900">Sign in to DataIntel</h2>
            <p className="mt-1 text-xs text-zinc-500">Enter your credentials or select a demo workspace role below.</p>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
                <input
                  type="email"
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
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
                <input
                  type="password"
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
              className="exec-btn-primary w-full py-2.5 text-sm"
            >
              {submitting ? 'Signing in...' : 'Sign In'} <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 border-t border-zinc-100 pt-5">
            <div className="mb-2.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
              Quick Demo Role Presets
            </div>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const selected = email === acc.email;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.pass);
                    }}
                    className={`rounded-xl border p-2.5 text-left transition ${
                      selected
                        ? 'border-[#7C5CFC] bg-[#FAF8FF] ring-2 ring-[#7C5CFC]/15'
                        : 'border-zinc-200 hover:border-zinc-300 hover:bg-zinc-50'
                    }`}
                  >
                    <div className="text-xs font-semibold text-zinc-900">{acc.label}</div>
                    <div className="mt-0.5 truncate text-[10px] text-zinc-500">{acc.desc}</div>
                  </button>
                );
              })}
            </div>
            <div className="mt-4 text-center text-xs text-zinc-500">
              New organization looking to purchase datasets?{' '}
              <Link href="/signup" className="font-semibold text-[#7C5CFC] hover:underline">
                Sign Up as Customer
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
