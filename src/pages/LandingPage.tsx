import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  FileCheck2,
  FileText,
  Lock,
  QrCode,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { Footer } from '../components/Footer';
import { CERTIFICATE_TEMPLATES } from '../lib/certificateRenderer';

const HERO_IMG = '/src/assets/images/hero_verifyme_certificate_1798459809124.jpg';
const SCAN_IMG = '/src/assets/images/feature_verification_scan_1798459810425.jpg';
const ORG_IMG = '/src/assets/images/feature_organization_desk_1798459810981.jpg';

const FAQS = [
  {
    q: 'How does VerifyMe determine if a certificate is VERIFIED?',
    a: 'A certificate receives VERIFIED status only when its certificate ID and details match an authentic, non-revoked, non-expired issuance record in the trusted VerifyMe database and its cryptographic payload digest matches. Visual or OCR document analysis alone never grants VERIFIED status.',
  },
  {
    q: 'What happens if I upload a certificate that was not issued on VerifyMe?',
    a: 'VerifyMe extracts visible text and metadata using OCR, checks for any embedded QR code, and compares the fields against our issuance records. If no trusted record matches, the certificate is clearly labeled NOT FOUND or UNVERIFIED rather than automatically declared fake.',
  },
  {
    q: 'Are certificates created on VerifyMe officially accredited by governments?',
    a: 'No. VerifyMe verifies that a specific individual or organization issued a digital record on the platform. Only organizations reviewed and approved by platform administrators receive a Verified Organization badge, and VerifyMe never implies government accreditation.',
  },
  {
    q: 'Can an issuer modify a certificate after issuing it?',
    a: 'Issued certificates cannot be silently altered. Every certificate stores a cryptographic SHA-256 digest and HMAC signature. If an issuer revokes a certificate, the revocation reason and timestamp are appended to its immutable revision history.',
  },
  {
    q: 'How do QR codes work on printed PDF certificates?',
    a: 'Every generated PDF includes a crisp, high-contrast QR code linking directly to its public verification page (for example, /verify/VM-2026-XXXXXX). Anyone can scan it with a phone camera without creating an account.',
  },
];

