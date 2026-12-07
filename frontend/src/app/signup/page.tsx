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
    <div className="grid min-h-screen bg-[#FAF9FE] lg:grid-cols-12">
      {/* Left Editorial Hero with Atmospheric Backdrop */}
      <div className="relative hidden flex-col justify-between overflow-hidden border-r border-zinc-200/80 bg-white p-12 lg:col-span-6 lg:flex">
        <ScenicHorizonBackdrop subtle />

        <div className="relative flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1B1926] text-white shadow-sm">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-semibold tracking-tight text-zinc-900">DataIntel</div>
              <div className="text-xs text-zinc-500">Customer Dataset Portal</div>
            </div>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white/90 px-3 py-1.5 text-xs font-medium text-zinc-600 transition hover:bg-white hover:text-zinc-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Home
          </Link>
        </div>

        <div className="relative max-w-lg space-y-6">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
            Customer Onboarding
          </span>
          <h1 className="font-editorial text-4xl font-normal tracking-tight text-zinc-900 sm:text-5xl sm:leading-[1.08]">
            Verified talent datasets
            <span className="block text-zinc-500">tailored to your exact criteria.</span>
          </h1>
          <p className="text-sm leading-relaxed text-zinc-600">
            Create an isolated Customer workspace to submit dataset requirements, track scoping and approval status, and download verified XLSX/CSV deliverables anytime.
          </p>

          <div className="space-y-3 pt-2 text-xs text-zinc-600">
            <div className="flex items-start gap-2.5 rounded-xl border border-zinc-200/80 bg-white/90 p-3.5 backdrop-blur-sm">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#7C5CFC]" />
              <div>
                <div className="font-semibold text-zinc-900">Row-Level Data Isolation</div>
                <p className="mt-0.5 text-zinc-500">Your orders, invoices, and dataset downloads stay strictly isolated to your organization.</p>
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-xl border border-zinc-200/80 bg-white/90 p-3.5 backdrop-blur-sm">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#7C5CFC]" />
              <div>
                <div className="font-semibold text-zinc-900">Verified Contacts &amp; Checksums</div>
                <p className="mt-0.5 text-zinc-500">Every delivered workbook includes a Dataset_Metadata sheet and SHA-256 verification signature.</p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative text-xs text-zinc-500">
          PostgreSQL Row-Level Security • Verified Data Delivery • Direct Portal Downloads
        </div>
      </div>

      {/* Right Sign-Up Card */}
      <div className="flex items-center justify-center p-6 lg:col-span-6">
        <div className="w-full max-w-md rounded-2xl border border-zinc-200/80 border-t-2 border-t-[#7C5CFC] bg-white p-8 shadow-[0_14px_40px_rgba(27,25,38,0.06)]">
          <div className="mb-5 flex items-center justify-between lg:hidden">
            <Link href="/" className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900">
              <ArrowLeft className="h-3.5 w-3.5" /> Home
            </Link>
            <span className="text-xs font-semibold text-zinc-900">DataIntel</span>
          </div>

          <div className="mb-6">
            <h2 className="font-editorial text-2xl font-normal tracking-tight text-zinc-900">Create Customer Account</h2>
            <p className="mt-1 text-xs text-zinc-500">Register your organization to place dataset orders and track deliveries.</p>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
                <input
                  required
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
                <Building2 className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
                <input
                  required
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
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
                  <input
                    required
                    type="email"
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
                  <Phone className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
                  <input
                    placeholder="9848011223"
                    value={form.mobile}
                    onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                    className="exec-input w-full pl-9"
                  />
                </div>
              </div>
            </div>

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
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
                <input
                  required
                  type="password"
                  minLength={8}
                  placeholder="Minimum 8 characters"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="exec-input w-full pl-9"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="exec-btn-primary w-full py-2.5 text-sm"
            >
              {submitting ? 'Creating account...' : 'Create Customer Account'} <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-5 border-t border-zinc-100 pt-4 text-center text-xs text-zinc-500">
            Already have an account?{' '}
            <Link href="/login" className="font-semibold text-[#7C5CFC] hover:underline">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
