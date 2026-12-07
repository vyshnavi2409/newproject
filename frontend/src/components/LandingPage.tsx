'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Database,
  ShieldCheck,
  Search,
  UploadCloud,
  PackageCheck,
  GraduationCap,
  Users,
  Building2,
  ArrowRight,
  CheckCircle2,
  Mail,
  Phone,
  MapPin,
  Lock,
  Sparkles,
  Send,
} from 'lucide-react';

const PLATFORM_FEATURES = [
  {
    icon: GraduationCap,
    title: 'Student & College Intelligence',
    desc: 'Normalized academic profiles mapped to verified colleges, branches, graduation years, CGPA, and technical skills.',
    accent: 'text-blue-600 bg-blue-50 border-blue-100',
  },
  {
    icon: Users,
    title: 'Corporate & HR Contacts',
    desc: 'Decision-makers, campus recruiters, and talent acquisition leads linked to industry taxonomies and hiring roles.',
    accent: 'text-emerald-600 bg-emerald-50 border-emerald-100',
  },
  {
    icon: UploadCloud,
    title: '10-Step Staging Pipeline',
    desc: 'Ingest Excel, CSV, Google Sheets, WhatsApp lists, and JSON APIs with auto-mapping, validation & duplicate prevention.',
    accent: 'text-sky-600 bg-sky-50 border-sky-100',
  },
  {
    icon: ShieldCheck,
    title: 'Continuous Verification & DNS MX',
    desc: 'Track Unverified to Fully Verified status at the field level, run DNS MX domain checks, and merge fuzzy duplicates.',
    accent: 'text-teal-600 bg-teal-50 border-teal-100',
  },
  {
    icon: Sparkles,
    title: 'AI Natural-Language Search',
    desc: 'Convert plain-English requests into inspectable AND/OR filters backed directly by verified PostgreSQL records.',
    accent: 'text-indigo-600 bg-indigo-50 border-indigo-100',
  },
  {
    icon: Lock,
    title: 'Isolated Customer Portal & Lineage',
    desc: 'Customers submit dataset requirements and download approved XLSX/CSV packages with full Row-Level Security isolation.',
    accent: 'text-amber-600 bg-amber-50 border-amber-100',
  },
];

const WORKFLOW_STEPS = [
  { step: '01', title: 'Collect & Normalize', desc: 'Consolidate spreadsheets, campus rosters, and recruiter channels through safe staging.' },
  { step: '02', title: 'Verify & Deduplicate', desc: 'Validate email domains, verify contact fields, and eliminate duplicate entries.' },
  { step: '03', title: 'Search & Scope', desc: 'Query 200k+ records with instant counts and select exact approved export columns.' },
  { step: '04', title: 'Approve & Deliver', desc: 'Release custom-packaged datasets with SHA-256 checksums to isolated buyer portals.' },
];

