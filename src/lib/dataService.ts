import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  AdminPermission,
  CustomTemplate,
  CutiConfig,
  DEFAULT_PMBM_CONFIG,
  DEFAULT_TTD_CONFIG,
  FIELD_LIMITS,
  GuruStatus,
  IncomingLetter,
  LetterRequest,
  LetterShare,
  LetterShareFile,
  OperationType,
  PmbmConfig,
  PmbmPoster,
  RequestStatus,
  RiwayatDisposisiEntry,
  RiwayatEntry,
  SavedLembarDisposisi,
  StaffMember,
  STATUS_DITERUSKAN_GURU_WA,
  STATUS_DITERUSKAN_LANGSUNG_WA,
  StaffProfile,
  StaffRole,
  TrackingKategori,
  TrackingRecord,
  TtdConfig,
} from '../types';
import { db, handleFirestoreError } from './firebase';
import {
  computeNextTrackingStages,
  emailToStaffId,
  formatJenisDisplay,
  formatJenisLower,
  formatSequentialRegCode,
  getDailyCounterDocId,
  getLegalisasiStageText,
  getRegDateKey,
  getTanggalJamSekarangIndo,
  getWaLast4,
  isLegalisasiJenis,
  isMutasiMasuk,
  maskApplicantName,
  mergeDataUrlChunks,
  normalizeAdminPermissions,
  normalizeCutiConfig,
  normalizeSafeHttpUrl,
  normalizeTrackingCode,
  normalizeTtdConfig,
  parseLegalisasiMeta,
  PublicServiceCode,
  splitDataUrlForFirestore,
  truncate,
} from './letterLogic';

// ==================== DATA URL CHUNK HELPERS (1 MB SUPPORT) ====================
const chunkTailCache = new Map<string, string>();

function getUpdatedMs(val: unknown): string {
  if (!val) return '0';
  if (typeof val === 'object' && val !== null && 'toMillis' in val && typeof (val as { toMillis?: unknown }).toMillis === 'function') {
    return String((val as { toMillis: () => number }).toMillis());
  }
  return String(val);
}

async function readChunkTail(parentPath: string, chunkId: string, updatedHint?: unknown): Promise<string> {
  const cacheKey = `${parentPath}/fileChunks/${chunkId}:${getUpdatedMs(updatedHint)}`;
  const cached = chunkTailCache.get(cacheKey);
  if (cached !== undefined) return cached;
  try {
    const snap = await getDoc(doc(db, parentPath, 'fileChunks', chunkId));
    if (!snap.exists()) return '';
    const data = String((snap.data() as { data?: unknown })?.data || '');
    if (data) {
      if (chunkTailCache.size > 80) {
        chunkTailCache.clear();
      }
      chunkTailCache.set(cacheKey, data);
    }
    return data;
  } catch {
    return '';
  }
}

async function safeDeleteChunk(parentPath: string, chunkId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, parentPath, 'fileChunks', chunkId));
  } catch {
    // Non-fatal if chunk doc does not exist
  }
}

