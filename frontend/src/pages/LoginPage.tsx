import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  Lock,
  Mail,
  User,
  Phone,
  ShieldCheck,
  Sun,
  Moon,
  ArrowRight,
  Eye,
  EyeOff,
  CheckCircle2,
  Circle,
  AlertCircle
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { api, ApiError } from '../lib/api';

type AuthMode = 'login' | 'register' | 'forgot';

const DEMO_ACCOUNTS = [
  { label: 'System Admin', email: 'admin@ssrms.edu' },
  { label: 'Registrar', email: 'registrar@ssrms.edu' },
  { label: 'Finance Officer', email: 'finance@ssrms.edu' },
  { label: 'Lecturer', email: 'lecturer@ssrms.edu' },
  { label: 'Admitted Student', email: 'student@ssrms.edu' },
  { label: 'New Applicant', email: 'applicant@ssrms.edu' }
];

export const LoginPage: React.FC = () => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState(
    () => localStorage.getItem('ssrms_remember_email') || 'admin@ssrms.edu'
  );
  const [password, setPassword] = useState('Demo@2026!');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');

  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetStage, setResetStage] = useState<'request' | 'confirm'>('request');

  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { login, register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const activePassword = mode === 'forgot' ? newPassword : password;
  const passwordChecks = useMemo(
    () => [
      { label: 'At least 8 characters', ok: activePassword.length >= 8 },
      { label: 'One uppercase letter (A-Z)', ok: /[A-Z]/.test(activePassword) },
      { label: 'One lowercase letter (a-z)', ok: /[a-z]/.test(activePassword) },
      { label: 'One number (0-9)', ok: /[0-9]/.test(activePassword) }
    ],
    [activePassword]
  );
  const passwordValid = passwordChecks.every((c) => c.ok);

  const formatApiError = (err: unknown, fallback: string): string => {
    if (err instanceof ApiError) {
      if (Array.isArray(err.details) && err.details.length > 0) {
        return err.details
          .map((d: { field?: string; message?: string }) =>
            d.field ? `${d.field}: ${d.message}` : d.message
          )
          .join(' • ');
      }
      return err.message;
    }
    return fallback;
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      if (rememberMe) {
        localStorage.setItem('ssrms_remember_email', email);
      } else {
        localStorage.removeItem('ssrms_remember_email');
      }
      await login(email, password);
      showToast('Signed in successfully', 'success');
      navigate('/dashboard');
    } catch (err) {
      const msg = formatApiError(err, 'Invalid email or password');
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!passwordValid) {
      const msg = 'Please satisfy all password requirements below before continuing.';
      setFormError(msg);
      return;
    }
    setSubmitting(true);
    try {
      await register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
        password
      });
      showToast('Student account created! Welcome to Bugema University.', 'success');
      navigate('/admissions');
    } catch (err) {
      const msg = formatApiError(err, 'Registration failed');
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (resetStage === 'confirm' && !passwordValid) {
      setFormError('New password must meet all security requirements below.');
      return;
    }
    setSubmitting(true);
    try {
      if (resetStage === 'request') {
        const res = await api.post<{ devResetToken?: string }>(
          '/auth/forgot-password',
          { email }
        );
        if (res?.devResetToken) {
          setResetToken(res.devResetToken);
          showToast(
            'Reset token generated (auto-filled for local environment). Set your new password below.',
            'info'
          );
        } else {
          showToast(
            'If an account exists, password reset instructions have been issued.',
            'info'
          );
        }
        setResetStage('confirm');
      } else {
        await api.post('/auth/reset-password', {
          token: resetToken,
          newPassword
        });
        showToast('Password reset successful! You can now sign in.', 'success');
        setMode('login');
        setResetStage('request');
        setPassword(newPassword);
      }
    } catch (err) {
      const msg = formatApiError(err, 'Password reset failed');
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-center bg-gradient-to-br from-slate-100 via-indigo-50/40 to-slate-100 p-4 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <button
        onClick={toggleTheme}
        title="Toggle light/dark mode"
        className="absolute right-5 top-5 rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
      >
        {theme === 'dark' ? (
          <Sun className="h-4 w-4 text-amber-400" />
        ) : (
          <Moon className="h-4 w-4" />
        )}
      </button>

      <div className="mx-auto grid w-full max-w-5xl gap-8 lg:grid-cols-12 lg:items-center">
        {/* Left Hero */}
        <div className="space-y-5 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300">
            <ShieldCheck className="h-4 w-4" /> St. Henry University Academic Portal
          </div>
          <div className="flex items-center gap-4">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full shadow-xl ring-2 ring-amber-400/80">
              <img
                src="/logo.jpg"
                alt="St. Henry University Crest"
                className="h-full w-full scale-[1.85] object-cover"
              />
            </div>
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
                St. Henry University
              </h1>
              <p className="mt-1 text-xs font-bold uppercase tracking-[0.18em] text-amber-600 dark:text-amber-400">
                Lux Mundi • Veritas • Sapientia • Virtus
              </p>
              <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                Smart Student Registration Management System
              </p>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Unified digital platform for online admissions, student biodata
            management, prerequisite-validated semester course registration,
            UGX tuition fee accounting, PDF confirmations, and real-time
            institutional analytics.
          </p>

          <div className="card p-4">
            <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Quick Demo Credentials (Password: Demo@2026!)
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setFormError(null);
                    setEmail(acc.email);
                    setPassword('Demo@2026!');
                  }}
                  className={`rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                    email === acc.email && mode === 'login'
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200'
                      : 'border-slate-200 hover:border-indigo-300 dark:border-slate-800 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="font-semibold">{acc.label}</div>
                  <div className="truncate text-[11px] text-slate-500">
                    {acc.email}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Auth Card */}
        <div className="card p-6 sm:p-8 lg:col-span-6">
          <div className="mb-6 flex gap-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setFormError(null);
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setFormError(null);
                setEmail('');
                setPassword('');
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              New Student Sign Up
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('forgot');
                setFormError(null);
                setResetStage('request');
              }}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition ${
                mode === 'forgot'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-900 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Reset Password
            </button>
          </div>

          {formError && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
              <span>{formError}</span>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="label">University Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input pl-9"
                    placeholder="name@bugemauniv.ac.ug"
                  />
                </div>
              </div>

              <div>
                <label className="label">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input pl-9 pr-10"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  Remember my email
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setFormError(null);
                    setResetStage('request');
                  }}
                  className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full py-2.5"
              >
                {submitting ? 'Signing in...' : 'Sign In to Portal'}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">First Name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                    <input
                      required
                      minLength={2}
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="input pl-9"
                      placeholder="First name"
                    />
                  </div>
                </div>
                <div>
                  <label className="label">Last Name</label>
                  <input
                    required
                    minLength={2}
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="input"
                    placeholder="Last name"
                  />
                </div>
              </div>

              <div>
                <label className="label">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="input pl-9"
                    placeholder="you@example.com"
                  />
                </div>
              </div>

              <div>
                <label className="label">Phone Number (Optional)</label>
                <div className="relative">
                  <Phone className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="input pl-9"
                    placeholder="+256 700 000 000"
                  />
                </div>
              </div>

              <div>
                <label className="label">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="input pl-9 pr-10"
                    placeholder="Create a strong password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
                  {passwordChecks.map((c) => (
                    <div
                      key={c.label}
                      className={`flex items-center gap-1.5 ${
                        c.ok
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {c.ok ? (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      ) : (
                        <Circle className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>{c.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary w-full py-2.5"
              >
                {submitting ? 'Creating Account...' : 'Create Student Account'}
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgot} className="space-y-4">
              {resetStage === 'request' ? (
                <>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Enter your registered email address to request a password
                    reset token.
                  </p>
                  <div>
                    <label className="label">Account Email</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="input"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-primary w-full"
                  >
                    {submitting ? 'Requesting...' : 'Request Reset Token'}
                  </button>
                </>
              ) : (
                <>
                  <div>
                    <label className="label">Reset Token</label>
                    <input
                      required
                      value={resetToken}
                      onChange={(e) => setResetToken(e.target.value)}
                      className="input font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="label">New Password</label>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="input"
                      placeholder="Create a strong new password"
                    />
                    <div className="mt-2 grid grid-cols-2 gap-1.5 text-[11px]">
                      {passwordChecks.map((c) => (
                        <div
                          key={c.label}
                          className={`flex items-center gap-1.5 ${
                            c.ok
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {c.ok ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 shrink-0" />
                          )}
                          <span>{c.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-primary w-full"
                  >
                    {submitting ? 'Resetting...' : 'Set New Password'}
                  </button>
                </>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
