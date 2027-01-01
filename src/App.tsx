import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  AdminPermission,
  AppTab,
  AuthSession,
  BOOTSTRAPPED_ADMIN_EMAIL,
  CustomTemplate,
  CutiConfig,
  DEFAULT_CUTI_CONFIG,
  DEFAULT_TTD_CONFIG,
  IncomingLetter,
  LetterRequest,
  LetterShare,
  PmbmConfig,
  PmbmPoster,
  RequestStatus,
  SignatoryKey,
  StaffMember,
  StaffProfile,
  StaffRole,
  STATUS_DISPOSISI_LOMBA,
  STATUS_DITERUSKAN_LANGSUNG_WA,
  STATUS_MENUNGGU_PENERUSAN_ADMIN,
  ToastItem,
  TtdConfig,
} from './types';
import { auth, createAuthAccountForStaff, googleProvider } from './lib/firebase';
import {
  createPmbmPoster,
  createStaffMember,
  deleteCustomTemplate,
  deleteIncomingLetter,
  deleteLetterRequest,
  deletePmbmPoster,
  deleteStaffMember,
  deleteStaffProfile,
  deleteTrackingByCodeAndWa,
  fetchTemplatesOnce,
  getStaffMemberByEmail,
  getStaffProfileByEmail,
  publishLetterShareAndForward,
  recordPortalVisit,
  saveCustomTemplate,
  saveCutiConfig,
  saveLembarDisposisi,
  savePmbmConfig,
  saveStaffProfile,
  saveTtdConfig,
  subscribeCutiConfig,
  subscribeIncomingLetters,
  subscribeLetterRequests,
  subscribeLetterShares,
  subscribePmbmConfig,
  subscribePmbmPosters,
  subscribeStaff,
  subscribeStaffProfiles,
  subscribeTemplates,
  subscribeTtdConfig,
  subscribeVisitCount,
  swapPmbmPosterOrder,
  syncTrackingStatus,
  updateLetterNomor,
  updateLetterRequestNomor,
  updateLetterRequestStatus,
  updateLetterTindakLanjut,
  updatePmbmPosterMeta,
  updateStaffMemberRole,
} from './lib/dataService';
import {
  buildLetterRequestPdfDataUrl,
  exportBackupJSON,
  exportIncomingCSV,
  exportIncomingPDF,
  exportLetterRequestPDF,
  exportLetterRequestWord,
  exportRequestsCSV,
  exportRequestsPDF,
  previewTemplatePDF,
} from './lib/documentExport';
import {
  canAccessAdminTab,
  emailToStaffId,
  formatAdminForwardMessage,
  formatJenisLower,
  formatLembarDisposisiRiwayatMessage,
  getDefaultAdminTab,
  getDispositionRoleLabel,
  getLegalisasiCatatanPublik,
  getLegalisasiStageText,
  getStaffRoleLabel,
  getStatusRekapanSuratMasuk,
  getTanggalJamSekarangIndo,
  hasAdminPermission,
  hasAtasanAcc,
  isAnyAdminSession,
  isCutiJenis,
  isDispositionAuthorized,
  isDownloadableKeluarJenis,
  isDumasJenis,
  isIzinKeluarJenis,
  isLegalisasiJenis,
  isLetterReadyForPejabatDisposition,
  isLetterWaitingAdminForward,
  isLimitedAdminSession,
  isMutasiMasuk,
  isRequestDone,
  isRequestEffectivelyDone,
  isSuperAdminSession,
  isSuratForPejabat,
  isSuratLomba,
  isWakaOrKtuRole,
  mergeLetterWithShare,
  normalizeAdminPermissions,
  normalizeCutiConfig,
  parseLegalisasiMeta,
} from './lib/letterLogic';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastContainer } from './components/ToastContainer';
import { MobileBottomNav, MobileHeader, Sidebar } from './components/Sidebar';
import { TopHeader } from './components/TopHeader';
import { HomeView } from './components/HomeView';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { IncomingFormView } from './components/IncomingFormView';
import { RequestFormView } from './components/RequestFormView';
import { LegalisirFormView } from './components/LegalisirFormView';
import { MutasiMasukFormView } from './components/MutasiMasukFormView';
import { CutiFormView } from './components/CutiFormView';
import { DumasFormView } from './components/DumasFormView';
import { LegalisasiProofModal } from './components/LegalisasiProofModal';
import { HasilSuratModal } from './components/HasilSuratModal';
import { TrackingView } from './components/TrackingView';
import { LoginView } from './components/LoginView';
import { AdminInboxView } from './components/AdminInboxView';
import { AdminRequestsView } from './components/AdminRequestsView';
import { AdminCutiView } from './components/AdminCutiView';
import { AdminDumasView } from './components/AdminDumasView';
import { AdminIzinKeluarView } from './components/AdminIzinKeluarView';
import { AdminPmbmView } from './components/AdminPmbmView';
import { AdminStaffView } from './components/AdminStaffView';
import { AdminTemplatesView } from './components/AdminTemplatesView';
import { AdminTtdView } from './components/AdminTtdView';
import { PenggantiIjazahView } from './components/PenggantiIjazahView';
import { PmbmView } from './components/PmbmView';
import { PejabatView } from './components/PejabatView';
import { TeacherShareView } from './components/TeacherShareView';
import { ProfileView } from './components/ProfileView';
import { RiwayatDisposisiModal } from './components/RiwayatDisposisiTimeline';
import { KirimWaModal } from './components/GuruWaForwardBox';
import {
  exportBatchLembarDisposisiPDF,
  exportLembarDisposisiPDF,
  LembarDisposisiOptions,
} from './lib/disposisiPdf';
import {
  isAdminSoundEnabled,
  playChatNotificationSound,
  setAdminSoundEnabled,
  unlockNotificationAudio,
} from './lib/notificationSound';
import {
  ArsipNomorModal,
  ConfirmServiceModal,
  DocPreviewModal,
  LembarDisposisiModal,
  RekapanMasukModal,
  TindakLanjutAction,
  TindakLanjutMeta,
  TindakLanjutModal,
} from './components/Modals';

