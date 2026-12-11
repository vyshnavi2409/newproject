'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Download,
  Plus,
  PackageCheck,
  ReceiptText,
  FileSpreadsheet,
  ShieldCheck,
  Building2,
  Mail,
  Phone,
  ArrowRight,
  Clock,
  CreditCard,
  CheckCircle2,
  X,
  Lock,
} from 'lucide-react';
import { apiFetch, getDownloadUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { ScenicHorizonBackdrop } from '@/components/ScenicHorizonBackdrop';

export type PortalTab = 'overview' | 'available' | 'orders' | 'datasets' | 'new' | 'profile';

export function PortalWorkspace({ tab }: { tab: PortalTab }) {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [orders, setOrders] = useState<any[]>([]);
  const [customer, setCustomer] = useState<any>(null);
  const [catalog, setCatalog] = useState<any>(null);
  const [catalogTab, setCatalogTab] = useState<'students' | 'hrContacts' | 'companies' | 'colleges' | 'candidates'>('students');
  const [payOrder, setPayOrder] = useState<any>(null);
  const [payMethod, setPayMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [payUtr, setPayUtr] = useState('');
  const [qrTestOneRupee, setQrTestOneRupee] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payReceipt, setPayReceipt] = useState<{ paymentId: string; amount: number; utr?: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [requestOptions, setRequestOptions] = useState<{
    states: string[];
    cities: string[];
    branches: string[];
    graduationYears: number[];
    companyCategories: string[];
    hiringRoles: string[];
    skills: string[];
  }>({
    states: ['Andhra Pradesh', 'Telangana', 'Karnataka', 'Tamil Nadu', 'Maharashtra'],
    cities: ['Hyderabad', 'Bengaluru', 'Chennai', 'Vijayawada', 'Visakhapatnam', 'Pune'],
    branches: ['CSE', 'ECE', 'EEE', 'IT', 'AI/ML', 'MECH', 'CIVIL'],
    graduationYears: [2025, 2026, 2027, 2028, 2029],
    companyCategories: ['MNC', 'Indian IT', 'Product-Based', 'SaaS', 'Startup'],
    hiringRoles: ['Software Developer', 'Data Analyst', 'ML Engineer', 'QA Engineer', 'DevOps Engineer', 'Intern'],
    skills: ['Python', 'Java', 'SQL', 'React', 'Node.js', 'Machine Learning'],
  });
  const [form, setForm] = useState({
    targetEntityType: 'student' as 'student' | 'hr_contact' | 'candidate',
    datasetPreset: 'All Approved Students',
    state: 'ALL',
    branch: 'ALL',
    graduationYear: 'ALL',
    city: 'ALL',
    companyCategory: 'ALL',
    hiringRole: 'ALL',
    skill: 'ALL',
    verificationLevel: 'ALL',
    countOption: '500',
    customCount: 1000,
    exportFormat: 'xlsx',
    description: '',
  });

  const PRESETS_BY_ENTITY: Record<'student' | 'hr_contact' | 'candidate', string[]> = {
    student: [
      'All Approved Students',
      'Campus Hiring Cohort (Final Year)',
      'AP EAMCET Qualified Students',
      'Placement-Ready Engineering Students',
      'Custom Filtered Student Dataset',
    ],
    hr_contact: [
      'All Verified HR Contacts',
      'Campus & Fresher Hiring HRs',
      'IT & Software Company HRs',
      'MNC & Product Company HRs',
      'Custom Filtered HR Dataset',
    ],
    candidate: [
      'All Approved Candidates',
      'Freshers & Entry-Level Candidates',
      'Experienced Tech Candidates',
      'Custom Filtered Candidate Dataset',
    ],
  };

  const load = async () => {
    try {
      const [data, cat, opts] = await Promise.all([
        apiFetch('/orders/my'),
        tab === 'available' ? apiFetch('/orders/available-catalog').catch(() => null) : Promise.resolve(null),
        tab === 'new' ? apiFetch('/orders/request-options').catch(() => null) : Promise.resolve(null),
      ]);
      setOrders(data.orders ?? []);
      setCustomer(data.customer ?? null);
      if (cat) setCatalog(cat);
      if (opts) setRequestOptions(opts);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading || !user) return;
    load().catch(() => setLoading(false));
  }, [authLoading, user, tab]);

  const allDatasets = orders.flatMap((o) =>
    (o.exports ?? []).map((ex: any) => ({
      ...ex,
      orderUid: o.orderUid,
      requirementTitle: o.requirementTitle,
      orderStatus: o.orderStatus,
    }))
  );

  const fulfilledCount = orders.filter((o) => o.orderStatus === 'fulfilled').length;
  const pendingCount = orders.filter((o) => o.orderStatus !== 'fulfilled').length;

  const resolvedRequestedCount =
    form.countOption === 'custom' ? Math.max(1, Number(form.customCount) || 100) : Number(form.countOption);

  const buildRequestPayload = () => {
    const conditions: Array<{ field: string; op: string; value: string | number }> = [];
    const filterParts: string[] = [];

    if (form.targetEntityType === 'student') {
      if (form.state !== 'ALL') {
        conditions.push({ field: 'state', op: 'eq', value: form.state });
        filterParts.push(`State: ${form.state}`);
      }
      if (form.branch !== 'ALL') {
        const branchCode = form.branch.split(' — ')[0].trim();
        conditions.push({ field: 'branch', op: 'eq', value: branchCode });
        filterParts.push(`Branch: ${form.branch}`);
      }
      if (form.graduationYear !== 'ALL') {
        conditions.push({ field: 'graduationYear', op: 'eq', value: Number(form.graduationYear) });
        filterParts.push(`Batch: ${form.graduationYear}`);
      }
    } else if (form.targetEntityType === 'hr_contact') {
      if (form.city !== 'ALL') {
        conditions.push({ field: 'city', op: 'eq', value: form.city });
        filterParts.push(`City: ${form.city}`);
      }
      if (form.companyCategory !== 'ALL') {
        conditions.push({ field: 'companyCategory', op: 'contains', value: form.companyCategory });
        filterParts.push(`Category: ${form.companyCategory}`);
      }
      if (form.hiringRole !== 'ALL') {
        conditions.push({ field: 'hiringRole', op: 'contains', value: form.hiringRole });
        filterParts.push(`Hiring Role: ${form.hiringRole}`);
      }
    } else if (form.targetEntityType === 'candidate') {
      if (form.skill !== 'ALL') {
        conditions.push({ field: 'skill', op: 'contains', value: form.skill });
        filterParts.push(`Skill: ${form.skill}`);
      }
    }

    if (form.verificationLevel !== 'ALL') {
      conditions.push({ field: 'overallVerificationStatus', op: 'eq', value: form.verificationLevel });
      filterParts.push(`Verification: ${form.verificationLevel.replace(/_/g, ' ')}`);
    }

    const titleSuffix = filterParts.length > 0 ? ` (${filterParts.slice(0, 2).join(', ')})` : '';
    const requirementTitle = `${resolvedRequestedCount.toLocaleString()} ${form.datasetPreset}${titleSuffix}`.slice(0, 250);

    const summaryLines = [
      `Dataset: ${form.datasetPreset}`,
      `Filters: ${filterParts.length > 0 ? filterParts.join(' | ') : 'All approved records'}`,
      `Format: ${form.exportFormat.toUpperCase()}`,
    ];
    if (form.description.trim()) {
      summaryLines.push(`Notes: ${form.description.trim()}`);
    }

    return {
      requirementTitle,
      requirementDescription: summaryLines.join(' • '),
      targetEntityType: form.targetEntityType,
      requestedCount: resolvedRequestedCount,
      filterCriteriaJson: { logic: 'AND' as const, conditions },
    };
  };

  const submitRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setNotice('');
    try {
      const payload = buildRequestPayload();
      await apiFetch('/orders/my', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setForm({
        targetEntityType: 'student',
        datasetPreset: PRESETS_BY_ENTITY.student[0],
        state: 'ALL',
        branch: 'ALL',
        graduationYear: 'ALL',
        city: 'ALL',
        companyCategory: 'ALL',
        hiringRole: 'ALL',
        skill: 'ALL',
        verificationLevel: 'ALL',
        countOption: '500',
        customCount: 1000,
        exportFormat: 'xlsx',
        description: '',
      });
      await load();
      setNotice('Dataset requirement submitted successfully.');
      if (tab === 'new') {
        router.push('/portal/orders');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const submitDemoPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payOrder || paying) return;
    setPaying(true);
    try {
      await new Promise((r) => setTimeout(r, 700));
      const amt = Number(payOrder.quotedAmount || 25000);
      const res = await apiFetch(`/orders/my/${payOrder.id}/demo-pay`, {
        method: 'POST',
        body: JSON.stringify({ paymentMethod: payMethod, amount: amt }),
      });
      setPayReceipt({
        paymentId: res.paymentId,
        amount: res.amount ?? amt,
        utr: payUtr.trim() || undefined,
      });
      setNotice(`Demo payment successful (${res.paymentId}) for ${payOrder.orderUid}.`);
      await load();
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Scenic Editorial Header Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-zinc-200/80 bg-white px-6 py-5 shadow-[0_2px_10px_rgba(27,25,38,0.03)]">
        <ScenicHorizonBackdrop subtle />
        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-editorial text-3xl font-normal tracking-tight text-zinc-900">
              {tab === 'overview' && 'Customer Workspace Overview'}
              {tab === 'available' && 'Available Data Catalog'}
              {tab === 'orders' && 'My Orders'}
              {tab === 'datasets' && 'My Datasets'}
              {tab === 'new' && 'Submit New Dataset Request'}
              {tab === 'profile' && 'Profile & Access'}
            </h1>
            <p className="mt-0.5 text-xs text-zinc-600">
              {customer?.organizationName
                ? `${customer.organizationName} (${customer.customerUid}) • Isolated Customer Portal`
                : 'Submit custom data requests, track approval & payment status, and download your authorized datasets.'}
            </p>
          </div>

          {tab !== 'new' && (
            <Link href="/portal/new" className="exec-btn-primary inline-flex items-center gap-1.5">
              <Plus className="h-3.5 w-3.5" /> New Request
            </Link>
          )}
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {/* OVERVIEW VIEW */}
      {tab === 'available' && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { key: 'students', label: 'Students', count: catalog?.counts?.students ?? 0 },
              { key: 'hrContacts', label: 'HR Contacts', count: catalog?.counts?.hrContacts ?? 0 },
              { key: 'companies', label: 'Companies', count: catalog?.counts?.companies ?? 0 },
              { key: 'colleges', label: 'Colleges', count: catalog?.counts?.colleges ?? 0 },
              { key: 'candidates', label: 'Candidates', count: catalog?.counts?.candidates ?? 0 },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setCatalogTab(item.key as any)}
                className={`exec-card p-4 text-left transition ${
                  catalogTab === item.key ? 'border-[#0284C7] bg-[#F0F9FF]/60 ring-2 ring-[#0284C7]/15' : 'hover:border-sky-200'
                }`}
              >
                <div className="text-[11px] font-medium text-zinc-500">{item.label}</div>
                <div className="mt-1 text-2xl font-semibold text-zinc-900 tabular-nums">{item.count.toLocaleString()}</div>
                <div className="mt-0.5 text-[10px] font-medium text-[#0284C7]">Preview 5 samples</div>
              </button>
            ))}
          </div>

          <div className="exec-card space-y-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900">Fixed 5-Record Sample Preview</h2>
                <p className="text-xs text-zinc-500">
                  Contact details are masked in preview. Interested in this dataset? Submit a request to purchase full verified records.
                </p>
              </div>
              <Link href="/portal/new" className="exec-btn-primary inline-flex items-center gap-1.5">
                Request / Buy Full Dataset <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="exec-table-wrap">
              <table className="min-w-full divide-y divide-zinc-200/80 text-xs">
                <thead>
                  <tr>
                    <th className="exec-th">ID</th>
                    <th className="exec-th">Name</th>
                    <th className="exec-th">Details</th>
                    <th className="exec-th">Location</th>
                    <th className="exec-th">Contact (Masked)</th>
                    <th className="exec-th">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 bg-white">
                  {(catalog?.samples?.[catalogTab] ?? []).map((row: any) => (
                    <tr key={row.id}>
                      <td className="exec-td font-mono text-[11px] text-zinc-500">{row.uid}</td>
                      <td className="exec-td font-semibold text-zinc-900">{row.fullName || row.name}</td>
                      <td className="exec-td text-zinc-600">
                        {row.college || row.company || row.industry || row.universityAffiliation || row.qualification}
                        {row.branch ? ` • ${row.branch}` : row.designation ? ` • ${row.designation}` : ''}
                      </td>
                      <td className="exec-td text-zinc-600">{row.location}</td>
                      <td className="exec-td font-mono text-[11px] text-zinc-500">
                        {row.email || row.officialEmail || '—'} {row.mobile || row.professionalPhone ? `• ${row.mobile || row.professionalPhone}` : ''}
                      </td>
                      <td className="exec-td">
                        <span className="rounded-full border border-sky-200 bg-[#F0F9FF] px-2 py-0.5 text-[10px] font-medium text-[#0369A1]">
                          {row.verificationStatus}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {(catalog?.samples?.[catalogTab] ?? []).length === 0 && (
                    <tr><td colSpan={6} className="py-8 text-center text-xs text-zinc-400">No sample records available yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'overview' && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Link href="/portal/orders" className="exec-card p-5 transition hover:border-sky-300">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500">Total Orders</span>
                <ReceiptText className="h-4 w-4 text-[#0284C7]" />
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
                {orders.length}
              </div>
              <div className="mt-1 text-[11px] text-zinc-500">All organization orders</div>
            </Link>

            <Link href="/portal/orders" className="exec-card p-5 transition hover:border-sky-300">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500">In Progress / Pending</span>
                <Clock className="h-4 w-4 text-amber-600" />
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
                {pendingCount}
              </div>
              <div className="mt-1 text-[11px] text-zinc-500">Awaiting scoping or approval</div>
            </Link>

            <Link href="/portal/datasets" className="exec-card p-5 transition hover:border-sky-300">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500">Fulfilled Orders</span>
                <PackageCheck className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
                {fulfilledCount}
              </div>
              <div className="mt-1 text-[11px] text-emerald-700">Ready for download</div>
            </Link>

            <Link href="/portal/datasets" className="exec-card p-5 transition hover:border-sky-300">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500">Available Datasets</span>
                <FileSpreadsheet className="h-4 w-4 text-[#0284C7]" />
              </div>
              <div className="mt-2 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
                {allDatasets.length}
              </div>
              <div className="mt-1 text-[11px] text-zinc-500">Authorized XLSX / CSV files</div>
            </Link>
          </div>

          <div className="exec-card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-900">Recent Orders &amp; Deliverables</h2>
              <Link href="/portal/orders" className="inline-flex items-center gap-1 text-xs font-medium text-[#0284C7] hover:underline">
                View all orders <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="space-y-3">
              {orders.slice(0, 3).map((o) => (
                <div key={o.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200/80 bg-[#F8FAFC] p-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-zinc-500">{o.orderUid}</span>
                      <span className="rounded-full border border-sky-200/80 bg-[#F0F9FF] px-2 py-0.5 text-[10px] font-medium uppercase text-[#0369A1]">
                        {o.orderStatus}
                      </span>
                      <span className="rounded-full border border-zinc-200 bg-white px-2 py-0.5 text-[10px] uppercase text-zinc-600">
                        {o.paymentStatus}
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-zinc-900">{o.requirementTitle}</div>
                    <div className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                      Requested: {o.requestedCount.toLocaleString()} • Shared: {o.sharedCount.toLocaleString()}
                    </div>
                  </div>
                  {(o.exports ?? []).length > 0 ? (
                    <a
                      href={getDownloadUrl(`/exports/${o.exports[0].id}/download`)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                    >
                      <Download className="h-3.5 w-3.5" /> Download {o.exports[0].datasetUid}.{o.exports[0].exportFormat}
                    </a>
                  ) : o.paymentStatus !== 'paid' ? (
                    <button
                      type="button"
                      onClick={() => { setPayOrder(o); setPayReceipt(null); setPayMethod('upi'); }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0284C7] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0369A1]"
                    >
                      <CreditCard className="h-3.5 w-3.5" /> Pay Now (Razorpay)
                    </button>
                  ) : (
                    <span className="text-xs text-emerald-700 font-medium">Paid • Pending admin export</span>
                  )}
                </div>
              ))}
              {!loading && orders.length === 0 && (
                <div className="rounded-lg border border-dashed border-zinc-200 py-8 text-center text-xs text-zinc-400">
                  No orders yet. Click &ldquo;New Request&rdquo; to submit your first dataset requirement.
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* MY ORDERS VIEW */}
      {tab === 'orders' && (
        <div className="space-y-3">
          {orders.map((o) => (
            <div key={o.id} className="exec-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-zinc-500">{o.orderUid}</span>
                    <span className="rounded-full border border-sky-200/80 bg-[#F0F9FF] px-2 py-0.5 text-[11px] font-medium uppercase text-[#0369A1]">
                      {o.orderStatus}
                    </span>
                    <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] uppercase text-zinc-600">
                      {o.paymentStatus}
                    </span>
                  </div>
                  <h2 className="mt-1.5 text-base font-semibold text-zinc-900">{o.requirementTitle}</h2>
                  <p className="mt-0.5 text-xs text-zinc-600">{o.requirementDescription}</p>
                  <p className="mt-1.5 text-xs text-zinc-500 tabular-nums">
                    Requested: <b className="text-zinc-900">{o.requestedCount.toLocaleString()}</b> • Shared:{' '}
                    <b className="text-emerald-700">{o.sharedCount.toLocaleString()}</b>
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  {(o.exports ?? []).map((ex: any) => (
                    <a
                      key={ex.id}
                      href={getDownloadUrl(`/exports/${ex.id}/download`)}
                      className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white shadow-sm hover:bg-emerald-700"
                    >
                      <Download className="h-4 w-4" /> Download {ex.datasetUid}.{ex.exportFormat} ({ex.recordCount.toLocaleString()} rows)
                    </a>
                  ))}
                  {(o.exports ?? []).length === 0 && o.paymentStatus !== 'paid' && (
                    <button
                      type="button"
                      onClick={() => { setPayOrder(o); setPayReceipt(null); setPayMethod('upi'); setPayUtr(''); setQrTestOneRupee(false); }}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#0284C7] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0369A1]"
                    >
                      <CreditCard className="h-4 w-4" /> Pay ₹{Number(o.quotedAmount || 25000).toLocaleString()} (Razorpay Demo)
                    </button>
                  )}
                  {(o.exports ?? []).length === 0 && o.paymentStatus === 'paid' && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                      <PackageCheck className="h-4 w-4" /> Payment received • Pending admin export
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
          {!loading && orders.length === 0 && (
            <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center text-xs text-zinc-500">
              You have no dataset orders yet. Click &ldquo;New Request&rdquo; to submit a custom dataset requirement.
            </div>
          )}
        </div>
      )}

      {/* MY DATASETS VIEW */}
      {tab === 'datasets' && (
        <div className="exec-table-wrap">
          <table className="min-w-full divide-y divide-zinc-200/80 text-xs">
            <thead>
              <tr>
                <th className="exec-th">Dataset ID</th>
                <th className="exec-th">Order &amp; Title</th>
                <th className="exec-th">Rows</th>
                <th className="exec-th">Approved Columns</th>
                <th className="exec-th">Download</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 bg-white">
              {allDatasets.map((ds) => (
                <tr key={ds.id} className="hover:bg-zinc-50/70">
                  <td className="exec-td font-mono text-[11px] font-medium text-[#0369A1]">
                    {ds.datasetUid} (v{ds.versionNumber})
                  </td>
                  <td className="exec-td">
                    <div className="font-medium text-zinc-900">{ds.requirementTitle}</div>
                    <div className="text-[11px] text-zinc-500">{ds.orderUid}</div>
                  </td>
                  <td className="exec-td font-semibold tabular-nums text-zinc-900">
                    {ds.recordCount.toLocaleString()}
                  </td>
                  <td className="exec-td text-[11px] text-zinc-500">
                    {(ds.approvedFields ?? []).join(', ') || '—'}
                  </td>
                  <td className="exec-td">
                    <a
                      href={getDownloadUrl(`/exports/${ds.id}/download`)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                    >
                      <Download className="h-3.5 w-3.5" /> {ds.exportFormat.toUpperCase()}
                    </a>
                  </td>
                </tr>
              ))}
              {!loading && allDatasets.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-xs text-zinc-400">
                    No fulfilled datasets ready for download yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* NEW REQUEST VIEW */}
      {tab === 'new' && (
        <div className="max-w-2xl">
          <form onSubmit={submitRequirement} className="exec-card space-y-5 p-6">
            <div>
              <h2 className="text-base font-semibold text-zinc-900">Request Custom Dataset</h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Choose your target database and filter criteria from the dropdowns below. Platform Admin will scope availability, approve, and publish your dataset here.
              </p>
            </div>

            {/* Section 1: Target Database & Requirement Type */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">Target Database</label>
                <select
                  value={form.targetEntityType}
                  onChange={(e) => {
                    const nextEntity = e.target.value as 'student' | 'hr_contact' | 'candidate';
                    setForm({
                      ...form,
                      targetEntityType: nextEntity,
                      datasetPreset: PRESETS_BY_ENTITY[nextEntity][0],
                      state: 'ALL',
                      branch: 'ALL',
                      graduationYear: 'ALL',
                      city: 'ALL',
                      companyCategory: 'ALL',
                      hiringRole: 'ALL',
                      skill: 'ALL',
                    });
                  }}
                  className="exec-input w-full"
                >
                  <option value="student">Student Database</option>
                  <option value="hr_contact">HR Contacts Database</option>
                  <option value="candidate">Candidate Database</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">Dataset Requirement Type</label>
                <select
                  value={form.datasetPreset}
                  onChange={(e) => setForm({ ...form, datasetPreset: e.target.value })}
                  className="exec-input w-full"
                >
                  {PRESETS_BY_ENTITY[form.targetEntityType].map((preset) => (
                    <option key={preset} value={preset}>{preset}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Section 2: Contextual Filter Dropdowns */}
            <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-4 space-y-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Filter Criteria (Dropdowns)
              </div>

              {form.targetEntityType === 'student' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700">State</label>
                    <select
                      value={form.state}
                      onChange={(e) => setForm({ ...form, state: e.target.value })}
                      className="exec-input w-full bg-white"
                    >
                      <option value="ALL">All States</option>
                      {requestOptions.states.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700">Branch / Stream</label>
                    <select
                      value={form.branch}
                      onChange={(e) => setForm({ ...form, branch: e.target.value })}
                      className="exec-input w-full bg-white"
                    >
                      <option value="ALL">All Branches</option>
                      {requestOptions.branches.map((br) => (
                        <option key={br} value={br}>{br}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700">Graduation Year / Batch</label>
                    <select
                      value={form.graduationYear}
                      onChange={(e) => setForm({ ...form, graduationYear: e.target.value })}
                      className="exec-input w-full bg-white"
                    >
                      <option value="ALL">All Graduation Years</option>
                      {requestOptions.graduationYears.map((yr) => (
                        <option key={yr} value={String(yr)}>{yr}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700">Verification Level</label>
                    <select
                      value={form.verificationLevel}
                      onChange={(e) => setForm({ ...form, verificationLevel: e.target.value })}
                      className="exec-input w-full bg-white"
                    >
                      <option value="ALL">All Approved Records</option>
                      <option value="format_validated">Format Validated</option>
                      <option value="contact_verified">Contact Verified</option>
                      <option value="fully_verified">Fully Verified</option>
                    </select>
                  </div>
                </div>
              )}

              {form.targetEntityType === 'hr_contact' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700">City / Location</label>
                    <select
                      value={form.city}
                      onChange={(e) => setForm({ ...form, city: e.target.value })}
                      className="exec-input w-full bg-white"
                    >
                      <option value="ALL">All Cities</option>
                      {requestOptions.cities.map((ct) => (
                        <option key={ct} value={ct}>{ct}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700">Company Category</label>
                    <select
                      value={form.companyCategory}
                      onChange={(e) => setForm({ ...form, companyCategory: e.target.value })}
                      className="exec-input w-full bg-white"
                    >
                      <option value="ALL">All Company Categories</option>
                      {requestOptions.companyCategories.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700">Hiring Role</label>
                    <select
                      value={form.hiringRole}
                      onChange={(e) => setForm({ ...form, hiringRole: e.target.value })}
                      className="exec-input w-full bg-white"
                    >
                      <option value="ALL">All Hiring Roles</option>
                      {requestOptions.hiringRoles.map((rl) => (
                        <option key={rl} value={rl}>{rl}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700">Verification Level</label>
                    <select
                      value={form.verificationLevel}
                      onChange={(e) => setForm({ ...form, verificationLevel: e.target.value })}
                      className="exec-input w-full bg-white"
                    >
                      <option value="ALL">All Approved Records</option>
                      <option value="format_validated">Format Validated</option>
                      <option value="contact_verified">Contact Verified</option>
                      <option value="fully_verified">Fully Verified</option>
                    </select>
                  </div>
                </div>
              )}

              {form.targetEntityType === 'candidate' && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700">Primary Skill</label>
                    <select
                      value={form.skill}
                      onChange={(e) => setForm({ ...form, skill: e.target.value })}
                      className="exec-input w-full bg-white"
                    >
                      <option value="ALL">All Skills</option>
                      {requestOptions.skills.map((sk) => (
                        <option key={sk} value={sk}>{sk}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700">Verification Level</label>
                    <select
                      value={form.verificationLevel}
                      onChange={(e) => setForm({ ...form, verificationLevel: e.target.value })}
                      className="exec-input w-full bg-white"
                    >
                      <option value="ALL">All Approved Records</option>
                      <option value="format_validated">Format Validated</option>
                      <option value="contact_verified">Contact Verified</option>
                      <option value="fully_verified">Fully Verified</option>
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* Section 3: Record Count & Export Format Dropdowns */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">Requested Record Count</label>
                <select
                  value={form.countOption}
                  onChange={(e) => setForm({ ...form, countOption: e.target.value })}
                  className="exec-input w-full"
                >
                  <option value="50">50 records</option>
                  <option value="100">100 records</option>
                  <option value="250">250 records</option>
                  <option value="500">500 records</option>
                  <option value="1000">1,000 records</option>
                  <option value="2000">2,000 records</option>
                  <option value="5000">5,000 records</option>
                  <option value="custom">Custom count...</option>
                </select>
                {form.countOption === 'custom' && (
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    value={form.customCount}
                    onChange={(e) => setForm({ ...form, customCount: Number(e.target.value) })}
                    placeholder="Enter custom record count"
                    className="exec-input mt-2 w-full"
                  />
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">Preferred Export Format</label>
                <select
                  value={form.exportFormat}
                  onChange={(e) => setForm({ ...form, exportFormat: e.target.value })}
                  className="exec-input w-full"
                >
                  <option value="xlsx">Excel (.xlsx)</option>
                  <option value="csv">CSV (.csv)</option>
                </select>
              </div>
            </div>

            {/* Auto-generated Summary */}
            <div className="rounded-lg border border-sky-100 bg-[#F0F9FF]/70 px-3.5 py-2.5 text-xs text-sky-900">
              <span className="font-semibold">Request Preview: </span>
              {buildRequestPayload().requirementTitle}
            </div>

            {/* Section 4 (Last): Optional Description */}
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Description <span className="font-normal text-zinc-400">(Optional)</span>
              </label>
              <textarea
                rows={3}
                placeholder="Add any extra instructions, college preferences, or delivery notes (optional)..."
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="exec-input w-full"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Link href="/portal/orders" className="exec-btn-secondary">Cancel</Link>
              <button type="submit" disabled={submitting} className="exec-btn-primary">
                {submitting ? 'Submitting...' : 'Submit Data Request'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PROFILE & ACCESS VIEW */}
      {tab === 'profile' && (
        <div className="grid gap-5 md:grid-cols-2">
          <div className="exec-card space-y-4 p-6">
            <div className="flex items-center gap-3 border-b border-zinc-100 pb-3">
              <div className="rounded-lg border border-sky-100 bg-[#F0F9FF] p-2 text-[#0284C7]">
                <Building2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-zinc-900">
                  {customer?.organizationName || 'Customer Organization'}
                </h2>
                <p className="font-mono text-[11px] text-zinc-500">{customer?.customerUid || '—'}</p>
              </div>
            </div>

            <dl className="space-y-2.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-zinc-500">Contact Person</dt>
                <dd className="font-medium text-zinc-900">{customer?.contactPerson || user?.fullName}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="inline-flex items-center gap-1.5 text-zinc-500"><Mail className="h-3.5 w-3.5" /> Account Email</dt>
                <dd className="font-medium text-zinc-900">{user?.email}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="inline-flex items-center gap-1.5 text-zinc-500"><Phone className="h-3.5 w-3.5" /> Mobile</dt>
                <dd className="font-medium text-zinc-900">{customer?.mobileE164 || '—'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500">Organization Type</dt>
                <dd className="font-medium capitalize text-zinc-900">{customer?.customerType || 'enterprise'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500">Account Status</dt>
                <dd className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-700">
                  {customer?.accountStatus || 'active'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="exec-card space-y-4 p-6">
            <div className="flex items-center gap-3 border-b border-zinc-100 pb-3">
              <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-2 text-emerald-600">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-zinc-900">Access &amp; Data Isolation</h2>
                <p className="text-[11px] text-zinc-500">Role: Customer (Row-Level Security Enforced)</p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-zinc-600">
              Your portal session is scoped strictly to your organization ID. Orders submitted here are processed by Platform Admin and released exclusively to your account.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {(user?.permissions ?? ['exports:download_own']).map((p) => (
                <span key={p} className="rounded-md border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-[10px] text-zinc-700">
                  {p}
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* Simulated Razorpay Test-Mode Checkout Modal */}
      {payOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#072654] px-5 py-4 text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#3395FF] font-bold text-white">R</div>
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <span>DataIntel</span>
                    <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-300">
                      Test Mode
                    </span>
                  </div>
                  <div className="text-[11px] text-sky-200">Order {payOrder.orderUid} • Razorpay Demo Checkout</div>
                </div>
              </div>
              <button type="button" onClick={() => setPayOrder(null)} className="rounded-lg p-1 text-sky-200 hover:bg-white/10 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5">
              {payReceipt ? (
                <div className="space-y-4 py-3 text-center">
                  <CheckCircle2 className="mx-auto h-11 w-11 text-emerald-600" />
                  <div>
                    <h3 className="text-base font-bold text-zinc-900">Payment Successful</h3>
                    <p className="mt-1 text-xs text-zinc-500">
                      Paid <b className="text-zinc-900">₹{payReceipt.amount.toLocaleString()}</b> via Razorpay Demo
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-[#0369A1]">Transaction ID: {payReceipt.paymentId}</p>
                    {payReceipt.utr && (
                      <p className="mt-0.5 font-mono text-[11px] text-zinc-500">UTR Ref: {payReceipt.utr}</p>
                    )}
                  </div>
                  <button type="button" onClick={() => setPayOrder(null)} className="exec-btn-primary w-full justify-center">
                    Done
                  </button>
                </div>
              ) : (
                <form onSubmit={submitDemoPayment} className="space-y-4">
                  <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-[#F8FAFC] px-4 py-3">
                    <div>
                      <div className="text-[11px] text-zinc-500">Payable Amount</div>
                      <div className="text-lg font-bold text-zinc-900 tabular-nums">
                        ₹{Number(payOrder.quotedAmount || 25000).toLocaleString()}
                      </div>
                    </div>
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
                      No real money charged
                    </span>
                  </div>

                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-zinc-700">Select Demo Payment Method</div>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        ['upi', 'UPI / QR'],
                        ['card', 'Test Card'],
                        ['netbanking', 'Netbanking'],
                      ].map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setPayMethod(key as any)}
                          className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                            payMethod === key
                              ? 'border-[#3395FF] bg-sky-50 text-[#072654] ring-2 ring-[#3395FF]/20'
                              : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {payMethod === 'upi' && (
                    <div className="space-y-3">
                      <div className="flex flex-col items-center rounded-xl border border-sky-100 bg-[#F8FAFC] p-4 text-center">
                        <div className="mb-2 flex w-full items-center justify-between">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-[#072654]">
                            Scan UPI QR Code
                          </span>
                          <button
                            type="button"
                            onClick={() => setQrTestOneRupee((v) => !v)}
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold transition ${
                              qrTestOneRupee
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                            }`}
                          >
                            {qrTestOneRupee ? 'QR Amount: ₹1 (Test)' : 'Switch QR to ₹1 Test'}
                          </button>
                        </div>
                        <div className="relative rounded-xl border-2 border-[#3395FF]/40 bg-white p-2.5 shadow-xs">
                          <img
                            src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&margin=4&data=${encodeURIComponent(
                              `upi://pay?pa=dataintel@razorpay&pn=DataIntel%20Platform&am=${
                                qrTestOneRupee ? 1 : Number(payOrder.quotedAmount || 25000)
                              }&cu=INR&tn=${payOrder.orderUid}`
                            )}`}
                            alt="UPI QR Code"
                            width={150}
                            height={150}
                            className="h-[150px] w-[150px] rounded-md"
                          />
                        </div>
                        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-medium text-zinc-500">
                          <span className="rounded border border-zinc-200 bg-white px-2 py-0.5">GPay</span>
                          <span className="rounded border border-zinc-200 bg-white px-2 py-0.5">PhonePe</span>
                          <span className="rounded border border-zinc-200 bg-white px-2 py-0.5">Paytm</span>
                          <span className="rounded border border-zinc-200 bg-white px-2 py-0.5">BHIM UPI</span>
                        </div>
                        <p className="mt-1.5 text-[10px] text-zinc-400">
                          Scan with any UPI app or click below to simulate instant confirmation
                        </p>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-zinc-600">UPI ID (Test)</label>
                          <input defaultValue="success@razorpay" className="exec-input w-full font-mono text-xs" />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-zinc-600">
                            UTR / Ref No. <span className="font-normal text-zinc-400">(Optional)</span>
                          </label>
                          <input
                            value={payUtr}
                            onChange={(e) => setPayUtr(e.target.value)}
                            placeholder="12-digit UTR"
                            className="exec-input w-full font-mono text-xs"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                  {payMethod === 'card' && (
                    <div className="grid grid-cols-2 gap-2">
                      <input defaultValue="4111 1111 1111 1111" className="exec-input col-span-2 font-mono text-xs" />
                      <input defaultValue="12/29" className="exec-input font-mono text-xs" />
                      <input defaultValue="123" className="exec-input font-mono text-xs" />
                    </div>
                  )}
                  {payMethod === 'netbanking' && (
                    <select className="exec-input w-full text-xs">
                      <option>HDFC Bank (Test)</option>
                      <option>ICICI Bank (Test)</option>
                      <option>SBI (Test)</option>
                    </select>
                  )}

                  <button
                    type="submit"
                    disabled={paying}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#3395FF] py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1f80eb] disabled:opacity-60"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    {paying ? 'Processing Razorpay Test Payment...' : `Pay ₹${Number(payOrder.quotedAmount || 25000).toLocaleString()} (Test Mode)`}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