function SafeImage({
  src,
  alt,
  className,
  fallbackIcon,
  fallbackLabel,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackIcon: React.ReactNode;
  fallbackLabel: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className={`w-full h-full flex flex-col items-center justify-center bg-[#EEF2F6] text-[#64748B] p-8 ${className}`}>
        <div className="mb-3 text-[#2563EB]">{fallbackIcon}</div>
        <span className="text-sm font-medium text-[#172033]">{fallbackLabel}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export function LandingPage() {
  const navigate = useNavigate();
  const [quickId, setQuickId] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [selectedTemplate, setSelectedTemplate] = useState(CERTIFICATE_TEMPLATES[0]);

  function handleQuickVerify(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = quickId.trim();
    if (!cleaned) {
      navigate('/verify');
      return;
    }
    navigate(`/verify/${encodeURIComponent(cleaned)}`);
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#172033] flex flex-col">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-20 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-sm font-semibold text-[#2563EB]">Create. Verify. Trust.</p>
              <h1 className="font-display font-bold text-[#172033] tracking-tight leading-[1.08] text-[clamp(2.4rem,4.4vw,3.75rem)]">
                Your Certificates. Verified. Trusted.
              </h1>
              <p className="text-base sm:text-lg text-[#64748B] leading-relaxed max-w-xl">
                Create beautiful digital certificates, verify their authenticity, and share your achievements with confidence.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/verify"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg transition-colors duration-150 whitespace-nowrap"
                >
                  Verify a Certificate
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/dashboard/create"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-white hover:bg-[#F1F5F9] text-[#172033] border border-[#E5E7EB] text-sm font-semibold rounded-lg transition-colors duration-150 whitespace-nowrap"
                >
                  Create Certificate
                </Link>
              </div>

              <div className="pt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#64748B]">
                <span>Unique QR verification</span>
                <span aria-hidden="true">·</span>
                <span>Print-ready PDF export</span>
                <span aria-hidden="true">·</span>
                <span>Cryptographic record digests</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden border border-[#E5E7EB] bg-white shadow-sm">
                <SafeImage
                  src={HERO_IMG}
                  alt="Digital certificate displaying a blue verification shield emblem, embossed seal, and scannable QR code"
                  className="w-full h-full object-cover"
                  fallbackIcon={<ShieldCheck className="w-12 h-12" />}
                  fallbackLabel="VerifyMe Digital Certificate"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 1. How VerifyMe Works */}
        <section className="bg-white border-y border-[#E5E7EB]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
            <div className="max-w-2xl mb-12">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172033] mb-3">
                How VerifyMe Works
              </h2>
              <p className="text-base text-[#64748B]">
                A straightforward workflow from issuance to independent verification, designed for clarity on first use.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
              <div className="border-t border-[#E5E7EB] pt-6">
                <p className="font-mono text-xs text-[#2563EB] mb-3 tabular-nums">01.</p>
                <h3 className="text-lg font-semibold text-[#172033] mb-2">Create &amp; Sign</h3>
                <p className="text-sm text-[#64748B] leading-relaxed">
                  Enter recipient details, select a refined template, attach your logo or signature, and issue a certificate stamped with a unique ID and cryptographic digest.
                </p>
              </div>
              <div className="border-t border-[#E5E7EB] pt-6">
                <p className="font-mono text-xs text-[#2563EB] mb-3 tabular-nums">02.</p>
                <h3 className="text-lg font-semibold text-[#172033] mb-2">Issue with QR Code</h3>
                <p className="text-sm text-[#64748B] leading-relaxed">
                  VerifyMe generates a scannable QR code linked to a dedicated public verification page and exports a crisp, print-ready A4 PDF document.
                </p>
              </div>
              <div className="border-t border-[#E5E7EB] pt-6">
                <p className="font-mono text-xs text-[#2563EB] mb-3 tabular-nums">03.</p>
                <h3 className="text-lg font-semibold text-[#172033] mb-2">Verify Anywhere</h3>
                <p className="text-sm text-[#64748B] leading-relaxed">
                  Employers, educators, or recipients scan the QR code, enter the ID, or upload a certificate file to compare extracted details against trusted issuance records.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Certificate Verification Spotlight */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
            <div className="lg:col-span-6">
              <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-[#E5E7EB] bg-white">
                <SafeImage
                  src={SCAN_IMG}
                  alt="Scanning a printed certificate QR code with a smartphone verification reticle"
                  className="w-full h-full object-cover"
                  fallbackIcon={<QrCode className="w-12 h-12" />}
                  fallbackLabel="QR & Document Verification"
                />
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172033] mb-3">
                  Instant Certificate Verification
                </h2>
                <p className="text-base text-[#64748B] leading-relaxed">
                  Upload a JPG, PNG, or PDF for automated OCR text extraction and record matching, scan a QR code with your camera, or look up any certificate ID directly.
                </p>
              </div>

              <form onSubmit={handleQuickVerify} className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={quickId}
                    onChange={(e) => setQuickId(e.target.value)}
                    placeholder="Enter certificate ID (e.g. VM-2026-XXXXXX)"
                    className="w-full pl-10 pr-4 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm text-[#172033] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB] font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Check Record
                </button>
              </form>

              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-[#E5E7EB] text-xs">
                <div>
                  <span className="font-semibold text-[#16A34A]">VERIFIED</span>
                  <p className="text-[#64748B] mt-0.5">Matches an active trusted record.</p>
                </div>
                <div>
                  <span className="font-semibold text-[#DC2626]">REVOKED</span>
                  <p className="text-[#64748B] mt-0.5">Withdrawn by its issuer with logged reason.</p>
                </div>
                <div>
                  <span className="font-semibold text-[#D97706]">EXPIRED</span>
                  <p className="text-[#64748B] mt-0.5">Passed its recorded expiration date.</p>
                </div>
                <div>
                  <span className="font-semibold text-[#64748B]">UNVERIFIED / NOT FOUND</span>
                  <p className="text-[#64748B] mt-0.5">No trusted record confirms authenticity.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Certificate Creation & Templates Showcase */}
        <section className="bg-white border-y border-[#E5E7EB]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
              <div className="max-w-2xl">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172033] mb-3">
                  Five Designed Templates. Ready to Issue.
                </h2>
                <p className="text-base text-[#64748B]">
                  Customize accent colors, typography, logos, and digital signatures with a live print-grade preview before generating your PDF.
                </p>
              </div>
              <Link
                to="/dashboard/create"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap shrink-0"
              >
                Open Certificate Builder
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-4 space-y-1">
                {CERTIFICATE_TEMPLATES.map((tpl) => {
                  const active = tpl.id === selectedTemplate.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => setSelectedTemplate(tpl)}
                      className={`w-full text-left px-4 py-3.5 rounded-xl transition-colors border ${
                        active
                          ? 'bg-[#F7F8FA] border-[#2563EB]/40 text-[#172033]'
                          : 'bg-transparent border-transparent hover:bg-[#F7F8FA] text-[#64748B]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-semibold text-[#172033]">{tpl.name}</span>
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0"
                          style={{ backgroundColor: tpl.previewAccent }}
                          aria-hidden="true"
                        />
                      </div>
                      <p className="text-xs text-[#64748B] mt-1 leading-relaxed">{tpl.description}</p>
                    </button>
                  );
                })}
              </div>

              <div className="lg:col-span-8">
                <div
                  className="aspect-[16/10] w-full rounded-2xl border border-[#E5E7EB] p-8 sm:p-12 flex flex-col justify-between transition-colors duration-200"
                  style={{
                    backgroundColor: selectedTemplate.previewBg,
                    color: selectedTemplate.id === 'elegant-dark' ? '#F8FAFC' : '#172033',
                  }}
                >
                  <div className="flex items-start justify-between gap-4 border-b pb-5" style={{ borderColor: selectedTemplate.id === 'elegant-dark' ? 'rgba(255,255,255,0.14)' : '#E5E7EB' }}>
                    <div>
                      <p
                        className="text-xs font-semibold tracking-wide"
                        style={{ color: selectedTemplate.previewAccent }}
                      >
                        VerifyMe · Sample Template
                      </p>
                      <h3 className={`mt-2 text-2xl sm:text-3xl font-bold ${selectedTemplate.id === 'classic-gold' || selectedTemplate.id === 'academic-style' ? 'font-serif' : 'font-display'}`}>
                        IT Course Completion
                      </h3>
                    </div>
                    <span className="font-mono text-xs opacity-65 tabular-nums whitespace-nowrap">
                      VM-2026-SAMPLE
                    </span>
                  </div>

                  <div className="py-6">
                    <p className="text-xs opacity-65 mb-1.5">This certifies that</p>
                    <p className={`text-3xl sm:text-4xl font-bold tracking-tight ${selectedTemplate.id === 'classic-gold' || selectedTemplate.id === 'academic-style' ? 'font-serif' : 'font-display'}`}>
                      Elena Rostova
                    </p>
                    <p className="text-sm opacity-75 mt-3 max-w-xl leading-relaxed">
                      Successfully completed an IT course and demonstrated knowledge of HTML, CSS, and JavaScript.
                    </p>
                  </div>

                  <div className="flex items-end justify-between gap-4 pt-5 border-t" style={{ borderColor: selectedTemplate.id === 'elegant-dark' ? 'rgba(255,255,255,0.14)' : '#E5E7EB' }}>
                    <div>
                      <p className="font-serif italic text-lg">Northstar Academy</p>
                      <p className="text-xs opacity-65 mt-0.5">Issued May 14, 2026 · {selectedTemplate.name}</p>
                    </div>
                    <div
                      className="w-14 h-14 rounded-lg border flex items-center justify-center bg-white text-[#172033]"
                      style={{ borderColor: '#E5E7EB' }}
                    >
                      <QrCode className="w-9 h-9" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. Features Grid */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="max-w-2xl mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172033] mb-3">
              Engineered for Verifiable Trust
            </h2>
            <p className="text-base text-[#64748B]">
              Every layer of VerifyMe separates unverified visual uploads from cryptographically tracked issuance records.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                icon: <FileCheck2 className="w-5 h-5 text-[#2563EB]" />,
                title: 'OCR Field Extraction',
                body: 'Parse names, titles, issuers, dates, and IDs from uploaded JPG, PNG, and PDF files and compare them side by side with trusted records.',
              },
              {
                icon: <Lock className="w-5 h-5 text-[#2563EB]" />,
                title: 'Cryptographic Signatures',
                body: 'Issued certificate payloads receive a server-computed SHA-256 digest and HMAC-SHA256 signature to detect unauthorized tampering.',
              },
              {
                icon: <FileText className="w-5 h-5 text-[#2563EB]" />,
                title: 'Immutable Revision History',
                body: 'Issued records cannot be silently edited. Revocations and status updates append timestamped entries preserved in audit history.',
              },
              {
                icon: <Users className="w-5 h-5 text-[#2563EB]" />,
                title: 'Verified Organizations',
                body: 'Institutions apply separately for review. Only admin-approved organizations display a verified organization badge on issued certificates.',
              },
            ].map((item) => (
              <div key={item.title} className="bg-white border border-[#E5E7EB] rounded-xl p-6">
                <div className="w-10 h-10 rounded-lg bg-[#2563EB]/10 flex items-center justify-center mb-4">
                  {item.icon}
                </div>
                <h3 className="text-base font-semibold text-[#172033] mb-2">{item.title}</h3>
                <p className="text-sm text-[#64748B] leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 5 & 6. For Individuals & For Organizations */}
        <section className="bg-white border-y border-[#E5E7EB]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172033] mb-3">
                    Built for Individuals and Organizations
                  </h2>
                  <p className="text-base text-[#64748B] leading-relaxed">
                    VerifyMe clearly distinguishes personal certificate issuers from platform-approved organizations so every verifier knows exactly who stands behind a credential.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6 border-t border-[#E5E7EB]">
                  <div>
                    <h3 className="text-base font-semibold text-[#172033] mb-2">For Individuals</h3>
                    <p className="text-sm text-[#64748B] leading-relaxed mb-3">
                      Store earned certificates in one place, share clean public verification links, control public visibility, and issue workshop or mentoring certificates.
                    </p>
                    <Link to="/register" className="text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8]">
                      Create Free Account
                    </Link>
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-[#172033] mb-2">For Organizations</h3>
                    <p className="text-sm text-[#64748B] leading-relaxed mb-3">
                      Create an organization profile, upload your emblem, apply for verification approval, manage issuing roles, and track verification activity.
                    </p>
                    <Link to="/dashboard/organization" className="text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8]">
                      Set Up Organization
                    </Link>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-[#E5E7EB] bg-[#F7F8FA]">
                  <SafeImage
                    src={ORG_IMG}
                    alt="Minimalist sunlit organization office desk with credential folio and laptop"
                    className="w-full h-full object-cover"
                    fallbackIcon={<Users className="w-12 h-12" />}
                    fallbackLabel="VerifyMe for Organizations"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 7. Pricing Preview */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172033] mb-2">
                Simple, Transparent Plans
              </h2>
              <p className="text-base text-[#64748B]">
                Start free with essential creation and verification. Upgrade as your issuing volume grows.
              </p>
            </div>
            <Link to="/pricing" className="text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8] whitespace-nowrap">
              View Full Comparison
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { name: 'Free', price: '$0', cadence: 'per month', desc: 'For individuals getting started.', highlights: ['Up to 10 certificates / month', 'Basic QR & ID verification', 'Standard templates'] },
              { name: 'Pro', price: '$19', cadence: 'per month', desc: 'For educators and independent issuers.', highlights: ['Up to 250 certificates / month', 'All 5 certificate templates', 'Full revision & export tools'], featured: true },
              { name: 'Business', price: '$79', cadence: 'per month', desc: 'For growing academies and teams.', highlights: ['Organization dashboard', 'Team member roles', 'Bulk issuance & analytics'] },
              { name: 'Enterprise', price: 'Custom', cadence: 'tailored', desc: 'For universities and large institutions.', highlights: ['API access & webhooks', 'Custom branding options', 'Dedicated onboarding'] },
            ].map((plan) => (
              <div
                key={plan.name}
                className={`rounded-xl p-6 flex flex-col justify-between bg-white border ${
                  plan.featured ? 'border-[#2563EB] ring-1 ring-[#2563EB]/20' : 'border-[#E5E7EB]'
                }`}
              >
                <div>
                  <h3 className="text-base font-semibold text-[#172033]">{plan.name}</h3>
                  <p className="text-xs text-[#64748B] mt-1">{plan.desc}</p>
                  <div className="mt-5 mb-5 flex items-baseline gap-1.5">
                    <span className="text-3xl font-bold text-[#172033] tabular-nums">{plan.price}</span>
                    <span className="text-xs text-[#64748B]">{plan.cadence}</span>
                  </div>
                  <ul className="space-y-2.5 text-sm text-[#64748B]">
                    {plan.highlights.map((h) => (
                      <li key={h} className="leading-snug">{h}</li>
                    ))}
                  </ul>
                </div>
                <Link
                  to={plan.name === 'Free' ? '/register' : '/pricing'}
                  className={`mt-6 w-full text-center py-2.5 px-4 rounded-lg text-sm font-medium transition-colors ${
                    plan.featured
                      ? 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                      : 'bg-[#F7F8FA] hover:bg-[#E5E7EB]/70 text-[#172033] border border-[#E5E7EB]'
                  }`}
                >
                  {plan.name === 'Free' ? 'Start Free' : 'Explore Plan'}
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* 8. Frequently Asked Questions */}
        <section className="bg-white border-t border-[#E5E7EB]">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#172033] mb-8 text-center">
              Frequently Asked Questions
            </h2>
            <div className="divide-y divide-[#E5E7EB] border-y border-[#E5E7EB]">
              {FAQS.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(open ? null : idx)}
                      aria-expanded={open}
                      className="w-full py-5 flex items-center justify-between gap-4 text-left"
                    >
                      <span className="text-sm sm:text-base font-semibold text-[#172033]">{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform duration-150 ${
                          open ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {open && (
                      <p className="pb-5 text-sm text-[#64748B] leading-relaxed">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
