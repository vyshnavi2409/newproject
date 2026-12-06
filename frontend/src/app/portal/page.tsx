'use client';

import React, { useEffect, useState } from 'react';
import { Download, Plus, PackageCheck } from 'lucide-react';
import { apiFetch, getDownloadUrl } from '@/lib/api';

export default function CustomerPortalPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({
    requirementTitle: '',
    requirementDescription: '',
    targetEntityType: 'student',
    requestedCount: 1000,
  });

  const load = async () => {
    const data = await apiFetch('/orders/my');
    setOrders(data.orders ?? []);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const submitRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/orders/my', {
      method: 'POST',
      body: JSON.stringify({ ...form, requestedCount: Number(form.requestedCount) }),
    });
    setShowNew(false);
    setForm({ requirementTitle: '', requirementDescription: '', targetEntityType: 'student', requestedCount: 1000 });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900">Customer Dataset Portal</h1>
          <p className="mt-0.5 text-xs text-zinc-500">
            Submit custom data requests, track approval & payment status, and download your authorized datasets.
          </p>
        </div>
        <button onClick={() => setShowNew(true)} className="exec-btn-primary inline-flex items-center gap-1.5">
          <Plus className="h-3.5 w-3.5" /> Submit Data Requirement
        </button>
      </div>

      <div className="space-y-3">
        {orders.map((o) => (
          <div key={o.id} className="exec-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-zinc-500">{o.orderUid}</span>
                  <span className="rounded-full border border-blue-200/80 bg-blue-50 px-2 py-0.5 text-[11px] font-medium uppercase text-blue-700">
                    {o.orderStatus}
                  </span>
                  <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] uppercase text-zinc-600">
                    {o.paymentStatus}
                  </span>
                </div>
                <h2 className="mt-1.5 text-base font-semibold text-zinc-900">{o.requirementTitle}</h2>
                <p className="mt-0.5 text-xs text-zinc-600">{o.requirementDescription}</p>
                <p className="mt-1.5 text-xs text-zinc-500 tabular-nums">
                  Requested: <b className="text-zinc-900">{o.requestedCount.toLocaleString()}</b> • Shared: <b className="text-emerald-700">{o.sharedCount.toLocaleString()}</b>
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
                {(o.exports ?? []).length === 0 && (
                  <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                    <PackageCheck className="h-4 w-4" /> Pending preparation / approval
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}
        {orders.length === 0 && (
          <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center text-xs text-zinc-500">
            You have no dataset orders yet. Click &ldquo;Submit Data Requirement&rdquo; to request a custom dataset.
          </div>
        )}
      </div>

      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-4 backdrop-blur-sm">
          <form onSubmit={submitRequirement} className="w-full max-w-md space-y-3 rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-zinc-900">Request Custom Dataset</h2>
            <input required placeholder="Title (e.g. 2,000 CSE & ECE Students in AP)" value={form.requirementTitle} onChange={(e) => setForm({ ...form, requirementTitle: e.target.value })} className="exec-input" />
            <textarea required rows={3} placeholder="Describe location, branch, graduation year, company category, or skills..." value={form.requirementDescription} onChange={(e) => setForm({ ...form, requirementDescription: e.target.value })} className="exec-input" />
            <div className="grid grid-cols-2 gap-2">
              <select value={form.targetEntityType} onChange={(e) => setForm({ ...form, targetEntityType: e.target.value })} className="exec-input">
                <option value="student">Student Database</option>
                <option value="hr_contact">HR Database</option>
                <option value="candidate">Candidate Database</option>
              </select>
              <input type="number" min={1} value={form.requestedCount} onChange={(e) => setForm({ ...form, requestedCount: Number(e.target.value) })} className="exec-input" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNew(false)} className="exec-btn-secondary">Cancel</button>
              <button type="submit" className="exec-btn-primary">Submit Request</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
