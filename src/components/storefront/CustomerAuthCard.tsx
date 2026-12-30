'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, LogIn, Mail, UserPlus } from 'lucide-react';
import { useStorefront } from '@/components/storefront/StorefrontContext';

export type AuthTab = 'login' | 'register' | 'forgot';

interface CustomerAuthCardProps {
  initialTab?: AuthTab;
  onAuthenticated?: () => Promise<void> | void;
  embeddedInModal?: boolean;
}

export function CustomerAuthCard({
  initialTab = 'login',
  onAuthenticated,
  embeddedInModal = false,
}: CustomerAuthCardProps) {
  const router = useRouter();
  const { refreshCartAndWishlist } = useStorefront();

  const [tab, setTab] = useState<AuthTab>(initialTab);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);

  // Register state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [showRegPw, setShowRegPw] = useState(false);

  // Forgot password (OTP) state
  const [forgotEmail, setForgotEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showResetPw, setShowResetPw] = useState(false);

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setError(null);
    setSuccessMsg(null);
  };

  const finishAuth = async () => {
    await refreshCartAndWishlist();
    if (onAuthenticated) {
      await onAuthenticated();
    } else {
      router.push('/account');
    }
    router.refresh();
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const json = (await res.json()) as { ok: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Invalid email or password.');
        return;
      }
      await finishAuth();
    } catch {
      setError('Network error while signing in. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (regPassword !== regConfirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: regName,
          email: regEmail,
          phone: regPhone.trim() || undefined,
          password: regPassword,
        }),
      });
      const json = (await res.json()) as { ok: boolean; error?: { message?: string } };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Could not create account.');
        return;
      }
      await finishAuth();
    } catch {
      setError('Network error while creating your account.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (!forgotEmail.trim()) {
      setError('Please enter your registered email address.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail, mode: 'otp' }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Could not send OTP. Please try again later.');
        return;
      }
      setOtpSent(true);
      setSuccessMsg(
        'If an account exists for that email, a 6-digit OTP has been sent to your inbox.',
      );
    } catch {
      setError('Network error while sending OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetWithOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    if (newPassword !== confirmNewPassword) {
      setError('New passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/reset-password-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: forgotEmail,
          otp: otpCode,
          newPassword,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: { message?: string };
      };
      if (!res.ok || !json.ok) {
        setError(json.error?.message ?? 'Invalid or expired OTP code.');
        return;
      }

      setLoginEmail(forgotEmail);
      setLoginPassword('');
      setOtpSent(false);
      setOtpCode('');
      setNewPassword('');
      setConfirmNewPassword('');
      setTab('login');
      setSuccessMsg('Password updated! Please sign in with your new password.');
    } catch {
      setError('Network error while resetting password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={embeddedInModal ? 'cc-auth-inner' : 'cc-card cc-auth-card'}>
      {successMsg ? <div className="cc-alert success">{successMsg}</div> : null}
      {error ? <div className="cc-alert error">{error}</div> : null}

      {tab === 'login' ? (
        <form onSubmit={(e) => void handleLogin(e)} className="cc-auth-form">
          <div className="cc-auth-head cc-auth-head-center">
            <h2>SIGN IN TO YOUR ACCOUNT</h2>
            <p>Access your orders, wishlist, and customer profile.</p>
          </div>

          <label className="cc-auth-field">
            <span className="cc-auth-label">EMAIL ADDRESS</span>
            <input
              className="cc-input cc-auth-input"
              type="email"
              required
              autoComplete="email"
              placeholder="name@example.com"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              disabled={busy}
            />
          </label>

          <label className="cc-auth-field">
            <div className="cc-auth-label-row">
              <span className="cc-auth-label">PASSWORD</span>
              <button
                type="button"
                className="cc-auth-inline-link"
                onClick={() => {
                  setForgotEmail(loginEmail);
                  switchTab('forgot');
                }}
              >
                Forgot password?
              </button>
            </div>
            <div className="cc-pw-wrap">
              <input
                className="cc-input cc-auth-input"
                type={showLoginPw ? 'text' : 'password'}
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                disabled={busy}
              />
              <button
                type="button"
                className="cc-pw-eye"
                onClick={() => setShowLoginPw((v) => !v)}
                aria-label={showLoginPw ? 'Hide password' : 'Show password'}
              >
                {showLoginPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          <button type="submit" className="cc-btn cc-auth-submit-btn" disabled={busy}>
            <LogIn size={16} aria-hidden="true" />
            <span>{busy ? 'SIGNING IN...' : 'SIGN IN'}</span>
          </button>

          <div className="cc-auth-divider" aria-hidden="true" />

          <div className="cc-auth-switch-row">
            <span>Don&apos;t have an account yet?</span>{' '}
            <button
              type="button"
              className="cc-auth-inline-link cc-auth-underline"
              onClick={() => switchTab('register')}
            >
              Register here
            </button>
          </div>
        </form>
      ) : null}

      {tab === 'register' ? (
        <form onSubmit={(e) => void handleRegister(e)} className="cc-auth-form">
          <div className="cc-auth-head cc-auth-head-center">
            <h2>CREATE YOUR ACCOUNT</h2>
            <p>Join CeeCart to track orders, save favorites, and check out faster.</p>
          </div>

          <label className="cc-auth-field">
            <span className="cc-auth-label">FULL NAME</span>
            <input
              className="cc-input cc-auth-input"
              type="text"
              required
              minLength={2}
              autoComplete="name"
              placeholder="Your full name"
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              disabled={busy}
            />
          </label>

          <label className="cc-auth-field">
            <span className="cc-auth-label">EMAIL ADDRESS</span>
            <input
              className="cc-input cc-auth-input"
              type="email"
              required
              autoComplete="email"
              placeholder="name@example.com"
              value={regEmail}
              onChange={(e) => setRegEmail(e.target.value)}
              disabled={busy}
            />
          </label>

          <label className="cc-auth-field">
            <span className="cc-auth-label">PHONE NUMBER (OPTIONAL)</span>
            <input
              className="cc-input cc-auth-input"
              type="tel"
              autoComplete="tel"
              placeholder="10-digit mobile number"
              value={regPhone}
              onChange={(e) => setRegPhone(e.target.value)}
              disabled={busy}
            />
          </label>

          <div className="cc-auth-row">
            <label className="cc-auth-field">
              <span className="cc-auth-label">PASSWORD</span>
              <div className="cc-pw-wrap">
                <input
                  className="cc-input cc-auth-input"
                  type={showRegPw ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Min. 8 chars"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  disabled={busy}
                />
                <button
                  type="button"
                  className="cc-pw-eye"
                  onClick={() => setShowRegPw((v) => !v)}
                  aria-label={showRegPw ? 'Hide password' : 'Show password'}
                >
                  {showRegPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>
            <label className="cc-auth-field">
              <span className="cc-auth-label">CONFIRM PASSWORD</span>
              <input
                className="cc-input cc-auth-input"
                type={showRegPw ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Repeat password"
                value={regConfirm}
                onChange={(e) => setRegConfirm(e.target.value)}
                disabled={busy}
              />
            </label>
          </div>

          <button type="submit" className="cc-btn cc-auth-submit-btn" disabled={busy}>
            <UserPlus size={16} aria-hidden="true" />
            <span>{busy ? 'CREATING ACCOUNT...' : 'CREATE ACCOUNT'}</span>
          </button>

          <div className="cc-auth-divider" aria-hidden="true" />

          <div className="cc-auth-switch-row">
            <span>Already have an account?</span>{' '}
            <button
              type="button"
              className="cc-auth-inline-link cc-auth-underline"
              onClick={() => switchTab('login')}
            >
              Sign in here
            </button>
          </div>
        </form>
      ) : null}

      {tab === 'forgot' ? (
        !otpSent ? (
          <form onSubmit={(e) => void handleSendOtp(e)} className="cc-auth-form">
            <div className="cc-auth-head cc-auth-head-center">
              <h2>FORGOT PASSWORD</h2>
              <p>Enter your registered email to receive a 6-digit OTP via Brevo.</p>
            </div>

            <label className="cc-auth-field">
              <span className="cc-auth-label">EMAIL ADDRESS</span>
              <input
                className="cc-input cc-auth-input"
                type="email"
                required
                autoComplete="email"
                placeholder="name@example.com"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                disabled={busy}
              />
            </label>

            <button type="submit" className="cc-btn cc-auth-submit-btn" disabled={busy}>
              <Mail size={16} aria-hidden="true" />
              <span>{busy ? 'SENDING OTP...' : 'SEND OTP CODE'}</span>
            </button>

            <div className="cc-auth-divider" aria-hidden="true" />

            <div className="cc-auth-switch-row">
              <span>Remembered your password?</span>{' '}
              <button
                type="button"
                className="cc-auth-inline-link cc-auth-underline"
                onClick={() => switchTab('login')}
              >
                Back to Sign in
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={(e) => void handleResetWithOtp(e)} className="cc-auth-form">
            <div className="cc-auth-head cc-auth-head-center">
              <h2>VERIFY OTP CODE</h2>
              <p>
                Enter the 6-digit OTP sent to <strong>{forgotEmail}</strong>.
              </p>
            </div>

            <label className="cc-auth-field">
              <div className="cc-auth-label-row">
                <span className="cc-auth-label">6-DIGIT OTP</span>
                <button
                  type="button"
                  className="cc-auth-inline-link"
                  disabled={busy}
                  onClick={() => void handleSendOtp()}
                >
                  Resend OTP
                </button>
              </div>
              <input
                className="cc-input cc-auth-input"
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                required
                placeholder="••••••"
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                disabled={busy}
                style={{ letterSpacing: '0.24em', fontWeight: 700, textAlign: 'center' }}
              />
            </label>

            <div className="cc-auth-row">
              <label className="cc-auth-field">
                <span className="cc-auth-label">NEW PASSWORD</span>
                <div className="cc-pw-wrap">
                  <input
                    className="cc-input cc-auth-input"
                    type={showResetPw ? 'text' : 'password'}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Min. 8 chars"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={busy}
                  />
                  <button
                    type="button"
                    className="cc-pw-eye"
                    onClick={() => setShowResetPw((v) => !v)}
                    aria-label={showResetPw ? 'Hide password' : 'Show password'}
                  >
                    {showResetPw ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>
              <label className="cc-auth-field">
                <span className="cc-auth-label">CONFIRM PASSWORD</span>
                <input
                  className="cc-input cc-auth-input"
                  type={showResetPw ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Repeat password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  disabled={busy}
                />
              </label>
            </div>

            <button type="submit" className="cc-btn cc-auth-submit-btn" disabled={busy}>
              <LogIn size={16} aria-hidden="true" />
              <span>{busy ? 'UPDATING...' : 'RESET PASSWORD'}</span>
            </button>

            <div className="cc-auth-divider" aria-hidden="true" />

            <div className="cc-auth-switch-row">
              <button
                type="button"
                className="cc-auth-inline-link cc-auth-underline"
                onClick={() => {
                  setOtpSent(false);
                  switchTab('login');
                }}
              >
                Back to Sign in
              </button>
            </div>
          </form>
        )
      ) : null}
    </div>
  );
}
