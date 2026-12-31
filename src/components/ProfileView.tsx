import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Mail, MapPin, Phone, RotateCcw, Save, ShieldCheck, UserCircle } from 'lucide-react';
import {
  ADMIN_PERMISSIONS,
  AuthSession,
  FIELD_LIMITS,
  GenderOption,
  StaffProfile,
} from '../types';
import {
  composeTtl,
  emailToStaffId,
  getProfileInitials,
  getStaffRoleLabel,
  isAnyAdminSession,
  isLimitedAdminSession,
  isSuperAdminSession,
  normalizeAdminPermissions,
} from '../lib/letterLogic';

interface Props {
  session: AuthSession;
  profile: StaffProfile | null;
  loading?: boolean;
  onSaveProfile: (data: Omit<StaffProfile, 'createdAt' | 'updatedAt'>) => Promise<void>;
}

const DEFAULT_FORM = (session: AuthSession, profile: StaffProfile | null) => ({
  namaLengkap: profile?.namaLengkap ?? '',
  nip: profile?.nip ?? '',
  jabatan: profile?.jabatan ?? session.staffName ?? '',
  unitKerja: profile?.unitKerja ?? (isAnyAdminSession(session) ? 'Tata Usaha / PTSP' : ''),
  pangkatGolongan: profile?.pangkatGolongan ?? '',
  jenisKelamin: (profile?.jenisKelamin ?? '') as GenderOption,
  tempatLahir: profile?.tempatLahir ?? '',
  tanggalLahir: profile?.tanggalLahir ?? '',
  noHp: profile?.noHp ?? '',
  alamat: profile?.alamat ?? '',
});

