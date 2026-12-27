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
  AppTab,
  AuthSession,
  BOOTSTRAPPED_ADMIN_EMAIL,
  CustomTemplate,
  DEFAULT_TTD_CONFIG,
  IncomingLetter,
  LetterRequest,
  RequestStatus,
  SignatoryKey,
  StaffMember,
  StaffProfile,
  StaffRole,
  ToastItem,
  TtdConfig,
} from './types';
import { auth, createAuthAccountForStaff, googleProvider } from './lib/firebase';
import {
  createStaffMember,
  deleteCustomTemplate,
  deleteIncomingLetter,
  deleteLetterRequest,
  deleteStaffMember,
  deleteStaffProfile,
  deleteTrackingByCodeAndWa,
  fetchTemplatesOnce,
  getStaffMemberByEmail,
  getStaffProfileByEmail,
  saveCustomTemplate,
  saveLembarDisposisi,
  saveStaffProfile,
  saveTtdConfig,
  subscribeIncomingLetters,
  subscribeLetterRequests,
  subscribeStaff,
  subscribeStaffProfiles,
  subscribeTemplates,
  subscribeTtdConfig,
  syncTrackingStatus,
  updateLetterNomor,
  updateLetterRequestNomor,
  updateLetterRequestStatus,
  updateLetterTindakLanjut,
  updateStaffMemberRole,
} from './lib/dataService';
import {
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
  emailToStaffId,
  formatJenisLower,
  getDispositionRoleLabel,
  getLegalisasiCatatanPublik,
  getLegalisasiStageText,
  getStatusRekapanSuratMasuk,
  getTanggalJamSekarangIndo,
  hasAtasanAcc,
  isDispositionAuthorized,
  isKepalaMadrasahRole,
  isLegalisasiJenis,
  isLetterReadyForPejabatDisposition,
  isRequestDone,
  isSuratForPejabat,
  parseLegalisasiMeta,
} from './lib/letterLogic';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastContainer } from './components/ToastContainer';
import { MobileBottomNav, MobileHeader, Sidebar } from './components/Sidebar';
import { HomeView } from './components/HomeView';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { IncomingFormView } from './components/IncomingFormView';
import { RequestFormView } from './components/RequestFormView';
import { LegalisirFormView } from './components/LegalisirFormView';
import { LegalisasiProofModal } from './components/LegalisasiProofModal';
import { TrackingView } from './components/TrackingView';
import { LoginView } from './components/LoginView';
import { AdminInboxView } from './components/AdminInboxView';
import { AdminRequestsView } from './components/AdminRequestsView';
import { AdminStaffView } from './components/AdminStaffView';
import { AdminTemplatesView } from './components/AdminTemplatesView';
import { AdminTtdView } from './components/AdminTtdView';
import { PejabatView } from './components/PejabatView';
import { ProfileView } from './components/ProfileView';
import { RiwayatDisposisiModal } from './components/RiwayatDisposisiTimeline';
import {
  exportBatchLembarDisposisiPDF,
  exportLembarDisposisiPDF,
  LembarDisposisiOptions,
} from './lib/disposisiPdf';
import {
  ArsipNomorModal,
  ConfirmServiceModal,
  DocPreviewModal,
  LembarDisposisiModal,
  RekapanMasukModal,
  TindakLanjutAction,
  TindakLanjutModal,
} from './components/Modals';

