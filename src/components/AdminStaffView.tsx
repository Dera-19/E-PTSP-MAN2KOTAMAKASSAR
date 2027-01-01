import React, { useState } from 'react';
import {
  Check,
  CheckSquare,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Pencil,
  RefreshCw,
  Shield,
  ShieldAlert,
  Square,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  ADMIN_PERMISSION_IDS,
  ADMIN_PERMISSIONS,
  AdminPermission,
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_TUJUAN_DISPOSISI,
  FIELD_LIMITS,
  StaffMember,
  StaffProfile,
  StaffRole,
} from '../types';
import { emailToStaffId, getStaffRoleLabel, normalizeAdminPermissions } from '../lib/letterLogic';

interface Props {
  staffList: StaffMember[];
  profilesMap?: Record<string, StaffProfile>;
  onAddStaff: (
    email: string,
    name: string,
    role: StaffRole,
    password?: string,
    permissions?: AdminPermission[]
  ) => Promise<boolean>;
  onUpdateAccess: (
    staff: StaffMember,
    name: string,
    role: StaffRole,
    permissions: AdminPermission[],
    newPassword?: string
  ) => Promise<boolean>;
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
  'Staf Loket PTSP',
  'Staf Arsip & Penomoran',
];

function PermissionChecklist({
  selected,
  onChange,
  idPrefix,
}: {
  selected: AdminPermission[];
  onChange: (next: AdminPermission[]) => void;
  idPrefix: string;
}) {
  const isReadOnlyChecked = selected.includes('tidak_bisa_edit');
  const editablePermissionIds = ADMIN_PERMISSION_IDS.filter((id) => id !== 'tidak_bisa_edit');

  const toggle = (id: AdminPermission) => {
    const next = selected.includes(id)
      ? selected.filter((item) => item !== id)
      : [...selected, id];
    onChange(normalizeAdminPermissions(next));
  };

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-amber-700" />
            Daftar Hak Akses Admin Terbatas
          </p>
          <p className="text-[11px] text-amber-800/90 mt-0.5">
            Menu dan tombol yang tidak dicentang akan otomatis disembunyikan dan diblokir.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => onChange([...editablePermissionIds])}
            className="text-emerald-700 hover:text-emerald-900 underline underline-offset-2 cursor-pointer"
          >
            Centang Semua
          </button>
          <span className="text-amber-300">|</span>
          <button
            type="button"
            onClick={() => onChange([])}
            className="text-slate-600 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
          >
            Kosongkan
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2">
        {ADMIN_PERMISSIONS.map((perm) => {
          const isReadOnlyOption = perm.id === 'tidak_bisa_edit';
          const checked = selected.includes(perm.id);
          const inputId = `${idPrefix}-${perm.id}`;
          return (
            <label
              key={perm.id}
              htmlFor={inputId}
              className={`flex items-start gap-2.5 p-2.5 rounded-xl border transition-colors cursor-pointer select-none ${
                isReadOnlyOption
                  ? checked
                    ? 'bg-rose-50 border-rose-300 text-rose-950'
                    : 'bg-white/80 border-rose-200/80 text-slate-800 hover:bg-rose-50/40'
                  : checked
                    ? 'bg-white border-emerald-300 text-slate-900'
                    : 'bg-white/60 border-amber-200/80 text-slate-700 hover:bg-white'
              }`}
            >
              <input
                id={inputId}
                type="checkbox"
                checked={checked}
                onChange={() => toggle(perm.id)}
                className="sr-only"
              />
              {checked ? (
                <CheckSquare
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    isReadOnlyOption ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                />
              ) : (
                <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              )}
              <span className="min-w-0 leading-snug">
                <span className="flex items-center gap-1.5 text-xs font-bold">
                  {isReadOnlyOption && <Lock className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
                  <span>{perm.label}</span>
                </span>
                <span className="block text-[11px] text-slate-500 mt-0.5">{perm.description}</span>
              </span>
            </label>
          );
        })}
      </div>

      {isReadOnlyChecked && (
        <div className="text-[11px] text-rose-800 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2.5 font-medium leading-relaxed space-y-1">
          <p>
            <strong>Pembatasan Aktif:</strong> Akun ini tetap dapat menjalankan izin surat di atas yang dicentang, tetapi <strong>diblokir di layar maupun server</strong> untuk mengedit:
          </p>
          <ul className="list-disc pl-4 space-y-0.5 text-rose-800/95">
            <li>Kelola Informasi &amp; Poster PMBM</li>
            <li>Kelola Akun Pengelola</li>
            <li>Kelola Format Surat Tambahan</li>
            <li>Mengganti file Sertifikat Akreditasi Madrasah</li>
            <li>Konfigurasi Penandatangan (Pejabat Atas &amp; Penandatangan TTD)</li>
          </ul>
        </div>
      )}

      <p className="text-[11px] text-emerald-900 bg-emerald-50/80 border border-emerald-200 rounded-xl px-3 py-2 font-medium leading-relaxed">
        Akses dasar otomatis: setiap akun Admin Terbatas selalu dapat <strong>meneruskan surat masuk ke pejabat</strong> dan <strong>memberi nomor surat</strong> (masuk &amp; keluar).
      </p>

      <p className="text-[11px] text-amber-900 font-medium">
        Catatan keamanan: Admin Terbatas tidak dapat mengakses menu Manajemen Admin maupun Pengaturan TTD/Sistem.
      </p>
    </div>
  );
}

