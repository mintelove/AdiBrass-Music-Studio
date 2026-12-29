import React, { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  User,
} from 'lucide-react';
import { CinematicSplash } from '../components/CinematicSplash';
import { AnimatedStudioLogo } from '../components/AnimatedStudioLogo';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { MaMAppStudioLogo } from '../components/MaMAppStudioLogo';
import { useAuth } from '../hooks/useAuth';
import { usePreferences } from '../contexts/PreferencesContext';
import { authService } from '../services/authService';
import { API_BASE_URL, ApiError } from '../services/api';
import { STUDIO_TIMEZONE } from '../utils/timezone';

type AuthMode = 'login' | 'forgot' | 'reset';

const REMEMBER_KEY = 'adi_studio_remembered_user';
const WAVE_BARS = [14, 24, 34, 20, 40, 26, 36, 18, 30, 22, 32, 16];

export const LoginPage: React.FC = () => {
  const { isAuthenticated, isInitializing, login, sessionExpired, clearSessionExpired } = useAuth();
  const { authStrings } = usePreferences();
  const prefersReducedMotion = useReducedMotion();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectPath =
    (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/';
  const reasonParam = new URLSearchParams(location.search).get('reason');

  const [splashDone, setSplashDone] = useState(false);
  const [mode, setMode] = useState<AuthMode>('login');
  const [identifier, setIdentifier] = useState(() => {
    try {
      return window.localStorage.getItem(REMEMBER_KEY) || '';
    } catch {
      return '';
    }
  });
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(window.localStorage.getItem(REMEMBER_KEY));
    } catch {
      return false;
    }
  });
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [dbRecovering, setDbRecovering] = useState(false);

  // When a 503 DATABASE_UNAVAILABLE occurs, gently poll /api/health to detect recovery
  // without freezing the form, clearing the username, or spamming errors.
  useEffect(() => {
    if (!dbRecovering) return;
    let active = true;
    let attempts = 0;

    const timer = window.setInterval(async () => {
      attempts += 1;
      try {
        const res = await fetch(`${API_BASE_URL}/api/health`, { cache: 'no-store' });
        if (res.ok) {
          const body = await res.json();
          if (active && body?.data?.database?.connected) {
            setDbRecovering(false);
            setErrorMessage(null);
            setSuccessMessage('Database connection restored. You can sign in now.');
            window.clearInterval(timer);
            return;
          }
        }
      } catch {
        // Backend still waking up or unreachable
      }
      if (attempts >= 6) {
        window.clearInterval(timer);
        if (active) setDbRecovering(false);
      }
    }, 4000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [dbRecovering]);

  useEffect(() => {
    setErrorMessage(null);
    setSuccessMessage(null);
    if (reasonParam === 'password_changed') {
      setSuccessMessage('Password updated successfully. Please sign in again with your new password.');
    } else if (sessionExpired) {
      setErrorMessage('Your session has expired or was revoked. Please sign in again.');
      clearSessionExpired();
    }
  }, [mode, reasonParam, sessionExpired, clearSessionExpired]);

  if (!isInitializing && isAuthenticated) {
    return <Navigate to={redirectPath} replace />;
  }

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!identifier.trim()) {
      setErrorMessage('Please enter your username or email address.');
      return;
    }
    if (!password) {
      setErrorMessage('Please enter your password.');
      return;
    }

    setLoading(true);
    setSuccessMessage(null);
    try {
      await login({ identifier: identifier.trim(), password });
      setDbRecovering(false);
      try {
        if (rememberMe) {
          window.localStorage.setItem(REMEMBER_KEY, identifier.trim());
        } else {
          window.localStorage.removeItem(REMEMBER_KEY);
        }
      } catch {
        // Ignore storage errors
      }
      navigate(redirectPath, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'DATABASE_UNAVAILABLE' || err.status === 503) {
          setErrorMessage(
            'Database connection was briefly interrupted. Recovering automatically — please try again in a moment.'
          );
          setDbRecovering(true);
        } else {
          setDbRecovering(false);
          setErrorMessage(err.message);
        }
      } else {
        setDbRecovering(false);
        setErrorMessage('Unable to reach the studio server. Please check your connection and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!identifier.trim()) {
      setErrorMessage('Please enter your admin username or email address.');
      return;
    }

    setLoading(true);
    try {
      const msg = await authService.forgotPassword({ identifier: identifier.trim() });
      setSuccessMessage(msg);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : 'Unable to process your request right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (resetToken.trim().length < 32) {
      setErrorMessage('Please enter a valid password reset token.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMessage('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('New password and confirmation do not match.');
      return;
    }

    setLoading(true);
    try {
      const msg = await authService.resetPassword({
        token: resetToken.trim(),
        newPassword,
        confirmPassword,
      });
      setResetToken('');
      setNewPassword('');
      setConfirmPassword('');
      setPassword('');
      setMode('login');
      setSuccessMessage(msg);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : 'Unable to reset password right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <CinematicSplash
        visible={isInitializing || !splashDone}
        minDurationMs={1350}
        onComplete={() => setSplashDone(true)}
      />

      <div className="relative min-h-dvh w-full overflow-x-clip bg-[#070709] text-zinc-100">
        {/* Global moody studio background visible on mobile/tablet and subtly blended on desktop */}
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-cover bg-center bg-no-repeat scale-[1.02]"
          style={{ backgroundImage: "url('/assets/studio-login-bg.jpg')" }}
        />
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-gradient-to-br from-[#070709]/88 via-[#110a0f]/82 to-[#070709]/92"
        />
        <div
          aria-hidden="true"
          className="fixed inset-0"
          style={{
            background:
              'radial-gradient(circle at 22% 35%, rgba(225,29,72,0.18), transparent 48%), radial-gradient(circle at 82% 72%, rgba(219,39,119,0.14), transparent 44%)',
          }}
        />

        {/* Language switcher */}
        <div className="fixed top-4 right-4 z-30 safe-top">
          <LanguageSwitcher />
        </div>

        {/* Balanced cohesive split-screen desktop composition */}
        <div className="login-split-container relative z-10 min-h-dvh w-full max-w-[1060px] mx-auto px-4 sm:px-8 lg:px-10 py-8 lg:py-10">
          {/* Left Cinematic Showcase (Desktop) */}
          <section className="login-showcase-desktop flex-col items-center justify-center text-center relative">
            <div className="mb-5">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/35 backdrop-blur-md px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.2em] text-rose-200">
                <span className="h-2 w-2 rounded-full bg-rose-500 shadow-[0_0_10px_rgba(225,29,72,0.9)]" />
                Official Studio CRM
              </span>
            </div>

            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.2 }}
              className="flex flex-col items-center max-w-md"
            >
              <div className="inline-flex items-center justify-center p-1">
                <AnimatedStudioLogo
                  src="/assets/adi-music-studio-logo.png"
                  alt="Adi Music Studio — 0919764840"
                  imgClassName="block h-56 xl:h-64 w-auto object-contain"
                  testId="login-animated-logo"
                />
              </div>

              <h1 className="mt-5 font-display text-3xl xl:text-[34px] font-bold tracking-tight text-white leading-tight">
                Where Music Meets{' '}
                <span className="bg-gradient-to-r from-red-400 via-rose-400 to-pink-400 bg-clip-text text-transparent">
                  Excellence
                </span>
              </h1>
              <p className="mt-2.5 text-sm text-zinc-300/90 leading-relaxed max-w-sm">
                Manage artists, Single &amp; Album productions, recording schedules, Ethiopian &amp;
                Gregorian calendars, and studio finances from one refined workspace.
              </p>

              {/* Delicate animated waveform */}
              <div className="mt-6 flex items-end justify-center gap-1.5 h-7 opacity-85" aria-hidden="true">
                {WAVE_BARS.map((h, i) => (
                  <motion.span
                    key={i}
                    className="w-1 rounded-full bg-gradient-to-t from-red-700 via-rose-500 to-pink-400"
                    style={{ height: `${Math.round(h * 0.72)}px` }}
                    animate={
                      prefersReducedMotion ? undefined : { scaleY: [0.35, 1, 0.4] }
                    }
                    transition={{
                      duration: 1.4 + (i % 4) * 0.25,
                      repeat: Infinity,
                      repeatType: 'mirror',
                      delay: i * 0.06,
                      ease: 'easeInOut',
                    }}
                  />
                ))}
              </div>
            </motion.div>

            <div className="mt-7 text-xs text-zinc-400/90 flex items-center justify-center gap-3">
              <span>Adi Music Studio</span>
              <span className="text-zinc-600">•</span>
              <span className="font-mono text-zinc-300">0919764840</span>
              <span className="text-zinc-600">•</span>
              <span>{STUDIO_TIMEZONE}</span>
            </div>
          </section>

          {/* Subtle Gradient Vertical Separator (Desktop Only) */}
          <div className="login-soft-divider" aria-hidden="true" />

          {/* Right Frosted Glassmorphism Login Card */}
          <section className="flex flex-col items-center justify-center py-6 lg:py-0 safe-top safe-bottom safe-x">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 18, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.55, delay: 0.2 }}
              className="w-full max-w-[420px]"
            >
              {/* Mobile/Tablet Logo Lockup */}
              <div className="login-logo-mobile flex-col items-center text-center mb-6">
                <AnimatedStudioLogo
                  src="/assets/adi-music-studio-logo.png"
                  alt="Adi Music Studio — 0919764840"
                  imgClassName="block h-36 sm:h-44 w-auto object-contain"
                  testId="login-animated-logo-mobile"
                />
                <p className="mt-2 text-xs uppercase tracking-[0.22em] text-rose-200/85">
                  Where Music Meets Excellence
                </p>
              </div>

              <div
                className="rounded-3xl p-6 sm:p-8 border border-white/15 shadow-[0_28px_70px_rgba(0,0,0,0.72),0_0_45px_rgba(225,29,72,0.14)]"
                style={{
                  background:
                    'linear-gradient(145deg, rgba(28, 22, 30, 0.72) 0%, rgba(12, 11, 15, 0.80) 100%)',
                  backdropFilter: 'blur(24px)',
                  WebkitBackdropFilter: 'blur(24px)',
                }}
              >
                {/* Compact official logo mark at top of desktop card */}
                <div className="login-card-mark-desktop items-center justify-center mb-5">
                  <AnimatedStudioLogo
                    src="/assets/adi-music-studio-mark.png"
                    alt="Adi Music Studio"
                    imgClassName="block h-14 w-14 object-contain"
                    testId="login-animated-mark"
                  />
                </div>

                <AnimatePresence mode="wait">
                  {mode === 'login' && (
                    <motion.div
                      key="login"
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 10 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="mb-6 lg:text-center">
                        <h2 className="font-display text-2xl sm:text-[26px] font-bold text-white">
                          Welcome Back
                        </h2>
                        <p className="mt-1.5 text-sm text-zinc-400">
                          Sign in to your studio workspace.
                        </p>
                      </div>

                      {errorMessage && (
                        <div
                          role="alert"
                          className={`mb-5 flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${
                            dbRecovering
                              ? 'border-amber-400/45 bg-amber-500/12 text-amber-100'
                              : 'border-rose-500/40 bg-rose-500/12 text-rose-100'
                          }`}
                        >
                          {dbRecovering ? (
                            <Loader2 className="h-4 w-4 shrink-0 mt-0.5 text-amber-300 animate-spin" />
                          ) : (
                            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
                          )}
                          <span className="flex-1">{errorMessage}</span>
                        </div>
                      )}

                      {successMessage && (
                        <div
                          role="status"
                          className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3.5 py-3 text-sm text-emerald-200"
                        >
                          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-neon" />
                          <span>{successMessage}</span>
                        </div>
                      )}

                      <form onSubmit={handleLogin} className="space-y-4" noValidate>
                        <div>
                          <label
                            htmlFor="login-identifier"
                            className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2"
                          >
                            {authStrings.identifierLabel}
                          </label>
                          <div className="relative">
                            <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-rose-400/85" />
                            <input
                              id="login-identifier"
                              type="text"
                              autoComplete="username"
                              autoCapitalize="none"
                              value={identifier}
                              onChange={(e) => setIdentifier(e.target.value)}
                              placeholder={authStrings.identifierPlaceholder}
                              className="studio-input pl-10"
                              disabled={loading}
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <label
                              htmlFor="login-password"
                              className="block text-xs font-medium uppercase tracking-wider text-zinc-300"
                            >
                              {authStrings.passwordLabel}
                            </label>
                            <button
                              type="button"
                              onClick={() => setMode('forgot')}
                              className="text-xs font-medium text-rose-400 hover:text-pink-300 transition-colors"
                            >
                              {authStrings.forgotPassword}
                            </button>
                          </div>
                          <div className="relative">
                            <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-rose-400/85" />
                            <input
                              id="login-password"
                              type={showPassword ? 'text' : 'password'}
                              autoComplete="current-password"
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder={authStrings.passwordPlaceholder}
                              className="studio-input pl-10 pr-12"
                              disabled={loading}
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((prev) => !prev)}
                              className="absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 rounded-lg flex items-center justify-center text-zinc-400 hover:text-rose-300 transition-colors"
                              aria-label={showPassword ? 'Hide password' : 'Show password'}
                            >
                              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-0.5">
                          <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={rememberMe}
                              onChange={(e) => setRememberMe(e.target.checked)}
                              className="h-4 w-4 rounded accent-rose-600"
                            />
                            <span>Remember Me</span>
                          </label>
                          <span className="text-[11px] text-zinc-500">Single Admin</span>
                        </div>

                        <button
                          type="submit"
                          disabled={loading}
                          className="studio-btn-primary w-full mt-1"
                        >
                          {loading ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>{authStrings.signingIn}</span>
                            </>
                          ) : (
                            <>
                              <ShieldCheck className="h-4 w-4" />
                              <span>Sign In</span>
                            </>
                          )}
                        </button>
                      </form>
                    </motion.div>
                  )}

                  {mode === 'forgot' && (
                    <motion.div
                      key="forgot"
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      transition={{ duration: 0.2 }}
                    >
                      <button
                        type="button"
                        onClick={() => setMode('login')}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 hover:text-pink-300 mb-4"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>{authStrings.backToLogin}</span>
                      </button>

                      <h2 className="font-display text-xl font-bold text-white">
                        {authStrings.forgotTitle}
                      </h2>
                      <p className="mt-1.5 text-sm text-zinc-400 mb-5">
                        {authStrings.forgotSubtitle}
                      </p>

                      {errorMessage && (
                        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/12 px-3.5 py-3 text-sm text-rose-100">
                          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
                          <span>{errorMessage}</span>
                        </div>
                      )}

                      {successMessage && (
                        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3.5 py-3 text-sm text-emerald-200">
                          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-neon" />
                          <span>{successMessage}</span>
                        </div>
                      )}

                      <form onSubmit={handleForgotPassword} className="space-y-4">
                        <div>
                          <label
                            htmlFor="forgot-identifier"
                            className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2"
                          >
                            {authStrings.identifierLabel}
                          </label>
                          <div className="relative">
                            <User className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-rose-400/85" />
                            <input
                              id="forgot-identifier"
                              type="text"
                              value={identifier}
                              onChange={(e) => setIdentifier(e.target.value)}
                              placeholder={authStrings.identifierPlaceholder}
                              className="studio-input pl-10"
                              disabled={loading}
                            />
                          </div>
                        </div>

                        <button type="submit" disabled={loading} className="studio-btn-primary w-full">
                          {loading ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>Submitting...</span>
                            </>
                          ) : (
                            <span>{authStrings.forgotButton}</span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => setMode('reset')}
                          className="w-full text-center text-xs text-zinc-400 hover:text-rose-300 py-1"
                        >
                          {authStrings.haveResetToken}
                        </button>
                      </form>
                    </motion.div>
                  )}

                  {mode === 'reset' && (
                    <motion.div
                      key="reset"
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      transition={{ duration: 0.2 }}
                    >
                      <button
                        type="button"
                        onClick={() => setMode('login')}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 hover:text-pink-300 mb-4"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>{authStrings.backToLogin}</span>
                      </button>

                      <h2 className="font-display text-xl font-bold text-white">
                        {authStrings.resetTitle}
                      </h2>
                      <p className="mt-1.5 text-sm text-zinc-400 mb-5">
                        {authStrings.resetSubtitle}
                      </p>

                      {errorMessage && (
                        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/12 px-3.5 py-3 text-sm text-rose-100">
                          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
                          <span>{errorMessage}</span>
                        </div>
                      )}

                      <form onSubmit={handleResetPassword} className="space-y-4">
                        <div>
                          <label
                            htmlFor="reset-token"
                            className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2"
                          >
                            Recovery Token
                          </label>
                          <div className="relative">
                            <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-rose-400/85" />
                            <input
                              id="reset-token"
                              type="text"
                              value={resetToken}
                              onChange={(e) => setResetToken(e.target.value)}
                              placeholder="Paste your recovery token"
                              className="studio-input pl-10 font-mono text-xs"
                              disabled={loading}
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="reset-new-password"
                            className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2"
                          >
                            New Password
                          </label>
                          <input
                            id="reset-new-password"
                            type="password"
                            autoComplete="new-password"
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Min 8 chars, upper, lower & number"
                            className="studio-input"
                            disabled={loading}
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="reset-confirm-password"
                            className="block text-xs font-medium uppercase tracking-wider text-zinc-300 mb-2"
                          >
                            Confirm New Password
                          </label>
                          <input
                            id="reset-confirm-password"
                            type="password"
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Re-enter your new password"
                            className="studio-input"
                            disabled={loading}
                          />
                        </div>

                        <button type="submit" disabled={loading} className="studio-btn-primary w-full">
                          {loading ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>Updating...</span>
                            </>
                          ) : (
                            <span>{authStrings.resetButton}</span>
                          )}
                        </button>
                      </form>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <p className="mt-5 text-center text-[11px] text-zinc-500">
                Protected Single-Admin Area • {STUDIO_TIMEZONE}
              </p>
              <div className="mt-2.5 flex justify-center">
                <Link
                  to="/about"
                  className="inline-flex items-center gap-2 text-[11px] font-medium text-zinc-400 hover:text-[#22ff66] transition-colors underline-offset-4 hover:underline"
                >
                  <MaMAppStudioLogo size="xs" glow />
                  <span>About MaM App Studio</span>
                </Link>
              </div>
            </motion.div>
          </section>
        </div>
      </div>
    </>
  );
};
