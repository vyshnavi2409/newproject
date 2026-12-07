'use client';

import React, { useEffect, useState } from 'react';
import { Plus, Briefcase, GraduationCap, Layers, Award, UploadCloud } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { VerificationBadge } from '@/components/VerificationBadge';
import { ExcelUploadModal } from '@/components/ExcelUploadModal';

export default function CandidatesJobsPage() {
  const [tab, setTab] = useState<'candidates' | 'jobs' | 'training' | 'domains'>('candidates');
  const [candidates, setCandidates] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [programs, setPrograms] = useState<any[]>([]);
  const [domains, setDomains] = useState<any[]>([]);
  const [selectedDomainId, setSelectedDomainId] = useState('');
  const [domainRecords, setDomainRecords] = useState<any[]>([]);
  const [showModal, setShowModal] = useState<'candidate' | 'job' | 'training' | 'domain_record' | null>(null);
  const [showUpload, setShowUpload] = useState(false);

  const [candForm, setCandForm] = useState({ fullName: '', email: '', mobile: '', highestQualification: 'B.Tech CSE', totalExperienceMonths: 12, skillNames: 'Java, Python' });
  const [jobForm, setJobForm] = useState({ title: '', companyId: '', city: 'Hyderabad', state: 'Telangana', employmentType: 'full_time', minCgpa: 7.0, skillNames: 'Python, SQL' });
  const [progForm, setProgForm] = useState({ title: '', provider: '', deliveryMode: 'online', durationHours: 40 });
  const [domRecForm, setDomRecForm] = useState({ primaryName: '', email: '', city: '', attrKey: 'category', attrVal: '' });

  const loadAll = async () => {
    const [c, j, comp, p, d] = await Promise.all([
      apiFetch('/talent/candidates'),
      apiFetch('/talent/jobs'),
      apiFetch('/companies?limit=100').catch(() => ({ items: [] })),
      apiFetch('/talent/training'),
      apiFetch('/taxonomy/domains').catch(() => ({ domains: [] })),
    ]);
    setCandidates(c.items ?? []);
    setJobs(j.jobs ?? []);
    setCompanies(comp.items ?? []);
    if (!jobForm.companyId && comp.items?.length) setJobForm((f) => ({ ...f, companyId: comp.items[0].id }));
    setPrograms(p.programs ?? []);
    setDomains(d.domains ?? []);
    if (!selectedDomainId && d.domains?.length) setSelectedDomainId(d.domains[0].id);
  };

  useEffect(() => {
    loadAll().catch(() => {});
  }, []);

  useEffect(() => {
    if (selectedDomainId) {
      apiFetch(`/taxonomy/domains/${selectedDomainId}/records`).then((r) => setDomainRecords(r.records ?? [])).catch(() => {});
    }
  }, [selectedDomainId]);

  const createCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/talent/candidates', {
      method: 'POST',
      body: JSON.stringify({
        ...candForm,
        totalExperienceMonths: Number(candForm.totalExperienceMonths),
        skillNames: candForm.skillNames.split(',').map((s) => s.trim()).filter(Boolean),
      }),
    });
    setShowModal(null);
    loadAll();
  };

  const createJob = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/talent/jobs', {
      method: 'POST',
      body: JSON.stringify({
        ...jobForm,
        minCgpa: Number(jobForm.minCgpa),
        skillNames: jobForm.skillNames.split(',').map((s) => s.trim()).filter(Boolean),
      }),
    });
    setShowModal(null);
    loadAll();
  };

  const createTraining = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/talent/training', {
      method: 'POST',
      body: JSON.stringify({ ...progForm, durationHours: Number(progForm.durationHours) }),
    });
    setShowModal(null);
    loadAll();
  };

  const createDomainRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDomainId) return;
    await apiFetch(`/taxonomy/domains/${selectedDomainId}/records`, {
      method: 'POST',
      body: JSON.stringify({
        primaryName: domRecForm.primaryName,
        email: domRecForm.email || undefined,
        city: domRecForm.city || undefined,
        attributes: domRecForm.attrKey ? { [domRecForm.attrKey]: domRecForm.attrVal } : {},
      }),
    });
    setShowModal(null);
    apiFetch(`/taxonomy/domains/${selectedDomainId}/records`).then((r) => setDomainRecords(r.records ?? []));
  };

  const tabMeta = [
    { key: 'candidates', label: 'Approved Candidates', icon: Award },
    { key: 'jobs', label: 'Job & Recruitment', icon: Briefcase },
    { key: 'training', label: 'Skills & Training', icon: GraduationCap },
    { key: 'domains', label: 'Extensible Domains', icon: Layers },
  ] as const;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-editorial text-2xl font-normal tracking-tight text-zinc-900 sm:text-3xl">
            Candidates, Job Openings, Training & Custom Domains
          </h1>
          <p className="mt-0.5 text-xs text-zinc-500">
            Interconnected talent readiness, active recruitment openings, training programs & extensible verticals.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowModal(tab === 'jobs' ? 'job' : tab === 'training' ? 'training' : tab === 'domains' ? 'domain_record' : 'candidate')}
            className="exec-btn-secondary inline-flex items-center gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" /> Add {tab === 'jobs' ? 'Job Opening' : tab === 'training' ? 'Training Program' : tab === 'domains' ? 'Domain Record' : 'Manual'}
          </button>
          {tab === 'candidates' && (
            <button onClick={() => setShowUpload(true)} className="exec-btn-primary inline-flex items-center gap-1.5">
              <UploadCloud className="h-3.5 w-3.5" /> Upload Excel
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-zinc-200/80">
        {tabMeta.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs font-medium transition-colors ${
              tab === key
                ? 'border-[#0284C7] text-[#1B1926]'
                : 'border-transparent text-zinc-500 hover:text-zinc-900'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {tab === 'candidates' && (
        <div className="exec-table-wrap">
          <table className="min-w-full divide-y divide-zinc-200/80 text-xs">
            <thead>
              <tr>
                <th className="exec-th">ID</th>
                <th className="exec-th">Name</th>
                <th className="exec-th">Qualification</th>
                <th className="exec-th">Experience</th>
                <th className="exec-th">Skills</th>
                <th className="exec-th">Approval</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 bg-white">
              {candidates.map((c) => (
                <tr key={c.id} className="hover:bg-zinc-50/70">
                  <td className="exec-td font-mono text-[11px] text-zinc-500">{c.candidateUid}</td>
                  <td className="exec-td font-medium text-zinc-900">{c.fullName}</td>
                  <td className="exec-td text-zinc-600">{c.highestQualification || '—'}</td>
                  <td className="exec-td tabular-nums text-zinc-600">{c.totalExperienceMonths} mos</td>
                  <td className="exec-td text-zinc-600">{(c.skills ?? []).map((s: any) => s.skill?.name).join(', ') || '—'}</td>
                  <td className="exec-td"><VerificationBadge status={c.overallVerificationStatus} /></td>
                </tr>
              ))}
              {candidates.length === 0 && (
                <tr><td colSpan={6} className="py-10 text-center text-xs text-zinc-400">No candidate records yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'jobs' && (
        <div className="exec-table-wrap">
          <table className="min-w-full divide-y divide-zinc-200/80 text-xs">
            <thead>
              <tr>
                <th className="exec-th">Job ID</th>
                <th className="exec-th">Role Title</th>
                <th className="exec-th">Company</th>
                <th className="exec-th">Handling HR</th>
                <th className="exec-th">Location</th>
                <th className="exec-th">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 bg-white">
              {jobs.map((j) => (
                <tr key={j.id} className="hover:bg-zinc-50/70">
                  <td className="exec-td font-mono text-[11px] text-zinc-500">{j.jobUid}</td>
                  <td className="exec-td font-medium text-zinc-900">{j.title}</td>
                  <td className="exec-td text-zinc-600">{j.company?.name}</td>
                  <td className="exec-td text-zinc-600">{j.hrContact?.fullName || '—'}</td>
                  <td className="exec-td text-zinc-600">{j.location?.city || '—'}</td>
                  <td className="exec-td">
                    <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium uppercase text-zinc-700">
                      {j.jobStatus}
                    </span>
                  </td>
                </tr>
              ))}
              {jobs.length === 0 && (
                <tr><td colSpan={6} className="py-10 text-center text-xs text-zinc-400">No job openings logged yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'training' && (
        <div className="grid gap-4 md:grid-cols-3">
          {programs.map((p) => (
            <div key={p.id} className="exec-card p-5">
              <div className="text-sm font-semibold text-zinc-900">{p.title}</div>
              <div className="mt-1 text-xs text-zinc-500">
                {p.provider || 'Internal Academy'} • {p.deliveryMode} • {p.durationHours ?? 0}h
              </div>
              <div className="mt-3 inline-flex items-center rounded-full border border-sky-200/80 bg-[#F0F9FF] px-2.5 py-0.5 text-[11px] font-medium text-[#0369A1] tabular-nums">
                {p._count?.enrollments ?? 0} enrollments
              </div>
            </div>
          ))}
          {programs.length === 0 && (
            <div className="col-span-3 rounded-xl border border-dashed border-zinc-200 bg-white py-10 text-center text-xs text-zinc-400">
              No training programs registered yet.
            </div>
          )}
        </div>
      )}

      {tab === 'domains' && (
        <div className="space-y-4">
          <div className="exec-card flex flex-wrap items-center gap-3 p-4 text-xs">
            <span className="font-medium text-zinc-700">Select Custom Dataset Domain:</span>
            <select
              value={selectedDomainId}
              onChange={(e) => setSelectedDomainId(e.target.value)}
              className="exec-input w-auto min-w-[240px]"
            >
              {domains.map((d) => <option key={d.id} value={d.id}>{d.name} ({d.code})</option>)}
            </select>
            {domains.length === 0 && (
              <span className="text-zinc-400">Register new domains in System Settings first.</span>
            )}
          </div>
          <div className="exec-table-wrap">
            <table className="min-w-full divide-y divide-zinc-200/80 text-xs">
              <thead>
                <tr>
                  <th className="exec-th">Record UID</th>
                  <th className="exec-th">Name</th>
                  <th className="exec-th">Email</th>
                  <th className="exec-th">Location</th>
                  <th className="exec-th">Custom Attributes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 bg-white">
                {domainRecords.map((r) => (
                  <tr key={r.id} className="hover:bg-zinc-50/70">
                    <td className="exec-td font-mono text-[11px] text-zinc-500">{r.recordUid}</td>
                    <td className="exec-td font-medium text-zinc-900">{r.primaryName}</td>
                    <td className="exec-td text-zinc-600">{r.email || '—'}</td>
                    <td className="exec-td text-zinc-600">{r.location?.city || '—'}</td>
                    <td className="exec-td font-mono text-[11px] text-zinc-600">{JSON.stringify(r.attributes)}</td>
                  </tr>
                ))}
                {domainRecords.length === 0 && (
                  <tr><td colSpan={5} className="py-10 text-center text-xs text-zinc-400">No records in this custom domain yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showModal === 'candidate' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-4 backdrop-blur-sm">
          <form onSubmit={createCandidate} className="w-full max-w-md space-y-3 rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-zinc-900">Add Approved Candidate</h2>
            <input required placeholder="Full Name" value={candForm.fullName} onChange={(e) => setCandForm({ ...candForm, fullName: e.target.value })} className="exec-input" />
            <input placeholder="Email" value={candForm.email} onChange={(e) => setCandForm({ ...candForm, email: e.target.value })} className="exec-input" />
            <input placeholder="Mobile" value={candForm.mobile} onChange={(e) => setCandForm({ ...candForm, mobile: e.target.value })} className="exec-input" />
            <input placeholder="Qualification" value={candForm.highestQualification} onChange={(e) => setCandForm({ ...candForm, highestQualification: e.target.value })} className="exec-input" />
            <input placeholder="Skills (comma separated)" value={candForm.skillNames} onChange={(e) => setCandForm({ ...candForm, skillNames: e.target.value })} className="exec-input" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(null)} className="exec-btn-secondary">Cancel</button>
              <button type="submit" className="exec-btn-primary">Save</button>
            </div>
          </form>
        </div>
      )}

      {showModal === 'job' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-4 backdrop-blur-sm">
          <form onSubmit={createJob} className="w-full max-w-md space-y-3 rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-zinc-900">Add Job Opening</h2>
            <input required placeholder="Role Title" value={jobForm.title} onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })} className="exec-input" />
            <select required value={jobForm.companyId} onChange={(e) => setJobForm({ ...jobForm, companyId: e.target.value })} className="exec-input">
              {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="City" value={jobForm.city} onChange={(e) => setJobForm({ ...jobForm, city: e.target.value })} className="exec-input" />
              <input placeholder="Skills" value={jobForm.skillNames} onChange={(e) => setJobForm({ ...jobForm, skillNames: e.target.value })} className="exec-input" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(null)} className="exec-btn-secondary">Cancel</button>
              <button type="submit" className="exec-btn-primary">Save</button>
            </div>
          </form>
        </div>
      )}

      {showModal === 'training' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-4 backdrop-blur-sm">
          <form onSubmit={createTraining} className="w-full max-w-md space-y-3 rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-zinc-900">Add Training Program</h2>
            <input required placeholder="Program Title" value={progForm.title} onChange={(e) => setProgForm({ ...progForm, title: e.target.value })} className="exec-input" />
            <input placeholder="Provider" value={progForm.provider} onChange={(e) => setProgForm({ ...progForm, provider: e.target.value })} className="exec-input" />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(null)} className="exec-btn-secondary">Cancel</button>
              <button type="submit" className="exec-btn-primary">Save</button>
            </div>
          </form>
        </div>
      )}

      {showModal === 'domain_record' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/35 p-4 backdrop-blur-sm">
          <form onSubmit={createDomainRecord} className="w-full max-w-md space-y-3 rounded-xl border border-zinc-200 bg-white p-6 shadow-xl">
            <h2 className="text-base font-semibold text-zinc-900">Add Custom Domain Record</h2>
            <input required placeholder="Primary Name" value={domRecForm.primaryName} onChange={(e) => setDomRecForm({ ...domRecForm, primaryName: e.target.value })} className="exec-input" />
            <input placeholder="Email" value={domRecForm.email} onChange={(e) => setDomRecForm({ ...domRecForm, email: e.target.value })} className="exec-input" />
            <div className="grid grid-cols-2 gap-2">
              <input placeholder="Attribute Key" value={domRecForm.attrKey} onChange={(e) => setDomRecForm({ ...domRecForm, attrKey: e.target.value })} className="exec-input" />
              <input placeholder="Attribute Value" value={domRecForm.attrVal} onChange={(e) => setDomRecForm({ ...domRecForm, attrVal: e.target.value })} className="exec-input" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowModal(null)} className="exec-btn-secondary">Cancel</button>
              <button type="submit" className="exec-btn-primary">Save</button>
            </div>
          </form>
        </div>
      )}

      <ExcelUploadModal
        open={showUpload}
        onClose={() => setShowUpload(false)}
        entityType="candidate"
        entityLabel="Candidates"
        onSuccess={() => loadAll().catch(() => {})}
      />
    </div>
  );
}
