'use client';

import React, { useEffect, useState } from 'react';
import { Search, Plus, Columns3, CheckSquare, History, ChevronLeft, ChevronRight, Eye, X, Award, Briefcase, UploadCloud } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { VerificationBadge } from '@/components/VerificationBadge';
import { TraceabilityModal } from '@/components/TraceabilityModal';
import { ExcelUploadModal } from '@/components/ExcelUploadModal';

const ALL_COLUMNS = [
  { key: 'studentUid', label: 'Student ID' },
  { key: 'fullName', label: 'Full Name' },
  { key: 'email', label: 'Email' },
  { key: 'mobileE164', label: 'Mobile' },
  { key: 'college', label: 'College & Location' },
  { key: 'branch', label: 'Branch' },
  { key: 'year', label: 'Year / Grad' },
  { key: 'cgpa', label: 'CGPA' },
  { key: 'skills', label: 'Skills' },
  { key: 'verification', label: 'Verification' },
  { key: 'sharing', label: 'Sharing' },
];

export default function StudentsPage() {
  const [items, setItems] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [districtFilter, setDistrictFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [gradFilter, setGradFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [visibleCols, setVisibleCols] = useState<string[]>(ALL_COLUMNS.map((c) => c.key));
  const [showColPicker, setShowColPicker] = useState(false);
  const [traceId, setTraceId] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<any>(null);
  const [certForm, setCertForm] = useState({ title: '', issuingOrg: '', issuedYear: 2025 });
  const [expForm, setExpForm] = useState({ expType: 'internship', title: '', organization: '', durationMonths: 3 });
  const [showAdd, setShowAdd] = useState(false);
  const [showUpload, setShowUpload] = useState(false);
  const [form, setForm] = useState({ fullName: '', email: '', mobile: '', currentYearOfStudy: 1, graduationYear: 2030, skillNames: 'Python, SQL' });

  const load = async () => {
    const params = new URLSearchParams({ page: String(page), limit: '25' });
    if (q) params.set('q', q);
    if (stateFilter) params.set('state', stateFilter);
    if (districtFilter) params.set('district', districtFilter);
    if (branchFilter) params.set('branch', branchFilter);
    if (yearFilter) params.set('year', yearFilter);
    if (gradFilter) params.set('graduationYear', gradFilter);
    const data = await apiFetch(`/students?${params.toString()}`);
    setItems(data.items ?? []);
    setTotal(data.total ?? 0);
  };

  useEffect(() => {
    load().catch(() => {});
  }, [page, stateFilter, districtFilter, branchFilter, yearFilter, gradFilter]);

  const openDetail = async (id: string) => {
    const res = await apiFetch(`/students/${id}`);
    setDetailData(res.student);
  };

  const addCertification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailData) return;
    await apiFetch(`/students/${detailData.id}/certifications`, {
      method: 'POST',
      body: JSON.stringify({ ...certForm, issuedYear: Number(certForm.issuedYear) }),
    });
    setCertForm({ title: '', issuingOrg: '', issuedYear: 2025 });
    openDetail(detailData.id);
  };

  const addExperience = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailData) return;
    await apiFetch(`/students/${detailData.id}/experiences`, {
      method: 'POST',
      body: JSON.stringify({ ...expForm, durationMonths: Number(expForm.durationMonths) }),
    });
    setExpForm({ expType: 'internship', title: '', organization: '', durationMonths: 3 });
    openDetail(detailData.id);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const bulkApproveSharing = async (sharingEligibility: string, overallVerificationStatus?: string) => {
    if (selectedIds.length === 0) return;
    await apiFetch('/students/bulk', {
      method: 'PATCH',
      body: JSON.stringify({ ids: selectedIds, sharingEligibility, overallVerificationStatus }),
    });
    setSelectedIds([]);
    load();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/students', {
      method: 'POST',
      body: JSON.stringify({
        fullName: form.fullName,
        email: form.email || null,
        mobile: form.mobile || null,
        currentYearOfStudy: Number(form.currentYearOfStudy),
        graduationYear: Number(form.graduationYear),
        skillNames: form.skillNames.split(',').map((s) => s.trim()).filter(Boolean),
      }),
    });
    setShowAdd(false);
    setForm({ fullName: '', email: '', mobile: '', currentYearOfStudy: 1, graduationYear: 2030, skillNames: 'Python, SQL' });
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-normal tracking-tight text-zinc-900 sm:text-3xl">
            Student Database <span className="ml-1.5 rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 font-sans text-xs font-semibold text-zinc-600 tabular-nums">{total.toLocaleString()}</span>
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500">Normalized student profiles linked to colleges, locations, branches, certifications & internships.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <button onClick={() => setShowColPicker(!showColPicker)} className="exec-btn-secondary">
              <Columns3 className="h-4 w-4 text-zinc-500" /> Columns
            </button>
            {showColPicker && (
              <div className="absolute right-0 z-20 mt-1.5 w-48 rounded-xl border border-zinc-200 bg-white p-2 shadow-xl">
                {ALL_COLUMNS.map((c) => (
                  <label key={c.key} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs text-zinc-700 hover:bg-zinc-50">
                    <input type="checkbox" checked={visibleCols.includes(c.key)} onChange={() => setVisibleCols((prev) => prev.includes(c.key) ? prev.filter((x) => x !== c.key) : [...prev, c.key])} />
                    {c.label}
                  </label>
                ))}
              </div>
            )}
          </div>
          <button onClick={() => setShowAdd(true)} className="exec-btn-secondary">
            <Plus className="h-4 w-4" /> Manual Entry
          </button>
          <button onClick={() => setShowUpload(true)} className="exec-btn-primary">
            <UploadCloud className="h-4 w-4" /> Upload Excel
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="exec-card grid grid-cols-2 gap-2.5 p-4 md:grid-cols-6">
        <div className="col-span-2 flex gap-1.5">
          <input placeholder="Quick search name, UID, email, college..." value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} className="exec-input w-full" />
          <button onClick={() => { setPage(1); load(); }} className="rounded-lg bg-zinc-900 px-3 text-white transition hover:bg-zinc-800"><Search className="h-4 w-4" /></button>
        </div>
        <input placeholder="State (e.g. Andhra Pradesh)" value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} className="exec-input" />
        <input placeholder="District (e.g. Kurnool)" value={districtFilter} onChange={(e) => setDistrictFilter(e.target.value)} className="exec-input" />
        <input placeholder="Branch (e.g. CSE)" value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="exec-input" />
        <div className="flex gap-1.5">
          <input placeholder="Yr (1-4)" value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className="exec-input w-1/2" />
          <input placeholder="Grad Yr" value={gradFilter} onChange={(e) => setGradFilter(e.target.value)} className="exec-input w-1/2" />
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200/80 bg-[#F0F9FF] px-4 py-2.5 text-xs">
          <span className="flex items-center gap-2 font-semibold text-[#1B1926]">
            <CheckSquare className="h-4 w-4 text-[#0284C7]" /> {selectedIds.length} students selected
          </span>
          <div className="flex gap-2">
            <button onClick={() => bulkApproveSharing('approved_all', 'fully_verified')} className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700">Mark Verified & Shareable</button>
            <button onClick={() => bulkApproveSharing('internal_only')} className="rounded-lg bg-zinc-800 px-3 py-1.5 font-semibold text-white hover:bg-zinc-900">Set Internal Only</button>
          </div>
        </div>
      )}

      <div className="exec-table-wrap">
        <table className="min-w-full divide-y divide-zinc-200/80">
          <thead>
            <tr>
              <th className="exec-th w-10"><input type="checkbox" onChange={(e) => setSelectedIds(e.target.checked ? items.map((i) => i.id) : [])} /></th>
              {visibleCols.includes('studentUid') && <th className="exec-th">ID</th>}
              {visibleCols.includes('fullName') && <th className="exec-th">Name</th>}
              {visibleCols.includes('email') && <th className="exec-th">Email</th>}
              {visibleCols.includes('mobileE164') && <th className="exec-th">Mobile</th>}
              {visibleCols.includes('college') && <th className="exec-th">College & Location</th>}
              {visibleCols.includes('branch') && <th className="exec-th">Branch</th>}
              {visibleCols.includes('year') && <th className="exec-th">Year / Grad</th>}
              {visibleCols.includes('cgpa') && <th className="exec-th">CGPA</th>}
              {visibleCols.includes('skills') && <th className="exec-th">Skills</th>}
              {visibleCols.includes('verification') && <th className="exec-th">Verification</th>}
              {visibleCols.includes('sharing') && <th className="exec-th">Sharing</th>}
              <th className="exec-th">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 bg-white">
            {items.map((s) => (
              <tr key={s.id} className="transition hover:bg-zinc-50/80">
                <td className="exec-td"><input type="checkbox" checked={selectedIds.includes(s.id)} onChange={() => toggleSelect(s.id)} /></td>
                {visibleCols.includes('studentUid') && <td className="exec-td font-mono text-[11px] text-zinc-500">{s.studentUid}</td>}
                {visibleCols.includes('fullName') && (
                  <td className="exec-td">
                    <div className="font-semibold text-zinc-900">{s.fullName}</div>
                    {s.jobPreferences?.hallTicket && (
                      <div className="mt-0.5 font-mono text-[10px] text-[#0369A1]">
                        HT: {s.jobPreferences.hallTicket}{s.jobPreferences.rank ? ` • Rank ${s.jobPreferences.rank}` : ''}
                      </div>
                    )}
                  </td>
                )}
                {visibleCols.includes('email') && <td className="exec-td text-zinc-600">{s.email || '—'}</td>}
                {visibleCols.includes('mobileE164') && <td className="exec-td font-mono text-[11px] text-zinc-600">{s.mobileE164 || '—'}</td>}
                {visibleCols.includes('college') && (
                  <td className="exec-td">
                    <div className="font-medium text-zinc-800">{s.college?.name || '—'}</div>
                    <div className="text-[11px] text-zinc-400">{[s.college?.location?.district, s.college?.location?.state].filter(Boolean).join(', ')}</div>
                  </td>
                )}
                {visibleCols.includes('branch') && <td className="exec-td">{s.branch?.name || '—'}</td>}
                {visibleCols.includes('year') && <td className="exec-td tabular-nums">Yr {s.currentYearOfStudy ?? '—'} / {s.graduationYear ?? '—'}</td>}
                {visibleCols.includes('cgpa') && <td className="exec-td tabular-nums">{s.cgpa ?? '—'}</td>}
                {visibleCols.includes('skills') && (
                  <td className="exec-td">
                    <div className="flex flex-wrap gap-1">
                      {(s.skills ?? []).slice(0, 3).map((sk: any) => (
                        <span key={sk.skillId} className="rounded-md border border-zinc-200 bg-zinc-50 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700">{sk.skill?.name}</span>
                      ))}
                    </div>
                  </td>
                )}
                {visibleCols.includes('verification') && <td className="exec-td"><VerificationBadge status={s.overallVerificationStatus} /></td>}
                {visibleCols.includes('sharing') && <td className="exec-td"><VerificationBadge status={s.sharingEligibility} /></td>}
                <td className="exec-td">
                  <div className="flex items-center gap-2.5">
                    <button onClick={() => openDetail(s.id)} className="inline-flex items-center gap-1 font-medium text-zinc-600 hover:text-[#0284C7]">
                      <Eye className="h-3.5 w-3.5" /> Profile
                    </button>
                    <button onClick={() => setTraceId(s.id)} className="inline-flex items-center gap-1 font-medium text-[#0284C7] hover:underline">
                      <History className="h-3.5 w-3.5" /> Trace
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={13} className="py-12 text-center text-xs text-zinc-400">No students found matching current filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-zinc-500">
        <span className="tabular-nums">Page {page} • Showing {items.length} of {total.toLocaleString()} records</span>
        <div className="flex gap-2">
          <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="exec-btn-secondary py-1.5"><ChevronLeft className="h-3.5 w-3.5" /> Prev</button>
          <button disabled={page * 25 >= total} onClick={() => setPage((p) => p + 1)} className="exec-btn-secondary py-1.5">Next <ChevronRight className="h-3.5 w-3.5" /></button>
        </div>
      </div>

      {detailData && (
        <div className="fixed inset-0 z-50 flex items-center justify-end bg-zinc-900/30 backdrop-blur-xs">
          <div className="h-full w-full max-w-xl overflow-y-auto bg-white p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-zinc-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-zinc-900">{detailData.fullName}</h2>
                <p className="text-xs text-zinc-500">{detailData.studentUid} • {detailData.college?.name || 'No College'}</p>
              </div>
              <button onClick={() => setDetailData(null)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100"><X className="h-5 w-5" /></button>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 text-xs">
              <div><span className="text-zinc-500">Email:</span> <b className="text-zinc-900">{detailData.email || '—'}</b></div>
              <div><span className="text-zinc-500">Mobile:</span> <b className="text-zinc-900">{detailData.mobileE164 || '—'}</b></div>
              <div><span className="text-zinc-500">Branch:</span> <b className="text-zinc-900">{detailData.branch?.name || '—'}</b></div>
              <div><span className="text-zinc-500">Year / Grad:</span> <b className="text-zinc-900">Yr {detailData.currentYearOfStudy ?? '—'} / {detailData.graduationYear ?? '—'}</b></div>
              <div><span className="text-zinc-500">CGPA / Backlogs:</span> <b className="text-zinc-900">{detailData.cgpa ?? '—'} / {detailData.activeBacklogs ?? 0}</b></div>
              <div><span className="text-zinc-500">Placement:</span> <b className="text-zinc-900">{detailData.placementStatus}</b></div>
            </div>

            <section className="space-y-2.5">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-zinc-900"><Award className="h-4 w-4 text-blue-600" /> Certifications ({detailData.certifications?.length ?? 0})</h3>
              <div className="space-y-1.5">
                {(detailData.certifications ?? []).map((c: any) => (
                  <div key={c.id} className="rounded-lg border border-zinc-200 p-2.5 text-xs"><b>{c.title}</b> — {c.issuingOrg} ({c.issuedYear})</div>
                ))}
              </div>
              <form onSubmit={addCertification} className="grid grid-cols-3 gap-2">
                <input required placeholder="Certification Title" value={certForm.title} onChange={(e) => setCertForm({ ...certForm, title: e.target.value })} className="exec-input" />
                <input placeholder="Issuer (e.g. AWS)" value={certForm.issuingOrg} onChange={(e) => setCertForm({ ...certForm, issuingOrg: e.target.value })} className="exec-input" />
                <button type="submit" className="exec-btn-primary">Add Cert</button>
              </form>
            </section>

            <section className="space-y-2.5">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-zinc-900"><Briefcase className="h-4 w-4 text-emerald-600" /> Internships & Projects ({detailData.experiences?.length ?? 0})</h3>
              <div className="space-y-1.5">
                {(detailData.experiences ?? []).map((ex: any) => (
                  <div key={ex.id} className="rounded-lg border border-zinc-200 p-2.5 text-xs">
                    <span className="mr-1.5 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-zinc-600">{ex.expType}</span>
                    <b>{ex.title}</b> @ {ex.organization || 'Academic'} ({ex.durationMonths ?? 0} mos)
                  </div>
                ))}
              </div>
              <form onSubmit={addExperience} className="grid grid-cols-4 gap-2">
                <select value={expForm.expType} onChange={(e) => setExpForm({ ...expForm, expType: e.target.value })} className="exec-input">
                  <option value="internship">Internship</option>
                  <option value="project">Project</option>
                </select>
                <input required placeholder="Title" value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} className="exec-input" />
                <input placeholder="Organization" value={expForm.organization} onChange={(e) => setExpForm({ ...expForm, organization: e.target.value })} className="exec-input" />
                <button type="submit" className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700">Add</button>
              </form>
            </section>
          </div>
        </div>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/30 p-4 backdrop-blur-xs">
          <form onSubmit={handleCreate} className="w-full max-w-md space-y-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-bold text-zinc-900">Add Student Record</h2>
            <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="exec-input w-full" />
            <input placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="exec-input w-full" />
            <input placeholder="Mobile (+91...)" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="exec-input w-full" />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" placeholder="Current Year (1-4)" value={form.currentYearOfStudy} onChange={(e) => setForm({ ...form, currentYearOfStudy: Number(e.target.value) })} className="exec-input" />
              <input type="number" placeholder="Graduation Year" value={form.graduationYear} onChange={(e) => setForm({ ...form, graduationYear: Number(e.target.value) })} className="exec-input" />
            </div>
            <input placeholder="Skills (comma separated)" value={form.skillNames} onChange={(e) => setForm({ ...form, skillNames: e.target.value })} className="exec-input w-full" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowAdd(false)} className="exec-btn-secondary">Cancel</button>
              <button type="submit" className="exec-btn-primary">Save Student</button>
            </div>
          </form>
        </div>
      )}

      <TraceabilityModal entityType="student" entityId={traceId} onClose={() => setTraceId(null)} />
      <ExcelUploadModal
        open={showUpload}
        onClose={() => setShowUpload(false)}
        entityType="student"
        entityLabel="Students"
        onSuccess={() => load().catch(() => {})}
      />
    </div>
  );
}
