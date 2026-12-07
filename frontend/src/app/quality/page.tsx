'use client';

import React, { useEffect, useState } from 'react';
import { GitMerge, RefreshCw, ShieldAlert, CheckCircle2, Filter, ShieldCheck, MailCheck } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { VerificationBadge } from '@/components/VerificationBadge';

export default function QualityPage() {
  const [summary, setSummary] = useState<any>(null);
  const [duplicates, setDuplicates] = useState<any[]>([]);
  const [suppressions, setSuppressions] = useState<any[]>([]);
  const [worklistEntity, setWorklistEntity] = useState<'student' | 'hr_contact'>('student');
  const [worklistFilter, setWorklistFilter] = useState('pending');
  const [worklistItems, setWorklistItems] = useState<any[]>([]);
  const [fieldTarget, setFieldTarget] = useState<any>(null);
  const [fieldForm, setFieldForm] = useState({ fieldName: 'email', verificationStatus: 'contact_verified', verificationMethod: 'manual_call', notes: '' });
  const [mxNotice, setMxNotice] = useState('');
  const [suppForm, setSuppForm] = useState({ entityType: 'student', identifierType: 'email', identifierValue: '', reason: '' });

  const loadWorklist = async (ent = worklistEntity, flt = worklistFilter) => {
    const res = await apiFetch(`/verification/worklist?entityType=${ent}&filter=${flt}&limit=30`);
    setWorklistItems(res.items ?? []);
  };

  const load = async () => {
    const [d, dup, sup] = await Promise.all([
      apiFetch('/verification/dashboard'),
      apiFetch('/verification/duplicates'),
      apiFetch('/verification/suppressions'),
    ]);
    setSummary(d.summary);
    setDuplicates(dup.duplicates ?? []);
    setSuppressions(sup.items ?? []);
    await loadWorklist();
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  useEffect(() => {
    loadWorklist(worklistEntity, worklistFilter).catch(() => {});
  }, [worklistEntity, worklistFilter]);

  const runScan = async (entityType: string) => {
    await apiFetch('/verification/duplicates/scan', { method: 'POST', body: JSON.stringify({ entityType }) });
    load();
  };

  const resolveDup = async (id: string, decision: string) => {
    await apiFetch(`/verification/duplicates/${id}/resolve`, { method: 'POST', body: JSON.stringify({ decision }) });
    load();
  };

  const verifyRecord = async (id: string, overallVerificationStatus: string, sharingEligibility?: string) => {
    await apiFetch(`/verification/records/${worklistEntity}/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ overallVerificationStatus, sharingEligibility }),
    });
    load();
  };

  const openFieldModal = (item: any) => {
    setFieldTarget(item);
    setFieldForm({
      fieldName: worklistEntity === 'hr_contact' ? 'official_email' : 'email',
      verificationStatus: 'contact_verified',
      verificationMethod: 'voice_call',
      notes: '',
    });
  };

  const submitFieldVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fieldTarget) return;
    await apiFetch('/verification/fields', {
      method: 'PUT',
      body: JSON.stringify({
        entityType: worklistEntity,
        entityId: fieldTarget.id,
        ...fieldForm,
      }),
    });
    setFieldTarget(null);
    load();
  };

  const runMxCheck = async () => {
    if (worklistItems.length === 0) return;
    const ids = worklistItems.slice(0, 25).map((i) => i.id);
    const res = await apiFetch('/verification/auto-verify-mx', {
      method: 'POST',
      body: JSON.stringify({ entityType: worklistEntity, ids }),
    });
    setMxNotice(`DNS MX Check complete on ${res.checked} records: ${res.verifiedCount} Contact Verified, ${res.flaggedCount} Needs Review.`);
    load();
  };

  const addSuppression = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/verification/suppressions', { method: 'POST', body: JSON.stringify(suppForm) });
    setSuppForm({ entityType: 'student', identifierType: 'email', identifierValue: '', reason: '' });
    load();
  };

  const kpis = [
    { label: 'Total Records', val: summary?.totalRecords ?? 0, filter: '' },
    { label: 'Verified Records', val: summary?.verifiedRecords ?? 0, filter: '' },
    { label: 'Pending Verification (Format Validated + Unverified)', val: summary?.pendingVerificationRecords ?? 0, filter: 'pending' },
    { label: 'Pending Duplicates', val: summary?.duplicateRecordsPending ?? 0, filter: '' },
    { label: 'Needs Review / Invalid', val: summary?.invalidOrReviewRecords ?? 0, filter: 'needs_review' },
    { label: 'Missing Email', val: summary?.recordsMissingEmail ?? 0, filter: 'missing_email' },
    { label: 'Missing Mobile', val: summary?.recordsMissingMobile ?? 0, filter: 'missing_mobile' },
    { label: 'Not Updated >180d', val: summary?.recordsNotUpdatedRecently ?? 0, filter: 'stale' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-normal tracking-tight text-zinc-900 sm:text-3xl">Data Quality & Verification Center</h1>
          <p className="mt-0.5 text-xs text-zinc-500">
            Verify newly imported (Format Validated) records via automated DNS MX checks, field-level verification, manual review & fuzzy deduplication.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={runMxCheck} className="exec-btn-primary inline-flex items-center gap-1.5">
            <MailCheck className="h-3.5 w-3.5" /> Run DNS MX Check (Top 25)
          </button>
          <button onClick={() => runScan('company')} className="exec-btn-secondary inline-flex items-center gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> Scan Fuzzy Companies
          </button>
          <button onClick={() => runScan('student')} className="exec-btn-secondary inline-flex items-center gap-1.5">
            <RefreshCw className="h-3.5 w-3.5" /> Scan Fuzzy Students
          </button>
        </div>
      </div>

      {mxNotice && (
        <div className="rounded-lg border border-emerald-200/80 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          {mxNotice}
        </div>
      )}

      <div className="grid grid-cols-2 gap-3.5 md:grid-cols-4">
        {kpis.map((k) => (
          <button
            key={k.label}
            type="button"
            onClick={() => k.filter && setWorklistFilter(k.filter)}
            className="exec-card p-4 text-left transition-all hover:border-violet-300 hover:shadow-md"
          >
            <div className="text-[11px] font-medium text-zinc-500">{k.label}</div>
            <div className="mt-1.5 text-2xl font-semibold tracking-tight text-zinc-900 tabular-nums">
              {Number(k.val).toLocaleString()}
            </div>
          </button>
        ))}
      </div>

      {/* Actionable Quality Worklists */}
      <div className="exec-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
            <Filter className="h-4 w-4 text-[#7C5CFC]" /> Actionable Verification & Remediation Worklist
          </h2>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <select value={worklistEntity} onChange={(e) => setWorklistEntity(e.target.value as any)} className="exec-input w-auto font-medium">
              <option value="student">Students</option>
              <option value="hr_contact">HR Contacts</option>
            </select>
            {[
              ['pending', 'Pending Verification'],
              ['format_validated', 'Format Validated'],
              ['unverified', 'Unverified'],
              ['missing_email', 'Missing Email'],
              ['missing_mobile', 'Missing Mobile'],
              ['needs_review', 'Needs Review'],
              ['stale', 'Stale (>180d)'],
            ].map(([key, label]) => (
              <button
                key={key}
                onClick={() => setWorklistFilter(key)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  worklistFilter === key
                    ? 'bg-[#1B1926] text-white shadow-sm'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="exec-table-wrap">
          <table className="min-w-full divide-y divide-zinc-200/80 text-xs">
            <thead>
              <tr>
                <th className="exec-th">UID</th>
                <th className="exec-th">Name</th>
                <th className="exec-th">Contact</th>
                <th className="exec-th">Status</th>
                <th className="exec-th">Verify Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 bg-white">
              {worklistItems.map((item) => (
                <tr key={item.id} className="hover:bg-zinc-50/70">
                  <td className="exec-td font-mono text-[11px] text-zinc-500">{item.studentUid || item.hrUid}</td>
                  <td className="exec-td font-medium text-zinc-900">{item.fullName}</td>
                  <td className="exec-td text-zinc-600">{item.email || item.officialEmail || 'Missing Email'} • {item.mobileE164 || item.professionalPhoneE164 || 'Missing Mobile'}</td>
                  <td className="exec-td"><VerificationBadge status={item.overallVerificationStatus} /></td>
                  <td className="exec-td">
                    <div className="flex flex-wrap gap-1.5">
                      <button onClick={() => openFieldModal(item)} className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-[#FAF8FF] px-2 py-1 text-[11px] font-medium text-[#5B3DF5] hover:bg-violet-100">
                        <ShieldCheck className="h-3 w-3" /> Verify Field
                      </button>
                      <button onClick={() => verifyRecord(item.id, 'contact_verified', 'approved_all')} className="rounded-md bg-[#1B1926] px-2 py-1 text-[11px] font-medium text-white hover:bg-zinc-800">
                        Contact Verified
                      </button>
                      <button onClick={() => verifyRecord(item.id, 'fully_verified', 'approved_all')} className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-[11px] font-medium text-white hover:bg-emerald-700">
                        <CheckCircle2 className="h-3 w-3" /> Fully Verify
                      </button>
                      <button onClick={() => verifyRecord(item.id, 'needs_review')} className="rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-100">
                        Flag Review
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {worklistItems.length === 0 && (
                <tr><td colSpan={5} className="py-10 text-center text-xs text-zinc-400">No records in this quality queue.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Fuzzy Duplicate Review Queue */}
      <div className="exec-card p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-900">
          <GitMerge className="h-4 w-4 text-amber-600" /> Fuzzy Duplicate Review Queue ({duplicates.length})
        </h2>
        <div className="space-y-3">
          {duplicates.map((d) => (
            <div key={d.id} className="flex flex-col justify-between gap-3 rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-4 md:flex-row md:items-center">
              <div className="grid flex-1 grid-cols-1 gap-3 text-xs md:grid-cols-2">
                <div className="rounded-lg border border-zinc-200/80 bg-white p-3">
                  <div className="font-semibold text-zinc-900">Record A: {d.recordA?.name || d.recordA?.fullName}</div>
                  <div className="mt-0.5 text-zinc-500">{d.recordA?.domain || d.recordA?.email || d.recordA?.college?.name || '—'}</div>
                </div>
                <div className="rounded-lg border border-zinc-200/80 bg-white p-3">
                  <div className="font-semibold text-zinc-900">Record B: {d.recordB?.name || d.recordB?.fullName}</div>
                  <div className="mt-0.5 text-zinc-500">{d.recordB?.domain || d.recordB?.email || d.recordB?.college?.name || '—'}</div>
                </div>
              </div>
              <div className="flex flex-col items-end gap-2 text-xs">
                <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 tabular-nums">
                  {d.matchRule} • {d.similarityScore}% match
                </span>
                <div className="flex gap-1.5">
                  <button onClick={() => resolveDup(d.id, 'merge_a_into_b')} className="rounded-md bg-[#1B1926] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-zinc-800">Keep B</button>
                  <button onClick={() => resolveDup(d.id, 'merge_b_into_a')} className="rounded-md bg-[#1B1926] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-zinc-800">Keep A</button>
                  <button onClick={() => resolveDup(d.id, 'not_duplicate')} className="exec-btn-secondary py-1 text-[11px]">Not Duplicate</button>
                </div>
              </div>
            </div>
          ))}
          {duplicates.length === 0 && (
            <p className="rounded-lg border border-dashed border-zinc-200 py-6 text-center text-xs text-zinc-400">
              No pending fuzzy duplicate matches to review.
            </p>
          )}
        </div>
      </div>

      {/* Suppression List */}
      <div className="exec-card p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-900">
          <ShieldAlert className="h-4 w-4 text-rose-600" /> Record Suppression List ({suppressions.length})
        </h2>
        <form onSubmit={addSuppression} className="grid grid-cols-1 gap-2.5 md:grid-cols-5">
          <select value={suppForm.entityType} onChange={(e) => setSuppForm({ ...suppForm, entityType: e.target.value })} className="exec-input">
            <option value="student">Student</option>
            <option value="hr_contact">HR Contact</option>
          </select>
          <select value={suppForm.identifierType} onChange={(e) => setSuppForm({ ...suppForm, identifierType: e.target.value })} className="exec-input">
            <option value="email">Email</option>
            <option value="mobile_e164">Mobile (E.164)</option>
          </select>
          <input required placeholder="Email or Phone to suppress" value={suppForm.identifierValue} onChange={(e) => setSuppForm({ ...suppForm, identifierValue: e.target.value })} className="exec-input" />
          <input required placeholder="Reason (opt-out, invalid)" value={suppForm.reason} onChange={(e) => setSuppForm({ ...suppForm, reason: e.target.value })} className="exec-input" />
          <button type="submit" className="rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-rose-700">Suppress</button>
        </form>
      </div>

      {/* Field-Level Verification Modal */}
      {fieldTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-4 backdrop-blur-sm">
          <form onSubmit={submitFieldVerify} className="w-full max-w-sm space-y-3 rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 className="text-sm font-semibold text-zinc-900">Field-Level Verification: {fieldTarget.fullName}</h2>
            <select value={fieldForm.fieldName} onChange={(e) => setFieldForm({ ...fieldForm, fieldName: e.target.value })} className="exec-input">
              {worklistEntity === 'hr_contact' ? (
                <>
                  <option value="official_email">Official Email</option>
                  <option value="professional_phone_e164">Professional Phone</option>
                  <option value="company_affiliation">Company Affiliation</option>
                </>
              ) : (
                <>
                  <option value="email">Student Email</option>
                  <option value="mobile_e164">Student Mobile</option>
                  <option value="college_affiliation">College & Branch Affiliation</option>
                </>
              )}
            </select>
            <select value={fieldForm.verificationStatus} onChange={(e) => setFieldForm({ ...fieldForm, verificationStatus: e.target.value })} className="exec-input">
              <option value="contact_verified">Contact Verified</option>
              <option value="source_verified">Source Verified</option>
              <option value="fully_verified">Fully Verified</option>
              <option value="needs_review">Needs Review</option>
              <option value="inactive">Inactive</option>
              <option value="rejected">Rejected</option>
            </select>
            <input placeholder="Method (voice_call, otp, tpo_roster, linkedin)" value={fieldForm.verificationMethod} onChange={(e) => setFieldForm({ ...fieldForm, verificationMethod: e.target.value })} className="exec-input" />
            <input placeholder="Verification notes (optional)" value={fieldForm.notes} onChange={(e) => setFieldForm({ ...fieldForm, notes: e.target.value })} className="exec-input" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setFieldTarget(null)} className="exec-btn-secondary">Cancel</button>
              <button type="submit" className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700">Save Field Status</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
