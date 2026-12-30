import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, ImagePlus, ShieldCheck, Users } from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { StatusLabel } from '../components/StatusLabel';
import { useAuth } from '../context/AuthContext';
import { compressImageToDataUrl, getFriendlyErrorMessage } from '../lib/api';
import {
  applyForOrganizationVerification,
  createOrganization,
  listIssuedCertificates,
  listOrgMembers,
  listUserOrganizations,
} from '../lib/firestoreService';
import type {
  CertificateRecord,
  OrganizationMemberRecord,
  OrganizationRecord,
} from '../types/verifyme';

export function OrganizationPage() {
  const { user, profile } = useAuth();
  const [orgs, setOrgs] = useState<OrganizationRecord[]>([]);
  const [membersByOrg, setMembersByOrg] = useState<Record<string, OrganizationMemberRecord[]>>({});
  const [issuedCerts, setIssuedCerts] = useState<CertificateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [name, setName] = useState('');
  const [website, setWebsite] = useState('');
  const [description, setDescription] = useState('');
  const [logoDataUrl, setLogoDataUrl] = useState('');
  const [creating, setCreating] = useState(false);

  const [applyOrgId, setApplyOrgId] = useState('');
  const [applyNote, setApplyNote] = useState('');
  const [applying, setApplying] = useState(false);

  async function load(uid: string) {
    setLoading(true);
    setError('');
    try {
      const [orgList, certs] = await Promise.all([
        listUserOrganizations(uid),
        listIssuedCertificates(uid),
      ]);
      setOrgs(orgList);
      setIssuedCerts(certs);
      const memberEntries = await Promise.all(
        orgList.map(async (o) => {
          try {
            return [o.orgId, await listOrgMembers(o.orgId)] as const;
          } catch {
            return [o.orgId, []] as const;
          }
        })
      );
      setMembersByOrg(Object.fromEntries(memberEntries));
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to load organizations.'));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (user?.uid) void load(user.uid);
  }, [user?.uid]);

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
      setError('Please upload a PNG, JPG, or WebP logo image.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('Logo image must be smaller than 4 MB.');
      return;
    }
    try {
      const data = await compressImageToDataUrl(file, 320);
      setLogoDataUrl(data);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not process logo.'));
    }
  }

  async function handleCreateOrg(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) return;
    if (name.trim().length < 2) {
      setError('Please enter an organization name.');
      return;
    }
    setCreating(true);
    setError('');
    setSuccess('');
    try {
      await createOrganization(profile, { name, website, description, logoDataUrl });
      setName('');
      setWebsite('');
      setDescription('');
      setLogoDataUrl('');
      setSuccess('Organization profile created. You can now apply for a Verified Organization badge.');
      await load(profile.uid);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to create organization.'));
    } finally {
      setCreating(false);
    }
  }

  async function handleApplyVerification(e: React.FormEvent) {
    e.preventDefault();
    if (!applyOrgId || !user) return;
    setApplying(true);
    setError('');
    setSuccess('');
    try {
      await applyForOrganizationVerification(applyOrgId, applyNote);
      setApplyOrgId('');
      setApplyNote('');
      setSuccess('Verification application submitted for administrator review.');
      await load(user.uid);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Could not submit application.'));
    } finally {
      setApplying(false);
    }
  }

  return (
    <DashboardLayout
      title="Organization"
      subtitle="Register an issuing organization, upload your emblem, manage team roles, and apply for administrator verification."
    >
      {error && (
        <div className="mb-5 p-3.5 rounded-xl bg-[#DC2626]/8 border border-[#DC2626]/20 text-sm text-[#DC2626]">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-5 p-3.5 rounded-xl bg-[#16A34A]/8 border border-[#16A34A]/20 text-sm text-[#16A34A]">
          {success}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Existing Organizations */}
        <div className="lg:col-span-7 space-y-5">
          <h2 className="text-base font-bold text-[#172033]">Your Organizations</h2>

          {loading ? (
            <div className="h-40 bg-white border border-[#E5E7EB] rounded-2xl animate-pulse" />
          ) : orgs.length === 0 ? (
            <div className="bg-white border border-[#E5E7EB] rounded-2xl p-10 text-center">
              <Building2 className="w-8 h-8 text-[#94A3B8] mx-auto mb-3" />
              <p className="text-sm font-semibold text-[#172033] mb-1">No organizations registered yet</p>
              <p className="text-xs text-[#64748B]">
                Create an organization profile on the right to issue branded certificates and apply for verification.
              </p>
            </div>
          ) : (
            orgs.map((org) => {
              const members = membersByOrg[org.orgId] || [];
              const orgCertCount = issuedCerts.filter((c) => c.organizationId === org.orgId).length;
              return (
                <div key={org.orgId} className="bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      {org.logoDataUrl ? (
                        <img
                          src={org.logoDataUrl}
                          alt={`${org.name} logo`}
                          className="w-12 h-12 rounded-xl object-contain border border-[#E5E7EB] bg-white p-1 shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-[#2563EB]/10 text-[#2563EB] flex items-center justify-center shrink-0">
                          <Building2 className="w-6 h-6" />
                        </div>
                      )}
                      <div>
                        <h3 className="text-lg font-bold text-[#172033]">{org.name}</h3>
                        <p className="text-xs text-[#64748B] mt-0.5">
                          {org.website || 'No website provided'} · <span className="font-mono tabular-nums">{orgCertCount} issued</span>
                        </p>
                      </div>
                    </div>

                    {org.verificationStatus === 'verified' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16A34A] whitespace-nowrap">
                        <ShieldCheck className="w-4 h-4" />
                        Verified Organization
                      </span>
                    ) : (
                      <StatusLabel status={org.verificationStatus} />
                    )}
                  </div>

                  {org.description && (
                    <p className="text-sm text-[#64748B] leading-relaxed">{org.description}</p>
                  )}

                  {/* Team Members */}
                  <div className="pt-4 border-t border-[#E5E7EB]">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#172033] mb-2">
                      <Users className="w-3.5 h-3.5 text-[#64748B]" />
                      Team Members ({members.length})
                    </div>
                    <ul className="space-y-1.5 text-xs text-[#64748B]">
                      {members.map((m) => (
                        <li key={m.userId} className="flex items-center justify-between gap-2">
                          <span className="text-[#172033] font-medium">{m.displayName}</span>
                          <span className="capitalize">{m.role}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Verification Application CTA */}
                  <div className="pt-4 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-3">
                    <Link
                      to="/dashboard/create"
                      className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
                    >
                      Issue Certificate Under {org.name}
                    </Link>
                    {(org.verificationStatus === 'unverified' || org.verificationStatus === 'rejected') && (
                      <button
                        type="button"
                        onClick={() => setApplyOrgId(org.orgId)}
                        className="px-3.5 py-1.5 text-xs font-semibold bg-[#172033] hover:bg-[#1E293B] text-white rounded-lg"
                      >
                        Apply for Verification Badge
                      </button>
                    )}
                  </div>

                  {applyOrgId === org.orgId && (
                    <form onSubmit={handleApplyVerification} className="pt-4 border-t border-[#E5E7EB] space-y-3">
                      <label className="block text-xs font-medium text-[#172033]">
                        Verification Application Details
                      </label>
                      <textarea
                        rows={3}
                        required
                        value={applyNote}
                        onChange={(e) => setApplyNote(e.target.value)}
                        placeholder="Provide your official domain, registration reference, or program details for admin review..."
                        className="w-full px-3.5 py-2 border border-[#E5E7EB] rounded-lg text-sm"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setApplyOrgId('')}
                          className="px-3 py-1.5 text-xs border border-[#E5E7EB] rounded-lg"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={applying}
                          className="px-4 py-1.5 text-xs font-semibold bg-[#2563EB] text-white rounded-lg disabled:opacity-60"
                        >
                          {applying ? 'Submitting...' : 'Submit Application'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Create Organization Form */}
        <div className="lg:col-span-5 bg-white border border-[#E5E7EB] rounded-2xl p-6">
          <h2 className="text-base font-bold text-[#172033] mb-1">Register Organization</h2>
          <p className="text-xs text-[#64748B] mb-5">
            New organizations start as unverified until reviewed and approved by a VerifyMe administrator.
          </p>
          <form onSubmit={handleCreateOrg} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Organization Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Northstar Academy"
                className="w-full px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Official Website</label>
              <input
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://example.org"
                className="w-full px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Description</label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your training academy, school, or company..."
                className="w-full px-3.5 py-2.5 bg-white border border-[#E5E7EB] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25"
              />
            </div>
            <div>
              <label className="flex items-center justify-center gap-2 px-3 py-2.5 bg-[#F7F8FA] hover:bg-[#EEF2F6] border border-dashed border-[#CBD5E1] rounded-lg text-xs font-medium text-[#172033] cursor-pointer">
                <ImagePlus className="w-4 h-4 text-[#2563EB]" />
                <span>{logoDataUrl ? 'Replace Organization Logo' : 'Upload Organization Logo'}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(e) => void handleLogoUpload(e)}
                  className="hidden"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={creating}
              className="w-full py-2.5 px-4 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60"
            >
              {creating ? 'Creating...' : 'Create Organization'}
            </button>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
}
