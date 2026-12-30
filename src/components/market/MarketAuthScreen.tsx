import { useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Download,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MailCheck,
  ShieldCheck,
  ShoppingBag,
  User,
} from 'lucide-react';
import { CandyCoinBadge, CandySymbol, H7MarketBrandMark } from '../CandyLogo';
import { MARKET_HERO_IMAGE } from './marketCovers';
import { normalizeUsername, validateUsername } from '../../utils/walletLogic';
import { playErrorSound, playSuccessSound, playTap } from '../../utils/sound';

interface MarketAuthScreenProps {
  onGoogleSignIn: () => Promise<void>;
  onEmailLogin: (email: string, password: string) => Promise<void>;
  onEmailSignup: (params: {
    displayName: string;
    username: string;
    email: string;
    password: string;
  }) => Promise<void>;
  onForgotPassword: (email: string) => Promise<string>;
  signingIn: boolean;
  error: string | null;
}

export function MarketAuthScreen({
  onGoogleSignIn,
  onEmailLogin,
  onEmailSignup,
  onForgotPassword,
  signingIn,
  error,
}: MarketAuthScreenProps) {
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setResetNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      playErrorSound();
      setLocalError('Enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      playErrorSound();
      setLocalError('Password must be at least 6 characters.');
      return;
    }

    if (authTab === 'login') {
      await onEmailLogin(trimmedEmail, password);
      return;
    }

    const cleanUsername = normalizeUsername(username);
    const usernameErr = validateUsername(cleanUsername);
    if (usernameErr) {
      playErrorSound();
      setLocalError(usernameErr);
      return;
    }
    if (!displayName.trim()) {
      playErrorSound();
      setLocalError('Enter your display name.');
      return;
    }

    await onEmailSignup({
      displayName: displayName.trim(),
      username: cleanUsername,
      email: trimmedEmail,
      password,
    });
  };

  const handleReset = async () => {
    setLocalError(null);
    setResetNotice(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      playErrorSound();
      setLocalError('Enter your email first to receive a password reset link.');
      return;
    }
    try {
      const msg = await onForgotPassword(trimmedEmail);
      playSuccessSound();
      setResetNotice(msg);
    } catch (err) {
      playErrorSound();
      setLocalError(err instanceof Error ? err.message : 'Could not send reset email.');
    }
  };

  const combinedError = localError || error;

  return (
    <div className="min-h-screen bg-[#EAEDED] text-[#0F1111] flex flex-col">
      {/* Dark Amazon-style header */}
      <header className="bg-[#131921] text-white safe-top-pad">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <H7MarketBrandMark size={34} />
            <div className="flex flex-col leading-none">
              <span className="font-display font-extrabold text-lg tracking-tight">H7SKER</span>
              <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#FF9900]">
                Market
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#FEBD69]">
            <CandySymbol size={16} />
            <span className="hidden sm:inline">1,256 HHX = 60 Candy</span>
          </div>
        </div>
      </header>

      {/* Main Split Sign-In Layout */}
      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center safe-bottom-pad">
        {/* Left Auth Card */}
        <section className="lg:col-span-5 bg-white border border-neutral-300 rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#0F1111]">
              {authTab === 'login' ? 'Sign in to H7SKER Market' : 'Create Market Account'}
            </h1>
            <p className="text-xs text-[#565959] mt-1">
              Use the same account as your H7SKER Wallet to redeem Candy codes seamlessly.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 bg-[#F0F2F2] rounded-lg">
            <button
              type="button"
              onClick={() => {
                playTap();
                setAuthTab('login');
                setLocalError(null);
                setResetNotice(null);
              }}
              className={`py-2 rounded-md text-xs font-bold transition-all cursor-pointer ${
                authTab === 'login'
                  ? 'bg-[#131921] text-white shadow-sm'
                  : 'text-[#565959] hover:text-[#0F1111]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                playTap();
                setAuthTab('signup');
                setLocalError(null);
                setResetNotice(null);
              }}
              className={`py-2 rounded-md text-xs font-bold transition-all cursor-pointer ${
                authTab === 'signup'
                  ? 'bg-[#131921] text-white shadow-sm'
                  : 'text-[#565959] hover:text-[#0F1111]'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {authTab === 'signup' && (
              <>
                <div className="relative">
                  <User className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => {
                      setDisplayName(e.target.value);
                      setLocalError(null);
                    }}
                    maxLength={60}
                    placeholder="Full name"
                    autoComplete="name"
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-neutral-300 focus:border-[#FF9900] focus:ring-2 focus:ring-[#FF9900]/30 outline-none text-sm"
                  />
                </div>
                <div className="relative">
                  <span className="font-mono font-bold text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2">
                    @
                  </span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20));
                      setLocalError(null);
                    }}
                    maxLength={20}
                    placeholder="username"
                    autoComplete="username"
                    className="w-full pl-8 pr-3 py-2.5 rounded-lg border border-neutral-300 focus:border-[#FF9900] focus:ring-2 focus:ring-[#FF9900]/30 outline-none font-mono text-sm font-semibold"
                  />
                </div>
              </>
            )}

            <div className="relative">
              <Mail className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setLocalError(null);
                }}
                placeholder="Email address"
                autoComplete="email"
                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-neutral-300 focus:border-[#FF9900] focus:ring-2 focus:ring-[#FF9900]/30 outline-none text-sm"
              />
            </div>

            <div className="relative">
              <Lock className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setLocalError(null);
                }}
                placeholder={authTab === 'signup' ? 'Password (6+ chars)' : 'Password'}
                autoComplete={authTab === 'signup' ? 'new-password' : 'current-password'}
                className="w-full pl-9 pr-10 py-2.5 rounded-lg border border-neutral-300 focus:border-[#FF9900] focus:ring-2 focus:ring-[#FF9900]/30 outline-none text-sm"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="p-1.5 text-neutral-400 hover:text-neutral-700 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {authTab === 'login' && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-xs font-semibold text-[#007185] hover:text-[#C7511F] hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {combinedError && (
              <p role="alert" className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
                {combinedError}
              </p>
            )}

            {resetNotice && (
              <p role="status" className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                {resetNotice}
              </p>
            )}

            <button
              type="submit"
              disabled={signingIn}
              className="w-full py-2.5 px-4 rounded-full bg-[#FFD814] hover:bg-[#F7CA00] border border-[#FCD200] disabled:opacity-60 text-[#0F1111] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              {signingIn
                ? 'Please wait…'
                : authTab === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="flex items-center gap-3 text-[11px] font-semibold text-neutral-400">
            <div className="flex-1 h-px bg-neutral-200" />
            <span>OR</span>
            <div className="flex-1 h-px bg-neutral-200" />
          </div>

          <button
            type="button"
            disabled={signingIn}
            onClick={() => {
              playTap();
              onGoogleSignIn();
            }}
            className="w-full py-2.5 px-4 rounded-full bg-white hover:bg-[#F7F8F8] border border-neutral-300 disabled:opacity-60 text-[#0F1111] font-bold text-sm inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            Continue with Google
          </button>
        </section>

        {/* Right Showcase Visual */}
        <section className="lg:col-span-7 space-y-5">
          <div className="relative rounded-2xl overflow-hidden bg-[#131921] text-white min-h-[280px] sm:min-h-[340px] shadow-md">
            <img
              src={MARKET_HERO_IMAGE}
              alt="H7SKER Market digital scripts storefront"
              className="w-full h-full object-cover object-right absolute inset-0"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#131921]/95 via-[#131921]/75 to-transparent" />
            <div className="relative z-10 p-7 sm:p-10 max-w-lg flex flex-col justify-center min-h-[280px] sm:min-h-[340px] space-y-3">
              <CandyCoinBadge size={48} variant="light" />
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold leading-tight">
                One account for scripts, apps &amp; Candy.
              </h2>
              <p className="text-sm text-neutral-200 leading-relaxed">
                Convert your H7SKER Wallet balance into single-use Candy vouchers and unlock verified digital files with version compatibility ranges.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { icon: ShoppingBag, title: 'Amazon-Style Catalog', sub: 'Search by category or @creator' },
              { icon: Download, title: 'Locked File Delivery', sub: 'Download links unlock on purchase' },
              { icon: ShieldCheck, title: 'Linked to H7SKER Wallet', sub: '1,256 HHX = 60 Candy' },
            ].map(({ icon: Icon, title, sub }) => (
              <div key={title} className="bg-white border border-neutral-200 rounded-xl p-4 space-y-1.5">
                <Icon className="w-5 h-5 text-[#FF9900]" />
                <div className="font-display font-bold text-sm text-[#0F1111]">{title}</div>
                <div className="text-xs text-[#565959]">{sub}</div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}

interface MarketVerifyEmailProps {
  email: string;
  busy: boolean;
  message: string | null;
  error: string | null;
  onCheckVerified: () => Promise<void>;
  onResendEmail: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function MarketVerifyEmailScreen({
  email,
  busy,
  message,
  error,
  onCheckVerified,
  onResendEmail,
  onSignOut,
}: MarketVerifyEmailProps) {
  return (
    <div className="min-h-screen bg-[#EAEDED] flex items-center justify-center p-5 safe-top-pad safe-bottom-pad">
      <div className="w-full max-w-md bg-white border border-neutral-300 rounded-2xl p-7 space-y-5 shadow-sm text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#131921] text-[#FF9900] flex items-center justify-center mx-auto">
          <MailCheck className="w-7 h-7" />
        </div>
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-extrabold text-[#0F1111]">Verify your email</h1>
          <p className="text-xs text-[#565959] leading-relaxed">
            Open the verification link sent to <strong className="font-mono text-[#0F1111]">{email}</strong>, then tap Continue below.
          </p>
        </div>
        {message && (
          <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
            {message}
          </p>
        )}
        {error && (
          <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5">
            {error}
          </p>
        )}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCheckVerified}
            className="w-full py-2.5 rounded-full bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] font-bold text-sm cursor-pointer"
          >
            {busy ? 'Checking…' : "I've Verified — Continue"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onResendEmail}
            className="w-full py-2 rounded-full bg-[#F0F2F2] hover:bg-[#E3E6E6] text-[#0F1111] font-semibold text-xs cursor-pointer"
          >
            Resend verification email
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full py-1.5 text-xs font-semibold text-[#565959] hover:text-[#0F1111] cursor-pointer"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}

interface MarketOnboardingProps {
  email: string;
  initialDisplayName: string;
  submitting: boolean;
  error: string | null;
  onCreateAccount: (displayName: string, username: string) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function MarketOnboardingScreen({
  email,
  initialDisplayName,
  submitting,
  error,
  onCreateAccount,
  onSignOut,
}: MarketOnboardingProps) {
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [username, setUsername] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeUsername(username);
    const err = validateUsername(cleaned);
    if (err) {
      playErrorSound();
      setLocalError(err);
      return;
    }
    if (!displayName.trim()) {
      playErrorSound();
      setLocalError('Enter your display name.');
      return;
    }
    setLocalError(null);
    await onCreateAccount(displayName.trim(), cleaned);
  };

  return (
    <div className="min-h-screen bg-[#EAEDED] flex items-center justify-center p-5 safe-top-pad safe-bottom-pad">
      <div className="w-full max-w-md bg-white border border-neutral-300 rounded-2xl p-7 space-y-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <H7MarketBrandMark size={30} />
            <span className="font-display font-extrabold text-lg text-[#0F1111]">H7SKER Market</span>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="text-xs font-semibold text-[#565959] hover:text-[#0F1111] cursor-pointer"
          >
            Sign out
          </button>
        </div>

        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#0F1111]">Claim your @username</h1>
          <p className="text-xs font-mono text-[#565959] mt-1 truncate">{email}</p>
        </div>

        <div className="flex items-center gap-3 bg-[#FFF8E6] border border-[#FF9900]/40 rounded-xl p-3.5">
          <CandyCoinBadge size={36} variant="amber" />
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#92400E]">
              Linked Account
            </div>
            <div className="text-xs font-semibold text-[#0F1111]">
              Starts with 0 Candy · linked with H7SKER Wallet
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="m-onboard-name" className="block text-xs font-bold text-[#0F1111] mb-1">
              Display Name
            </label>
            <input
              id="m-onboard-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={60}
              required
              placeholder="Your name"
              className="w-full px-3.5 py-2.5 rounded-lg border border-neutral-300 focus:border-[#FF9900] focus:ring-2 focus:ring-[#FF9900]/30 outline-none text-sm"
            />
          </div>
          <div>
            <label htmlFor="m-onboard-user" className="block text-xs font-bold text-[#0F1111] mb-1">
              Unique @username
            </label>
            <div className="relative">
              <span className="font-mono font-bold text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2">
                @
              </span>
              <input
                id="m-onboard-user"
                type="text"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20));
                  setLocalError(null);
                }}
                maxLength={20}
                required
                placeholder="your_handle"
                className="w-full pl-8 pr-3.5 py-2.5 rounded-lg border border-neutral-300 focus:border-[#FF9900] focus:ring-2 focus:ring-[#FF9900]/30 outline-none font-mono text-sm font-semibold"
              />
            </div>
          </div>

          {(localError || error) && (
            <p role="alert" className="text-xs font-semibold text-rose-700 bg-rose-50 rounded-lg p-2.5">
              {localError || error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-full bg-[#FFD814] hover:bg-[#F7CA00] text-[#0F1111] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting ? 'Setting up…' : 'Enter H7SKER Market'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
