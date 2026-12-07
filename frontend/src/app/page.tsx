'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  GraduationCap,
  School,
  Users,
  Building2,
  Briefcase,
  ShieldCheck,
  Clock,
  UserCheck,
  ShoppingCart,
  PackageCheck,
  Search,
  UploadCloud,
  ArrowUpRight,
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { LandingPage } from '@/components/LandingPage';
import { ScenicHorizonBackdrop } from '@/components/ScenicHorizonBackdrop';

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [metrics, setMetrics] = useState<Record<string, number> | null>(null);
  const [reports, setReports] = useState<any>(null);
  const [chartView, setChartView] = useState<'branch' | 'state'>('branch');

  useEffect(() => {
    if (loading || !user) return;
    if (user.roleCode === 'customer') {
      router.push('/portal');
      return;
    }
    Promise.all([
      apiFetch('/analytics/dashboard').then((d) => setMetrics(d.metrics)).catch(() => {}),
      apiFetch('/analytics/reports').then(setReports).catch(() => {}),
    ]);
  }, [user, loading, router]);

  if (!loading && !user) {
    return <LandingPage />;
  }

  if (!user || user.roleCode === 'customer') return null;

  const totalPool = (metrics?.verifiedRecords ?? 0) + (metrics?.pendingVerification ?? 0);
  const verifiedPct = totalPool > 0 ? Math.round(((metrics?.verifiedRecords ?? 0) / totalPool) * 100) : 0;

  const heroCards = [
    {
      label: 'Total Students',
      val: metrics?.totalStudents ?? 0,
      sub: `${metrics?.totalColleges ?? 0} linked colleges`,
      icon: GraduationCap,
      accent: 'text-[#7C5CFC] bg-[#FAF8FF] border-violet-200/80',
      href: '/students',
    },
    {
      label: 'HR Contacts',
      val: metrics?.totalHrContacts ?? 0,
      sub: `Across ${metrics?.totalCompanies ?? 0} companies`,
      icon: Users,
      accent: 'text-emerald-600 bg-emerald-50 border-emerald-100',
      href: '/hr',
    },
    {
      label: 'Verified Records',
      val: metrics?.verifiedRecords ?? 0,
      sub: `${verifiedPct}% of active pool verified`,
      icon: ShieldCheck,
      accent: 'text-teal-600 bg-teal-50 border-teal-100',
      href: '/quality',
    },
    {
      label: 'Completed Orders',
      val: metrics?.completedOrders ?? 0,
      sub: `${metrics?.pendingOrders ?? 0} pending • ${metrics?.totalOrders ?? 0} total`,
      icon: PackageCheck,
      accent: 'text-sky-600 bg-sky-50 border-sky-100',
      href: '/orders',
    },
  ];

  const secondaryCards = [
    { label: 'Colleges', val: metrics?.totalColleges ?? 0, icon: School, href: '/colleges' },
    { label: 'Companies', val: metrics?.totalCompanies ?? 0, icon: Building2, href: '/companies' },
    { label: 'Candidates', val: metrics?.totalCandidates ?? 0, icon: Briefcase, href: '/candidates' },
    { label: 'Pending Verification', val: metrics?.pendingVerification ?? 0, icon: Clock, href: '/quality' },
    { label: 'Customers', val: metrics?.totalCustomers ?? 0, icon: UserCheck, href: '/customers' },
    { label: 'Total Orders', val: metrics?.totalOrders ?? 0, icon: ShoppingCart, href: '/orders' },
  ];

  const chartData =
    chartView === 'branch'
      ? reports?.studentAnalytics?.byBranch ?? []
      : reports?.studentAnalytics?.byState ?? [];

  return (
    <div className="space-y-6">
      {/* Scenic Editorial Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-zinc-200/80 bg-white px-6 py-5 shadow-[0_2px_10px_rgba(27,25,38,0.03)]">
        <ScenicHorizonBackdrop subtle />
        <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-editorial text-3xl font-normal tracking-tight text-zinc-900">
              Data Ecosystem Overview
            </h1>
            <p className="mt-0.5 text-xs text-zinc-600">
              Real-time health across unified databases, verification pipelines, and customer dataset orders.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/imports" className="exec-btn-secondary bg-white/95">
              <UploadCloud className="h-4 w-4 text-zinc-500" /> Import Data
            </Link>
            <Link href="/search" className="exec-btn-primary">
              <Search className="h-4 w-4" /> AI & Search Engine
            </Link>
          </div>
        </div>
      </div>

      {/* Top 4 Executive KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {heroCards.map((c) => {
          const Icon = c.icon;
          return (
            <Link key={c.label} href={c.href} className="exec-card group p-5 transition hover:border-violet-300">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500">{c.label}</span>
                <div className={`rounded-lg border p-2 ${c.accent}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className="tabular-nums text-2xl font-semibold tracking-tight text-zinc-900">
                  {c.val.toLocaleString()}
                </span>
                <ArrowUpRight className="h-4 w-4 text-zinc-300 transition group-hover:text-[#7C5CFC]" />
              </div>
              <div className="mt-1 text-[11px] text-zinc-500">{c.sub}</div>
            </Link>
          );
        })}
      </div>

      {/* Secondary Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {secondaryCards.map((sc) => {
          const Icon = sc.icon;
          return (
            <Link key={sc.label} href={sc.href} className="exec-card flex items-center gap-3 px-4 py-3 transition hover:border-zinc-300">
              <Icon className="h-4 w-4 shrink-0 text-zinc-400" />
              <div className="min-w-0">
                <div className="truncate text-[11px] font-medium text-zinc-500">{sc.label}</div>
                <div className="tabular-nums text-sm font-bold text-zinc-900">{sc.val.toLocaleString()}</div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Visual Analytics + Verification Health & 4-Step Guide */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="exec-card p-5 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-zinc-900">Database Distribution</h2>
              <p className="text-[11px] text-zinc-500">Live student distribution across branches and states</p>
            </div>
            <div className="inline-flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 text-xs">
              <button
                onClick={() => setChartView('branch')}
                className={`rounded-md px-2.5 py-1 font-medium transition ${chartView === 'branch' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500'}`}
              >
                By Branch
              </button>
              <button
                onClick={() => setChartView('state')}
                className={`rounded-md px-2.5 py-1 font-medium transition ${chartView === 'state' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500'}`}
              >
                By State
              </button>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ borderRadius: '10px', border: '1px solid #e4e4e7', fontSize: '12px' }} />
                <Bar dataKey="count" fill="#7C5CFC" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="exec-card flex flex-col justify-between p-5 lg:col-span-5 space-y-5">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-900">Data Quality & Verification Health</h2>
              <Link href="/quality" className="text-xs font-semibold text-[#7C5CFC] hover:underline">Open Center →</Link>
            </div>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              Records awaiting contact/source verification vs. verified shareable pool.
            </p>
            <div className="mt-4">
              <div className="mb-1.5 flex justify-between text-xs font-medium">
                <span className="text-emerald-700">Verified: {(metrics?.verifiedRecords ?? 0).toLocaleString()}</span>
                <span className="text-zinc-500">Pending: {(metrics?.pendingVerification ?? 0).toLocaleString()}</span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
                <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${Math.max(verifiedPct, 2)}%` }} />
              </div>
            </div>
          </div>

          <div className="border-t border-zinc-100 pt-4">
            <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Platform Workflow Guide
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { step: '1. Import', desc: 'Stage Excel/CSV/WhatsApp', href: '/imports' },
                { step: '2. Verify', desc: 'DNS MX, fields & dedup', href: '/quality' },
                { step: '3. Search', desc: 'Natural language & AST', href: '/search' },
                { step: '4. Export', desc: 'Approve & deliver orders', href: '/orders' },
              ].map((w) => (
                <Link key={w.step} href={w.href} className="rounded-lg border border-zinc-200/80 bg-[#FAF9FE] p-2.5 transition hover:border-violet-300 hover:bg-[#FAF8FF]">
                  <div className="font-semibold text-zinc-900">{w.step}</div>
                  <div className="text-[11px] text-zinc-500">{w.desc}</div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
