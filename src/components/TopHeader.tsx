import {
  ArrowRightLeft,
  Award,
  BadgeCheck,
  Bell,
  BellOff,
  CalendarOff,
  ClipboardList,
  Clock,
  DoorOpen,
  FileSignature,
  FileWarning,
  GraduationCap,
  Home,
  Inbox,
  LogOut,
  MailCheck,
  MessageCircle,
  MessageSquareWarning,
  SearchCheck,
  Send,
  Settings,
  ShieldCheck,
  UserCheck,
  UserCircle,
} from 'lucide-react';
import { AppTab, AuthSession, NARAHUBUNG_WA } from '../types';
import {
  canAccessAdminTab,
  formatWhatsAppUrl,
  getDefaultAdminTab,
  getStaffRoleLabel,
  isAnyAdminSession,
} from '../lib/letterLogic';

interface TopHeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  session: AuthSession | null;
  profileDisplayName?: string;
  onLogout: () => void;
  badgeIncoming: number;
  badgeRequests: number;
  badgeIzinKeluar?: number;
  badgeCuti?: number;
  badgePejabat: number;
  badgeNotification?: number;
  soundEnabled?: boolean;
  onToggleSound?: () => void;
}

interface SubTabItem {
  id: AppTab;
  label: string;
  Icon: typeof Home;
  badge?: number;
}

const PUBLIC_TABS: SubTabItem[] = [
  { id: 'home', label: 'Beranda', Icon: Home },
  { id: 'user', label: 'Kirim Surat', Icon: Send },
  { id: 'req-user', label: 'Permohonan Surat', Icon: FileSignature },
  { id: 'legalisir', label: 'Legalisasi Ijazah/Rapor', Icon: BadgeCheck },
  { id: 'legalisir-akreditasi', label: 'Legalisasi Sertifikat Akreditasi', Icon: Award },
  { id: 'pengganti-ijazah', label: 'Pengganti Ijazah/STTB', Icon: FileWarning },
  { id: 'mutasi-masuk', label: 'Mutasi Masuk', Icon: ArrowRightLeft },
  { id: 'dumas', label: 'Dumas (Aduan)', Icon: MessageSquareWarning },
  { id: 'pmbm', label: 'PMBM', Icon: GraduationCap },
  { id: 'tracking', label: 'Lacak Layanan', Icon: SearchCheck },
];

