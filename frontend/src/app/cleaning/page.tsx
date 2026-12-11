'use client';

import React, { useState } from 'react';
import {
  Sparkles,
  UploadCloud,
  Link2,
  Download,
  CheckCircle2,
  FileSpreadsheet,
  GitMerge,
  Wand2,
  AlertCircle,
  Layers,
  ArrowRight,
} from 'lucide-react';
import { apiFetch, getDownloadUrl } from '@/lib/api';

interface CleaningCorrection {
  sheet: string;
  row: number;
  column: string;
  original: string;
  cleaned: string;
  reason: string;
}

interface SegregatedSheet {
  originalSheetName: string;
  category: string;
  rawRowCount: number;
  cleanRowCount: number;
  duplicatesRemoved: number;
  columns: string[];
  previewRows: Record<string, string>[];
}

interface CleaningReport {
  jobId: string;
  fileName: string;
  createdAt: string;
  summary: {
    totalSheets: number;
    totalRawRows: number;
    totalCleanRows: number;
    duplicatesRemoved: number;
    totalCorrections: number;
    acronymMerges: number;
    spellingFixes: number;
    caseFixes: number;
    contactFixes: number;
    segregationCounts: Record<string, number>;
  };
  entityClusters: Array<{
    field: string;
    canonical: string;
    mergedVariants: string[];
    occurrencesFixed: number;
  }>;
  corrections: CleaningCorrection[];
  sheets: SegregatedSheet[];
}

