import { Link } from 'react-router-dom';
import { FileSearch, Lock, ShieldCheck } from 'lucide-react';
import { AppShell } from '../components/AppShell';

export function AboutPage() {
  return (
    <AppShell
      title="About VerifyMe"
      subtitle="Transparent digital credential verification and privacy standards."
      showBack
      backTo="/more"
    >
      <div className="max-w-4xl space-y-8">

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-6">
            <ShieldCheck className="w-5 h-5 text-[#2563EB] mb-3" />
            <h2 className="text-base font-semibold text-[#172033] mb-2">Record-First Trust</h2>
            <p className="text-sm text-[#64748B] leading-relaxed">
              A certificate only receives VERIFIED status when matched to an authenticated, active record issued on VerifyMe.
            </p>
          </div>
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-6">
            <FileSearch className="w-5 h-5 text-[#2563EB] mb-3" />
            <h2 className="text-base font-semibold text-[#172033] mb-2">Honest OCR Reporting</h2>
            <p className="text-sm text-[#64748B] leading-relaxed">
              Document uploads extract text for comparison without treating visual analysis alone as proof of authenticity or labeling unknown files fake.
            </p>
          </div>
          <div className="bg-white border border-[#E5E7EB] rounded-xl p-6">
            <Lock className="w-5 h-5 text-[#2563EB] mb-3" />
            <h2 className="text-base font-semibold text-[#172033] mb-2">Privacy by Design</h2>
            <p className="text-sm text-[#64748B] leading-relaxed">
              Private emails, passwords, and internal account fields are isolated from public verification pages.
            </p>
          </div>
        </div>

        <section className="bg-white border border-[#E5E7EB] rounded-2xl p-8 space-y-4">
          <h2 className="text-xl font-bold text-[#172033]">Important Verification Standards</h2>
          <p className="text-sm text-[#64748B] leading-relaxed">
            VerifyMe clearly distinguishes individual issuers from organizations. Only organizations reviewed and approved by platform administrators carry a Verified Organization badge. Issuing a certificate on VerifyMe confirms platform issuance history and payload integrity—it does not automatically establish government accreditation, degree-granting authority, or official regulatory licensing.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              to="/verify"
              className="px-5 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg transition-colors"
            >
              Verify a Certificate
            </Link>
            <Link
              to="/register"
              className="px-5 py-2.5 bg-white hover:bg-[#F7F8FA] text-[#172033] border border-[#E5E7EB] text-sm font-semibold rounded-lg transition-colors"
            >
              Create Account
            </Link>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