function EptspApp() {
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [session, setSession] = useState<AuthSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);

  const [letters, setLetters] = useState<IncomingLetter[]>([]);
  const [letterShares, setLetterShares] = useState<Record<string, LetterShare>>({});
  const [requests, setRequests] = useState<LetterRequest[]>([]);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [staffProfiles, setStaffProfiles] = useState<StaffProfile[]>([]);
  const [myProfile, setMyProfile] = useState<StaffProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [templates, setTemplates] = useState<CustomTemplate[]>([]);
  const [ttdConfig, setTtdConfig] = useState<TtdConfig>({ ...DEFAULT_TTD_CONFIG });
  const [cutiConfig, setCutiConfig] = useState<CutiConfig | null>(null);
  const [pmbmConfig, setPmbmConfig] = useState<PmbmConfig | null>(null);
  const [pmbmPosters, setPmbmPosters] = useState<PmbmPoster[]>([]);
  const [pmbmLoading, setPmbmLoading] = useState(false);
  const [visitCount, setVisitCount] = useState<number | null>(null);
  const visitRecordedRef = useRef(false);
  const [dataLoading, setDataLoading] = useState(false);
  const [signatoryKey, setSignatoryKey] = useState<SignatoryKey>('kepala');

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState({
    open: false,
    title: '',
    subtitle: '',
    kode: '',
    wa: '',
  });
  const [previewDoc, setPreviewDoc] = useState<{
    title: string;
    fileName: string;
    fileType: string;
    fileData: string;
    letterId?: string;
  } | null>(null);
  const [tindakLanjutTarget, setTindakLanjutTarget] = useState<{
    letter: IncomingLetter;
    preset: TindakLanjutAction | '';
  } | null>(null);
  const [detailLetterId, setDetailLetterId] = useState<string | null>(null);
  const [waLetterId, setWaLetterId] = useState<string | null>(null);
  const [rekapanOpen, setRekapanOpen] = useState(false);
  const [arsipOpen, setArsipOpen] = useState(false);
  const [disposisiTargetId, setDisposisiTargetId] = useState<string | null>(null);
  const [proofModalTarget, setProofModalTarget] = useState<LetterRequest | null>(null);
  const [hasilSuratModalTarget, setHasilSuratModalTarget] = useState<LetterRequest | null>(null);
  const [trackingWaPrefill, setTrackingWaPrefill] = useState('');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => isAdminSoundEnabled());

  const mainRef = useRef<HTMLElement>(null);
  const seenLetterIdsRef = useRef<Set<string> | null>(null);
  const seenAdminDispKeysRef = useRef<Set<string> | null>(null);
  const seenPejabatLetterIdsRef = useRef<Set<string> | null>(null);
  const seenRequestIdsRef = useRef<Set<string> | null>(null);
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  const staffNameRef = useRef<string>('');

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    staffNameRef.current = session?.staffName || '';
  }, [session?.staffName]);

  const addToast = useCallback(
    (message: string, type: ToastItem['type'] = 'info') => {
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3600);
    },
    []
  );

  const closeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Load public custom templates once so dropdown works for visitors
  useEffect(() => {
    fetchTemplatesOnce()
      .then((list) => setTemplates(list))
      .catch(() => {
        // Handled silently if offline; ErrorBoundary catches fatal errors
      });
  }, []);

  // Auth state observer + RBAC resolution
  useEffect(() => {
    let onlineRetryHandler: (() => void) | null = null;
    const clearOnlineRetry = () => {
      if (onlineRetryHandler) {
        window.removeEventListener('online', onlineRetryHandler);
        onlineRetryHandler = null;
      }
    };

    const resolveSession = async (user: NonNullable<typeof auth.currentUser>) => {
      if (!user.email) {
        setSession(null);
        setAuthLoading(false);
        return;
      }

      const emailLower = user.email.toLowerCase();
      let role: AuthSession['role'] = 'unauthorized';
      let staffName = user.displayName || emailLower;
      let permissions: AdminPermission[] = [];

      if (user.emailVerified && emailLower === BOOTSTRAPPED_ADMIN_EMAIL) {
        role = 'admin';
        staffName = user.displayName || 'Admin TU';
      } else if (user.emailVerified) {
        try {
          const staffDoc = await getStaffMemberByEmail(emailLower);
          if (staffDoc) {
            role = staffDoc.role;
            staffName = staffDoc.name;
            permissions =
              staffDoc.role === 'admin_terbatas'
                ? normalizeAdminPermissions(staffDoc.permissions)
                : [];
          }
          clearOnlineRetry();
        } catch (err) {
          const msg = String(err instanceof Error ? err.message : err || '').toLowerCase();
          if (msg.includes('client is offline') || msg.includes('unavailable')) {
            addToast(
              'Koneksi ke server sedang terputus. Periksa jaringan internet Anda, sistem akan mencoba kembali otomatis saat online.',
              'warning'
            );
            clearOnlineRetry();
            onlineRetryHandler = () => {
              resolveSession(user);
            };
            window.addEventListener('online', onlineRetryHandler, { once: true });
          }
          role = 'unauthorized';
          permissions = [];
        }
      }

      const nextSession: AuthSession = {
        uid: user.uid,
        email: emailLower,
        emailVerified: user.emailVerified,
        displayName: user.displayName || staffName,
        photoURL: user.photoURL,
        role,
        staffName,
        permissions,
      };
      setSession(nextSession);
      setAuthLoading(false);

      if (role === 'admin' || role === 'admin_terbatas') {
        const defaultTab = getDefaultAdminTab(nextSession);
        setActiveTab((prev) => (prev === 'login' || prev === 'home' ? defaultTab : prev));
      } else if (role === 'pejabat') {
        setActiveTab((prev) => (prev === 'login' || prev === 'home' ? 'pejabat' : prev));
      } else if (role === 'penerima') {
        setActiveTab((prev) => (prev === 'login' || prev === 'home' ? 'penerima' : prev));
      }
    };

    const unsub = onAuthStateChanged(auth, (user) => {
      clearOnlineRetry();
      if (!user || !user.email) {
        setSession(null);
        setAuthLoading(false);
        return;
      }
      resolveSession(user);
    });

    return () => {
      clearOnlineRetry();
      unsub();
    };
  }, [addToast]);

  // Live Firestore subscriptions gated on verified staff role & granular permissions
  const staffRole = session?.role;
  const isSuperAdmin = isSuperAdminSession(session);
  const isLimitedAdmin = isLimitedAdminSession(session);
  const isAdmin = isAnyAdminSession(session);
  const isPejabat = staffRole === 'pejabat';
  const isPenerima = staffRole === 'penerima';
  const canDisposisiSurat = hasAdminPermission(session, 'disposisi_surat');
  const canBuatCetakSurat = hasAdminPermission(session, 'buat_cetak_surat');
  const canPenomoranSurat = hasAdminPermission(session, 'penomoran_surat');
  const canKelolaSurat = hasAdminPermission(session, 'kelola_surat');
  const canVerifikasiStatus = hasAdminPermission(session, 'verifikasi_status');
  const canHapusData = hasAdminPermission(session, 'hapus_data');
  const canReadLetters = isPejabat || isPenerima || canAccessAdminTab(session, 'admin');
  const canReadRequests =
    isAdmin &&
    (canAccessAdminTab(session, 'req-admin') ||
      canAccessAdminTab(session, 'izin-keluar-admin') ||
      canAccessAdminTab(session, 'cuti-admin') ||
      canAccessAdminTab(session, 'dumas-admin'));
  const canManagePmbm = canAccessAdminTab(session, 'pmbm-admin');
  const canDispose = Boolean(session && isDispositionAuthorized(staffRole || 'unauthorized', session.staffName));
  const isWakaOrKtu = Boolean(session && isWakaOrKtuRole(staffRole || 'unauthorized', session.staffName));
  const canForwardWa = canDisposisiSurat || isWakaOrKtu;
  const canSaveLembarDisposisi = canDispose;

  // Keep signed-in non-bootstrapped staff role & permissions synced live when Super Admin edits them
  useEffect(() => {
    if (!session || !session.emailVerified || session.email === BOOTSTRAPPED_ADMIN_EMAIL) return;
    if (staffList.length === 0 || (!isAdmin && !isPejabat && !isPenerima)) return;
    const myId = emailToStaffId(session.email);
    const myStaff = staffList.find(
      (s) => s.email.toLowerCase() === session.email.toLowerCase() || s.id === myId
    );
    if (!myStaff) return;
    const nextPerms =
      myStaff.role === 'admin_terbatas' ? normalizeAdminPermissions(myStaff.permissions) : [];
    const prevPerms =
      session.role === 'admin_terbatas' ? normalizeAdminPermissions(session.permissions) : [];
    const permsChanged = nextPerms.join(',') !== prevPerms.join(',');
    if (myStaff.role !== session.role || myStaff.name !== session.staffName || permsChanged) {
      setSession((prev) =>
        prev
          ? {
              ...prev,
              role: myStaff.role,
              staffName: myStaff.name,
              permissions: nextPerms,
            }
          : prev
      );
    }
  }, [staffList, session, isAdmin, isPejabat, isPenerima]);

  // Redirect automatically if current admin tab is no longer permitted
  useEffect(() => {
    const adminOnly: AppTab[] = [
      'admin',
      'req-admin',
      'balasan-admin',
      'izin-keluar-admin',
      'cuti-admin',
      'dumas-admin',
      'pmbm-admin',
      'akun',
      'template',
      'ttd',
    ];
    if (isAdmin && adminOnly.includes(activeTab) && !canAccessAdminTab(session, activeTab)) {
      const fallback = getDefaultAdminTab(session);
      setActiveTab(fallback);
      addToast('Hak akses Anda diperbarui. Halaman dialihkan ke menu yang tersedia.', 'warning');
    } else if (isLimitedAdmin && activeTab === 'home') {
      setActiveTab(getDefaultAdminTab(session));
    } else if (isPenerima && activeTab !== 'penerima' && activeTab !== 'profil') {
      setActiveTab('penerima');
    } else if (isPejabat && activeTab === 'penerima') {
      setActiveTab('pejabat');
    }
  }, [isAdmin, isLimitedAdmin, isPejabat, isPenerima, activeTab, session, addToast]);

  const mergedLetters = useMemo(
    () =>
      letters.map((l) =>
        mergeLetterWithShare(l, l.shareToken ? letterShares[l.shareToken] : null)
      ),
    [letters, letterShares]
  );

  const detailLetter = useMemo(
    () => (detailLetterId ? mergedLetters.find((l) => l.id === detailLetterId) || null : null),
    [detailLetterId, mergedLetters]
  );
  const waLetter = useMemo(
    () => (waLetterId ? mergedLetters.find((l) => l.id === waLetterId) || null : null),
    [waLetterId, mergedLetters]
  );
  const disposisiTarget = useMemo(
    () => (disposisiTargetId ? mergedLetters.find((l) => l.id === disposisiTargetId) || null : null),
    [disposisiTargetId, mergedLetters]
  );
  const previewDocLetter = useMemo(
    () => (previewDoc?.letterId ? mergedLetters.find((l) => l.id === previewDoc.letterId) || null : null),
    [previewDoc, mergedLetters]
  );

  const sessionEmail = session?.email || '';

  useEffect(() => {
    if (!isAdmin && !isPejabat && !isPenerima) return;
    const unlock = () => unlockNotificationAudio();
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [isAdmin, isPejabat, isPenerima]);

  const handleToggleSound = useCallback(() => {
    const next = !soundEnabledRef.current;
    soundEnabledRef.current = next;
    setSoundEnabled(next);
    setAdminSoundEnabled(next);
    if (next) {
      unlockNotificationAudio();
      playChatNotificationSound({ force: true });
      addToast('Suara notifikasi permintaan & surat masuk diaktifkan.', 'success');
    } else {
      addToast('Suara notifikasi dibisukan.', 'info');
    }
  }, [addToast]);

  useEffect(() => {
    if (!isAdmin && !isPejabat && !isPenerima) {
      setLetters([]);
      setLetterShares({});
      setRequests([]);
      setStaffList([]);
      setStaffProfiles([]);
      setMyProfile(null);
      seenLetterIdsRef.current = null;
      seenAdminDispKeysRef.current = null;
      seenPejabatLetterIdsRef.current = null;
      seenRequestIdsRef.current = null;
      return;
    }

    setDataLoading(canReadLetters || canReadRequests);
    const unsubs: Array<() => void> = [];
    const onErr = (err: unknown) => {
      console.error(err);
      setDataLoading(false);
    };

    if (canReadLetters) {
      unsubs.push(
      subscribeIncomingLetters((items) => {
        if (isAdmin) {
          const nextDispKeys = new Set(
            items
              .filter(
                (i) =>
                  isLetterWaitingAdminForward(i) ||
                  (Array.isArray(i.riwayat_disposisi) && i.riwayat_disposisi.length > 0)
              )
              .map((i) => `${i.id}:${(i.riwayat_disposisi || []).length}:${i.status}`)
          );

          if (seenLetterIdsRef.current === null) {
            seenLetterIdsRef.current = new Set(items.map((i) => i.id));
            seenAdminDispKeysRef.current = nextDispKeys;
          } else {
            const added = items.filter((i) => !seenLetterIdsRef.current!.has(i.id));
            seenLetterIdsRef.current = new Set(items.map((i) => i.id));

            const newDispCount = Array.from(nextDispKeys).filter(
              (k) => !seenAdminDispKeysRef.current?.has(k)
            ).length;
            const prevDispKeys = seenAdminDispKeysRef.current;
            seenAdminDispKeysRef.current = nextDispKeys;

            if (added.length > 0) {
              if (soundEnabledRef.current) {
                playChatNotificationSound();
              }
              const latest = added[0];
              addToast(
                added.length === 1
                  ? `Surat masuk baru dari ${latest.pengirim || 'Pemohon'}`
                  : `${added.length} surat masuk baru diterima`,
                'info'
              );
            } else if (prevDispKeys !== null && newDispCount > 0) {
              const latestDisp = items.find(
                (i) =>
                  isLetterWaitingAdminForward(i) &&
                  !prevDispKeys.has(`${i.id}:${(i.riwayat_disposisi || []).length}:${i.status}`)
              );
              if (latestDisp) {
                if (soundEnabledRef.current) {
                  playChatNotificationSound();
                }
                addToast(
                  latestDisp.status === STATUS_MENUNGGU_PENERUSAN_ADMIN
                    ? `Arahan baru dari Waka/KTU menunggu penerusan WA Admin PTSP: ${latestDisp.perihal}`
                    : `Disposisi baru dari pimpinan perlu diteruskan ke WA guru: ${latestDisp.perihal}`,
                  'info'
                );
              }
            }
          }
        } else if (isPejabat || isPenerima) {
          const myName = staffNameRef.current;
          const myItems = items.filter((i) => isSuratForPejabat(i, myName));
          if (seenPejabatLetterIdsRef.current === null) {
            seenPejabatLetterIdsRef.current = new Set(myItems.map((i) => i.id));
          } else {
            const added = myItems.filter((i) => !seenPejabatLetterIdsRef.current!.has(i.id));
            seenPejabatLetterIdsRef.current = new Set(myItems.map((i) => i.id));
            if (added.length > 0) {
              if (soundEnabledRef.current) {
                playChatNotificationSound();
              }
              const latest = added[0];
              addToast(
                added.length === 1
                  ? isPenerima
                    ? `Surat baru diteruskan kepada Anda: ${latest.perihal || latest.pengirim}`
                    : `Surat masuk baru perlu didisposisikan: ${latest.perihal || latest.pengirim}`
                  : isPenerima
                    ? `${added.length} surat baru diteruskan kepada Anda`
                    : `${added.length} surat masuk baru perlu didisposisikan`,
                'info'
              );
            }
          }
        }
        setLetters(items);
        setDataLoading(false);
      }, onErr)
    );
    unsubs.push(subscribeLetterShares(setLetterShares, onErr));
    } else {
      setLetters([]);
      setLetterShares({});
      seenLetterIdsRef.current = null;
      seenAdminDispKeysRef.current = null;
      seenPejabatLetterIdsRef.current = null;
    }

    unsubs.push(subscribeStaff(setStaffList, onErr));
    unsubs.push(subscribeTtdConfig(setTtdConfig, onErr));
    unsubs.push(subscribeTemplates(setTemplates, onErr));

    if (canReadRequests) {
      unsubs.push(
        subscribeLetterRequests((items) => {
          if (seenRequestIdsRef.current === null) {
            seenRequestIdsRef.current = new Set(items.map((i) => i.id));
          } else {
            const added = items.filter((i) => !seenRequestIdsRef.current!.has(i.id));
            seenRequestIdsRef.current = new Set(items.map((i) => i.id));
            if (added.length > 0) {
              if (soundEnabledRef.current) {
                playChatNotificationSound();
              }
              const latest = added[0];
              addToast(
                added.length === 1
                  ? `Permintaan baru: ${latest.jenis || 'Layanan'} dari ${latest.nama || 'Pemohon'}`
                  : `${added.length} permintaan layanan baru diterima`,
                'info'
              );
            }
          }
          setRequests(items);
          setDataLoading(false);
        }, onErr)
      );
    } else {
      seenRequestIdsRef.current = null;
      setRequests([]);
    }

    if (isSuperAdmin) {
      unsubs.push(subscribeStaffProfiles(setStaffProfiles, onErr));
    } else {
      setStaffProfiles([]);
    }

    if (isAdmin) {
      unsubs.push(subscribeCutiConfig(setCutiConfig, onErr));
      unsubs.push(subscribeVisitCount(setVisitCount, onErr));
    } else {
      setCutiConfig(null);
      setVisitCount(null);
    }

    if (canManagePmbm) {
      setPmbmLoading(true);
      unsubs.push(subscribePmbmConfig(setPmbmConfig, onErr));
      unsubs.push(
        subscribePmbmPosters(
          (items) => {
            setPmbmPosters(items);
            setPmbmLoading(false);
          },
          (err) => {
            onErr(err);
            setPmbmLoading(false);
          }
        )
      );
    } else {
      setPmbmConfig(null);
      setPmbmPosters([]);
      setPmbmLoading(false);
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [isAdmin, isSuperAdmin, isPejabat, isPenerima, canReadLetters, canReadRequests, canManagePmbm, addToast]);

  // Record 1 portal visit per browser session (safe atomic +1 increment; read restricted to Admin)
  useEffect(() => {
    if (visitRecordedRef.current) return;
    visitRecordedRef.current = true;
    const key = 'eptsp_visit_counted_v1';
    try {
      if (window.sessionStorage.getItem(key) === '1') return;
      window.sessionStorage.setItem(key, '1');
    } catch {
      // sessionStorage may be blocked; still record once per mount ref
    }
    void recordPortalVisit();
  }, []);

  // Fetch the signed-in user's own profile document
  useEffect(() => {
    if ((!isAdmin && !isPejabat && !isPenerima) || !sessionEmail) {
      setMyProfile(null);
      setProfileLoading(false);
      return;
    }
    let active = true;
    setProfileLoading(true);
    getStaffProfileByEmail(sessionEmail)
      .then((prof) => {
        if (active) setMyProfile(prof);
      })
      .catch(() => {
        if (active) setMyProfile(null);
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, isPejabat, isPenerima, sessionEmail]);

  const profilesMap = useMemo(() => {
    const map: Record<string, StaffProfile> = {};
    staffProfiles.forEach((p) => {
      map[p.id] = p;
    });
    if (myProfile) {
      map[myProfile.id] = myProfile;
    }
    return map;
  }, [staffProfiles, myProfile]);

  const navigate = useCallback(
    (tab: AppTab) => {
      const adminOnly: AppTab[] = [
        'admin',
        'req-admin',
        'balasan-admin',
        'izin-keluar-admin',
        'cuti-admin',
        'dumas-admin',
        'pmbm-admin',
        'akun',
        'template',
        'ttd',
      ];
      if (adminOnly.includes(tab)) {
        if (!isAdmin) {
          setActiveTab('login');
          return;
        }
        if (!canAccessAdminTab(session, tab)) {
          addToast('Anda tidak memiliki hak akses ke menu tersebut.', 'warning');
          setActiveTab(getDefaultAdminTab(session));
          if (mainRef.current) mainRef.current.scrollTop = 0;
          return;
        }
      }
      if (tab === 'pejabat' && !isPejabat) {
        setActiveTab('login');
        return;
      }
      if (tab === 'penerima' && !isPenerima) {
        setActiveTab('login');
        return;
      }
      if (tab === 'profil' && !isAdmin && !isPejabat && !isPenerima) {
        setActiveTab('login');
        return;
      }
      if (tab === 'home' && isAdmin) {
        setActiveTab(getDefaultAdminTab(session));
        if (mainRef.current) mainRef.current.scrollTop = 0;
        return;
      }
      if (tab === 'home' && isPejabat) {
        setActiveTab('pejabat');
        if (mainRef.current) mainRef.current.scrollTop = 0;
        return;
      }
      if (tab === 'home' && isPenerima) {
        setActiveTab('penerima');
        if (mainRef.current) mainRef.current.scrollTop = 0;
        return;
      }
      setActiveTab(tab);
      if (mainRef.current) mainRef.current.scrollTop = 0;
    },
    [isAdmin, isPejabat, isPenerima, session, addToast]
  );

  const handleEmailSignIn = async (email: string, password: string) => {
    setSigningIn(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (!cred.user.emailVerified) {
        addToast('Email belum diverifikasi. Periksa kotak masuk email Anda.', 'warning');
      } else {
        addToast('Berhasil masuk ke portal.', 'success');
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        addToast(
          'Login Email & Password belum aktif. Aktifkan dulu di Firebase Console (Authentication → Sign-in method).',
          'error'
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/user-not-found' ||
        code === 'auth/wrong-password'
      ) {
        addToast('Email atau password salah.', 'error');
      } else if (code === 'auth/invalid-email') {
        addToast('Format email tidak valid.', 'warning');
      } else if (code === 'auth/too-many-requests') {
        addToast('Terlalu banyak percobaan gagal. Coba lagi beberapa saat.', 'warning');
      } else {
        addToast('Gagal masuk. Periksa koneksi dan coba lagi.', 'error');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      addToast('Berhasil masuk dengan akun Google.', 'success');
    } catch (err: unknown) {
      console.error(err);
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/unauthorized-domain') {
        const host = window.location.hostname;
        addToast(
          `Domain ${host} belum diizinkan di Firebase Auth (Authentication → Settings → Authorized domains).`,
          'error'
        );
      } else if (code === 'auth/popup-blocked') {
        addToast('Pop-up login diblokir browser. Izinkan pop-up untuk situs ini lalu coba lagi.', 'warning');
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        addToast('Login dibatalkan sebelum selesai.', 'info');
      } else if (code === 'auth/operation-not-allowed') {
        addToast('Login Google belum aktif di Firebase Console (Authentication → Sign-in method).', 'error');
      } else if (code === 'auth/network-request-failed') {
        addToast('Koneksi jaringan bermasalah. Periksa internet Anda lalu coba lagi.', 'error');
      } else {
        addToast(`Gagal masuk dengan Google${code ? ` (${code})` : ''}. Coba lagi.`, 'error');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      addToast('Tautan verifikasi berhasil dikirim ulang ke email Anda.', 'success');
    } catch {
      addToast('Gagal mengirim ulang email verifikasi. Tunggu sebentar lalu coba lagi.', 'warning');
    }
  };

  const handleRefreshVerification = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    const user = auth.currentUser;
    if (!user.emailVerified || !user.email) {
      addToast('Email masih belum terverifikasi. Klik tautan di kotak masuk Anda.', 'info');
      return;
    }
    const emailLower = user.email.toLowerCase();
    let role: AuthSession['role'] = 'unauthorized';
    let staffName = user.displayName || emailLower;
    let permissions: AdminPermission[] = [];
    if (emailLower === BOOTSTRAPPED_ADMIN_EMAIL) {
      role = 'admin';
      staffName = user.displayName || 'Admin TU';
    } else {
      try {
        const staffDoc = await getStaffMemberByEmail(emailLower);
        if (staffDoc) {
          role = staffDoc.role;
          staffName = staffDoc.name;
          permissions =
            staffDoc.role === 'admin_terbatas'
              ? normalizeAdminPermissions(staffDoc.permissions)
              : [];
        }
      } catch {
        role = 'unauthorized';
        permissions = [];
      }
    }
    const nextSession: AuthSession = {
      uid: user.uid,
      email: emailLower,
      emailVerified: true,
      displayName: user.displayName || staffName,
      photoURL: user.photoURL,
      role,
      staffName,
      permissions,
    };
    setSession(nextSession);
    if (role === 'admin' || role === 'admin_terbatas') {
      setActiveTab(getDefaultAdminTab(nextSession));
      addToast('Email terverifikasi. Selamat datang di Dashboard Admin!', 'success');
    } else if (role === 'pejabat') {
      setActiveTab('pejabat');
      addToast('Email terverifikasi. Selamat datang di Ruang Disposisi!', 'success');
    } else if (role === 'penerima') {
      setActiveTab('penerima');
      addToast('Email terverifikasi. Selamat datang di Kotak Surat Penerima!', 'success');
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setActiveTab('home');
    addToast('Anda telah keluar dari portal.', 'info');
  };

  const handleCopyText = (text: string, label: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(() => addToast(`${label} (${text}) berhasil disalin.`, 'success'))
        .catch(() => addToast(`Salin manual: ${text}`, 'info'));
    } else {
      addToast(`Salin manual: ${text}`, 'info');
    }
  };

  const badges = useMemo(() => {
    const incomingPending = mergedLetters.filter((l) => {
      const c = getStatusRekapanSuratMasuk(l).code;
      return c !== 'SELESAI' && c !== 'DITOLAK' && l.status !== STATUS_DITERUSKAN_LANGSUNG_WA;
    }).length;
    const reqPending = requests.filter(
      (r) =>
        !isCutiJenis(r.jenis) &&
        !isDumasJenis(r.jenis) &&
        !isIzinKeluarJenis(r.jenis) &&
        !isRequestEffectivelyDone(r)
    ).length;
    const izinKeluarPending = requests.filter(
      (r) => isIzinKeluarJenis(r.jenis) && !isRequestDone(r.status)
    ).length;
    const cutiPending = requests.filter(
      (r) => isCutiJenis(r.jenis) && !isRequestDone(r.status)
    ).length;
    const dumasPending = requests.filter(
      (r) => isDumasJenis(r.jenis) && !isRequestDone(r.status)
    ).length;
    const pejabatPending =
      (isPejabat || isPenerima) && session
        ? mergedLetters.filter(
            (l) =>
              isSuratForPejabat(l, session.staffName) &&
              !hasAtasanAcc(l) &&
              l.keputusanStatus !== 'DITOLAK'
          ).length
        : 0;
    const notificationTotal = isAdmin
      ? (canAccessAdminTab(session, 'admin') ? incomingPending : 0) +
        (canAccessAdminTab(session, 'req-admin') ? reqPending : 0) +
        (canAccessAdminTab(session, 'izin-keluar-admin') ? izinKeluarPending : 0) +
        (canAccessAdminTab(session, 'cuti-admin') ? cutiPending : 0) +
        (canAccessAdminTab(session, 'dumas-admin') ? dumasPending : 0)
      : pejabatPending;
    return {
      incomingPending,
      reqPending,
      izinKeluarPending,
      cutiPending,
      dumasPending,
      pejabatPending,
      notificationTotal,
    };
  }, [mergedLetters, requests, isAdmin, isPejabat, isPenerima, session]);

  // Action handlers
  const handleSaveLetterNomor = async (id: string, nomorAngka: string) => {
    if (!canPenomoranSurat) {
      addToast('Anda tidak memiliki hak akses Penomoran Surat.', 'error');
      return;
    }
    const clean = nomorAngka.replace(/\D/g, '');
    if (!clean) {
      addToast('Masukkan nomor surat berupa angka terlebih dahulu.', 'warning');
      return;
    }
    const saved = await updateLetterNomor(id, clean);
    addToast(`Nomor surat masuk disimpan: ${saved}.`, 'success');
  };

  const handleDeleteLetter = async (id: string) => {
    if (!canHapusData) {
      addToast('Anda tidak memiliki hak akses Hapus Data.', 'error');
      return;
    }
    const target = letters.find((l) => l.id === id);
    await deleteIncomingLetter(id);
    if (target) await deleteTrackingByCodeAndWa(target.noSurat, target.kontak);
    addToast('Surat masuk dihapus.', 'info');
  };

  const handleSaveTindakLanjut = async (
    aksi: TindakLanjutAction,
    tujuan: string,
    catatan: string,
    meta?: TindakLanjutMeta
  ) => {
    if (!tindakLanjutTarget || !session) return;
    const letter =
      mergedLetters.find((l) => l.id === tindakLanjutTarget.letter.id) ||
      tindakLanjutTarget.letter;
    const actorJabatan = isAdmin
      ? 'Admin PTSP'
      : (session.staffName || getDispositionRoleLabel(session.staffName, session.role)).trim();
    const namaLengkap = actorJabatan;
    const oleh = actorJabatan;
    const nowTs = Date.now();
    const tgl = getTanggalJamSekarangIndo(new Date(nowTs));
    const riwayat = Array.isArray(letter.riwayat) ? [...letter.riwayat] : [];

    let nextTujuan = letter.tujuan;
    let nextStatus = letter.status;
    let nextNote = letter.balasanAdminPesan || letter.keputusanCatatan || '';

    try {

    if (aksi === 'TERUSKAN') {
      if (!(isAdmin && canDisposisiSurat) && !isPejabat) {
        addToast('Anda tidak memiliki hak akses Disposisi Surat untuk meneruskan surat.', 'error');
        return;
      }
      nextTujuan = tujuan || 'Kepala Madrasah';
      const forwardMsg = isAdmin
        ? formatAdminForwardMessage(nextTujuan)
        : `${namaLengkap} meneruskan surat kepada ${nextTujuan} untuk didisposisikan.`;
      nextStatus = `Diteruskan ke ${nextTujuan}`;
      nextNote = catatan || forwardMsg;
      riwayat.push({
        oleh: isAdmin ? 'Admin PTSP' : namaLengkap,
        aksi: forwardMsg,
        ke: nextTujuan,
        catatan,
        tanggal: tgl,
      });
      await updateLetterTindakLanjut(
        letter.id,
        {
          tujuan: nextTujuan,
          status: nextStatus,
          riwayat,
        },
        isAdmin
      );
    } else if (aksi === 'TERUSKAN_ADMIN') {
      if (!canDispose) {
        addToast('Aksi ini hanya tersedia untuk pimpinan yang memiliki izin disposisi.', 'error');
        return;
      }
      if (!isLetterReadyForPejabatDisposition(letter)) {
        addToast('Surat harus diteruskan oleh Admin PTSP terlebih dahulu.', 'warning');
        return;
      }
      const jabatan = getDispositionRoleLabel(session.staffName, session.role);
      nextTujuan = tujuan || 'Guru Tujuan';
      nextStatus = STATUS_MENUNGGU_PENERUSAN_ADMIN;
      nextNote = catatan;
      const riwayatDisposisi = [
        ...(Array.isArray(letter.riwayat_disposisi) ? letter.riwayat_disposisi : []),
        {
          namaLengkap,
          jabatan,
          tujuan: nextTujuan,
          catatan,
          waktu: tgl,
          timestamp: nowTs,
        },
      ];
      riwayat.push({
        oleh: namaLengkap,
        aksi: 'Teruskan ke Admin PTSP (Menunggu WA)',
        ke: nextTujuan,
        catatan,
        tanggal: tgl,
      });
      await updateLetterTindakLanjut(
        letter.id,
        {
          tujuan: nextTujuan,
          status: nextStatus,
          keputusanStatus: 'DISETUJUI',
          keputusanOleh: namaLengkap,
          keputusanTanggal: tgl,
          keputusanCatatan: catatan,
          ...(meta && meta.instansi !== undefined
            ? {
                instansi: meta.instansi,
                bidangLomba: meta.bidangLomba,
                bidangLombaLainnya: meta.bidangLombaLainnya,
                tingkatLomba: meta.tingkatLomba,
                batasPendaftaran: meta.batasPendaftaran,
              }
            : {}),
          riwayat,
          riwayat_disposisi: riwayatDisposisi,
        },
        false
      );
    } else if (aksi === 'SELESAI_LANGSUNG') {
      if (!canDispose) {
        addToast('Aksi ini hanya tersedia untuk pimpinan yang memiliki izin disposisi.', 'error');
        return;
      }
      if (!isLetterReadyForPejabatDisposition(letter)) {
        addToast('Surat harus diteruskan oleh Admin PTSP terlebih dahulu.', 'warning');
        return;
      }
      const jabatan = getDispositionRoleLabel(session.staffName, session.role);
      const baseNote = catatan.trim() || 'Sudah diinfokan langsung kepada tujuan.';
      const finalCatatan = /selesai/i.test(baseNote) ? baseNote : `${baseNote} — Selesai.`;
      const balasanMsg = /diinfokan langsung/i.test(finalCatatan)
        ? finalCatatan
        : `Diinfokan langsung: ${finalCatatan}`;
      nextTujuan = letter.tujuan || jabatan;
      nextStatus = 'Selesai';
      nextNote = balasanMsg;
      const riwayatDisposisi = [
        ...(Array.isArray(letter.riwayat_disposisi) ? letter.riwayat_disposisi : []),
        {
          namaLengkap,
          jabatan,
          tujuan: 'Diinfokan Langsung (Selesai)',
          catatan: finalCatatan,
          waktu: tgl,
          timestamp: nowTs,
        },
      ];
      riwayat.push({
        oleh: namaLengkap,
        aksi: 'Sudah Diinfokan / Selesai (Langsung)',
        ke: nextTujuan,
        catatan: finalCatatan,
        tanggal: tgl,
      });
      await updateLetterTindakLanjut(
        letter.id,
        {
          status: nextStatus,
          keputusanStatus: 'DISETUJUI',
          keputusanOleh: letter.keputusanOleh || namaLengkap,
          keputusanTanggal: letter.keputusanTanggal || tgl,
          keputusanCatatan: letter.keputusanCatatan || finalCatatan,
          balasanAdminOleh: namaLengkap,
          balasanAdminPesan: balasanMsg,
          balasanAdminTanggal: tgl,
          riwayat,
          riwayat_disposisi: riwayatDisposisi,
        },
        false,
        true
      );
    } else if (aksi === 'DISPOSISI') {
      if (!canDispose) {
        addToast('Hanya Kepala Madrasah, Kepala Tata Usaha, dan Wakamad yang dapat mendisposisikan surat.', 'error');
        return;
      }
      if (!isLetterReadyForPejabatDisposition(letter)) {
        addToast('Surat harus diteruskan oleh Admin PTSP terlebih dahulu.', 'warning');
        return;
      }
      const jabatan = getDispositionRoleLabel(session.staffName, session.role);
      const leaderFullName = (myProfile?.namaLengkap || session.displayName || session.staffName).trim();
      const isLomba = isSuratLomba(letter);
      nextTujuan = tujuan || 'Admin TU';
      nextStatus = isLomba ? STATUS_DISPOSISI_LOMBA : 'Telah Didisposisikan';
      nextNote = catatan;
      const dispOpts = meta?.lembarDisposisi;
      const savedDisp = dispOpts
        ? {
            ...dispOpts,
            disimpanOleh: leaderFullName,
            disimpanJabatan: jabatan,
            disimpanWaktu: tgl,
            timestamp: nowTs,
          }
        : undefined;
      if (dispOpts) {
        const tujuanSummary =
          [...dispOpts.kepada, dispOpts.kepadaLainnya.trim()].filter(Boolean).join(', ') || nextTujuan;
        const instruksiSummary = [...dispOpts.petunjuk, dispOpts.petunjukLainnya.trim()]
          .filter(Boolean)
          .join(', ');
        const catatanParts = [
          `Tujuan: ${tujuanSummary}`,
          `Sifat: ${dispOpts.sifatSurat}`,
          instruksiSummary ? `Petunjuk: ${instruksiSummary}` : '',
          dispOpts.catatan.trim() ? `Catatan: ${dispOpts.catatan.trim()}` : '',
        ].filter(Boolean);
        riwayat.push({
          oleh: `${leaderFullName} (${jabatan})`,
          aksi: formatLembarDisposisiRiwayatMessage(leaderFullName, jabatan, tgl),
          ke: tujuanSummary,
          catatan: catatanParts.join(' | '),
          tanggal: tgl,
        });
      }
      const riwayatDisposisi = [
        ...(Array.isArray(letter.riwayat_disposisi) ? letter.riwayat_disposisi : []),
        {
          namaLengkap,
          jabatan,
          tujuan: nextTujuan,
          catatan,
          waktu: tgl,
          timestamp: nowTs,
        },
      ];
      riwayat.push({
        oleh: namaLengkap,
        aksi: 'Disposisi dan Teruskan',
        ke: nextTujuan,
        catatan,
        tanggal: tgl,
      });
      await updateLetterTindakLanjut(
        letter.id,
        {
          tujuan: nextTujuan,
          status: nextStatus,
          keputusanStatus: 'DISETUJUI',
          keputusanOleh: namaLengkap,
          keputusanTanggal: tgl,
          keputusanCatatan: catatan,
          ...(isLomba && meta && meta.instansi !== undefined
            ? {
                instansi: meta.instansi,
                bidangLomba: meta.bidangLomba,
                bidangLombaLainnya: meta.bidangLombaLainnya,
                tingkatLomba: meta.tingkatLomba,
                batasPendaftaran: meta.batasPendaftaran,
              }
            : {}),
          ...(savedDisp ? { lembarDisposisi: savedDisp } : {}),
          riwayat,
          riwayat_disposisi: riwayatDisposisi,
        },
        isAdmin
      );
    } else if (aksi === 'ACC') {
      if (!canDispose) {
        addToast('Hanya Kepala Madrasah, Kepala Tata Usaha, dan Wakamad yang dapat memberikan ACC.', 'error');
        return;
      }
      if (!isLetterReadyForPejabatDisposition(letter)) {
        addToast('Surat harus diteruskan oleh Admin PTSP terlebih dahulu.', 'warning');
        return;
      }
      nextTujuan = isAdmin ? letter.tujuan : 'Admin TU';
      nextStatus = `Disetujui (${namaLengkap})`;
      nextNote = catatan;
      riwayat.push({ oleh: namaLengkap, aksi: 'ACC / Disetujui', ke: 'Admin TU', catatan, tanggal: tgl });
      await updateLetterTindakLanjut(
        letter.id,
        {
          ...(isAdmin ? {} : { tujuan: nextTujuan }),
          status: nextStatus,
          keputusanStatus: 'DISETUJUI',
          keputusanOleh: namaLengkap,
          keputusanTanggal: tgl,
          keputusanCatatan: catatan,
          riwayat,
        },
        isAdmin
      );
    } else if (aksi === 'TOLAK') {
      if (!(isAdmin && canDisposisiSurat) && !canDispose) {
        addToast('Anda tidak memiliki hak akses untuk menolak surat ini.', 'error');
        return;
      }
      if (!isAdmin && !isLetterReadyForPejabatDisposition(letter)) {
        addToast('Surat harus diteruskan oleh Admin PTSP terlebih dahulu.', 'warning');
        return;
      }
      nextTujuan = isAdmin ? letter.tujuan : 'Admin TU';
      nextStatus = `Ditolak (${isAdmin ? oleh : namaLengkap})`;
      nextNote = catatan;
      riwayat.push({ oleh: isAdmin ? oleh : namaLengkap, aksi: 'Ditolak', ke: 'Admin TU', catatan, tanggal: tgl });
      await updateLetterTindakLanjut(
        letter.id,
        {
          ...(!isAdmin && canDispose ? { tujuan: 'Admin TU' } : {}),
          status: nextStatus,
          keputusanStatus: 'DITOLAK',
          keputusanOleh: isAdmin ? oleh : namaLengkap,
          keputusanTanggal: tgl,
          keputusanCatatan: catatan,
          riwayat,
        },
        isAdmin
      );
    } else if (aksi === 'BALAS_SELESAI') {
      if (isAdmin && !canVerifikasiStatus && !canDisposisiSurat) {
        addToast('Anda tidak memiliki hak akses untuk membalas atau mengubah status surat.', 'error');
        return;
      }
      if (!/selesai/i.test(catatan)) {
        addToast('Balasan Admin wajib memuat kata "Selesai" agar tercatat di rekapan.', 'warning');
        return;
      }
      nextStatus = hasAtasanAcc(letter) ? 'Selesai' : 'Dibalas Admin (Menunggu ACC Atasan)';
      nextNote = catatan;
      riwayat.push({
        oleh,
        aksi: 'Balasan Admin (Selesai)',
        ke: 'Pemohon',
        catatan,
        tanggal: tgl,
      });
      await updateLetterTindakLanjut(
        letter.id,
        {
          status: nextStatus,
          balasanAdminOleh: oleh,
          balasanAdminPesan: catatan,
          balasanAdminTanggal: tgl,
          riwayat,
        },
        isAdmin
      );
    }

    await syncTrackingStatus({
      kodeReg: letter.noSurat,
      waPhone: letter.kontak,
      kategori: 'MASUK',
      jenis: isMutasiMasuk(letter) ? 'Pengajuan Mutasi Masuk' : 'Surat Masuk',
      nama: letter.pengirim,
      tujuan: nextTujuan,
      status: nextStatus,
      tanggalPengajuan: letter.tanggal,
      updatedLabel: tgl,
      catatanPublik: nextNote,
    });

    setTindakLanjutTarget(null);
    addToast(
      aksi === 'TERUSKAN'
        ? `Surat berhasil diteruskan kepada ${nextTujuan} untuk didisposisikan.`
        : aksi === 'TERUSKAN_ADMIN'
          ? 'Status surat berubah menjadi Menunggu Penerusan Admin PTSP. Admin PTSP akan menerima notifikasi.'
          : aksi === 'SELESAI_LANGSUNG'
            ? 'Surat ditandai Sudah Diinfokan / Selesai tanpa masuk ke antrean Admin PTSP.'
            : aksi === 'DISPOSISI'
              ? isSuratLomba(letter)
                ? 'Disposisi tersimpan. Status berubah menjadi Didisposisikan - Menunggu Tindak Lanjut Admin.'
                : 'Disposisi tersimpan. Status surat otomatis berubah menjadi Telah Didisposisikan.'
              : 'Tindak lanjut berhasil disimpan.',
      'success'
    );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/insufficient permissions|permission-denied/i.test(msg)) {
        addToast(
          'Izin ditolak saat memperbarui surat. Pastikan akun Anda terdaftar sebagai Admin PTSP atau pejabat yang berwenang dan muat ulang halaman.',
          'error'
        );
      } else {
        addToast('Gagal menyimpan tindak lanjut surat. Silakan coba lagi.', 'error');
      }
      console.error('Failed to save tindak lanjut:', err);
    }
  };

  const handleForwardToGuruWa = async (
    letter: IncomingLetter,
    params: {
      guruWa: string;
      shareToken: string;
      waUrl: string;
      message: string;
    }
  ) => {
    if (!canForwardWa || !session) {
      addToast('Hanya Admin PTSP, Wakamad, atau Kepala Tata Usaha yang dapat mengirim WA dokumen.', 'error');
      return;
    }
    const latestDisp =
      Array.isArray(letter.riwayat_disposisi) && letter.riwayat_disposisi.length > 0
        ? letter.riwayat_disposisi[letter.riwayat_disposisi.length - 1]
        : null;
    const sentAt = getTanggalJamSekarangIndo();
    const senderLabel = isAdmin
      ? 'Admin PTSP'
      : (session.staffName || getDispositionRoleLabel(session.staffName, session.role)).trim();
    try {
      await publishLetterShareAndForward(letter, {
        token: params.shareToken,
        guruWa: params.guruWa,
        sentAt,
        disposisiOleh: latestDisp
          ? `${latestDisp.namaLengkap} (${latestDisp.jabatan})`
          : letter.keputusanOleh || senderLabel || 'Pimpinan',
        disposisiCatatan: latestDisp?.catatan || letter.keputusanCatatan || '',
        disposisiWaktu: latestDisp?.waktu || letter.keputusanTanggal || sentAt,
        senderLabel,
        isLeaderDirect: !isAdmin,
      });
      try {
        await syncTrackingStatus({
          kodeReg: letter.noSurat,
          waPhone: letter.kontak,
          kategori: 'MASUK',
          jenis: isMutasiMasuk(letter) ? 'Pengajuan Mutasi Masuk' : 'Surat Masuk',
          nama: letter.pengirim,
          tujuan: letter.tujuan || 'Guru Tujuan',
          status: 'Selesai',
          tanggalPengajuan: letter.tanggal,
          updatedLabel: sentAt,
          catatanPublik: isAdmin
            ? 'Surat telah diteruskan ke Guru via WA — Selesai.'
            : 'Surat telah diinfokan langsung via WA — Selesai.',
        });
      } catch {
        // Non-fatal: WA forwarding already succeeded
      }
      try {
        window.open(params.waUrl, '_blank', 'noopener,noreferrer');
      } catch {
        // Inline fallback link in GuruWaForwardBox handles blocked pop-ups
      }
      addToast(
        isAdmin
          ? 'Surat diteruskan ke Guru via WA & status otomatis menjadi Selesai.'
          : 'WA dikirim langsung & status surat otomatis menjadi Selesai (tanpa masuk antrean Admin PTSP).',
        'success'
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/insufficient permissions|permission-denied/i.test(msg)) {
        addToast(
          'Izin ditolak saat menyimpan pengiriman WA pada surat ini. Silakan muat ulang halaman lalu coba kembali.',
          'error'
        );
      } else {
        addToast('Gagal mengirim tautan WhatsApp. Silakan coba lagi.', 'error');
      }
      console.error('Failed to forward WA:', err);
      throw err;
    }
  };

  const handleSaveLembarDisposisi = async (
    letter: IncomingLetter,
    opts: LembarDisposisiOptions
  ) => {
    if (!session || !canSaveLembarDisposisi) {
      addToast('Hanya Kepala Madrasah, Kepala Tata Usaha, atau Wakamad yang dapat menyimpan lembar disposisi.', 'error');
      return;
    }
    const nowTs = Date.now();
    const waktu = getTanggalJamSekarangIndo(new Date(nowTs));
    const namaLengkap = (myProfile?.namaLengkap || session.displayName || session.staffName).trim();
    const jabatan = getDispositionRoleLabel(session.staffName, session.role);
    const tujuanSummary = [...opts.kepada, opts.kepadaLainnya.trim()].filter(Boolean).join(', ') || '-';
    const instruksiSummary = [...opts.petunjuk, opts.petunjukLainnya.trim()].filter(Boolean).join(', ');
    const catatanParts = [
      `Tujuan: ${tujuanSummary}`,
      `Sifat: ${opts.sifatSurat}`,
      instruksiSummary ? `Petunjuk: ${instruksiSummary}` : '',
      opts.catatan.trim() ? `Catatan: ${opts.catatan.trim()}` : '',
    ].filter(Boolean);
    const newRiwayatEntry = {
      oleh: `${namaLengkap} (${jabatan})`,
      aksi: formatLembarDisposisiRiwayatMessage(namaLengkap, jabatan, waktu),
      ke: tujuanSummary,
      catatan: catatanParts.join(' | '),
      tanggal: waktu,
    };
    const updatedRiwayat = [...(Array.isArray(letter.riwayat) ? letter.riwayat : []), newRiwayatEntry];
    await saveLembarDisposisi(
      letter.id,
      {
        ...opts,
        disimpanOleh: namaLengkap,
        disimpanJabatan: jabatan,
        disimpanWaktu: waktu,
        timestamp: nowTs,
      },
      updatedRiwayat
    );
    addToast(
      'Lembar disposisi berhasil disimpan permanen dan tercatat di riwayat aktivitas surat.',
      'success'
    );
  };

  const handleSaveReqNomor = async (
    id: string,
    noUrut: string,
    kodeKlasifikasi: string,
    bulanTahun: string
  ) => {
    if (!canPenomoranSurat) {
      addToast('Anda tidak memiliki hak akses Penomoran Surat.', 'error');
      return;
    }
    await updateLetterRequestNomor(id, noUrut, kodeKlasifikasi, bulanTahun);
    addToast('Penomoran surat berhasil disimpan.', 'success');
  };

  const handleUpdateReqStatus = async (
    id: string,
    status: RequestStatus,
    options?: {
      silent?: boolean;
      proof?: {
        buktiKirimName?: string;
        buktiKirimType?: string;
        buktiKirimData?: string;
        nomorResi?: string;
      };
      hasilSurat?: {
        hasilSuratName: string;
        hasilSuratType: string;
        hasilSuratData: string;
      };
    }
  ) => {
    if (!canVerifikasiStatus) {
      addToast('Anda tidak memiliki hak akses Verifikasi / Ubah Status Layanan.', 'error');
      return;
    }
    const req = requests.find((r) => r.id === id);
    const prevReq = req;
    const proof = options?.proof;
    let hasilSurat = options?.hasilSurat;
    let autoPdfTooLarge = false;

    if (
      req &&
      !isLegalisasiJenis(req.jenis) &&
      !isCutiJenis(req.jenis) &&
      !isDumasJenis(req.jenis) &&
      isRequestDone(status) &&
      isDownloadableKeluarJenis(req.jenis) &&
      !hasilSurat &&
      !req.hasilSuratData
    ) {
      try {
        const built = buildLetterRequestPdfDataUrl(req, signatoryKey, ttdConfig, templates);
        if (!built.tooLarge && built.fileData) {
          hasilSurat = {
            hasilSuratName: built.fileName,
            hasilSuratType: built.fileType,
            hasilSuratData: built.fileData,
          };
        } else {
          autoPdfTooLarge = true;
        }
      } catch {
        // Non-fatal: still mark status done and let Admin upload manually if needed
      }
    }

    const requestPatch = {
      ...(proof ? proof : {}),
      ...(hasilSurat ? hasilSurat : {}),
    };

    setRequests((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status,
              ...requestPatch,
            }
          : r
      )
    );
    try {
      await updateLetterRequestStatus(
        id,
        status,
        Object.keys(requestPatch).length > 0 ? requestPatch : undefined
      );
    } catch (err) {
      if (prevReq) {
        setRequests((prev) => prev.map((r) => (r.id === id ? prevReq : r)));
      }
      throw err;
    }

    let friendlyStatus: string = status;
    if (req) {
      const isLegalisasi = isLegalisasiJenis(req.jenis);
      const isDownloadableKeluar = isDownloadableKeluarJenis(req.jenis);
      const jenisLower = formatJenisLower(req.jenis);
      const legMeta = isLegalisasi ? parseLegalisasiMeta(req) : null;
      let trackingStatus: string = status;
      let catatanPublik = '';
      const effectiveHasilSurat =
        hasilSurat ||
        (req.hasilSuratData
          ? {
              hasilSuratName: req.hasilSuratName || `${req.jenis.replace(/\s+/g, '_')}.pdf`,
              hasilSuratType: req.hasilSuratType || 'application/pdf',
              hasilSuratData: req.hasilSuratData,
            }
          : undefined);

      if (isLegalisasi && legMeta) {
        if (status === 'Menunggu Verifikasi' || status === 'Menunggu Diproses') {
          trackingStatus = getLegalisasiStageText(1, legMeta);
          catatanPublik = getLegalisasiCatatanPublik(1, legMeta);
          friendlyStatus = 'Menunggu Verifikasi';
        } else if (status === 'Sedang Diverifikasi' || status === 'Sedang Diproses') {
          trackingStatus = getLegalisasiStageText(2, legMeta);
          catatanPublik = getLegalisasiCatatanPublik(2, legMeta);
          friendlyStatus = 'Sedang Diverifikasi';
        } else if (status === 'Menunggu Pengesahan') {
          trackingStatus = getLegalisasiStageText(3, legMeta);
          catatanPublik = getLegalisasiCatatanPublik(3, legMeta);
          friendlyStatus = 'Menunggu Pengesahan';
        } else {
          trackingStatus = getLegalisasiStageText(4, legMeta);
          catatanPublik = getLegalisasiCatatanPublik(4, legMeta);
          friendlyStatus = 'Telah Dilegalisasi (Selesai)';
        }
      } else if (isDumasJenis(req.jenis)) {
        if (status === 'Menunggu Diproses' || status === 'Menunggu Verifikasi') {
          trackingStatus = 'Menunggu Ditinjau';
          catatanPublik = 'Pengaduan Anda telah diterima dan menunggu ditinjau oleh admin PTSP.';
        } else if (status === 'Sedang Diproses' || status === 'Sedang Diverifikasi') {
          trackingStatus = 'Sedang Ditindaklanjuti';
          catatanPublik = 'Pengaduan Anda sedang ditindaklanjuti oleh MAN 2 Kota Makassar.';
        } else {
          trackingStatus = 'Selesai Ditindaklanjuti';
          catatanPublik = 'Pengaduan Anda telah selesai ditindaklanjuti. Terima kasih atas masukan Anda.';
        }
        friendlyStatus = trackingStatus;
      } else {
        if (status === 'Menunggu Diproses') {
          trackingStatus = `Pemohon telah mengajukan permohonan ${jenisLower}`;
        } else if (status === 'Sedang Diproses') {
          trackingStatus = 'Sedang diproses oleh admin PTSP';
          catatanPublik = 'Permintaan Anda sedang diproses oleh admin PTSP.';
        } else if (status === 'Sudah Dicetak') {
          trackingStatus = 'Surat telah dicetak (menunggu tanda tangan basah atau tanda tangan digital)';
          catatanPublik =
            'Surat telah dicetak (menunggu tanda tangan basah atau tanda tangan digital).';
        } else {
          trackingStatus = 'Surat telah ditandatangani';
          if (isDownloadableKeluar && effectiveHasilSurat?.hasilSuratData) {
            catatanPublik =
              'Surat telah ditandatangani dan dapat diunduh langsung pada Tahap 4 di bawah, atau diambil di loket PTSP.';
          } else if (isDownloadableKeluar) {
            catatanPublik =
              'Surat telah ditandatangani. File unduhan belum tersedia — silakan hubungi Admin PTSP atau ambil di loket.';
          } else {
            catatanPublik =
              'Surat telah ditandatangani dan dapat diambil secara langsung di loket PTSP MAN 2 Kota Makassar.';
          }
        }
        friendlyStatus = trackingStatus;
      }

      await syncTrackingStatus({
        kodeReg: req.kodeReg,
        waPhone: req.kontak,
        kategori: isLegalisasi ? 'LEGALISIR' : 'KELUAR',
        jenis: isLegalisasi ? 'Legalisasi Ijazah / Rapor' : req.jenis,
        nama: req.nama,
        tujuan: 'Admin TU',
        status: trackingStatus,
        tanggalPengajuan: req.tanggalPengajuan,
        updatedLabel: getTanggalJamSekarangIndo(),
        catatanPublik,
        ...(legMeta
          ? {
              jumlahRangkap: legMeta.jumlahRangkap,
              mekanismePengambilan: legMeta.mekanismePengambilan,
            }
          : {}),
        ...(proof
          ? {
              buktiKirimName: proof.buktiKirimName,
              buktiKirimType: proof.buktiKirimType,
              buktiKirimData: proof.buktiKirimData,
              nomorResi: proof.nomorResi,
            }
          : {}),
        ...((isDownloadableKeluar || isCutiJenis(req.jenis)) && effectiveHasilSurat
          ? {
              hasilSuratName: effectiveHasilSurat.hasilSuratName,
              hasilSuratType: effectiveHasilSurat.hasilSuratType,
              hasilSuratData: effectiveHasilSurat.hasilSuratData,
            }
          : {}),
      });
    }
    if (!options?.silent) {
      if (autoPdfTooLarge) {
        addToast(
          'Status Telah Ditandatangani tersimpan, namun PDF otomatis terlalu besar. Gunakan tombol Unggah Surat Jadi.',
          'warning'
        );
      } else {
        addToast(`Status diperbarui: ${friendlyStatus}`, 'success');
      }
    }
  };

  const handleSaveCutiProcess = async (
    req: LetterRequest,
    params: {
      status: RequestStatus;
      nomorResi: string;
      hasilSurat?: { hasilSuratName: string; hasilSuratType: string; hasilSuratData: string };
    }
  ) => {
    if (!canVerifikasiStatus) {
      addToast('Anda tidak memiliki hak akses Verifikasi / Ubah Status Layanan.', 'error');
      return;
    }
    await handleUpdateReqStatus(req.id, params.status, {
      proof: { nomorResi: params.nomorResi },
      hasilSurat: params.hasilSurat,
      silent: true,
    });
    addToast(
      params.hasilSurat
        ? 'Formulir cuti & PDF resmi berhasil disimpan.'
        : 'Status dan catatan pengajuan cuti berhasil disimpan.',
      'success'
    );
  };

  const handleSaveHasilSurat = async (
    req: LetterRequest,
    file: {
      hasilSuratName: string;
      hasilSuratType: string;
      hasilSuratData: string;
    },
    _markSigned: boolean
  ) => {
    if (!canVerifikasiStatus) {
      addToast('Anda tidak memiliki hak akses Verifikasi / Ubah Status Layanan.', 'error');
      return;
    }
    await handleUpdateReqStatus(req.id, 'Telah di TTD', { hasilSurat: file, silent: true });
    addToast(
      'File surat jadi berhasil disimpan dan status otomatis berubah menjadi Telah Ditandatangani.',
      'success'
    );
  };

  const handleDeleteReq = async (id: string) => {
    if (!canHapusData) {
      addToast('Anda tidak memiliki hak akses Hapus Data.', 'error');
      return;
    }
    const req = requests.find((r) => r.id === id);
    await deleteLetterRequest(id);
    if (req) await deleteTrackingByCodeAndWa(req.kodeReg, req.kontak);
    addToast('Permintaan surat dihapus.', 'info');
  };

  const handleExportReqPDF = async (req: LetterRequest) => {
    if (!canBuatCetakSurat) {
      addToast('Anda tidak memiliki hak akses Buat / Cetak Surat.', 'error');
      return;
    }
    if (isLegalisasiJenis(req.jenis)) {
      addToast('Legalisasi Ijazah/Rapor tidak memerlukan pembuatan surat.', 'info');
      return;
    }
    exportLetterRequestPDF(req, signatoryKey, ttdConfig, templates);
    if (canVerifikasiStatus && !isRequestEffectivelyDone(req)) {
      await handleUpdateReqStatus(req.id, 'Sudah Dicetak', { silent: true });
      addToast('PDF surat berhasil diunduh. Status otomatis berubah menjadi Telah Dicetak.', 'success');
    } else {
      addToast('PDF surat berhasil diunduh.', 'success');
    }
  };

  const handleExportReqWord = async (req: LetterRequest) => {
    if (!canBuatCetakSurat) {
      addToast('Anda tidak memiliki hak akses Buat / Cetak Surat.', 'error');
      return;
    }
    if (isLegalisasiJenis(req.jenis)) {
      addToast('Legalisasi Ijazah/Rapor tidak memerlukan pembuatan surat.', 'info');
      return;
    }
    exportLetterRequestWord(req, signatoryKey, ttdConfig, templates);
    if (canVerifikasiStatus && !isRequestEffectivelyDone(req)) {
      await handleUpdateReqStatus(req.id, 'Sudah Dicetak', { silent: true });
      addToast('Dokumen Word surat berhasil diunduh. Status otomatis berubah menjadi Telah Dicetak.', 'success');
    } else {
      addToast('Dokumen Word surat berhasil diunduh.', 'success');
    }
  };

  const handleAddStaff = async (
    email: string,
    name: string,
    role: StaffRole,
    password?: string,
    permissions?: AdminPermission[]
  ): Promise<boolean> => {
    if (!isSuperAdmin) {
      addToast('Hanya Super Admin yang dapat menambah akun admin atau pejabat.', 'error');
      return false;
    }
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    if (cleanEmail === BOOTSTRAPPED_ADMIN_EMAIL) {
      addToast('Email tersebut sudah terdaftar sebagai Super Admin Utama.', 'info');
      return false;
    }

    let authCreated = false;
    let verificationSent = false;
    let alreadyInAuth = false;

    if (password) {
      if (password.length < 6) {
        addToast('Password minimal 6 karakter.', 'warning');
        return false;
      }
      try {
        const result = await createAuthAccountForStaff(cleanEmail, password, cleanName);
        authCreated = true;
        verificationSent = result.verificationSent;
      } catch (err: unknown) {
        const code = (err as { code?: string })?.code || '';
        if (code === 'auth/operation-not-allowed') {
          addToast(
            'Aktifkan penyedia Email/Password di Firebase Console terlebih dahulu (Authentication → Sign-in method).',
            'error'
          );
          return false;
        }
        if (code === 'auth/email-already-in-use') {
          alreadyInAuth = true;
        } else if (code === 'auth/weak-password') {
          addToast('Password terlalu lemah. Gunakan minimal 6 karakter.', 'warning');
          return false;
        } else if (code === 'auth/invalid-email') {
          addToast('Format email tidak valid.', 'warning');
          return false;
        } else if (code === 'auth/network-request-failed') {
          addToast('Koneksi jaringan bermasalah. Periksa internet lalu coba lagi.', 'error');
          return false;
        } else {
          addToast(`Gagal membuat akun login baru${code ? ` (${code})` : ''}.`, 'error');
          return false;
        }
      }
    }

    try {
      await createStaffMember(
        cleanEmail,
        cleanName,
        role,
        role === 'admin_terbatas' ? normalizeAdminPermissions(permissions) : []
      );
    } catch {
      addToast('Gagal menyimpan profil dan peran ke Firestore.', 'error');
      return false;
    }

    if (authCreated) {
      addToast(
        verificationSent
          ? `Akun ${cleanName} (${getStaffRoleLabel(role)}) berhasil dibuat. Email verifikasi terkirim.`
          : `Akun ${cleanName} (${getStaffRoleLabel(role)}) berhasil dibuat.`,
        'success'
      );
    } else if (alreadyInAuth) {
      addToast(
        `Email sudah ada di Firebase Auth; profil & peran ${cleanName} berhasil disimpan ke Firestore.`,
        'info'
      );
    } else {
      addToast(`Akun Google ${cleanName} (${getStaffRoleLabel(role)}) berhasil didaftarkan ke Firestore.`, 'success');
    }
    return true;
  };

  const handleUpdateStaffAccess = async (
    staff: StaffMember,
    name: string,
    nextRole: StaffRole,
    permissions: AdminPermission[]
  ): Promise<boolean> => {
    if (!isSuperAdmin) {
      addToast('Hanya Super Admin yang dapat mengubah peran atau hak akses akun.', 'error');
      return false;
    }
    const cleanName = name.trim() || staff.name;
    const cleanPerms =
      nextRole === 'admin_terbatas' ? normalizeAdminPermissions(permissions) : [];
    try {
      await updateStaffMemberRole(staff.id, cleanName, nextRole, cleanPerms);
      addToast(
        nextRole === 'admin_terbatas'
          ? `Hak akses ${cleanName} diperbarui sebagai Admin Terbatas (${cleanPerms.length} izin aktif).`
          : `Peran ${cleanName} diubah menjadi ${getStaffRoleLabel(nextRole)}.`,
        'success'
      );
      return true;
    } catch {
      addToast('Gagal memperbarui peran dan hak akses akun.', 'error');
      return false;
    }
  };

  const handleDeleteStaff = async (staff: StaffMember) => {
    if (!isSuperAdmin) {
      addToast('Hanya Super Admin yang dapat menghapus akun admin atau pejabat.', 'error');
      return;
    }
    await deleteStaffMember(staff.id);
    await deleteStaffProfile(staff.id);
    addToast(`Akun ${staff.name} dihapus.`, 'info');
  };

  const handleSaveProfile = async (
    data: Omit<StaffProfile, 'createdAt' | 'updatedAt'>
  ) => {
    try {
      const saved = await saveStaffProfile(data);
      setMyProfile(saved);
      if (saved.namaLengkap && auth.currentUser) {
        try {
          await updateProfile(auth.currentUser, { displayName: saved.namaLengkap });
        } catch {
          // Non-fatal: Firestore profile is already persisted
        }
        setSession((prev) =>
          prev
            ? {
                ...prev,
                displayName: saved.namaLengkap,
              }
            : prev
        );
      }
      addToast('Profil akun berhasil disimpan.', 'success');
    } catch {
      addToast('Gagal menyimpan profil akun. Periksa koneksi lalu coba lagi.', 'error');
    }
  };

  const handleSaveTemplate = async (
    tpl: Omit<CustomTemplate, 'createdAt' | 'updatedAt'>,
    isExisting: boolean
  ) => {
    if (!canBuatCetakSurat) {
      addToast('Anda tidak memiliki hak akses Buat / Cetak Surat.', 'error');
      return;
    }
    await saveCustomTemplate(tpl, isExisting);
    addToast('Format surat berhasil disimpan.', 'success');
  };

  const handleDeleteTemplate = async (id: string) => {
    if (!canHapusData) {
      addToast('Anda tidak memiliki hak akses Hapus Data.', 'error');
      return;
    }
    await deleteCustomTemplate(id);
    addToast('Format surat dihapus.', 'info');
  };

  const handleSavePejabatAtas = async (
    partial: Pick<TtdConfig, 'kepalaNama' | 'kepalaNip' | 'kepalaPangkat' | 'kepalaJabatan'>
  ) => {
    if (!isSuperAdmin) {
      addToast('Hanya Super Admin yang dapat mengubah pengaturan sistem.', 'error');
      return;
    }
    await saveTtdConfig({ ...ttdConfig, ...partial });
    addToast('Identitas pejabat atas berhasil disimpan.', 'success');
  };

  const handleSaveTtdBawah = async (
    partial: Pick<TtdConfig, 'ttdKepala' | 'ttdHumas' | 'ttdKesiswaan' | 'ttdKurikulum' | 'ttdSarpras'>
  ) => {
    if (!isSuperAdmin) {
      addToast('Hanya Super Admin yang dapat mengubah pengaturan sistem.', 'error');
      return;
    }
    await saveTtdConfig({ ...ttdConfig, ...partial });
    addToast('Nama penandatangan (TTD) berhasil disimpan.', 'success');
  };

  const handleSaveCutiConfig = async (cfg: CutiConfig): Promise<boolean> => {
    if (!isSuperAdmin) {
      addToast('Hanya Super Admin yang dapat mengubah pengaturan pejabat cuti.', 'error');
      return false;
    }
    try {
      await saveCutiConfig(cfg);
      setCutiConfig({
        atasanNama: cfg.atasanNama.trim(),
        atasanNip: cfg.atasanNip.trim(),
        pejabatJabatan: cfg.pejabatJabatan.trim() || 'KEPALA',
        pejabatNama: cfg.pejabatNama.trim(),
        pejabatNip: cfg.pejabatNip.trim(),
      });
      addToast('Nama & NIP Atasan Langsung dan Kepala berhasil disimpan.', 'success');
      return true;
    } catch (err: unknown) {
      const msg = String(err instanceof Error ? err.message : err || '');
      if (/permission/i.test(msg)) {
        addToast(
          'Gagal menyimpan: perbarui aturan keamanan Firestore agar akses pengaturan cuti aktif untuk Super Admin.',
          'error'
        );
      } else {
        addToast('Gagal menyimpan konfigurasi Atasan Langsung & Kepala.', 'error');
      }
      return false;
    }
  };

  const handleResetCutiConfig = async (): Promise<boolean> => {
    if (!isSuperAdmin) {
      addToast('Hanya Super Admin yang dapat mengubah pengaturan pejabat cuti.', 'error');
      return false;
    }
    return handleSaveCutiConfig({
      atasanNama: ttdConfig.kepalaNama || DEFAULT_CUTI_CONFIG.atasanNama,
      atasanNip: ttdConfig.kepalaNip || DEFAULT_CUTI_CONFIG.atasanNip,
      pejabatJabatan: DEFAULT_CUTI_CONFIG.pejabatJabatan,
      pejabatNama: DEFAULT_CUTI_CONFIG.pejabatNama,
      pejabatNip: DEFAULT_CUTI_CONFIG.pejabatNip,
    });
  };

  const handleResetTtd = async () => {
    if (!isSuperAdmin) {
      addToast('Hanya Super Admin yang dapat mengubah pengaturan sistem.', 'error');
      return;
    }
    await saveTtdConfig({ ...DEFAULT_TTD_CONFIG });
    addToast('Pengaturan pejabat & TTD dikembalikan ke bawaan.', 'info');
  };

  const handleSavePmbmConfig = async (
    cfg: Pick<PmbmConfig, 'title' | 'description' | 'buttonLabel' | 'registrationUrl' | 'isOpen'>
  ) => {
    if (!canAccessAdminTab(session, 'pmbm-admin')) {
      addToast('Anda tidak memiliki izin mengelola informasi PMBM.', 'error');
      return;
    }
    try {
      const saved = await savePmbmConfig(cfg);
      setPmbmConfig(saved);
      addToast('Pengaturan informasi dan tautan pendaftaran PMBM berhasil disimpan.', 'success');
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan PMBM.', 'error');
    }
  };

  const handleUploadPmbmPoster = async (poster: {
    id: string;
    title: string;
    fileName: string;
    fileType: string;
    fileData: string;
    orderIndex: number;
    uploadedBy: string;
  }) => {
    if (!canAccessAdminTab(session, 'pmbm-admin')) {
      addToast('Anda tidak memiliki izin mengunggah poster PMBM.', 'error');
      return;
    }
    await createPmbmPoster(poster);
  };

  const handleUpdatePmbmPosterTitle = async (id: string, title: string) => {
    if (!canAccessAdminTab(session, 'pmbm-admin')) {
      addToast('Anda tidak memiliki izin mengubah poster PMBM.', 'error');
      return;
    }
    try {
      await updatePmbmPosterMeta(id, { title });
      addToast('Judul halaman poster diperbarui.', 'success');
    } catch {
      addToast('Gagal memperbarui judul poster.', 'error');
    }
  };

  const handleSwapPmbmPosterOrder = async (a: PmbmPoster, b: PmbmPoster) => {
    if (!canAccessAdminTab(session, 'pmbm-admin')) return;
    try {
      await swapPmbmPosterOrder(a, b);
    } catch {
      addToast('Gagal mengubah urutan poster.', 'error');
    }
  };

  const handleDeletePmbmPoster = async (id: string) => {
    if (!canAccessAdminTab(session, 'pmbm-admin') && !canHapusData) {
      addToast('Anda tidak memiliki izin menghapus poster PMBM.', 'error');
      return;
    }
    try {
      await deletePmbmPoster(id);
      addToast('Poster PMBM berhasil dihapus.', 'info');
    } catch {
      addToast('Gagal menghapus poster PMBM.', 'error');
    }
  };

  const isStaffShell = isAdmin || isPejabat || isPenerima;

  return (
    <div
      className={
        isStaffShell
          ? 'flex h-screen overflow-hidden bg-inner-canvas text-slate-800'
          : 'flex flex-col h-screen overflow-hidden bg-white text-slate-800'
      }
    >
      {isStaffShell ? (
        <div className="hidden md:flex shrink-0">
          <Sidebar
            activeTab={activeTab}
            onSelectTab={navigate}
            session={session}
            profileDisplayName={myProfile?.namaLengkap || undefined}
            onLogout={handleLogout}
            badgeIncoming={badges.incomingPending}
            badgeRequests={badges.reqPending}
            badgeIzinKeluar={badges.izinKeluarPending}
            badgeCuti={badges.cutiPending}
            badgeDumas={badges.dumasPending}
            badgePejabat={badges.pejabatPending}
            badgeNotification={badges.notificationTotal}
            visitCount={isAdmin ? visitCount : null}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
          />
        </div>
      ) : (
        <TopHeader
          activeTab={activeTab}
          onSelectTab={navigate}
          session={session}
          profileDisplayName={myProfile?.namaLengkap || undefined}
          onLogout={handleLogout}
          badgeIncoming={badges.incomingPending}
          badgeRequests={badges.reqPending}
          badgeIzinKeluar={badges.izinKeluarPending}
          badgeCuti={badges.cutiPending}
          badgePejabat={badges.pejabatPending}
          badgeNotification={badges.notificationTotal}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
        />
      )}

      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {isStaffShell && (
          <MobileHeader
            onSelectTab={navigate}
            session={session}
            profileDisplayName={myProfile?.namaLengkap || undefined}
            onLogout={handleLogout}
            badgeNotification={badges.notificationTotal}
            visitCount={isAdmin ? visitCount : null}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
          />
        )}

        <ToastContainer toasts={toasts} onClose={closeToast} />

        <main
          ref={mainRef}
          className={`flex-1 overflow-y-auto no-scrollbar ${
            isStaffShell ? '' : 'bg-slate-50/70'
          }`}
        >
          {activeTab === 'home' && !isStaffShell && (
            <HomeView onNavigate={navigate} onCopyPhone={handleCopyText} />
          )}

          {activeTab === 'user' && (
            <IncomingFormView
              onBack={() => navigate('home')}
              onToast={addToast}
              onSuccess={(title, kode, wa, subtitle) =>
                setConfirmState({ open: true, title, kode, wa, subtitle })
              }
            />
          )}

          {activeTab === 'req-user' && (
            <RequestFormView
              customTemplates={templates}
              onBack={() => navigate('home')}
              onOpenCuti={() => navigate('cuti')}
              onToast={addToast}
              onSuccess={(title, kode, wa, subtitle) =>
                setConfirmState({ open: true, title, kode, wa, subtitle })
              }
            />
          )}

          {(activeTab === 'legalisir' || activeTab === 'legalisir-akreditasi') && (
            <LegalisirFormView
              key={activeTab}
              initialJenis={activeTab === 'legalisir-akreditasi' ? 'AKREDITASI' : ''}
              onBack={() => navigate('home')}
              onToast={addToast}
              onSuccess={(title, kode, wa, subtitle) =>
                setConfirmState({ open: true, title, kode, wa, subtitle })
              }
            />
          )}

          {activeTab === 'cuti' && (
            <CutiFormView
              onBack={() => navigate('req-user')}
              onToast={addToast}
              onSuccess={(title, kode, wa, subtitle) =>
                setConfirmState({ open: true, title, kode, wa, subtitle })
              }
            />
          )}

          {activeTab === 'mutasi-masuk' && (
            <MutasiMasukFormView
              onBack={() => navigate('home')}
              onToast={addToast}
              onSuccess={(title, kode, wa, subtitle) =>
                setConfirmState({ open: true, title, kode, wa, subtitle })
              }
            />
          )}

          {activeTab === 'dumas' && (
            <DumasFormView
              onBack={() => navigate('home')}
              onToast={addToast}
              onSuccess={(title, kode, wa, subtitle) =>
                setConfirmState({ open: true, title, kode, wa, subtitle })
              }
            />
          )}

          {activeTab === 'pengganti-ijazah' && (
            <PenggantiIjazahView onBack={() => navigate('home')} />
          )}

          {activeTab === 'pmbm' && (
            <PmbmView
              onBack={() =>
                navigate(isAdmin && canAccessAdminTab(session, 'pmbm-admin') ? 'pmbm-admin' : 'home')
              }
              initialConfig={pmbmConfig}
              initialPosters={pmbmPosters}
            />
          )}

          {activeTab === 'tracking' && (
            <TrackingView
              key={trackingWaPrefill || 'manual'}
              initialWaLast4={trackingWaPrefill}
              onBack={() => navigate('home')}
              onToast={addToast}
            />
          )}

          {activeTab === 'login' && (
            <LoginView
              session={session}
              authLoading={authLoading}
              signingIn={signingIn}
              onEmailSignIn={handleEmailSignIn}
              onGoogleSignIn={handleGoogleSignIn}
              onResendVerification={handleResendVerification}
              onRefreshVerification={handleRefreshVerification}
              onLogout={handleLogout}
              onBack={() => navigate('home')}
            />
          )}

          {activeTab === 'admin' && isAdmin && canAccessAdminTab(session, 'admin') && (
            <AdminInboxView
              letters={mergedLetters}
              requests={requests}
              staffList={staffList}
              profilesMap={profilesMap}
              loading={dataLoading}
              canNumber={canPenomoranSurat}
              canDispose={canDisposisiSurat}
              canVerifyStatus={canVerifikasiStatus}
              canDelete={canHapusData}
              canBackup={isSuperAdmin}
              onSaveNomor={handleSaveLetterNomor}
              onDelete={handleDeleteLetter}
              onPreviewDoc={(letter) =>
                setPreviewDoc({
                  title: `Surat Masuk: ${letter.noSurat}`,
                  fileName: letter.fileName,
                  fileType: letter.fileType,
                  fileData: letter.fileData,
                  letterId: letter.id,
                })
              }
              onOpenTindakLanjut={(letter, preset = '') =>
                setTindakLanjutTarget({ letter, preset })
              }
              onOpenRiwayat={(letter) => setDetailLetterId(letter.id)}
              onOpenKirimWa={(letter) => setWaLetterId(letter.id)}
              onPrintDisposisi={(letter) => setDisposisiTargetId(letter.id)}
              onOpenRekapan={() => setRekapanOpen(true)}
              onExportCSV={() => exportIncomingCSV(mergedLetters)}
              onExportPDF={() => exportIncomingPDF(mergedLetters)}
              onExportJSON={() => {
                if (!isSuperAdmin) return;
                exportBackupJSON({
                  exportedAt: new Date().toISOString(),
                  letters: mergedLetters,
                  requests,
                  staffList,
                  templates,
                  ttdConfig,
                });
                addToast('Backup JSON berhasil diunduh.', 'success');
              }}
            />
          )}

          {activeTab === 'req-admin' && isAdmin && canAccessAdminTab(session, 'req-admin') && (
            <AdminRequestsView
              requests={requests}
              loading={dataLoading}
              ttdConfig={ttdConfig}
              signatoryKey={signatoryKey}
              canNumber={canPenomoranSurat}
              canCreatePrint={canBuatCetakSurat}
              canVerifyStatus={canVerifikasiStatus}
              canDelete={canHapusData}
              onChangeSignatory={setSignatoryKey}
              onSaveNomor={handleSaveReqNomor}
              onUpdateStatus={handleUpdateReqStatus}
              onOpenProofModal={(req) => setProofModalTarget(req)}
              onOpenHasilSuratModal={(req) => setHasilSuratModalTarget(req)}
              onDelete={handleDeleteReq}
              onPreviewBukti={(req) =>
                setPreviewDoc({
                  title: `Lampiran: ${req.nama}`,
                  fileName: req.buktiName,
                  fileType: req.buktiType,
                  fileData: req.buktiData,
                })
              }
              onExportPDF={handleExportReqPDF}
              onExportWord={handleExportReqWord}
              onOpenArsip={() => setArsipOpen(true)}
              onExportCSV={() => exportRequestsCSV(requests)}
              onExportListPDF={() => exportRequestsPDF(requests)}
              onCreateBalasan={
                canBuatCetakSurat ? () => navigate('balasan-admin') : undefined
              }
            />
          )}

          {activeTab === 'balasan-admin' && isAdmin && canAccessAdminTab(session, 'balasan-admin') && (
            <RequestFormView
              key="balasan-admin"
              customTemplates={templates}
              fixedJenis="Surat Balasan Kegiatan"
              onBack={() => navigate(getDefaultAdminTab(session))}
              onToast={addToast}
              onSuccess={(_title, kode) => {
                addToast(
                  `Surat Balasan Kegiatan berhasil dibuat (${kode}) dan masuk ke Kelola Permintaan.`,
                  'success'
                );
                navigate(
                  canAccessAdminTab(session, 'req-admin')
                    ? 'req-admin'
                    : getDefaultAdminTab(session)
                );
              }}
            />
          )}

          {activeTab === 'izin-keluar-admin' && isAdmin && canAccessAdminTab(session, 'izin-keluar-admin') && (
            <AdminIzinKeluarView
              requests={requests}
              loading={dataLoading}
              ttdConfig={ttdConfig}
              customTemplates={templates}
              onUpdateStatus={handleUpdateReqStatus}
              onDelete={handleDeleteReq}
              onToast={addToast}
              canVerifyStatus={canVerifikasiStatus}
              canCreatePrint={canBuatCetakSurat}
              canDelete={canHapusData}
            />
          )}

          {activeTab === 'cuti-admin' && isAdmin && canAccessAdminTab(session, 'cuti-admin') && (
            <AdminCutiView
              requests={requests}
              loading={dataLoading}
              ttdConfig={ttdConfig}
              cutiConfig={cutiConfig}
              canManageConfig={isSuperAdmin}
              canCreatePrint={canBuatCetakSurat}
              canVerifyStatus={canVerifikasiStatus}
              canDelete={canHapusData}
              onSaveCutiConfig={handleSaveCutiConfig}
              onResetCutiConfig={handleResetCutiConfig}
              onUpdateStatus={handleUpdateReqStatus}
              onSaveCutiProcess={handleSaveCutiProcess}
              onDelete={handleDeleteReq}
              onPreviewBukti={(req) =>
                setPreviewDoc({
                  title: `Lampiran Cuti: ${req.nama}`,
                  fileName: req.buktiName,
                  fileType: req.buktiType,
                  fileData: req.buktiData,
                })
              }
              onToast={addToast}
            />
          )}

          {activeTab === 'dumas-admin' && isAdmin && canAccessAdminTab(session, 'dumas-admin') && (
            <AdminDumasView
              requests={requests}
              loading={dataLoading}
              canVerifyStatus={canVerifikasiStatus}
              canDelete={canHapusData}
              onUpdateStatus={handleUpdateReqStatus}
              onDelete={handleDeleteReq}
              onToast={addToast}
            />
          )}

          {activeTab === 'pmbm-admin' && isAdmin && canAccessAdminTab(session, 'pmbm-admin') && (
            <AdminPmbmView
              config={pmbmConfig}
              posters={pmbmPosters}
              loading={pmbmLoading}
              adminName={myProfile?.namaLengkap || session?.staffName || 'Admin PTSP'}
              onSaveConfig={handleSavePmbmConfig}
              onUploadPoster={handleUploadPmbmPoster}
              onUpdatePosterTitle={handleUpdatePmbmPosterTitle}
              onSwapPosterOrder={handleSwapPmbmPosterOrder}
              onDeletePoster={handleDeletePmbmPoster}
              onOpenPublicPreview={() => navigate('pmbm')}
              onToast={addToast}
            />
          )}

          {activeTab === 'akun' && isSuperAdmin && (
            <AdminStaffView
              staffList={staffList}
              profilesMap={profilesMap}
              onAddStaff={handleAddStaff}
              onUpdateAccess={handleUpdateStaffAccess}
              onDeleteStaff={handleDeleteStaff}
            />
          )}

          {activeTab === 'template' && isAdmin && canAccessAdminTab(session, 'template') && (
            <AdminTemplatesView
              templates={templates}
              canDelete={canHapusData}
              onSave={handleSaveTemplate}
              onDelete={handleDeleteTemplate}
              onPreviewPDF={(tpl) => {
                if (!tpl.isi.trim()) {
                  addToast('Isi format surat masih kosong.', 'warning');
                  return;
                }
                previewTemplatePDF(tpl, ttdConfig);
              }}
            />
          )}

          {activeTab === 'ttd' && isSuperAdmin && (
            <AdminTtdView
              config={ttdConfig}
              cutiConfig={normalizeCutiConfig(cutiConfig, ttdConfig)}
              onSavePejabatAtas={handleSavePejabatAtas}
              onSaveTtdBawah={handleSaveTtdBawah}
              onSaveCutiConfig={handleSaveCutiConfig}
              onReset={handleResetTtd}
            />
          )}

          {activeTab === 'pejabat' && isPejabat && session && (
            <PejabatView
              pejabatName={session.staffName}
              canDispose={canDispose}
              isWakaOrKtu={isWakaOrKtu}
              letters={mergedLetters}
              loading={dataLoading}
              onPreviewDoc={(letter) =>
                setPreviewDoc({
                  title: `Surat Masuk: ${letter.nomorMadrasah || letter.noSuratAsli || 'Dokumen'}`,
                  fileName: letter.fileName,
                  fileType: letter.fileType,
                  fileData: letter.fileData,
                  letterId: letter.id,
                })
              }
              onOpenTindakLanjut={(letter, preset = '') =>
                setTindakLanjutTarget({ letter, preset })
              }
              onOpenRiwayat={(letter) => setDetailLetterId(letter.id)}
              onOpenKirimWaDirect={(letter) => setWaLetterId(letter.id)}
            />
          )}

          {activeTab === 'penerima' && isPenerima && session && (
            <PejabatView
              pejabatName={session.staffName}
              canDispose={false}
              isWakaOrKtu={false}
              readOnly={true}
              letters={mergedLetters}
              loading={dataLoading}
              onPreviewDoc={(letter) =>
                setPreviewDoc({
                  title: `Surat Masuk: ${letter.nomorMadrasah || letter.noSuratAsli || 'Dokumen'}`,
                  fileName: letter.fileName,
                  fileType: letter.fileType,
                  fileData: letter.fileData,
                  letterId: letter.id,
                })
              }
              onOpenTindakLanjut={() => {}}
              onOpenRiwayat={(letter) => setDetailLetterId(letter.id)}
            />
          )}

          {activeTab === 'profil' && (isAdmin || isPejabat || isPenerima) && session && (
            <ProfileView
              key={emailToStaffId(session.email)}
              session={session}
              profile={myProfile}
              loading={profileLoading}
              onSaveProfile={handleSaveProfile}
            />
          )}
        </main>

        <MobileBottomNav
          activeTab={activeTab}
          onSelectTab={navigate}
          session={session}
          badgeIncoming={badges.incomingPending}
          badgeRequests={badges.reqPending}
          badgeIzinKeluar={badges.izinKeluarPending}
          badgeCuti={badges.cutiPending}
          badgeDumas={badges.dumasPending}
          badgePejabat={badges.pejabatPending}
        />
      </div>

      {/* Floating WhatsApp Widget (public pages) */}
      {!isStaffShell && ['home', 'user', 'req-user', 'legalisir', 'legalisir-akreditasi', 'pengganti-ijazah', 'cuti', 'mutasi-masuk', 'dumas', 'pmbm', 'tracking', 'login'].includes(activeTab) && (
        <FloatingWhatsApp onCopyPhone={handleCopyText} />
      )}

      {/* Modals */}
      <ConfirmServiceModal
        open={confirmState.open}
        title={confirmState.title}
        subtitle={confirmState.subtitle}
        kode={confirmState.kode}
        wa={confirmState.wa}
        onTrack={(waLast4) => {
          setConfirmState((prev) => ({ ...prev, open: false }));
          setTrackingWaPrefill(waLast4);
          navigate('tracking');
        }}
        onClose={() => {
          setConfirmState((prev) => ({ ...prev, open: false }));
          navigate('home');
        }}
      />

      <DocPreviewModal
        doc={previewDoc}
        letter={previewDocLetter}
        onClose={() => setPreviewDoc(null)}
        onOpenDisposisi={
          session ? (l) => { setPreviewDoc(null); setDisposisiTargetId(l.id); } : undefined
        }
      />

      <RiwayatDisposisiModal
        letter={detailLetter}
        staffList={staffList}
        profilesMap={profilesMap}
        onClose={() => setDetailLetterId(null)}
        onOpenDisposisi={
          session ? (l) => { setDetailLetterId(null); setDisposisiTargetId(l.id); } : undefined
        }
      />

      <KirimWaModal
        letter={canForwardWa ? waLetter : null}
        mode={isAdmin ? 'admin' : 'leader'}
        staffList={staffList}
        profilesMap={profilesMap}
        onClose={() => setWaLetterId(null)}
        onMarkComplete={
          isWakaOrKtu
            ? (letter) => setTindakLanjutTarget({ letter, preset: 'SELESAI_LANGSUNG' })
            : undefined
        }
        onForwardWa={handleForwardToGuruWa}
        onCopy={handleCopyText}
      />

      <TindakLanjutModal
        letter={
          tindakLanjutTarget
            ? mergedLetters.find((l) => l.id === tindakLanjutTarget.letter.id) ||
              tindakLanjutTarget.letter
            : null
        }
        presetAction={tindakLanjutTarget?.preset || ''}
        isAdmin={isAdmin && (canDisposisiSurat || canVerifikasiStatus)}
        isPejabat={isPejabat}
        canDispose={canDispose}
        isWakaOrKtu={isWakaOrKtu}
        staffList={staffList}
        currentStaffEmail={session?.email || ''}
        onClose={() => setTindakLanjutTarget(null)}
        onOpenDisposisi={(letter) => setDisposisiTargetId(letter.id)}
        onSave={handleSaveTindakLanjut}
      />

      <RekapanMasukModal
        open={rekapanOpen}
        letters={mergedLetters}
        onClose={() => setRekapanOpen(false)}
        onExportCSV={() => exportIncomingCSV(mergedLetters)}
        onExportPDF={() => exportIncomingPDF(mergedLetters)}
        onPrintDisposisi={(letter) => setDisposisiTargetId(letter.id)}
        onExportBatchDisposisi={async (filteredLetters) => {
          await exportBatchLembarDisposisiPDF(filteredLetters);
          addToast(`PDF ${filteredLetters.length} Lembar Disposisi berhasil diunduh.`, 'success');
        }}
      />

      <LembarDisposisiModal
        letter={disposisiTarget}
        canSave={canSaveLembarDisposisi}
        currentUserName={(myProfile?.namaLengkap || session?.displayName || session?.staffName || '').trim()}
        currentUserJabatan={session ? getDispositionRoleLabel(session.staffName, session.role) : ''}
        onClose={() => setDisposisiTargetId(null)}
        onSave={handleSaveLembarDisposisi}
        onDownload={async (letter: IncomingLetter, opts: LembarDisposisiOptions) => {
          await exportLembarDisposisiPDF(letter, opts);
          addToast(`Lembar Disposisi ${letter.noSurat} berhasil diunduh.`, 'success');
        }}
      />

      <ArsipNomorModal
        open={arsipOpen}
        requests={requests}
        onClose={() => setArsipOpen(false)}
        onCopy={handleCopyText}
      />

      <LegalisasiProofModal
        request={proofModalTarget}
        onClose={() => setProofModalTarget(null)}
        onToast={addToast}
        onSave={async (req, proof) => {
          await handleUpdateReqStatus(req.id, 'Telah Dilegalisasi', { proof });
        }}
      />

      <HasilSuratModal
        request={hasilSuratModalTarget}
        onClose={() => setHasilSuratModalTarget(null)}
        onToast={addToast}
        onGenerateAutoPdf={(req) =>
          buildLetterRequestPdfDataUrl(req, signatoryKey, ttdConfig, templates)
        }
        onSave={handleSaveHasilSurat}
      />
    </div>
  );
}

export default function App() {
  const shareToken = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const raw = new URLSearchParams(window.location.search).get('share') || '';
    return /^[A-Za-z0-9_-]{20,64}$/.test(raw) ? raw : '';
  }, []);

  if (shareToken) {
    return (
      <ErrorBoundary>
        <TeacherShareView token={shareToken} />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <EptspApp />
    </ErrorBoundary>
  );
}
