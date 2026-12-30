import { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { getFriendlyErrorMessage } from '../lib/api';
import { updateUserProfile } from '../lib/firestoreService';

export function ProfilePage() {
  const { user, profile, reloadProfile } = useAuth();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [bio, setBio] = useState('');
  const [publicProfile, setPublicProfile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (profile) {
      setFirstName(profile.firstName);
      setLastName(profile.lastName);
      setJobTitle(profile.jobTitle || '');
      setBio(profile.bio || '');
      setPublicProfile(Boolean(profile.publicProfile));
    }
  }, [profile]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setSaved(false);
    setError('');
    try {
      const displayName = `${firstName.trim()} ${lastName.trim()}`.trim() || 'User';
      await updateUserProfile(user.uid, {
        firstName,
        lastName,
        displayName,
        jobTitle,
        bio,
        publicProfile,
      });
      await reloadProfile();
      setSaved(true);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to save profile.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <DashboardLayout
      title="Profile"
      subtitle="Manage how your name and issuer information appear across VerifyMe."
    >
      <div className="max-w-2xl bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-8">
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-[#DC2626]/8 border border-[#DC2626]/20 text-xs text-[#DC2626]">
            {error}
          </div>
        )}
        {saved && (
          <div className="mb-4 p-3 rounded-lg bg-[#16A34A]/8 border border-[#16A34A]/20 text-xs text-[#16A34A] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            Profile updated successfully.
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">First Name</label>
              <input
                type="text"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-[#E5E7EB] rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#172033] mb-1.5">Last Name</label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-[#E5E7EB] rounded-lg text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1.5">Email Address (private)</label>
            <input
              type="email"
              disabled
              value={user?.email || ''}
              className="w-full px-3.5 py-2.5 bg-[#F7F8FA] border border-[#E5E7EB] rounded-lg text-sm text-[#64748B]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1.5">Role / Title</label>
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="Program Director"
              className="w-full px-3.5 py-2.5 border border-[#E5E7EB] rounded-lg text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#172033] mb-1.5">Short Bio</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Optional description of your credentials or issuing role..."
              className="w-full px-3.5 py-2.5 border border-[#E5E7EB] rounded-lg text-sm"
            />
          </div>

          <label className="flex items-start gap-2.5 pt-2 text-xs text-[#64748B] cursor-pointer">
            <input
              type="checkbox"
              checked={publicProfile}
              onChange={(e) => setPublicProfile(e.target.checked)}
              className="mt-0.5"
            />
            <span>Allow optional public profile visibility when sharing your verified certificates.</span>
          </label>

          <div className="pt-3">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold rounded-lg disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </DashboardLayout>
  );
}

export function SettingsPage() {
  const { user, emailVerified, sendVerification, requestPasswordReset, logout } = useAuth();
  const [message, setMessage] = useState('');

  async function handleSendVerify() {
    try {
      await sendVerification();
      setMessage('Verification email sent to your inbox.');
    } catch (err) {
      setMessage(getFriendlyErrorMessage(err, 'Unable to send email.'));
    }
  }

  async function handleResetPassword() {
    if (!user?.email) return;
    try {
      await requestPasswordReset(user.email);
      setMessage(`Password reset link sent to ${user.email}.`);
    } catch (err) {
      setMessage(getFriendlyErrorMessage(err, 'Unable to send reset email.'));
    }
  }

  return (
    <DashboardLayout
      title="Settings"
      subtitle="Review your account security and email verification status."
    >
      <div className="max-w-2xl space-y-6">
        {message && (
          <div className="p-3.5 rounded-xl bg-[#2563EB]/8 border border-[#2563EB]/20 text-sm text-[#172033]">
            {message}
          </div>
        )}

        <section className="bg-white border border-[#E5E7EB] rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-bold text-[#172033]">Account Security</h2>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 border-t border-[#E5E7EB]">
            <div>
              <p className="text-sm font-medium text-[#172033]">Email Verification</p>
              <p className="text-xs text-[#64748B]">
                {emailVerified ? `${user?.email} is verified.` : `${user?.email} is awaiting confirmation.`}
              </p>
            </div>
            {!emailVerified && (
              <button
                type="button"
                onClick={() => void handleSendVerify()}
                className="px-3.5 py-1.5 text-xs font-semibold bg-[#2563EB] text-white rounded-lg"
              >
                Send Verification
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 border-t border-[#E5E7EB]">
            <div>
              <p className="text-sm font-medium text-[#172033]">Password Reset</p>
              <p className="text-xs text-[#64748B]">
                Receive a secure link to update your password via email.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleResetPassword()}
              className="px-3.5 py-1.5 text-xs font-medium bg-white border border-[#E5E7EB] hover:bg-[#F7F8FA] text-[#172033] rounded-lg"
            >
              Send Reset Link
            </button>
          </div>
        </section>

        <section className="bg-white border border-[#E5E7EB] rounded-2xl p-6 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#172033]">Session</h2>
            <p className="text-xs text-[#64748B] mt-0.5">Sign out from VerifyMe on this device.</p>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            className="px-4 py-2 text-xs font-semibold text-[#DC2626] border border-[#DC2626]/30 hover:bg-[#DC2626]/10 rounded-lg"
          >
            Log Out
          </button>
        </section>
      </div>
    </DashboardLayout>
  );
}
