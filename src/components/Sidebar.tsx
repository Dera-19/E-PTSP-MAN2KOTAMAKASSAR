import {
  ArrowRightLeft,
  BadgeCheck,
  Bell,
  BellOff,
  ClipboardList,
  FilePlus2,
  FileSignature,
  Home,
  Inbox,
  LogOut,
  PenTool,
  SearchCheck,
  Send,
  ShieldCheck,
  Trophy,
  UserCheck,
  UserCircle,
  UserPlus,
} from 'lucide-react';
import { AppTab, AuthSession } from '../types';

interface Props {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  session: AuthSession | null;
  profileDisplayName?: string;
  onLogout: () => void;
  badgeIncoming: number;
  badgeRequests: number;
  badgePejabat: number;
  badgeLomba?: number;
  badgeNotification?: number;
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
  badgePejabat,
  badgeLomba = 0,
  badgeNotification = 0,
  soundEnabled = true,
  onToggleSound,
}: Props) {
  const isAdmin = session?.role === 'admin';
  const isPejabat = session?.role === 'pejabat';
  const isLoggedInStaff = isAdmin || isPejabat;
  const shownName = profileDisplayName?.trim() || session?.staffName || '';

  const publicItems: Array<{ id: AppTab; label: string; shortLabel: string; Icon: typeof Home }> = [
    { id: 'home', label: 'Beranda', shortLabel: 'Beranda', Icon: Home },
    { id: 'user', label: 'Pengiriman Surat/Proposal', shortLabel: 'Kirim', Icon: Send },
    { id: 'req-user', label: 'Permohonan Surat', shortLabel: 'Mohon', Icon: FileSignature },
    { id: 'legalisir', label: 'Legalisasi Ijazah/Rapor', shortLabel: 'Legalisasi', Icon: BadgeCheck },
    { id: 'mutasi-masuk', label: 'Mutasi Masuk', shortLabel: 'Mutasi', Icon: ArrowRightLeft },
    { id: 'tracking', label: 'Lacak Layanan', shortLabel: 'Lacak', Icon: SearchCheck },
  ];

  const adminMenuItems: Array<{
    id: AppTab;
    label: string;
    shortLabel: string;
    Icon: typeof Home;
    badge?: number;
  }> = [
    { id: 'admin', label: 'Kotak Masuk', shortLabel: 'Masuk', Icon: Inbox, badge: badgeIncoming },
    { id: 'req-admin', label: 'Kelola Permintaan', shortLabel: 'Kelola', Icon: ClipboardList, badge: badgeRequests },
    { id: 'rekap-lomba', label: 'Rekap Surat Lomba', shortLabel: 'Lomba', Icon: Trophy, badge: badgeLomba },
  ];

  const adminConfigItems: Array<{ id: AppTab; label: string; shortLabel: string; Icon: typeof Home }> = [
    { id: 'akun', label: 'Kelola Akun', shortLabel: 'Akun', Icon: UserPlus },
    { id: 'template', label: 'Format Surat', shortLabel: 'Format', Icon: FilePlus2 },
    { id: 'ttd', label: 'Pengaturan TTD', shortLabel: 'TTD', Icon: PenTool },
    { id: 'profil', label: 'Profil Akun', shortLabel: 'Profil', Icon: UserCircle },
  ];

  const navBtnClass = (tab: AppTab) =>
    activeTab === tab
      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-semibold'
      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium';

  const iconClass = (tab: AppTab) =>
    activeTab === tab ? 'text-lime-200' : 'text-slate-400';

  return (
      <aside className="w-[264px] bg-white border-r border-slate-200/90 hidden md:flex flex-col shrink-0 z-40">
        <div className="h-[76px] flex items-center gap-3 px-5 border-b border-slate-100 shrink-0">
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

              <div className="pt-4 px-3 pb-1.5 text-[11px] font-semibold text-slate-400">
                Formulir Publik
              </div>
              <button
                type="button"
                onClick={() => onSelectTab('user')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm text-left leading-snug transition-colors ${navBtnClass('user')}`}
              >
                <Send className={`w-4 h-4 shrink-0 ${iconClass('user')}`} />
                <span>Pengiriman Surat/Proposal</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('req-user')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm text-left leading-snug transition-colors ${navBtnClass('req-user')}`}
              >
                <FileSignature className={`w-4 h-4 shrink-0 ${iconClass('req-user')}`} />
                <span>Permohonan Surat</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('legalisir')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm text-left leading-snug transition-colors ${navBtnClass('legalisir')}`}
              >
                <BadgeCheck className={`w-4 h-4 shrink-0 ${iconClass('legalisir')}`} />
                <span>Legalisasi Ijazah/Rapor</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('mutasi-masuk')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm text-left leading-snug transition-colors ${navBtnClass('mutasi-masuk')}`}
              >
                <ArrowRightLeft className={`w-4 h-4 shrink-0 ${iconClass('mutasi-masuk')}`} />
                <span>Mutasi Masuk</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('tracking')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-colors whitespace-nowrap ${navBtnClass('tracking')}`}
              >
                <SearchCheck className={`w-4 h-4 shrink-0 ${iconClass('tracking')}`} />
                <span>Lacak Layanan</span>
              </button>
            </>
          )}

          {isPejabat && (
            <>
              <div className="px-3 pb-1.5 text-[11px] font-semibold text-slate-400">
                Disposisi Pimpinan
              </div>
              <button
                type="button"
                onClick={() => onSelectTab('pejabat')}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm transition-colors whitespace-nowrap ${navBtnClass('pejabat')}`}
              >
                <span className="flex items-center gap-3">
                  <UserCheck className={`w-4 h-4 shrink-0 ${iconClass('pejabat')}`} />
                  <span>Akun Pejabat</span>
                </span>
                {badgePejabat > 0 ? (
                  <span
                    className={`text-[11px] font-mono font-bold tabular-nums px-2 py-0.5 rounded-md ${
                      activeTab === 'pejabat' ? 'bg-white/20 text-white' : 'bg-rose-50 text-rose-700'
                    }`}
                  >
                    {badgePejabat}
                  </span>
                ) : null}
              </button>
              <button
                type="button"
                onClick={() => onSelectTab('rekap-lomba')}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm transition-colors whitespace-nowrap ${navBtnClass('rekap-lomba')}`}
              >
                <span className="flex items-center gap-3">
                  <Trophy className={`w-4 h-4 shrink-0 ${iconClass('rekap-lomba')}`} />
                  <span>Rekap Surat Lomba</span>
                </span>
                {badgeLomba > 0 ? (
                  <span
                    className={`text-[11px] font-mono font-bold tabular-nums px-2 py-0.5 rounded-md ${
                      activeTab === 'rekap-lomba' ? 'bg-white/20 text-white' : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    {badgeLomba}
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
          <div className="p-3.5 border-t border-slate-100 shrink-0">
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
              <button
                type="button"
                onClick={() => onSelectTab('profil')}
                title="Buka Profil Akun"
                className="min-w-0 flex-1 text-left rounded-lg hover:opacity-80 transition-opacity cursor-pointer"
              >
                <div className="text-xs font-bold text-slate-900 truncate">{shownName}</div>
                <div className="text-[11px] text-emerald-700 font-medium truncate">
                  {isAdmin ? 'Admin TU' : 'Pejabat'} · {session.email}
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
  soundEnabled = true,
  onToggleSound,
}: Pick<Props, 'onSelectTab' | 'session' | 'profileDisplayName' | 'onLogout' | 'badgeNotification' | 'soundEnabled' | 'onToggleSound'>) {
  const isAdmin = session?.role === 'admin';
  const isPejabat = session?.role === 'pejabat';
  const isLoggedInStaff = isAdmin || isPejabat;
  const shownName = profileDisplayName?.trim() || session?.staffName || '';

  return (
      <header className="md:hidden h-14 bg-white border-b border-slate-200 flex items-center justify-between px-4 z-40 shrink-0">
        <button
          type="button"
          onClick={() => onSelectTab(isAdmin ? 'admin' : isPejabat ? 'pejabat' : 'home')}
          className="flex items-center gap-2.5 text-left"
        >
          <span className="w-8 h-8 rounded-lg bg-white border border-slate-200/90 flex items-center justify-center p-0.5 shrink-0">
            <img
              src="/assets/aistudio/images__1__34cdaa64.jpg"
              alt="Logo MAN 2 Kota Makassar"
              className="w-full h-full object-contain"
            />
          </span>
          <span className="text-sm font-extrabold text-slate-900 whitespace-nowrap">E-PTSP</span>
        </button>
        {isLoggedInStaff && session ? (
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => onSelectTab('profil')}
              title="Buka Profil Akun"
              className="text-xs font-semibold text-slate-700 hover:text-emerald-700 truncate max-w-[120px] cursor-pointer"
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
  badgePejabat,
  badgeLomba = 0,
}: Omit<Props, 'onLogout'>) {
  const isAdmin = session?.role === 'admin';
  const isPejabat = session?.role === 'pejabat';

  const btnCls = (tab: AppTab) =>
    activeTab === tab ? 'text-emerald-700 font-bold' : 'text-slate-500 font-medium';

  return (
    <nav
      aria-label="Navigasi seluler"
      className="md:hidden h-14 bg-white border-t border-slate-200 flex items-center justify-around px-1 z-40 shrink-0"
    >
      {!isAdmin && !isPejabat && (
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
          <button type="button" onClick={() => onSelectTab('mutasi-masuk')} className={`flex-1 min-w-0 flex flex-col items-center justify-center py-1.5 ${btnCls('mutasi-masuk')}`}>
            <ArrowRightLeft className="w-4 h-4 mb-0.5" />
            <span className="text-[9px] whitespace-nowrap">Mutasi</span>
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
          <button type="button" onClick={() => onSelectTab('admin')} className={`relative flex-1 flex flex-col items-center justify-center py-1.5 ${btnCls('admin')}`}>
            <Inbox className="w-4 h-4 mb-0.5" />
            <span className="text-[10px] whitespace-nowrap">Masuk</span>
            {badgeIncoming > 0 && (
              <span className="absolute top-0.5 right-3 text-[9px] font-mono font-bold bg-rose-600 text-white rounded-full px-1 leading-tight">
                {badgeIncoming}
              </span>
            )}
          </button>
          <button type="button" onClick={() => onSelectTab('req-admin')} className={`relative flex-1 flex flex-col items-center justify-center py-1.5 ${btnCls('req-admin')}`}>
            <ClipboardList className="w-4 h-4 mb-0.5" />
            <span className="text-[10px] whitespace-nowrap">Kelola</span>
            {badgeRequests > 0 && (
              <span className="absolute top-0.5 right-3 text-[9px] font-mono font-bold bg-rose-600 text-white rounded-full px-1 leading-tight">
                {badgeRequests}
              </span>
            )}
          </button>
          <button type="button" onClick={() => onSelectTab('rekap-lomba')} className={`relative flex-1 flex flex-col items-center justify-center py-1.5 ${btnCls('rekap-lomba')}`}>
            <Trophy className="w-4 h-4 mb-0.5" />
            <span className="text-[10px] whitespace-nowrap">Lomba</span>
            {badgeLomba > 0 && (
              <span className="absolute top-0.5 right-3 text-[9px] font-mono font-bold bg-amber-500 text-white rounded-full px-1 leading-tight">
                {badgeLomba}
              </span>
            )}
          </button>
          <button type="button" onClick={() => onSelectTab('akun')} className={`flex-1 flex flex-col items-center justify-center py-1.5 ${btnCls('akun')}`}>
            <UserPlus className="w-4 h-4 mb-0.5" />
            <span className="text-[10px] whitespace-nowrap">Akun</span>
          </button>
          <button type="button" onClick={() => onSelectTab('template')} className={`flex-1 flex flex-col items-center justify-center py-1.5 ${btnCls('template')}`}>
            <FilePlus2 className="w-4 h-4 mb-0.5" />
            <span className="text-[10px] whitespace-nowrap">Format</span>
          </button>
          <button type="button" onClick={() => onSelectTab('ttd')} className={`flex-1 flex flex-col items-center justify-center py-1.5 ${btnCls('ttd')}`}>
            <PenTool className="w-4 h-4 mb-0.5" />
            <span className="text-[10px] whitespace-nowrap">TTD</span>
          </button>
          <button type="button" onClick={() => onSelectTab('profil')} className={`flex-1 flex flex-col items-center justify-center py-1.5 ${btnCls('profil')}`}>
            <UserCircle className="w-4 h-4 mb-0.5" />
            <span className="text-[10px] whitespace-nowrap">Profil</span>
          </button>
        </>
      )}

      {isPejabat && (
        <>
          <button type="button" onClick={() => onSelectTab('pejabat')} className={`relative flex-1 flex flex-col items-center justify-center py-1.5 ${btnCls('pejabat')}`}>
            <UserCheck className="w-4 h-4 mb-0.5" />
            <span className="text-[10px] whitespace-nowrap">Akun Pejabat</span>
            {badgePejabat > 0 && (
              <span className="absolute top-0.5 right-1/4 text-[9px] font-mono font-bold bg-rose-600 text-white rounded-full px-1.5">
                {badgePejabat}
              </span>
            )}
          </button>
          <button type="button" onClick={() => onSelectTab('rekap-lomba')} className={`relative flex-1 flex flex-col items-center justify-center py-1.5 ${btnCls('rekap-lomba')}`}>
            <Trophy className="w-4 h-4 mb-0.5" />
            <span className="text-[10px] whitespace-nowrap">Lomba</span>
            {badgeLomba > 0 && (
              <span className="absolute top-0.5 right-1/4 text-[9px] font-mono font-bold bg-amber-500 text-white rounded-full px-1.5">
                {badgeLomba}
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
