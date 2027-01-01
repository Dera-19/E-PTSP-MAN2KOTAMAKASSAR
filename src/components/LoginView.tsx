import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  Shield,
} from 'lucide-react';
import { AuthSession, BOOTSTRAPPED_ADMIN_EMAIL } from '../types';

interface Props {
  session: AuthSession | null;
  authLoading: boolean;
  signingIn: boolean;
  adminSetupRequired?: boolean;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onSetupAdmin?: (password: string, name: string) => Promise<void>;
  onLogout: () => void;
  onBack: () => void;
}

export function LoginView({
  session,
  authLoading,
  signingIn,
  adminSetupRequired = false,
  onEmailSignIn,
  onSetupAdmin,
  onLogout,
  onBack,
}: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [adminName, setAdminName] = useState('Admin TU');
  const [showPassword, setShowPassword] = useState(false);
  const [setupError, setSetupError] = useState('');

  const isUnauthorized = session && session.role === 'unauthorized';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    await onEmailSignIn(email.trim(), password);
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError('');
    if (password.length < 6) {
      setSetupError('Password minimal 6 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setSetupError('Konfirmasi password tidak cocok.');
      return;
    }
    if (onSetupAdmin) {
      await onSetupAdmin(password, adminName.trim() || 'Admin TU');
    }
  };

  return (
    <div className="min-h-full bg-slate-50 flex flex-col items-center justify-center py-10 px-4 pb-28 md:pb-12 view-enter">
      <div className="w-full max-w-[420px] bg-white rounded-3xl shadow-[0_12px_40px_-12px_rgba(15,23,42,0.12)] border border-slate-100 px-8 py-9">
        <div className="text-center mb-7">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 flex items-center justify-center mx-auto mb-5">
            {adminSetupRequired ? (
              <KeyRound className="w-8 h-8 text-emerald-700" />
            ) : (
              <Shield className="w-8 h-8 text-emerald-700 fill-emerald-700" />
            )}
          </div>
          <h1 className="text-[26px] font-extrabold text-slate-950 tracking-tight leading-tight">
            {adminSetupRequired ? 'Aktivasi Admin Utama' : 'Login Admin'}
          </h1>
          <p className="text-sm text-slate-500 mt-2 leading-relaxed max-w-[310px] mx-auto">
            {adminSetupRequired
              ? 'Buat password pertama untuk akun Super Admin utama sebelum masuk ke dashboard E-PTSP.'
              : 'Masuk sebagai Admin Tata Usaha, Kepala Madrasah, atau Wakamad.'}
          </p>
        </div>

        {isUnauthorized ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs leading-relaxed flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold mb-1">Akun Belum Terdaftar</div>
                <p>
                  Email <strong className="font-mono">{session.email}</strong> belum memiliki hak akses pengelola E-PTSP. Hubungi Admin TU untuk mendaftarkan akun Anda di menu <strong>Kelola Akun</strong>.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="w-full py-3 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-xl transition-colors text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              Keluar &amp; Ganti Akun
            </button>
          </div>
        ) : adminSetupRequired ? (
          <form onSubmit={handleSetupSubmit} className="space-y-3.5">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900">
              Email Super Admin: <strong className="font-mono">{BOOTSTRAPPED_ADMIN_EMAIL}</strong>
            </div>

            <div>
              <label htmlFor="setup-admin-name" className="block text-xs font-bold text-slate-800 mb-1.5">
                Nama Admin
              </label>
              <input
                id="setup-admin-name"
                type="text"
                required
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="Admin TU"
                className="w-full px-4 py-3 field-input rounded-xl text-sm placeholder:text-slate-400"
              />
            </div>

            <div>
              <label htmlFor="setup-admin-password" className="block text-xs font-bold text-slate-800 mb-1.5">
                Password Baru
              </label>
              <div className="relative">
                <input
                  id="setup-admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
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

            <div>
              <label htmlFor="setup-admin-confirm" className="block text-xs font-bold text-slate-800 mb-1.5">
                Ulangi Password
              </label>
              <input
                id="setup-admin-confirm"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ketik ulang password"
                className="w-full px-4 py-3 field-input rounded-xl text-sm placeholder:text-slate-400"
              />
            </div>

            {setupError && (
              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                {setupError}
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading || signingIn}
              className="w-full py-3.5 px-4 bg-[#088A61] hover:bg-[#06704F] disabled:bg-emerald-400 text-white font-bold rounded-xl transition-colors text-sm flex items-center justify-center gap-2 cursor-pointer shadow-sm"
            >
              {signingIn || authLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <KeyRound className="w-4 h-4" />
              )}
              {signingIn ? 'Menyimpan...' : 'Simpan Password & Masuk'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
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
                placeholder="Masukkan email terdaftar"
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
              className="w-full py-3.5 px-4 bg-[#088A61] hover:bg-[#06704F] disabled:bg-emerald-400 text-white font-bold rounded-xl transition-colors text-sm flex items-center justify-center gap-2 cursor-pointer shadow-sm"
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
