import { AlertCircle, CheckCircle2, Clock, HelpCircle, ShieldOff } from 'lucide-react';
import type { VerificationResultStatus } from '../types/verifyme';

export function StatusLabel({
  status,
  size = 'sm',
}: {
  status: VerificationResultStatus | 'active' | 'revoked' | 'expired' | 'verified' | 'pending' | 'unverified' | 'rejected';
  size?: 'sm' | 'lg';
}) {
  const normalized = status.toUpperCase();
  const iconCls = size === 'lg' ? 'w-5 h-5' : 'w-3.5 h-3.5';
  const textCls = size === 'lg' ? 'text-base font-bold' : 'text-xs font-semibold';

  if (normalized === 'VERIFIED' || normalized === 'ACTIVE') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-[#16A34A] whitespace-nowrap shrink-0 ${textCls}`}>
        <CheckCircle2 className={iconCls} aria-hidden="true" />
        {normalized === 'ACTIVE' ? 'Verified' : 'VERIFIED'}
      </span>
    );
  }
  if (normalized === 'REVOKED') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-[#DC2626] whitespace-nowrap shrink-0 ${textCls}`}>
        <ShieldOff className={iconCls} aria-hidden="true" />
        REVOKED
      </span>
    );
  }
  if (normalized === 'EXPIRED') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-[#D97706] whitespace-nowrap shrink-0 ${textCls}`}>
        <Clock className={iconCls} aria-hidden="true" />
        EXPIRED
      </span>
    );
  }
  if (normalized === 'PENDING') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-[#D97706] whitespace-nowrap shrink-0 ${textCls}`}>
        <Clock className={iconCls} aria-hidden="true" />
        Pending Review
      </span>
    );
  }
  if (normalized === 'REJECTED') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-[#DC2626] whitespace-nowrap shrink-0 ${textCls}`}>
        <AlertCircle className={iconCls} aria-hidden="true" />
        Rejected
      </span>
    );
  }
  if (normalized === 'NOT_FOUND') {
    return (
      <span className={`inline-flex items-center gap-1.5 text-[#64748B] whitespace-nowrap shrink-0 ${textCls}`}>
        <HelpCircle className={iconCls} aria-hidden="true" />
        NOT FOUND
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1.5 text-[#D97706] whitespace-nowrap shrink-0 ${textCls}`}>
      <AlertCircle className={iconCls} aria-hidden="true" />
      UNVERIFIED
    </span>
  );
}
