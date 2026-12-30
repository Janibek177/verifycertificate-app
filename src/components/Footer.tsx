import { Link } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';

export function Footer() {
  return (
    <footer className="bg-white border-t border-[#E5E7EB] no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          <div className="md:col-span-1">
            <Link to="/" className="inline-block mb-3">
              <BrandLogo />
            </Link>
            <p className="text-sm font-medium text-[#172033] mb-2">Create. Verify. Trust.</p>
            <p className="text-xs text-[#64748B] leading-relaxed max-w-xs">
              Digital certificate issuance, cryptographic record integrity, and instant QR verification for individuals and organizations.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#172033] mb-3.5">Platform</h3>
            <ul className="space-y-2.5 text-sm text-[#64748B]">
              <li><Link to="/verify" className="hover:text-[#172033] transition-colors">Verify a Certificate</Link></li>
              <li><Link to="/dashboard/create" className="hover:text-[#172033] transition-colors">Create Certificate</Link></li>
              <li><Link to="/pricing" className="hover:text-[#172033] transition-colors">Pricing</Link></li>
              <li><Link to="/about" className="hover:text-[#172033] transition-colors">About VerifyMe</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#172033] mb-3.5">Account</h3>
            <ul className="space-y-2.5 text-sm text-[#64748B]">
              <li><Link to="/login" className="hover:text-[#172033] transition-colors">Log In</Link></li>
              <li><Link to="/register" className="hover:text-[#172033] transition-colors">Create Account</Link></li>
              <li><Link to="/dashboard" className="hover:text-[#172033] transition-colors">Dashboard</Link></li>
              <li><Link to="/dashboard/organization" className="hover:text-[#172033] transition-colors">For Organizations</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#172033] mb-3.5">Trust Notice</h3>
            <p className="text-xs text-[#64748B] leading-relaxed">
              VerifyMe confirms issuance against trusted database records. Certificates issued on VerifyMe do not automatically imply government accreditation or official state licensing.
            </p>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#E5E7EB] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#64748B]">
          <span>© {new Date().getFullYear()} VerifyMe. All rights reserved.</span>
          <div className="flex items-center gap-4">
            <Link to="/about" className="hover:text-[#172033] transition-colors">Verification Standards</Link>
            <span aria-hidden="true">·</span>
            <Link to="/pricing" className="hover:text-[#172033] transition-colors">Plans</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
