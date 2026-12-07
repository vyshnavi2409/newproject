'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  UploadCloud,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  AlertTriangle,
  X,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { apiFetch, getDownloadUrl } from '@/lib/api';

export type UploadEntityType = 'student' | 'hr_contact' | 'company' | 'college' | 'candidate';

interface ExcelUploadModalProps {
  open: boolean;
  onClose: () => void;
  entityType: UploadEntityType;
  entityLabel: string;
  onSuccess: () => void;
}

export function ExcelUploadModal({
  open,
  onClose,
  entityType,
  entityLabel,
  onSuccess,
}: ExcelUploadModalProps) {
  const [sources, setSources] = useState<any[]>([]);
  const [sourceId, setSourceId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [validatedBatch, setValidatedBatch] = useState<any>(null);
  const [committedCount, setCommittedCount] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setError('');
    setCommittedCount(null);
    setValidatedBatch(null);
    setFile(null);
    apiFetch<{ sources: any[] }>('/taxonomy/sources')
      .then((res) => {
        const list = res.sources ?? [];
        setSources(list);
        if (list.length > 0) {
          const excelSource =
            list.find((s) => s.sourceType === 'excel_import') ||
            list.find((s) => String(s.name).toLowerCase().includes('excel')) ||
            list[0];
          setSourceId(excelSource.id);
        }
      })
      .catch(() => {});
  }, [open, entityType]);

  if (!open) return null;

  const handleTemplateDownload = async () => {
    setError('');
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('dataintel_token') : null;
      const res = await fetch(getDownloadUrl(`/imports/templates/${entityType}`), {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Could not download sample template');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${entityType}_import_template.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setError(err.message || 'Failed to download template');
    }
  };

  const handleUploadAndValidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !sourceId) return;
    setBusy(true);
    setError('');
    setCommittedCount(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('sourceId', sourceId);
      fd.append('entityType', entityType);

      const uploadRes = await apiFetch('/imports/upload', { method: 'POST', body: fd });
      const valRes = await apiFetch(`/imports/batches/${uploadRes.batch.id}/validate`, {
        method: 'POST',
        body: JSON.stringify({ columnMapping: uploadRes.columnMapping }),
      });
      setValidatedBatch(valRes.batch);
    } catch (err: any) {
      setError(err.message || 'Excel upload failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCommit = async () => {
    if (!validatedBatch) return;
    setBusy(true);
    setError('');
    try {
      const res = await apiFetch(`/imports/batches/${validatedBatch.id}/commit`, {
        method: 'POST',
        body: JSON.stringify({ defaultSharingEligibility: 'approved_all' }),
      });
      const count = res.batch?.importedRows ?? 0;
      setCommittedCount(count);
      onSuccess();
    } catch (err: any) {
      setError(err.message || 'Failed to commit records');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/35 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-200/90 border-t-2 border-t-[#0284C7] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-100 bg-[#F8FAFC] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-sky-200 bg-[#F0F9FF] text-[#0284C7]">
              <FileSpreadsheet className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-900">Upload {entityLabel} via Excel</h2>
              <p className="text-[11px] text-zinc-500">
                Upload `.xlsx` or `.csv` — columns auto-map, validate & deduplicate automatically.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-white hover:text-zinc-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {committedCount !== null ? (
            <div className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 text-center">
              <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-600" />
              <div>
                <h3 className="text-sm font-bold text-zinc-900">
                  Imported {committedCount.toLocaleString()} {entityLabel}
                </h3>
                <p className="mt-1 text-xs text-zinc-600">
                  Records have been normalized, deduplicated, and added to your database.
                </p>
              </div>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCommittedCount(null);
                    setValidatedBatch(null);
                    setFile(null);
                  }}
                  className="exec-btn-secondary"
                >
                  Upload Another File
                </button>
                <button type="button" onClick={onClose} className="exec-btn-primary">
                  Done
                </button>
              </div>
            </div>
          ) : !validatedBatch ? (
            <form onSubmit={handleUploadAndValidate} className="space-y-4">
              <div className="flex items-center justify-between rounded-xl border border-sky-200/80 bg-[#F0F9FF]/70 px-3.5 py-2.5 text-xs">
                <span className="text-zinc-700">Need the exact column format?</span>
                <button
                  type="button"
                  onClick={handleTemplateDownload}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#0284C7] hover:underline"
                >
                  <Download className="h-3.5 w-3.5" /> Download .xlsx Template
                </button>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-700">Data Source</label>
                <select
                  value={sourceId}
                  onChange={(e) => setSourceId(e.target.value)}
                  className="exec-input w-full"
                  required
                >
                  {sources.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.sourceType})
                    </option>
                  ))}
                </select>
              </div>

              <label
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) setFile(dropped);
                }}
                className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition ${
                  dragActive
                    ? 'border-[#0284C7] bg-[#F0F9FF]'
                    : 'border-zinc-200 bg-[#F8FAFC] hover:border-sky-300 hover:bg-[#F0F9FF]/40'
                }`}
              >
                <UploadCloud className="mb-2 h-8 w-8 text-[#0284C7]" />
                {file ? (
                  <>
                    <div className="text-xs font-semibold text-zinc-900">{file.name}</div>
                    <div className="mt-0.5 text-[11px] text-zinc-500">
                      {(file.size / 1024).toFixed(1)} KB • Ready to upload
                    </div>
                  </>
                ) : (
                  <>
                    <div className="text-xs font-semibold text-zinc-800">
                      Drop your Excel (`.xlsx`) or `.csv` file here, or click to browse
                    </div>
                    <div className="mt-1 text-[11px] text-zinc-500">Supports bulk uploads up to 50 MB</div>
                  </>
                )}
                <input
                  type="file"
                  accept=".xlsx,.csv"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </label>

              <div className="flex items-center justify-between pt-1">
                <Link href="/imports" className="text-xs font-medium text-zinc-500 hover:text-[#0284C7]">
                  Advanced mapping & Google Sheets →
                </Link>
                <div className="flex gap-2">
                  <button type="button" onClick={onClose} className="exec-btn-secondary">
                    Cancel
                  </button>
                  <button type="submit" disabled={!file || !sourceId || busy} className="exec-btn-primary">
                    {busy ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Processing...
                      </>
                    ) : (
                      <>
                        Upload & Preview <ArrowRight className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="rounded-xl border border-zinc-200 bg-[#F8FAFC] p-3">
                  <div className="text-lg font-bold text-zinc-900 tabular-nums">{validatedBatch.totalRows}</div>
                  <div className="text-[10px] font-medium uppercase tracking-wide text-zinc-500">Total Rows</div>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                  <div className="text-lg font-bold text-emerald-700 tabular-nums">{validatedBatch.validRows}</div>
                  <div className="text-[10px] font-medium uppercase tracking-wide text-emerald-700">New Valid</div>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                  <div className="text-lg font-bold text-amber-700 tabular-nums">{validatedBatch.duplicateRows}</div>
                  <div className="text-[10px] font-medium uppercase tracking-wide text-amber-700">Duplicates</div>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
                  <div className="text-lg font-bold text-rose-700 tabular-nums">{validatedBatch.errorRows}</div>
                  <div className="text-[10px] font-medium uppercase tracking-wide text-rose-700">Needs Fix</div>
                </div>
              </div>

              <div className="rounded-xl border border-zinc-200/80 bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-zinc-600">
                File <strong className="text-zinc-900">{validatedBatch.fileName}</strong> scanned successfully.{' '}
                {validatedBatch.errorRows > 0
                  ? 'Valid rows will be imported cleanly; rows with errors can be edited later in Import Management.'
                  : 'All valid rows are ready to commit directly into the database.'}
              </div>

              <div className="flex items-center justify-between pt-1">
                <Link href="/imports" className="text-xs font-medium text-[#0284C7] hover:underline">
                  Inspect rows in Import Management →
                </Link>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setValidatedBatch(null)}
                    disabled={busy}
                    className="exec-btn-secondary"
                  >
                    Back
                  </button>
                  <button type="button" onClick={handleCommit} disabled={busy} className="exec-btn-primary">
                    {busy ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Importing...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Import {validatedBatch.validRows + validatedBatch.duplicateRows} Rows
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