export function LandingPage() {
  const [contactForm, setContactForm] = useState({
    name: '',
    organization: '',
    email: '',
    message: '',
  });
  const [contactSubmitted, setContactSubmitted] = useState(false);

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setContactSubmitted(true);
    setContactForm({ name: '', organization: '', email: '', message: '' });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-zinc-900">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm">
              <Database className="h-4 w-4" />
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight text-zinc-900">DataIntel</span>
              <span className="ml-2 hidden rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700 sm:inline-block">
                Enterprise Data OS
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-xs font-medium text-zinc-600 md:flex">
            <a href="#platform" className="transition hover:text-zinc-950">Platform</a>
            <a href="#workflow" className="transition hover:text-zinc-950">How It Works</a>
            <a href="#roles" className="transition hover:text-zinc-950">Portals</a>
            <a href="#contact" className="transition hover:text-zinc-950">Contact</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link href="/login" className="exec-btn-secondary px-3.5 py-2 text-xs font-semibold">
              Sign In
            </Link>
            <Link href="/signup" className="exec-btn-primary px-3.5 py-2 text-xs font-semibold">
              Sign Up <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="border-b border-zinc-200/80 bg-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-24">
          <div className="space-y-6 lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Verified Talent, College, Company &amp; HR Intelligence
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-zinc-900 sm:text-5xl sm:leading-[1.12]">
              One trusted hub to verify, manage, and distribute institutional data.
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-zinc-600 sm:text-base">
              DataIntel turns scattered student lists, college directories, and corporate HR contacts into clean, deduplicated, verified intelligence—and delivers custom datasets through an isolated Customer Portal.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href="/signup" className="exec-btn-primary px-5 py-2.5 text-sm">
                Create Customer Account <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/login" className="exec-btn-secondary px-5 py-2.5 text-sm">
                Sign In to Workspace
              </Link>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-xs text-zinc-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Normalized PostgreSQL 18 Core
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> SHA-256 Export Traceability
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Row-Level Customer Isolation
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="exec-card space-y-4 p-6">
              <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                <div>
                  <div className="text-xs font-semibold text-zinc-900">DataIntel Live Architecture</div>
                  <div className="text-[11px] text-zinc-500">Built for Platform Admins &amp; Data Customers</div>
                </div>
                <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[10px] font-semibold text-blue-700">
                  2-Role Model
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3.5">
                  <div className="text-[11px] font-medium text-zinc-500">Verified Pool Scale</div>
                  <div className="mt-1 text-xl font-bold text-zinc-900 tabular-nums">215,000+</div>
                  <div className="mt-0.5 text-[11px] text-emerald-700">Indexed &amp; searchable</div>
                </div>
                <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3.5">
                  <div className="text-[11px] font-medium text-zinc-500">Import Staging</div>
                  <div className="mt-1 text-xl font-bold text-zinc-900">10 Steps</div>
                  <div className="mt-0.5 text-[11px] text-blue-700">Auto-map &amp; dedup</div>
                </div>
                <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3.5">
                  <div className="text-[11px] font-medium text-zinc-500">Verification</div>
                  <div className="mt-1 text-xl font-bold text-zinc-900">DNS MX</div>
                  <div className="mt-0.5 text-[11px] text-zinc-600">+ Field-level audits</div>
                </div>
                <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-3.5">
                  <div className="text-[11px] font-medium text-zinc-500">Export Formats</div>
                  <div className="mt-1 text-xl font-bold text-zinc-900">XLSX / CSV</div>
                  <div className="mt-0.5 text-[11px] text-zinc-600">With Dataset_Metadata</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Section */}
      <section id="platform" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">Platform Capabilities</div>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl">
            Everything required from raw ingestion to controlled delivery
          </h2>
          <p className="mt-2 text-sm text-zinc-600">
            Designed as a single unified data operating system so teams never lose track of record quality, source lineage, or buyer permissions.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PLATFORM_FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="exec-card p-5 transition hover:border-zinc-300">
                <div className={`inline-flex rounded-lg border p-2.5 ${f.accent}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="mt-3.5 text-sm font-semibold text-zinc-900">{f.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-500">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Workflow Section */}
      <section id="workflow" className="border-y border-zinc-200/80 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">How It Works</div>
              <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-zinc-900">Four clear stages from source file to customer download</h2>
            </div>
            <Link href="/signup" className="text-xs font-semibold text-blue-600 hover:text-blue-700">
              Start as a Customer →
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((w) => (
              <div key={w.step} className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-5">
                <div className="font-mono text-xs font-semibold text-blue-600">STEP {w.step}</div>
                <div className="mt-2 text-sm font-semibold text-zinc-900">{w.title}</div>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-500">{w.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Two Portals / Roles Section */}
      <section id="roles" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="exec-card flex flex-col justify-between p-6">
            <div>
              <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                Internal Workspace
              </span>
              <h3 className="mt-3 text-lg font-bold text-zinc-900">Platform Admin</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
                Unified control center for operations teams: inspect Student, HR, Company &amp; College registries, upload bulk batches, run DNS MX verification, manage customer orders, and generate traceable exports.
              </p>
            </div>
            <div className="mt-5">
              <Link href="/login" className="exec-btn-secondary inline-flex items-center gap-1.5">
                Sign In as Admin <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="exec-card flex flex-col justify-between border-blue-200/80 bg-blue-50/20 p-6">
            <div>
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                External Buyer Portal
              </span>
              <h3 className="mt-3 text-lg font-bold text-zinc-900">Customer Portal</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
                Self-service organization portal: register your company, submit custom dataset requirements, monitor approval &amp; payment status, and securely download only your authorized datasets.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link href="/signup" className="exec-btn-primary inline-flex items-center gap-1.5">
                Sign Up Now <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link href="/login" className="exec-btn-secondary">
                Customer Sign In
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="border-t border-zinc-200/80 bg-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-4 lg:col-span-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-blue-600">Contact Us</div>
            <h2 className="text-2xl font-bold tracking-tight text-zinc-900">
              Need a custom dataset or enterprise onboarding?
            </h2>
            <p className="text-xs leading-relaxed text-zinc-600">
              Reach out to our team for bespoke hiring cohorts, campus placement rosters, or dedicated API access—or create a Customer account directly to submit requests in the portal.
            </p>
            <div className="space-y-3 pt-2 text-xs text-zinc-600">
              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-blue-600" />
                <span>support@dataintel.local</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-blue-600" />
                <span>+91 80 4120 8800 (Mon–Fri, 9:00 AM – 6:30 PM IST)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 text-blue-600" />
                <span>Hyderabad &amp; Bengaluru, India</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form onSubmit={handleContactSubmit} className="exec-card space-y-3.5 p-6">
              <div className="text-sm font-semibold text-zinc-900">Send an Inquiry</div>
              {contactSubmitted && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                  Thank you! Your inquiry has been noted. For faster dataset scoping, you can also sign up for a Customer account directly.
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">Full Name</label>
                  <input
                    required
                    placeholder="Priya Sharma"
                    value={contactForm.name}
                    onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                    className="exec-input w-full"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">Organization</label>
                  <input
                    required
                    placeholder="Acme Talent Solutions"
                    value={contactForm.organization}
                    onChange={(e) => setContactForm({ ...contactForm, organization: e.target.value })}
                    className="exec-input w-full"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">Work Email</label>
                <input
                  required
                  type="email"
                  placeholder="name@company.com"
                  value={contactForm.email}
                  onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                  className="exec-input w-full"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">Dataset Requirement or Question</label>
                <textarea
                  required
                  rows={3}
                  placeholder="Tell us about the student branches, HR regions, or custom domain datasets you need..."
                  value={contactForm.message}
                  onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                  className="exec-input w-full"
                />
              </div>
              <div className="flex justify-end">
                <button type="submit" className="exec-btn-primary inline-flex items-center gap-1.5">
                  <Send className="h-3.5 w-3.5" /> Send Message
                </button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Footer Section */}
      <footer className="border-t border-zinc-200/80 bg-zinc-50">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 to-indigo-600 text-white">
                  <Database className="h-3.5 w-3.5" />
                </div>
                <span className="text-sm font-bold text-zinc-900">DataIntel</span>
              </div>
              <p className="text-xs leading-relaxed text-zinc-500">
                Centralized Data Intelligence, Management &amp; Controlled Distribution Platform.
              </p>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-900">Platform</div>
              <ul className="mt-3 space-y-2 text-xs text-zinc-600">
                <li><a href="#platform" className="hover:text-zinc-950">Capabilities</a></li>
                <li><a href="#workflow" className="hover:text-zinc-950">4-Stage Pipeline</a></li>
                <li><a href="#roles" className="hover:text-zinc-950">Admin &amp; Customer Portals</a></li>
              </ul>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-900">Databases</div>
              <ul className="mt-3 space-y-2 text-xs text-zinc-600">
                <li>Student &amp; College Registry</li>
                <li>HR &amp; Talent Acquisition</li>
                <li>Companies &amp; Job Openings</li>
                <li>Extensible Custom Domains</li>
              </ul>
            </div>

            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-zinc-900">Access</div>
              <ul className="mt-3 space-y-2 text-xs text-zinc-600">
                <li><Link href="/login" className="font-medium text-blue-600 hover:text-blue-700">Sign In</Link></li>
                <li><Link href="/signup" className="font-medium text-blue-600 hover:text-blue-700">Sign Up (Customer)</Link></li>
                <li><a href="#contact" className="hover:text-zinc-950">Contact Support</a></li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-zinc-200/80 pt-6 text-xs text-zinc-500">
            <div>© {new Date().getFullYear()} DataIntel Platform. All rights reserved.</div>
            <div>PostgreSQL 18 • Prisma ORM • Row-Level Security • Audit Traceability</div>
          </div>
        </div>
      </footer>
    </div>
  );
}
