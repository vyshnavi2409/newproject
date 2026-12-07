'use client';

import React, { useEffect, useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell,
} from 'recharts';
import { apiFetch } from '@/lib/api';

const COLORS = ['#7C5CFC', '#1B1926', '#059669', '#d97706', '#0284c7', '#e11d48'];

function ChartCard({ title, data, color }: { title: string; data: any[]; color: string }) {
  return (
    <div className="exec-card p-5">
      <h2 className="mb-3 text-sm font-semibold text-zinc-900">{title}</h2>
      <div className="h-60">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#71717a' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: '#71717a' }} axisLine={false} tickLine={false} />
            <Tooltip
              contentStyle={{
                borderRadius: '8px',
                border: '1px solid #e4e4e7',
                fontSize: '12px',
                boxShadow: '0 4px 12px rgba(0,0,0,0.06)',
              }}
            />
            <Bar dataKey="count" fill={color} radius={[5, 5, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export default function AnalyticsPage() {
  const [tab, setTab] = useState<'student' | 'hr' | 'company' | 'business' | 'audit'>('student');
  const [reports, setReports] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  useEffect(() => {
    apiFetch('/analytics/reports').then(setReports).catch(() => {});
    apiFetch('/analytics/audit-logs').then((d) => setAuditLogs(d.logs ?? [])).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-2xl font-normal tracking-tight text-zinc-900 sm:text-3xl">Reports, Analytics & Audit Logs</h1>
        <p className="mt-0.5 text-xs text-zinc-500">
          Complete Student, HR, Company & Business distribution intelligence powered by Recharts.
        </p>
      </div>

      <div className="flex flex-wrap gap-1 border-b border-zinc-200/80">
        {[
          ['student', 'Student Analytics'],
          ['hr', 'HR Analytics'],
          ['company', 'Company Analytics'],
          ['business', 'Business Analytics'],
          ['audit', 'Audit Logs'],
        ].map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k as any)}
            className={`border-b-2 px-4 py-2.5 text-xs font-medium transition-colors ${
              tab === k ? 'border-[#7C5CFC] text-[#1B1926]' : 'border-transparent text-zinc-500 hover:text-zinc-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {reports && tab === 'student' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <ChartCard title="Students by State" data={reports.studentAnalytics?.byState ?? []} color="#7C5CFC" />
          <ChartCard title="Students by District" data={reports.studentAnalytics?.byDistrict ?? []} color="#1B1926" />
          <ChartCard title="Students by College" data={reports.studentAnalytics?.byCollege ?? []} color="#5B3DF5" />
          <ChartCard title="Students by Branch" data={reports.studentAnalytics?.byBranch ?? []} color="#059669" />
          <ChartCard title="Students by Academic Year" data={reports.studentAnalytics?.byYear ?? []} color="#d97706" />
          <ChartCard title="Students by Graduation Year & Skill" data={reports.studentAnalytics?.bySkill ?? []} color="#e11d48" />
        </div>
      )}

      {reports && tab === 'hr' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <ChartCard title="HR Contacts by City" data={reports.hrAnalytics?.byCity ?? []} color="#059669" />
          <ChartCard title="HR Contacts by Company" data={reports.hrAnalytics?.byCompany ?? []} color="#7C5CFC" />
          <ChartCard title="HR Contacts by Industry" data={reports.hrAnalytics?.byIndustry ?? []} color="#1B1926" />
          <ChartCard title="HR Contacts by Company Category" data={reports.hrAnalytics?.byCompanyCategory ?? []} color="#5B3DF5" />
        </div>
      )}

      {reports && tab === 'company' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <ChartCard title="Companies by Industry" data={reports.companyAnalytics?.byIndustry ?? []} color="#7C5CFC" />
          <ChartCard title="Companies by City" data={reports.companyAnalytics?.byCity ?? []} color="#1B1926" />
          <div className="exec-card p-5">
            <h2 className="mb-3 text-sm font-semibold text-zinc-900">MNC vs Startup vs Product-Based</h2>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={reports.companyAnalytics?.byType ?? []} dataKey="count" nameKey="label" cx="50%" cy="50%" outerRadius={80} label>
                    {(reports.companyAnalytics?.byType ?? []).map((_: any, idx: number) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="exec-card flex flex-col justify-center p-6">
            <div className="text-xs font-medium text-zinc-500">Companies with Available HR Contacts</div>
            <div className="mt-2 text-3xl font-semibold tracking-tight text-emerald-700 tabular-nums">
              {reports.companyAnalytics?.withHrCoverage?.withHr ?? 0} / {reports.companyAnalytics?.withHrCoverage?.total ?? 0}
            </div>
          </div>
        </div>
      )}

      {reports && tab === 'business' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="exec-card p-5">
              <div className="text-xs font-medium text-zinc-500">Avg Order Fulfilment Time</div>
              <div className="mt-1.5 text-2xl font-semibold tracking-tight text-[#7C5CFC] tabular-nums">
                {reports.businessAnalytics?.avgOrderFulfilmentHours ?? 0} hrs
              </div>
            </div>
            <div className="exec-card p-5">
              <div className="text-xs font-medium text-zinc-500">Repeat Customers</div>
              <div className="mt-1.5 text-2xl font-semibold tracking-tight text-emerald-700 tabular-nums">
                {reports.businessAnalytics?.repeatCustomers?.length ?? 0}
              </div>
            </div>
            <div className="exec-card p-5">
              <div className="text-xs font-medium text-zinc-500">Most Requested Dataset</div>
              <div className="mt-1.5 text-2xl font-semibold uppercase tracking-tight text-zinc-900">
                {reports.businessAnalytics?.mostRequestedDatasets?.[0]?.category ?? '—'}
              </div>
            </div>
          </div>
          <div className="exec-card p-5">
            <h2 className="mb-3 text-sm font-semibold text-zinc-900">Customer-Wise Orders & Revenue</h2>
            <div className="exec-table-wrap">
              <table className="min-w-full divide-y divide-zinc-200/80 text-xs">
                <thead>
                  <tr>
                    <th className="exec-th">Customer</th>
                    <th className="exec-th">Orders</th>
                    <th className="exec-th">Total Quoted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 bg-white">
                  {(reports.businessAnalytics?.ordersByCustomer ?? []).map((row: any) => (
                    <tr key={row.customer} className="hover:bg-zinc-50/70">
                      <td className="exec-td font-medium text-zinc-900">{row.customer}</td>
                      <td className="exec-td tabular-nums text-zinc-600">{row.orders}</td>
                      <td className="exec-td font-semibold tabular-nums text-emerald-700">₹{Number(row.revenue).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="exec-card p-5">
          <h2 className="mb-3 text-sm font-semibold text-zinc-900">Immutable Security & Governance Audit Log</h2>
          <div className="exec-table-wrap">
            <table className="min-w-full divide-y divide-zinc-200/80 text-xs">
              <thead>
                <tr>
                  <th className="exec-th">Timestamp</th>
                  <th className="exec-th">Actor</th>
                  <th className="exec-th">Action</th>
                  <th className="exec-th">Resource</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 bg-white">
                {auditLogs.slice(0, 30).map((log) => (
                  <tr key={log.id} className="hover:bg-zinc-50/70">
                    <td className="exec-td tabular-nums text-zinc-500">{new Date(log.createdAt).toLocaleString()}</td>
                    <td className="exec-td text-zinc-800">{log.actor?.fullName || 'System'}</td>
                    <td className="exec-td font-mono text-[11px] font-medium text-[#5B3DF5]">{log.action}</td>
                    <td className="exec-td text-zinc-600">{log.resourceType}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
