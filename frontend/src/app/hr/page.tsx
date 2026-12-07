'use client';

import React, { useEffect, useState } from 'react';
import { Search, History, ShieldCheck, Plus, UploadCloud } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { VerificationBadge } from '@/components/VerificationBadge';
import { TraceabilityModal } from '@/components/TraceabilityModal';
import { ExcelUploadModal } from '@/components/ExcelUploadModal';

export default function HrDatabasePage() {
  const [items, setItems] = useState<any[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [companyCategory, setCompanyCategory] = useState('');
  const [hiringRole, setHiringRole] = useState('');
  const [traceId, setTraceId] = useState<string | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<any>(null);
  const [fieldName, setFieldName] = useState('official_email');
  const [fieldStatus, setFieldStatus] = useState('contact_verified');
  const [showAdd, setShowAdd] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    designation: '',
    companyId: '',
    city: 'Hyderabad',
    state: 'Telangana',
    officialEmail: '',
    professionalPhone: '',
    hiringSpecialization: '',
  });

  const load = async () => {
    const params = new URLSearchParams({ limit: '50' });
    if (q) params.set('q', q);
    if (city) params.set('city', city);
    if (companyCategory) params.set('companyCategory', companyCategory);
    if (hiringRole) params.set('hiringRole', hiringRole);
    const [data, compRes] = await Promise.all([
      apiFetch(`/hr?${params.toString()}`),
      apiFetch('/companies?limit=100').catch(() => ({ items: [] })),
    ]);
    setItems(data.items ?? []);
    setTotal(data.total ?? 0);
    setCompanies(compRes.items ?? []);
    if (!form.companyId && compRes.items?.length) {
      setForm((f) => ({ ...f, companyId: compRes.items[0].id }));
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, [city, companyCategory, hiringRole]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/hr', { method: 'POST', body: JSON.stringify(form) });
    setShowAdd(false);
    setForm((f) => ({ ...f, fullName: '', designation: '', officialEmail: '', professionalPhone: '', hiringSpecialization: '' }));
    load();
  };

  const submitFieldVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyTarget) return;
    await apiFetch('/verification/fields', {
      method: 'PUT',
      body: JSON.stringify({
        entityType: 'hr_contact',
        entityId: verifyTarget.id,
        fieldName,
        verificationStatus: fieldStatus,
      }),
    });
    setVerifyTarget(null);
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-editorial text-2xl font-normal tracking-tight text-zinc-900 sm:text-3xl">
            HR Contacts Database <span className="ml-1.5 rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 font-sans text-xs font-semibold text-zinc-600 tabular-nums">{total.toLocaleString()}</span>
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500">Recruitment professionals linked to canonical companies, categories, locations & hiring roles.</p>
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

      <div className="exec-card grid grid-cols-1 gap-2.5 p-4 md:grid-cols-4">
        <div className="flex gap-1.5">
          <input placeholder="Search HR name, designation, company..." value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} className="exec-input w-full" />
          <button onClick={load} className="rounded-lg bg-zinc-900 px-3 text-white hover:bg-zinc-800"><Search className="h-4 w-4" /></button>
        </div>
        <input placeholder="City (e.g. Hyderabad, Bengaluru)" value={city} onChange={(e) => setCity(e.target.value)} className="exec-input" />
        <input placeholder="Company Category (MNC, Startup, Product-Based)" value={companyCategory} onChange={(e) => setCompanyCategory(e.target.value)} className="exec-input" />
        <input placeholder="Hiring Role (e.g. Software Developer)" value={hiringRole} onChange={(e) => setHiringRole(e.target.value)} className="exec-input" />
      </div>

      <div className="exec-table-wrap">
        <table className="min-w-full divide-y divide-zinc-200/80">
          <thead>
            <tr>
              <th className="exec-th">HR ID</th>
              <th className="exec-th">Name & Designation</th>
              <th className="exec-th">Company & Category</th>
              <th className="exec-th">Location</th>
              <th className="exec-th">Official Email</th>
              <th className="exec-th">Phone</th>
              <th className="exec-th">Hiring Roles</th>
              <th className="exec-th">Verification</th>
              <th className="exec-th">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 bg-white">
            {items.map((h) => (
              <tr key={h.id} className="transition hover:bg-zinc-50/80">
                <td className="exec-td font-mono text-[11px] text-zinc-500">{h.hrUid}</td>
                <td className="exec-td">
                  <div className="font-semibold text-zinc-900">{h.fullName}</div>
                  <div className="text-[11px] text-zinc-500">{h.designation || '—'}</div>
                </td>
                <td className="exec-td">
                  <div className="font-medium text-zinc-800">{h.company?.name}</div>
                  <div className="text-[11px] text-zinc-400">{(h.company?.categories ?? []).map((c: any) => c.category?.name).join(', ') || h.company?.companyType || '—'}</div>
                </td>
                <td className="exec-td">{[h.officeLocation?.city, h.officeLocation?.country].filter(Boolean).join(', ') || '—'}</td>
                <td className="exec-td">{h.officialEmail || '—'}</td>
                <td className="exec-td font-mono text-[11px]">{h.professionalPhoneE164 || '—'}</td>
                <td className="exec-td">
                  <div className="flex flex-wrap gap-1">
                    {(h.hiringRoles ?? []).map((r: any) => (
                      <span key={r.roleCategoryId} className="rounded-md border border-sky-200/70 bg-[#F0F9FF] px-1.5 py-0.5 text-[10px] font-medium text-[#0369A1]">{r.roleCategory?.name}</span>
                    ))}
                  </div>
                </td>
                <td className="exec-td"><VerificationBadge status={h.overallVerificationStatus} /></td>
                <td className="exec-td">
                  <div className="flex items-center gap-2.5">
                    <button onClick={() => setVerifyTarget(h)} className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline"><ShieldCheck className="h-3.5 w-3.5" /> Verify Field</button>
                    <button onClick={() => setTraceId(h.id)} className="inline-flex items-center gap-1 font-medium text-[#0284C7] hover:underline"><History className="h-3.5 w-3.5" /> Trace</button>
                  </div>
                </td>
              </tr>
            ))}
            {items.length === 0 && <tr><td colSpan={9} className="py-12 text-center text-xs text-zinc-400">No HR contacts match your filter criteria.</td></tr>}
          </tbody>
        </table>
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/30 p-4 backdrop-blur-xs">
          <form onSubmit={handleCreate} className="w-full max-w-md space-y-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-bold text-zinc-900">Add HR Contact</h2>
            <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="exec-input w-full" />
            <input placeholder="Designation (e.g. Technical Recruiter)" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} className="exec-input w-full" />
            <select required value={form.companyId} onChange={(e) => setForm({ ...form, companyId: e.target.value })} className="exec-input w-full">
              {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input placeholder="Official Email" value={form.officialEmail} onChange={(e) => setForm({ ...form, officialEmail: e.target.value })} className="exec-input w-full" />
            <input placeholder="Professional Phone" value={form.professionalPhone} onChange={(e) => setForm({ ...form, professionalPhone: e.target.value })} className="exec-input w-full" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="exec-input" />
              <input placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="exec-input" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="exec-btn-secondary">Cancel</button>
              <button type="submit" className="exec-btn-primary">Save HR Contact</button>
            </div>
          </form>
        </div>
      )}

      {verifyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/30 p-4 backdrop-blur-xs">
          <form onSubmit={submitFieldVerification} className="w-full max-w-sm space-y-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 className="text-sm font-bold text-zinc-900">Field-Level Verification: {verifyTarget.fullName}</h2>
            <select value={fieldName} onChange={(e) => setFieldName(e.target.value)} className="exec-input w-full">
              <option value="official_email">Official Email</option>
              <option value="professional_phone_e164">Professional Phone</option>
              <option value="company_affiliation">Company Affiliation</option>
              <option value="linkedin_url">LinkedIn Profile</option>
            </select>
            <select value={fieldStatus} onChange={(e) => setFieldStatus(e.target.value)} className="exec-input w-full">
              <option value="contact_verified">Contact Verified</option>
              <option value="source_verified">Source Verified</option>
              <option value="fully_verified">Fully Verified</option>
              <option value="needs_review">Needs Review</option>
              <option value="inactive">Inactive</option>
              <option value="rejected">Rejected</option>
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setVerifyTarget(null)} className="exec-btn-secondary">Cancel</button>
              <button type="submit" className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">Save Status</button>
            </div>
          </form>
        </div>
      )}

      <TraceabilityModal entityType="hr_contact" entityId={traceId} onClose={() => setTraceId(null)} />
      <ExcelUploadModal
        open={showUpload}
        onClose={() => setShowUpload(false)}
        entityType="hr_contact"
        entityLabel="HR Contacts"
        onSuccess={() => load().catch(() => {})}
      />
    </div>
  );
}