async function upsertOrDeleteChunk(
  parentPath: string,
  parentId: string,
  chunkId: string,
  tail: string,
  chunks: 0 | 1
): Promise<void> {
  const chunkRef = doc(db, parentPath, 'fileChunks', chunkId);
  if (chunks === 1 && tail) {
    const existingChunk = await getDoc(chunkRef);
    if (existingChunk.exists()) {
      await updateDoc(chunkRef, {
        data: tail,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(chunkRef, {
        id: chunkId,
        parentId: truncate(parentId, FIELD_LIMITS.id),
        data: tail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } else {
    await safeDeleteChunk(parentPath, chunkId);
  }
}

// ==================== STAFF RBAC ====================
function isTransientOfflineError(error: unknown): boolean {
  const code = String((error as { code?: string })?.code || '').toLowerCase();
  const msg = String(error instanceof Error ? error.message : error || '').toLowerCase();
  return (
    code === 'unavailable' ||
    msg.includes('client is offline') ||
    msg.includes('could not reach cloud firestore') ||
    msg.includes('network')
  );
}

export async function getStaffMemberByEmail(email: string): Promise<StaffMember | null> {
  const staffId = emailToStaffId(email);
  if (!staffId) return null;
  const path = `staff/${staffId}`;
  const delays = [0, 700, 1500];
  let lastError: unknown;
  for (let i = 0; i < delays.length; i++) {
    if (delays[i] > 0) {
      await new Promise((resolve) => setTimeout(resolve, delays[i]));
    }
    try {
      const snap = await getDoc(doc(db, 'staff', staffId));
      if (!snap.exists()) return null;
      return { ...(snap.data() as StaffMember), id: snap.id };
    } catch (error) {
      lastError = error;
      if (!isTransientOfflineError(error) || i === delays.length - 1) {
        break;
      }
    }
  }
  handleFirestoreError(lastError, OperationType.GET, path);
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

export async function createStaffMember(
  email: string,
  name: string,
  role: StaffRole,
  permissions?: AdminPermission[]
): Promise<StaffMember> {
  const cleanEmail = truncate(email.toLowerCase(), FIELD_LIMITS.email);
  const id = emailToStaffId(cleanEmail);
  const cleanName = truncate(name, FIELD_LIMITS.staffName);
  const cleanPermissions = role === 'admin_terbatas' ? normalizeAdminPermissions(permissions) : [];
  const path = `staff/${id}`;
  const payload = {
    id,
    email: cleanEmail,
    name: cleanName,
    role,
    ...(role === 'admin_terbatas' ? { permissions: cleanPermissions } : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'staff', id), payload);
    return {
      id,
      email: cleanEmail,
      name: cleanName,
      role,
      ...(role === 'admin_terbatas' ? { permissions: cleanPermissions } : {}),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStaffMemberRole(
  id: string,
  name: string,
  role: StaffRole,
  permissions?: AdminPermission[]
): Promise<void> {
  const path = `staff/${id}`;
  const cleanPermissions = role === 'admin_terbatas' ? normalizeAdminPermissions(permissions) : [];
  try {
    await updateDoc(doc(db, 'staff', id), {
      name: truncate(name, FIELD_LIMITS.staffName),
      role,
      permissions: cleanPermissions,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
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

// ==================== STAFF PROFILES ====================
export async function getStaffProfileByEmail(email: string): Promise<StaffProfile | null> {
  const staffId = emailToStaffId(email);
  if (!staffId) return null;
  const path = `profiles/${staffId}`;
  try {
    const snap = await getDoc(doc(db, 'profiles', staffId));
    if (!snap.exists()) return null;
    return { ...(snap.data() as StaffProfile), id: snap.id };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribeStaffProfiles(
  onData: (items: StaffProfile[]) => void,
  onError: (err: unknown) => void
) {
  const path = 'profiles';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs.map((d) => ({ ...(d.data() as StaffProfile), id: d.id }));
      onData(list);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveStaffProfile(
  profile: Omit<StaffProfile, 'createdAt' | 'updatedAt'>
): Promise<StaffProfile> {
  const cleanEmail = truncate(profile.email.toLowerCase(), FIELD_LIMITS.email);
  const id = emailToStaffId(cleanEmail);
  const path = `profiles/${id}`;
  const cleanTanggalLahir = /^\d{4}-\d{2}-\d{2}$/.test(String(profile.tanggalLahir || '').trim())
    ? String(profile.tanggalLahir).trim()
    : '';
  const cleanGender: StaffProfile['jenisKelamin'] =
    profile.jenisKelamin === 'Laki-laki' || profile.jenisKelamin === 'Perempuan'
      ? profile.jenisKelamin
      : '';
  const fields = {
    namaLengkap: truncate(profile.namaLengkap, FIELD_LIMITS.nama),
    nip: truncate(profile.nip, FIELD_LIMITS.kepalaNip),
    jabatan: truncate(profile.jabatan, FIELD_LIMITS.jabatan),
    unitKerja: truncate(profile.unitKerja, FIELD_LIMITS.unitKerja),
    pangkatGolongan: truncate(profile.pangkatGolongan, FIELD_LIMITS.kepalaPangkat),
    jenisKelamin: cleanGender,
    tempatLahir: truncate(profile.tempatLahir, FIELD_LIMITS.tempatLahir),
    tanggalLahir: cleanTanggalLahir,
    noHp: truncate(profile.noHp, FIELD_LIMITS.kontak),
    alamat: truncate(profile.alamat, FIELD_LIMITS.alamat),
  };

  try {
    const ref = doc(db, 'profiles', id);
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        ...fields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id,
        email: cleanEmail,
        ...fields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return {
      id,
      email: cleanEmail,
      ...fields,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteStaffProfile(id: string): Promise<void> {
  const path = `profiles/${id}`;
  try {
    await deleteDoc(doc(db, 'profiles', id));
  } catch {
    // Non-fatal cleanup when deleting staff account
  }
}

// ==================== INCOMING LETTERS ====================
export async function createIncomingLetter(
  letter: Omit<IncomingLetter, 'createdAt' | 'updatedAt'>,
  options?: { serviceCode?: Extract<PublicServiceCode, 'MSK' | 'MTS'>; date?: Date }
): Promise<string> {
  const path = `letters/${letter.id}`;
  const isMutasi = isMutasiMasuk(letter);
  const serviceCode: Extract<PublicServiceCode, 'MSK' | 'MTS'> =
    options?.serviceCode || (isMutasi ? 'MTS' : 'MSK');
  const dateKey = getRegDateKey(options?.date || new Date(letter.timestamp));
  const counterId = getDailyCounterDocId(serviceCode, dateKey);
  const fileSplit = splitDataUrlForFirestore(letter.fileData);
  const basePayload: Record<string, unknown> = {
    id: truncate(letter.id, FIELD_LIMITS.id),
    noSuratAsli: truncate(letter.noSuratAsli, FIELD_LIMITS.noSuratAsli),
    tanggal: truncate(letter.tanggal, FIELD_LIMITS.tanggal),
    timestamp: letter.timestamp,
    pengirim: truncate(letter.pengirim, FIELD_LIMITS.pengirim),
    kontak: truncate(letter.kontak, FIELD_LIMITS.kontak),
    perihal: truncate(letter.perihal, FIELD_LIMITS.perihal),
    fileName: truncate(letter.fileName, FIELD_LIMITS.fileName),
    fileType: truncate(letter.fileType, FIELD_LIMITS.fileType),
    fileData: fileSplit.head,
    ...(fileSplit.chunks === 1 ? { fileDataChunks: 1 } : {}),
    tujuan: 'Admin TU',
    status: 'Menunggu Verifikasi',
    keputusanStatus: 'NONE',
    keputusanOleh: '',
    keputusanTanggal: '',
    keputusanCatatan: '',
    balasanAdminOleh: '',
    balasanAdminPesan: '',
    balasanAdminTanggal: '',
    instansi: truncate(letter.instansi, FIELD_LIMITS.instansi),
    kategoriSurat: truncate(letter.kategoriSurat, FIELD_LIMITS.kategoriSurat),
    kategoriSuratLainnya: truncate(letter.kategoriSuratLainnya, FIELD_LIMITS.kategoriSuratLainnya),
    bidangLomba: truncate(letter.bidangLomba, FIELD_LIMITS.bidangLomba),
    bidangLombaLainnya: truncate(letter.bidangLombaLainnya, FIELD_LIMITS.bidangLombaLainnya),
    tingkatLomba: truncate(letter.tingkatLomba, FIELD_LIMITS.tingkatLomba),
    batasPendaftaran: truncate(letter.batasPendaftaran, FIELD_LIMITS.batasPendaftaran),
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
  if (letter.driveLink !== undefined) {
    basePayload.driveLink = truncate(letter.driveLink, FIELD_LIMITS.driveLink);
  }
  if (letter.kelasTujuan !== undefined) {
    basePayload.kelasTujuan = truncate(letter.kelasTujuan, FIELD_LIMITS.kelasTujuan);
  }
  if (letter.alamatPemohon !== undefined) {
    basePayload.alamatPemohon = truncate(letter.alamatPemohon, FIELD_LIMITS.alamat);
  }
  if (letter.namaOrtu !== undefined) {
    basePayload.namaOrtu = truncate(letter.namaOrtu, FIELD_LIMITS.nama);
  }
  try {
    const counterRef = doc(db, 'dailyCounters', counterId);
    const letterRef = doc(db, 'letters', letter.id);
    const kodeReg = await runTransaction(db, async (tx) => {
      const counterSnap = await tx.get(counterRef);
      let nextSeq = 1;
      if (counterSnap.exists()) {
        const rawLast = Number((counterSnap.data() as { lastNumber?: unknown })?.lastNumber ?? 0);
        nextSeq = Number.isInteger(rawLast) && rawLast >= 1 ? rawLast + 1 : 1;
        tx.update(counterRef, {
          lastNumber: nextSeq,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(counterRef, {
          id: counterId,
          prefix: serviceCode,
          dateKey,
          lastNumber: 1,
          updatedAt: serverTimestamp(),
        });
      }
      const generatedCode = formatSequentialRegCode(serviceCode, dateKey, nextSeq);
      tx.set(letterRef, {
        ...basePayload,
        noSurat: truncate(generatedCode, FIELD_LIMITS.noSurat),
      });
      if (fileSplit.chunks === 1 && fileSplit.tail) {
        const chunkRef = doc(db, 'letters', letter.id, 'fileChunks', 'file_1');
        tx.set(chunkRef, {
          id: 'file_1',
          parentId: truncate(letter.id, FIELD_LIMITS.id),
          data: fileSplit.tail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return generatedCode;
    });

    await createTrackingStub({
      kodeReg,
      waPhone: letter.kontak,
      kategori: 'MASUK',
      jenis: isMutasi ? 'Pengajuan Mutasi Masuk' : 'Surat Masuk',
      nama: letter.pengirim,
      tujuan: 'Admin TU',
      status: 'Menunggu Verifikasi',
      tahap1Label: isMutasi
        ? 'Pemohon telah mengirim pengajuan mutasi masuk'
        : 'Menunggu Verifikasi',
      tanggalPengajuan: letter.tanggal,
      timestamp: letter.timestamp,
    });
    return kodeReg;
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
  let seq = 0;
  return onSnapshot(
    q,
    (snap) => {
      const currentSeq = ++seq;
      const list = snap.docs
        .map((d) => ({ ...(d.data() as IncomingLetter), id: d.id }))
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      const hasChunked = list.some((item) => item.fileDataChunks === 1);
      if (!hasChunked) {
        onData(list);
        return;
      }
      Promise.all(
        list.map(async (item) => {
          if (item.fileDataChunks !== 1) return item;
          const tail = await readChunkTail(`letters/${item.id}`, 'file_1', item.updatedAt);
          return tail ? { ...item, fileData: mergeDataUrlChunks(item.fileData, tail) } : item;
        })
      ).then((resolved) => {
        if (currentSeq === seq) onData(resolved);
      });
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

function sanitizeLembarDisposisi(data: SavedLembarDisposisi): SavedLembarDisposisi {
  return {
    statusSurat: data.statusSurat === 'Asli' || data.statusSurat === 'Tembusan' ? data.statusSurat : '',
    sifatSurat:
      data.sifatSurat === 'Rahasia' ||
      data.sifatSurat === 'Segera' ||
      data.sifatSurat === 'Penting' ||
      data.sifatSurat === 'Biasa'
        ? data.sifatSurat
        : 'Biasa',
    lampiran: truncate(data.lampiran, 100),
    kepada: (Array.isArray(data.kepada) ? data.kepada : []).slice(0, 20).map((k) => truncate(k, 100)),
    kepadaLainnya: truncate(data.kepadaLainnya, 150),
    petunjuk: (Array.isArray(data.petunjuk) ? data.petunjuk : []).slice(0, 20).map((p) => truncate(p, 100)),
    petunjukLainnya: truncate(data.petunjukLainnya, 150),
    catatan: truncate(data.catatan, FIELD_LIMITS.catatan),
    disimpanOleh: truncate(data.disimpanOleh, FIELD_LIMITS.nama) || 'Pimpinan',
    disimpanJabatan: truncate(data.disimpanJabatan, FIELD_LIMITS.jabatan) || 'Kepala Madrasah',
    disimpanWaktu: truncate(data.disimpanWaktu, FIELD_LIMITS.tanggal),
    timestamp: typeof data.timestamp === 'number' && Number.isFinite(data.timestamp) ? data.timestamp : Date.now(),
  };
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
    instansi?: string;
    bidangLomba?: string;
    bidangLombaLainnya?: string;
    tingkatLomba?: string;
    batasPendaftaran?: string;
    guruWa?: string;
    guruWaSentAt?: string;
    shareToken?: string;
    guruStatus?: GuruStatus;
    guruAlasan?: string;
    guruKonfirmasiAt?: string;
    lembarDisposisi?: SavedLembarDisposisi;
    riwayat: RiwayatEntry[];
    riwayat_disposisi?: RiwayatDisposisiEntry[];
  },
  isAdmin: boolean,
  allowLeaderDirect = false
): Promise<void> {
  const path = `letters/${id}`;
  const cleanRiwayat = changes.riwayat.slice(-20).map((r) => ({
    oleh: truncate(r.oleh, 100),
    aksi: truncate(r.aksi, 180),
    ke: truncate(r.ke, 100),
    catatan: truncate(r.catatan, FIELD_LIMITS.catatan),
    tanggal: truncate(r.tanggal, FIELD_LIMITS.tanggal),
  }));

  const payload: Record<string, unknown> = {
    status: truncate(changes.status, FIELD_LIMITS.status),
    riwayat: cleanRiwayat,
    updatedAt: serverTimestamp(),
  };

  if (changes.riwayat_disposisi !== undefined) {
    payload.riwayat_disposisi = changes.riwayat_disposisi.slice(-20).map((d) => ({
      namaLengkap: truncate(d.namaLengkap, FIELD_LIMITS.nama) || 'Pimpinan',
      jabatan: truncate(d.jabatan, FIELD_LIMITS.jabatan) || 'Pimpinan',
      tujuan: truncate(d.tujuan, FIELD_LIMITS.tujuan) || 'Admin TU',
      catatan: truncate(d.catatan, FIELD_LIMITS.catatan),
      waktu: truncate(d.waktu, FIELD_LIMITS.tanggal) || getTanggalJamSekarangIndo(),
      timestamp: typeof d.timestamp === 'number' && Number.isFinite(d.timestamp) ? d.timestamp : Date.now(),
    }));
  }
  if (changes.tujuan !== undefined) {
    const cleanTujuan = truncate(changes.tujuan, FIELD_LIMITS.tujuan);
    payload.tujuan = cleanTujuan.length >= 2 ? cleanTujuan : 'Admin TU';
  }
  if (changes.instansi !== undefined) {
    payload.instansi = truncate(changes.instansi, FIELD_LIMITS.instansi);
  }
  if (changes.bidangLomba !== undefined) {
    payload.bidangLomba = truncate(changes.bidangLomba, FIELD_LIMITS.bidangLomba);
  }
  if (changes.bidangLombaLainnya !== undefined) {
    payload.bidangLombaLainnya = truncate(changes.bidangLombaLainnya, FIELD_LIMITS.bidangLombaLainnya);
  }
  if (changes.tingkatLomba !== undefined) {
    payload.tingkatLomba = truncate(changes.tingkatLomba, FIELD_LIMITS.tingkatLomba);
  }
  if (changes.batasPendaftaran !== undefined) {
    payload.batasPendaftaran = truncate(changes.batasPendaftaran, FIELD_LIMITS.batasPendaftaran);
  }
  if (changes.keputusanStatus !== undefined) {
    payload.keputusanStatus = changes.keputusanStatus;
    payload.keputusanOleh = truncate(changes.keputusanOleh, 100);
    payload.keputusanTanggal = truncate(changes.keputusanTanggal, FIELD_LIMITS.tanggal);
    payload.keputusanCatatan = truncate(changes.keputusanCatatan, FIELD_LIMITS.catatan);
  }
  const canWriteDirectFields = isAdmin || allowLeaderDirect;
  if (canWriteDirectFields && changes.balasanAdminPesan !== undefined) {
    payload.balasanAdminOleh = truncate(changes.balasanAdminOleh, 100);
    payload.balasanAdminPesan = truncate(changes.balasanAdminPesan, FIELD_LIMITS.catatan);
    payload.balasanAdminTanggal = truncate(changes.balasanAdminTanggal, FIELD_LIMITS.tanggal);
  }
  if (canWriteDirectFields && changes.guruWa !== undefined) {
    payload.guruWa = truncate(changes.guruWa, FIELD_LIMITS.kontak);
  }
  if (canWriteDirectFields && changes.guruWaSentAt !== undefined) {
    payload.guruWaSentAt = truncate(changes.guruWaSentAt, FIELD_LIMITS.tanggal);
  }
  if (canWriteDirectFields && changes.shareToken !== undefined) {
    payload.shareToken = truncate(changes.shareToken, FIELD_LIMITS.shareToken);
  }
  if (canWriteDirectFields && changes.guruStatus !== undefined) {
    payload.guruStatus = changes.guruStatus;
    payload.guruAlasan = truncate(changes.guruAlasan, FIELD_LIMITS.catatan);
    payload.guruKonfirmasiAt = truncate(changes.guruKonfirmasiAt, FIELD_LIMITS.tanggal);
  }
  if (changes.lembarDisposisi !== undefined) {
    payload.lembarDisposisi = sanitizeLembarDisposisi(changes.lembarDisposisi);
  }

  try {
    await updateDoc(doc(db, 'letters', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveLembarDisposisi(
  id: string,
  data: SavedLembarDisposisi,
  riwayat?: RiwayatEntry[]
): Promise<void> {
  const path = `letters/${id}`;
  const clean = sanitizeLembarDisposisi(data);

  const payload: Record<string, unknown> = {
    lembarDisposisi: clean,
    updatedAt: serverTimestamp(),
  };
  if (Array.isArray(riwayat)) {
    payload.riwayat = riwayat.slice(-20).map((r) => ({
      oleh: truncate(r.oleh, 100),
      aksi: truncate(r.aksi, 180),
      ke: truncate(r.ke, 100),
      catatan: truncate(r.catatan, FIELD_LIMITS.catatan),
      tanggal: truncate(r.tanggal, FIELD_LIMITS.tanggal),
    }));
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
    await safeDeleteChunk(path, 'file_1');
    await deleteDoc(doc(db, 'letters', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== OUTGOING LETTER REQUESTS ====================
export async function createLetterRequest(
  req: Omit<LetterRequest, 'createdAt' | 'updatedAt'>,
  options?: { serviceCode?: Extract<PublicServiceCode, 'SRT' | 'LGL'>; date?: Date }
): Promise<string> {
  const path = `requests/${req.id}`;
  const isLegalisasi = isLegalisasiJenis(req.jenis);
  const serviceCode: Extract<PublicServiceCode, 'SRT' | 'LGL'> =
    options?.serviceCode || (isLegalisasi ? 'LGL' : 'SRT');
  const dateKey = getRegDateKey(options?.date || new Date(req.timestamp));
  const counterId = getDailyCounterDocId(serviceCode, dateKey);
  const legMeta = isLegalisasi ? parseLegalisasiMeta(req) : null;
  const initialReqStatus: RequestStatus = isLegalisasi ? 'Menunggu Verifikasi' : 'Menunggu Diproses';
  const buktiSplit = splitDataUrlForFirestore(req.buktiData);
  const basePayload: Record<string, unknown> = {
    id: truncate(req.id, FIELD_LIMITS.id),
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
    buktiData: buktiSplit.head,
    ...(buktiSplit.chunks === 1 ? { buktiDataChunks: 1 } : {}),
    tanggalPengajuan: truncate(req.tanggalPengajuan, FIELD_LIMITS.tanggal),
    tanggalCetak: truncate(req.tanggalCetak, FIELD_LIMITS.tanggal),
    timestamp: req.timestamp,
    status: initialReqStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (legMeta) {
    basePayload.jumlahRangkap = truncate(legMeta.jumlahRangkap, FIELD_LIMITS.jumlahRangkap);
    basePayload.mekanismePengambilan = truncate(legMeta.mekanismePengambilan, FIELD_LIMITS.mekanismePengambilan);
  }
  try {
    const counterRef = doc(db, 'dailyCounters', counterId);
    const reqRef = doc(db, 'requests', req.id);
    const kodeReg = await runTransaction(db, async (tx) => {
      const counterSnap = await tx.get(counterRef);
      let nextSeq = 1;
      if (counterSnap.exists()) {
        const rawLast = Number((counterSnap.data() as { lastNumber?: unknown })?.lastNumber ?? 0);
        nextSeq = Number.isInteger(rawLast) && rawLast >= 1 ? rawLast + 1 : 1;
        tx.update(counterRef, {
          lastNumber: nextSeq,
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.set(counterRef, {
          id: counterId,
          prefix: serviceCode,
          dateKey,
          lastNumber: 1,
          updatedAt: serverTimestamp(),
        });
      }
      const generatedCode = formatSequentialRegCode(serviceCode, dateKey, nextSeq);
      tx.set(reqRef, {
        ...basePayload,
        kodeReg: truncate(generatedCode, FIELD_LIMITS.kodeReg),
      });
      if (buktiSplit.chunks === 1 && buktiSplit.tail) {
        const chunkRef = doc(db, 'requests', req.id, 'fileChunks', 'bukti_1');
        tx.set(chunkRef, {
          id: 'bukti_1',
          parentId: truncate(req.id, FIELD_LIMITS.id),
          data: buktiSplit.tail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return generatedCode;
    });

    const jenisLower = formatJenisLower(req.jenis);
    await createTrackingStub({
      kodeReg,
      waPhone: req.kontak,
      kategori: isLegalisasi ? 'LEGALISIR' : 'KELUAR',
      jenis: isLegalisasi ? formatJenisDisplay(req.jenis) : req.jenis,
      nama: req.nama,
      tujuan: 'Admin TU',
      status: initialReqStatus,
      tahap1Label: legMeta
        ? getLegalisasiStageText(1, legMeta)
        : `Pemohon telah mengajukan permohonan ${jenisLower}`,
      tanggalPengajuan: req.tanggalPengajuan,
      timestamp: req.timestamp,
      jumlahRangkap: legMeta?.jumlahRangkap,
      mekanismePengambilan: legMeta?.mekanismePengambilan,
    });
    return kodeReg;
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
  let seq = 0;
  return onSnapshot(
    q,
    (snap) => {
      const currentSeq = ++seq;
      const list = snap.docs
        .map((d) => ({ ...(d.data() as LetterRequest), id: d.id }))
        .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      const hasChunked = list.some(
        (item) => item.buktiDataChunks === 1 || item.hasilSuratDataChunks === 1
      );
      if (!hasChunked) {
        onData(list);
        return;
      }
      Promise.all(
        list.map(async (item) => {
          let next = item;
          if (item.buktiDataChunks === 1) {
            const tail = await readChunkTail(`requests/${item.id}`, 'bukti_1', item.updatedAt);
            if (tail) next = { ...next, buktiData: mergeDataUrlChunks(next.buktiData, tail) };
          }
          if (item.hasilSuratDataChunks === 1 && next.hasilSuratData) {
            const tail = await readChunkTail(`requests/${item.id}`, 'hasil_1', item.updatedAt);
            if (tail) {
              next = { ...next, hasilSuratData: mergeDataUrlChunks(next.hasilSuratData, tail) };
            }
          }
          return next;
        })
      ).then((resolved) => {
        if (currentSeq === seq) onData(resolved);
      });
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

export async function updateLetterRequestStatus(
  id: string,
  status: RequestStatus,
  proof?: {
    buktiKirimName?: string;
    buktiKirimType?: string;
    buktiKirimData?: string;
    nomorResi?: string;
    hasilSuratName?: string;
    hasilSuratType?: string;
    hasilSuratData?: string;
  }
): Promise<void> {
  const path = `requests/${id}`;
  const payload: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  let hasilSplit: { head: string; tail: string; chunks: 0 | 1 } | null = null;
  if (proof) {
    if (proof.buktiKirimData !== undefined) {
      payload.buktiKirimData = proof.buktiKirimData;
      payload.buktiKirimName = truncate(proof.buktiKirimName || '', FIELD_LIMITS.fileName);
      payload.buktiKirimType = truncate(proof.buktiKirimType || '', FIELD_LIMITS.fileType);
    }
    if (proof.nomorResi !== undefined) {
      payload.nomorResi = truncate(proof.nomorResi, FIELD_LIMITS.nomorResi);
    }
    if (proof.hasilSuratData !== undefined) {
      hasilSplit = splitDataUrlForFirestore(proof.hasilSuratData);
      payload.hasilSuratData = hasilSplit.head;
      payload.hasilSuratDataChunks = hasilSplit.chunks;
      payload.hasilSuratName = truncate(proof.hasilSuratName || '', FIELD_LIMITS.fileName);
      payload.hasilSuratType = truncate(proof.hasilSuratType || '', FIELD_LIMITS.fileType);
    }
  }
  try {
    if (hasilSplit && hasilSplit.chunks === 1 && hasilSplit.tail) {
      const batch = writeBatch(db);
      const reqRef = doc(db, 'requests', id);
      const chunkRef = doc(db, path, 'fileChunks', 'hasil_1');
      const existingChunk = await getDoc(chunkRef);
      batch.update(reqRef, payload);
      if (existingChunk.exists()) {
        batch.update(chunkRef, { data: hasilSplit.tail, updatedAt: serverTimestamp() });
      } else {
        batch.set(chunkRef, {
          id: 'hasil_1',
          parentId: truncate(id, FIELD_LIMITS.id),
          data: hasilSplit.tail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } else {
      await updateDoc(doc(db, 'requests', id), payload);
      if (hasilSplit && hasilSplit.chunks === 0) {
        await safeDeleteChunk(path, 'hasil_1');
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateLetterRequestHasilSurat(
  id: string,
  file: {
    hasilSuratName: string;
    hasilSuratType: string;
    hasilSuratData: string;
  }
): Promise<void> {
  const path = `requests/${id}`;
  const split = splitDataUrlForFirestore(file.hasilSuratData);
  const payload = {
    hasilSuratName: truncate(file.hasilSuratName, FIELD_LIMITS.fileName),
    hasilSuratType: truncate(file.hasilSuratType, FIELD_LIMITS.fileType),
    hasilSuratData: split.head,
    hasilSuratDataChunks: split.chunks,
    updatedAt: serverTimestamp(),
  };
  try {
    if (split.chunks === 1 && split.tail) {
      const batch = writeBatch(db);
      const reqRef = doc(db, 'requests', id);
      const chunkRef = doc(db, path, 'fileChunks', 'hasil_1');
      const existingChunk = await getDoc(chunkRef);
      batch.update(reqRef, payload);
      if (existingChunk.exists()) {
        batch.update(chunkRef, { data: split.tail, updatedAt: serverTimestamp() });
      } else {
        batch.set(chunkRef, {
          id: 'hasil_1',
          parentId: truncate(id, FIELD_LIMITS.id),
          data: split.tail,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    } else {
      await updateDoc(doc(db, 'requests', id), payload);
      await safeDeleteChunk(path, 'hasil_1');
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLetterRequest(id: string): Promise<void> {
  const path = `requests/${id}`;
  try {
    await safeDeleteChunk(path, 'bukti_1');
    await safeDeleteChunk(path, 'hasil_1');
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

export function subscribeCutiConfig(
  onData: (cfg: CutiConfig | null) => void,
  onError: (err: unknown) => void
) {
  const path = 'settings/cuti_config';
  return onSnapshot(
    doc(db, 'settings', 'cuti_config'),
    (snap) => {
      if (snap.exists()) {
        onData(normalizeCutiConfig(snap.data() as Partial<CutiConfig>));
      } else {
        onData(null);
      }
    },
    (error) => {
      const code = String((error as { code?: string })?.code || '').toLowerCase();
      if (code === 'permission-denied') {
        onData(null);
        return;
      }
      onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveCutiConfig(cfg: CutiConfig): Promise<void> {
  const path = 'settings/cuti_config';
  const payload = {
    atasanNama: truncate(cfg.atasanNama, FIELD_LIMITS.nama),
    atasanNip: truncate(cfg.atasanNip, FIELD_LIMITS.kepalaNip),
    pejabatJabatan: truncate(cfg.pejabatJabatan || 'KEPALA', FIELD_LIMITS.jabatan),
    pejabatNama: truncate(cfg.pejabatNama, FIELD_LIMITS.nama),
    pejabatNip: truncate(cfg.pejabatNip, FIELD_LIMITS.kepalaNip),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'settings', 'cuti_config'), payload);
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
  tahap1Label?: string;
  tanggalPengajuan: string;
  timestamp?: number;
  jumlahRangkap?: string;
  mekanismePengambilan?: string;
}): Promise<void> {
  const code = normalizeTrackingCode(params.kodeReg);
  const last4 = getWaLast4(params.waPhone);
  if (!code || !last4) return;
  const nowTs = params.timestamp || Date.now();
  const updatedWithTime = truncate(getTanggalJamSekarangIndo(new Date(nowTs)), 40);
  const payload: Record<string, unknown> = {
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
    tahap4At: '',
    tahapRiwayat: [
      {
        tahap: 1,
        label: truncate(params.tahap1Label || params.status, 140),
        waktu: updatedWithTime,
      },
    ],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.jumlahRangkap) {
    payload.jumlahRangkap = truncate(params.jumlahRangkap, FIELD_LIMITS.jumlahRangkap);
  }
  if (params.mekanismePengambilan) {
    payload.mekanismePengambilan = truncate(
      params.mekanismePengambilan,
      FIELD_LIMITS.mekanismePengambilan
    );
  }
  try {
    await setDoc(doc(db, 'tracking_by_wa', last4, 'items', code), payload);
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
    const items = snap.docs
      .map((d) => ({ ...(d.data() as TrackingRecord), id: d.id }))
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    return await Promise.all(
      items.map(async (item) => {
        if (item.hasilSuratDataChunks !== 1 || !item.hasilSuratData) return item;
        const tail = await readChunkTail(
          `tracking_by_wa/${last4}/items/${item.id}`,
          'hasil_1',
          item.updatedAt
        );
        return tail
          ? { ...item, hasilSuratData: mergeDataUrlChunks(item.hasilSuratData, tail) }
          : item;
      })
    );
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
  jumlahRangkap?: string;
  mekanismePengambilan?: string;
  buktiKirimName?: string;
  buktiKirimType?: string;
  buktiKirimData?: string;
  nomorResi?: string;
  hasilSuratName?: string;
  hasilSuratType?: string;
  hasilSuratData?: string;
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
  const legMeta =
    params.kategori === 'LEGALISIR'
      ? parseLegalisasiMeta({
          jenis: params.jenis,
          jumlahRangkap: params.jumlahRangkap,
          mekanismePengambilan: params.mekanismePengambilan,
        })
      : null;

  const extraAdminFields: Record<string, unknown> = {};
  if (params.jumlahRangkap !== undefined) {
    extraAdminFields.jumlahRangkap = truncate(params.jumlahRangkap, FIELD_LIMITS.jumlahRangkap);
  }
  if (params.mekanismePengambilan !== undefined) {
    extraAdminFields.mekanismePengambilan = truncate(
      params.mekanismePengambilan,
      FIELD_LIMITS.mekanismePengambilan
    );
  }
  if (params.buktiKirimData !== undefined) {
    extraAdminFields.buktiKirimData = params.buktiKirimData;
    extraAdminFields.buktiKirimName = truncate(params.buktiKirimName || '', FIELD_LIMITS.fileName);
    extraAdminFields.buktiKirimType = truncate(params.buktiKirimType || '', FIELD_LIMITS.fileType);
  }
  if (params.nomorResi !== undefined) {
    extraAdminFields.nomorResi = truncate(params.nomorResi, FIELD_LIMITS.nomorResi);
  }
  let hasilSplit: { head: string; tail: string; chunks: 0 | 1 } | null = null;
  if (params.hasilSuratData !== undefined) {
    hasilSplit = splitDataUrlForFirestore(params.hasilSuratData);
    extraAdminFields.hasilSuratData = hasilSplit.head;
    extraAdminFields.hasilSuratDataChunks = hasilSplit.chunks;
    extraAdminFields.hasilSuratName = truncate(params.hasilSuratName || '', FIELD_LIMITS.fileName);
    extraAdminFields.hasilSuratType = truncate(params.hasilSuratType || '', FIELD_LIMITS.fileType);
  }

  try {
    const existing = await getDoc(ref);
    const initialStatus =
      params.kategori === 'MASUK'
        ? 'Menunggu Verifikasi'
        : legMeta
          ? getLegalisasiStageText(1, legMeta)
          : `Pemohon telah mengajukan permohonan ${formatJenisLower(params.jenis)}`;
    if (existing.exists()) {
      const existingData = existing.data() as Partial<TrackingRecord>;
      const stages = computeNextTrackingStages({
        existing: existingData,
        status: params.status,
        waktu: finalUpdatedLabel,
        initialLabel: initialStatus,
        kategori: params.kategori,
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
        tahap4At: stages.tahap4At,
        tahapRiwayat: stages.tahapRiwayat,
        ...extraAdminFields,
        updatedAt: serverTimestamp(),
      });
      if (hasilSplit) {
        await upsertOrDeleteChunk(
          `tracking_by_wa/${last4}/items/${code}`,
          code,
          'hasil_1',
          hasilSplit.tail,
          hasilSplit.chunks
        );
      }
    } else {
      const seedStatus =
        params.kategori === 'MASUK' || params.kategori === 'LEGALISIR'
          ? 'Menunggu Verifikasi'
          : 'Menunggu Diproses';
      const tahap1Seed = truncate(params.tanggalPengajuan || finalUpdatedLabel, 40);
      const createDoc: Record<string, unknown> = {
        id: code,
        kodeReg: truncate(code, 64),
        waLast4: last4,
        kategori: params.kategori,
        jenis: truncate(
          params.kategori === 'LEGALISIR' ? 'Legalisasi Ijazah / Rapor' : params.jenis,
          120
        ),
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
        tahap4At: '',
        tahapRiwayat: [
          {
            tahap: 1,
            label: truncate(initialStatus, 140),
            waktu: tahap1Seed,
          },
        ],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (params.jumlahRangkap) {
        createDoc.jumlahRangkap = truncate(params.jumlahRangkap, FIELD_LIMITS.jumlahRangkap);
      }
      if (params.mekanismePengambilan) {
        createDoc.mekanismePengambilan = truncate(
          params.mekanismePengambilan,
          FIELD_LIMITS.mekanismePengambilan
        );
      }
      await setDoc(ref, createDoc);
      if (
        (params.status !== 'Menunggu Verifikasi' &&
          params.status !== 'Menunggu Diproses' &&
          params.status !== initialStatus) ||
        params.catatanPublik ||
        Object.keys(extraAdminFields).length > 0
      ) {
        const stages = computeNextTrackingStages({
          existing: {
            tahap1At: tahap1Seed,
            tahap2At: '',
            tahap3At: '',
            tahap4At: '',
            tahapRiwayat: [{ tahap: 1, label: truncate(initialStatus, 140), waktu: tahap1Seed }],
          },
          status: params.status,
          waktu: finalUpdatedLabel,
          initialLabel: initialStatus,
          kategori: params.kategori,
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
          tahap4At: stages.tahap4At,
          tahapRiwayat: stages.tahapRiwayat,
          ...extraAdminFields,
          updatedAt: serverTimestamp(),
        });
        if (hasilSplit) {
          await upsertOrDeleteChunk(
            `tracking_by_wa/${last4}/items/${code}`,
            code,
            'hasil_1',
            hasilSplit.tail,
            hasilSplit.chunks
          );
        }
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
    await safeDeleteChunk(`tracking_by_wa/${last4}/items/${code}`, 'hasil_1');
    await deleteDoc(doc(db, 'tracking_by_wa', last4, 'items', code));
  } catch {
    // Non-fatal cleanup
  }
}

// ==================== LETTER SHARES (WHATSAPP GURU) ====================

export async function publishLetterShareAndForward(
  letter: IncomingLetter,
  params: {
    token: string;
    guruWa: string;
    sentAt: string;
    disposisiOleh: string;
    disposisiCatatan: string;
    disposisiWaktu: string;
    senderLabel?: string;
    isLeaderDirect?: boolean;
  }
): Promise<void> {
  const token = truncate(params.token, FIELD_LIMITS.shareToken);
  const sharePath = `letterShares/${token}`;
  const filePath = `letterShareFiles/${token}`;
  try {
    const shareRef = doc(db, 'letterShares', token);
    const existingShare = await getDoc(shareRef);
    const shareMeta = {
      token,
      letterId: truncate(letter.id, FIELD_LIMITS.id),
      noSurat: truncate(letter.noSurat, FIELD_LIMITS.noSurat),
      nomorMadrasah: truncate(letter.nomorMadrasah, FIELD_LIMITS.noSurat),
      noSuratAsli: truncate(letter.noSuratAsli, FIELD_LIMITS.noSuratAsli),
      tanggal: truncate(letter.tanggal, FIELD_LIMITS.tanggal),
      pengirim: truncate(letter.pengirim, FIELD_LIMITS.pengirim),
      instansi: truncate(letter.instansi, FIELD_LIMITS.instansi),
      kontak: truncate(letter.kontak, FIELD_LIMITS.kontak),
      perihal: truncate(letter.perihal, FIELD_LIMITS.perihal),
      kategoriSurat: truncate(letter.kategoriSurat, FIELD_LIMITS.kategoriSurat),
      kategoriSuratLainnya: truncate(letter.kategoriSuratLainnya, FIELD_LIMITS.kategoriSuratLainnya),
      bidangLomba: truncate(letter.bidangLomba, FIELD_LIMITS.bidangLomba),
      bidangLombaLainnya: truncate(letter.bidangLombaLainnya, FIELD_LIMITS.bidangLombaLainnya),
      tingkatLomba: truncate(letter.tingkatLomba, FIELD_LIMITS.tingkatLomba),
      batasPendaftaran: truncate(letter.batasPendaftaran, FIELD_LIMITS.batasPendaftaran),
      tujuan: truncate(letter.tujuan, FIELD_LIMITS.tujuan),
      disposisiOleh: truncate(params.disposisiOleh, FIELD_LIMITS.nama),
      disposisiCatatan: truncate(params.disposisiCatatan, FIELD_LIMITS.catatan),
      disposisiWaktu: truncate(params.disposisiWaktu, FIELD_LIMITS.tanggal),
      guruWa: truncate(params.guruWa, FIELD_LIMITS.kontak),
      guruWaSentAt: truncate(params.sentAt, FIELD_LIMITS.tanggal),
      fileName: truncate(letter.fileName, FIELD_LIMITS.fileName),
      fileType: truncate(letter.fileType, FIELD_LIMITS.fileType),
      guruStatus: existingShare.exists()
        ? ((existingShare.data() as LetterShare).guruStatus || '')
        : (letter.guruStatus || ''),
      guruAlasan: existingShare.exists()
        ? truncate((existingShare.data() as LetterShare).guruAlasan || '', FIELD_LIMITS.catatan)
        : truncate(letter.guruAlasan, FIELD_LIMITS.catatan),
      guruKonfirmasiAt: existingShare.exists()
        ? truncate((existingShare.data() as LetterShare).guruKonfirmasiAt || '', FIELD_LIMITS.tanggal)
        : truncate(letter.guruKonfirmasiAt, FIELD_LIMITS.tanggal),
    };

    if (existingShare.exists()) {
      await updateDoc(shareRef, {
        ...shareMeta,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(shareRef, {
        ...shareMeta,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const fileRef = doc(db, 'letterShareFiles', token);
    const existingFile = await getDoc(fileRef);
    const shareSplit = splitDataUrlForFirestore(letter.fileData || '');
    const filePayload = {
      token,
      letterId: truncate(letter.id, FIELD_LIMITS.id),
      fileName: truncate(letter.fileName, FIELD_LIMITS.fileName),
      fileType: truncate(letter.fileType, FIELD_LIMITS.fileType),
      fileData: shareSplit.head,
      fileDataChunks: shareSplit.chunks,
    };
    if (existingFile.exists()) {
      await updateDoc(fileRef, {
        ...filePayload,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(fileRef, {
        ...filePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await upsertOrDeleteChunk(
      `letterShareFiles/${token}`,
      token,
      'file_1',
      shareSplit.tail,
      shareSplit.chunks
    );

    const isAlreadyDone = letter.status === 'Selesai';
    const actionLabel = params.isLeaderDirect
      ? STATUS_DITERUSKAN_LANGSUNG_WA
      : STATUS_DITERUSKAN_GURU_WA;
    const senderOleh = truncate(params.senderLabel || (params.isLeaderDirect ? 'Waka / Kepala TU' : 'Admin PTSP'), 100);
    const completionMessage = params.isLeaderDirect
      ? `Diinfokan langsung via WA (${params.guruWa}) — Selesai.`
      : `Diteruskan ke Guru via WA (${params.guruWa}) — Selesai.`;
    const riwayatRecipient = params.isLeaderDirect
      ? `Pembina / Guru (${params.guruWa})`
      : truncate(letter.tujuan || 'Pembina / Guru', 100);
    const nextRiwayat: RiwayatEntry[] = [
      ...(Array.isArray(letter.riwayat) ? letter.riwayat : []),
      {
        oleh: senderOleh,
        aksi: actionLabel,
        ke: truncate(riwayatRecipient, 100),
        catatan: `WA: ${params.guruWa} — Otomatis Selesai`,
        tanggal: params.sentAt,
      },
    ];

    const letterChanges = isAlreadyDone
      ? {
          status: 'Selesai',
          guruWa: params.guruWa,
          guruWaSentAt: params.sentAt,
          shareToken: token,
          riwayat: nextRiwayat,
        }
      : {
          status: 'Selesai',
          keputusanStatus: 'DISETUJUI' as const,
          keputusanOleh: letter.keputusanOleh || senderOleh,
          keputusanTanggal: letter.keputusanTanggal || params.sentAt,
          keputusanCatatan:
            letter.keputusanCatatan || `${actionLabel} (WA: ${params.guruWa})`,
          balasanAdminOleh: senderOleh,
          balasanAdminTanggal: params.sentAt,
          balasanAdminPesan: completionMessage,
          guruWa: params.guruWa,
          guruWaSentAt: params.sentAt,
          shareToken: token,
          riwayat: nextRiwayat,
        };

    await updateLetterTindakLanjut(
      letter.id,
      letterChanges,
      !params.isLeaderDirect,
      Boolean(params.isLeaderDirect)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${sharePath}|${filePath}`);
  }
}

export function subscribeLetterShares(
  onData: (items: Record<string, LetterShare>) => void,
  onError: (err: unknown) => void
) {
  const path = 'letterShares';
  const q = query(collection(db, path), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, LetterShare> = {};
      snap.docs.forEach((d) => {
        const data = d.data() as LetterShare;
        map[d.id] = { ...data, token: d.id };
      });
      onData(map);
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function fetchLetterShareByToken(token: string): Promise<LetterShare | null> {
  const clean = String(token || '').trim();
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(clean)) return null;
  const path = `letterShares/${clean}`;
  try {
    const snap = await getDoc(doc(db, 'letterShares', clean));
    if (!snap.exists()) return null;
    return { ...(snap.data() as LetterShare), token: snap.id };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchLetterShareFileByToken(token: string): Promise<LetterShareFile | null> {
  const clean = String(token || '').trim();
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(clean)) return null;
  const path = `letterShareFiles/${clean}`;
  try {
    const snap = await getDoc(doc(db, 'letterShareFiles', clean));
    if (!snap.exists()) return null;
    const data = snap.data() as LetterShareFile;
    if (data.fileDataChunks === 1 && data.fileData) {
      const tail = await readChunkTail(path, 'file_1', data.updatedAt);
      if (tail) {
        return { ...data, fileData: mergeDataUrlChunks(data.fileData, tail) };
      }
    }
    return data;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function submitTeacherConfirmation(
  token: string,
  params: {
    guruStatus: Exclude<GuruStatus, ''>;
    guruAlasan: string;
    guruKonfirmasiAt: string;
  }
): Promise<void> {
  const clean = String(token || '').trim();
  const path = `letterShares/${clean}`;
  try {
    await updateDoc(doc(db, 'letterShares', clean), {
      guruStatus: params.guruStatus,
      guruAlasan: truncate(params.guruAlasan, FIELD_LIMITS.catatan),
      guruKonfirmasiAt: truncate(params.guruKonfirmasiAt, FIELD_LIMITS.tanggal),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ==================== PMBM / PPDB ====================
function normalizePmbmConfig(raw?: Partial<PmbmConfig> | null): PmbmConfig {
  const urlCheck = normalizeSafeHttpUrl(String(raw?.registrationUrl || ''));
  return {
    id: 'main',
    title: truncate(raw?.title || DEFAULT_PMBM_CONFIG.title, FIELD_LIMITS.pmbmTitle) || DEFAULT_PMBM_CONFIG.title,
    description: truncate(
      raw?.description !== undefined ? raw.description : DEFAULT_PMBM_CONFIG.description,
      FIELD_LIMITS.pmbmDescription
    ),
    buttonLabel:
      truncate(raw?.buttonLabel || DEFAULT_PMBM_CONFIG.buttonLabel, FIELD_LIMITS.pmbmButtonLabel) ||
      DEFAULT_PMBM_CONFIG.buttonLabel,
    registrationUrl: urlCheck.ok ? urlCheck.url : '',
    isOpen: raw?.isOpen !== undefined ? Boolean(raw.isOpen) : DEFAULT_PMBM_CONFIG.isOpen,
    updatedAt: raw?.updatedAt,
  };
}

export async function fetchPmbmConfigOnce(): Promise<PmbmConfig> {
  const path = 'pmbmConfig/main';
  try {
    const snap = await getDoc(doc(db, 'pmbmConfig', 'main'));
    if (!snap.exists()) return { ...DEFAULT_PMBM_CONFIG };
    return normalizePmbmConfig(snap.data() as Partial<PmbmConfig>);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export function subscribePmbmConfig(
  onData: (cfg: PmbmConfig) => void,
  onError: (err: unknown) => void
) {
  const path = 'pmbmConfig/main';
  return onSnapshot(
    doc(db, 'pmbmConfig', 'main'),
    (snap) => {
      if (!snap.exists()) {
        onData({ ...DEFAULT_PMBM_CONFIG });
        return;
      }
      onData(normalizePmbmConfig(snap.data() as Partial<PmbmConfig>));
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function savePmbmConfig(
  cfg: Pick<PmbmConfig, 'title' | 'description' | 'buttonLabel' | 'registrationUrl' | 'isOpen'>
): Promise<PmbmConfig> {
  const urlCheck = normalizeSafeHttpUrl(cfg.registrationUrl);
  if (!urlCheck.ok) {
    throw new Error(urlCheck.error || 'Tautan pendaftaran tidak valid.');
  }
  const cleanTitle = truncate(cfg.title.trim(), FIELD_LIMITS.pmbmTitle);
  const cleanBtn = truncate(cfg.buttonLabel.trim(), FIELD_LIMITS.pmbmButtonLabel);
  if (cleanTitle.length < 2) {
    throw new Error('Judul informasi PMBM minimal 2 karakter.');
  }
  if (cleanBtn.length < 2) {
    throw new Error('Teks tombol pendaftaran minimal 2 karakter.');
  }
  const path = 'pmbmConfig/main';
  const payload = {
    id: 'main',
    title: cleanTitle,
    description: truncate(cfg.description.trim(), FIELD_LIMITS.pmbmDescription),
    buttonLabel: cleanBtn,
    registrationUrl: truncate(urlCheck.url, FIELD_LIMITS.pmbmRegistrationUrl),
    isOpen: Boolean(cfg.isOpen),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'pmbmConfig', 'main'), payload);
    return {
      id: 'main',
      title: payload.title,
      description: payload.description,
      buttonLabel: payload.buttonLabel,
      registrationUrl: payload.registrationUrl,
      isOpen: payload.isOpen,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

async function hydratePmbmPosters(items: PmbmPoster[]): Promise<PmbmPoster[]> {
  const sorted = [...items].sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0));
  if (!sorted.some((p) => p.fileDataChunks === 1)) {
    return sorted;
  }
  return Promise.all(
    sorted.map(async (item) => {
      if (item.fileDataChunks !== 1) return item;
      const tail = await readChunkTail(`pmbmPosters/${item.id}`, 'file_1', item.updatedAt);
      return tail ? { ...item, fileData: mergeDataUrlChunks(item.fileData, tail) } : item;
    })
  );
}

export async function fetchPmbmPostersOnce(): Promise<PmbmPoster[]> {
  const path = 'pmbmPosters';
  try {
    const q = query(collection(db, path), limit(30));
    const snap = await getDocs(q);
    const raw = snap.docs.map((d) => ({ ...(d.data() as PmbmPoster), id: d.id }));
    return await hydratePmbmPosters(raw);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribePmbmPosters(
  onData: (items: PmbmPoster[]) => void,
  onError: (err: unknown) => void
) {
  const path = 'pmbmPosters';
  const q = query(collection(db, path), limit(30));
  let seq = 0;
  return onSnapshot(
    q,
    (snap) => {
      const currentSeq = ++seq;
      const raw = snap.docs.map((d) => ({ ...(d.data() as PmbmPoster), id: d.id }));
      hydratePmbmPosters(raw)
        .then((resolved) => {
          if (currentSeq === seq) onData(resolved);
        })
        .catch((err) => onError(err));
    },
    (error) => {
      onError(error);
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createPmbmPoster(poster: {
  id: string;
  title: string;
  fileName: string;
  fileType: string;
  fileData: string;
  orderIndex: number;
  uploadedBy: string;
}): Promise<void> {
  const path = `pmbmPosters/${poster.id}`;
  const split = splitDataUrlForFirestore(poster.fileData);
  const cleanId = truncate(poster.id, FIELD_LIMITS.id);
  const payload = {
    id: cleanId,
    title: truncate(poster.title.trim(), FIELD_LIMITS.pmbmTitle),
    fileName: truncate(poster.fileName.trim() || 'poster-pmbm', FIELD_LIMITS.fileName),
    fileType: truncate(poster.fileType.trim() || 'image/jpeg', FIELD_LIMITS.fileType),
    fileData: split.head,
    ...(split.chunks === 1 ? { fileDataChunks: 1 } : {}),
    orderIndex: Math.max(0, Math.min(10000, Math.floor(poster.orderIndex))),
    uploadedBy: truncate(poster.uploadedBy.trim() || 'Admin PTSP', FIELD_LIMITS.nama),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    if (split.chunks === 1 && split.tail) {
      const batch = writeBatch(db);
      const docRef = doc(db, 'pmbmPosters', cleanId);
      const chunkRef = doc(db, 'pmbmPosters', cleanId, 'fileChunks', 'file_1');
      batch.set(docRef, payload);
      batch.set(chunkRef, {
        id: 'file_1',
        parentId: cleanId,
        data: split.tail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
    } else {
      await setDoc(doc(db, 'pmbmPosters', cleanId), payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePmbmPosterMeta(
  id: string,
  changes: { title?: string; orderIndex?: number }
): Promise<void> {
  const path = `pmbmPosters/${id}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (changes.title !== undefined) {
    payload.title = truncate(changes.title.trim(), FIELD_LIMITS.pmbmTitle);
  }
  if (changes.orderIndex !== undefined) {
    payload.orderIndex = Math.max(0, Math.min(10000, Math.floor(changes.orderIndex)));
  }
  try {
    await updateDoc(doc(db, 'pmbmPosters', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function swapPmbmPosterOrder(
  a: Pick<PmbmPoster, 'id' | 'orderIndex'>,
  b: Pick<PmbmPoster, 'id' | 'orderIndex'>
): Promise<void> {
  const path = `pmbmPosters/${a.id}`;
  const batch = writeBatch(db);
  const idxA = Math.max(0, Math.min(10000, Math.floor(b.orderIndex)));
  const idxB = Math.max(0, Math.min(10000, Math.floor(a.orderIndex)));
  batch.update(doc(db, 'pmbmPosters', a.id), {
    orderIndex: idxA === idxB ? idxA + 1 : idxA,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'pmbmPosters', b.id), {
    orderIndex: idxB,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePmbmPoster(id: string): Promise<void> {
  const path = `pmbmPosters/${id}`;
  try {
    await safeDeleteChunk(path, 'file_1');
    await deleteDoc(doc(db, 'pmbmPosters', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ==================== PORTAL VISIT COUNTER (ADMIN-ONLY READ) ====================

export async function recordPortalVisit(): Promise<void> {
  const ref = doc(db, 'visitStats', 'main');
  try {
    await setDoc(
      ref,
      {
        id: 'main',
        count: increment(1),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    // Non-fatal: do not interrupt visitor UX if offline or rate-limited
    console.warn('Visit counter increment failed:', error);
  }
}

export function subscribeVisitCount(
  onUpdate: (count: number) => void,
  onError?: (err: unknown) => void
): () => void {
  const ref = doc(db, 'visitStats', 'main');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(0);
        return;
      }
      const raw = (snap.data() as { count?: unknown })?.count;
      onUpdate(typeof raw === 'number' && Number.isFinite(raw) ? raw : 0);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, 'visitStats/main');
      } catch (wrapped) {
        onError?.(wrapped);
      }
    }
  );
}
