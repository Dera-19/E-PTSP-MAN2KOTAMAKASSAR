import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  CustomTemplate,
  DEFAULT_TTD_CONFIG,
  FIELD_LIMITS,
  IncomingLetter,
  LetterRequest,
  OperationType,
  RequestStatus,
  RiwayatEntry,
  StaffMember,
  StaffRole,
  TrackingKategori,
  TrackingRecord,
  TtdConfig,
} from '../types';
import { db, handleFirestoreError } from './firebase';
import {
  computeNextTrackingStages,
  emailToStaffId,
  getTanggalJamSekarangIndo,
  getWaLast4,
  isLegalisasiJenis,
  maskApplicantName,
  normalizeTrackingCode,
  normalizeTtdConfig,
  truncate,
} from './letterLogic';

// ==================== STAFF RBAC ====================
export async function getStaffMemberByEmail(email: string): Promise<StaffMember | null> {
  const staffId = emailToStaffId(email);
  if (!staffId) return null;
  const path = `staff/${staffId}`;
  try {
    const snap = await getDoc(doc(db, 'staff', staffId));
    if (!snap.exists()) return null;
    return { ...(snap.data() as StaffMember), id: snap.id };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeStaff(
  onData: (items: StaffMember[]) => void,
  onError: (err: unknown) => void
) {
  const path = 'staff';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ ...(d.data() as StaffMember), id: d.id }))
        .sort((a, b) => a.name.localeCompare(b.name));
      onData(list);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createStaffMember(email: string, name: string, role: StaffRole): Promise<StaffMember> {
  const cleanEmail = truncate(email.toLowerCase(), FIELD_LIMITS.email);
  const id = emailToStaffId(cleanEmail);
  const cleanName = truncate(name, FIELD_LIMITS.staffName);
  const path = `staff/${id}`;
  const payload = {
    id,
    email: cleanEmail,
    name: cleanName,
    role,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'staff', id), payload);
    return { id, email: cleanEmail, name: cleanName, role };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteStaffMember(id: string): Promise<void> {
  const path = `staff/${id}`;
  try {
    await deleteDoc(doc(db, 'staff', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== INCOMING LETTERS ====================
export async function createIncomingLetter(
  letter: Omit<IncomingLetter, 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `letters/${letter.id}`;
  const payload = {
    id: truncate(letter.id, FIELD_LIMITS.id),
    noSurat: truncate(letter.noSurat, FIELD_LIMITS.noSurat),
    noSuratAsli: truncate(letter.noSuratAsli, FIELD_LIMITS.noSuratAsli),
    tanggal: truncate(letter.tanggal, FIELD_LIMITS.tanggal),
    timestamp: letter.timestamp,
    pengirim: truncate(letter.pengirim, FIELD_LIMITS.pengirim),
    kontak: truncate(letter.kontak, FIELD_LIMITS.kontak),
    perihal: truncate(letter.perihal, FIELD_LIMITS.perihal),
    fileName: truncate(letter.fileName, FIELD_LIMITS.fileName),
    fileType: truncate(letter.fileType, FIELD_LIMITS.fileType),
    fileData: letter.fileData,
    tujuan: 'Admin TU',
    status: 'Menunggu Verifikasi',
    keputusanStatus: 'NONE',
    keputusanOleh: '',
    keputusanTanggal: '',
    keputusanCatatan: '',
    balasanAdminOleh: '',
    balasanAdminPesan: '',
    balasanAdminTanggal: '',
    riwayat: letter.riwayat.slice(0, 1).map((r) => ({
      oleh: 'Pemohon',
      aksi: 'Surat Masuk Dikirim',
      ke: 'Admin TU',
      catatan: truncate(r.catatan, FIELD_LIMITS.catatan),
      tanggal: truncate(r.tanggal, FIELD_LIMITS.tanggal),
    })),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'letters', letter.id), payload);
    await createTrackingStub({
      kodeReg: letter.noSurat,
      waPhone: letter.kontak,
      kategori: 'MASUK',
      jenis: 'Surat Masuk',
      nama: letter.pengirim,
      tujuan: 'Admin TU',
      status: 'Menunggu Verifikasi',
      tanggalPengajuan: letter.tanggal,
      timestamp: letter.timestamp,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeIncomingLetters(
  onData: (items: IncomingLetter[]) => void,
  onError: (err: unknown) => void
) {
  const path = 'letters';
  const q = query(collection(db, path), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ ...(d.data() as IncomingLetter), id: d.id }))
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      onData(list);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function updateLetterNomor(id: string, nomorAngka: string): Promise<string> {
  const path = `letters/${id}`;
  const rawDigits = String(nomorAngka || '').replace(/\D/g, '');
  if (!rawDigits) {
    throw new Error('Nomor surat masuk harus berupa angka.');
  }
  const cleanAngka = truncate(rawDigits.padStart(3, '0'), FIELD_LIMITS.noUrut);
  try {
    await updateDoc(doc(db, 'letters', id), {
      noUrut: cleanAngka,
      kodeKlasifikasi: '',
      bulanTahun: '',
      nomorMadrasah: cleanAngka,
      updatedAt: serverTimestamp(),
    });
    return cleanAngka;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateLetterTindakLanjut(
  id: string,
  changes: {
    tujuan?: string;
    status: string;
    keputusanStatus?: IncomingLetter['keputusanStatus'];
    keputusanOleh?: string;
    keputusanTanggal?: string;
    keputusanCatatan?: string;
    balasanAdminOleh?: string;
    balasanAdminPesan?: string;
    balasanAdminTanggal?: string;
    riwayat: RiwayatEntry[];
  },
  isAdmin: boolean
): Promise<void> {
  const path = `letters/${id}`;
  const cleanRiwayat = changes.riwayat.slice(-20).map((r) => ({
    oleh: truncate(r.oleh, 100),
    aksi: truncate(r.aksi, 100),
    ke: truncate(r.ke, 100),
    catatan: truncate(r.catatan, FIELD_LIMITS.catatan),
    tanggal: truncate(r.tanggal, FIELD_LIMITS.tanggal),
  }));

  const payload: Record<string, unknown> = {
    status: truncate(changes.status, FIELD_LIMITS.status),
    riwayat: cleanRiwayat,
    updatedAt: serverTimestamp(),
  };

  if (changes.tujuan !== undefined) {
    payload.tujuan = truncate(changes.tujuan, FIELD_LIMITS.tujuan);
  }
  if (changes.keputusanStatus !== undefined) {
    payload.keputusanStatus = changes.keputusanStatus;
    payload.keputusanOleh = truncate(changes.keputusanOleh, 100);
    payload.keputusanTanggal = truncate(changes.keputusanTanggal, FIELD_LIMITS.tanggal);
    payload.keputusanCatatan = truncate(changes.keputusanCatatan, FIELD_LIMITS.catatan);
  }
  if (isAdmin && changes.balasanAdminPesan !== undefined) {
    payload.balasanAdminOleh = truncate(changes.balasanAdminOleh, 100);
    payload.balasanAdminPesan = truncate(changes.balasanAdminPesan, FIELD_LIMITS.catatan);
    payload.balasanAdminTanggal = truncate(changes.balasanAdminTanggal, FIELD_LIMITS.tanggal);
  }

  try {
    await updateDoc(doc(db, 'letters', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteIncomingLetter(id: string): Promise<void> {
  const path = `letters/${id}`;
  try {
    await deleteDoc(doc(db, 'letters', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== OUTGOING LETTER REQUESTS ====================
export async function createLetterRequest(
  req: Omit<LetterRequest, 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `requests/${req.id}`;
  const payload = {
    id: truncate(req.id, FIELD_LIMITS.id),
    kodeReg: truncate(req.kodeReg, FIELD_LIMITS.kodeReg),
    noUrut: truncate(req.noUrut, FIELD_LIMITS.noUrut),
    kodeKlasifikasi: truncate(req.kodeKlasifikasi, FIELD_LIMITS.kodeKlasifikasi),
    bulanTahun: truncate(req.bulanTahun, FIELD_LIMITS.bulanTahun),
    jenis: truncate(req.jenis, FIELD_LIMITS.jenis),
    customTemplateId: truncate(req.customTemplateId, FIELD_LIMITS.id),
    nama: truncate(req.nama, FIELD_LIMITS.nama),
    identitas: truncate(req.identitas, FIELD_LIMITS.identitas),
    namaOrtu: truncate(req.namaOrtu, FIELD_LIMITS.nama),
    kelas: truncate(req.kelas, FIELD_LIMITS.kelas),
    tahunAjaran: truncate(req.tahunAjaran, FIELD_LIMITS.tahunAjaran),
    ttl: truncate(req.ttl, FIELD_LIMITS.ttl),
    instansi: truncate(req.instansi, FIELD_LIMITS.instansi),
    jenjang: truncate(req.jenjang, FIELD_LIMITS.jenjang),
    jenisPpl: truncate(req.jenisPpl, FIELD_LIMITS.jenisPpl),
    prodi: truncate(req.prodi, FIELD_LIMITS.prodi),
    noKemenag: truncate(req.noKemenag, FIELD_LIMITS.noKemenag),
    tglKemenag: truncate(req.tglKemenag, FIELD_LIMITS.tglKemenag),
    siswaRekomendasi: truncate(req.siswaRekomendasi, FIELD_LIMITS.siswaRekomendasi),
    tglPenelitian: truncate(req.tglPenelitian, FIELD_LIMITS.tglPenelitian),
    lombaHariTanggal: truncate(req.lombaHariTanggal, FIELD_LIMITS.lombaHariTanggal),
    lombaJamMulai: truncate(req.lombaJamMulai, FIELD_LIMITS.jam),
    lombaJamSelesai: truncate(req.lombaJamSelesai, FIELD_LIMITS.jam),
    izinHariTanggal: truncate(req.izinHariTanggal, FIELD_LIMITS.izinHariTanggal),
    jamKeluar: truncate(req.jamKeluar, FIELD_LIMITS.jam),
    jamKembali: truncate(req.jamKembali, FIELD_LIMITS.jam),
    alamat: truncate(req.alamat, FIELD_LIMITS.alamat),
    keperluan: truncate(req.keperluan, FIELD_LIMITS.keperluan),
    kontak: truncate(req.kontak, FIELD_LIMITS.kontak),
    buktiName: truncate(req.buktiName, FIELD_LIMITS.fileName),
    buktiType: truncate(req.buktiType, FIELD_LIMITS.fileType),
    buktiData: req.buktiData,
    tanggalPengajuan: truncate(req.tanggalPengajuan, FIELD_LIMITS.tanggal),
    tanggalCetak: truncate(req.tanggalCetak, FIELD_LIMITS.tanggal),
    timestamp: req.timestamp,
    status: 'Menunggu Diproses',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'requests', req.id), payload);
    await createTrackingStub({
      kodeReg: req.kodeReg,
      waPhone: req.kontak,
      kategori: isLegalisasiJenis(req.jenis) ? 'LEGALISIR' : 'KELUAR',
      jenis: req.jenis,
      nama: req.nama,
      tujuan: 'Admin TU',
      status: 'Menunggu Diproses',
      tanggalPengajuan: req.tanggalPengajuan,
      timestamp: req.timestamp,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeLetterRequests(
  onData: (items: LetterRequest[]) => void,
  onError: (err: unknown) => void
) {
  const path = 'requests';
  const q = query(collection(db, path), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ ...(d.data() as LetterRequest), id: d.id }))
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      onData(list);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function updateLetterRequestNomor(
  id: string,
  noUrut: string,
  kodeKlasifikasi: string,
  bulanTahun: string
): Promise<void> {
  const path = `requests/${id}`;
  try {
    await updateDoc(doc(db, 'requests', id), {
      noUrut: truncate(noUrut, FIELD_LIMITS.noUrut),
      kodeKlasifikasi: truncate(kodeKlasifikasi, FIELD_LIMITS.kodeKlasifikasi),
      bulanTahun: truncate(bulanTahun, FIELD_LIMITS.bulanTahun),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateLetterRequestStatus(id: string, status: RequestStatus): Promise<void> {
  const path = `requests/${id}`;
  try {
    await updateDoc(doc(db, 'requests', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLetterRequest(id: string): Promise<void> {
  const path = `requests/${id}`;
  try {
    await deleteDoc(doc(db, 'requests', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== CUSTOM TEMPLATES ====================
export async function fetchTemplatesOnce(): Promise<CustomTemplate[]> {
  const path = 'templates';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as CustomTemplate), id: d.id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeTemplates(
  onData: (items: CustomTemplate[]) => void,
  onError: (err: unknown) => void
) {
  const path = 'templates';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => ({ ...(d.data() as CustomTemplate), id: d.id })));
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveCustomTemplate(
  tpl: Omit<CustomTemplate, 'createdAt' | 'updatedAt'>,
  isExisting: boolean
): Promise<void> {
  const path = `templates/${tpl.id}`;
  const cleanFields = {
    nama: truncate(tpl.nama, FIELD_LIMITS.nama),
    judul: truncate(tpl.judul || tpl.nama.toUpperCase(), FIELD_LIMITS.templateJudul),
    kode: truncate(tpl.kode || 'PP.00.6', FIELD_LIMITS.kodeKlasifikasi),
    lblNama: truncate(tpl.lblNama || 'Nama Lengkap', FIELD_LIMITS.templateLabel),
    lblIdentitas: truncate(tpl.lblIdentitas || 'NISN / NIM / NIP', FIELD_LIMITS.templateLabel),
    lblKeperluan: truncate(tpl.lblKeperluan || 'Keperluan / Keterangan', FIELD_LIMITS.templateLabel),
    lblWaktu: truncate(tpl.lblWaktu || 'Hari / Tanggal Pelaksanaan', FIELD_LIMITS.templateLabel),
    useIdentitas: Boolean(tpl.useIdentitas),
    useKelas: Boolean(tpl.useKelas),
    useTahun: Boolean(tpl.useTahun),
    useTtl: Boolean(tpl.useTtl),
    useAlamat: Boolean(tpl.useAlamat),
    useInstansi: Boolean(tpl.useInstansi),
    useKeperluan: Boolean(tpl.useKeperluan),
    useWaktu: Boolean(tpl.useWaktu),
    isi: truncate(tpl.isi, FIELD_LIMITS.templateIsi),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isExisting) {
      await updateDoc(doc(db, 'templates', tpl.id), cleanFields);
    } else {
      await setDoc(doc(db, 'templates', tpl.id), {
        id: truncate(tpl.id, FIELD_LIMITS.id),
        ...cleanFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteCustomTemplate(id: string): Promise<void> {
  const path = `templates/${id}`;
  try {
    await deleteDoc(doc(db, 'templates', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== TTD CONFIG ====================
export function subscribeTtdConfig(
  onData: (cfg: TtdConfig) => void,
  onError: (err: unknown) => void
) {
  const path = 'settings/ttd_config';
  return onSnapshot(
    doc(db, 'settings', 'ttd_config'),
    (snap) => {
      if (snap.exists()) {
        onData(normalizeTtdConfig(snap.data() as Partial<TtdConfig>));
      } else {
        onData({ ...DEFAULT_TTD_CONFIG });
      }
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveTtdConfig(cfg: TtdConfig): Promise<void> {
  const normalized = normalizeTtdConfig(cfg);
  const path = 'settings/ttd_config';
  try {
    await setDoc(doc(db, 'settings', 'ttd_config'), {
      kepalaNama: truncate(normalized.kepalaNama, FIELD_LIMITS.nama),
      kepalaNip: truncate(normalized.kepalaNip, FIELD_LIMITS.kepalaNip),
      kepalaPangkat: truncate(normalized.kepalaPangkat, FIELD_LIMITS.kepalaPangkat),
      kepalaJabatan: truncate(normalized.kepalaJabatan, FIELD_LIMITS.nama),
      ttdKepala: truncate(normalized.ttdKepala, FIELD_LIMITS.ttdNama),
      ttdHumas: truncate(normalized.ttdHumas, FIELD_LIMITS.ttdNama),
      ttdKesiswaan: truncate(normalized.ttdKesiswaan, FIELD_LIMITS.ttdNama),
      ttdKurikulum: truncate(normalized.ttdKurikulum, FIELD_LIMITS.ttdNama),
      ttdSarpras: truncate(normalized.ttdSarpras, FIELD_LIMITS.ttdNama),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ==================== PUBLIC NON-PII TRACKING (BY 4-DIGIT WA) ====================
async function createTrackingStub(params: {
  kodeReg: string;
  waPhone: string;
  kategori: TrackingKategori;
  jenis: string;
  nama: string;
  tujuan: string;
  status: 'Menunggu Verifikasi' | 'Menunggu Diproses';
  tanggalPengajuan: string;
  timestamp?: number;
}): Promise<void> {
  const code = normalizeTrackingCode(params.kodeReg);
  const last4 = getWaLast4(params.waPhone);
  if (!code || !last4) return;
  const nowTs = params.timestamp || Date.now();
  const updatedWithTime = truncate(getTanggalJamSekarangIndo(new Date(nowTs)), 40);
  try {
    await setDoc(doc(db, 'tracking_by_wa', last4, 'items', code), {
      id: code,
      kodeReg: truncate(code, 64),
      waLast4: last4,
      kategori: params.kategori,
      jenis: truncate(params.jenis, 120),
      namaInitial: maskApplicantName(params.nama),
      tujuan: truncate(params.tujuan, 100),
      status: params.status,
      tanggalPengajuan: truncate(params.tanggalPengajuan, 40),
      updatedLabel: updatedWithTime,
      catatanPublik: '',
      timestamp: nowTs,
      tahap1At: updatedWithTime,
      tahap2At: '',
      tahap3At: '',
      tahapRiwayat: [
        {
          tahap: 1,
          label: truncate(params.status, 140),
          waktu: updatedWithTime,
        },
      ],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal: main letter/request submission already succeeded
  }
}

export async function lookupTrackingByWaLast4(rawWaLast4: string): Promise<TrackingRecord[]> {
  const last4 = getWaLast4(rawWaLast4);
  if (!last4) return [];
  const path = `tracking_by_wa/${last4}/items`;
  try {
    const q = query(collection(db, 'tracking_by_wa', last4, 'items'), limit(20));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ ...(d.data() as TrackingRecord), id: d.id }))
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncTrackingStatus(params: {
  kodeReg: string;
  waPhone: string;
  kategori: TrackingKategori;
  jenis: string;
  nama: string;
  tujuan: string;
  status: string;
  tanggalPengajuan: string;
  updatedLabel: string;
  catatanPublik: string;
  timestamp?: number;
}): Promise<void> {
  const code = normalizeTrackingCode(params.kodeReg);
  const last4 = getWaLast4(params.waPhone);
  if (!code || !last4) return;
  const ref = doc(db, 'tracking_by_wa', last4, 'items', code);
  const nowTs = params.timestamp || Date.now();
  const rawUpdated = String(params.updatedLabel || '').trim();
  const finalUpdatedLabel = truncate(
    /\d{1,2}[.:]\d{2}/.test(rawUpdated)
      ? rawUpdated
      : getTanggalJamSekarangIndo(new Date(nowTs)),
    40
  );
  try {
    const existing = await getDoc(ref);
    const initialStatus =
      params.kategori === 'MASUK' ? 'Menunggu Verifikasi' : 'Menunggu Diproses';
    if (existing.exists()) {
      const existingData = existing.data() as Partial<TrackingRecord>;
      const stages = computeNextTrackingStages({
        existing: existingData,
        status: params.status,
        waktu: finalUpdatedLabel,
        initialLabel: initialStatus,
      });
      await updateDoc(ref, {
        tujuan: truncate(params.tujuan, 100),
        status: truncate(params.status, 140),
        updatedLabel: finalUpdatedLabel,
        catatanPublik: truncate(params.catatanPublik, 500),
        timestamp: nowTs,
        tahap1At: stages.tahap1At,
        tahap2At: stages.tahap2At,
        tahap3At: stages.tahap3At,
        tahapRiwayat: stages.tahapRiwayat,
        updatedAt: serverTimestamp(),
      });
    } else {
      const seedStatus =
        params.status === 'Menunggu Verifikasi' || params.status === 'Menunggu Diproses'
          ? params.status
          : initialStatus;
      const tahap1Seed = truncate(params.tanggalPengajuan || finalUpdatedLabel, 40);
      await setDoc(ref, {
        id: code,
        kodeReg: truncate(code, 64),
        waLast4: last4,
        kategori: params.kategori,
        jenis: truncate(params.jenis, 120),
        namaInitial: maskApplicantName(params.nama),
        tujuan: truncate(params.tujuan, 100),
        status: seedStatus,
        tanggalPengajuan: truncate(params.tanggalPengajuan, 40),
        updatedLabel: finalUpdatedLabel,
        catatanPublik: '',
        timestamp: nowTs,
        tahap1At: tahap1Seed,
        tahap2At: '',
        tahap3At: '',
        tahapRiwayat: [
          {
            tahap: 1,
            label: truncate(seedStatus, 140),
            waktu: tahap1Seed,
          },
        ],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (
        (params.status !== 'Menunggu Verifikasi' && params.status !== 'Menunggu Diproses') ||
        params.catatanPublik
      ) {
        const stages = computeNextTrackingStages({
          existing: {
            tahap1At: tahap1Seed,
            tahap2At: '',
            tahap3At: '',
            tahapRiwayat: [{ tahap: 1, label: seedStatus, waktu: tahap1Seed }],
          },
          status: params.status,
          waktu: finalUpdatedLabel,
          initialLabel: seedStatus,
        });
        await updateDoc(ref, {
          tujuan: truncate(params.tujuan, 100),
          status: truncate(params.status, 140),
          updatedLabel: finalUpdatedLabel,
          catatanPublik: truncate(params.catatanPublik, 500),
          timestamp: nowTs,
          tahap1At: stages.tahap1At,
          tahap2At: stages.tahap2At,
          tahap3At: stages.tahap3At,
          tahapRiwayat: stages.tahapRiwayat,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch {
    // Non-fatal: keep staff workflow smooth even if tracking doc lacks legacy match
  }
}

export async function deleteTrackingByCodeAndWa(
  kodeReg: string,
  waPhone: string
): Promise<void> {
  const code = normalizeTrackingCode(kodeReg);
  const last4 = getWaLast4(waPhone);
  if (!code || !last4) return;
  try {
    await deleteDoc(doc(db, 'tracking_by_wa', last4, 'items', code));
  } catch {
    // Non-fatal cleanup
  }
}