export function AdminStaffView({
  staffList,
  profilesMap = {},
  onAddStaff,
  onUpdateAccess,
  onDeleteStaff,
}: Props) {
  const adminMainProfile = profilesMap[emailToStaffId(BOOTSTRAPPED_ADMIN_EMAIL)];
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<StaffRole>('admin_terbatas');
  const [permissions, setPermissions] = useState<AdminPermission[]>([
    'kelola_surat',
    'disposisi_surat',
    'penomoran_surat',
  ]);
  const [saving, setSaving] = useState(false);

  // Edit modal state
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<StaffRole>('admin_terbatas');
  const [editPermissions, setEditPermissions] = useState<AdminPermission[]>([]);
  const [editNewPassword, setEditNewPassword] = useState('');
  const [showEditPassword, setShowEditPassword] = useState(true);
  const [copiedEditPwd, setCopiedEditPwd] = useState(false);
  const [editPwdError, setEditPwdError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Reset password modal state (held in memory only, cleared on close)
  const [resetStaff, setResetStaff] = useState<StaffMember | null>(null);
  const [resetPassword, setResetPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(true);
  const [copiedReset, setCopiedReset] = useState(false);
  const [savingReset, setSavingReset] = useState(false);
  const [resetError, setResetError] = useState('');

  const permLabelMap = Object.fromEntries(
    ADMIN_PERMISSIONS.map((p) => [p.id, p.label])
  ) as Record<AdminPermission, string>;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;
    if (password.length < 6) return;
    setSaving(true);
    try {
      const ok = await onAddStaff(
        email.trim(),
        name.trim(),
        role,
        password,
        role === 'admin_terbatas' ? permissions : []
      );
      if (ok) {
        setName('');
        setEmail('');
        setPassword('');
        setRole('admin_terbatas');
        setPermissions(['kelola_surat', 'disposisi_surat', 'penomoran_surat']);
      }
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (staff: StaffMember) => {
    setEditingStaff(staff);
    setEditName(staff.name);
    setEditRole(staff.role);
    setEditPermissions(
      staff.role === 'admin_terbatas'
        ? normalizeAdminPermissions(staff.permissions)
        : ['kelola_surat']
    );
    setEditNewPassword('');
    setShowEditPassword(true);
    setCopiedEditPwd(false);
    setEditPwdError('');
  };

  const closeEditModal = () => {
    if (savingEdit) return;
    setEditingStaff(null);
    setEditNewPassword('');
    setCopiedEditPwd(false);
    setEditPwdError('');
  };

  const handleCopyEditPassword = async () => {
    if (!editNewPassword) return;
    try {
      await navigator.clipboard.writeText(editNewPassword);
      setCopiedEditPwd(true);
      setTimeout(() => setCopiedEditPwd(false), 1800);
    } catch {
      setCopiedEditPwd(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStaff || !editName.trim()) return;
    if (editNewPassword && editNewPassword.length < 6) {
      setEditPwdError('Sandi baru minimal 6 karakter.');
      return;
    }
    setEditPwdError('');
    setSavingEdit(true);
    try {
      const ok = await onUpdateAccess(
        editingStaff,
        editName.trim(),
        editRole,
        editRole === 'admin_terbatas' ? editPermissions : [],
        editNewPassword || undefined
      );
      if (ok) {
        setEditingStaff(null);
        setEditNewPassword('');
        setCopiedEditPwd(false);
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const generateStrongPassword = () => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
    const bytes = new Uint32Array(12);
    window.crypto.getRandomValues(bytes);
    let out = '';
    for (let i = 0; i < bytes.length; i += 1) {
      out += alphabet[bytes[i] % alphabet.length];
    }
    return out;
  };

  const openResetModal = (staff: StaffMember) => {
    setResetStaff(staff);
    setResetPassword('');
    setShowResetPassword(true);
    setCopiedReset(false);
    setResetError('');
  };

  const closeResetModal = () => {
    if (savingReset) return;
    setResetStaff(null);
    setResetPassword('');
    setCopiedReset(false);
    setResetError('');
  };

  const handleCopyResetPassword = async () => {
    if (!resetPassword) return;
    try {
      await navigator.clipboard.writeText(resetPassword);
      setCopiedReset(true);
      setTimeout(() => setCopiedReset(false), 1800);
    } catch {
      setCopiedReset(false);
    }
  };

  const handleSaveResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetStaff) return;
    if (resetPassword.length < 6) {
      setResetError('Sandi baru minimal 6 karakter.');
      return;
    }
    setResetError('');
    setSavingReset(true);
    try {
      const perms =
        resetStaff.role === 'admin_terbatas'
          ? normalizeAdminPermissions(resetStaff.permissions)
          : [];
      const ok = await onUpdateAccess(
        resetStaff,
        resetStaff.name,
        resetStaff.role,
        perms,
        resetPassword
      );
      if (ok) {
        setResetStaff(null);
        setResetPassword('');
        setCopiedReset(false);
      }
    } finally {
      setSavingReset(false);
    }
  };

  const roleCategoryOf = (r: StaffRole): 'admin' | 'pejabat' | 'penerima' =>
    r === 'admin' || r === 'admin_terbatas' ? 'admin' : r;

  const renderRoleBadge = (r: StaffRole) => {
    if (r === 'admin') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold whitespace-nowrap">
          <Shield className="w-3 h-3" />
          Super Admin
        </span>
      );
    }
    if (r === 'admin_terbatas') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-bold whitespace-nowrap">
          <ShieldAlert className="w-3 h-3" />
          Admin Terbatas
        </span>
      );
    }
    if (r === 'penerima') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-200 text-[11px] font-bold whitespace-nowrap">
          <Eye className="w-3 h-3" />
          Penerima
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-[11px] font-bold whitespace-nowrap">
        Pejabat
      </span>
    );
  };

  const renderAdminAccessChooser = (
    currentRole: StaffRole,
    onSelect: (next: 'admin' | 'admin_terbatas') => void,
    idPrefix: string
  ) => (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2">
      <p className="text-xs font-bold text-slate-800">Pilih Tingkat Akses Admin</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <label
          htmlFor={`${idPrefix}-full`}
          className={`flex items-start gap-2.5 p-2.5 rounded-xl border transition-colors cursor-pointer select-none ${
            currentRole === 'admin'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <input
            id={`${idPrefix}-full`}
            type="checkbox"
            checked={currentRole === 'admin'}
            onChange={() => onSelect('admin')}
            className="sr-only"
          />
          {currentRole === 'admin' ? (
            <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          )}
          <span className="min-w-0 leading-snug">
            <span className="block text-xs font-bold">Akses Penuh</span>
            <span className="block text-[10px] text-slate-500 mt-0.5">Super Admin (semua fitur)</span>
          </span>
        </label>
        <label
          htmlFor={`${idPrefix}-limited`}
          className={`flex items-start gap-2.5 p-2.5 rounded-xl border transition-colors cursor-pointer select-none ${
            currentRole === 'admin_terbatas'
              ? 'bg-amber-50 border-amber-300 text-amber-950'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <input
            id={`${idPrefix}-limited`}
            type="checkbox"
            checked={currentRole === 'admin_terbatas'}
            onChange={() => onSelect('admin_terbatas')}
            className="sr-only"
          />
          {currentRole === 'admin_terbatas' ? (
            <CheckSquare className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          ) : (
            <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          )}
          <span className="min-w-0 leading-snug">
            <span className="block text-xs font-bold">Akses Terbatas</span>
            <span className="block text-[10px] text-slate-500 mt-0.5">Pilih izin per fitur</span>
          </span>
        </label>
      </div>
    </div>
  );

  return (
    <div className="py-7 px-4 sm:px-6 max-w-6xl mx-auto view-enter">
      <div className="mb-6">
        <p className="text-xs font-medium text-emerald-700 mb-1">Manajemen Admin &amp; Hak Akses</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Kelola Akun Pengelola
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Atur akun <strong>Admin</strong> (Akses Penuh / Terbatas), <strong>Pejabat</strong> (disposisi surat), dan <strong>Penerima</strong> (hanya melihat surat yang diteruskan, cth: Pembina).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="surface-card rounded-3xl p-6 lg:col-span-5 h-fit space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-emerald-600" />
              Tambah Akun Pengelola
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Akun baru otomatis didaftarkan ke sistem tanpa mengeluarkan sesi login Super Admin Anda.
            </p>
          </div>

          <div>
            <label htmlFor="staff-name" className="block text-xs font-bold text-slate-700 mb-1.5">
              Jabatan / Label Pengguna <span className="text-rose-600">*</span>
            </label>
            <input
              id="staff-name"
              type="text"
              required
              list="jabatan-list"
              maxLength={FIELD_LIMITS.staffName}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Cth: Staf Loket PTSP / Wakamad Humas"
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
              placeholder="Cth: petugas@man2kotamakassar.sch.id"
              className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
            />
          </div>

          <div>
            <label htmlFor="staff-password" className="block text-xs font-bold text-slate-700 mb-1.5">
              Password Awal <span className="text-rose-600">*</span>{' '}
              <span className="font-normal text-slate-400">(min. 6 karakter)</span>
            </label>
            <div className="relative">
              <input
                id="staff-password"
                type={showPassword ? 'text' : 'password'}
                required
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
              Password dienkripsi aman di server database MySQL.
            </p>
          </div>

          <div>
            <label htmlFor="staff-role" className="block text-xs font-bold text-slate-700 mb-1.5">
              Peran Akun <span className="text-rose-600">*</span>
            </label>
            <select
              id="staff-role"
              value={roleCategoryOf(role)}
              onChange={(e) => {
                const cat = e.target.value as 'admin' | 'pejabat' | 'penerima';
                if (cat === 'admin') {
                  setRole(role === 'admin' ? 'admin' : 'admin_terbatas');
                } else {
                  setRole(cat);
                }
              }}
              className="w-full px-4 py-2.5 field-input rounded-xl text-sm bg-white"
            >
              <option value="admin">Admin</option>
              <option value="pejabat">Pejabat</option>
              <option value="penerima">Penerima</option>
            </select>
          </div>

          {roleCategoryOf(role) === 'admin' &&
            renderAdminAccessChooser(role, (next) => setRole(next), 'create-admin-access')}

          {role === 'admin' && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-900">
              <p className="font-bold">Akses Penuh Super Admin</p>
              <p className="text-[11px] text-emerald-800 mt-0.5 leading-relaxed">
                Dapat mengakses seluruh menu, melihat semua data, mengubah pengaturan sistem &amp; TTD, serta menambah, mengedit, atau menghapus akun admin lain.
              </p>
            </div>
          )}

          {role === 'admin_terbatas' && (
            <PermissionChecklist
              selected={permissions}
              onChange={setPermissions}
              idPrefix="create-perm"
            />
          )}

          {role === 'penerima' && (
            <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs text-sky-900">
              <p className="font-bold">Akun Penerima (Hanya Lihat)</p>
              <p className="text-[11px] text-sky-800 mt-0.5 leading-relaxed">
                Cocok untuk Pembina OSIS, Pembina Klub, atau Guru Mapel. Akun ini hanya dapat melihat dan mengunduh surat yang diteruskan oleh Admin atau Pejabat (tanpa tombol disposisi, edit, atau hapus).
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-bold rounded-xl text-sm transition-colors cursor-pointer"
          >
            {saving ? 'Menyimpan...' : 'Daftarkan Akun'}
          </button>
        </form>

        <div className="surface-card rounded-3xl p-6 lg:col-span-7">
          <div className="pb-3 mb-4 border-b border-slate-100 space-y-2.5">
            <div>
              <h2 className="text-base font-bold text-slate-900">Daftar Akun Pengelola Aktif</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Akun utama (<span className="font-mono">{BOOTSTRAPPED_ADMIN_EMAIL}</span>) selalu berstatus <strong>Super Admin</strong>. Klik tombol edit untuk mengatur peran dan daftar centang hak akses akun lainnya.
              </p>
            </div>
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] text-emerald-900 leading-relaxed">
              <Lock className="w-3.5 h-3.5 mt-0.5 shrink-0 text-emerald-700" />
              <span>
                Demi keamanan, sandi akun dienkripsi satu arah sehingga <strong>sandi lama tidak dapat dilihat</strong>. Jika pengguna lupa sandi, klik ikon <strong>Kunci (Reset Sandi)</strong> untuk membuat sandi baru lalu salin dan kirimkan ke pengguna.
              </span>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-900 text-white">
                <tr>
                  <th className="py-3 px-4 font-semibold">Nama / Jabatan</th>
                  <th className="py-3 px-4 font-semibold">Email</th>
                  <th className="py-3 px-4 font-semibold">Sandi Akun</th>
                  <th className="py-3 px-4 font-semibold">Peran &amp; Hak Akses</th>
                  <th className="py-3 px-4 font-semibold text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                <tr>
                  <td className="py-3 px-4">
                    <div className="font-semibold text-slate-900">
                      {adminMainProfile?.namaLengkap || 'Super Admin Utama'}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {adminMainProfile?.jabatan || 'Admin Utama'}
                      {adminMainProfile?.nip ? ` · NIP ${adminMainProfile.nip}` : ''}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-slate-700">{BOOTSTRAPPED_ADMIN_EMAIL}</td>
                  <td className="py-3 px-4">
                    <div className="font-mono text-slate-500 tracking-widest leading-none">••••••••</div>
                    <div className="text-[10px] text-slate-400 mt-1">Ubah di Profil Akun</div>
                  </td>
                  <td className="py-3 px-4">
                    {renderRoleBadge('admin')}
                    <div className="text-[11px] text-slate-500 mt-1">Seluruh menu &amp; pengaturan sistem</div>
                  </td>
                  <td className="py-3 px-4 text-center text-slate-400">Tetap</td>
                </tr>
                {staffList
                  .filter(
                    (s) => s.email.trim().toLowerCase() !== BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
                  )
                  .map((s) => {
                    const prof = profilesMap[s.id];
                    const activePerms =
                      s.role === 'admin_terbatas' ? normalizeAdminPermissions(s.permissions) : [];
                    return (
                      <tr key={s.id} className="hover:bg-slate-50 align-top">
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
                        <td className="py-3 px-4 font-mono text-slate-700 break-all">{s.email}</td>
                        <td className="py-3 px-4">
                          <div className="font-mono text-slate-500 tracking-widest leading-none">
                            {s.hasPassword === false ? 'Belum diatur' : '••••••••'}
                          </div>
                          <div className="mt-1.5 flex items-center gap-1.5">
                            <span
                              className={`text-[10px] font-medium ${
                                s.hasPassword === false ? 'text-amber-700' : 'text-emerald-700'
                              }`}
                            >
                              {s.hasPassword === false ? 'Perlu sandi' : 'Terenkripsi'}
                            </span>
                            <button
                              type="button"
                              onClick={() => openResetModal(s)}
                              aria-label={`Ubah sandi ${s.name}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 text-[10px] font-bold cursor-pointer transition-colors whitespace-nowrap"
                            >
                              <KeyRound className="w-2.5 h-2.5" />
                              Ubah Sandi
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {renderRoleBadge(s.role)}
                          {s.role === 'admin' && (
                            <div className="text-[11px] text-slate-500 mt-1">Akses penuh semua menu</div>
                          )}
                          {s.role === 'pejabat' && (
                            <div className="text-[11px] text-slate-500 mt-1">Panel disposisi surat masuk</div>
                          )}
                          {s.role === 'penerima' && (
                            <div className="text-[11px] text-slate-500 mt-1">Hanya melihat surat yang diteruskan</div>
                          )}
                          {s.role === 'admin_terbatas' && (
                            <div className="mt-1.5 space-y-1">
                              <div className="flex flex-wrap gap-1">
                                {activePerms.length > 0 ? (
                                  activePerms.map((pid) => (
                                    <span
                                      key={pid}
                                      className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-medium ${
                                        pid === 'tidak_bisa_edit'
                                          ? 'bg-rose-50 text-rose-800 border-rose-200 font-bold'
                                          : 'bg-slate-100 text-slate-700 border-slate-200'
                                      }`}
                                    >
                                      {permLabelMap[pid]}
                                    </span>
                                  ))
                                ) : (
                                  <span className="text-[11px] text-rose-600 font-medium">
                                    Belum ada akses tambahan dipilih
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-emerald-700 font-medium">
                                Dasar otomatis: Teruskan ke Pejabat &amp; Penomoran Surat
                              </div>
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(s)}
                              aria-label={`Edit hak akses ${s.name}`}
                              title="Edit peran, hak akses & sandi"
                              className="p-1.5 bg-amber-50 hover:bg-amber-500 text-amber-800 hover:text-white border border-amber-200 rounded-lg cursor-pointer transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteStaff(s)}
                              aria-label={`Hapus akun ${s.name}`}
                              title="Hapus akun"
                              className="p-1.5 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 rounded-lg cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                {staffList.filter(
                  (s) => s.email.trim().toLowerCase() !== BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()
                ).length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-8 px-4 text-center text-slate-400">
                      Belum ada akun pengelola tambahan yang terdaftar.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Modal Edit Peran & Hak Akses */}
      {editingStaff && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-staff-title"
        >
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-3">
              <div>
                <h3 id="edit-staff-title" className="text-base font-extrabold text-slate-900">
                  Edit Peran &amp; Hak Akses
                </h3>
                <p className="text-xs font-mono text-slate-500 mt-0.5 break-all">
                  {editingStaff.email}
                </p>
              </div>
              <button
                type="button"
                onClick={closeEditModal}
                aria-label="Tutup"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="flex flex-col flex-1 min-h-0">
              <div className="p-6 space-y-4 overflow-y-auto flex-1">
                <div>
                  <label htmlFor="edit-staff-name" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Jabatan / Label Pengguna <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="edit-staff-name"
                    type="text"
                    required
                    list="jabatan-list"
                    maxLength={FIELD_LIMITS.staffName}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="edit-staff-role" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Peran Akun ({getStaffRoleLabel(editRole)})
                  </label>
                  <select
                    id="edit-staff-role"
                    value={roleCategoryOf(editRole)}
                    onChange={(e) => {
                      const cat = e.target.value as 'admin' | 'pejabat' | 'penerima';
                      if (cat === 'admin') {
                        setEditRole(editRole === 'admin' ? 'admin' : 'admin_terbatas');
                      } else {
                        setEditRole(cat);
                      }
                    }}
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm bg-white"
                  >
                    <option value="admin">Admin</option>
                    <option value="pejabat">Pejabat</option>
                    <option value="penerima">Penerima</option>
                  </select>
                </div>

                {roleCategoryOf(editRole) === 'admin' &&
                  renderAdminAccessChooser(editRole, (next) => setEditRole(next), 'edit-admin-access')}

                {editRole === 'admin' && (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-900">
                    Akun ini akan memiliki akses penuh ke seluruh menu, data, pengaturan sistem, dan Manajemen Admin.
                  </div>
                )}

                {editRole === 'admin_terbatas' && (
                  <PermissionChecklist
                    selected={editPermissions}
                    onChange={setEditPermissions}
                    idPrefix="edit-perm"
                  />
                )}

                {editRole === 'penerima' && (
                  <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-3.5 text-xs text-sky-900">
                    Akun ini hanya dapat melihat dan mengunduh surat yang diteruskan oleh Admin atau Pejabat.
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="edit-staff-password"
                      className="block text-xs font-bold text-slate-700"
                    >
                      Ubah Sandi Akun <span className="text-slate-400 font-normal">(opsional)</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setEditNewPassword(generateStrongPassword());
                        setShowEditPassword(true);
                        setCopiedEditPwd(false);
                        setEditPwdError('');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Buat Otomatis
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="edit-staff-password"
                      type={showEditPassword ? 'text' : 'password'}
                      maxLength={128}
                      autoComplete="new-password"
                      placeholder="Kosongkan jika tidak ingin mengubah sandi"
                      value={editNewPassword}
                      onChange={(e) => {
                        setEditNewPassword(e.target.value);
                        setCopiedEditPwd(false);
                        if (editPwdError) setEditPwdError('');
                      }}
                      className="w-full pl-4 pr-20 py-2.5 field-input rounded-xl text-sm font-mono"
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleCopyEditPassword}
                        disabled={!editNewPassword}
                        title="Salin sandi baru"
                        aria-label="Salin sandi baru"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 disabled:opacity-40 cursor-pointer"
                      >
                        {copiedEditPwd ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowEditPassword((v) => !v)}
                        title={showEditPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                        aria-label={showEditPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
                      >
                        {showEditPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  {editPwdError && (
                    <p className="text-[11px] text-rose-600 font-medium mt-1">{editPwdError}</p>
                  )}
                  {copiedEditPwd && (
                    <p className="text-[11px] text-emerald-700 font-medium mt-1">
                      Sandi baru disalin. Silakan kirimkan ke pengguna setelah disimpan.
                    </p>
                  )}
                  <p className="text-[11px] text-slate-500 mt-1">
                    Sandi lama terenkripsi satu arah sehingga tidak dapat dilihat. Isi kolom ini untuk mengganti sandi pengguna.
                  </p>
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={closeEditModal}
                  disabled={savingEdit}
                  className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingEdit || !editName.trim()}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  {savingEdit ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Reset Sandi Pengguna */}
      {resetStaff && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-password-title"
        >
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-3">
              <div>
                <h3 id="reset-password-title" className="text-base font-extrabold text-slate-900">
                  Atur Ulang Sandi Pengguna
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">{resetStaff.name}</p>
                <p className="text-xs font-mono text-slate-500 break-all">{resetStaff.email}</p>
              </div>
              <button
                type="button"
                onClick={closeResetModal}
                aria-label="Tutup"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveResetPassword}>
              <div className="p-6 space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label
                      htmlFor="reset-staff-password"
                      className="block text-xs font-bold text-slate-700"
                    >
                      Sandi Baru (minimal 6 karakter) <span className="text-rose-600">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setResetPassword(generateStrongPassword());
                        setShowResetPassword(true);
                        setCopiedReset(false);
                        setResetError('');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Buat Otomatis
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="reset-staff-password"
                      type={showResetPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      maxLength={128}
                      autoComplete="new-password"
                      placeholder="Masukkan sandi baru..."
                      value={resetPassword}
                      onChange={(e) => {
                        setResetPassword(e.target.value);
                        setCopiedReset(false);
                        if (resetError) setResetError('');
                      }}
                      className="w-full pl-4 pr-20 py-2.5 field-input rounded-xl text-sm font-mono"
                    />
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                      <button
                        type="button"
                        onClick={handleCopyResetPassword}
                        disabled={!resetPassword}
                        title="Salin sandi baru"
                        aria-label="Salin sandi baru"
                        className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 disabled:opacity-40 cursor-pointer"
                      >
                        {copiedReset ? (
                          <Check className="w-4 h-4 text-emerald-600" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowResetPassword((v) => !v)}
                        title={showResetPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                        aria-label={showResetPassword ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
                      >
                        {showResetPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  {resetError && (
                    <p className="text-[11px] text-rose-600 font-medium mt-1">{resetError}</p>
                  )}
                  {copiedReset && (
                    <p className="text-[11px] text-emerald-700 font-medium mt-1">
                      Sandi baru disalin ke clipboard. Silakan kirimkan ke pengguna.
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-[11px] text-amber-900 leading-relaxed">
                  Pastikan Anda sudah menyalin sandi baru sebelum menyimpan. Setelah disimpan, sandi langsung dienkripsi di database MySQL dan tidak dapat ditampilkan kembali.
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={closeResetModal}
                  disabled={savingReset}
                  className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingReset || resetPassword.length < 6}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  {savingReset ? 'Menyimpan...' : 'Simpan Sandi Baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
