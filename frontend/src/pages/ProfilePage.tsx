import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  Save,
  ShieldCheck,
  User,
  UserCircle2,
} from 'lucide-react';
import { GlassCard } from '../components/GlassCard';
import { useAuth } from '../hooks/useAuth';
import { authService } from '../services/authService';
import { ApiError } from '../services/api';
import { usePreferences } from '../contexts/PreferencesContext';
import { en } from '../locales/en';

export const ProfilePage: React.FC = () => {
  const { formatDateTime } = usePreferences();
  const { admin, updateProfile, logout } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(admin?.name || '');
  const [username, setUsername] = useState(admin?.username || '');
  const [email, setEmail] = useState(admin?.email || '');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (admin) {
      setName(admin.name);
      setUsername(admin.username);
      setEmail(admin.email);
    }
  }, [admin]);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileFeedback(null);

    if (name.trim().length < 2) {
      setProfileFeedback({ type: 'error', text: 'Name must be at least 2 characters.' });
      return;
    }

    setProfileSaving(true);
    try {
      const msg = await updateProfile({
        name: name.trim(),
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
      });
      setProfileFeedback({ type: 'success', text: msg });
    } catch (err) {
      setProfileFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to update profile.',
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (!currentPassword) {
      setPasswordFeedback({ type: 'error', text: 'Current password is required.' });
      return;
    }
    if (newPassword.length < 8) {
      setPasswordFeedback({
        type: 'error',
        text: 'New password must be at least 8 characters long.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: 'error',
        text: 'New password and confirmation do not match.',
      });
      return;
    }

    setPasswordSaving(true);
    try {
      const msg = await authService.changePassword({
        currentPassword,
        newPassword,
        confirmPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordFeedback({ type: 'success', text: msg });
      await logout();
      navigate('/login?reason=password_changed', { replace: true });
    } catch (err) {
      setPasswordFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to update password.',
      });
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6 max-w-5xl"
    >
      {/* Identity Header */}
      <GlassCard glow className="p-6 sm:p-7">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-emerald-500/25 to-black border border-emerald-400/40 flex items-center justify-center text-emerald-neon shadow-emerald shrink-0">
              <UserCircle2 className="h-9 w-9" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white truncate">
                {admin?.name || 'Admin'}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                <span className="text-emerald-400 font-medium">@{admin?.username}</span>
                <span className="truncate">{admin?.email}</span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                  <ShieldCheck className="h-3 w-3" />
                  Primary Admin
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-sm font-medium text-rose-200 hover:bg-rose-500/20 transition-colors min-h-[44px] self-start sm:self-center shrink-0"
          >
            <LogOut className="h-4 w-4" />
            <span>{en.auth.logout}</span>
          </button>
        </div>

        <div className="mt-6 pt-5 border-t border-emerald-500/15 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <div className="text-zinc-500 uppercase tracking-wider">Last Sign In</div>
            <div className="mt-1 text-zinc-200 font-medium">
              {formatDateTime(admin?.lastLoginAt)}
            </div>
          </div>
          <div>
            <div className="text-zinc-500 uppercase tracking-wider">Password Updated</div>
            <div className="mt-1 text-zinc-200 font-medium">
              {formatDateTime(admin?.passwordChangedAt)}
            </div>
          </div>
          <div>
            <div className="text-zinc-500 uppercase tracking-wider">Account Created</div>
            <div className="mt-1 text-zinc-200 font-medium">
              {formatDateTime(admin?.createdAt)}
            </div>
          </div>
        </div>
      </GlassCard>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile Details Form */}
        <GlassCard className="p-6">
          <h3 className="font-display text-lg font-semibold text-white">Profile Information</h3>
          <p className="mt-1 text-xs text-zinc-400 mb-5">{en.profile.subtitle}</p>

          {profileFeedback && (
            <div
              className={`mb-4 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${
                profileFeedback.type === 'success'
                  ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
                  : 'border-rose-500/35 bg-rose-500/10 text-rose-200'
              }`}
            >
              {profileFeedback.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-neon" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
              )}
              <span>{profileFeedback.text}</span>
            </div>
          )}

          <form onSubmit={handleProfileSave} className="space-y-4">
            <div>
              <label
                htmlFor="profile-name"
                className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2"
              >
                Admin Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-400/80" />
                <input
                  id="profile-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="studio-input pl-10"
                  disabled={profileSaving}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-username"
                className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2"
              >
                Username
              </label>
              <div className="relative">
                <ShieldCheck className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-400/80" />
                <input
                  id="profile-username"
                  type="text"
                  autoCapitalize="none"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="studio-input pl-10"
                  disabled={profileSaving}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-email"
                className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2"
              >
                Email Address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-400/80" />
                <input
                  id="profile-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="studio-input pl-10"
                  disabled={profileSaving}
                />
              </div>
            </div>

            <button type="submit" disabled={profileSaving} className="studio-btn-primary w-full">
              {profileSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>Save Profile</span>
                </>
              )}
            </button>
          </form>
        </GlassCard>

        {/* Change Password Form */}
        <GlassCard className="p-6">
          <div className="flex items-start justify-between gap-2 mb-5">
            <div>
              <h3 className="font-display text-lg font-semibold text-white">Change Password</h3>
              <p className="mt-1 text-xs text-zinc-400">
                Use at least 8 characters with uppercase, lowercase, and a number.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPasswords((prev) => !prev)}
              className="h-9 w-9 rounded-lg flex items-center justify-center bg-white/5 border border-emerald-500/20 text-zinc-400 hover:text-emerald-300 shrink-0"
              aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
            >
              {showPasswords ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          {passwordFeedback && (
            <div
              className={`mb-4 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${
                passwordFeedback.type === 'success'
                  ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-200'
                  : 'border-rose-500/35 bg-rose-500/10 text-rose-200'
              }`}
            >
              {passwordFeedback.type === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-neon" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
              )}
              <span>{passwordFeedback.text}</span>
            </div>
          )}

          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div>
              <label
                htmlFor="current-password"
                className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2"
              >
                Current Password
              </label>
              <input
                id="current-password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="studio-input"
                disabled={passwordSaving}
              />
            </div>

            <div>
              <label
                htmlFor="new-password"
                className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2"
              >
                New Password
              </label>
              <input
                id="new-password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="studio-input"
                disabled={passwordSaving}
              />
            </div>

            <div>
              <label
                htmlFor="confirm-password"
                className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2"
              >
                Confirm New Password
              </label>
              <input
                id="confirm-password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="studio-input"
                disabled={passwordSaving}
              />
            </div>

            <button type="submit" disabled={passwordSaving} className="studio-btn-primary w-full">
              {passwordSaving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Updating...</span>
                </>
              ) : (
                <>
                  <KeyRound className="h-4 w-4" />
                  <span>Update Password</span>
                </>
              )}
            </button>
          </form>
        </GlassCard>
      </div>
    </motion.div>
  );
};
