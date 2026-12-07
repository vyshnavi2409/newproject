'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Database, Lock, Mail, UploadCloud, ShieldCheck, Search, PackageCheck, ArrowRight, ArrowLeft } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';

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
    <div className="grid min-h-screen bg-[#F8FAFC] lg:grid-cols-12">
      {/* Left Crisp Light Hero */}
      <div className="hidden flex-col justify-between border-r border-zinc-200/80 bg-white p-12 lg:col-span-7 lg:flex">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-bold tracking-tight text-zinc-900">DataIntel</div>
              <div className="text-xs font-medium text-zinc-500">Centralized Data Intelligence &amp; Distribution</div>
            </div>
          </Link>
          <Link href="/" className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
          </Link>
        </div>

        <div className="max-w-xl space-y-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            Enterprise Data OS
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900 sm:text-4xl">
            One source of truth for students, colleges, companies & HR intelligence.
          </h1>
          <p className="text-sm leading-relaxed text-zinc-600">
            Consolidate scattered spreadsheets and channels into a normalized, verified relational platform—then package customized, traceable datasets for every customer requirement.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-2">
            {PILLARS.map((p) => {
              const Icon = p.icon;
              return (
                <div key={p.title} className="rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4">
                  <div className="mb-2 inline-flex rounded-lg border border-zinc-200 bg-white p-2 text-blue-600 shadow-2xs">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="text-xs font-bold text-zinc-900">{p.title}</div>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-500">{p.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="text-xs text-zinc-400">
          PostgreSQL 18 • Prisma ORM • Row-Level Security • Full Export Lineage
        </div>
      </div>

      {/* Right Sign-In Card */}
      <div className="flex items-center justify-center p-6 lg:col-span-5">
        <div className="w-full max-w-md rounded-2xl border border-zinc-200/80 bg-white p-8 shadow-sm">
          <div className="mb-4 flex items-center justify-between lg:hidden">
            <Link href="/" className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900">
              <ArrowLeft className="h-3.5 w-3.5" /> Home
            </Link>
            <span className="text-xs font-bold text-zinc-900">DataIntel</span>
          </div>
          <div className="mb-6">
            <h2 className="text-xl font-bold tracking-tight text-zinc-900">Sign in to DataIntel</h2>
            <p className="mt-1 text-xs text-zinc-500">Enter your credentials or select a demo workspace role below.</p>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700">Email Address</label>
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
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700">Password</label>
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
                        ? 'border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/15'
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
              <Link href="/signup" className="font-semibold text-blue-600 hover:text-blue-700">
                Sign Up as Customer
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
