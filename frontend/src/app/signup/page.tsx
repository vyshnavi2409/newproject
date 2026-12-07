'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Database,
  Mail,
  Lock,
  User,
  Building2,
  Phone,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { ScenicHorizonBackdrop } from '@/components/ScenicHorizonBackdrop';
import { GoogleAuthButton } from '@/components/GoogleAuthButton';

export default function SignupPage() {
  const { signup } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState({
    fullName: '',
    organizationName: '',
    email: '',
    mobile: '',
    customerType: 'recruiter' as 'recruiter' | 'edtech' | 'enterprise' | 'agency',
    password: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signup(form);
      router.push('/portal');
    } catch (err: any) {
      setError(err.message || 'Sign up failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col bg-white text-zinc-900">
      <ScenicHorizonBackdrop />

      {/* Full-width Top Bar so actions sit in the top-right corner */}
      <header className="relative z-10 flex w-full items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1B1926] text-white shadow-sm">
            <Database className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-zinc-900">DataIntel</div>
            <div className="text-[11px] text-zinc-500">Customer Portal</div>
          </div>
        </Link>
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-xl border border-zinc-200/80 bg-white/90 px-3.5 py-2 text-xs font-medium text-zinc-600 backdrop-blur-sm transition hover:bg-white hover:text-zinc-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
          </Link>
          <Link
            href="/login"
            className="rounded-xl border border-zinc-200/90 bg-white px-4 py-2 text-xs font-medium text-zinc-700 shadow-sm transition hover:bg-zinc-50"
          >
            Sign In
          </Link>
        </div>
      </header>

      {/* Centered Editorial Glass Sign-Up Stage */}
      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-4 pb-16 pt-4 sm:px-6 lg:px-8">
        <div className="grid w-full items-center gap-10 lg:grid-cols-12">
          <div className="hidden space-y-6 lg:col-span-6 lg:block">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white/90 px-3 py-1 text-[11px] font-semibold text-emerald-700 shadow-sm backdrop-blur-sm">
              Customer Onboarding
            </span>
            <h1 className="font-editorial text-5xl font-normal leading-[1.02] tracking-tight text-zinc-900">
              Verified talent datasets
              <span className="block text-zinc-500">tailored to your exact criteria.</span>
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-zinc-600">
              Create an isolated Customer workspace to submit custom dataset requests, track approvals, and download verified XLSX/CSV deliverables anytime.
            </p>

            <div className="max-w-lg space-y-3 pt-1 text-xs text-zinc-600">
              <div className="flex items-start gap-2.5 rounded-2xl border border-white/90 bg-white/80 p-4 shadow-[0_4px_20px_rgba(27,25,38,0.04)] backdrop-blur-md">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0284C7]" />
                <div>
                  <div className="font-semibold text-zinc-900">Row-Level Data Isolation</div>
                  <p className="mt-0.5 text-zinc-500">Your orders, invoices, and dataset downloads stay strictly isolated to your organization.</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-2xl border border-white/90 bg-white/80 p-4 shadow-[0_4px_20px_rgba(27,25,38,0.04)] backdrop-blur-md">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0284C7]" />
                <div>
                  <div className="font-semibold text-zinc-900">Verified Contacts &amp; Checksums</div>
                  <p className="mt-0.5 text-zinc-500">Every delivered workbook includes a Dataset_Metadata sheet and SHA-256 verification signature.</p>
                </div>
              </div>
            </div>
          </div>

          <div className="mx-auto w-full max-w-md lg:col-span-6 lg:ml-auto lg:mr-0">
            <div className="rounded-3xl border border-white/90 bg-white/70 p-2.5 shadow-[0_28px_70px_rgba(27,25,38,0.12)] backdrop-blur-xl">
              <div className="rounded-2xl border border-zinc-200/75 border-t-2 border-t-[#0284C7] bg-white p-7 sm:p-8">
                <div className="mb-5">
                  <h2 className="font-editorial text-3xl font-normal tracking-tight text-zinc-900">
                    Create Customer Account
                  </h2>
                  <p className="mt-1 text-xs text-zinc-500">
                    Register with Google or your work email to start requesting datasets.
                  </p>
                </div>

                {error && (
                  <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                    {error}
                  </div>
                )}

                <GoogleAuthButton label="Sign up with Google" />

                <div className="my-4 flex items-center gap-3">
                  <div className="h-px flex-1 bg-zinc-200/80" />
                  <span className="text-[11px] font-medium text-zinc-400">or with email</span>
                  <div className="h-px flex-1 bg-zinc-200/80" />
                </div>

                <form onSubmit={handleSubmit} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700">Full Name</label>
                    <div className="relative">
                      <User className="absolute left-3.5 top-3 h-3.5 w-3.5 text-zinc-400" />
                      <input
                        required
                        type="text"
                        name="fullName"
                        autoComplete="name"
                        placeholder="Priya Sharma"
                        value={form.fullName}
                        onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                        className="exec-input w-full pl-9"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-zinc-700">Organization Name</label>
                    <div className="relative">
                      <Building2 className="absolute left-3.5 top-3 h-3.5 w-3.5 text-zinc-400" />
                      <input
                        required
                        type="text"
                        name="organizationName"
                        autoComplete="organization"
                        placeholder="Acme Talent Solutions"
                        value={form.organizationName}
                        onChange={(e) => setForm({ ...form, organizationName: e.target.value })}
                        className="exec-input w-full pl-9"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-700">Work Email</label>
                      <div className="relative">
                        <Mail className="absolute left-3.5 top-3 h-3.5 w-3.5 text-zinc-400" />
                        <input
                          required
                          type="email"
                          name="email"
                          autoComplete="email"
                          placeholder="you@company.com"
                          value={form.email}
                          onChange={(e) => setForm({ ...form, email: e.target.value })}
                          className="exec-input w-full pl-9"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-700">Mobile (optional)</label>
                      <div className="relative">
                        <Phone className="absolute left-3.5 top-3 h-3.5 w-3.5 text-zinc-400" />
                        <input
                          type="tel"
                          name="mobile"
                          autoComplete="tel"
                          placeholder="9848011223"
                          value={form.mobile}
                          onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                          className="exec-input w-full pl-9"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-700">Organization Type</label>
                      <select
                        value={form.customerType}
                        onChange={(e) => setForm({ ...form, customerType: e.target.value as any })}
                        className="exec-input w-full"
                      >
                        <option value="recruiter">Recruiter / Staffing</option>
                        <option value="enterprise">Enterprise HR</option>
                        <option value="edtech">EdTech / Training</option>
                        <option value="agency">Agency / Consulting</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-zinc-700">Password</label>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-3 h-3.5 w-3.5 text-zinc-400" />
                        <input
                          required
                          type="password"
                          name="password"
                          autoComplete="new-password"
                          minLength={8}
                          placeholder="Min 8 chars"
                          value={form.password}
                          onChange={(e) => setForm({ ...form, password: e.target.value })}
                          className="exec-input w-full pl-9"
                        />
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="exec-btn-primary mt-1 w-full py-2.5 text-xs font-semibold"
                  >
                    {submitting ? 'Creating account...' : 'Create Customer Account'} <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </form>

                <div className="mt-5 border-t border-zinc-100 pt-4 text-center text-xs text-zinc-500">
                  Already have an account?{' '}
                  <Link href="/login" className="font-semibold text-[#0284C7] hover:underline">
                    Sign In
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
