import React, { useState } from 'react';
import { Eye, EyeOff, Trash2, UserPlus } from 'lucide-react';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_TUJUAN_DISPOSISI,
  FIELD_LIMITS,
  StaffMember,
  StaffProfile,
  StaffRole,
} from '../types';
import { emailToStaffId } from '../lib/letterLogic';

interface Props {
  staffList: StaffMember[];
  profilesMap?: Record<string, StaffProfile>;
  onAddStaff: (email: string, name: string, role: StaffRole, password?: string) => Promise<boolean>;
  onUpdateRole?: (staff: StaffMember, role: StaffRole) => Promise<void>;
  onDeleteStaff: (staff: StaffMember) => Promise<void>;
}

const ROLE_SUGGESTIONS = [
  ...DEFAULT_TUJUAN_DISPOSISI,
  'Pembina OSIS',
  'Pembina Pramuka',
  'Pembina PMR',
  'Pembina Klub',
  'Guru Mapel',
  'Admin PTSP 2',
];

export function AdminStaffView({
  staffList,
  profilesMap = {},
  onAddStaff,
  onUpdateRole,
  onDeleteStaff,
}: Props) {
  const adminMainProfile = profilesMap[emailToStaffId(BOOTSTRAPPED_ADMIN_EMAIL)];
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [googleOnly, setGoogleOnly] = useState(false);
  const [role, setRole] = useState<StaffRole>('pejabat');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    if (!googleOnly && password.length < 6) return;
    setSaving(true);
    try {
      const ok = await onAddStaff(
        email.trim(),
        name.trim(),
        role,
        googleOnly ? undefined : password
      );
      if (ok) {
        setName('');
        setEmail('');
        setPassword('');
        setGoogleOnly(false);
        setRole('pejabat');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="py-7 px-4 sm:px-6 max-w-6xl mx-auto view-enter">
      <div className="mb-6">
        <p className="text-xs font-medium text-emerald-700 mb-1">Manajemen Akses</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Kelola Akun Pengelola
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Buat beberapa akun Admin TU, Kepala Madrasah, atau Wakil Kepala Madrasah menggunakan Email &amp; Password maupun akun Google.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="surface-card rounded-3xl p-6 md:col-span-5 h-fit space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-emerald-600" />
              Tambah Akun Pengelola
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Akun baru otomatis didaftarkan ke Firebase Authentication &amp; Firestore tanpa mengeluarkan sesi login Admin Anda.
            </p>
          </div>

          <div>
            <label htmlFor="staff-name" className="block text-xs font-bold text-slate-700 mb-1.5">
              Jabatan Pengguna <span className="text-rose-600">*</span>
            </label>
            <input
              id="staff-name"
              type="text"
              required
              list="jabatan-list"
              maxLength={FIELD_LIMITS.staffName}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Cth: Wakil Kepala Madrasah Humas"
              className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
            />
            <datalist id="jabatan-list">
              {ROLE_SUGGESTIONS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>

          <div>
            <label htmlFor="staff-email" className="block text-xs font-bold text-slate-700 mb-1.5">
              Email <span className="text-rose-600">*</span>
            </label>
            <input
              id="staff-email"
              type="email"
              required
              maxLength={FIELD_LIMITS.email}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Cth: humas@man2kotamakassar.sch.id"
              className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
            />
          </div>

          <div className="space-y-2">
            <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={googleOnly}
                onChange={(e) => {
                  setGoogleOnly(e.target.checked);
                  if (e.target.checked) setPassword('');
                }}
                className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span>Login pakai akun Google saja (tanpa password)</span>
            </label>

            {!googleOnly && (
              <div>
                <label htmlFor="staff-password" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Password Awal <span className="text-rose-600">*</span>{' '}
                  <span className="font-normal text-slate-400">(min. 6 karakter)</span>
                </label>
                <div className="relative">
                  <input
                    id="staff-password"
                    type={showPassword ? 'text' : 'password'}
                    required={!googleOnly}
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password awal petugas"
                    className="w-full px-4 py-2.5 pr-10 field-input rounded-xl text-sm"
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
                <p className="text-[11px] text-slate-400 mt-1">
                  Password hanya disimpan di Firebase Authentication (tidak di Firestore). Tautan verifikasi dikirim otomatis ke email petugas.
                </p>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="staff-role" className="block text-xs font-bold text-slate-700 mb-1.5">
              Peran Akses <span className="text-rose-600">*</span>
            </label>
            <select
              id="staff-role"
              value={role}
              onChange={(e) => setRole(e.target.value as StaffRole)}
              className="w-full px-4 py-2.5 field-input rounded-xl text-sm bg-white"
            >
              <option value="pejabat">Pejabat (Disposisi Surat)</option>
              <option value="admin">Admin PTSP (Akses Penuh)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-bold rounded-xl text-sm transition-colors cursor-pointer"
          >
            {saving ? 'Menyimpan...' : 'Daftarkan Akun'}
          </button>
        </form>

        <div className="surface-card rounded-3xl p-6 md:col-span-7">
          <div className="pb-3 mb-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Daftar Akun Pengelola Aktif</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Admin utama (<span className="font-mono">{BOOTSTRAPPED_ADMIN_EMAIL}</span>) dan seluruh akun berperan <strong>Admin</strong> memiliki akses penuh ke semua menu pengelola.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900 text-white">
                <tr>
                  <th className="py-3 px-4 font-semibold">Nama / Jabatan</th>
                  <th className="py-3 px-4 font-semibold">Email</th>
                  <th className="py-3 px-4 font-semibold">Peran</th>
                  <th className="py-3 px-4 font-semibold text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                <tr>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">
                      {adminMainProfile?.namaLengkap || 'Admin Utama'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {adminMainProfile?.jabatan || 'Admin Utama'}
                      {adminMainProfile?.nip ? ` · NIP ${adminMainProfile.nip}` : ''}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-700">{BOOTSTRAPPED_ADMIN_EMAIL}</td>
                  <td className="py-3 px-4 text-emerald-700 font-semibold">Admin</td>
                  <td className="py-3 px-4 text-center text-slate-400">Tetap</td>
                </tr>
                {staffList.map((s) => {
                  const prof = profilesMap[s.id];
                  return (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {prof?.namaLengkap || s.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {prof?.namaLengkap ? s.name : prof?.jabatan || ''}
                          {prof?.nip ? `${prof?.namaLengkap || prof?.jabatan ? ' · ' : ''}NIP ${prof.nip}` : ''}
                          {!prof?.namaLengkap && !prof?.jabatan && !prof?.nip ? 'Biodata belum dilengkapi' : ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700">{s.email}</td>
                      <td className="py-3 px-4 font-semibold text-teal-800">
                        {onUpdateRole ? (
                          <select
                            aria-label={`Ubah peran ${s.name}`}
                            value={s.role}
                            onChange={(e) => onUpdateRole(s, e.target.value as StaffRole)}
                            className="px-2 py-1 border border-slate-300 rounded-lg bg-white text-xs font-semibold text-teal-900 cursor-pointer"
                          >
                            <option value="pejabat">Pejabat</option>
                            <option value="admin">Admin (Penuh)</option>
                          </select>
                        ) : (
                          s.role === 'admin' ? 'Admin (Penuh)' : 'Pejabat'
                        )}
                      </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => onDeleteStaff(s)}
                        aria-label={`Hapus akun ${s.name}`}
                        className="p-1.5 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