export function ProfileView({ session, profile, loading = false, onSaveProfile }: Props) {
  const [form, setForm] = useState(() => DEFAULT_FORM(session, profile));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(DEFAULT_FORM(session, profile));
  }, [session.email, session.staffName, session.role, profile]);

  const initialForm = useMemo(() => DEFAULT_FORM(session, profile), [session, profile]);
  const isDirty = useMemo(
    () =>
      form.namaLengkap !== initialForm.namaLengkap ||
      form.nip !== initialForm.nip ||
      form.jabatan !== initialForm.jabatan ||
      form.unitKerja !== initialForm.unitKerja ||
      form.pangkatGolongan !== initialForm.pangkatGolongan ||
      form.jenisKelamin !== initialForm.jenisKelamin ||
      form.tempatLahir !== initialForm.tempatLahir ||
      form.tanggalLahir !== initialForm.tanggalLahir ||
      form.noHp !== initialForm.noHp ||
      form.alamat !== initialForm.alamat,
    [form, initialForm]
  );

  const displayName = form.namaLengkap.trim() || session.staffName || session.email;
  const initials = getProfileInitials(displayName);
  const ttlPreview = composeTtl(form.tempatLahir, form.tanggalLahir);
  const isSuper = isSuperAdminSession(session);
  const isLimited = isLimitedAdminSession(session);
  const isPenerima = session.role === 'penerima';
  const isAdmin = isSuper || isLimited;
  const roleLabel = isSuper
    ? 'Super Admin (Akses Penuh)'
    : isLimited
      ? 'Admin Terbatas'
      : isPenerima
        ? 'Penerima (Hanya Lihat)'
        : getStaffRoleLabel(session.role);
  const activePerms = isLimited ? normalizeAdminPermissions(session.permissions) : [];

  const handleChange = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleReset = () => {
    setForm(initialForm);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.namaLengkap.trim()) return;
    setSaving(true);
    try {
      await onSaveProfile({
        id: emailToStaffId(session.email),
        email: session.email.toLowerCase(),
        namaLengkap: form.namaLengkap.trim(),
        nip: form.nip.trim(),
        jabatan: form.jabatan.trim(),
        unitKerja: form.unitKerja.trim(),
        pangkatGolongan: form.pangkatGolongan.trim(),
        jenisKelamin: form.jenisKelamin,
        tempatLahir: form.tempatLahir.trim(),
        tanggalLahir: form.tanggalLahir.trim(),
        noHp: form.noHp.trim(),
        alamat: form.alamat.trim(),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="py-7 px-4 sm:px-6 max-w-4xl mx-auto view-enter">
      <div className="mb-6">
        <p className="text-xs font-medium text-emerald-700 mb-1">Pengaturan Akun</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Profil Akun
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Lengkapi dan perbarui nama lengkap beserta biodata akun Anda.
        </p>
      </div>

      {/* Ringkasan Identitas Akun */}
      <div className="surface-card rounded-3xl p-5 sm:p-6 mb-6 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white flex items-center justify-center text-xl font-extrabold tracking-tight shrink-0">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-extrabold text-slate-900 truncate">
              {displayName}
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/80 text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5" />
              {roleLabel}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-mono truncate">
              <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              {session.email}
            </span>
            {form.nip.trim() && (
              <span className="font-mono text-slate-600">NIP: {form.nip.trim()}</span>
            )}
          </div>
          {isLimited && (
            <div className="mt-2">
              <p className="text-[11px] font-semibold text-slate-600 mb-1">Hak akses aktif:</p>
              <div className="flex flex-wrap gap-1">
                {activePerms.length > 0 ? (
                  activePerms.map((pid) => {
                    const label = ADMIN_PERMISSIONS.find((p) => p.id === pid)?.label || pid;
                    return (
                      <span
                        key={pid}
                        className="inline-block px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 text-[10px] font-semibold"
                      >
                        {label}
                      </span>
                    );
                  })
                ) : (
                  <span className="text-[11px] text-rose-600">
                    Belum ada hak akses tambahan yang diaktifkan oleh Super Admin.
                  </span>
                )}
              </div>
            </div>
          )}
          {!isAdmin && (
            <p className="text-[11px] text-slate-500 mt-1.5">
              {isPenerima ? (
                <>
                  Akun penerima hanya melihat surat yang diteruskan ke:{' '}
                  <span className="font-semibold text-slate-700">{session.staffName}</span>
                </>
              ) : (
                <>
                  Akun disposisi terhubung ke tujuan surat:{' '}
                  <span className="font-semibold text-slate-700">{session.staffName}</span>
                </>
              )}
            </p>
          )}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="surface-card rounded-3xl p-6 sm:p-7 space-y-6">
        {loading && (
          <div className="text-xs text-slate-500 py-1">Memuat data profil tersimpan...</div>
        )}

        {/* Bagian 1: Identitas Kepegawaian */}
        <section className="space-y-4">
          <div className="pb-2.5 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <UserCircle className="w-4 h-4 text-emerald-600" />
              Identitas Kepegawaian
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Informasi nama resmi dan jabatan yang tampil pada akun Anda.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="prof-nama" className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Lengkap (beserta gelar jika ada) <span className="text-rose-600">*</span>
              </label>
              <input
                id="prof-nama"
                type="text"
                required
                maxLength={FIELD_LIMITS.nama}
                value={form.namaLengkap}
                onChange={(e) => handleChange('namaLengkap', e.target.value)}
                placeholder="Cth: H. Ahmad Fauzi, S.Pd., M.Pd."
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>

            <div>
              <label htmlFor="prof-email" className="block text-xs font-bold text-slate-700 mb-1.5">
                Email Login
              </label>
              <input
                id="prof-email"
                type="email"
                readOnly
                value={session.email}
                className="w-full px-4 py-2.5 rounded-xl text-sm font-mono bg-slate-100 text-slate-500 border border-slate-200 cursor-not-allowed"
              />
              <p className="text-[11px] text-slate-400 mt-1">
                Email digunakan untuk autentikasi dan tidak dapat diubah di sini.
              </p>
            </div>

            <div>
              <label htmlFor="prof-nip" className="block text-xs font-bold text-slate-700 mb-1.5">
                NIP / NUPTK / PegID
              </label>
              <input
                id="prof-nip"
                type="text"
                maxLength={FIELD_LIMITS.kepalaNip}
                value={form.nip}
                onChange={(e) => handleChange('nip', e.target.value)}
                placeholder="Cth: 198504122011011005"
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
              />
            </div>

            <div>
              <label htmlFor="prof-jabatan" className="block text-xs font-bold text-slate-700 mb-1.5">
                Jabatan / Posisi
              </label>
              <input
                id="prof-jabatan"
                type="text"
                maxLength={FIELD_LIMITS.jabatan}
                value={form.jabatan}
                onChange={(e) => handleChange('jabatan', e.target.value)}
                placeholder="Cth: Staf Tata Usaha / Wakamad"
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>

            <div>
              <label htmlFor="prof-unit" className="block text-xs font-bold text-slate-700 mb-1.5">
                Unit Kerja / Bidang
              </label>
              <input
                id="prof-unit"
                type="text"
                maxLength={FIELD_LIMITS.unitKerja}
                value={form.unitKerja}
                onChange={(e) => handleChange('unitKerja', e.target.value)}
                placeholder="Cth: Tata Usaha / PTSP"
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prof-pangkat" className="block text-xs font-bold text-slate-700 mb-1.5">
                Pangkat / Golongan Ruang
              </label>
              <input
                id="prof-pangkat"
                type="text"
                maxLength={FIELD_LIMITS.kepalaPangkat}
                value={form.pangkatGolongan}
                onChange={(e) => handleChange('pangkatGolongan', e.target.value)}
                placeholder="Cth: Penata Muda Tk. I, III/b"
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>
          </div>
        </section>

        {/* Bagian 2: Data Pribadi & Kontak */}
        <section className="space-y-4 pt-2">
          <div className="pb-2.5 border-b border-slate-100">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Calendar className="w-4 h-4 text-emerald-600" />
              Data Pribadi &amp; Kontak
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Lengkapi tempat &amp; tanggal lahir, nomor WhatsApp, dan alamat domisili.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prof-gender" className="block text-xs font-bold text-slate-700 mb-1.5">
                Jenis Kelamin
              </label>
              <select
                id="prof-gender"
                value={form.jenisKelamin}
                onChange={(e) => handleChange('jenisKelamin', e.target.value as GenderOption)}
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm bg-white"
              >
                <option value="">Pilih jenis kelamin</option>
                <option value="Laki-laki">Laki-laki</option>
                <option value="Perempuan">Perempuan</option>
              </select>
            </div>

            <div>
              <label htmlFor="prof-hp" className="block text-xs font-bold text-slate-700 mb-1.5">
                Nomor WhatsApp / HP
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="prof-hp"
                  type="tel"
                  maxLength={FIELD_LIMITS.kontak}
                  value={form.noHp}
                  onChange={(e) => handleChange('noHp', e.target.value)}
                  placeholder="Cth: 081234567890"
                  className="w-full pl-10 pr-4 py-2.5 field-input rounded-xl text-sm font-mono"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prof-tempat-lahir" className="block text-xs font-bold text-slate-700 mb-1.5">
                Tempat Lahir
              </label>
              <input
                id="prof-tempat-lahir"
                type="text"
                maxLength={FIELD_LIMITS.tempatLahir}
                value={form.tempatLahir}
                onChange={(e) => handleChange('tempatLahir', e.target.value)}
                placeholder="Cth: Makassar"
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>

            <div>
              <label htmlFor="prof-tanggal-lahir" className="block text-xs font-bold text-slate-700 mb-1.5">
                Tanggal Lahir
              </label>
              <input
                id="prof-tanggal-lahir"
                type="date"
                value={form.tanggalLahir}
                onChange={(e) => handleChange('tanggalLahir', e.target.value)}
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm bg-white"
              />
              {ttlPreview && (
                <p className="text-[11px] text-emerald-700 font-medium mt-1">
                  Tercatat: {ttlPreview}
                </p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prof-alamat" className="block text-xs font-bold text-slate-700 mb-1.5">
                Alamat Lengkap
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                <textarea
                  id="prof-alamat"
                  rows={3}
                  maxLength={FIELD_LIMITS.alamat}
                  value={form.alamat}
                  onChange={(e) => handleChange('alamat', e.target.value)}
                  placeholder="Nama jalan, RT/RW, kelurahan, kecamatan, kota"
                  className="w-full pl-10 pr-4 py-2.5 field-input rounded-xl text-sm resize-y"
                />
              </div>
            </div>
          </div>
        </section>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-3 pt-4 border-t border-slate-100">
          {isDirty && (
            <button
              type="button"
              onClick={handleReset}
              disabled={saving}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Batal Perubahan
            </button>
          )}
          <button
            type="submit"
            disabled={saving || !form.namaLengkap.trim()}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs sm:text-sm font-bold rounded-xl transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Menyimpan...' : 'Simpan Profil Akun'}
          </button>
        </div>
      </form>
    </div>
  );
}
