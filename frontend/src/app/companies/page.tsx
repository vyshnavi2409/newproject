'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Search, UploadCloud } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { VerificationBadge } from '@/components/VerificationBadge';
import { ExcelUploadModal } from '@/components/ExcelUploadModal';

export default function CompaniesPage() {
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [city, setCity] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [form, setForm] = useState({ name: '', website: '', companyType: 'MNC', hqCity: 'Hyderabad', hqState: 'Telangana' });

  const load = async () => {
    const p = new URLSearchParams({ limit: '50' });
    if (q) p.set('q', q);
    if (category) p.set('category', category);
    if (city) p.set('city', city);
    const data = await apiFetch(`/companies?${p.toString()}`);
    setItems(data.items ?? []);
    setTotal(data.total ?? 0);
  };

  useEffect(() => {
    load().catch(() => {});
  }, [category, city]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/companies', { method: 'POST', body: JSON.stringify(form) });
    setShowAdd(false);
    setForm({ name: '', website: '', companyType: 'MNC', hqCity: 'Hyderabad', hqState: 'Telangana' });
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-editorial text-2xl font-normal tracking-tight text-zinc-900 sm:text-3xl">
            Company Database <span className="ml-1.5 rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 font-sans text-xs font-semibold text-zinc-600 tabular-nums">{total.toLocaleString()}</span>
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500">Canonical organizations with configurable categories, multi-city offices & linked HR counts.</p>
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

      <div className="exec-card grid grid-cols-1 gap-2.5 p-4 md:grid-cols-3">
        <div className="flex gap-1.5">
          <input placeholder="Search company or domain..." value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} className="exec-input w-full" />
          <button onClick={load} className="rounded-lg bg-zinc-900 px-3 text-white hover:bg-zinc-800"><Search className="h-4 w-4" /></button>
        </div>
        <input placeholder="Category (MNC, SaaS, FinTech, Startup)" value={category} onChange={(e) => setCategory(e.target.value)} className="exec-input" />
        <input placeholder="Office City (Hyderabad, Bengaluru)" value={city} onChange={(e) => setCity(e.target.value)} className="exec-input" />
      </div>

      <div className="exec-table-wrap">
        <table className="min-w-full divide-y divide-zinc-200/80">
          <thead>
            <tr>
              <th className="exec-th">ID</th>
              <th className="exec-th">Company</th>
              <th className="exec-th">Industry & Type</th>
              <th className="exec-th">Categories</th>
              <th className="exec-th">Office Locations</th>
              <th className="exec-th">HR Contacts</th>
              <th className="exec-th">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 bg-white">
            {items.map((c) => (
              <tr key={c.id} className="transition hover:bg-zinc-50/80">
                <td className="exec-td font-mono text-[11px] text-zinc-500">{c.companyUid}</td>
                <td className="exec-td">
                  <div className="font-semibold text-zinc-900">{c.name}</div>
                  <div className="text-[11px] text-[#0284C7]">{c.domain || c.website || '—'}</div>
                </td>
                <td className="exec-td">{c.industry?.name || '—'} • {c.companyType || '—'}</td>
                <td className="exec-td">
                  <div className="flex flex-wrap gap-1">
                    {(c.categories ?? []).map((cat: any) => (
                      <span key={cat.categoryId} className="rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700">{cat.category?.name}</span>
                    ))}
                  </div>
                </td>
                <td className="exec-td">{(c.locations ?? []).map((l: any) => l.location?.city).filter(Boolean).join(', ') || c.hqLocation?.city || '—'}</td>
                <td className="exec-td font-semibold tabular-nums text-zinc-900">{c._count?.hrContacts ?? 0}</td>
                <td className="exec-td"><VerificationBadge status={c.overallVerificationStatus} /></td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={7} className="py-12 text-center text-xs text-zinc-400">No companies found.</td></tr>}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/30 p-4 backdrop-blur-xs">
          <form onSubmit={handleCreate} className="w-full max-w-md space-y-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-bold text-zinc-900">Add Company</h2>
            <input required placeholder="Company Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="exec-input w-full" />
            <input placeholder="Website (https://...)" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} className="exec-input w-full" />
            <select value={form.companyType} onChange={(e) => setForm({ ...form, companyType: e.target.value })} className="exec-input w-full">
              <option value="MNC">MNC</option>
              <option value="Startup">Startup</option>
              <option value="Mid-sized">Mid-sized</option>
              <option value="Large Enterprise">Large Enterprise</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="HQ City" value={form.hqCity} onChange={(e) => setForm({ ...form, hqCity: e.target.value })} className="exec-input" />
              <input placeholder="HQ State" value={form.hqState} onChange={(e) => setForm({ ...form, hqState: e.target.value })} className="exec-input" />
            </div>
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
        entityType="company"
        entityLabel="Companies"
        onSuccess={() => load().catch(() => {})}
      />
    </div>
  );
}
