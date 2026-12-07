'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';

export default function SettingsPage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [sources, setSources] = useState<any[]>([]);
  const [domains, setDomains] = useState<any[]>([]);
  const [catForm, setCatForm] = useState({ taxonomyType: 'company_category', code: '', name: '' });
  const [domForm, setDomForm] = useState({ code: '', name: '', description: '' });

  const load = async () => {
    const [c, s, d] = await Promise.all([
      apiFetch('/taxonomy/categories'),
      apiFetch('/taxonomy/sources'),
      apiFetch('/taxonomy/domains'),
    ]);
    setCategories(c.categories ?? []);
    setSources(s.sources ?? []);
    setDomains(d.domains ?? []);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/taxonomy/categories', { method: 'POST', body: JSON.stringify(catForm) });
    setCatForm({ taxonomyType: 'company_category', code: '', name: '' });
    load();
  };

  const addDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/taxonomy/domains', { method: 'POST', body: JSON.stringify(domForm) });
    setDomForm({ code: '', name: '', description: '' });
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-normal tracking-tight text-zinc-900 sm:text-3xl">
          System Settings, Taxonomies & Extensible Domains
        </h1>
        <p className="mt-0.5 text-xs text-zinc-500">
          Add configurable company categories, branches, data sources, and new dataset verticals without rebuilding.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="exec-card p-5">
          <h2 className="mb-3 text-sm font-semibold text-zinc-900">
            Configurable Categories ({categories.length})
          </h2>
          <form onSubmit={addCategory} className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <select
              value={catForm.taxonomyType}
              onChange={(e) => setCatForm({ ...catForm, taxonomyType: e.target.value })}
              className="exec-input"
            >
              <option value="company_category">Company Category</option>
              <option value="industry">Industry</option>
              <option value="branch">Branch</option>
              <option value="job_role">Job Role</option>
            </select>
            <input
              required
              placeholder="Code (e.g. DEEPTECH)"
              value={catForm.code}
              onChange={(e) => setCatForm({ ...catForm, code: e.target.value })}
              className="exec-input"
            />
            <div className="flex gap-1.5">
              <input
                required
                placeholder="Display Name"
                value={catForm.name}
                onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
                className="exec-input"
              />
              <button type="submit" className="exec-btn-primary shrink-0 px-3">Add</button>
            </div>
          </form>
          <div className="flex max-h-56 flex-wrap gap-1.5 overflow-y-auto">
            {categories.map((c) => (
              <span
                key={c.id}
                className="rounded-full border border-zinc-200/80 bg-zinc-50 px-2.5 py-1 text-[11px] text-zinc-700"
              >
                <b className="font-medium text-zinc-500">{c.taxonomyType}:</b> {c.name}
              </span>
            ))}
          </div>
        </div>

        <div className="exec-card p-5">
          <h2 className="mb-3 text-sm font-semibold text-zinc-900">
            Extensible Future Dataset Domains ({domains.length})
          </h2>
          <form onSubmit={addDomain} className="mb-4 space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                placeholder="Domain Code (e.g. startups_funding)"
                value={domForm.code}
                onChange={(e) => setDomForm({ ...domForm, code: e.target.value })}
                className="exec-input"
              />
              <input
                required
                placeholder="Domain Name"
                value={domForm.name}
                onChange={(e) => setDomForm({ ...domForm, name: e.target.value })}
                className="exec-input"
              />
            </div>
            <div className="flex gap-2">
              <input
                placeholder="Description"
                value={domForm.description}
                onChange={(e) => setDomForm({ ...domForm, description: e.target.value })}
                className="exec-input flex-1"
              />
              <button type="submit" className="shrink-0 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-zinc-800">
                Register Domain
              </button>
            </div>
          </form>
          <div className="space-y-2">
            {domains.map((d) => (
              <div key={d.id} className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3 text-xs">
                <div className="font-semibold text-zinc-900">{d.name} ({d.code})</div>
                <div className="mt-0.5 text-zinc-500">{d.description || 'Custom JSONB-indexed vertical'}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="exec-card p-5">
        <h2 className="mb-3 text-sm font-semibold text-zinc-900">
          Authorized Data Sources ({sources.length})
        </h2>
        <div className="grid gap-3 md:grid-cols-3">
          {sources.map((s) => (
            <div key={s.id} className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3.5 text-xs">
              <div className="font-semibold text-zinc-900">{s.name}</div>
              <div className="mt-0.5 text-zinc-500 tabular-nums">Type: {s.sourceType} • Reliability: {s.reliabilityScore}%</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
