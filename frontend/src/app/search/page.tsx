'use client';

import React, { useEffect, useState } from 'react';
import { Sparkles, Search, Plus, Trash2, Bookmark, FolderOpen } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { VerificationBadge } from '@/components/VerificationBadge';

interface Cond {
  field: string;
  op: 'eq' | 'contains' | 'gte' | 'lte' | 'is_null' | 'is_not_null';
  value: string;
}

export default function SearchEnginePage() {
  const [nlQuery, setNlQuery] = useState('Give me all first-year engineering students from Kurnool.');
  const [entity, setEntity] = useState<'student' | 'hr_contact' | 'candidate'>('student');
  const [logic, setLogic] = useState<'AND' | 'OR'>('AND');
  const [excludeDuplicates, setExcludeDuplicates] = useState(true);
  const [conditions, setConditions] = useState<Cond[]>([
    { field: 'district', op: 'eq', value: 'Kurnool' },
    { field: 'currentYearOfStudy', op: 'eq', value: '1' },
  ]);
  const [results, setResults] = useState<any[]>([]);
  const [totalCount, setTotalCount] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const [savedSearches, setSavedSearches] = useState<any[]>([]);
  const [saveName, setSaveName] = useState('');

  const loadSaved = async () => {
    const res = await apiFetch('/search/saved').catch(() => ({ saved: [] }));
    setSavedSearches(res.saved ?? []);
  };

  useEffect(() => {
    loadSaved();
  }, []);

  const buildAst = () => ({
    logic,
    conditions: conditions
      .filter((c) => c.field)
      .map((c) => ({
        field: c.field,
        op: c.op,
        value:
          c.field === 'currentYearOfStudy' || c.field === 'graduationYear' || c.field === 'cgpa'
            ? Number(c.value)
            : c.value,
      })),
  });

  const handleTranslate = async () => {
    const res = await apiFetch('/search/nl-translate', {
      method: 'POST',
      body: JSON.stringify({ query: nlQuery }),
    });
    setEntity(res.entity);
    setLogic(res.filterAst.logic ?? 'AND');
    const flat: Cond[] = [];
    for (const c of res.filterAst.conditions ?? []) {
      if (c.field) {
        flat.push({ field: c.field, op: c.op || 'eq', value: String(c.value ?? '') });
      } else if (c.conditions) {
        for (const sub of c.conditions) {
          flat.push({ field: sub.field, op: sub.op || 'eq', value: String(sub.value ?? '') });
        }
      }
    }
    setConditions(flat);
    setNotice(res.notice || '');
  };

  const executeSearch = async () => {
    const res = await apiFetch('/search/query', {
      method: 'POST',
      body: JSON.stringify({ entity, filterAst: buildAst(), excludeDuplicates, page: 1, limit: 50 }),
    });
    setResults(res.items ?? []);
    setTotalCount(res.totalCount ?? 0);
  };

  const handleSaveSearch = async () => {
    if (!saveName.trim()) return;
    await apiFetch('/search/saved', {
      method: 'POST',
      body: JSON.stringify({ name: saveName.trim(), entityType: entity, filterAstJson: buildAst() }),
    });
    setSaveName('');
    loadSaved();
  };

  const applySaved = (s: any) => {
    setEntity(s.entityType);
    setLogic(s.filterAstJson?.logic ?? 'AND');
    setConditions(
      (s.filterAstJson?.conditions ?? []).map((c: any) => ({
        field: c.field,
        op: c.op || 'eq',
        value: String(c.value ?? ''),
      }))
    );
  };

  const studentFields = ['state', 'district', 'city', 'collegeName', 'branch', 'currentYearOfStudy', 'graduationYear', 'skill', 'cgpa', 'placementStatus', 'email', 'mobile', 'overallVerificationStatus', 'sharingEligibility'];
  const hrFields = ['city', 'state', 'country', 'companyCategory', 'industry', 'companyName', 'hiringRole', 'designation', 'officialEmail', 'professionalPhone', 'overallVerificationStatus', 'sharingEligibility'];
  const fieldOptions = entity === 'hr_contact' ? hrFields : studentFields;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-normal tracking-tight text-zinc-900 sm:text-3xl">
            Advanced Search & AI Natural Language Engine
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500">
            Translate plain-English requests into editable database filters. AI never invents data—all results come directly from verified PostgreSQL records.
          </p>
        </div>
        {savedSearches.length > 0 && (
          <div className="flex items-center gap-2 text-xs">
            <FolderOpen className="h-4 w-4 text-zinc-400" />
            <select
              onChange={(e) => { const found = savedSearches.find((s) => s.id === e.target.value); if (found) applySaved(found); }}
              className="exec-input w-auto min-w-[200px]"
            >
              <option value="">Load Saved Search...</option>
              {savedSearches.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.entityType})</option>)}
            </select>
          </div>
        )}
      </div>

      {/* Natural Language Prompt Bar */}
      <div className="rounded-2xl border border-violet-200/80 border-t-2 border-t-[#7C5CFC] bg-[#FAF8FF] p-5">
        <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#1B1926]">
          <Sparkles className="h-3.5 w-3.5 text-[#7C5CFC]" /> AI-Assisted Natural Language Filter Translator
        </label>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            value={nlQuery}
            onChange={(e) => setNlQuery(e.target.value)}
            placeholder='e.g. "Find HR contacts from MNC companies in Hyderabad"'
            className="exec-input flex-1 border-violet-200/80 bg-white"
          />
          <button onClick={handleTranslate} className="exec-btn-primary whitespace-nowrap">
            Translate to Filters
          </button>
        </div>
        {notice && <p className="mt-2 text-[11px] font-medium text-[#5B3DF5]">{notice}</p>}
      </div>

      {/* Visual Editable AND/OR Filter Builder */}
      <div className="exec-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="font-medium text-zinc-700">Target Database:</span>
            <select value={entity} onChange={(e) => setEntity(e.target.value as any)} className="exec-input w-auto font-medium">
              <option value="student">Students</option>
              <option value="hr_contact">HR Contacts</option>
              <option value="candidate">Approved Candidates</option>
            </select>
            <span className="ml-1 font-medium text-zinc-700">Combine:</span>
            <select value={logic} onChange={(e) => setLogic(e.target.value as any)} className="exec-input w-auto font-medium">
              <option value="AND">ALL match (AND)</option>
              <option value="OR">ANY match (OR)</option>
            </select>
            <label className="ml-1 flex items-center gap-1.5 text-zinc-600">
              <input type="checkbox" checked={excludeDuplicates} onChange={(e) => setExcludeDuplicates(e.target.checked)} className="rounded border-zinc-300 text-[#7C5CFC]" />
              Exclude Merged/Duplicates
            </label>
          </div>
          <button onClick={() => setConditions([...conditions, { field: fieldOptions[0], op: 'eq', value: '' }])} className="exec-btn-secondary inline-flex items-center gap-1.5">
            <Plus className="h-3.5 w-3.5" /> Add Condition
          </button>
        </div>

        <div className="space-y-2">
          {conditions.map((c, idx) => (
            <div key={idx} className="flex flex-wrap items-center gap-2">
              <select value={c.field} onChange={(e) => { const next = [...conditions]; next[idx].field = e.target.value; setConditions(next); }} className="exec-input w-auto min-w-[160px]">
                {fieldOptions.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
              <select value={c.op} onChange={(e) => { const next = [...conditions]; next[idx].op = e.target.value as any; setConditions(next); }} className="exec-input w-auto min-w-[120px]">
                <option value="eq">Equals</option>
                <option value="contains">Contains</option>
                <option value="gte">&gt;=</option>
                <option value="lte">&lt;=</option>
                <option value="is_null">Is Missing</option>
                <option value="is_not_null">Is Present</option>
              </select>
              {c.op !== 'is_null' && c.op !== 'is_not_null' && (
                <input
                  value={c.value}
                  onChange={(e) => { const next = [...conditions]; next[idx].value = e.target.value; setConditions(next); }}
                  placeholder="Value..."
                  className="exec-input flex-1"
                />
              )}
              <button onClick={() => setConditions(conditions.filter((_, i) => i !== idx))} className="rounded-lg p-1.5 text-rose-600 transition-colors hover:bg-rose-50">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            {totalCount !== null && (
              <span className="font-medium text-zinc-700">
                Matching Records: <span className="font-semibold text-[#7C5CFC] tabular-nums">{totalCount.toLocaleString()}</span>
              </span>
            )}
            <input placeholder="Save filter name..." value={saveName} onChange={(e) => setSaveName(e.target.value)} className="exec-input w-44 py-1.5" />
            <button onClick={handleSaveSearch} className="exec-btn-secondary inline-flex items-center gap-1 py-1.5">
              <Bookmark className="h-3.5 w-3.5" /> Save
            </button>
          </div>
          <button onClick={executeSearch} className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white shadow-sm hover:bg-zinc-800">
            <Search className="h-3.5 w-3.5" /> Run Query & Count
          </button>
        </div>
      </div>

      {totalCount !== null && (
        <div className="exec-table-wrap">
          <table className="min-w-full divide-y divide-zinc-200/80 text-xs">
            <thead>
              <tr>
                <th className="exec-th">UID</th>
                <th className="exec-th">Name</th>
                <th className="exec-th">{entity === 'hr_contact' ? 'Company & City' : 'College & Location'}</th>
                <th className="exec-th">Details</th>
                <th className="exec-th">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 bg-white">
              {results.map((r) => (
                <tr key={r.id} className="hover:bg-zinc-50/70">
                  <td className="exec-td font-mono text-[11px] text-zinc-500">{r.studentUid || r.hrUid || r.candidateUid}</td>
                  <td className="exec-td font-medium text-zinc-900">{r.fullName}</td>
                  <td className="exec-td text-zinc-600">
                    {entity === 'hr_contact'
                      ? `${r.company?.name ?? '—'} (${r.officeLocation?.city ?? '—'})`
                      : `${r.college?.name ?? '—'} (${r.college?.location?.district ?? '—'}, ${r.college?.location?.state ?? '—'})`}
                  </td>
                  <td className="exec-td text-zinc-600">
                    {entity === 'hr_contact'
                      ? r.designation || '—'
                      : `${r.branch?.name ?? '—'} • Yr ${r.currentYearOfStudy ?? '—'} • Grad ${r.graduationYear ?? '—'}`}
                  </td>
                  <td className="exec-td"><VerificationBadge status={r.overallVerificationStatus} /></td>
                </tr>
              ))}
              {results.length === 0 && (
                <tr><td colSpan={5} className="py-10 text-center text-xs text-zinc-400">0 matching records found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
