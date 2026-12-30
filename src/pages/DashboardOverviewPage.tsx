import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Download, FilePlus2, Search, ShieldCheck } from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { StatusLabel } from '../components/StatusLabel';
import { useAuth } from '../context/AuthContext';
import {
  issueCertificate,
  listIssuedCertificates,
  listReceivedCertificates,
  listVerificationLogs,
} from '../lib/firestoreService';
import { getFriendlyErrorMessage } from '../lib/api';
import { downloadCertificatePdf } from '../lib/certificateRenderer';
import {
  formatDisplayDate,
  getEffectiveCertificateStatus,
  type CertificateRecord,
  type VerificationLogRecord,
} from '../types/verifyme';

export function DashboardOverviewPage() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();

  const [issued, setIssued] = useState<CertificateRecord[]>([]);
  const [received, setReceived] = useState<CertificateRecord[]>([]);
  const [logs, setLogs] = useState<VerificationLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [creatingDemo, setCreatingDemo] = useState(false);

  async function loadData(uid: string) {
    setLoading(true);
    setError('');
    try {
      const [iss, rec, vlogs] = await Promise.all([
        listIssuedCertificates(uid),
        listReceivedCertificates(uid),
        listVerificationLogs(uid),
      ]);
      setIssued(iss);
      setReceived(rec);
      setLogs(vlogs);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to load dashboard metrics.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user?.uid) {
      void loadData(user.uid);
    }
  }, [user?.uid]);

  const totalUnique = useMemo(() => {
    const map = new Map<string, CertificateRecord>();
    for (const c of [...issued, ...received]) map.set(c.certId, c);
    return Array.from(map.values());
  }, [issued, received]);

  const filteredRecent = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = issued.slice(0, 8);
    if (!q) return list;
    return issued.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.recipientFullName.toLowerCase().includes(q) ||
        c.certId.toLowerCase().includes(q)
    );
  }, [issued, search]);

  async function handleCreateDemoCertificate() {
    if (!user) return;
    setCreatingDemo(true);
    setError('');
    try {
      const cert = await issueCertificate(
        user.uid,
        {
          recipientFirstName: profile?.firstName || 'Elena',
          recipientLastName: profile?.lastName || 'Rostova',
          recipientEmail: user.email || '',
          title: 'IT Course Completion',
          subject: 'Information Technology',
          description:
            'Successfully completed an IT course and demonstrated knowledge of HTML, CSS, and JavaScript.',
          achievementDetails: 'Demo record generated to test VerifyMe QR codes, PDF export, and public verification.',
          issueDate: new Date().toISOString().slice(0, 10),
          expirationDate: '',
          issuerName: profile?.displayName || 'VerifyMe Demo Issuer',
          issuerType: 'individual',
          organizationId: '',
          organizationName: '',
          organizationVerified: false,
          logoDataUrl: '',
          signatureName: profile?.displayName || 'VerifyMe Demo Issuer',
          signatureDataUrl: '',
          templateId: 'professional-blue',
          primaryColor: '#2563EB',
          fontFamily: 'sans',
          showPublicDetails: true,
        },
        true
      );
      await loadData(user.uid);
      navigate(`/verify/${cert.certId}`);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not create demo certificate.'));
    } finally {
      setCreatingDemo(false);
    }
  }

  return (
    <DashboardLayout
      title="Overview"
      subtitle="Manage issued and received certificates, track verification activity, and issue new credentials."
      action={
        <Link
          to="/dashboard/create"
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <FilePlus2 className="w-4 h-4" />
          Create Certificate
        </Link>
      }
    >
      {error && (
        <div className="mb-6 p-3.5 rounded-xl bg-[#DC2626]/8 border border-[#DC2626]/20 text-sm text-[#DC2626]">
          {error}
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {[
          { label: 'Total Certificates', value: totalUnique.length },
          { label: 'Certificates Created', value: issued.length },
          { label: 'Certificates Received', value: received.length },
          { label: 'Verification Requests', value: logs.length },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-white border border-[#E5E7EB] rounded-xl p-5"
          >
            <p className="text-xs font-medium text-[#64748B]">{stat.label}</p>
            {loading ? (
              <div className="h-8 w-14 bg-[#F1F5F9] rounded mt-2 animate-pulse" />
            ) : (
              <p className="text-3xl font-bold text-[#172033] mt-2 tabular-nums">
                {stat.value}
              </p>
            )}
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="flex flex-wrap items-center gap-3 mb-8">
        <Link
          to="/dashboard/create"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-[#F1F5F9] border border-[#E5E7EB] text-[#172033] text-sm font-medium rounded-lg transition-colors"
        >
          <FilePlus2 className="w-4 h-4 text-[#2563EB]" />
          New Certificate
        </Link>
        <Link
          to="/dashboard/verify"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-[#F1F5F9] border border-[#E5E7EB] text-[#172033] text-sm font-medium rounded-lg transition-colors"
        >
          <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
          Verify Document or QR
        </Link>
        <button
          type="button"
          onClick={handleCreateDemoCertificate}
          disabled={creatingDemo}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-[#F1F5F9] border border-[#E5E7EB] text-[#64748B] text-sm font-medium rounded-lg transition-colors disabled:opacity-60"
        >
          {creatingDemo ? 'Creating Demo...' : 'Issue Sample Demo Certificate'}
        </button>
      </div>

      {/* Main Split: Recently Created Certificates + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-[#E5E7EB] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#172033]">Recently Created Certificates</h2>
            <div className="relative w-full sm:w-60">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, name, or ID"
                className="w-full pl-9 pr-3 py-1.5 bg-[#F7F8FA] border border-[#E5E7EB] rounded-lg text-xs text-[#172033] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
              />
            </div>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-12 bg-[#F7F8FA] rounded-lg animate-pulse" />
              ))}
            </div>
          ) : filteredRecent.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-[#172033] mb-1">No certificates issued yet</p>
              <p className="text-xs text-[#64748B] mb-5 max-w-sm mx-auto">
                Create your first digital certificate to generate a unique QR code, public verification page, and downloadable PDF.
              </p>
              <Link
                to="/dashboard/create"
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium rounded-lg"
              >
                Create First Certificate
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F7F8FA] border-b border-[#E5E7EB]">
                    <th className="text-left px-5 py-3 text-xs font-semibold text-[#64748B]">Certificate</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Recipient</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Status</th>
                    <th className="text-right px-5 py-3 text-xs font-semibold text-[#64748B]">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {filteredRecent.map((cert) => (
                    <tr key={cert.certId} className="hover:bg-[#F7F8FA]/70 transition-colors">
                      <td className="px-5 py-3.5">
                        <Link
                          to={`/verify/${cert.certId}`}
                          className="font-semibold text-[#172033] hover:text-[#2563EB]"
                        >
                          {cert.title}
                        </Link>
                        <div className="text-xs text-[#64748B] mt-0.5 font-mono tabular-nums">
                          {cert.certId} · {formatDisplayDate(cert.issueDate)}
                          {cert.isDemo ? ' · Demo' : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-[#172033] whitespace-nowrap">
                        {cert.recipientFullName}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusLabel status={getEffectiveCertificateStatus(cert)} />
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            void downloadCertificatePdf(cert).catch((err) =>
                              setError(getFriendlyErrorMessage(err, 'Unable to download PDF.'))
                            )
                          }
                          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8]"
                        >
                          <Download className="w-3.5 h-3.5" />
                          PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="lg:col-span-4 bg-white border border-[#E5E7EB] rounded-2xl flex flex-col">
          <div className="p-5 border-b border-[#E5E7EB] flex items-center justify-between">
            <h2 className="text-base font-bold text-[#172033]">Recent Activity</h2>
            <Link to="/dashboard/history" className="text-xs font-medium text-[#2563EB] hover:text-[#1D4ED8]">
              View All
            </Link>
          </div>
          <div className="p-5 flex-1">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-10 bg-[#F7F8FA] rounded-lg animate-pulse" />
                ))}
              </div>
            ) : logs.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-sm font-medium text-[#172033] mb-1">No verification checks yet</p>
                <p className="text-xs text-[#64748B] mb-4">
                  Scan a QR code, enter an ID, or upload a certificate to record checks here.
                </p>
                <Link
                  to="/dashboard/verify"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
                >
                  Open Verification Tool
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <ul className="divide-y divide-[#E5E7EB]">
                {logs.slice(0, 6).map((log) => (
                  <li key={log.logId} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#172033] truncate">
                        {log.certificateTitle || log.certId || 'Document Check'}
                      </span>
                      <StatusLabel status={log.resultStatus} />
                    </div>
                    <p className="text-xs text-[#64748B] mt-0.5 font-mono tabular-nums">
                      {log.certId || 'No ID'} · {log.method} · {formatDisplayDate(log.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