const ADMIN_CONFIG_TAB_IDS: AppTab[] = ['pengaturan', 'akun', 'template', 'ttd', 'profil'];
const ADMIN_MANAGE_TAB_IDS: AppTab[] = ['admin', 'req-admin', 'balasan-admin', 'izin-keluar-admin', 'cuti-admin', 'dumas-admin', 'pmbm-admin'];
const PUBLIC_TAB_IDS: AppTab[] = [
  'home',
  'user',
  'req-user',
  'legalisir',
  'legalisir-akreditasi',
  'pengganti-ijazah',
  'cuti',
  'mutasi-masuk',
  'dumas',
  'pmbm',
  'tracking',
  'login',
];

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'PT';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function TopHeader({
  activeTab,
  onSelectTab,
  session,
  profileDisplayName,
  onLogout,
  badgeIncoming,
  badgeRequests,
  badgeIzinKeluar = 0,
  badgeCuti = 0,
  badgePejabat,
  badgeNotification = 0,
  soundEnabled = true,
  onToggleSound,
}: TopHeaderProps) {
  const isAdmin = isAnyAdminSession(session);
  const isPejabat = session?.role === 'pejabat';
  const isPenerima = session?.role === 'penerima';
  const isLoggedInStaff = isAdmin || isPejabat || isPenerima;
  const shownName = profileDisplayName?.trim() || session?.staffName || '';

  const adminGroup: 'manage' | 'config' | 'public' = ADMIN_CONFIG_TAB_IDS.includes(activeTab)
    ? 'config'
    : PUBLIC_TAB_IDS.includes(activeTab)
      ? 'public'
      : 'manage';

  const adminManageTabs: SubTabItem[] = (
    [
      { id: 'admin', label: 'Surat Masuk', Icon: Inbox, badge: badgeIncoming },
      { id: 'req-admin', label: 'Surat Keluar', Icon: ClipboardList, badge: badgeRequests },
      { id: 'balasan-admin', label: 'Balasan Kegiatan', Icon: MailCheck },
      { id: 'izin-keluar-admin', label: 'Izin Keluar', Icon: DoorOpen, badge: badgeIzinKeluar },
      { id: 'cuti-admin', label: 'Pengajuan Cuti', Icon: CalendarOff, badge: badgeCuti },
      { id: 'pmbm-admin', label: 'PMBM / PPDB', Icon: GraduationCap },
    ] as SubTabItem[]
  ).filter((item) => canAccessAdminTab(session, item.id));

  const adminConfigTabs: SubTabItem[] = (
    [
      { id: 'pengaturan', label: 'Pengaturan', Icon: Settings },
      { id: 'profil', label: 'Profil Akun', Icon: UserCircle },
    ] as SubTabItem[]
  ).filter((item) => canAccessAdminTab(session, item.id));

  const pejabatTabs: SubTabItem[] = [
    { id: 'pejabat', label: 'Akun Pejabat', Icon: UserCheck, badge: badgePejabat },
    { id: 'profil', label: 'Profil Akun', Icon: UserCircle },
  ];

  const penerimaTabs: SubTabItem[] = [
    { id: 'penerima', label: 'Surat Diteruskan', Icon: Inbox, badge: badgePejabat },
    { id: 'profil', label: 'Profil Akun', Icon: UserCircle },
  ];

  const subTabs: SubTabItem[] = isAdmin
    ? adminGroup === 'manage'
      ? adminManageTabs
      : adminGroup === 'config'
        ? adminConfigTabs
        : PUBLIC_TABS
    : isPejabat
      ? pejabatTabs
      : isPenerima
        ? penerimaTabs
        : PUBLIC_TABS;

  const sectionHeading = (() => {
    if (isAdmin) {
      if (adminGroup === 'config') return 'Konfigurasi Sistem';
      if (adminGroup === 'public') return 'Formulir Layanan Publik';
      return 'Panel Pengelola';
    }
    if (isPejabat) return 'Panel Pejabat';
    if (isPenerima) return 'Surat Diteruskan';
    switch (activeTab) {
      case 'home':
        return 'E-PTSP MAN 2 Kota Makassar';
      case 'user':
        return 'Kirim Surat';
      case 'req-user':
        return 'Permohonan Surat';
      case 'legalisir':
        return 'Legalisasi Ijazah / Rapor';
      case 'legalisir-akreditasi':
        return 'Legalisasi Sertifikat Akreditasi Madrasah';
      case 'pengganti-ijazah':
        return 'Surat Keterangan Pengganti Ijazah/STTB';
      case 'cuti':
        return 'Pengajuan Cuti Pegawai';
      case 'mutasi-masuk':
        return 'Mutasi Masuk';
      case 'dumas':
        return 'Dumas (Aduan Masyarakat)';
      case 'pmbm':
        return 'PMBM / PPDB';
      case 'tracking':
        return 'Lacak Layanan';
      case 'login':
        return 'Akses Internal';
      default:
        return 'E-PTSP MAN 2 Kota Makassar';
    }
  })();

  const pendingTotal = isAdmin
    ? (canAccessAdminTab(session, 'admin') ? badgeIncoming : 0) +
      (canAccessAdminTab(session, 'req-admin') ? badgeRequests : 0) +
      (canAccessAdminTab(session, 'izin-keluar-admin') ? badgeIzinKeluar : 0) +
      (canAccessAdminTab(session, 'cuti-admin') ? badgeCuti : 0)
    : isPejabat || isPenerima
      ? badgePejabat
      : 0;

  const topNavBtnCls = (active: boolean) =>
    `px-3 py-1.5 rounded-lg text-sm transition-colors whitespace-nowrap cursor-pointer ${
      active
        ? 'bg-white/12 text-white font-semibold'
        : 'text-emerald-100/80 hover:text-white hover:bg-white/8 font-medium'
    }`;

  return (
    <header className="sticky top-0 shrink-0 z-40 text-white bg-gradient-to-b from-[#022c22] via-[#04362a] to-[#064e3b] border-b border-emerald-950/60">
      {/* Row 1: Primary Top Navigation */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 border-b border-white/10">
        <div className="flex items-center gap-6 min-w-0">
          <button
            type="button"
            onClick={() => onSelectTab(isAdmin ? getDefaultAdminTab(session) : isPejabat ? 'pejabat' : isPenerima ? 'penerima' : 'home')}
            className="flex items-center gap-2.5 text-left shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 rounded-lg"
          >
            <span className="w-8 h-8 rounded-lg bg-white flex items-center justify-center p-0.5 shrink-0">
              <img
                src="/assets/aistudio/images__1__34cdaa64.jpg"
                alt="Logo MAN 2 Kota Makassar"
                className="w-full h-full object-contain"
              />
            </span>
            <span className="flex flex-col sm:flex-row sm:items-baseline sm:gap-1.5 leading-tight">
              <span className="text-[14px] sm:text-[15px] font-extrabold text-white tracking-tight whitespace-nowrap">
                E-PTSP
              </span>
              <span className="text-[10px] sm:text-[15px] font-bold sm:font-extrabold text-lime-300 tracking-wide sm:tracking-tight whitespace-nowrap">
                MAN 2 KOTA MAKASSAR
              </span>
            </span>
          </button>

          {/* Desktop Primary Nav for staff */}
          <nav aria-label="Navigasi utama staf" className={`items-center gap-1 min-w-0 ${isLoggedInStaff ? 'hidden md:flex' : 'hidden'}`}>

            {isAdmin && (
              <>
                {adminManageTabs.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onSelectTab(
                        adminManageTabs.some((t) => t.id === activeTab)
                          ? activeTab
                          : adminManageTabs[0].id
                      )
                    }
                    className={topNavBtnCls(adminGroup === 'manage')}
                  >
                    Pengelolaan
                  </button>
                )}
                {adminConfigTabs.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onSelectTab(
                        adminConfigTabs.some((t) => t.id === activeTab)
                          ? activeTab
                          : adminConfigTabs[0].id
                      )
                    }
                    className={topNavBtnCls(adminGroup === 'config')}
                  >
                    Konfigurasi
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onSelectTab(PUBLIC_TAB_IDS.includes(activeTab) ? activeTab : 'home')}
                  className={topNavBtnCls(adminGroup === 'public')}
                >
                  Formulir Publik
                </button>
              </>
            )}

            {(isPejabat || isPenerima) && (
              <>
                <button
                  type="button"
                  onClick={() => onSelectTab(isPenerima ? 'penerima' : 'pejabat')}
                  className={topNavBtnCls(activeTab === (isPenerima ? 'penerima' : 'pejabat'))}
                >
                  {isPenerima ? 'Surat Diteruskan' : 'Disposisi'}
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab('profil')}
                  className={topNavBtnCls(activeTab === 'profil')}
                >
                  Profil Akun
                </button>
              </>
            )}
          </nav>
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {!isLoggedInStaff ? (
            <>
              <button
                type="button"
                onClick={() => onSelectTab('login')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-lime-300 hover:bg-lime-200 text-emerald-950 font-bold text-xs transition-colors whitespace-nowrap cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Login Admin</span>
              </button>
            </>
          ) : (
            <>
              {pendingTotal > 0 && (
                <button
                  type="button"
                  onClick={() => onSelectTab(isAdmin ? getDefaultAdminTab(session) : isPenerima ? 'penerima' : 'pejabat')}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-lime-300 hover:bg-lime-200 text-emerald-950 font-bold text-xs tabular-nums transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{pendingTotal} menunggu</span>
                </button>
              )}

              {onToggleSound && (
                <button
                  type="button"
                  onClick={onToggleSound}
                  aria-label={soundEnabled ? 'Bisukan suara notifikasi' : 'Aktifkan suara notifikasi'}
                  title={
                    soundEnabled
                      ? 'Suara notifikasi aktif (klik untuk bisukan)'
                      : 'Suara notifikasi nonaktif (klik untuk aktifkan)'
                  }
                  className={`relative w-8 h-8 rounded-lg flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                    soundEnabled
                      ? 'bg-white/10 text-lime-200 hover:bg-white/20'
                      : 'bg-white/5 text-emerald-200/60 hover:bg-white/15 hover:text-white'
                  }`}
                >
                  {soundEnabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
                  {badgeNotification > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-mono font-bold flex items-center justify-center leading-none">
                      {badgeNotification > 99 ? '99+' : badgeNotification}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => onSelectTab('profil')}
                title={`${shownName} (${getStaffRoleLabel(session?.role)}) — Buka Profil`}
                className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              >
                <span className="w-7 h-7 rounded-full bg-emerald-700 border border-lime-300/60 text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                  {getInitials(shownName)}
                </span>
                <span className="hidden lg:inline text-xs font-semibold text-white max-w-[120px] truncate">
                  {shownName}
                </span>
              </button>

              <button
                type="button"
                onClick={onLogout}
                aria-label="Keluar dari portal"
                title="Keluar"
                className="w-8 h-8 rounded-lg bg-white/8 hover:bg-rose-600 text-emerald-100 hover:text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Row 2: Static Quick Actions on all public views / Section Title on staff views */}
      {(() => {
        const showPublicActionBar = !isLoggedInStaff;
        const showSubTabs = isLoggedInStaff && !(isAdmin && adminGroup === 'public');
        if (showPublicActionBar) {
          return (
            <>
              <div className="bg-black/15 border-b border-white/10">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-center md:justify-start gap-x-3 gap-y-1 text-[11px] sm:text-xs text-emerald-50/95">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-lime-300 whitespace-nowrap">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>Jadwal Layanan</span>
                  </span>
                  <span className="hidden sm:inline text-white/25" aria-hidden="true">|</span>
                  <span className="tabular-nums whitespace-nowrap">
                    <span className="text-emerald-200/85">Senin–Kamis</span>{' '}
                    <strong className="font-semibold text-white">07.30–15.30 WITA</strong>
                  </span>
                  <span className="text-white/25" aria-hidden="true">·</span>
                  <span className="tabular-nums whitespace-nowrap">
                    <span className="text-emerald-200/85">Jum&apos;at</span>{' '}
                    <strong className="font-semibold text-white">07.30–16.00 WITA</strong>
                  </span>
                </div>
              </div>
              <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 sm:py-3.5 flex items-center justify-center md:justify-between gap-3 flex-wrap">
              <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onSelectTab('home')}
                  className={topNavBtnCls(activeTab === 'home')}
                >
                  Beranda
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab('home')}
                  className={topNavBtnCls(
                    ['user', 'req-user', 'legalisir', 'legalisir-akreditasi', 'pengganti-ijazah', 'cuti', 'mutasi-masuk', 'dumas', 'pmbm'].includes(activeTab)
                  )}
                >
                  Layanan
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab('tracking')}
                  className={topNavBtnCls(activeTab === 'tracking')}
                >
                  Lacak Layanan
                </button>
              </nav>

              <div className="flex items-center justify-center gap-3 flex-wrap">
                <a
                  href={formatWhatsAppUrl(NARAHUBUNG_WA)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-white/25 bg-white/10 hover:bg-white/20 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 text-lime-300" />
                  <span>Hubungi Admin</span>
                </a>
                <button
                  type="button"
                  onClick={() => onSelectTab('tracking')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-lime-300 hover:bg-lime-200 text-emerald-950 text-sm font-bold transition-colors whitespace-nowrap cursor-pointer shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <SearchCheck className="w-4 h-4" />
                  <span>Lacak Layanan</span>
                </button>
              </div>
              </div>
            </>
          );
        }
        return (
          <div
            className={`hidden md:block max-w-7xl mx-auto px-4 sm:px-6 pt-5 ${
              showSubTabs ? '' : 'pb-5'
            }`}
          >
            <div className="text-[26px] font-extrabold text-white tracking-tight leading-tight">
              {sectionHeading}
            </div>
            {showSubTabs && (
              <nav
                aria-label="Sub navigasi"
                className="mt-4 flex items-center gap-5 overflow-x-auto no-scrollbar"
              >
                {subTabs.map(({ id, label, badge }) => {
                  const active = activeTab === id;
                  const emphasized = id === 'admin' || id === 'req-admin';
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => onSelectTab(id)}
                      className={`relative pb-3 ${
                        emphasized ? 'text-[14.5px] font-bold tracking-tight' : 'text-[13px]'
                      } whitespace-nowrap transition-colors flex items-center gap-2 cursor-pointer border-b-2 focus:outline-none ${
                        active
                          ? `text-white ${emphasized ? '' : 'font-semibold '}border-lime-300`
                          : emphasized
                            ? 'text-white/95 hover:text-white border-transparent'
                            : 'text-emerald-100/75 hover:text-white font-medium border-transparent'
                      }`}
                    >
                      <span>{label}</span>
                      {badge && badge > 0 ? (
                        <span
                          className={`text-[11px] font-mono font-bold tabular-nums px-1.5 py-0.5 rounded-md leading-none ${
                            active ? 'bg-lime-300 text-emerald-950' : 'bg-white/15 text-white'
                          }`}
                        >
                          {badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </nav>
            )}
          </div>
        );
      })()}
    </header>
  );
}
