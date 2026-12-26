import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Loader2,
  LogIn,
  LogOut,
  MailCheck,
  RefreshCw,
  Shield,
} from 'lucide-react';
import { AuthSession } from '../types';

interface Props {
  session: AuthSession | null;
  authLoading: boolean;
  signingIn: boolean;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onGoogleSignIn: () => void;
  onResendVerification: () => Promise<void>;
  onRefreshVerification: () => Promise<void>;
  onLogout: () => void;
  onBack: () => void;
}

export function LoginView({
  session,
  authLoading,
  signingIn,
  onEmailSignIn,
  onGoogleSignIn,
  onResendVerification,
  onRefreshVerification,
  onLogout,
  onBack,
}: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [resending, setResending] = useState(false);
  const [checking, setChecking] = useState(false);

  const isUnauthorized = session && session.role === 'unauthorized';
  const needsEmailVerify = Boolean(isUnauthorized && session && !session.emailVerified);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    await onEmailSignIn(email.trim(), password);
  };

  const handleResend = async () => {
    setResending(true);
    try {
      await onResendVerification();
    } finally {
      setResending(false);
    }
  };

  const handleCheck = async () => {
    setChecking(true);
    try {
      await onRefreshVerification();
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="min-h-full bg-slate-50 flex flex-col items-center justify-center py-10 px-4 pb-28 md:pb-12 view-enter">
      <div className="w-full max-w-[420px] bg-white rounded-3xl shadow-[0_12px_40px_-12px_rgba(15,23,42,0.12)] border border-slate-100 px-8 py-9">
        <div className="text-center mb-7">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 flex items-center justify-center mx-auto mb-5">
            <Shield className="w-8 h-8 text-emerald-700 fill-emerald-700" />
          </div>
          <h1 className="text-[26px] font-extrabold text-slate-950 tracking-tight leading-tight">
            Login Admin
          </h1>
          <p className="text-sm text-slate-500 mt-2 leading-relaxed max-w-[300px] mx-auto">
            Masuk sebagai Admin Tata Usaha, Kepala Madrasah, atau Wakil Kepala Madrasah.
          </p>
        </div>

        {isUnauthorized ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs leading-relaxed flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold mb-1">
                  {needsEmailVerify ? 'Email Belum Diverifikasi' : 'Akun Belum Terdaftar'}
                </div>
                {needsEmailVerify ? (
                  <p>
                    Buka kotak masuk <strong className="font-mono">{session.email}</strong> dan klik tautan verifikasi dari Firebase sebelum masuk ke dashboard.
                  </p>
                ) : (
                  <p>
                    Email <strong className="font-mono">{session.email}</strong> belum memiliki hak akses pengelola E-PTSP. Hubungi Admin TU untuk mendaftarkan email Anda di menu <strong>Kelola Akun</strong>.
                  </p>
                )}
              </div>
            </div>

            {needsEmailVerify && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleResend}
                  disabled={resending}
                  className="py-2.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-semibold rounded-xl transition-colors text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {resending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MailCheck className="w-3.5 h-3.5" />}
                  Kirim Ulang
                </button>
                <button
                  type="button"
                  onClick={handleCheck}
                  disabled={checking}
                  className="py-2.5 px-3 bg-[#088A61] hover:bg-[#06704F] text-white font-semibold rounded-xl transition-colors text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {checking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  Cek Status
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onLogout}
              className="w-full py-3 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl transition-colors text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Keluar &amp; Ganti Akun
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <button
              type="button"
              onClick={onGoogleSignIn}
              disabled={authLoading || signingIn}
              className="w-full py-3.5 px-4 bg-[#088A61] hover:bg-[#06704F] disabled:bg-emerald-400 text-white font-bold rounded-xl transition-colors text-sm flex items-center justify-center gap-2.5 cursor-pointer shadow-sm"
            >
              {signingIn || authLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center shrink-0">
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                  </svg>
                </span>
              )}
              {signingIn ? 'Memverifikasi...' : 'Masuk dengan Google'}
            </button>

            <p className="text-center text-xs text-slate-500 leading-relaxed">
              Disarankan: masuk langsung dengan akun Google yang terdaftar tanpa perlu sandi terpisah.
            </p>

            <div className="pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowEmailForm((prev) => !prev)}
                className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-emerald-700 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Login dengan Email &amp; Password</span>
                {showEmailForm ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {showEmailForm && (
                <form onSubmit={handleSubmit} className="mt-3 space-y-3.5">
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-bold text-slate-800 mb-1.5">
                      Email
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Masukkan email"
                      className="w-full px-4 py-3 field-input rounded-xl text-sm placeholder:text-slate-400"
                    />
                  </div>

                  <div>
                    <label htmlFor="login-password" className="block text-xs font-bold text-slate-800 mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan password"
                        className="w-full px-4 py-3 pr-11 field-input rounded-xl text-sm placeholder:text-slate-400"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authLoading || signingIn}
                    className="w-full py-3 px-4 bg-slate-800 hover:bg-slate-900 disabled:bg-slate-400 text-white font-semibold rounded-xl transition-colors text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {signingIn || authLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <LogIn className="w-4 h-4" />
                    )}
                    {signingIn ? 'Memverifikasi...' : 'Masuk ke Portal'}
                  </button>
                </form>
              )}
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onBack}
        className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-emerald-700 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Kembali ke Beranda
      </button>
    </div>
  );
}