function EptspApp() {
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [session, setSession] = useState<AuthSession | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);

  const [letters, setLetters] = useState<IncomingLetter[]>([]);
  const [requests, setRequests] = useState<LetterRequest[]>([]);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [staffProfiles, setStaffProfiles] = useState<StaffProfile[]>([]);
  const [myProfile, setMyProfile] = useState<StaffProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [templates, setTemplates] = useState<CustomTemplate[]>([]);
  const [ttdConfig, setTtdConfig] = useState<TtdConfig>({ ...DEFAULT_TTD_CONFIG });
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
  const [rekapanOpen, setRekapanOpen] = useState(false);
  const [arsipOpen, setArsipOpen] = useState(false);
  const [disposisiTargetId, setDisposisiTargetId] = useState<string | null>(null);
  const [proofModalTarget, setProofModalTarget] = useState<LetterRequest | null>(null);
  const [trackingWaPrefill, setTrackingWaPrefill] = useState('');

  const mainRef = useRef<HTMLElement>(null);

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
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user || !user.email) {
        setSession(null);
        setAuthLoading(false);
        return;
      }

      const emailLower = user.email.toLowerCase();
      let role: AuthSession['role'] = 'unauthorized';
      let staffName = user.displayName || emailLower;

      if (user.emailVerified && emailLower === BOOTSTRAPPED_ADMIN_EMAIL) {
        role = 'admin';
        staffName = user.displayName || 'Admin TU';
      } else if (user.emailVerified) {
        try {
          const staffDoc = await getStaffMemberByEmail(emailLower);
          if (staffDoc) {
            role = staffDoc.role;
            staffName = staffDoc.name;
          }
        } catch {
          role = 'unauthorized';
        }
      }

      setSession({
        uid: user.uid,
        email: emailLower,
        emailVerified: user.emailVerified,
        displayName: user.displayName || staffName,
        photoURL: user.photoURL,
        role,
        staffName,
      });
      setAuthLoading(false);

      if (role === 'admin') {
        setActiveTab((prev) => (prev === 'login' ? 'admin' : prev));
      } else if (role === 'pejabat') {
        setActiveTab((prev) => (prev === 'login' ? 'pejabat' : prev));
      }
    });

    return unsub;
  }, []);

  // Live Firestore subscriptions gated on verified staff role
  const staffRole = session?.role;
  const isAdmin = staffRole === 'admin';
  const isPejabat = staffRole === 'pejabat';
  const canDispose = Boolean(session && isDispositionAuthorized(staffRole || 'unauthorized', session.staffName));
  const canSaveLembarDisposisi = Boolean(
    isAdmin || (session && isKepalaMadrasahRole(staffRole || 'unauthorized', session.staffName))
  );

  const detailLetter = useMemo(
    () => (detailLetterId ? letters.find((l) => l.id === detailLetterId) || null : null),
    [detailLetterId, letters]
  );
  const disposisiTarget = useMemo(
    () => (disposisiTargetId ? letters.find((l) => l.id === disposisiTargetId) || null : null),
    [disposisiTargetId, letters]
  );
  const previewDocLetter = useMemo(
    () => (previewDoc?.letterId ? letters.find((l) => l.id === previewDoc.letterId) || null : null),
    [previewDoc, letters]
  );

  const sessionEmail = session?.email || '';

  useEffect(() => {
    if (!isAdmin && !isPejabat) {
      setLetters([]);
      setRequests([]);
      setStaffList([]);
      setStaffProfiles([]);
      setMyProfile(null);
      return;
    }

    setDataLoading(true);
    const unsubs: Array<() => void> = [];
    const onErr = (err: unknown) => {
      console.error(err);
      setDataLoading(false);
    };

    unsubs.push(
      subscribeIncomingLetters((items) => {
        setLetters(items);
        setDataLoading(false);
      }, onErr)
    );
    unsubs.push(subscribeStaff(setStaffList, onErr));
    unsubs.push(subscribeTtdConfig(setTtdConfig, onErr));
    unsubs.push(subscribeTemplates(setTemplates, onErr));

    if (isAdmin) {
      unsubs.push(subscribeLetterRequests(setRequests, onErr));
      unsubs.push(subscribeStaffProfiles(setStaffProfiles, onErr));
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [isAdmin, isPejabat]);

  // Fetch the signed-in user's own profile document
  useEffect(() => {
    if ((!isAdmin && !isPejabat) || !sessionEmail) {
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
  }, [isAdmin, isPejabat, sessionEmail]);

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
      const adminOnly: AppTab[] = ['admin', 'req-admin', 'akun', 'template', 'ttd'];
      if (adminOnly.includes(tab) && !isAdmin) {
        setActiveTab('login');
        return;
      }
      if (tab === 'pejabat' && !isPejabat) {
        setActiveTab('login');
        return;
      }
      if (tab === 'profil' && !isAdmin && !isPejabat) {
        setActiveTab('login');
        return;
      }
      setActiveTab(tab);
      if (mainRef.current) mainRef.current.scrollTop = 0;
    },
    [isAdmin, isPejabat]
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
    if (emailLower === BOOTSTRAPPED_ADMIN_EMAIL) {
      role = 'admin';
      staffName = user.displayName || 'Admin TU';
    } else {
      try {
        const staffDoc = await getStaffMemberByEmail(emailLower);
        if (staffDoc) {
          role = staffDoc.role;
          staffName = staffDoc.name;
        }
      } catch {
        role = 'unauthorized';
      }
    }
    setSession({
      uid: user.uid,
      email: emailLower,
      emailVerified: true,
      displayName: user.displayName || staffName,
      photoURL: user.photoURL,
      role,
      staffName,
    });
    if (role === 'admin') {
      setActiveTab('admin');
      addToast('Email terverifikasi. Selamat datang di Dashboard Admin!', 'success');
    } else if (role === 'pejabat') {
      setActiveTab('pejabat');
      addToast('Email terverifikasi. Selamat datang di Ruang Disposisi!', 'success');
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
    const incomingPending = letters.filter((l) => {
      const c = getStatusRekapanSuratMasuk(l).code;
      return c !== 'SELESAI' && c !== 'DITOLAK';
    }).length;
    const reqPending = requests.filter((r) => !isRequestDone(r.status)).length;
    const pejabatPending =
      isPejabat && session
        ? letters.filter(
            (l) =>
              isSuratForPejabat(l, session.staffName) &&
              !hasAtasanAcc(l) &&
              l.keputusanStatus !== 'DITOLAK'
          ).length
        : 0;
    return { incomingPending, reqPending, pejabatPending };
  }, [letters, requests, isPejabat, session]);

  // Action handlers
  const handleSaveLetterNomor = async (id: string, nomorAngka: string) => {
    const clean = nomorAngka.replace(/\D/g, '');
    if (!clean) {
      addToast('Masukkan nomor surat berupa angka terlebih dahulu.', 'warning');
      return;
    }
    const saved = await updateLetterNomor(id, clean);
    addToast(`Nomor surat masuk disimpan: ${saved}.`, 'success');
  };

  const handleDeleteLetter = async (id: string) => {
    const target = letters.find((l) => l.id === id);
    await deleteIncomingLetter(id);
    if (target) await deleteTrackingByCodeAndWa(target.noSurat, target.kontak);
    addToast('Surat masuk dihapus.', 'info');
  };

  const handleSaveTindakLanjut = async (
    aksi: TindakLanjutAction,
    tujuan: string,
    catatan: string
  ) => {
    if (!tindakLanjutTarget || !session) return;
    const { letter } = tindakLanjutTarget;
    const namaLengkap = (myProfile?.namaLengkap || session.displayName || session.staffName).trim();
    const oleh = session.staffName;
    const nowTs = Date.now();
    const tgl = getTanggalJamSekarangIndo(new Date(nowTs));
    const riwayat = Array.isArray(letter.riwayat) ? [...letter.riwayat] : [];

    let nextTujuan = letter.tujuan;
    let nextStatus = letter.status;
    let nextNote = letter.balasanAdminPesan || letter.keputusanCatatan || '';

    if (aksi === 'DISPOSISI') {
      if (!canDispose) {
        addToast('Hanya Admin, Kepala Madrasah, dan Wakil Kepala Madrasah yang dapat mendisposisikan surat.', 'error');
        return;
      }
      if (!isAdmin && !isLetterReadyForPejabatDisposition(letter)) {
        addToast('Surat harus di-ACC atau diteruskan oleh Admin PTSP terlebih dahulu.', 'warning');
        return;
      }
      const jabatan = getDispositionRoleLabel(session.staffName, session.role);
      nextTujuan = tujuan || 'Admin TU';
      nextStatus = 'Telah Didisposisikan';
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
        aksi: 'Disposisi',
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
          riwayat,
          riwayat_disposisi: riwayatDisposisi,
        },
        isAdmin
      );
    } else if (aksi === 'ACC') {
      if (!canDispose) {
        addToast('Hanya Admin, Kepala Madrasah, dan Wakil Kepala Madrasah yang dapat memberikan ACC.', 'error');
        return;
      }
      if (!isAdmin && !isLetterReadyForPejabatDisposition(letter)) {
        addToast('Surat harus di-ACC atau diteruskan oleh Admin PTSP terlebih dahulu.', 'warning');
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
      jenis: 'Surat Masuk',
      nama: letter.pengirim,
      tujuan: nextTujuan,
      status: nextStatus,
      tanggalPengajuan: letter.tanggal,
      updatedLabel: tgl,
      catatanPublik: nextNote,
    });

    setTindakLanjutTarget(null);
    addToast(
      aksi === 'DISPOSISI'
        ? 'Disposisi tersimpan. Status surat otomatis berubah menjadi Telah Didisposisikan.'
        : 'Tindak lanjut berhasil disimpan.',
      'success'
    );
  };

  const handleSaveLembarDisposisi = async (
    letter: IncomingLetter,
    opts: LembarDisposisiOptions
  ) => {
    if (!session || !canSaveLembarDisposisi) {
      addToast('Hanya Kepala Madrasah dan Admin yang dapat menyimpan lembar disposisi.', 'error');
      return;
    }
    const nowTs = Date.now();
    const namaLengkap = (myProfile?.namaLengkap || session.displayName || session.staffName).trim();
    const jabatan = getDispositionRoleLabel(session.staffName, session.role);
    await saveLembarDisposisi(letter.id, {
      ...opts,
      disimpanOleh: namaLengkap,
      disimpanJabatan: jabatan,
      disimpanWaktu: getTanggalJamSekarangIndo(new Date(nowTs)),
      timestamp: nowTs,
    });
    addToast(
      'Lembar disposisi berhasil disimpan dan dapat dilihat oleh Wakil Kepala Madrasah.',
      'success'
    );
  };

  const handleSaveReqNomor = async (
    id: string,
    noUrut: string,
    kodeKlasifikasi: string,
    bulanTahun: string
  ) => {
    await updateLetterRequestNomor(id, noUrut, kodeKlasifikasi, bulanTahun);
    addToast('Penomoran surat berhasil disimpan.', 'success');
  };

  const handleUpdateReqStatus = async (
    id: string,
    status: RequestStatus,
    options?: {
      silent?: boolean;
      proof?: {
        buktiKirimName: string;
        buktiKirimType: string;
        buktiKirimData: string;
        nomorResi: string;
      };
    }
  ) => {
    const req = requests.find((r) => r.id === id);
    const prevReq = req;
    const proof = options?.proof;
    setRequests((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status,
              ...(proof ? proof : {}),
            }
          : r
      )
    );
    try {
      await updateLetterRequestStatus(id, status, proof);
    } catch (err) {
      if (prevReq) {
        setRequests((prev) => prev.map((r) => (r.id === id ? prevReq : r)));
      }
      throw err;
    }

    let friendlyStatus: string = status;
    if (req) {
      const isLegalisasi = isLegalisasiJenis(req.jenis);
      const jenisLower = formatJenisLower(req.jenis);
      const legMeta = isLegalisasi ? parseLegalisasiMeta(req) : null;
      let trackingStatus: string = status;
      let catatanPublik = '';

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
          catatanPublik = 'Surat telah ditandatangani dan dapat diambil di loket PTSP.';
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
      });
    }
    if (!options?.silent) {
      addToast(`Status diperbarui: ${friendlyStatus}`, 'success');
    }
  };

  const handleDeleteReq = async (id: string) => {
    const req = requests.find((r) => r.id === id);
    await deleteLetterRequest(id);
    if (req) await deleteTrackingByCodeAndWa(req.kodeReg, req.kontak);
    addToast('Permintaan surat dihapus.', 'info');
  };

  const handleExportReqPDF = async (req: LetterRequest) => {
    if (isLegalisasiJenis(req.jenis)) {
      addToast('Legalisasi Ijazah/Rapor tidak memerlukan pembuatan surat.', 'info');
      return;
    }
    exportLetterRequestPDF(req, signatoryKey, ttdConfig, templates);
    if (!isRequestDone(req.status)) {
      await handleUpdateReqStatus(req.id, 'Sudah Dicetak', { silent: true });
      addToast('PDF surat berhasil diunduh. Status otomatis berubah menjadi Telah Dicetak.', 'success');
    } else {
      addToast('PDF surat berhasil diunduh.', 'success');
    }
  };

  const handleExportReqWord = async (req: LetterRequest) => {
    if (isLegalisasiJenis(req.jenis)) {
      addToast('Legalisasi Ijazah/Rapor tidak memerlukan pembuatan surat.', 'info');
      return;
    }
    exportLetterRequestWord(req, signatoryKey, ttdConfig, templates);
    if (!isRequestDone(req.status)) {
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
    password?: string
  ): Promise<boolean> => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    if (cleanEmail === BOOTSTRAPPED_ADMIN_EMAIL) {
      addToast('Email tersebut sudah terdaftar sebagai Admin Utama.', 'info');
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
      await createStaffMember(cleanEmail, cleanName, role);
    } catch {
      addToast('Gagal menyimpan profil dan peran ke Firestore.', 'error');
      return false;
    }

    if (authCreated) {
      addToast(
        verificationSent
          ? `Akun ${cleanName} berhasil dibuat di Firebase Auth & Firestore. Email verifikasi terkirim.`
          : `Akun ${cleanName} berhasil dibuat di Firebase Auth & Firestore.`,
        'success'
      );
    } else if (alreadyInAuth) {
      addToast(
        `Email sudah ada di Firebase Auth; profil & peran ${cleanName} berhasil disimpan ke Firestore.`,
        'info'
      );
    } else {
      addToast(`Akun Google ${cleanName} berhasil didaftarkan ke Firestore.`, 'success');
    }
    return true;
  };

  const handleUpdateStaffRole = async (staff: StaffMember, nextRole: StaffRole) => {
    if (staff.role === nextRole) return;
    await updateStaffMemberRole(staff.id, staff.name, nextRole);
    addToast(
      nextRole === 'admin'
        ? `Peran ${staff.name} diubah menjadi Admin (akses penuh).`
        : `Peran ${staff.name} diubah menjadi Pejabat.`,
      'success'
    );
  };

  const handleDeleteStaff = async (staff: StaffMember) => {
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
    await saveCustomTemplate(tpl, isExisting);
    addToast('Format surat berhasil disimpan.', 'success');
  };

  const handleDeleteTemplate = async (id: string) => {
    await deleteCustomTemplate(id);
    addToast('Format surat dihapus.', 'info');
  };

  const handleSavePejabatAtas = async (
    partial: Pick<TtdConfig, 'kepalaNama' | 'kepalaNip' | 'kepalaPangkat' | 'kepalaJabatan'>
  ) => {
    await saveTtdConfig({ ...ttdConfig, ...partial });
    addToast('Identitas pejabat atas berhasil disimpan.', 'success');
  };

  const handleSaveTtdBawah = async (
    partial: Pick<TtdConfig, 'ttdKepala' | 'ttdHumas' | 'ttdKesiswaan' | 'ttdKurikulum' | 'ttdSarpras'>
  ) => {
    await saveTtdConfig({ ...ttdConfig, ...partial });
    addToast('Nama penandatangan (TTD) berhasil disimpan.', 'success');
  };

  const handleResetTtd = async () => {
    await saveTtdConfig({ ...DEFAULT_TTD_CONFIG });
    addToast('Pengaturan pejabat & TTD dikembalikan ke bawaan.', 'info');
  };

  return (
    <div className="flex h-screen overflow-hidden bg-inner-canvas text-slate-800">
      <div className="hidden md:flex shrink-0">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={navigate}
          session={session}
          profileDisplayName={myProfile?.namaLengkap || undefined}
          onLogout={handleLogout}
          badgeIncoming={badges.incomingPending}
          badgeRequests={badges.reqPending}
          badgePejabat={badges.pejabatPending}
        />
      </div>

      <div className="flex-1 flex flex-col h-screen overflow-hidden min-w-0">
        {/* Mobile Header */}
        <MobileHeader
          onSelectTab={navigate}
          session={session}
          profileDisplayName={myProfile?.namaLengkap || undefined}
          onLogout={handleLogout}
        />

        <ToastContainer toasts={toasts} onClose={closeToast} />

        <main ref={mainRef} className="flex-1 overflow-y-auto no-scrollbar">
          {activeTab === 'home' && (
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
              onToast={addToast}
              onSuccess={(title, kode, wa, subtitle) =>
                setConfirmState({ open: true, title, kode, wa, subtitle })
              }
            />
          )}

          {activeTab === 'legalisir' && (
            <LegalisirFormView
              onBack={() => navigate('home')}
              onToast={addToast}
              onSuccess={(title, kode, wa, subtitle) =>
                setConfirmState({ open: true, title, kode, wa, subtitle })
              }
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

          {activeTab === 'admin' && isAdmin && (
            <AdminInboxView
              letters={letters}
              requests={requests}
              loading={dataLoading}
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
              onPrintDisposisi={(letter) => setDisposisiTargetId(letter.id)}
              onOpenRekapan={() => setRekapanOpen(true)}
              onExportCSV={() => exportIncomingCSV(letters)}
              onExportPDF={() => exportIncomingPDF(letters)}
              onExportJSON={() => {
                exportBackupJSON({
                  exportedAt: new Date().toISOString(),
                  letters,
                  requests,
                  staffList,
                  templates,
                  ttdConfig,
                });
                addToast('Backup JSON berhasil diunduh.', 'success');
              }}
            />
          )}

          {activeTab === 'req-admin' && isAdmin && (
            <AdminRequestsView
              requests={requests}
              loading={dataLoading}
              ttdConfig={ttdConfig}
              signatoryKey={signatoryKey}
              onChangeSignatory={setSignatoryKey}
              onSaveNomor={handleSaveReqNomor}
              onUpdateStatus={handleUpdateReqStatus}
              onOpenProofModal={(req) => setProofModalTarget(req)}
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
            />
          )}

          {activeTab === 'akun' && isAdmin && (
            <AdminStaffView
              staffList={staffList}
              profilesMap={profilesMap}
              onAddStaff={handleAddStaff}
              onUpdateRole={handleUpdateStaffRole}
              onDeleteStaff={handleDeleteStaff}
            />
          )}

          {activeTab === 'template' && isAdmin && (
            <AdminTemplatesView
              templates={templates}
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

          {activeTab === 'ttd' && isAdmin && (
            <AdminTtdView
              config={ttdConfig}
              onSavePejabatAtas={handleSavePejabatAtas}
              onSaveTtdBawah={handleSaveTtdBawah}
              onReset={handleResetTtd}
            />
          )}

          {activeTab === 'pejabat' && isPejabat && session && (
            <PejabatView
              pejabatName={session.staffName}
              canDispose={canDispose}
              letters={letters}
              loading={dataLoading}
              onPreviewDoc={(letter) =>
                setPreviewDoc({
                  title: `Surat Masuk: ${letter.noSurat}`,
                  fileName: letter.fileName,
                  fileType: letter.fileType,
                  fileData: letter.fileData,
                  letterId: letter.id,
                })
              }
              onOpenTindakLanjut={(letter) =>
                setTindakLanjutTarget({ letter, preset: '' })
              }
              onOpenRiwayat={(letter) => setDetailLetterId(letter.id)}
              onPrintDisposisi={(letter) => setDisposisiTargetId(letter.id)}
            />
          )}

          {activeTab === 'profil' && (isAdmin || isPejabat) && session && (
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
          badgePejabat={badges.pejabatPending}
        />
      </div>

      {/* Floating WhatsApp Widget (public pages) */}
      {['home', 'user', 'req-user', 'legalisir', 'tracking', 'login'].includes(activeTab) && (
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
      />

      <RiwayatDisposisiModal
        letter={detailLetter}
        canDispose={canDispose}
        isAdmin={isAdmin}
        onClose={() => setDetailLetterId(null)}
        onOpenDisposisi={(letter) => setTindakLanjutTarget({ letter, preset: 'DISPOSISI' })}
        onOpenLembarDisposisi={(letter) => setDisposisiTargetId(letter.id)}
      />

      <TindakLanjutModal
        letter={tindakLanjutTarget?.letter || null}
        presetAction={tindakLanjutTarget?.preset || ''}
        isAdmin={isAdmin}
        canDispose={canDispose}
        staffList={staffList}
        currentStaffEmail={session?.email || ''}
        onClose={() => setTindakLanjutTarget(null)}
        onSave={handleSaveTindakLanjut}
      />

      <RekapanMasukModal
        open={rekapanOpen}
        letters={letters}
        onClose={() => setRekapanOpen(false)}
        onExportCSV={() => exportIncomingCSV(letters)}
        onExportPDF={() => exportIncomingPDF(letters)}
        onPrintDisposisi={(letter) => setDisposisiTargetId(letter.id)}
        onExportBatchDisposisi={async (filteredLetters) => {
          await exportBatchLembarDisposisiPDF(filteredLetters);
          addToast(`PDF ${filteredLetters.length} Lembar Disposisi berhasil diunduh.`, 'success');
        }}
      />

      <LembarDisposisiModal
        letter={disposisiTarget}
        canSave={canSaveLembarDisposisi}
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
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <EptspApp />
    </ErrorBoundary>
  );
}