const CATEGORY_LABELS: Record<string, { label: string; badge: string }> = {
  student: { label: 'Students', badge: 'bg-sky-50 text-sky-700 border-sky-200' },
  hr_contact: { label: 'HR Contacts', badge: 'bg-violet-50 text-violet-700 border-violet-200' },
  company: { label: 'Companies', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  college: { label: 'Colleges', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  candidate: { label: 'Candidates', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  other: { label: 'Other Data', badge: 'bg-zinc-100 text-zinc-700 border-zinc-200' },
};

export default function DataCleaningPage() {
  const [mode, setMode] = useState<'file' | 'gsheet'>('file');
  const [file, setFile] = useState<File | null>(null);
  const [googleSheetUrl, setGoogleSheetUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState<CleaningReport | null>(null);
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);

  const runAnalysis = async (customFile?: File) => {
    setError('');
    setLoading(true);
    try {
      let res: CleaningReport;
      if (customFile || mode === 'file') {
        const targetFile = customFile ?? file;
        if (!targetFile) {
          setError('Please select an Excel (.xlsx / .xls) or CSV (.csv) file first.');
          setLoading(false);
          return;
        }
        const fd = new FormData();
        fd.append('file', targetFile);
        res = await apiFetch('/cleaning/analyze', {
          method: 'POST',
          body: fd,
        });
      } else {
        if (!googleSheetUrl.trim()) {
          setError('Please paste a Google Sheets URL first.');
          setLoading(false);
          return;
        }
        res = await apiFetch('/cleaning/analyze', {
          method: 'POST',
          body: JSON.stringify({ googleSheetUrl: googleSheetUrl.trim() }),
        });
      }
      setReport(res);
      setActiveSheetIdx(0);
    } catch (err: any) {
      setError(err?.message || 'Failed to clean dataset. Please verify the file or Google Sheet link.');
    } finally {
      setLoading(false);
    }
  };

  const runDemoSample = async () => {
    const sampleCsv = [
      'Full Name,College,Branch,City,State,Email,Mobile',
      'VYSHNAVI NAKKA,GPCET,computer science and engg,kurnol,ap,vyshnavi@gmial.com,9876543210',
      'ravi kumar reddy,G.pullaiah college of engineirng and technology,CSE,Kurnool,Andhra Pradesh,ravi.k@gmail.com,+91 98765 43211',
      'Sai Teja,gpcet,c.s.e,HYDERBAD,TS,saiteja@gamil.com,09876543212',
      'Ananya Sharma,G. Pullaiah College of Engineering and Technology,electronics and communication,Vijaywada,andhra,ananya@gmail.com,9876543213',
      'Vyshnavi Nakka,G.P.C.E.T,Computer Science,Kurnool,AP,vyshnavi@gmail.com,9876543210',
      'Kiran Babu,gprec,aiml,Banglore,ka,kiran@outlok.com,9876543214',
      'MEGHANA DEVI,G. Pulla Reddy Engineering College,AI & ML,Bengaluru,Karnataka,meghana@gmail.com,9876543215',
    ].join('\n');
    const demoFile = new File([sampleCsv], 'sample_messy_students.csv', { type: 'text/csv' });
    setMode('file');
    setFile(demoFile);
    await runAnalysis(demoFile);
  };

  const activeSheet = report?.sheets?.[activeSheetIdx];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl tracking-tight text-zinc-900">
            Smart Data Cleaning &amp; Segregation
          </h1>
          <p className="mt-1 text-xs text-zinc-500">
            Upload Excel, CSV, or paste a Google Sheets link — automatically segregates tabs, unifies acronyms (e.g. GPCET ↔ G. Pullaiah College), fixes typos &amp; casing, standardizes phones/emails, and removes duplicates.
          </p>
        </div>
        <button
          type="button"
          onClick={runDemoSample}
          disabled={loading}
          className="exec-btn-secondary inline-flex items-center gap-1.5 self-start text-xs"
        >
          <Sparkles className="h-3.5 w-3.5 text-[#0284C7]" />
          Try Sample Messy Data
        </button>
      </div>

      {/* Upload / Google Sheet Panel */}
      <div className="exec-card p-6 space-y-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setMode('file')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
              mode === 'file'
                ? 'bg-zinc-900 text-white'
                : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
            }`}
          >
            <UploadCloud className="h-3.5 w-3.5" />
            Excel (.xlsx) / CSV Upload
          </button>
          <button
            type="button"
            onClick={() => setMode('gsheet')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition ${
              mode === 'gsheet'
                ? 'bg-zinc-900 text-white'
                : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" />
            Google Sheets Link
          </button>
        </div>

        {mode === 'file' ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label className="flex flex-1 cursor-pointer items-center justify-between rounded-xl border border-dashed border-zinc-300 bg-zinc-50/70 px-4 py-3 text-xs text-zinc-600 transition hover:border-[#0284C7] hover:bg-sky-50/40">
              <span className="inline-flex items-center gap-2 truncate">
                <FileSpreadsheet className="h-4 w-4 text-[#0284C7]" />
                {file ? <b className="text-zinc-900">{file.name}</b> : 'Choose an .xlsx, .xls, or .csv file (multi-tab supported)'}
              </span>
              <span className="rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700">
                Browse
              </span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>
            <button
              type="button"
              disabled={loading || !file}
              onClick={() => runAnalysis()}
              className="exec-btn-primary inline-flex items-center justify-center gap-2 px-5 py-3 text-xs"
            >
              <Wand2 className="h-4 w-4" />
              {loading ? 'Segregating & Cleaning...' : 'Segregate & Clean Data'}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              type="url"
              value={googleSheetUrl}
              onChange={(e) => setGoogleSheetUrl(e.target.value)}
              placeholder="https://docs.google.com/spreadsheets/d/.../edit?usp=sharing"
              className="exec-input flex-1 text-xs"
            />
            <button
              type="button"
              disabled={loading || !googleSheetUrl.trim()}
              onClick={() => runAnalysis()}
              className="exec-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs"
            >
              <Wand2 className="h-4 w-4" />
              {loading ? 'Fetching & Cleaning...' : 'Fetch, Segregate & Clean'}
            </button>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}
      </div>

      {/* Results Report */}
      {report && (
        <div className="space-y-6">
          {/* Action Banner + Download */}
          <div className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
              <div>
                <div className="text-sm font-semibold text-emerald-950">
                  Cleaning &amp; Segregation Complete — {report.fileName}
                </div>
                <div className="text-xs text-emerald-800">
                  Processed {report.summary.totalSheets} sheet(s), fixed {report.summary.totalCorrections.toLocaleString()} values, and removed {report.summary.duplicatesRemoved.toLocaleString()} duplicate rows.
                </div>
              </div>
            </div>
            <a
              href={getDownloadUrl(`/cleaning/${report.jobId}/download`)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
            >
              <Download className="h-4 w-4" />
              Download Cleaned Excel (.xlsx)
            </a>
          </div>

          {/* KPI Summary Grid */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: 'Raw Rows', value: report.summary.totalRawRows, sub: `${report.summary.totalSheets} tab(s)` },
              { label: 'Clean Unique Rows', value: report.summary.totalCleanRows, sub: 'Ready to export' },
              { label: 'Duplicates Merged', value: report.summary.duplicatesRemoved, sub: 'Email / Phone / Name' },
              { label: 'Acronym / Alias Merges', value: report.summary.acronymMerges, sub: 'e.g. GPCET → Full Name' },
              { label: 'Spelling & Case Fixes', value: report.summary.spellingFixes + report.summary.caseFixes, sub: 'Fuzzy + Title Case' },
              { label: 'Phone / Email Fixes', value: report.summary.contactFixes, sub: '+91 & domain typos' },
            ].map((kpi) => (
              <div key={kpi.label} className="exec-card p-4">
                <div className="text-[11px] font-medium text-zinc-500">{kpi.label}</div>
                <div className="mt-1 text-2xl font-bold tabular-nums text-zinc-900">
                  {kpi.value.toLocaleString()}
                </div>
                <div className="mt-0.5 text-[10px] text-zinc-400">{kpi.sub}</div>
              </div>
            ))}
          </div>

          {/* Unified Acronyms & Spelling Clusters */}
          {report.entityClusters.length > 0 && (
            <div className="exec-card p-5 space-y-3">
              <div className="flex items-center gap-2">
                <GitMerge className="h-4 w-4 text-[#0284C7]" />
                <h2 className="text-sm font-semibold text-zinc-900">
                  Unified Acronyms, Case Variants &amp; Spelling Clusters
                </h2>
              </div>
              <p className="text-xs text-zinc-500">
                Different abbreviations, capitalizations, and typos detected as the same entity were automatically merged into one canonical name:
              </p>
              <div className="grid gap-2.5 md:grid-cols-2">
                {report.entityClusters.slice(0, 12).map((cl, i) => (
                  <div key={i} className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
                        {cl.field}
                      </span>
                      <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-[#0369A1]">
                        {cl.occurrencesFixed} fixed
                      </span>
                    </div>
                    <div className="mt-1 font-semibold text-zinc-900">{cl.canonical}</div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {cl.mergedVariants.map((v, vi) => (
                        <span
                          key={vi}
                          className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 font-mono text-[10px] text-amber-800 line-through"
                        >
                          {v}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Auto-Segregated Sheets & Cleaned Preview */}
          <div className="exec-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#0284C7]" />
              <h2 className="text-sm font-semibold text-zinc-900">
                Auto-Segregated Datasets ({report.sheets.length} Sheet{report.sheets.length === 1 ? '' : 's'})
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {report.sheets.map((s, idx) => {
                const cat = CATEGORY_LABELS[s.category] ?? CATEGORY_LABELS.other;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveSheetIdx(idx)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                      activeSheetIdx === idx
                        ? 'border-[#0284C7] bg-sky-50/80 text-zinc-900 ring-2 ring-sky-200/60'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                    }`}
                  >
                    <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${cat.badge}`}>
                      {cat.label}
                    </span>
                    <span className="font-medium">{s.originalSheetName}</span>
                    <span className="text-[11px] text-zinc-400">
                      ({s.cleanRowCount.toLocaleString()} clean)
                    </span>
                  </button>
                );
              })}
            </div>

            {activeSheet && (
              <div className="overflow-x-auto rounded-xl border border-zinc-200/80">
                <table className="min-w-full divide-y divide-zinc-200/80 text-xs">
                  <thead className="bg-zinc-50">
                    <tr>
                      {activeSheet.columns.slice(0, 10).map((col) => (
                        <th key={col} className="px-3 py-2 text-left text-[11px] font-semibold text-zinc-600">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 bg-white">
                    {activeSheet.previewRows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-zinc-50/60">
                        {activeSheet.columns.slice(0, 10).map((col) => (
                          <td key={col} className="max-w-[220px] truncate px-3 py-2 text-zinc-800">
                            {row[col] || '—'}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Exact Before → After Corrections Log */}
          {report.corrections.length > 0 && (
            <div className="exec-card p-5 space-y-3">
              <h2 className="text-sm font-semibold text-zinc-900">
                Before → After Corrections Log (showing {Math.min(50, report.corrections.length)} of {report.summary.totalCorrections.toLocaleString()})
              </h2>
              <div className="overflow-x-auto rounded-xl border border-zinc-200/80">
                <table className="min-w-full divide-y divide-zinc-200/80 text-xs">
                  <thead className="bg-zinc-50">
                    <tr>
                      <th className="px-3 py-2 text-left text-[11px] font-semibold text-zinc-600">Sheet / Row</th>
                      <th className="px-3 py-2 text-left text-[11px] font-semibold text-zinc-600">Column</th>
                      <th className="px-3 py-2 text-left text-[11px] font-semibold text-zinc-600">Original Value</th>
                      <th className="px-3 py-2 text-left text-[11px] font-semibold text-zinc-600">Cleaned Value</th>
                      <th className="px-3 py-2 text-left text-[11px] font-semibold text-zinc-600">Rule Applied</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 bg-white">
                    {report.corrections.slice(0, 50).map((c, idx) => (
                      <tr key={idx} className="hover:bg-zinc-50/60">
                        <td className="px-3 py-2 font-mono text-[11px] text-zinc-500">
                          {c.sheet} #{c.row}
                        </td>
                        <td className="px-3 py-2 font-medium text-zinc-700">{c.column}</td>
                        <td className="px-3 py-2 text-red-600 line-through">{c.original}</td>
                        <td className="px-3 py-2 font-medium text-emerald-700">
                          <span className="inline-flex items-center gap-1">
                            <ArrowRight className="h-3 w-3 text-zinc-400" />
                            {c.cleaned}
                          </span>
                        </td>
                        <td className="px-3 py-2">
                          <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-medium text-[#0369A1]">
                            {c.reason}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
