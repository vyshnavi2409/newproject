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
  const [paying, setPaying] = useState(false);
  const [payReceipt, setPayReceipt] = useState<{ paymentId: string; amount: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState({
    requirementTitle: '',
    requirementDescription: '',
    targetEntityType: 'student',
    requestedCount: 1000,
  });

  const load = async () => {
    try {
      const [data, cat] = await Promise.all([
        apiFetch('/orders/my'),
        tab === 'available' ? apiFetch('/orders/available-catalog').catch(() => null) : Promise.resolve(null),
      ]);
      setOrders(data.orders ?? []);
      setCustomer(data.customer ?? null);
      if (cat) setCatalog(cat);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading || !user) return;
    load().catch(() => setLoading(false));
  }, [authLoading, user]);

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

  const submitRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setNotice('');
    try {
      await apiFetch('/orders/my', {
        method: 'POST',
        body: JSON.stringify({ ...form, requestedCount: Number(form.requestedCount) }),
      });
      setForm({
        requirementTitle: '',
        requirementDescription: '',
        targetEntityType: 'student',
        requestedCount: 1000,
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
      setPayReceipt({ paymentId: res.paymentId, amount: res.amount ?? amt });
      setNotice(`Demo Razorpay payment successful (${res.paymentId}) for ${payOrder.orderUid}.`);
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
                      onClick={() => { setPayOrder(o); setPayReceipt(null); setPayMethod('upi'); }}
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
        <div className="max-w-xl">
          <form onSubmit={submitRequirement} className="exec-card space-y-4 p-6">
            <div>
              <h2 className="text-base font-semibold text-zinc-900">Request Custom Dataset</h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Describe the cohort or company contacts you need. Platform Admin will scope availability, approve, and publish your dataset here.
              </p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">Request Title</label>
              <input
                required
                placeholder="e.g. 2,000 CSE & ECE Students in Andhra Pradesh"
                value={form.requirementTitle}
                onChange={(e) => setForm({ ...form, requirementTitle: e.target.value })}
                className="exec-input w-full"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">Filter Criteria &amp; Notes</label>
              <textarea
                required
                rows={4}
                placeholder="Specify state, district, branch, graduation year, company category, hiring roles, or skills..."
                value={form.requirementDescription}
                onChange={(e) => setForm({ ...form, requirementDescription: e.target.value })}
                className="exec-input w-full"
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">Target Database</label>
                <select
                  value={form.targetEntityType}
                  onChange={(e) => setForm({ ...form, targetEntityType: e.target.value })}
                  className="exec-input w-full"
                >
                  <option value="student">Student Database</option>
                  <option value="hr_contact">HR Database</option>
                  <option value="candidate">Candidate Database</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">Requested Record Count</label>
                <input
                  type="number"
                  min={1}
                  max={100000}
                  value={form.requestedCount}
                  onChange={(e) => setForm({ ...form, requestedCount: Number(e.target.value) })}
                  className="exec-input w-full"
                />
              </div>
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
                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-600">Test UPI ID</label>
                      <input defaultValue="success@razorpay" className="exec-input w-full font-mono text-xs" />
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
