import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ShieldOff, XCircle } from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { StatusLabel } from '../components/StatusLabel';
import { useAuth } from '../context/AuthContext';
import { getFriendlyErrorMessage } from '../lib/api';
import {
  adminListAbuseReports,
  adminListAllCertificates,
  adminListAllOrganizations,
  adminListAllUsers,
  adminListAuditLogs,
  adminSetOrganizationStatus,
  adminUpdateAbuseReportStatus,
  revokeCertificate,
} from '../lib/firestoreService';
import {
  formatDisplayDate,
  getEffectiveCertificateStatus,
  type AbuseReportRecord,
  type AuditLogRecord,
  type CertificateRecord,
  type OrganizationRecord,
  type UserProfile,
} from '../types/verifyme';

type AdminTab = 'organizations' | 'certificates' | 'users' | 'reports' | 'audit';

export function AdminPanelPage() {
  const { user, profile, isAdmin } = useAuth();
  const [tab, setTab] = useState<AdminTab>('organizations');
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [orgs, setOrgs] = useState<OrganizationRecord[]>([]);
  const [certs, setCerts] = useState<CertificateRecord[]>([]);
  const [reports, setReports] = useState<AbuseReportRecord[]>([]);
  const [audits, setAudits] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadAll() {
    setLoading(true);
    setError('');
    try {
      const [u, o, c, r, a] = await Promise.all([
        adminListAllUsers(),
        adminListAllOrganizations(),
        adminListAllCertificates(),
        adminListAbuseReports(),
        adminListAuditLogs(),
      ]);
      setUsers(u);
      setOrgs(o);
      setCerts(c);
      setReports(r);
      setAudits(a);
    } catch (err) {
      setError(
        getFriendlyErrorMessage(
          err,
          'You do not have administrator permissions to view platform records.'
        )
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isAdmin) void loadAll();
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <DashboardLayout title="Admin Panel">
        <div className="bg-white border border-[#E5E7EB] rounded-2xl p-10 text-center max-w-lg mx-auto">
          <h2 className="text-lg font-bold text-[#172033] mb-2">Restricted Area</h2>
          <p className="text-sm text-[#64748B] mb-5">
            Only authorized VerifyMe platform administrators can access organization approvals, abuse reports, and audit logs.
          </p>
          <Link
            to="/dashboard"
            className="inline-flex px-4 py-2 bg-[#2563EB] text-white text-sm font-medium rounded-lg"
          >
            Back to Dashboard
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  const revokedCount = certs.filter((c) => c.status === 'revoked').length;
  const pendingOrgs = orgs.filter((o) => o.verificationStatus === 'pending').length;
  const openReports = reports.filter((r) => r.status === 'open').length;

  async function handleOrgStatus(orgId: string, status: OrganizationRecord['verificationStatus']) {
    if (!user) return;
    setError('');
    try {
      await adminSetOrganizationStatus(
        orgId,
        status,
        user.uid,
        profile?.displayName || 'Admin'
      );
      await loadAll();
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not update organization status.'));
    }
  }

  async function handleRevokeCert(cert: CertificateRecord) {
    if (!user) return;
    setError('');
    try {
      await revokeCertificate(
        cert,
        user.uid,
        profile?.displayName || 'Admin',
        'Revoked during platform administration review.'
      );
      await loadAll();
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not revoke certificate.'));
    }
  }

  async function handleReportStatus(reportId: string, status: AbuseReportRecord['status']) {
    setError('');
    try {
      await adminUpdateAbuseReportStatus(reportId, status);
      await loadAll();
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not update report status.'));
    }
  }

  return (
    <DashboardLayout
      title="Admin Panel"
      subtitle="Platform oversight for organization approvals, issued certificates, revocations, abuse reports, and audit logs."
    >
      {error && (
        <div className="mb-5 p-3.5 rounded-xl bg-[#DC2626]/8 border border-[#DC2626]/20 text-sm text-[#DC2626]">
          {error}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        {[
          { label: 'Users', value: users.length },
          { label: 'Organizations', value: orgs.length },
          { label: 'Pending Approvals', value: pendingOrgs },
          { label: 'Revoked Certs', value: revokedCount },
          { label: 'Open Reports', value: openReports },
        ].map((s) => (
          <div key={s.label} className="bg-white border border-[#E5E7EB] rounded-xl p-4">
            <p className="text-xs font-medium text-[#64748B]">{s.label}</p>
            <p className="text-2xl font-bold text-[#172033] mt-1 tabular-nums">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="mb-5 flex items-center gap-1 p-1 bg-white border border-[#E5E7EB] rounded-xl w-fit overflow-x-auto">
        {([
          ['organizations', 'Organizations'],
          ['certificates', 'Certificates'],
          ['users', 'Users'],
          ['reports', 'Abuse Reports'],
          ['audit', 'Audit Logs'],
        ] as [AdminTab, string][]).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === id ? 'bg-[#2563EB] text-white' : 'text-[#64748B] hover:text-[#172033]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 bg-[#F7F8FA] rounded-lg animate-pulse" />
            ))}
          </div>
        ) : tab === 'organizations' ? (
          orgs.length === 0 ? (
            <p className="p-10 text-center text-sm text-[#64748B]">No organizations registered yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F7F8FA] border-b border-[#E5E7EB]">
                    <th className="text-left px-5 py-3 text-xs font-semibold text-[#64748B]">Organization</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Application Note</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Status</th>
                    <th className="text-right px-5 py-3 text-xs font-semibold text-[#64748B]">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {orgs.map((o) => (
                    <tr key={o.orgId}>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#172033]">{o.name}</p>
                        <p className="text-xs text-[#64748B]">{o.website || o.orgId}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#64748B] max-w-xs truncate">
                        {o.applicationNote || '—'}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusLabel status={o.verificationStatus} />
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {o.verificationStatus !== 'verified' && (
                            <button
                              type="button"
                              onClick={() => void handleOrgStatus(o.orgId, 'verified')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#16A34A] border border-[#16A34A]/30 rounded-lg hover:bg-[#16A34A]/10"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Approve
                            </button>
                          )}
                          {o.verificationStatus !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => void handleOrgStatus(o.orgId, 'rejected')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#DC2626] border border-[#DC2626]/30 rounded-lg hover:bg-[#DC2626]/10"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              Reject
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : tab === 'certificates' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F7F8FA] border-b border-[#E5E7EB]">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-[#64748B]">Certificate</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Issuer</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Status</th>
                  <th className="text-right px-5 py-3 text-xs font-semibold text-[#64748B]">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {certs.map((c) => (
                  <tr key={c.certId}>
                    <td className="px-5 py-3.5">
                      <Link to={`/verify/${c.certId}`} className="font-semibold text-[#172033] hover:text-[#2563EB]">
                        {c.title}
                      </Link>
                      <p className="text-xs font-mono text-[#64748B] tabular-nums">
                        {c.certId} · {c.recipientFullName}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B]">
                      {c.organizationName || c.issuerName}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusLabel status={getEffectiveCertificateStatus(c)} />
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      {c.status === 'active' && (
                        <button
                          type="button"
                          onClick={() => void handleRevokeCert(c)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#DC2626] border border-[#DC2626]/30 rounded-lg hover:bg-[#DC2626]/10"
                        >
                          <ShieldOff className="w-3.5 h-3.5" />
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === 'users' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F7F8FA] border-b border-[#E5E7EB]">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-[#64748B]">Name</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Email</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Plan</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {users.map((u) => (
                  <tr key={u.uid}>
                    <td className="px-5 py-3.5 font-semibold text-[#172033]">{u.displayName}</td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B]">{u.email}</td>
                    <td className="px-4 py-3.5 text-xs text-[#172033] capitalize">{u.plan}</td>
                    <td className="px-4 py-3.5 text-xs text-[#172033] capitalize">{u.role}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === 'reports' ? (
          reports.length === 0 ? (
            <p className="p-10 text-center text-sm text-[#64748B]">No abuse reports submitted.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F7F8FA] border-b border-[#E5E7EB]">
                    <th className="text-left px-5 py-3 text-xs font-semibold text-[#64748B]">Certificate ID</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Reason</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Status</th>
                    <th className="text-right px-5 py-3 text-xs font-semibold text-[#64748B]">Update</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB]">
                  {reports.map((r) => (
                    <tr key={r.reportId}>
                      <td className="px-5 py-3.5 font-mono text-xs text-[#2563EB]">
                        <Link to={`/verify/${r.certId}`}>{r.certId}</Link>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#172033]">
                        {r.reason}
                        {r.details && <p className="text-[#64748B] mt-0.5">{r.details}</p>}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold capitalize text-[#172033]">
                        {r.status}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <select
                          value={r.status}
                          onChange={(e) =>
                            void handleReportStatus(r.reportId, e.target.value as AbuseReportRecord['status'])
                          }
                          className="px-2.5 py-1 border border-[#E5E7EB] rounded-lg text-xs"
                        >
                          <option value="open">Open</option>
                          <option value="reviewing">Reviewing</option>
                          <option value="resolved">Resolved</option>
                          <option value="dismissed">Dismissed</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F7F8FA] border-b border-[#E5E7EB]">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-[#64748B]">Action</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Summary</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Actor</th>
                  <th className="text-right px-5 py-3 text-xs font-semibold text-[#64748B]">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {audits.map((a) => (
                  <tr key={a.logId}>
                    <td className="px-5 py-3 text-xs font-mono text-[#172033] whitespace-nowrap">{a.action}</td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">{a.summary}</td>
                    <td className="px-4 py-3 text-xs text-[#172033] whitespace-nowrap">{a.actorName}</td>
                    <td className="px-5 py-3 text-right text-xs text-[#64748B] whitespace-nowrap tabular-nums">
                      {formatDisplayDate(a.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
