'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Search, UploadCloud } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { VerificationBadge } from '@/components/VerificationBadge';
import { ExcelUploadModal } from '@/components/ExcelUploadModal';

export default function CollegesPage() {
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [state, setState] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [form, setForm] = useState({ name: '', city: '', district: '', state: '', universityAffiliation: '' });

  const load = async () => {
    const p = new URLSearchParams({ limit: '50' });
    if (q) p.set('q', q);
    if (state) p.set('state', state);
    const data = await apiFetch(`/colleges?${p.toString()}`);
    setItems(data.items ?? []);
    setTotal(data.total ?? 0);
  };

  useEffect(() => {
    load().catch(() => {});
  }, [state]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/colleges', { method: 'POST', body: JSON.stringify(form) });
    setShowAdd(false);
    setForm({ name: '', city: '', district: '', state: '', universityAffiliation: '' });
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-editorial text-2xl font-normal tracking-tight text-zinc-900 sm:text-3xl">
            College Database <span className="ml-1.5 rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 font-sans text-xs font-semibold text-zinc-600 tabular-nums">{total.toLocaleString()}</span>
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500">Single canonical record per institution—thousands of students link here without repeating college metadata.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setShowAdd(true)} className="exec-btn-secondary">
            <Plus className="h-4 w-4" /> Manual Entry
          </button>
          <button onClick={() => setShowUpload(true)} className="exec-btn-primary">
            <UploadCloud className="h-4 w-4" /> Upload Excel
          </button>
        </div>
      </div>

      <div className="exec-card grid grid-cols-1 gap-2.5 p-4 md:grid-cols-2">
        <div className="flex gap-1.5">
          <input placeholder="Search college name..." value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} className="exec-input w-full" />
          <button onClick={load} className="rounded-lg bg-zinc-900 px-3 text-white hover:bg-zinc-800"><Search className="h-4 w-4" /></button>
        </div>
        <input placeholder="Filter by State (e.g. Andhra Pradesh)" value={state} onChange={(e) => setState(e.target.value)} className="exec-input" />
      </div>

      <div className="exec-table-wrap">
        <table className="min-w-full divide-y divide-zinc-200/80">
          <thead>
            <tr>
              <th className="exec-th">College ID</th>
              <th className="exec-th">College Name</th>
              <th className="exec-th">City / District</th>
              <th className="exec-th">State</th>
              <th className="exec-th">Enrolled Students</th>
              <th className="exec-th">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 bg-white">
            {items.map((col) => (
              <tr key={col.id} className="transition hover:bg-zinc-50/80">
                <td className="exec-td font-mono text-[11px] text-zinc-500">{col.collegeUid}</td>
                <td className="exec-td font-semibold text-zinc-900">{col.name}</td>
                <td className="exec-td">{[col.location?.city, col.location?.district].filter(Boolean).join(' / ') || '—'}</td>
                <td className="exec-td">{col.location?.state || '—'}</td>
                <td className="exec-td font-semibold tabular-nums text-[#0284C7]">{(col._count?.students ?? 0).toLocaleString()}</td>
                <td className="exec-td"><VerificationBadge status={col.overallVerificationStatus} /></td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={6} className="py-12 text-center text-xs text-zinc-400">No colleges found.</td></tr>}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/30 p-4 backdrop-blur-xs">
          <form onSubmit={handleCreate} className="w-full max-w-md space-y-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-bold text-zinc-900">Register College</h2>
            <input required placeholder="College Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="exec-input w-full" />
            <div className="grid grid-cols-3 gap-2">
              <input placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="exec-input" />
              <input placeholder="District" value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })} className="exec-input" />
              <input placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="exec-input" />
            </div>
            <input placeholder="University Affiliation" value={form.universityAffiliation} onChange={(e) => setForm({ ...form, universityAffiliation: e.target.value })} className="exec-input w-full" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="exec-btn-secondary">Cancel</button>
              <button type="submit" className="exec-btn-primary">Save</button>
            </div>
          </form>
        </div>
      )}

      <ExcelUploadModal
        open={showUpload}
        onClose={() => setShowUpload(false)}
        entityType="college"
        entityLabel="Colleges"
        onSuccess={() => load().catch(() => {})}
      />
    </div>
  );
}
