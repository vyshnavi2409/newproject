'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Eye, X } from 'lucide-react';
import { apiFetch } from '@/lib/api';

export default function CustomersPage() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [detail, setDetail] = useState<any>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ organizationName: '', contactPerson: '', email: '', mobile: '', city: '', state: '', customerType: 'recruiter' });

  const load = async () => {
    const data = await apiFetch('/customers');
    setCustomers(data.customers ?? []);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const openDetail = async (id: string) => {
    const res = await apiFetch(`/customers/${id}`);
    setDetail(res.customer);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/customers', { method: 'POST', body: JSON.stringify(form) });
    setShowAdd(false);
    setForm({ organizationName: '', contactPerson: '', email: '', mobile: '', city: '', state: '', customerType: 'recruiter' });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-normal tracking-tight text-zinc-900 sm:text-3xl">Customer CRM & Accounts</h1>
          <p className="mt-0.5 text-xs text-zinc-500">
            Organizations purchasing customized, verified datasets with full order & purchase history.
          </p>
        </div>
        <button onClick={() => setShowAdd(true)} className="exec-btn-primary inline-flex items-center gap-1.5">
          <Plus className="h-3.5 w-3.5" /> Add Customer
        </button>
      </div>

      <div className="exec-table-wrap">
        <table className="min-w-full divide-y divide-zinc-200/80 text-xs">
          <thead>
            <tr>
              <th className="exec-th">Customer ID</th>
              <th className="exec-th">Organization</th>
              <th className="exec-th">Contact Person</th>
              <th className="exec-th">Email / Phone</th>
              <th className="exec-th">Type</th>
              <th className="exec-th">Orders</th>
              <th className="exec-th">Status</th>
              <th className="exec-th">History</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 bg-white">
            {customers.map((c) => (
              <tr key={c.id} className="hover:bg-zinc-50/70">
                <td className="exec-td font-mono text-[11px] text-zinc-500">{c.customerUid}</td>
                <td className="exec-td font-medium text-zinc-900">{c.organizationName}</td>
                <td className="exec-td text-zinc-600">{c.contactPerson}</td>
                <td className="exec-td text-zinc-600">{c.email} • {c.mobileE164 || '—'}</td>
                <td className="exec-td capitalize text-zinc-600">{c.customerType}</td>
                <td className="exec-td font-semibold text-[#7C5CFC] tabular-nums">{c._count?.orders ?? 0}</td>
                <td className="exec-td">
                  <span className="rounded-full border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium uppercase text-emerald-700">
                    {c.accountStatus}
                  </span>
                </td>
                <td className="exec-td">
                  <button onClick={() => openDetail(c.id)} className="inline-flex items-center gap-1 font-medium text-[#7C5CFC] hover:underline">
                    <Eye className="h-3.5 w-3.5" /> View Orders
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-zinc-950/35 backdrop-blur-sm">
          <div className="h-full w-full max-w-lg space-y-4 overflow-y-auto border-l border-zinc-200/80 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-200/80 pb-3.5">
              <div>
                <h2 className="text-base font-semibold text-zinc-900">{detail.organizationName}</h2>
                <p className="mt-0.5 text-xs text-zinc-500">{detail.customerUid} • {detail.contactPerson} ({detail.email})</p>
              </div>
              <button onClick={() => setDetail(null)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700">
                <X className="h-4 w-4" />
              </button>
            </div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
              Purchase & Order History ({detail.orders?.length ?? 0})
            </h3>
            <div className="space-y-2.5">
              {(detail.orders ?? []).map((o: any) => (
                <div key={o.id} className="space-y-1.5 rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3.5 text-xs">
                  <div className="flex items-center justify-between font-medium text-zinc-900">
                    <span>{o.orderUid} — {o.requirementTitle}</span>
                    <span className="rounded-full border border-violet-200/80 bg-[#FAF8FF] px-2 py-0.5 text-[10px] font-medium uppercase text-[#5B3DF5]">
                      {o.orderStatus}
                    </span>
                  </div>
                  <div className="tabular-nums text-zinc-600">
                    Requested: {o.requestedCount} • Shared: {o.sharedCount} • Payment: {o.paymentStatus}
                  </div>
                  {o.quotedAmount && (
                    <div className="font-semibold text-emerald-700 tabular-nums">
                      Amount: {o.currency} {Number(o.quotedAmount).toLocaleString()}
                    </div>
                  )}
                </div>
              ))}
              {detail.orders?.length === 0 && (
                <p className="rounded-lg border border-dashed border-zinc-200 py-6 text-center text-xs text-zinc-400">
                  No orders placed yet.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-4 backdrop-blur-sm">
          <form onSubmit={handleCreate} className="w-full max-w-md space-y-3 rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-zinc-900">New Customer Organization</h2>
            <input required placeholder="Organization Name" value={form.organizationName} onChange={(e) => setForm({ ...form, organizationName: e.target.value })} className="exec-input" />
            <input required placeholder="Contact Person" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} className="exec-input" />
            <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="exec-input" />
            <input placeholder="Mobile" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="exec-input" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="exec-btn-secondary">Cancel</button>
              <button type="submit" className="exec-btn-primary">Create</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
