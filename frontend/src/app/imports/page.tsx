'use client';

import React, { useEffect, useState } from 'react';
import { UploadCloud, Download, CheckCircle2, AlertTriangle, FileSpreadsheet, Link2, Edit3, SlidersHorizontal } from 'lucide-react';
import { apiFetch, getDownloadUrl } from '@/lib/api';

const STUDENT_TARGET_FIELDS = [
  '', 'fullName', 'email', 'mobile', 'altMobile', 'collegeName', 'city', 'district', 'state',
  'degree', 'branch', 'specialization', 'currentYearOfStudy', 'admissionYear', 'graduationYear',
  'cgpa', 'percentage', 'activeBacklogs', 'skills', 'placementStatus', 'resumeUrl',
];

const HR_TARGET_FIELDS = [
  '', 'fullName', 'designation', 'department', 'companyName', 'companyWebsite',
  'industry', 'companyCategory', 'officialEmail', 'professionalPhone',
  'linkedinUrl', 'city', 'state', 'country', 'hiringRoles', 'hiringSpecialization',
];

export default function ImportsPage() {
  const [sources, setSources] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [activeBatch, setActiveBatch] = useState<any>(null);
  const [columnMapping, setColumnMapping] = useState<Record<string, string>>({});
  const [headers, setHeaders] = useState<string[]>([]);
  const [showMapper, setShowMapper] = useState(false);
  const [rows, setRows] = useState<any[]>([]);
  const [rowFilter, setRowFilter] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [entityType, setEntityType] = useState<'student' | 'hr_contact' | 'company' | 'college' | 'candidate'>('student');
  const [importMode, setImportMode] = useState<'file' | 'multi' | 'gsheet' | 'manual'>('file');
  const [file, setFile] = useState<File | null>(null);
  const [sheetUrl, setSheetUrl] = useState('');
  const [manualJson, setManualJson] = useState('[\n  {"full_name": "Demo Student", "email": "demo.stu@college.edu", "mobile": "9848011122", "college_name": "G. Pulla Reddy Engineering College", "city": "Kurnool", "district": "Kurnool", "state": "Andhra Pradesh", "branch": "CSE", "current_year_of_study": 1, "graduation_year": 2030, "skills": "Python, SQL"}\n]');
  const [editingRow, setEditingRow] = useState<any>(null);
  const [editFields, setEditFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const loadMeta = async () => {
    const [srcRes, batchRes] = await Promise.all([
      apiFetch('/taxonomy/sources'),
      apiFetch('/imports/batches'),
    ]);
    setSources(srcRes.sources ?? []);
    if (!sourceId && srcRes.sources?.length) setSourceId(srcRes.sources[0].id);
    setBatches(batchRes.batches ?? []);
  };

  useEffect(() => {
    loadMeta().catch(() => {});
  }, []);

  const loadBatchRows = async (batchId: string, actionFilter = '') => {
    const q = actionFilter ? `&rowAction=${actionFilter}` : '';
    const data = await apiFetch(`/imports/batches/${batchId}/rows?limit=50${q}`);
    setActiveBatch(data.batch);
    setColumnMapping((data.batch?.columnMapping as Record<string, string>) ?? {});
    const sampleRaw = data.rows?.[0]?.rawData ?? {};
    setHeaders(Object.keys(sampleRaw));
    setRows(data.rows ?? []);
  };

  const handleStageUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceId) return;
    setBusy(true);
    setMsg('');
    try {
      let res: any;
      if (importMode === 'multi') {
        if (!file) return;
        const fd = new FormData();
        fd.append('file', file);
        fd.append('sourceId', sourceId);
        res = await apiFetch('/imports/upload-multi', { method: 'POST', body: fd });
        await loadMeta();
        const summary = (res.sheets ?? [])
          .map((s: any) => `${s.sheetName} -> ${s.entityType} (${s.importedRows}/${s.totalRows})`)
          .join(' | ');
        setMsg(`Multi-tab workbook imported: ${summary || 'No data rows found'}`);
        return;
      } else if (importMode === 'file') {
        if (!file) return;
        const fd = new FormData();
        fd.append('file', file);
        fd.append('sourceId', sourceId);
        fd.append('entityType', entityType);
        res = await apiFetch('/imports/upload', { method: 'POST', body: fd });
      } else if (importMode === 'gsheet') {
        res = await apiFetch('/imports/google-sheet', {
          method: 'POST',
          body: JSON.stringify({ sourceId, entityType, sheetUrl }),
        });
      } else {
        const parsedRows = JSON.parse(manualJson);
        res = await apiFetch('/imports/ingest-json', {
          method: 'POST',
          body: JSON.stringify({ sourceId, entityType, fileName: 'manual_batch.json', rows: parsedRows }),
        });
      }
      setActiveBatch(res.batch);
      setHeaders(res.headers ?? Object.keys(res.columnMapping ?? {}));
      setColumnMapping(res.columnMapping ?? {});
      setShowMapper(true);
      await loadBatchRows(res.batch.id);
      await loadMeta();
      setMsg('Step 1–3 complete: Verify column mappings below and click "Validate & Scan Duplicates".');
    } catch (err: any) {
      setMsg(err.message || 'Upload failed');
    } finally {
      setBusy(false);
    }
  };

  const handleValidate = async () => {
    if (!activeBatch) return;
    setBusy(true);
    try {
      await apiFetch(`/imports/batches/${activeBatch.id}/validate`, {
        method: 'POST',
        body: JSON.stringify({ columnMapping }),
      });
      setShowMapper(false);
      await loadBatchRows(activeBatch.id, rowFilter);
      await loadMeta();
      setMsg('Step 4–8 complete: Validation, missing-field check & duplicate scan finished.');
    } finally {
      setBusy(false);
    }
  };

  const updateRowAction = async (rowId: string, rowAction: string) => {
    if (!activeBatch) return;
    await apiFetch(`/imports/batches/${activeBatch.id}/rows/${rowId}`, {
      method: 'PATCH',
      body: JSON.stringify({ rowAction }),
    });
    loadBatchRows(activeBatch.id, rowFilter);
  };

  const openInlineEdit = (row: any) => {
    const n = row.normalizedData || {};
    setEditingRow(row);
    setEditFields({
      fullName: n.fullName || row.rawData?.full_name || '',
      email: n.email || n.officialEmail || '',
      mobileE164: n.mobileE164 || n.professionalPhoneE164 || '',
      collegeName: n.collegeName || '',
      companyName: n.companyName || '',
      branch: n.branch || '',
      graduationYear: n.graduationYear ? String(n.graduationYear) : '',
    });
  };

  const saveInlineEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBatch || !editingRow) return;
    const payload =
      activeBatch.entityType === 'hr_contact'
        ? {
            fullName: editFields.fullName,
            officialEmail: editFields.email || null,
            professionalPhoneE164: editFields.mobileE164 || null,
            companyName: editFields.companyName,
          }
        : {
            fullName: editFields.fullName,
            email: editFields.email || null,
            mobileE164: editFields.mobileE164 || null,
            collegeName: editFields.collegeName,
            branch: editFields.branch,
            graduationYear: editFields.graduationYear ? Number(editFields.graduationYear) : null,
          };

    await apiFetch(`/imports/batches/${activeBatch.id}/rows/${editingRow.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ normalizedData: payload, rowAction: 'insert' }),
    });
    setEditingRow(null);
    loadBatchRows(activeBatch.id, rowFilter);
  };

  const handleCommit = async () => {
    if (!activeBatch) return;
    setBusy(true);
    try {
      await apiFetch(`/imports/batches/${activeBatch.id}/commit`, {
        method: 'POST',
        body: JSON.stringify({ defaultSharingEligibility: 'approved_all' }),
      });
      await loadBatchRows(activeBatch.id, rowFilter);
      await loadMeta();
      setMsg('Step 10 complete: Approved records committed atomically with full source provenance.');
    } finally {
      setBusy(false);
    }
  };

  const targetOptions = entityType === 'hr_contact' ? HR_TARGET_FIELDS : STUDENT_TARGET_FIELDS;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-normal tracking-tight text-zinc-900 sm:text-3xl">10-Step Staging Import Management</h1>
          <p className="mt-0.5 text-xs text-zinc-500">
            Excel (.xlsx), CSV, Google Sheets, WhatsApp exports & JSON APIs pass through mapping, validation, duplicate scan & preview before commit.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={getDownloadUrl('/imports/templates/student')} className="exec-btn-secondary inline-flex items-center gap-1.5">
            <Download className="h-3.5 w-3.5" /> Student Template (.xlsx)
          </a>
          <a href={getDownloadUrl('/imports/templates/hr_contact')} className="exec-btn-secondary inline-flex items-center gap-1.5">
            <Download className="h-3.5 w-3.5" /> HR Template (.xlsx)
          </a>
        </div>
      </div>

      {msg && (
        <div className="rounded-lg border border-sky-200/80 bg-[#F0F9FF] px-4 py-2.5 text-xs font-medium text-[#1B1926]">
          {msg}
        </div>
      )}

      {/* Channel Switcher + Ingestion Form */}
      <div className="exec-card space-y-4 p-5">
        <div className="flex flex-wrap gap-2 border-b border-zinc-200/80 pb-3.5">
          <button
            type="button"
            onClick={() => setImportMode('file')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              importMode === 'file' ? 'bg-[#1B1926] text-white shadow-sm' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900'
            }`}
          >
            File Upload (.xlsx / .csv / WhatsApp .txt)
          </button>
          <button
            type="button"
            onClick={() => setImportMode('multi')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              importMode === 'multi' ? 'bg-[#1B1926] text-white shadow-sm' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900'
            }`}
          >
            Multi-Tab Excel (.xlsx Auto-Split)
          </button>
          <button
            type="button"
            onClick={() => setImportMode('gsheet')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              importMode === 'gsheet' ? 'bg-[#1B1926] text-white shadow-sm' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" /> Google Sheets Export URL
          </button>
          <button
            type="button"
            onClick={() => setImportMode('manual')}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              importMode === 'manual' ? 'bg-[#1B1926] text-white shadow-sm' : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70 hover:text-zinc-900'
            }`}
          >
            API / Manual JSON Batch
          </button>
        </div>

        <form onSubmit={handleStageUpload} className="grid grid-cols-1 gap-3 md:grid-cols-4">
          {importMode !== 'multi' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">Target Database</label>
              <select value={entityType} onChange={(e) => setEntityType(e.target.value as any)} className="exec-input">
                <option value="student">Student Database</option>
                <option value="hr_contact">HR & Company Database</option>
                <option value="company">Company Database</option>
                <option value="college">College Database</option>
                <option value="candidate">Candidates Database</option>
              </select>
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">Data Source</label>
            <select value={sourceId} onChange={(e) => setSourceId(e.target.value)} className="exec-input">
              {sources.map((s) => (
                <option key={s.id} value={s.id}>{s.name} ({s.sourceType})</option>
              ))}
            </select>
          </div>

          {(importMode === 'file' || importMode === 'multi') && (
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                {importMode === 'multi' ? 'Select Multi-Tab .xlsx Workbook' : 'Select File'}
              </label>
              <input
                type="file"
                accept={importMode === 'multi' ? '.xlsx' : '.xlsx,.csv,.txt'}
                required
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="block w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-600 file:mr-2.5 file:rounded-md file:border-0 file:bg-white file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-zinc-700"
              />
            </div>
          )}
          {importMode === 'gsheet' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">Google Sheet URL</label>
              <input required placeholder="https://docs.google.com/spreadsheets/d/..." value={sheetUrl} onChange={(e) => setSheetUrl(e.target.value)} className="exec-input" />
            </div>
          )}
          {importMode === 'manual' && (
            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-medium text-zinc-700">Structured JSON Array</label>
              <textarea rows={3} value={manualJson} onChange={(e) => setManualJson(e.target.value)} className="exec-input font-mono text-[11px]" />
            </div>
          )}

          <div className="flex items-end">
            <button type="submit" disabled={busy} className="exec-btn-primary inline-flex w-full items-center justify-center gap-2 disabled:opacity-50">
              <UploadCloud className="h-4 w-4" /> {busy ? 'Staging...' : 'Stage & Auto-Map Columns'}
            </button>
          </div>
        </form>
      </div>

      {/* Step 3: Interactive Column Mapper */}
      {activeBatch && showMapper && (
        <div className="space-y-3 rounded-xl border border-amber-200/80 bg-amber-50/40 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
              <SlidersHorizontal className="h-4 w-4 text-amber-600" /> Step 3: Map Uploaded Columns to Database Fields
            </h2>
            <button onClick={handleValidate} disabled={busy} className="rounded-lg bg-zinc-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-zinc-800">
              {busy ? 'Validating...' : 'Validate & Scan Duplicates'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            {headers.map((h) => (
              <div key={h} className="rounded-lg border border-zinc-200/80 bg-white p-2.5 text-xs">
                <div className="truncate font-mono text-[11px] text-zinc-500">{h}</div>
                <select
                  value={columnMapping[h] ?? ''}
                  onChange={(e) => setColumnMapping({ ...columnMapping, [h]: e.target.value })}
                  className="exec-input mt-1.5 py-1 text-xs"
                >
                  {targetOptions.map((opt) => (
                    <option key={opt} value={opt}>{opt || '— Ignore Column —'}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Step 8-10: Staging Preview */}
      {activeBatch && (
        <div className="exec-card space-y-4 border-t-2 border-t-[#0284C7] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-900">
                Staging Preview: {activeBatch.fileName} ({activeBatch.status})
              </h2>
              <div className="mt-1.5 flex flex-wrap gap-3 text-xs tabular-nums">
                <span className="text-zinc-600">Total: <b className="text-zinc-900">{activeBatch.totalRows}</b></span>
                <span className="text-emerald-700">Valid New: <b>{activeBatch.validRows}</b></span>
                <span className="text-amber-700">Duplicates: <b>{activeBatch.duplicateRows}</b></span>
                <span className="text-rose-700">Errors: <b>{activeBatch.errorRows}</b></span>
                <span className="text-[#0369A1]">Imported: <b>{activeBatch.importedRows}</b></span>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button onClick={() => setShowMapper(!showMapper)} className="exec-btn-secondary">
                {showMapper ? 'Hide Mapper' : 'Edit Column Mapping'}
              </button>
              <button onClick={handleValidate} disabled={busy} className="rounded-lg border border-sky-200 bg-[#F0F9FF] px-3 py-1.5 text-xs font-medium text-[#0369A1] hover:bg-sky-100">
                Re-Validate
              </button>
              <select
                value={rowFilter}
                onChange={(e) => {
                  setRowFilter(e.target.value);
                  loadBatchRows(activeBatch.id, e.target.value);
                }}
                className="exec-input w-auto"
              >
                <option value="">All Rows</option>
                <option value="insert">New Inserts</option>
                <option value="merge">Duplicates (Merge)</option>
                <option value="fix_required">Errors (Fix Required)</option>
                <option value="skip">Skipped</option>
              </select>
              {activeBatch.status !== 'completed' && (
                <button onClick={handleCommit} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white shadow-sm hover:bg-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Import Valid Rows
                </button>
              )}
            </div>
          </div>

          <div className="exec-table-wrap">
            <table className="min-w-full divide-y divide-zinc-200/80 text-xs">
              <thead>
                <tr>
                  <th className="exec-th">#</th>
                  <th className="exec-th">Name</th>
                  <th className="exec-th">Email / Phone</th>
                  <th className="exec-th">Org / College</th>
                  <th className="exec-th">Validation / Duplicate Notes</th>
                  <th className="exec-th">Action & Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 bg-white">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-zinc-50/70">
                    <td className="exec-td tabular-nums text-zinc-400">{r.rowNumber}</td>
                    <td className="exec-td font-medium text-zinc-900">{r.normalizedData?.fullName || r.rawData?.full_name || '—'}</td>
                    <td className="exec-td text-zinc-600">{r.normalizedData?.email || r.normalizedData?.officialEmail || '—'} • {r.normalizedData?.mobileE164 || r.normalizedData?.professionalPhoneE164 || '—'}</td>
                    <td className="exec-td text-zinc-600">{r.normalizedData?.collegeName || r.normalizedData?.companyName || '—'}</td>
                    <td className="exec-td">
                      {(r.validationErrors ?? []).map((e: any, i: number) => (
                        <span key={i} className="mr-1 inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-medium text-rose-700">
                          <AlertTriangle className="h-3 w-3" /> {e.message}
                        </span>
                      ))}
                      {(r.duplicateMatches ?? []).map((d: any, i: number) => (
                        <span key={i} className="mr-1 inline-block rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                          Dup: {d.rule}
                        </span>
                      ))}
                    </td>
                    <td className="exec-td">
                      <div className="flex items-center gap-2">
                        <select value={r.rowAction} onChange={(e) => updateRowAction(r.id, e.target.value)} className="exec-input w-auto py-1 text-[11px]">
                          <option value="insert">Insert</option>
                          <option value="merge">Merge</option>
                          <option value="skip">Skip</option>
                          <option value="fix_required">Fix Required</option>
                          <option value="rejected">Reject</option>
                        </select>
                        <button onClick={() => openInlineEdit(r)} className="inline-flex items-center gap-1 font-medium text-[#0284C7] hover:underline">
                          <Edit3 className="h-3.5 w-3.5" /> Fix
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Batch History */}
      <div className="exec-card p-5">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-zinc-900">
          <FileSpreadsheet className="h-4 w-4 text-[#0284C7]" /> Recent Import Batches
        </h2>
        <div className="exec-table-wrap">
          <table className="min-w-full divide-y divide-zinc-200/80 text-xs">
            <thead>
              <tr>
                <th className="exec-th">File</th>
                <th className="exec-th">Entity</th>
                <th className="exec-th">Source</th>
                <th className="exec-th">Rows (Valid / Dup / Err / Imported)</th>
                <th className="exec-th">Status</th>
                <th className="exec-th">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 bg-white">
              {batches.map((b) => (
                <tr key={b.id} className="hover:bg-zinc-50/70">
                  <td className="exec-td font-medium text-zinc-900">{b.fileName}</td>
                  <td className="exec-td uppercase text-zinc-600">{b.entityType}</td>
                  <td className="exec-td text-zinc-600">{b.source?.name}</td>
                  <td className="exec-td tabular-nums text-zinc-600">{b.totalRows} ({b.validRows} / {b.duplicateRows} / {b.errorRows} / {b.importedRows})</td>
                  <td className="exec-td">
                    <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-700">
                      {b.status}
                    </span>
                  </td>
                  <td className="exec-td">
                    <button onClick={() => loadBatchRows(b.id)} className="font-medium text-[#0284C7] hover:underline">
                      Open Preview
                    </button>
                  </td>
                </tr>
              ))}
              {batches.length === 0 && (
                <tr><td colSpan={6} className="py-8 text-center text-xs text-zinc-400">No import batches uploaded yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Inline Correction Modal */}
      {editingRow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-4 backdrop-blur-sm">
          <form onSubmit={saveInlineEdit} className="w-full max-w-md space-y-3 rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-zinc-900">Manual Correction — Row #{editingRow.rowNumber}</h2>
            <input required placeholder="Full Name" value={editFields.fullName} onChange={(e) => setEditFields({ ...editFields, fullName: e.target.value })} className="exec-input" />
            <input placeholder="Email" value={editFields.email} onChange={(e) => setEditFields({ ...editFields, email: e.target.value })} className="exec-input" />
            <input placeholder="Mobile (+91...)" value={editFields.mobileE164} onChange={(e) => setEditFields({ ...editFields, mobileE164: e.target.value })} className="exec-input" />
            {activeBatch?.entityType === 'hr_contact' ? (
              <input placeholder="Company Name" value={editFields.companyName} onChange={(e) => setEditFields({ ...editFields, companyName: e.target.value })} className="exec-input" />
            ) : (
              <>
                <input placeholder="College Name" value={editFields.collegeName} onChange={(e) => setEditFields({ ...editFields, collegeName: e.target.value })} className="exec-input" />
                <div className="grid grid-cols-2 gap-2">
                  <input placeholder="Branch" value={editFields.branch} onChange={(e) => setEditFields({ ...editFields, branch: e.target.value })} className="exec-input" />
                  <input placeholder="Graduation Year" value={editFields.graduationYear} onChange={(e) => setEditFields({ ...editFields, graduationYear: e.target.value })} className="exec-input" />
                </div>
              </>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditingRow(null)} className="exec-btn-secondary">Cancel</button>
              <button type="submit" className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700">Save & Approve Row</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
