import {
  ArrowRightLeft,
  Award,
  BadgeCheck,
  Bell,
  BellOff,
  CalendarOff,
  ClipboardList,
  DoorOpen,
  Eye,
  FilePlus2,
  FileSignature,
  FileWarning,
  GraduationCap,
  Home,
  Inbox,
  LogOut,
  MailCheck,
  MessageSquareWarning,
  PenTool,
  SearchCheck,
  Send,
  ShieldCheck,
  UserCheck,
  UserCircle,
  UserPlus,
} from 'lucide-react';
import { AppTab, AuthSession } from '../types';
import {
  canAccessAdminTab,
  getDefaultAdminTab,
  getStaffRoleLabel,
  isAnyAdminSession,
} from '../lib/letterLogic';

interface Props {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  session: AuthSession | null;
  profileDisplayName?: string;
  onLogout: () => void;
  badgeIncoming: number;
  badgeRequests: number;
  badgeIzinKeluar?: number;
  badgeCuti?: number;
  badgeDumas?: number;
  badgePejabat: number;
  badgeNotification?: number;
  visitCount?: number | null;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  session,
  profileDisplayName,
  onLogout,
  badgeIncoming,
  badgeRequests,
  badgeIzinKeluar = 0,
  badgeCuti = 0,
  badgeDumas = 0,
  badgePejabat,
  badgeNotification = 0,
  visitCount = null,
  soundEnabled = true,
  onToggleSound,
}: Props) {
  const isAdmin = isAnyAdminSession(session);
  const isPejabat = session?.role === 'pejabat';
  const isPenerima = session?.role === 'penerima';
  const isLoggedInStaff = isAdmin || isPejabat || isPenerima;
  const shownName = profileDisplayName?.trim() || session?.staffName || '';
  const roleShortLabel = getStaffRoleLabel(session?.role);

  const publicItems: Array<{ id: AppTab; label: string; shortLabel: string; Icon: typeof Home }> = [
    { id: 'home', label: 'Beranda', shortLabel: 'Beranda', Icon: Home },
    { id: 'user', label: 'Kirim Surat', shortLabel: 'Kirim', Icon: Send },
    { id: 'req-user', label: 'Permohonan Surat', shortLabel: 'Mohon', Icon: FileSignature },
    { id: 'legalisir', label: 'Legalisasi Ijazah/Rapor', shortLabel: 'Legalisasi', Icon: BadgeCheck },
    { id: 'legalisir-akreditasi', label: 'Legalisasi Sertifikat Akreditasi', shortLabel: 'Akreditasi', Icon: Award },
    { id: 'pengganti-ijazah', label: 'Pengganti Ijazah/STTB', shortLabel: 'Pengganti', Icon: FileWarning },
    { id: 'mutasi-masuk', label: 'Mutasi Masuk', shortLabel: 'Mutasi', Icon: ArrowRightLeft },
    { id: 'pmbm', label: 'PMBM / PPDB', shortLabel: 'PMBM', Icon: GraduationCap },
    { id: 'tracking', label: 'Lacak Layanan', shortLabel: 'Lacak', Icon: SearchCheck },
  ];

  const adminMenuItems: Array<{
    id: AppTab;
    label: string;
    shortLabel: string;
    Icon: typeof Home;
    badge?: number;
  }> = ([
    { id: 'admin', label: 'Kotak Masuk', shortLabel: 'Masuk', Icon: Inbox, badge: badgeIncoming },
    { id: 'req-admin', label: 'Kelola Permintaan', shortLabel: 'Kelola', Icon: ClipboardList, badge: badgeRequests },
    { id: 'balasan-admin', label: 'Balasan Kegiatan', shortLabel: 'Balasan', Icon: MailCheck },
    { id: 'izin-keluar-admin', label: 'Izin Keluar', shortLabel: 'Izin', Icon: DoorOpen, badge: badgeIzinKeluar },
    { id: 'cuti-admin', label: 'Pengajuan Cuti', shortLabel: 'Cuti', Icon: CalendarOff, badge: badgeCuti },
    { id: 'dumas-admin', label: 'Aduan Masyarakat', shortLabel: 'Dumas', Icon: MessageSquareWarning, badge: badgeDumas },
    { id: 'pmbm-admin', label: 'PMBM / PPDB', shortLabel: 'PMBM', Icon: GraduationCap },
  ] as const).filter((item) => canAccessAdminTab(session, item.id)) as Array<{
    id: AppTab;
    label: string;
    shortLabel: string;
    Icon: typeof Home;
    badge?: number;
  }>;

  const adminConfigItems: Array<{ id: AppTab; label: string; shortLabel: string; Icon: typeof Home }> = ([
    { id: 'akun', label: 'Kelola Akun', shortLabel: 'Akun', Icon: UserPlus },
    { id: 'template', label: 'Format Surat', shortLabel: 'Format', Icon: FilePlus2 },
    { id: 'akreditasi-admin', label: 'Sertifikat Akreditasi', shortLabel: 'Akreditasi', Icon: Award },
    { id: 'ttd', label: 'Pengaturan TTD', shortLabel: 'TTD', Icon: PenTool },
    { id: 'profil', label: 'Profil Akun', shortLabel: 'Profil', Icon: UserCircle },
  ] as const).filter((item) => canAccessAdminTab(session, item.id));

  const navBtnClass = (tab: AppTab) =>
    activeTab === tab
      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-semibold'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium';

  const iconClass = (tab: AppTab) =>
    activeTab === tab ? 'text-lime-200' : 'text-slate-400';

  return (
      <aside className="w-[264px] bg-white border-r border-slate-200/90 hidden md:flex flex-col shrink-0 z-40">
        <div className="min-h-[76px] py-3 flex items-center gap-3 px-5 border-b border-slate-100 shrink-0">
          <div className="w-10 h-10 rounded-xl bg-white border border-slate-200/90 flex items-center justify-center p-1 shrink-0">
            <img
              src="/assets/aistudio/images__1__34cdaa64.jpg"
              alt="Logo MAN 2 Kota Makassar"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0 leading-tight">
            <div className="text-[17px] font-extrabold text-slate-900 tracking-tight whitespace-nowrap">
              E-PTSP
            </div>
            <div className="text-[11px] font-medium text-slate-500 truncate">
              MAN 2 Kota Makassar
            </div>
            {isAdmin && typeof visitCount === 'number' && (
              <div
                className="mt-1 inline-flex w-fit items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-medium leading-tight whitespace-nowrap"
                title="Total kunjungan portal yang tercatat otomatis (khusus akun Admin)"
              >
                <Eye className="w-3 h-3 text-emerald-100 shrink-0" />
                <span className="tabular-nums font-bold">
                  {visitCount.toLocaleString('en-US')}
                </span>
                <span className="text-emerald-50">kunjungan</span>
              </div>
            )}
          </div>
        </div>

        <nav aria-label="Navigasi utama" className="flex-1 px-3.5 py-5 space-y-1 overflow-y-auto no-scrollbar">
          {!isLoggedInStaff && (
            <>
              <div className="px-3 pb-1.5 text-[11px] font-semibold text-slate-400">
                Layanan Publik
              </div>
              {publicItems.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectTab(id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm text-left leading-snug transition-colors ${navBtnClass(id)}`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${iconClass(id)}`} />
                  <span>{label}</span>
                </button>
              ))}
              <div className="pt-4 px-3 pb-1.5 text-[11px] font-semibold text-slate-400">
                Akses Internal
              </div>
              <button
                type="button"
                onClick={() => onSelectTab('login')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-colors whitespace-nowrap ${navBtnClass('login')}`}
              >
                <ShieldCheck className={`w-4 h-4 shrink-0 ${iconClass('login')}`} />
                <span>Login Admin</span>
              </button>
            </>
          )}

          {isAdmin && (
            <>
              {adminMenuItems.length > 0 && (
                <>
                  <div className="px-3 pb-1.5 text-[11px] font-semibold text-slate-400">
                    Menu Pengelola
                  </div>
                  {adminMenuItems.map(({ id, label, Icon, badge }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectTab(id)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm transition-colors whitespace-nowrap ${navBtnClass(id)}`}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className={`w-4 h-4 shrink-0 ${iconClass(id)}`} />
                        <span>{label}</span>
                      </span>
                      {badge && badge > 0 ? (
                        <span
                          className={`text-[11px] font-mono font-bold tabular-nums px-2 py-0.5 rounded-md ${
                            activeTab === id ? 'bg-white/20 text-white' : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {badge}
                        </span>
                      ) : null}
                    </button>
                  ))}
                </>
              )}

              <div className="pt-4 px-3 pb-1.5 text-[11px] font-semibold text-slate-400">
                Konfigurasi
              </div>
              {adminConfigItems.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectTab(id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-colors whitespace-nowrap ${navBtnClass(id)}`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${iconClass(id)}`} />
                  <span>{label}</span>
                </button>
              ))}
            </>
          )}

          {(isPejabat || isPenerima) && (
            <>
              <div className="px-3 pb-1.5 text-[11px] font-semibold text-slate-400">
                {isPenerima ? 'Kotak Surat Penerima' : 'Disposisi Pimpinan'}
              </div>
              <button
                type="button"
                onClick={() => onSelectTab(isPenerima ? 'penerima' : 'pejabat')}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm transition-colors whitespace-nowrap ${navBtnClass(isPenerima ? 'penerima' : 'pejabat')}`}
              >
                <span className="flex items-center gap-3">
                  {isPenerima ? (
                    <Inbox className={`w-4 h-4 shrink-0 ${iconClass('penerima')}`} />
                  ) : (
                    <UserCheck className={`w-4 h-4 shrink-0 ${iconClass('pejabat')}`} />
                  )}
                  <span>{isPenerima ? 'Surat Diteruskan' : 'Akun Pejabat'}</span>
                </span>
                {badgePejabat > 0 ? (
                  <span
                    className={`text-[11px] font-mono font-bold tabular-nums px-2 py-0.5 rounded-md ${
                      activeTab === (isPenerima ? 'penerima' : 'pejabat')
                        ? 'bg-white/20 text-white'
                        : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {badgePejabat}
                  </span>
                ) : null}
              </button>

              <div className="pt-4 px-3 pb-1.5 text-[11px] font-semibold text-slate-400">
                Akun Saya
              </div>
              <button
                type="button"
                onClick={() => onSelectTab('profil')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-colors whitespace-nowrap ${navBtnClass('profil')}`}
              >
                <UserCircle className={`w-4 h-4 shrink-0 ${iconClass('profil')}`} />
                <span>Profil Akun</span>
              </button>
            </>
          )}
        </nav>

        {isLoggedInStaff && session && (
          <div className="p-3.5 border-t border-slate-100 shrink-0 space-y-2.5">
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <button
                type="button"
                onClick={() => onSelectTab('profil')}
                title="Buka Profil Akun"
                className="min-w-0 flex-1 text-left rounded-lg hover:opacity-80 transition-opacity cursor-pointer"
              >
                <div className="text-xs font-bold text-slate-900 truncate">{shownName}</div>
                <div className="text-[11px] text-emerald-700 font-medium truncate">
                  {roleShortLabel} · {session.email}
                </div>
              </button>
              <div className="flex items-center gap-1.5 shrink-0">
                {isLoggedInStaff && onToggleSound && (
                  <button
                    type="button"
                    onClick={onToggleSound}
                    aria-label={soundEnabled ? 'Bisukan suara notifikasi' : 'Aktifkan suara notifikasi'}
                    title={
                      soundEnabled
                        ? 'Suara notifikasi aktif (klik untuk bisukan)'
                        : 'Suara notifikasi nonaktif (klik untuk aktifkan)'
                    }
                    className={`relative w-8 h-8 rounded-lg transition-colors flex items-center justify-center shrink-0 cursor-pointer ${
                      soundEnabled
                        ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white'
                        : 'bg-slate-200/80 text-slate-500 hover:bg-slate-300 hover:text-slate-700'
                    }`}
                  >
                    {soundEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                    {badgeNotification > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-mono font-bold flex items-center justify-center leading-none shadow-xs">
                        {badgeNotification > 99 ? '99+' : badgeNotification}
                      </span>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Keluar dari portal"
                  title="Keluar"
                  className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white transition-colors flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </aside>
  );
}

export function MobileHeader({
  onSelectTab,
  session,
  profileDisplayName,
  onLogout,
  badgeNotification = 0,
  visitCount = null,
  soundEnabled = true,
  onToggleSound,
}: Pick<Props, 'onSelectTab' | 'session' | 'profileDisplayName' | 'onLogout' | 'badgeNotification' | 'visitCount' | 'soundEnabled' | 'onToggleSound'>) {
  const isAdmin = isAnyAdminSession(session);
  const isPejabat = session?.role === 'pejabat';
  const isPenerima = session?.role === 'penerima';
  const isLoggedInStaff = isAdmin || isPejabat || isPenerima;
  const shownName = profileDisplayName?.trim() || session?.staffName || '';

  return (
      <header className="md:hidden h-14 bg-white border-b border-slate-200 flex items-center justify-between px-4 z-40 shrink-0">
        <button
          type="button"
          onClick={() => onSelectTab(isAdmin ? getDefaultAdminTab(session) : isPejabat ? 'pejabat' : isPenerima ? 'penerima' : 'home')}
          className="flex items-center gap-2.5 text-left"
        >
          <span className="w-8 h-8 rounded-lg bg-white border border-slate-200/90 flex items-center justify-center p-0.5 shrink-0">
            <img
              src="/assets/aistudio/images__1__34cdaa64.jpg"
              alt="Logo MAN 2 Kota Makassar"
              className="w-full h-full object-contain"
            />
          </span>
          <span className="flex flex-col leading-tight min-w-0">
            <span className="text-sm font-extrabold text-slate-900 whitespace-nowrap">E-PTSP</span>
            {isAdmin && typeof visitCount === 'number' && (
              <span
                className="mt-0.5 inline-flex w-fit items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-medium leading-none whitespace-nowrap"
                title="Total kunjungan portal"
              >
                <Eye className="w-2.5 h-2.5 text-emerald-100 shrink-0" />
                <span className="tabular-nums font-bold">{visitCount.toLocaleString('en-US')}</span>
                <span className="text-emerald-50">kunjungan</span>
              </span>
            )}
          </span>
        </button>
        {isLoggedInStaff && session ? (
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => onSelectTab('profil')}
              title="Buka Profil Akun"
              className="text-xs font-semibold text-slate-700 hover:text-emerald-700 truncate max-w-[100px] cursor-pointer"
            >
              {shownName}
            </button>
            {isLoggedInStaff && onToggleSound && (
              <button
                type="button"
                onClick={onToggleSound}
                aria-label={soundEnabled ? 'Bisukan suara notifikasi' : 'Aktifkan suara notifikasi'}
                className={`relative w-8 h-8 rounded-lg flex items-center justify-center shrink-0 cursor-pointer ${
                  soundEnabled
                    ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white'
                    : 'bg-slate-200/80 text-slate-500 hover:bg-slate-300'
                }`}
              >
                {soundEnabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
                {badgeNotification > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-mono font-bold flex items-center justify-center leading-none shadow-xs">
                    {badgeNotification > 99 ? '99+' : badgeNotification}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={onLogout}
              aria-label="Keluar dari portal"
              className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-600 hover:text-white flex items-center justify-center shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">MAN 2 Kota Makassar</span>
        )}
      </header>
  );
}

export function MobileBottomNav({
  activeTab,
  onSelectTab,
  session,
  badgeIncoming,
  badgeRequests,
  badgeIzinKeluar = 0,
  badgeCuti = 0,
  badgeDumas = 0,
  badgePejabat,
}: Omit<Props, 'onLogout'>) {
  const isAdmin = isAnyAdminSession(session);
  const isPejabat = session?.role === 'pejabat';
  const isPenerima = session?.role === 'penerima';

  const btnCls = (tab: AppTab) =>
    activeTab === tab ? 'text-emerald-700 font-bold' : 'text-slate-500 font-medium';

  return (
    <nav
      aria-label="Navigasi seluler"
      className="md:hidden h-14 bg-white border-t border-slate-200 flex items-center justify-around px-1 z-40 shrink-0"
    >
      {!isAdmin && !isPejabat && !isPenerima && (
        <>
          <button type="button" onClick={() => onSelectTab('home')} className={`flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 ${btnCls('home')}`}>
            <Home className="w-4 h-4 mb-0.5" />
            <span className="text-[9px] whitespace-nowrap">Beranda</span>
          </button>
          <button type="button" onClick={() => onSelectTab('user')} className={`flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 ${btnCls('user')}`}>
            <Send className="w-4 h-4 mb-0.5" />
            <span className="text-[9px] whitespace-nowrap">Kirim</span>
          </button>
          <button type="button" onClick={() => onSelectTab('req-user')} className={`flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 ${btnCls('req-user')}`}>
            <FileSignature className="w-4 h-4 mb-0.5" />
            <span className="text-[9px] whitespace-nowrap">Minta</span>
          </button>
          <button type="button" onClick={() => onSelectTab('legalisir')} className={`flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 ${btnCls('legalisir')}`}>
            <BadgeCheck className="w-4 h-4 mb-0.5" />
            <span className="text-[9px] whitespace-nowrap">Legalisir</span>
          </button>
          <button type="button" onClick={() => onSelectTab('tracking')} className={`flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 ${btnCls('tracking')}`}>
            <SearchCheck className="w-4 h-4 mb-0.5" />
            <span className="text-[9px] whitespace-nowrap">Lacak</span>
          </button>
          <button type="button" onClick={() => onSelectTab('login')} className={`flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 ${btnCls('login')}`}>
            <ShieldCheck className="w-4 h-4 mb-0.5" />
            <span className="text-[9px] whitespace-nowrap">Login</span>
          </button>
        </>
      )}

      {isAdmin && (
        <>
          {canAccessAdminTab(session, 'admin') && (
            <button type="button" onClick={() => onSelectTab('admin')} className={`relative flex-1 flex flex-col items-center justify-center py-1.5 ${btnCls('admin')}`}>
              <Inbox className="w-4 h-4 mb-0.5" />
              <span className="text-[10px] whitespace-nowrap">Masuk</span>
              {badgeIncoming > 0 && (
                <span className="absolute top-0.5 right-2 text-[9px] font-mono font-bold bg-rose-600 text-white rounded-full px-1 leading-tight">
                  {badgeIncoming}
                </span>
              )}
            </button>
          )}
          {canAccessAdminTab(session, 'req-admin') && (
            <button type="button" onClick={() => onSelectTab('req-admin')} className={`relative flex-1 flex flex-col items-center justify-center py-1.5 ${btnCls('req-admin')}`}>
              <ClipboardList className="w-4 h-4 mb-0.5" />
              <span className="text-[10px] whitespace-nowrap">Kelola</span>
              {badgeRequests > 0 && (
                <span className="absolute top-0.5 right-2 text-[9px] font-mono font-bold bg-rose-600 text-white rounded-full px-1 leading-tight">
                  {badgeRequests}
                </span>
              )}
            </button>
          )}
          {canAccessAdminTab(session, 'izin-keluar-admin') && (
            <button type="button" onClick={() => onSelectTab('izin-keluar-admin')} className={`relative flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 ${btnCls('izin-keluar-admin')}`}>
              <DoorOpen className="w-4 h-4 mb-0.5" />
              <span className="text-[9px] whitespace-nowrap">Izin</span>
              {badgeIzinKeluar > 0 && (
                <span className="absolute top-0.5 right-1 text-[8px] font-mono font-bold bg-rose-600 text-white rounded-full px-1 leading-tight">
                  {badgeIzinKeluar}
                </span>
              )}
            </button>
          )}
          {canAccessAdminTab(session, 'cuti-admin') && (
            <button type="button" onClick={() => onSelectTab('cuti-admin')} className={`relative flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 ${btnCls('cuti-admin')}`}>
              <CalendarOff className="w-4 h-4 mb-0.5" />
              <span className="text-[9px] whitespace-nowrap">Cuti</span>
              {badgeCuti > 0 && (
                <span className="absolute top-0.5 right-1 text-[8px] font-mono font-bold bg-rose-600 text-white rounded-full px-1 leading-tight">
                  {badgeCuti}
                </span>
              )}
            </button>
          )}
          {canAccessAdminTab(session, 'dumas-admin') && (
            <button type="button" onClick={() => onSelectTab('dumas-admin')} className={`relative flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 ${btnCls('dumas-admin')}`}>
              <MessageSquareWarning className="w-4 h-4 mb-0.5" />
              <span className="text-[9px] whitespace-nowrap">Dumas</span>
              {badgeDumas > 0 && (
                <span className="absolute top-0.5 right-1 text-[8px] font-mono font-bold bg-rose-600 text-white rounded-full px-1 leading-tight">
                  {badgeDumas}
                </span>
              )}
            </button>
          )}
          {canAccessAdminTab(session, 'pmbm-admin') && (
            <button type="button" onClick={() => onSelectTab('pmbm-admin')} className={`flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 ${btnCls('pmbm-admin')}`}>
              <GraduationCap className="w-4 h-4 mb-0.5" />
              <span className="text-[9px] whitespace-nowrap">PMBM</span>
            </button>
          )}
          {canAccessAdminTab(session, 'akun') && (
            <button type="button" onClick={() => onSelectTab('akun')} className={`flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 ${btnCls('akun')}`}>
              <UserPlus className="w-4 h-4 mb-0.5" />
              <span className="text-[9px] whitespace-nowrap">Akun</span>
            </button>
          )}
          {canAccessAdminTab(session, 'template') && (
            <button type="button" onClick={() => onSelectTab('template')} className={`flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 ${btnCls('template')}`}>
              <FilePlus2 className="w-4 h-4 mb-0.5" />
              <span className="text-[9px] whitespace-nowrap">Format</span>
            </button>
          )}
          {canAccessAdminTab(session, 'ttd') && (
            <button type="button" onClick={() => onSelectTab('ttd')} className={`flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 ${btnCls('ttd')}`}>
              <PenTool className="w-4 h-4 mb-0.5" />
              <span className="text-[9px] whitespace-nowrap">TTD</span>
            </button>
          )}
          <button type="button" onClick={() => onSelectTab('profil')} className={`flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 ${btnCls('profil')}`}>
            <UserCircle className="w-4 h-4 mb-0.5" />
            <span className="text-[9px] whitespace-nowrap">Profil</span>
          </button>
        </>
      )}

      {(isPejabat || isPenerima) && (
        <>
          <button
            type="button"
            onClick={() => onSelectTab(isPenerima ? 'penerima' : 'pejabat')}
            className={`relative flex-1 flex flex-col items-center justify-center py-1.5 ${btnCls(isPenerima ? 'penerima' : 'pejabat')}`}
          >
            {isPenerima ? <Inbox className="w-4 h-4 mb-0.5" /> : <UserCheck className="w-4 h-4 mb-0.5" />}
            <span className="text-[10px] whitespace-nowrap">{isPenerima ? 'Surat Diteruskan' : 'Akun Pejabat'}</span>
            {badgePejabat > 0 && (
              <span className="absolute top-0.5 right-1/4 text-[9px] font-mono font-bold bg-rose-600 text-white rounded-full px-1.5">
                {badgePejabat}
              </span>
            )}
          </button>
          <button type="button" onClick={() => onSelectTab('profil')} className={`flex-1 flex flex-col items-center justify-center py-1.5 ${btnCls('profil')}`}>
            <UserCircle className="w-4 h-4 mb-0.5" />
            <span className="text-[10px] whitespace-nowrap">Profil</span>
          </button>
        </>
      )}
    </nav>
  );
}
