import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { DashboardLayout } from '../components/DashboardLayout';
import { StatusLabel } from '../components/StatusLabel';
import { useAuth } from '../context/AuthContext';
import { getFriendlyErrorMessage } from '../lib/api';
import { listVerificationLogs } from '../lib/firestoreService';
import { formatDisplayDate, type VerificationLogRecord } from '../types/verifyme';

export function VerificationHistoryPage() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<VerificationLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user?.uid) return;
    setLoading(true);
    listVerificationLogs(user.uid)
      .then(setLogs)
      .catch((err) => setError(getFriendlyErrorMessage(err, 'Unable to load history.')))
      .finally(() => setLoading(false));
  }, [user?.uid]);

  return (
    <DashboardLayout
      title="Verification History"
      subtitle="Review every certificate ID lookup, QR scan, and OCR document check performed from your account."
      action={
        <Link
          to="/dashboard/verify"
          className="px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium rounded-lg whitespace-nowrap shrink-0"
        >
          New Verification
        </Link>
      }
    >
      {error && (
        <div className="mb-5 p-3.5 rounded-xl bg-[#DC2626]/8 border border-[#DC2626]/20 text-sm text-[#DC2626]">
          {error}
        </div>
      )}

      <div className="bg-white border border-[#E5E7EB] rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-12 bg-[#F7F8FA] rounded-lg animate-pulse" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-[#172033] mb-1">No verification checks recorded</p>
            <p className="text-xs text-[#64748B] mb-5">
              Run a certificate ID lookup, QR scan, or PDF upload check to build your audit trail.
            </p>
            <Link
              to="/dashboard/verify"
              className="inline-flex items-center px-4 py-2 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium rounded-lg"
            >
              Verify a Certificate
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F7F8FA] border-b border-[#E5E7EB]">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-[#64748B]">Certificate</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Method</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748B]">Result</th>
                  <th className="text-right px-5 py-3 text-xs font-semibold text-[#64748B]">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {logs.map((log) => (
                  <tr key={log.logId} className="hover:bg-[#F7F8FA]/60">
                    <td className="px-5 py-3.5">
                      {log.certId ? (
                        <Link
                          to={`/verify/${log.certId}`}
                          className="font-semibold text-[#172033] hover:text-[#2563EB]"
                        >
                          {log.certificateTitle || log.certId}
                        </Link>
                      ) : (
                        <span className="font-semibold text-[#172033]">
                          {log.certificateTitle || 'Uploaded Document'}
                        </span>
                      )}
                      <div className="text-xs text-[#64748B] font-mono mt-0.5 tabular-nums">
                        {log.certId || 'No ID'} · {log.recipientName || log.issuerName || log.notes}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B] whitespace-nowrap">
                      {log.method === 'document-ocr'
                        ? 'Document OCR'
                        : log.method === 'qr-scan'
                        ? 'Camera QR'
                        : log.method === 'qr-upload'
                        ? 'QR Upload'
                        : 'ID Lookup'}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <StatusLabel status={log.resultStatus} />
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs text-[#64748B] whitespace-nowrap tabular-nums">
                      {formatDisplayDate(log.createdAt)}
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
