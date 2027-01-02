import {
  ADMIN_PERMISSION_IDS,
  AdminPermission,
  AppTab,
  AuthSession,
  BULAN_INDO,
  CUTI_JENIS_LABEL,
  CUTI_JENIS_OPTIONS,
  CutiConfig,
  CutiJenisId,
  CutiKeputusan,
  CutiMeta,
  CustomTemplate,
  DEFAULT_CUTI_CONFIG,
  DEFAULT_CUTI_PEJABAT,
  DEFAULT_TTD_CONFIG,
  DUMAS_JENIS_LABEL,
  DumasMeta,
  HARI_INDO,
  IncomingLetter,
  IzinKeluarMeta,
  KESALAHAN_IJAZAH_JENIS_LABEL,
  KODE_KATEGORI_DEFAULT,
  KesalahanIjazahMeta,
  KesalahanIjazahRow,
  PERBAIKAN_IDENTITAS_JENIS_LABEL,
  PerbaikanIdentitasMeta,
  PerbaikanIdentitasRow,
  LEGALISASI_MEKANISME_OPTIONS,
  LetterRequest,
  LetterShare,
  DATA_URL_CHUNK_SIZE,
  MAX_DATA_URL_CHARS,
  MAX_TOTAL_DATA_URL_CHARS,
  MUTASI_MASUK_KATEGORI,
  RiwayatDisposisiEntry,
  RiwayatEntry,
  SURAT_TUGAS_JENIS_LABEL,
  SURAT_TUGAS_TANPA_DASAR_JENIS_LABEL,
  SavedLembarDisposisi,
  SuratTugasMeta,
  SuratTugasPegawaiRow,
  SignatoryKey,
  StaffRole,
  STATUS_DISPOSISI_LOMBA,
  STATUS_DITERUSKAN_GURU_WA,
  STATUS_DITERUSKAN_LANGSUNG_WA,
  STATUS_MENUNGGU_PENERUSAN_ADMIN,
  TrackingHistoryEntry,
  TrackingKategori,
  TtdConfig,
} from '../types';

export function emailToStaffId(email: string): string {
  return String(email || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_');
}

export function getProfileInitials(name: string): string {
  const cleaned = String(name || '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim();
  if (!cleaned) return 'U';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function isValidEntityId(id: string): boolean {
  return typeof id === 'string' && id.length >= 2 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

export function escapeHtml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function truncate(str: unknown, maxLen: number): string {
  return String(str ?? '').trim().slice(0, maxLen);
}

export function dataUrlSizeOk(dataUrl: string): boolean {
  return typeof dataUrl === 'string' && dataUrl.length <= MAX_DATA_URL_CHARS;
}

export function splitDataUrlForFirestore(dataUrl: string): {
  head: string;
  tail: string;
  chunks: 0 | 1;
} {
  const value = typeof dataUrl === 'string' ? dataUrl : '';
  if (!value || value.length <= DATA_URL_CHUNK_SIZE) {
    return { head: value, tail: '', chunks: 0 };
  }
  if (value.length > MAX_TOTAL_DATA_URL_CHARS) {
    throw new Error(
      'Ukuran file melebihi batas penyimpanan maksimal 1 MB. Gunakan PDF hasil simpan atau scan (bukan foto kamera langsung).'
    );
  }
  return {
    head: value.slice(0, DATA_URL_CHUNK_SIZE),
    tail: value.slice(DATA_URL_CHUNK_SIZE),
    chunks: 1,
  };
}

export function mergeDataUrlChunks(head: string, tail?: string | null): string {
  return `${head || ''}${tail || ''}`;
}

export function getTanggalHariIniIndo(now: Date = new Date()): string {
  return `${now.getDate()} ${BULAN_INDO[now.getMonth()]} ${now.getFullYear()}`;
}

export function composeTtl(tempat: string, isoDate: string): string {
  const place = String(tempat || '').trim().replace(/,+$/, '');
  const formattedDate = formatIsoDateToIndo(isoDate);
  if (place && formattedDate) return `${place}, ${formattedDate}`;
  return place || formattedDate;
}

export function getTanggalJamSekarangIndo(
  now: Date = new Date(),
  timeZone = 'Asia/Makassar'
): string {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(now);
    const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
    const day = Number(get('day'));
    const monthIdx = Number(get('month')) - 1;
    const year = get('year');
    let hour = get('hour');
    if (hour === '24') hour = '00';
    const minute = get('minute');
    if (day && monthIdx >= 0 && monthIdx < 12 && year && hour && minute) {
      const tzLabel = timeZone === 'Asia/Makassar' ? ' WITA' : '';
      return `${day} ${BULAN_INDO[monthIdx]} ${year}, ${hour}.${minute}${tzLabel}`;
    }
  } catch {
    // Fallback to local clock if Intl timeZone is unavailable
  }
  const jam = String(now.getHours()).padStart(2, '0');
  const menit = String(now.getMinutes()).padStart(2, '0');
  return `${getTanggalHariIniIndo(now)}, ${jam}.${menit}`;
}

function resolveTimestampDate(raw: unknown): Date | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return new Date(raw);
  }
  if (raw && typeof raw === 'object') {
    const maybeTs = raw as { toDate?: () => Date; seconds?: number };
    if (typeof maybeTs.toDate === 'function') {
      const d = maybeTs.toDate();
      return Number.isNaN(d.getTime()) ? null : d;
    }
    if (typeof maybeTs.seconds === 'number' && Number.isFinite(maybeTs.seconds)) {
      return new Date(maybeTs.seconds * 1000);
    }
  }
  return null;
}

export function formatTrackingTimestamp(
  label?: string,
  primaryTs?: unknown,
  fallbackTs?: unknown
): string {
  const clean = String(label || '').trim();
  if (/\d{1,2}[.:]\d{2}/.test(clean)) return clean;
  const date = resolveTimestampDate(primaryTs) || resolveTimestampDate(fallbackTs);
  if (date) return getTanggalJamSekarangIndo(date);
  return clean || '-';
}

export function isRequestDone(status: string): boolean {
  return (
    status === 'Telah di TTD' ||
    status === 'Selesai / Sudah Dicetak' ||
    status === 'Telah Dilegalisasi'
  );
}

export function isRequestEffectivelyDone(
  req: Pick<LetterRequest, 'jenis' | 'status' | 'hasilSuratData'>
): boolean {
  if (isRequestDone(req.status)) return true;
  return isDownloadableKeluarJenis(req.jenis) && Boolean(req.hasilSuratData);
}

export function isKurirPengambilan(mekanisme?: string): boolean {
  const s = String(mekanisme || '').toLowerCase();
  return s.includes('kurir') || s.includes('ekspedisi') || s.includes('dikirimkan');
}

export function parseLegalisasiMeta(source?: {
  jenis?: string;
  jumlahRangkap?: string;
  mekanismePengambilan?: string;
  keperluan?: string;
  tahapRiwayat?: TrackingHistoryEntry[];
}): {
  jumlahRangkap: string;
  mekanismePengambilan: string;
  isKurir: boolean;
  isAkreditasi?: boolean;
} {
  let jumlahRaw = String(source?.jumlahRangkap || '').trim();
  let mekanismeRaw = String(source?.mekanismePengambilan || '').trim();
  const keperluan = String(source?.keperluan || '');

  if (!jumlahRaw && keperluan) {
    const m = keperluan.match(/jumlah\s*:\s*(\d+)/i);
    if (m?.[1]) jumlahRaw = m[1];
  }
  if (!jumlahRaw && Array.isArray(source?.tahapRiwayat)) {
    for (const h of source.tahapRiwayat) {
      const m = String(h?.label || '').match(/sebanyak\s+(\d+)\s+rangkap/i);
      if (m?.[1]) {
        jumlahRaw = m[1];
        break;
      }
    }
  }
  const jumlahDigits = jumlahRaw.replace(/\D/g, '');
  const jumlahRangkap = jumlahDigits || '1';

  if (!mekanismeRaw && keperluan) {
    const m = keperluan.match(/pengambilan\s*:\s*([^—|\n]+)/i);
    if (m?.[1]) mekanismeRaw = m[1].trim();
  }
  if (!mekanismeRaw && Array.isArray(source?.tahapRiwayat)) {
    for (const h of source.tahapRiwayat) {
      const m = String(h?.label || '').match(/\(Pengambilan:\s*([^)]+)\)/i);
      if (m?.[1]) {
        mekanismeRaw = m[1].trim();
        break;
      }
    }
  }
  const isKurir = isKurirPengambilan(mekanismeRaw) || (!mekanismeRaw && isKurirPengambilan(keperluan));
  const mekanismePengambilan = isKurir
    ? LEGALISASI_MEKANISME_OPTIONS[1]
    : LEGALISASI_MEKANISME_OPTIONS[0];
  const isAkreditasi = /akreditasi/i.test(String(source?.jenis || ''));

  return isAkreditasi
    ? { jumlahRangkap, mekanismePengambilan, isKurir, isAkreditasi: true }
    : { jumlahRangkap, mekanismePengambilan, isKurir };
}

export function getLegalisasiStageText(
  tahap: 1 | 2 | 3 | 4,
  meta: {
    jumlahRangkap: string;
    mekanismePengambilan: string;
    isKurir: boolean;
    isAkreditasi?: boolean;
  }
): string {
  const jumlah = meta.jumlahRangkap || '1';
  if (tahap === 1) {
    if (meta.isAkreditasi) {
      return `Pemohon telah mengajukan legalisasi sertifikat akreditasi sebanyak ${jumlah} rangkap (Pengambilan: ${meta.mekanismePengambilan})`;
    }
    return `Pemohon telah mengajukan permohonan legalisasi ijazah/rapor sebanyak ${jumlah} rangkap (Pengambilan: ${meta.mekanismePengambilan})`;
  }
  if (tahap === 2) {
    if (meta.isAkreditasi) {
      return `Berkas permohonan legalisasi sertifikat akreditasi sedang diverifikasi dan dibubuhi cap sebanyak ${jumlah} rangkap oleh admin PTSP`;
    }
    return `Berkas sedang diverifikasi kesesuaiannya dengan dokumen asli dan dibubuhi cap legalisasi sebanyak ${jumlah} rangkap oleh admin PTSP`;
  }
  if (tahap === 3) {
    return 'Dokumen telah diverifikasi dan sedang menunggu pengesahan (tanda tangan Kepala Madrasah)';
  }
  return meta.isKurir
    ? 'Dokumen telah ditandatangani, resmi dilegalisasi, dan diserahkan ke pihak kurir/ekspedisi'
    : 'Dokumen telah ditandatangani, resmi dilegalisasi, dan siap diambil di loket PTSP';
}

export function getLegalisasiCatatanPublik(
  tahap: 1 | 2 | 3 | 4,
  meta: {
    jumlahRangkap: string;
    mekanismePengambilan: string;
    isKurir: boolean;
    isAkreditasi?: boolean;
  }
): string {
  const jumlah = meta.jumlahRangkap || '1';
  if (tahap === 2 && !meta.isKurir) {
    return meta.isAkreditasi
      ? 'Pengambilan hasil legalisasi sertifikat akreditasi dilakukan di loket PTSP MAN 2 Kota Makassar sesuai jadwal konfirmasi petugas.'
      : 'Silakan membawa ijazah/rapor asli beserta fotokopi ke loket PTSP MAN 2 Kota Makassar untuk verifikasi fisik.';
  }
  if (tahap === 4) {
    return meta.isKurir
      ? `Dokumen legalisasi (${jumlah} rangkap) telah selesai disahkan dan dikirimkan ke alamat tujuan melalui kurir/ekspedisi. Bukti pengiriman dapat dilihat pada Tahap 4 linimasa.`
      : `Dokumen legalisasi (${jumlah} rangkap) telah selesai disahkan dan dapat diambil di loket PTSP MAN 2 Kota Makassar pada jam pelayanan.`;
  }
  return '';
}

export function getTrackingStageNumber(status: string, kategori?: TrackingKategori): 1 | 2 | 3 | 4 {
  const s = String(status || '').toLowerCase();
  if (kategori === 'LEGALISIR') {
    if (
      s.includes('ditolak') ||
      s.includes('telah dilegalisasi') ||
      s.includes('resmi dilegalisasi') ||
      s.includes('selesai') ||
      s.includes('telah ditandatangani') ||
      s.includes('telah di ttd')
    ) {
      return 4;
    }
    if (
      s.includes('menunggu pengesahan') ||
      s.includes('proses pengesahan') ||
      s.includes('tanda tangan kepala')
    ) {
      return 3;
    }
    if (
      s.includes('sedang diverifikasi') ||
      s.includes('verifikasi & stempel') ||
      s.includes('dibubuhi cap') ||
      s.includes('sedang diproses') ||
      s.includes('diproses oleh admin')
    ) {
      return 2;
    }
    if (
      s.includes('menunggu verifikasi') ||
      s.includes('menunggu diproses') ||
      s.includes('permohonan dikirim') ||
      s.includes('pemohon telah mengajukan') ||
      s.includes('pemohon telah mengirimkan') ||
      s.includes('diterima oleh admin')
    ) {
      return 1;
    }
    return 2;
  }

  if (kategori === 'KELUAR') {
    if (
      s.includes('ditolak') ||
      s.includes('telah ditandatangani') ||
      s.includes('telah di ttd') ||
      s.includes('selesai')
    ) {
      return 4;
    }
    if (
      s.includes('sudah dicetak') ||
      s.includes('telah dicetak') ||
      s.includes('telah di cetak') ||
      s.includes('menunggu tanda tangan') ||
      s.includes('menunggu ttd') ||
      s.includes('ttd basah') ||
      s.includes('ttd digital')
    ) {
      return 3;
    }
    if (s.includes('sedang diproses') || s.includes('diproses oleh admin')) return 2;
    if (
      s.includes('menunggu') ||
      s.includes('pemohon telah mengajukan') ||
      s.includes('pemohon telah mengirimkan') ||
      s.includes('diterima oleh admin')
    ) {
      return 1;
    }
    return 2;
  }

  if (
    s.includes('ditolak') ||
    s.includes('selesai') ||
    s.includes('telah ditandatangani') ||
    s.includes('telah di ttd')
  ) {
    return 3;
  }
  if (
    s.includes('menunggu tanda tangan') ||
    s.includes('menunggu ttd') ||
    s.includes('telah di cetak') ||
    s.includes('telah dicetak') ||
    s.includes('sudah dicetak') ||
    s.includes('ttd basah') ||
    s.includes('ttd digital')
  ) {
    return 2;
  }
  if (
    s.includes('menunggu') ||
    s.includes('pemohon telah mengajukan') ||
    s.includes('pemohon telah mengirimkan') ||
    s.includes('diterima oleh admin')
  ) {
    return 1;
  }
  return 2;
}

export function formatCompactTrackingTime(raw?: string): { datePart: string; timePart: string } | null {
  const clean = String(raw || '').trim();
  if (!clean) return null;
  const parts = clean.split(',').map((p) => p.trim());
  const dateRaw = parts[0] || '';
  const timePart = parts[1] || '';
  const shortMonth = dateRaw
    .replace('Januari', 'Jan')
    .replace('Februari', 'Feb')
    .replace('Maret', 'Mar')
    .replace('April', 'Apr')
    .replace('Agustus', 'Agu')
    .replace('September', 'Sep')
    .replace('Oktober', 'Okt')
    .replace('November', 'Nov')
    .replace('Desember', 'Des');
  return { datePart: shortMonth, timePart };
}

export function computeNextTrackingStages(params: {
  existing?: {
    tahap1At?: string;
    tahap2At?: string;
    tahap3At?: string;
    tahap4At?: string;
    tahapRiwayat?: TrackingHistoryEntry[];
    tanggalPengajuan?: string;
    createdAt?: unknown;
    timestamp?: number;
  } | null;
  status: string;
  waktu: string;
  initialLabel?: string;
  kategori?: TrackingKategori;
}): {
  tahap1At: string;
  tahap2At: string;
  tahap3At: string;
  tahap4At: string;
  tahapRiwayat: TrackingHistoryEntry[];
} {
  const ex = params.existing || null;
  const nextStep = getTrackingStageNumber(params.status, params.kategori);
  const isFourStage = params.kategori === 'KELUAR' || params.kategori === 'LEGALISIR';
  const waktu = truncate(params.waktu, 40);
  const cleanStatus = truncate(params.status, 140) || 'Pembaruan Status';

  // Preserve stage 1 timestamp once recorded; fallback cleanly for legacy records
  const legacyStep1 = ex
    ? formatTrackingTimestamp(ex.tanggalPengajuan, ex.createdAt, ex.timestamp)
    : waktu;
  const tahap1At = truncate(ex?.tahap1At || legacyStep1 || waktu, 40);

  // Record stage 2 only when actually entering stage 2
  let tahap2At = truncate(ex?.tahap2At || '', 40);
  if (nextStep === 2) {
    tahap2At = tahap2At || waktu;
  } else if (nextStep < 2) {
    tahap2At = '';
  }

  // Record stage 3 (printed/waiting-TTD for KELUAR, or completion/rejection for 3-stage flows)
  let tahap3At = truncate(ex?.tahap3At || '', 40);
  if (nextStep === 3) {
    tahap3At = isFourStage ? tahap3At || waktu : waktu;
  } else if (nextStep < 3) {
    tahap3At = '';
  }

  // Record stage 4 completion timestamp for 4-stage KELUAR flow
  let tahap4At = truncate(ex?.tahap4At || '', 40);
  if (isFourStage) {
    if (nextStep === 4) {
      tahap4At = waktu;
    } else {
      tahap4At = '';
    }
  } else {
    tahap4At = '';
  }

  const baseHistory: TrackingHistoryEntry[] = Array.isArray(ex?.tahapRiwayat)
    ? ex.tahapRiwayat
        .filter(
          (h) =>
            h &&
            (h.tahap === 1 || h.tahap === 2 || h.tahap === 3 || h.tahap === 4) &&
            h.label &&
            h.waktu
        )
        .map((h) => ({
          tahap: h.tahap,
          label: truncate(h.label, 140),
          waktu: truncate(h.waktu, 40),
        }))
    : [];

  if (baseHistory.length === 0) {
    baseHistory.push({
      tahap: 1,
      label: truncate(params.initialLabel || 'Diterima (Masuk antrean TU)', 140),
      waktu: tahap1At,
    });
  }

  const last = baseHistory[baseHistory.length - 1];
  const isDuplicateSameState = last && last.tahap === nextStep && last.label === cleanStatus;
  if (!isDuplicateSameState) {
    baseHistory.push({ tahap: nextStep, label: cleanStatus, waktu });
  }

  return {
    tahap1At,
    tahap2At,
    tahap3At,
    tahap4At,
    tahapRiwayat: baseHistory.slice(-20),
  };
}

export function getKodeBulanTahunSekarang(now: Date = new Date()): string {
  const bln = String(now.getMonth() + 1).padStart(2, '0');
  return `${bln}/${now.getFullYear()}`;
}

export function parseIsoDateLocal(isoStr: string): Date | null {
  if (!isoStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) return null;
  const [y, m, d] = isoStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatIsoDateToIndo(isoStr: string): string {
  const dt = parseIsoDateLocal(isoStr);
  if (!dt) return '';
  return `${dt.getDate()} ${BULAN_INDO[dt.getMonth()]} ${dt.getFullYear()}`;
}

export function getNamaHariFromIso(isoStr: string): string {
  const dt = parseIsoDateLocal(isoStr);
  if (!dt) return '';
  return HARI_INDO[dt.getDay()];
}

export function composeHariTanggalRange(
  tglMulai: string,
  hariMulaiSel: string,
  tglSelesai: string,
  hariSelesaiSel: string
): string {
  if (!tglMulai) return '';
  const hMulai = hariMulaiSel && hariMulaiSel !== 'AUTO' ? hariMulaiSel : getNamaHariFromIso(tglMulai);
  const tMulaiIndo = formatIsoDateToIndo(tglMulai);
  if (!tMulaiIndo) return '';
  if (!tglSelesai || tglSelesai === tglMulai) {
    return `${hMulai}, ${tMulaiIndo}`;
  }
  const hSelesai =
    hariSelesaiSel && hariSelesaiSel !== 'AUTO' ? hariSelesaiSel : getNamaHariFromIso(tglSelesai);
  const tSelesaiIndo = formatIsoDateToIndo(tglSelesai);
  return `${hMulai} s.d. ${hSelesai}, ${tMulaiIndo} s.d. ${tSelesaiIndo}`;
}

export function composeTanggalRangeNoDay(tglMulai: string, tglSelesai: string): string {
  if (!tglMulai) return '';
  const tMulaiIndo = formatIsoDateToIndo(tglMulai);
  if (!tMulaiIndo) return '';
  if (!tglSelesai || tglSelesai === tglMulai) {
    return tMulaiIndo;
  }
  const tSelesaiIndo = formatIsoDateToIndo(tglSelesai);
  return tSelesaiIndo ? `${tMulaiIndo} s.d. ${tSelesaiIndo}` : tMulaiIndo;
}

export function formatWhatsAppUrl(rawPhone: string, message = ''): string {
  let digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '#';
  if (digits.startsWith('0')) digits = '62' + digits.slice(1);
  else if (!digits.startsWith('62')) digits = '62' + digits;
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${digits}${query}`;
}

export type PublicServiceCode = 'SRT' | 'MSK' | 'LGL' | 'MTS';

export function getRegDateKey(
  now: Date = new Date(),
  timeZone = 'Asia/Makassar'
): string {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
    const year = get('year');
    const month = get('month');
    const day = get('day');
    if (/^\d{4}$/.test(year) && /^\d{2}$/.test(month) && /^\d{2}$/.test(day)) {
      return `${year.slice(-2)}${month}${day}`;
    }
  } catch {
    // Fallback to local clock if Intl timeZone is unavailable
  }
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

export function getDailyCounterDocId(prefix: PublicServiceCode, dateKey: string): string {
  return `${prefix}_${dateKey}`;
}

export function formatSequentialRegCode(
  prefix: PublicServiceCode,
  dateKey: string,
  seqNumber: number
): string {
  const safeSeq = Math.max(1, Math.floor(Number.isFinite(seqNumber) ? seqNumber : 1));
  const padded = String(safeSeq).padStart(3, '0');
  return `${prefix}-${dateKey}-${padded}`;
}

export function generatePublicRegCode(
  prefix: PublicServiceCode,
  now: Date = new Date(),
  seqNumber = 1,
  timeZone = 'Asia/Makassar'
): string {
  const dateKey = getRegDateKey(now, timeZone);
  return formatSequentialRegCode(prefix, dateKey, seqNumber);
}

/**
 * Formats a registration code for compact display in Rekapan Surat Masuk,
 * removing the 6-digit YYMMDD date segment (e.g. `MSK-261230-001` -> `MSK-001`).
 */
export function formatCompactIncomingNoReg(code: string | null | undefined): string {
  const raw = String(code || '').trim();
  if (!raw) return '';
  return raw.replace(/^([A-Z]+)-\d{6}-(.+)$/i, '$1-$2');
}

export function getWaLast4(rawPhone: string): string {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  if (digits.length < 4) return '';
  return digits.slice(-4);
}

export function normalizeTrackingCode(rawKode: string): string {
  const kode = String(rawKode || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return kode.length >= 3 ? kode : '';
}

export function buildTrackingKey(rawKode: string, rawWaOrLast4: string): string {
  const kode = normalizeTrackingCode(rawKode);
  const last4 = getWaLast4(rawWaOrLast4);
  if (!kode || last4.length !== 4) return '';
  return `${kode}__${last4}`;
}

export function maskApplicantName(rawName: string): string {
  const parts = String(rawName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return 'P***';
  return parts
    .slice(0, 3)
    .map((word) => {
      const first = word.charAt(0).toUpperCase();
      return word.length <= 1 ? `${first}*` : `${first}***`;
    })
    .join(' ')
    .slice(0, 60);
}

export function getKodeKategoriPrefix(kode: string): string {
  const k = String(kode || '').trim();
  const prefix = k.split('.')[0];
  if (Object.prototype.hasOwnProperty.call(KODE_KATEGORI_DEFAULT, prefix)) return prefix;
  return 'PP';
}

export function getDefaultKodeForJenis(jenis: string, customTpl?: CustomTemplate | null): string {
  if (customTpl && customTpl.kode) return customTpl.kode;
  if (jenis === 'Surat Keterangan Telah Melakukan Penelitian') return 'TL.01.1';
  if (jenis === 'Surat Keterangan Telah Melakukan PPL') return 'TL.01.1';
  if (
    jenis === 'Surat Rekomendasi' ||
    jenis === 'Surat Rekomendasi Lomba Murid' ||
    jenis === 'Surat Rekomendasi Lomba Siswa' ||
    jenis === 'Surat Izin Mengikuti Lomba atau Kegiatan' ||
    jenis === 'Surat Izin Mengikuti Lomba / Kegiatan Murid' ||
    jenis === 'Surat Izin Mengikuti Lomba / Kegiatan Siswa'
  ) {
    return 'HM.01';
  }
  if (jenis === 'Surat Balasan Kegiatan') return 'HM.01';
  if (isKesalahanIjazahJenis(jenis)) return 'PP.006';
  if (isSuratTugasJenis(jenis)) return 'KP.01.2';
  return 'PP.00.6';
}

export function getNextReqUrut(requests: Pick<LetterRequest, 'noUrut'>[]): string {
  let maxUrut = 0;
  for (const r of requests) {
    const n = parseInt(r.noUrut, 10);
    if (!Number.isNaN(n) && n > maxUrut) maxUrut = n;
  }
  return String(maxUrut + 1).padStart(3, '0');
}

export function formatNomorSuratLengkap(
  req: Pick<LetterRequest, 'noUrut' | 'kodeKlasifikasi' | 'bulanTahun'>
): string {
  const urut = String(req.noUrut || '001').padStart(3, '0');
  const kode = String(req.kodeKlasifikasi || 'PP.00.6').trim() || 'PP.00.6';
  const blnThn = String(req.bulanTahun || getKodeBulanTahunSekarang()).trim();
  return `B-${urut}/Ma.21.12.02/${kode}/${blnThn}`;
}

export function formatNomorLegalisasi(
  req: Pick<LetterRequest, 'noUrut' | 'bulanTahun'>
): string {
  const digits = String(req.noUrut || '').replace(/\D/g, '');
  const urut = (digits || '001').padStart(3, '0');
  const blnThn = String(req.bulanTahun || getKodeBulanTahunSekarang()).trim();
  return `LEG.${urut}/MA/${blnThn}`;
}

export function getLatestLegalisasiRequest(
  requests: Pick<LetterRequest, 'jenis' | 'noUrut' | 'kodeKlasifikasi' | 'bulanTahun'>[]
): Pick<LetterRequest, 'jenis' | 'noUrut' | 'kodeKlasifikasi' | 'bulanTahun'> | null {
  let best: Pick<LetterRequest, 'jenis' | 'noUrut' | 'kodeKlasifikasi' | 'bulanTahun'> | null = null;
  let bestNum = -1;
  for (const r of requests) {
    if (!isLegalisasiJenis(r.jenis)) continue;
    if (r.kodeKlasifikasi !== 'LEGALISASI') continue;
    const digits = String(r.noUrut || '').replace(/\D/g, '');
    if (!digits) continue;
    const num = parseInt(digits, 10);
    if (!Number.isNaN(num) && num > bestNum) {
      bestNum = num;
      best = r;
    }
  }
  return best;
}

export function normalizeTtdConfig(raw?: Partial<TtdConfig> | null): TtdConfig {
  const src = raw && typeof raw === 'object' ? raw : {};
  const pick = (key: Exclude<keyof TtdConfig, 'updatedAt'>) => {
    const v = String(src[key] ?? '').trim();
    return v || String(DEFAULT_TTD_CONFIG[key] ?? '').trim();
  };
  const pickOpt = (key: Exclude<keyof TtdConfig, 'updatedAt'>) => {
    const v = String(src[key] ?? '').trim();
    return v || String(DEFAULT_TTD_CONFIG[key] ?? '').trim();
  };
  return {
    kepalaNama: pick('kepalaNama'),
    kepalaNip: pick('kepalaNip'),
    kepalaPangkat: pick('kepalaPangkat'),
    kepalaJabatan: pick('kepalaJabatan'),
    ttdKepala: pick('ttdKepala'),
    ttdHumas: pick('ttdHumas'),
    ttdKesiswaan: pick('ttdKesiswaan'),
    ttdKurikulum: pick('ttdKurikulum'),
    ttdSarpras: pick('ttdSarpras'),
    humasNama: pickOpt('humasNama'),
    humasNip: pickOpt('humasNip'),
    humasPangkat: pickOpt('humasPangkat'),
    humasJabatan: pickOpt('humasJabatan'),
    kesiswaanNama: pickOpt('kesiswaanNama'),
    kesiswaanNip: pickOpt('kesiswaanNip'),
    kesiswaanPangkat: pickOpt('kesiswaanPangkat'),
    kesiswaanJabatan: pickOpt('kesiswaanJabatan'),
    kurikulumNama: pickOpt('kurikulumNama'),
    kurikulumNip: pickOpt('kurikulumNip'),
    kurikulumPangkat: pickOpt('kurikulumPangkat'),
    kurikulumJabatan: pickOpt('kurikulumJabatan'),
    sarprasNama: pickOpt('sarprasNama'),
    sarprasNip: pickOpt('sarprasNip'),
    sarprasPangkat: pickOpt('sarprasPangkat'),
    sarprasJabatan: pickOpt('sarprasJabatan'),
  };
}

export function stripAcademicTitles(name: string): string {
  let clean = String(name || '').trim();
  if (!clean) return '';
  // Remove trailing academic titles after comma (e.g., ", S.Ag., M.Pd.")
  clean = clean.replace(/,.*$/, '').trim();
  // Remove common leading academic titles while preserving H. / Hj.
  let prev = '';
  while (prev !== clean) {
    prev = clean;
    clean = clean.replace(/^(?:Prof\.|Dr\.|Drs\.|Dra\.|Ir\.)\s+/i, '').trim();
  }
  return clean;
}

export function getPejabatKepalaConfig(ttdConfig?: Partial<TtdConfig> | null) {
  const cfg = normalizeTtdConfig(ttdConfig);
  return {
    nama: cfg.kepalaNama,
    nip: cfg.kepalaNip,
    pangkat: cfg.kepalaPangkat,
    jabatan: cfg.kepalaJabatan,
  };
}

export function getPejabatConfigForSignatory(
  roleKey: SignatoryKey = 'kepala',
  ttdConfig?: Partial<TtdConfig> | null
) {
  const cfg = normalizeTtdConfig(ttdConfig);
  if (roleKey === 'kepala') {
    return getPejabatKepalaConfig(cfg);
  }
  const map: Record<Exclude<SignatoryKey, 'kepala'>, { nama: string; nip: string; pangkat: string; jabatan: string }> = {
    humas: {
      nama: cfg.humasNama || cfg.ttdHumas || '-',
      nip: cfg.humasNip || '',
      pangkat: cfg.humasPangkat || '',
      jabatan: cfg.humasJabatan || 'Wakamad Bidang Humas MAN 2 Kota Makassar',
    },
    kesiswaan: {
      nama: cfg.kesiswaanNama || cfg.ttdKesiswaan || '-',
      nip: cfg.kesiswaanNip || '',
      pangkat: cfg.kesiswaanPangkat || '',
      jabatan: cfg.kesiswaanJabatan || 'Wakamad Bidang Kesiswaan MAN 2 Kota Makassar',
    },
    kurikulum: {
      nama: cfg.kurikulumNama || cfg.ttdKurikulum || '-',
      nip: cfg.kurikulumNip || '',
      pangkat: cfg.kurikulumPangkat || '',
      jabatan: cfg.kurikulumJabatan || 'Wakamad Bidang Akademik MAN 2 Kota Makassar',
    },
    sarpras: {
      nama: cfg.sarprasNama || cfg.ttdSarpras || '-',
      nip: cfg.sarprasNip || '',
      pangkat: cfg.sarprasPangkat || '',
      jabatan: cfg.sarprasJabatan || 'Wakamad Bidang Sarpras MAN 2 Kota Makassar',
    },
  };
  return map[roleKey] || getPejabatKepalaConfig(cfg);
}

export const LAMPIRAN_NAME_THRESHOLD = 5;

export const LAMPIRAN_INTRO_TEXT = {
  rekomendasi:
    'Dengan ini memberikan rekomendasi kepada murid yang namanya tercantum pada lampiran surat ini:',
  izinLomba:
    'Dengan ini memberikan izin kepada murid yang namanya tercantum pada lampiran surat ini:',
  suratTugas:
    'Dengan ini menugaskan kepada guru/pegawai yang namanya tercantum pada lampiran surat ini:',
} as const;

export function getLampiranTitleForJenis(jenis: string): string {
  const s = String(jenis || '').trim().toLowerCase();
  if (s.includes('rekomendasi')) return 'Surat Rekomendasi';
  if (s.includes('izin mengikuti lomba') || s.includes('izin lomba')) return 'Surat Izin';
  if (s.includes('surat tugas')) return 'Surat Tugas';
  if (s.includes('ppl')) return 'Surat Keterangan PPL';
  return String(jenis || 'Surat').trim();
}

export function getSignatoryInfo(roleKey: SignatoryKey, ttdConfig?: Partial<TtdConfig> | null) {
  const cfg = normalizeTtdConfig(ttdConfig);
  const kepalaTtdClean = stripAcademicTitles(cfg.ttdKepala || cfg.kepalaNama);
  const map: Record<SignatoryKey, { jabatanAtas: string; jabatanBaris1: string; nama: string; nip: string }> = {
    kepala: {
      jabatanAtas: 'Kepala,',
      jabatanBaris1: 'Kepala,',
      nama: kepalaTtdClean || cfg.ttdKepala,
      nip: '',
    },
    humas: {
      jabatanAtas: 'a.n. Kepala',
      jabatanBaris1: 'Wakamad Bidang Humas,',
      nama: cfg.ttdHumas || stripAcademicTitles(cfg.humasNama || ''),
      nip: '',
    },
    kesiswaan: {
      jabatanAtas: 'a.n. Kepala',
      jabatanBaris1: 'Wakamad Bidang Kesiswaan,',
      nama: cfg.ttdKesiswaan || stripAcademicTitles(cfg.kesiswaanNama || ''),
      nip: '',
    },
    kurikulum: {
      jabatanAtas: 'a.n. Kepala',
      jabatanBaris1: 'Wakamad Bidang Akademik,',
      nama: cfg.ttdKurikulum || stripAcademicTitles(cfg.kurikulumNama || ''),
      nip: '',
    },
    sarpras: {
      jabatanAtas: 'a.n. Kepala',
      jabatanBaris1: 'Wakamad Bidang Sarpras,',
      nama: cfg.ttdSarpras || stripAcademicTitles(cfg.sarprasNama || ''),
      nip: '',
    },
  };
  return map[roleKey] || map.kepala;
}

export function hasAtasanAcc(letter: Pick<IncomingLetter, 'keputusanStatus'>): boolean {
  return letter.keputusanStatus === 'DISETUJUI';
}

export function hasAdminBalasSelesai(letter: Pick<IncomingLetter, 'balasanAdminPesan'>): boolean {
  return Boolean(letter.balasanAdminPesan && /selesai/i.test(letter.balasanAdminPesan));
}

export function isLegalisasiJenis(jenis: string): boolean {
  const s = String(jenis || '').trim().toLowerCase();
  return s === 'legalisir ijazah' || s.startsWith('legalisasi');
}

export function isCutiJenis(jenis: string): boolean {
  const s = String(jenis || '').trim().toLowerCase();
  return s === CUTI_JENIS_LABEL.toLowerCase() || s.includes('pengajuan cuti') || s === 'cuti';
}

export function isDumasJenis(jenis: string): boolean {
  const s = String(jenis || '').trim().toLowerCase();
  return (
    s === DUMAS_JENIS_LABEL.toLowerCase() ||
    s.includes('dumas') ||
    s.includes('aduan masyarakat') ||
    s.includes('pengaduan masyarakat')
  );
}

export const IZIN_KELUAR_META_PREFIX = 'IZINKELUARMETA:';

export function isIzinKeluarJenis(jenis?: string | null): boolean {
  const s = String(jenis || '').trim().toLowerCase();
  return (
    s === 'surat izin keluar madrasah' ||
    s === 'surat izin keluar madrasah murid' ||
    s === 'surat izin keluar madrasah siswa' ||
    s === 'surat keterangan izin meninggalkan kelas/madrasah' ||
    s.includes('izin meninggalkan kelas') ||
    s.includes('izin keluar madrasah')
  );
}

export function formatSlashDateIndo(raw?: string | null): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    return `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  return s;
}

export function encodeIzinKeluarMeta(meta: IzinKeluarMeta): string {
  const payload: IzinKeluarMeta = {
    transport: truncate(meta.transport, 100),
    atasPermintaan: truncate(meta.atasPermintaan, 100),
    tanggalSurat: truncate(formatSlashDateIndo(meta.tanggalSurat), 40),
    waliKelas: truncate(meta.waliKelas || '', 100),
    guruMapel: truncate(meta.guruMapel || '', 100),
    mataPelajaran: truncate(meta.mataPelajaran || '', 80),
  };
  return `${IZIN_KELUAR_META_PREFIX}${JSON.stringify(payload)}`;
}

export function parseIzinKeluarMeta(source?: Partial<LetterRequest> | null): IzinKeluarMeta {
  const raw = String(source?.siswaRekomendasi || '').trim();
  let parsed: Partial<IzinKeluarMeta> = {};
  if (raw.startsWith(IZIN_KELUAR_META_PREFIX)) {
    try {
      const obj = JSON.parse(raw.slice(IZIN_KELUAR_META_PREFIX.length));
      if (obj && typeof obj === 'object') parsed = obj;
    } catch {
      parsed = {};
    }
  }
  return {
    transport: String(parsed.transport || '').trim(),
    atasPermintaan: String(parsed.atasPermintaan || '').trim(),
    tanggalSurat: formatSlashDateIndo(
      String(parsed.tanggalSurat || source?.izinHariTanggal || '').trim()
    ),
    waliKelas: String(parsed.waliKelas || '').trim(),
    guruMapel: String(parsed.guruMapel || '').trim(),
    mataPelajaran: String(parsed.mataPelajaran || '').trim(),
  };
}

export function buildIzinKeluarContentData(req: LetterRequest) {
  const meta = parseIzinKeluarMeta(req);
  const jamRaw = String(req.jamKeluar || '').trim();
  const jamKeluar = jamRaw
    ? `${jamRaw}${req.jamKembali ? ` s.d. ${String(req.jamKembali).trim()}` : ''}`
    : '';
  return {
    judul: 'SURAT KETERANGAN IZIN MENINGGALKAN KELAS/MADRASAH',
    subheading: 'Bahwa siswa',
    rows: [
      ['Nama', String(req.nama || '').trim()],
      ['NIS', String(req.identitas || '').trim()],
      ['Kelas/ Jurusan', String(req.kelas || '').trim()],
      ['Keperluan', String(req.keperluan || '').trim()],
      ['Transport', meta.transport],
      ['Jam Keluar', jamKeluar],
      ['Atas Permintaan', meta.atasPermintaan],
    ] as Array<[string, string]>,
    penutup: 'Benar telah diizinkan pulang/ keluar.',
    tanggalSurat: meta.tanggalSurat,
    waliKelas: meta.waliKelas || '',
    guruMapel: meta.guruMapel || '',
    mataPelajaran: meta.mataPelajaran || '',
    pemintaIzin: String(req.nama || '').trim(),
  };
}

export function isDownloadableKeluarJenis(jenis: string): boolean {
  const s = String(jenis || '').trim().toLowerCase();
  if (!s) return false;
  if (isLegalisasiJenis(s)) return false;
  if (isCutiJenis(s)) return false;
  if (isDumasJenis(s)) return false;
  if (/telah\s+melakukan\s+penelitian/.test(s)) return false;
  if (/telah\s+melakukan\s+ppl/.test(s)) return false;
  return true;
}

export function formatJenisDisplay(jenis: string): string {
  const clean = String(jenis || '').trim();
  if (/^legalisir ijazah$/i.test(clean)) return 'Legalisasi Ijazah';
  return clean;
}

export function formatJenisLower(jenis: string): string {
  return formatJenisDisplay(jenis)
    .toLowerCase()
    .replace(/\bppl\b/g, 'PPL')
    .replace(/\bskhu\b/g, 'SKHU')
    .replace(/\bxii\b/g, 'XII')
    .replace(/\bsk\b/g, 'SK');
}

export interface StatusRekapanInfo {
  code: 'DITOLAK' | 'SELESAI' | 'PERLU_BALASAN' | 'BELUM';
  keterangan: string;
  textClass: string;
}

export function isKepalaMadrasahRole(role: StaffRole | 'unauthorized' | string, staffName: string): boolean {
  if (role !== 'pejabat') return false;
  const s = String(staffName || '').trim().toLowerCase();
  if (!s || /(wakil\s+kepala|wakamad|tata\s+usaha|\bwaka\b|\bktu\b)/.test(s)) {
    return false;
  }
  return /kepala\s+madrasah/.test(s);
}

export function isDispositionAuthorized(
  role: StaffRole | 'unauthorized' | string,
  staffName: string
): boolean {
  if (role !== 'pejabat') return false;
  const s = String(staffName || '').trim().toLowerCase();
  if (!s) return false;
  return /(kepala\s+madrasah|wakil\s+kepala|wakamad|\bwaka\b|kepala\s+tata\s+usaha|\bktu\b)/.test(s);
}

export function isWakaOrKtuRole(
  role: StaffRole | 'unauthorized' | string,
  staffName: string
): boolean {
  return isDispositionAuthorized(role, staffName) && !isKepalaMadrasahRole(role, staffName);
}

export function isLetterWaitingAdminForward(
  letter: Pick<IncomingLetter, 'status'> | null | undefined
): boolean {
  const status = String(letter?.status || '');
  return status === STATUS_MENUNGGU_PENERUSAN_ADMIN || status === STATUS_DISPOSISI_LOMBA;
}

export function formatAdminForwardMessage(tujuan: string): string {
  const recipient = String(tujuan || '').trim() || 'Penerima Terpilih';
  return `Admin PTSP meneruskan surat kepada ${recipient} untuk didisposisikan.`;
}

export function isAdminForwardEntry(entry: Pick<RiwayatEntry, 'aksi'>): boolean {
  return /meneruskan surat kepada/i.test(String(entry?.aksi || ''));
}

export function getDispositionRoleLabel(staffName: string, role?: string): string {
  if (role === 'admin' || role === 'admin_terbatas') return 'Admin PTSP';
  const clean = String(staffName || '').trim();
  const s = clean.toLowerCase();
  if (s.includes('wakil kepala') || s.includes('wakamad') || /\bwaka\b/.test(s)) {
    if (s.startsWith('wakamad')) return clean;
    if (s.startsWith('wakil kepala madrasah')) {
      return clean.replace(/^wakil kepala madrasah/i, 'Wakamad');
    }
    return 'Wakamad';
  }
  if (/\bktu\b/.test(s) || s.includes('kepala tata usaha')) {
    return 'Kepala Tata Usaha';
  }
  if (s.includes('kepala madrasah') && !s.includes('tata usaha')) {
    return 'Kepala Madrasah';
  }
  return clean || 'Pimpinan';
}

export function formatDisplayRoleOrName(raw: string): string {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  if (clean !== clean.toLowerCase()) return clean;
  return clean
    .split(/\s+/)
    .map((word) => {
      const upperMap: Record<string, string> = {
        tu: 'TU',
        ptsp: 'PTSP',
        ldc: 'LDC',
        p2mm: 'P2MM',
        ktu: 'KTU',
      };
      if (upperMap[word]) return upperMap[word];
      if (word.includes("'")) {
        return word
          .split("'")
          .map((p) => (p ? p.charAt(0).toUpperCase() + p.slice(1) : p))
          .join("'");
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

export function isLetterReadyForPejabatDisposition(
  letter: Pick<IncomingLetter, 'status' | 'keputusanStatus' | 'tujuan' | 'riwayat_disposisi' | 'lembarDisposisi'>
): boolean {
  if (letter.status === 'Selesai') return false;
  if (letter.keputusanStatus === 'DISETUJUI') return true;
  if (String(letter.tujuan || '').trim().toLowerCase() !== 'admin tu') return true;
  if (Array.isArray(letter.riwayat_disposisi) && letter.riwayat_disposisi.length > 0) return true;
  if (letter.lembarDisposisi) return true;
  return false;
}

function isLeadershipRoleLabel(raw: string): boolean {
  const s = String(raw || '').trim().toLowerCase();
  return /^(kepala\s+madrasah|wakil\s+kepala|wakamad|\bwaka\b|kepala\s+tata\s+usaha|\bktu\b|admin\s+ptsp)/.test(s);
}

export function resolveActorJabatan(
  rawActor: string | undefined,
  fallbackJabatan?: string,
  staffList: Array<{ id: string; name: string }> = [],
  profilesMap: Record<string, { namaLengkap?: string }> = {}
): string {
  const clean = String(rawActor || '').trim();
  if (clean && isLeadershipRoleLabel(clean)) {
    return formatDisplayRoleOrName(clean);
  }
  const cleanLower = clean.toLowerCase();
  if (cleanLower && staffList.length > 0) {
    const matched = staffList.find((s) => {
      const profName = String(profilesMap[s.id]?.namaLengkap || '').trim().toLowerCase();
      return profName && (profName === cleanLower || cleanLower.includes(profName));
    });
    if (matched?.name) return formatDisplayRoleOrName(matched.name);
  }
  const fallbackClean = String(fallbackJabatan || '').trim();
  if (fallbackClean && isLeadershipRoleLabel(fallbackClean)) {
    return formatDisplayRoleOrName(fallbackClean);
  }
  return formatDisplayRoleOrName(clean) || 'Pimpinan';
}

export function normalizeTindakLanjutSpelling(text: string): string {
  return String(text || '')
    .replace(/\b([Dd]i)tindak[\s-]+lanut(i)?\b/g, (_m, di, i) => `${di}tindaklanjut${i || ''}`)
    .replace(/\b([Dd]i)tindaklanut(i)?\b/g, (_m, di, i) => `${di}tindaklanjut${i || ''}`)
    .replace(/\b([Tt])indak[\s-]+lanut(i)?\b/g, (_m, t, i) => `${t}indaklanjut${i || ''}`)
    .replace(/\b([Tt])indaklanut(i)?\b/g, (_m, t, i) => `${t}indaklanjut${i || ''}`);
}

export function formatRiwayatDisposisiLine(entry: RiwayatDisposisiEntry): string {
  const catatan = normalizeTindakLanjutSpelling(String(entry.catatan || '').trim()) || '-';
  const nama = formatDisplayRoleOrName(entry.namaLengkap);
  const jabatan = formatDisplayRoleOrName(entry.jabatan);
  const actor =
    jabatan && nama && nama.toLowerCase() !== jabatan.toLowerCase()
      ? `${nama} (${jabatan})`
      : jabatan || nama || 'Pimpinan';
  return `Telah didisposisikan oleh ${actor} kepada ${entry.tujuan} pada ${entry.waktu} — Catatan: ${catatan}`;
}

export function getStatusRekapanSuratMasuk(letter: IncomingLetter): StatusRekapanInfo {
  if (letter.keputusanStatus === 'DITOLAK') {
    return {
      code: 'DITOLAK',
      keterangan: 'Ditolak Atasan',
      textClass: 'text-rose-700',
    };
  }
  const isWaSentStatus =
    letter.status === STATUS_DITERUSKAN_GURU_WA ||
    letter.status === STATUS_DITERUSKAN_LANGSUNG_WA;
  if (
    isWaSentStatus ||
    (hasAtasanAcc(letter) && (hasAdminBalasSelesai(letter) || letter.status === 'Selesai'))
  ) {
    if (letter.guruStatus) {
      const label = letter.guruStatus === 'Diterima' ? 'Diterima Guru' : letter.guruStatus;
      const cls =
        letter.guruStatus === 'Tidak Dapat Mengikuti'
          ? 'text-rose-700'
          : 'text-emerald-700';
      return {
        code: 'SELESAI',
        keterangan: label,
        textClass: cls,
      };
    }
    const balasanText = String(letter.balasanAdminPesan || '');
    const isDirect =
      letter.status === STATUS_DITERUSKAN_LANGSUNG_WA ||
      /diinfokan langsung/i.test(balasanText);
    const isAdminWa =
      letter.status === STATUS_DITERUSKAN_GURU_WA ||
      /diteruskan ke guru via wa/i.test(balasanText);
    return {
      code: 'SELESAI',
      keterangan: isDirect
        ? 'Sudah Diinfokan / Selesai'
        : isAdminWa
          ? 'Diteruskan via WA · Selesai'
          : 'Selesai',
      textClass: 'text-emerald-700',
    };
  }
  if (hasAtasanAcc(letter)) {
    const isWaitAdmin = isLetterWaitingAdminForward(letter);
    if (letter.guruStatus) {
      const label = letter.guruStatus === 'Diterima' ? 'Diterima Guru' : letter.guruStatus;
      const cls =
        letter.guruStatus === 'Tidak Dapat Mengikuti'
          ? 'text-rose-700'
          : 'text-emerald-700';
      return {
        code: 'PERLU_BALASAN',
        keterangan: label,
        textClass: cls,
      };
    }
    return {
      code: 'PERLU_BALASAN',
      keterangan:
        isWaitAdmin || letter.status === 'Telah Didisposisikan'
          ? letter.status
          : 'Sudah ACC (Perlu Balasan Admin)',
      textClass:
        isWaitAdmin || letter.status === 'Telah Didisposisikan'
          ? 'text-indigo-700'
          : 'text-amber-700',
    };
  }
  return {
    code: 'BELUM',
    keterangan: letter.status || 'Dalam Proses',
    textClass:
      letter.status === 'Telah Didisposisikan' || isLetterWaitingAdminForward(letter)
        ? 'text-indigo-700'
        : 'text-sky-700',
  };
}

const DISPOSISI_UNIT_KEYWORDS = [
  ['tata usaha', 'ktu'],
  ['kurikulum', 'akademik'],
  ['kesiswaan'],
  ['sarpras'],
  ['humas'],
  ['p2mm'],
  ["ma'had", 'mahad', 'qalam'],
  ['ldc'],
];

export type DispositionTargetCategory = 'pejabat' | 'organisasi' | 'klub' | 'guru';

export function formatDispositionTarget(
  category: DispositionTargetCategory,
  value: string
): string {
  const clean = String(value || '').trim();
  if (!clean) return '';
  let formatted = clean;
  if (category === 'organisasi') {
    formatted = /^pembina\b/i.test(clean) ? clean : `Pembina Organisasi: ${clean}`;
  } else if (category === 'klub') {
    formatted = /^pembina\b/i.test(clean) ? clean : `Pembina Klub: ${clean}`;
  } else if (category === 'guru') {
    formatted = /^guru\b/i.test(clean) ? clean : `Guru Mapel: ${clean}`;
  }
  return formatted.slice(0, 100);
}

function stripTargetCategoryPrefix(targetLower: string): string {
  return targetLower
    .replace(/^(pembina\s+organisasi|pembina\s+klub|guru\s+mapel)\s*:\s*/i, '')
    .trim();
}

function doesTargetMatchPejabat(target: string, pejabatNameLower: string): boolean {
  const raw = String(target || '').trim().toLowerCase();
  if (!raw || !pejabatNameLower) return false;
  if (raw === pejabatNameLower) return true;
  const stripped = stripTargetCategoryPrefix(raw);
  if (stripped && stripped === pejabatNameLower) return true;
  if (
    stripped &&
    stripped !== raw &&
    (stripped.includes(pejabatNameLower) || pejabatNameLower.includes(stripped)) &&
    Math.min(stripped.length, pejabatNameLower.length) >= 5 &&
    !(pejabatNameLower.includes('kepala madrasah') && stripped.includes('wakil')) &&
    !(stripped.includes('kepala madrasah') && pejabatNameLower.includes('wakil'))
  ) {
    return true;
  }
  return DISPOSISI_UNIT_KEYWORDS.some(
    (keys) =>
      keys.some((k) => raw.includes(k)) &&
      keys.some((k) => pejabatNameLower.includes(k))
  );
}

export function isSuratForPejabat(letter: IncomingLetter, pejabatName: string): boolean {
  const me = String(pejabatName || '').trim().toLowerCase();
  if (!me) return false;
  if (doesTargetMatchPejabat(letter.tujuan || '', me)) return true;
  const riwayat = Array.isArray(letter.riwayat) ? letter.riwayat : [];
  if (
    riwayat.some(
      (r) =>
        doesTargetMatchPejabat(r.ke || '', me) ||
        doesTargetMatchPejabat(r.oleh || '', me)
    )
  ) {
    return true;
  }
  const disposisi = Array.isArray(letter.riwayat_disposisi) ? letter.riwayat_disposisi : [];
  if (disposisi.some((d) => doesTargetMatchPejabat(d.tujuan || '', me))) {
    return true;
  }
  if (letter.lembarDisposisi) {
    const savedTargets = [
      ...(Array.isArray(letter.lembarDisposisi.kepada) ? letter.lembarDisposisi.kepada : []),
      letter.lembarDisposisi.kepadaLainnya || '',
      letter.lembarDisposisi.disimpanJabatan || '',
    ];
    if (savedTargets.some((target) => doesTargetMatchPejabat(target, me))) {
      return true;
    }
  }
  return false;
}

export function parsePPLStudentsList(
  req: Pick<LetterRequest, 'siswaRekomendasi' | 'nama' | 'identitas'>
): Array<{ nama: string; nim: string }> {
  const raw = String(req.siswaRekomendasi || '').trim();
  if (!raw) {
    return [{ nama: req.nama || '-', nim: req.identitas || '-' }];
  }

  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const result: Array<{ nama: string; nim: string }> = [];

  for (const line of lines) {
    if (/^no[\s\t,|/-]+nama([\s\t,|/-]+nim)?$/i.test(line)) continue;

    if (line.includes('\t')) {
      const parts = line.split(/\t+/).map((p) => p.trim()).filter(Boolean);
      if (parts.length >= 3 && /^\d+\.?$/.test(parts[0])) {
        result.push({ nama: parts[1].replace(/\s+/g, ' '), nim: parts.slice(2).join(' ') });
      } else if (parts.length >= 2) {
        result.push({ nama: parts[0].replace(/\s+/g, ' '), nim: parts.slice(1).join(' ') });
      } else if (parts.length === 1) {
        result.push({ nama: parts[0].replace(/\s+/g, ' '), nim: '-' });
      }
      continue;
    }

    const withoutNo = line.replace(/^\d+[.)]\s+/, '').replace(/^\d+\s+(?=[A-Za-z])/, '').trim();
    const delimParts = withoutNo.split(/\s*(?:\s[-–—]\s|\||;|,)\s*/);
    if (delimParts.length >= 2) {
      const nimPart = delimParts[delimParts.length - 1].trim();
      const namaPart = delimParts.slice(0, -1).join(' ').replace(/\s+/g, ' ').trim();
      result.push({ nama: namaPart || '-', nim: nimPart || '-' });
      continue;
    }

    const trailingNimMatch = withoutNo.match(/^(.*?)\s+(\d{5,}[A-Za-z0-9./-]*)$/);
    if (trailingNimMatch) {
      result.push({
        nama: trailingNimMatch[1].replace(/\s+/g, ' ').trim() || '-',
        nim: trailingNimMatch[2].trim(),
      });
      continue;
    }

    result.push({ nama: withoutNo.replace(/\s+/g, ' '), nim: '-' });
  }

  return result.length > 0 ? result : [{ nama: req.nama || '-', nim: req.identitas || '-' }];
}

export function parseRekomendasiStudentsList(
  req: Pick<LetterRequest, 'siswaRekomendasi' | 'nama' | 'kelas'>
): Array<{ nama: string; kelas: string }> {
  const raw = String(req.siswaRekomendasi || '').trim();
  if (!raw) {
    return [{ nama: req.nama || '-', kelas: req.kelas || '-' }];
  }

  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith(IZIN_LOMBA_PEMBINA_PREFIX));
  const result: Array<{ nama: string; kelas: string }> = [];

  for (const line of lines) {
    if (/^no\.?[\s\t,|/-]+nama([\s\t,|/-]+(nisn[\s\t,|/-]+)?kelas)?$/i.test(line)) continue;

    if (line.includes('\t')) {
      const parts = line.split(/\t+/).map((p) => p.trim()).filter(Boolean);
      if (parts.length >= 4 && /^\d+\.?$/.test(parts[0])) {
        result.push({ nama: parts[1].replace(/\s+/g, ' '), kelas: parts[parts.length - 1] });
      } else if (parts.length >= 3 && /^\d+\.?$/.test(parts[0])) {
        result.push({ nama: parts[1].replace(/\s+/g, ' '), kelas: parts.slice(2).join(' ') });
      } else if (parts.length >= 3) {
        result.push({ nama: parts[0].replace(/\s+/g, ' '), kelas: parts[parts.length - 1] });
      } else if (parts.length === 2) {
        result.push({ nama: parts[0].replace(/\s+/g, ' '), kelas: parts[1] });
      } else if (parts.length === 1) {
        result.push({ nama: parts[0].replace(/\s+/g, ' '), kelas: '-' });
      }
      continue;
    }

    const withoutNo = line.replace(/^\d+[.)]\s+/, '').replace(/^\d+\s+(?=[A-Za-z])/, '').trim();
    const delimParts = withoutNo
      .split(/\s*(?:\s[-–—]\s|\||;|,)\s*/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (delimParts.length >= 3) {
      result.push({ nama: delimParts[0].replace(/\s+/g, ' '), kelas: delimParts[delimParts.length - 1] });
      continue;
    }
    if (delimParts.length === 2) {
      result.push({ nama: delimParts[0].replace(/\s+/g, ' '), kelas: delimParts[1] });
      continue;
    }

    const multiSpaceParts = withoutNo.split(/\s{2,}/).map((p) => p.trim()).filter(Boolean);
    if (multiSpaceParts.length >= 2) {
      result.push({ nama: multiSpaceParts[0].replace(/\s+/g, ' '), kelas: multiSpaceParts[multiSpaceParts.length - 1] });
      continue;
    }

    const trailingClassMatch = withoutNo.match(
      /^(.*?)\s+((?:X|XI|XII|10|11|12)(?:\s*[-–/]\s*[A-Za-z0-9.]+(?:\s+\d+)?|\s+[A-Za-z]+(?:\s+\d+)?))$/i
    );
    if (trailingClassMatch) {
      result.push({
        nama: trailingClassMatch[1].replace(/\s+/g, ' ').trim() || '-',
        kelas: trailingClassMatch[2].trim(),
      });
      continue;
    }

    result.push({ nama: withoutNo.replace(/\s+/g, ' '), kelas: '-' });
  }

  return result.length > 0 ? result : [{ nama: req.nama || '-', kelas: req.kelas || '-' }];
}

export function buildPenelitianContentData(
  req: LetterRequest,
  ttdConfig?: Partial<TtdConfig> | null,
  roleKey: SignatoryKey = 'kepala'
) {
  const pejabat = getPejabatConfigForSignatory(roleKey, ttdConfig);
  const jenjang = req.jenjang || 'S1';
  const karyaMap: Record<string, string> = {
    S1: 'Skripsi (S1)',
    S2: 'Tesis (S2)',
    S3: 'Disertasi (S3)',
    D3: 'Tugas Akhir (D3)',
    'Tugas Kuliah': 'Tugas Kuliah',
    Skripsi: 'Skripsi (S1)',
    Tesis: 'Tesis (S2)',
    Disertasi: 'Disertasi (S3)',
    'Tugas Akhir': 'Tugas Akhir (D3)',
  };
  const karyaIlmiah = karyaMap[jenjang] || jenjang;
  const noKemenag =
    String(req.noKemenag || '').trim().replace(/^(?:nomor|no\.?)\s*[:.]?\s*/i, '') || '........................';
  const tglKemenag =
    String(req.tglKemenag || '').trim().replace(/^(?:tanggal|tgl\.?)\s*[:.]?\s*/i, '') || '........................';
  const tglPelaksanaan =
    String(req.tglPenelitian || '')
      .replace(/^(?:tanggal|tgl\.?)\s+/i, '')
      .replace(
        /^(?:senin|selasa|rabu|kamis|jumat|sabtu|minggu)(?:\s+s\.?d\.?\s+(?:senin|selasa|rabu|kamis|jumat|sabtu|minggu))?,\s*/i,
        ''
      )
      .trim() || '-';
  const judulClean = String(req.keperluan || '-').trim().replace(/^[“"]+|[”"]+$/g, '').trim();

  return {
    pembuka: `Berdasarkan Surat Kementerian Agama Republik Indonesia Kantor Wilayah Kementerian Agama Provinsi Nomor: ${noKemenag} Tanggal ${tglKemenag}, perihal: Persetujuan Penelitian, yang bertanda tangan di bawah ini:`,
    pejabatRows: [
      ['Nama', pejabat.nama],
      ['NIP', pejabat.nip],
      ['Pangkat/Golongan', pejabat.pangkat],
      ['Jabatan', pejabat.jabatan],
    ] as [string, string][],
    penelitiRows: [
      ['Nama', req.nama || '-'],
      ['Tempat, Tanggal Lahir', req.ttl || '-'],
      ['NIM', req.identitas || '-'],
      ['Pekerjaan', String(req.namaOrtu || '').trim() || 'Mahasiswa'],
      ['Alamat', req.alamat || '-'],
    ] as [string, string][],
    isiUtama: `Benar telah melaksanakan penelitian pada tanggal ${tglPelaksanaan} di MAN 2 Kota Makassar dalam rangka penyelesaian penyusunan ${karyaIlmiah} dengan judul “${judulClean}”.`,
    penutup: 'Demikian surat keterangan ini dibuat untuk dipergunakan seperlunya.',
  };
}

export function buildPPLContentData(
  req: LetterRequest,
  ttdConfig?: Partial<TtdConfig> | null,
  roleKey: SignatoryKey = 'kepala'
) {
  const pejabat = getPejabatConfigForSignatory(roleKey, ttdConfig);
  const students = parsePPLStudentsList(req);
  const rawTgl =
    String(req.tglPenelitian || '')
      .replace(/^(?:tanggal|tgl\.?)\s+/i, '')
      .replace(
        /^(?:senin|selasa|rabu|kamis|jum['’]?at|sabtu|minggu)(?:\s+s\.?d\.?\s+(?:senin|selasa|rabu|kamis|jum['’]?at|sabtu|minggu))?,\s*/i,
        ''
      )
      .replace(
        /\b(?:senin|selasa|rabu|kamis|jum['’]?at|sabtu|minggu),\s*/gi,
        ''
      )
      .trim() || '-';
  const labelPpl = (req.jenisPpl || 'PPL I').trim();
  const kegiatanLabel =
    labelPpl === 'PPL' ? 'Praktik Pengalaman Lapangan (PPL)' : `Praktik Pengalaman Lapangan (${labelPpl})`;

  return {
    pembuka: 'Yang bertanda tangan di bawah ini:',
    pejabatRows: [
      ['Nama', pejabat.nama],
      ['NIP', pejabat.nip],
      ['Pangkat/Golongan', pejabat.pangkat],
      ['Jabatan', pejabat.jabatan],
    ] as [string, string][],
    students,
    isiUtama: `Benar telah melaksanakan kegiatan ${kegiatanLabel} pada tanggal ${rawTgl} di MAN 2 Kota Makassar.`,
    penutup: 'Demikian surat keterangan ini dibuat untuk dipergunakan seperlunya.',
  };
}

export function buildRekomendasiContentData(
  req: LetterRequest,
  ttdConfig?: Partial<TtdConfig> | null,
  roleKey: SignatoryKey = 'kepala'
) {
  const pejabat = getPejabatConfigForSignatory(roleKey, ttdConfig);
  const students = parseRekomendasiStudentsList(req);
  const kegiatanClean = String(req.keperluan || '-').trim().replace(/[.,;]+$/, '');
  const hariTanggal = (req.lombaHariTanggal || req.tglPenelitian || '').trim();
  const jamMulai = (req.lombaJamMulai || '').trim();
  const jamSelesai = (req.lombaJamSelesai || '').trim();
  let waktuStr = '';
  if (jamMulai && jamSelesai) waktuStr = `${jamMulai} s.d. ${jamSelesai}`;
  else if (jamMulai) waktuStr = /s\.?d\.?/i.test(jamMulai) ? jamMulai : `${jamMulai} s.d. Selesai`;
  else if (jamSelesai) waktuStr = jamSelesai;

  return {
    pembuka: 'Yang bertanda tangan di bawah ini:',
    pejabatRows: [
      ['Nama', pejabat.nama],
      ['NIP', pejabat.nip],
      ['Pangkat,gol.ruang', pejabat.pangkat],
      ['Jabatan', pejabat.jabatan],
    ] as [string, string][],
    students,
    kalimatKegiatan: `Untuk mengikuti kegiatan ${kegiatanClean}, akan diadakan pada:`,
    eventRows: [
      ['Hari/Tanggal', hariTanggal],
      ['Waktu', waktuStr],
      ['Tempat', (req.alamat || '').trim()],
    ] as [string, string][],
    penutup: 'Demikian surat rekomendasi ini diberikan untuk dipergunakan seperlunya.',
  };
}

export const IZIN_LOMBA_PEMBINA_PREFIX = 'PEMBINAMETA:';

export function encodeIzinLombaPembinaLine(names: string[]): string {
  const cleaned = names
    .map((n) => String(n || '').replace(/[\t\r\n]+/g, ' ').trim())
    .filter(Boolean)
    .slice(0, 15);
  if (cleaned.length === 0) return '';
  return `${IZIN_LOMBA_PEMBINA_PREFIX}${JSON.stringify(cleaned)}`;
}

export function parseIzinLombaPendampingList(
  req: Pick<LetterRequest, 'nama' | 'siswaRekomendasi'>
): string[] {
  const raw = String(req.siswaRekomendasi || '').trim();
  if (raw) {
    const firstLine = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l.startsWith(IZIN_LOMBA_PEMBINA_PREFIX));
    if (firstLine) {
      try {
        const parsed = JSON.parse(firstLine.slice(IZIN_LOMBA_PEMBINA_PREFIX.length));
        if (Array.isArray(parsed)) {
          const names = parsed.map((v) => String(v || '').trim()).filter(Boolean);
          if (names.length > 0) return names;
        }
      } catch {
        // Fall back to req.nama
      }
    }
  }
  const fallback = String(req.nama || '').trim();
  if (!fallback) return ['-'];
  return [fallback];
}

function formatPendampingNameCase(raw: string): string {
  const clean = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!clean) return '';
  return clean
    .split(' ')
    .map((word) =>
      word
        .split('-')
        .map((dashPart) =>
          dashPart
            .split('.')
            .map((dotPart) => {
              if (!dotPart) return '';
              const match = dotPart.match(/^([^A-Za-z]*)([A-Za-z])(.*)$/);
              if (!match) return dotPart;
              return `${match[1]}${match[2].toUpperCase()}${match[3].toLowerCase()}`;
            })
            .join('.')
        )
        .join('-')
    )
    .join(' ');
}

export function buildIzinLombaContentData(req: LetterRequest) {
  const students = parseRekomendasiStudentsList(req);
  const pendampingList = parseIzinLombaPendampingList(req).map((n) =>
    formatPendampingNameCase(n)
  );
  const pendamping =
    pendampingList.length > 0 ? pendampingList.join('\n') : '-';
  const kegiatanClean = String(req.keperluan || '-')
    .trim()
    .replace(/^kegiatan\s+/i, '')
    .replace(/[.,;]+$/, '');
  const hariTanggal = (req.lombaHariTanggal || req.tglPenelitian || '').trim();
  const jamMulai = (req.lombaJamMulai || '').trim();
  const jamSelesai = (req.lombaJamSelesai || '').trim();
  let waktuStr = '';
  if (jamMulai && jamSelesai) waktuStr = `${jamMulai} - ${jamSelesai}`;
  else if (jamMulai) waktuStr = /(-|s\.?d\.?)/i.test(jamMulai) ? jamMulai : `${jamMulai} - Selesai`;
  else if (jamSelesai) waktuStr = jamSelesai;

  return {
    pembuka: `Dalam rangka mengikuti kegiatan ${kegiatanClean}, Kepala MAN 2 Kota Makassar memberikan izin kepada:`,
    pendamping,
    pendampingList,
    students,
    kalimatKegiatan: 'Untuk mengikuti kegiatan tersebut, yang akan dilaksanakan pada:',
    eventRows: [
      ['Hari, Tanggal', hariTanggal],
      ['Waktu', waktuStr],
      ['Tempat', (req.alamat || '').trim()],
    ] as [string, string][],
    penutup: 'Demikian surat izin ini dibuat untuk dipergunakan sebagaimana mestinya.',
  };
}

export function buildTidakTerbitSKHUContentData(
  req: LetterRequest,
  ttdConfig?: Partial<TtdConfig> | null,
  roleKey: SignatoryKey = 'kepala'
) {
  const pejabat = getPejabatConfigForSignatory(roleKey, ttdConfig);
  const tahunPelajaran = (req.tahunAjaran || '').trim() || '2024/2025';
  return {
    pembuka: 'Yang bertanda tangan di bawah ini:',
    pejabatRows: [
      ['Nama', pejabat.nama],
      ['NIP', pejabat.nip],
      ['Pangkat,gol.ruang', pejabat.pangkat],
      ['Jabatan', pejabat.jabatan],
    ] as [string, string][],
    siswaRows: [
      ['Nama', req.nama || '-'],
      ['Tempat,tanggal lahir', req.ttl || '-'],
      ['Nama Orang Tua', req.namaOrtu || '-'],
      ['NISN', req.identitas || '-'],
      ['NPSN', '40320484'],
    ] as [string, string][],
    isiUtama: `Benar tidak memiliki SKHUN, Pihak Madrasah hanya menerbitkan Ijazah Tahun Pelajaran ${tahunPelajaran}, sesuai dengan surat edaran Menteri Pendidikan dan Kebudayaan Republik Indonesia No 1 Tahun 2021 tentang Peniadaan Ujian Nasional dan Ujian kesetaraan dan peserta pelaksanaan ujian sekolah dalam masa darurat covid 19.`,
    penutup: 'Demikian surat keterangan ini diberikan untuk dipergunakan seperlunya.',
  };
}

export function buildKelasXIIContentData(
  req: LetterRequest,
  ttdConfig?: Partial<TtdConfig> | null,
  roleKey: SignatoryKey = 'kepala'
) {
  const pejabat = getPejabatConfigForSignatory(roleKey, ttdConfig);
  const kelas = (req.kelas || '').trim() || '-';
  const tahunPelajaran = (req.tahunAjaran || '').trim() || '2025/2026';
  return {
    pembuka: 'Yang bertanda tangan di bawah ini:',
    pejabatRows: [
      ['Nama', pejabat.nama],
      ['NIP', pejabat.nip],
      ['Pangkat,gol.ruang', pejabat.pangkat],
      ['Jabatan', pejabat.jabatan],
    ] as [string, string][],
    siswaRows: [
      ['Nama', req.nama || '-'],
      ['Tempat,Tanggal Lahir', req.ttl || '-'],
      ['NISN', req.identitas || '-'],
      ['NPSN', '40320484'],
      ['Alamat', req.alamat || '-'],
    ] as [string, string][],
    isiUtama: `Adalah benar peserta didik MAN 2 Kota Makassar kelas ${kelas} Tahun Pelajaran ${tahunPelajaran}.`,
    penutup: 'Demikian surat keterangan ini diberikan untuk dipergunakan seperlunya.',
  };
}

export function buildLulusContentData(
  req: LetterRequest,
  ttdConfig?: Partial<TtdConfig> | null,
  roleKey: SignatoryKey = 'kepala'
) {
  const pejabat = getPejabatConfigForSignatory(roleKey, ttdConfig);
  const tahunPelajaran = (req.tahunAjaran || '').trim() || '2025/2026';
  return {
    pembuka: 'Yang bertanda tangan di bawah ini:',
    pejabatRows: [
      ['Nama', pejabat.nama],
      ['NIP', pejabat.nip],
      ['Pangkat,gol.ruang', pejabat.pangkat],
      ['Jabatan', pejabat.jabatan],
    ] as [string, string][],
    siswaRows: [
      ['Nama', req.nama || '-'],
      ['Nama Orang Tua', req.namaOrtu || '-'],
      ['Tempat,tanggal lahir', req.ttl || '-'],
      ['NISN', req.identitas || '-'],
      ['NPSN', '40320484'],
    ] as [string, string][],
    isiUtama: `Berdasarkan hasil rapat kelulusan, yang bersangkutan di atas dinyatakan LULUS dari MAN 2 Kota Makassar pada tahun pelajaran ${tahunPelajaran}.`,
    penutup: 'Demikian surat keterangan ini diberikan untuk dipergunakan seperlunya.',
  };
}

export function buildBerkelakuanBaikContentData(
  req: LetterRequest,
  ttdConfig?: Partial<TtdConfig> | null,
  roleKey: SignatoryKey = 'kepala'
) {
  const pejabat = getPejabatConfigForSignatory(roleKey, ttdConfig);
  const tahunPelajaran = (req.tahunAjaran || '').trim() || '2025/2026';
  return {
    pembuka: 'Yang bertanda tangan di bawah ini Kepala Madrasah Aliyah Negeri 2 Kota Makassar :',
    pejabatRows: [
      ['Nama', pejabat.nama],
      ['NIP', pejabat.nip],
      ['Pangkat,gol.ruang', pejabat.pangkat],
      ['Jabatan', pejabat.jabatan],
    ] as [string, string][],
    siswaRows: [
      ['Nama', req.nama || '-'],
      ['Tempat/tanggal lahir', req.ttl || '-'],
      ['NISN', req.identitas || '-'],
      ['Alamat', req.alamat || '-'],
    ] as [string, string][],
    isiUtama: `Benar adalah murid Madrasah Aliyah Negeri 2 Kota Makassar Tahun Pelajaran ${tahunPelajaran} dengan berdasarkan keterangan dan laporan, sepanjang pengetahuan kami, yang bersangkutan \u201CBerkelakuan Baik\u201D dan tidak terlibat suatu kegiatan yang dilarang pemerintah.`,
    penutup: 'Demikian surat keterangan ini diberikan untuk dipergunakan seperlunya.',
  };
}

// ==================== SURAT KETERANGAN KESALAHAN PENULISAN IJAZAH ====================
export const KESALAHAN_IJAZAH_META_PREFIX = 'IJAZAHMETA:';

export function isKesalahanIjazahJenis(jenis?: string | null): boolean {
  const normalized = String(jenis || '').trim().toLowerCase();
  return (
    normalized === KESALAHAN_IJAZAH_JENIS_LABEL.toLowerCase() ||
    normalized === 'surat keterangan kesalahan penulisan ijazah'
  );
}

export function encodeKesalahanIjazahMeta(meta: KesalahanIjazahMeta): string {
  const maxEncodedLen = 4000;
  const jenisKesalahan = truncate(String(meta.jenisKesalahan || '').trim(), 100);
  let rows: KesalahanIjazahRow[] = (Array.isArray(meta.rows) ? meta.rows : [])
    .map((row) => ({
      yangSalah: truncate(row.yangSalah, 250),
      yangBenar: truncate(row.yangBenar, 250),
      keterangan: truncate(row.keterangan, 300),
    }))
    .filter((row) => row.yangSalah || row.yangBenar || row.keterangan)
    .slice(0, 10);

  const encode = () =>
    `${KESALAHAN_IJAZAH_META_PREFIX}${JSON.stringify({ jenisKesalahan, rows })}`;
  let encoded = encode();

  while (encoded.length > maxEncodedLen && rows.length > 1) {
    rows = rows.slice(0, -1);
    encoded = encode();
  }

  if (encoded.length > maxEncodedLen && rows.length === 1) {
    rows = [
      {
        yangSalah: truncate(rows[0].yangSalah, 180),
        yangBenar: truncate(rows[0].yangBenar, 180),
        keterangan: truncate(rows[0].keterangan, 220),
      },
    ];
    encoded = encode();
  }

  return encoded;
}

export function parseKesalahanIjazahMeta(source?: Partial<LetterRequest> | null): KesalahanIjazahMeta {
  const raw = String(source?.siswaRekomendasi || '').trim();
  let parsed: Partial<KesalahanIjazahMeta> = {};
  if (raw.startsWith(KESALAHAN_IJAZAH_META_PREFIX)) {
    try {
      const obj = JSON.parse(raw.slice(KESALAHAN_IJAZAH_META_PREFIX.length));
      if (obj && typeof obj === 'object') parsed = obj as Partial<KesalahanIjazahMeta>;
    } catch {
      parsed = {};
    }
  }
  const rows: KesalahanIjazahRow[] = Array.isArray(parsed.rows)
    ? parsed.rows
        .map((row) => ({
          yangSalah: String(row?.yangSalah || '').trim(),
          yangBenar: String(row?.yangBenar || '').trim(),
          keterangan: String(row?.keterangan || '').trim(),
        }))
        .filter((row) => row.yangSalah || row.yangBenar || row.keterangan)
    : [];

  return {
    jenisKesalahan: String(parsed.jenisKesalahan || source?.keperluan || '').trim(),
    rows: rows.length > 0 ? rows : [{ yangSalah: '-', yangBenar: '-', keterangan: '-' }],
  };
}

export function buildKesalahanIjazahContentData(
  req: LetterRequest,
  ttdConfig?: Partial<TtdConfig> | null,
  roleKey: SignatoryKey = 'kepala'
) {
  const pejabat = getPejabatConfigForSignatory(roleKey, ttdConfig);
  const meta = parseKesalahanIjazahMeta(req);
  const jenisKesalahan = meta.jenisKesalahan;
  const kalimatKesalahan = jenisKesalahan
    ? `Benar terjadi kesalahan penulisan ${jenisKesalahan} pada Ijazah dengan perbaikan sebagai berikut :`
    : 'Benar terjadi kesalahan penulisan pada Ijazah / Identitas Lainnya dengan perbaikan sebagai berikut :';

  return {
    pembuka: 'Yang bertanda tangan di bawah ini :',
    pejabatRows: [
      ['Nama', pejabat.nama],
      ['NIP', pejabat.nip],
      ['Pangkat/Gol.Ruang', pejabat.pangkat],
      ['Jabatan', pejabat.jabatan],
    ] as [string, string][],
    subheadingSiswa: 'Menerangkan Bahwa :',
    siswaRows: [
      ['Nama', req.nama || '-'],
      ['Tempat /tanggal lahir', req.ttl || '-'],
      ['Nama Orang Tua', req.namaOrtu || '-'],
      ['NISN', req.identitas || '-'],
    ] as [string, string][],
    jenisKesalahan,
    kalimatKesalahan,
    rows: meta.rows,
    penutup: 'Demikian surat keterangan ini diberikan untuk digunakan sebagaimana mestinya.',
  };
}

// ==================== SURAT KETERANGAN PERBAIKAN IDENTITAS ====================
export const PERBAIKAN_IDENTITAS_META_PREFIX = 'PERBAIKANMETA:';

export function isPerbaikanIdentitasJenis(jenis?: string | null): boolean {
  return String(jenis || '').trim().toLowerCase() === PERBAIKAN_IDENTITAS_JENIS_LABEL.toLowerCase();
}

export function encodePerbaikanIdentitasMeta(meta: PerbaikanIdentitasMeta): string {
  const maxEncodedLen = 4000;
  const keteranganKesalahan =
    truncate(
      String(meta.keteranganKesalahan || '').trim(),
      350
    ) || 'penulisan identitas pada ijazah';
  const kolomHeader = truncate(String(meta.kolomHeader || '').trim().toUpperCase(), 60);
  let rows: PerbaikanIdentitasRow[] = (Array.isArray(meta.rows) ? meta.rows : [])
    .map((row) => {
      const yangSalah = truncate(String(row.yangSalah || '').trim(), 250);
      const yangBenar = truncate(String(row.yangBenar || '').trim(), 250);
      const keterangan = truncate(String(row.keterangan || '').trim(), 300);
      return keterangan
        ? { yangSalah, yangBenar, keterangan }
        : { yangSalah, yangBenar };
    })
    .filter((row) => row.yangSalah || row.yangBenar)
    .slice(0, 10);

  const encode = () =>
    `${PERBAIKAN_IDENTITAS_META_PREFIX}${JSON.stringify({
      keteranganKesalahan,
      kolomHeader,
      rows,
    })}`;
  let encoded = encode();

  while (encoded.length > maxEncodedLen && rows.length > 1) {
    rows = rows.slice(0, -1);
    encoded = encode();
  }

  if (encoded.length > maxEncodedLen && rows.length === 1) {
    const truncatedKet = truncate(String(rows[0].keterangan || ''), 220);
    rows = [
      truncatedKet
        ? {
            yangSalah: truncate(rows[0].yangSalah, 180),
            yangBenar: truncate(rows[0].yangBenar, 180),
            keterangan: truncatedKet,
          }
        : {
            yangSalah: truncate(rows[0].yangSalah, 180),
            yangBenar: truncate(rows[0].yangBenar, 180),
          },
    ];
    encoded = encode();
  }

  return encoded;
}

export function parsePerbaikanIdentitasMeta(
  source?: Partial<LetterRequest> | null
): PerbaikanIdentitasMeta {
  const raw = String(source?.siswaRekomendasi || '').trim();
  let parsed: Partial<PerbaikanIdentitasMeta> = {};
  if (raw.startsWith(PERBAIKAN_IDENTITAS_META_PREFIX)) {
    try {
      const obj = JSON.parse(raw.slice(PERBAIKAN_IDENTITAS_META_PREFIX.length));
      if (obj && typeof obj === 'object') parsed = obj as Partial<PerbaikanIdentitasMeta>;
    } catch {
      parsed = {};
    }
  }
  const rows: PerbaikanIdentitasRow[] = Array.isArray(parsed.rows)
    ? parsed.rows
        .map((row) => {
          const yangSalah = String(row?.yangSalah || '').trim();
          const yangBenar = String(row?.yangBenar || '').trim();
          const keterangan = String(row?.keterangan || '').trim();
          return keterangan
            ? { yangSalah, yangBenar, keterangan }
            : { yangSalah, yangBenar };
        })
        .filter((row) => row.yangSalah || row.yangBenar)
    : [];

  return {
    keteranganKesalahan:
      String(
        parsed.keteranganKesalahan || source?.keperluan || 'penulisan identitas pada ijazah'
      ).trim() || 'penulisan identitas pada ijazah',
    kolomHeader: String(parsed.kolomHeader || '').trim().toUpperCase(),
    rows: rows.length > 0 ? rows : [{ yangSalah: '-', yangBenar: '-' }],
  };
}

export function buildPerbaikanIdentitasContentData(
  req: LetterRequest,
  ttdConfig?: Partial<TtdConfig> | null,
  roleKey: SignatoryKey = 'kepala'
) {
  const pejabat = getPejabatConfigForSignatory(roleKey, ttdConfig);
  const meta = parsePerbaikanIdentitasMeta(req);
  const keteranganKesalahan = (meta.keteranganKesalahan || 'penulisan identitas pada ijazah')
    .trim()
    .replace(/[.,;]+$/, '');
  const rawHeader = (meta.kolomHeader || '').trim().toUpperCase();
  const headerSalah = rawHeader ? `${rawHeader} YANG SALAH` : 'YANG SALAH';
  const headerBenar = rawHeader ? `${rawHeader} YANG BENAR` : 'YANG BENAR';
  const namaSiswa = (req.nama || '-').trim().toUpperCase();

  return {
    pembuka: 'Yang bertanda tangan di bawah ini:',
    pejabatRows: [
      ['Nama', pejabat.nama],
      ['NIP', pejabat.nip],
      ['Pangkat, Gol. Ruang', pejabat.pangkat],
      ['Jabatan', pejabat.jabatan],
    ] as [string, string][],
    subheadingSiswa: 'Menerangkan bahwa:',
    siswaRows: [
      ['Nama', namaSiswa],
      ['Tempat/Tanggal Lahir', req.ttl || '-'],
      ['Nama Orang Tua', req.namaOrtu || '-'],
      ['No. Induk', req.identitas || '-'],
    ] as [string, string][],
    keteranganKesalahan,
    kalimatKesalahan: `Benar terjadi kesalahan ${keteranganKesalahan}, dengan perbaikan sebagai berikut:`,
    headerSalah,
    headerBenar,
    rows: meta.rows,
    penutup: 'Demikian surat keterangan ini diberikan untuk dipergunakan sebagaimana mestinya.',
  };
}

export function buildAktifSiswaContentData(
  req: LetterRequest,
  ttdConfig?: Partial<TtdConfig> | null,
  roleKey: SignatoryKey = 'kepala'
) {
  const pejabat = getPejabatConfigForSignatory(roleKey, ttdConfig);
  const tahunPelajaran = (req.tahunAjaran || '').trim() || '2025/2026';
  const kelas = (req.kelas || '').trim() || '-';
  const keperluan = (req.keperluan || '').trim().replace(/[.,;]+$/, '') || '-';
  return {
    pembuka: 'Yang bertanda tangan di bawah ini:',
    pejabatRows: [
      ['Nama', pejabat.nama],
      ['NIP', pejabat.nip],
      ['Pangkat,gol.ruang', pejabat.pangkat],
      ['Jabatan', pejabat.jabatan],
    ] as [string, string][],
    siswaRows: [
      ['Nama Lengkap', req.nama || '-'],
      ['NISN', req.identitas || '-'],
      ['Tempat, Tanggal Lahir', req.ttl || '-'],
      ['Kelas / Tahun Pelajaran', `${kelas} / ${tahunPelajaran}`],
      ['Nama Orang Tua', req.namaOrtu || '-'],
      ['Alamat', req.alamat || '-'],
    ] as [string, string][],
    isiUtama: `Adalah benar peserta didik aktif pada Madrasah Aliyah Negeri 2 Kota Makassar Tahun Pelajaran ${tahunPelajaran}. Surat keterangan ini diberikan untuk keperluan ${keperluan}.`,
    penutup: 'Demikian surat keterangan ini dibuat untuk dipergunakan sebagaimana mestinya.',
  };
}

export function buildBalasanKegiatanContentData(
  req: LetterRequest,
  ttdConfig?: Partial<TtdConfig> | null,
  roleKey: SignatoryKey = 'kepala'
) {
  const pejabat = getPejabatConfigForSignatory(roleKey, ttdConfig);
  const nomorPermohonan = String(req.noKemenag || '').trim() || '-';
  const tglPermohonan = String(req.tglKemenag || '').trim() || '-';
  const jenisKegiatan = String(req.keperluan || '').trim() || '-';
  const hariTanggal = String(req.tglPenelitian || '').trim() || '-';
  const jamMulai = String(req.lombaJamMulai || '').trim();
  const jamSelesai = String(req.lombaJamSelesai || '').trim();
  let waktuStr = '-';
  if (jamMulai && jamSelesai) waktuStr = `${jamMulai} - ${jamSelesai}`;
  else if (jamMulai) waktuStr = /(-|s\.?d\.?)/i.test(jamMulai) ? jamMulai : `${jamMulai} - Selesai`;
  else if (jamSelesai) waktuStr = jamSelesai;
  const tempat = String(req.alamat || '').trim() || 'MAN 2 Kota Makassar';

  return {
    pembuka: 'Yang bertanda tangan di bawah ini:',
    pejabatRows: [
      ['Nama', pejabat.nama],
      ['NIP', pejabat.nip],
      ['Jabatan', pejabat.jabatan],
    ] as [string, string][],
    pemohonRows: [
      ['Nama', String(req.nama || '').trim() || '-'],
      ['Instansi / Lembaga', String(req.instansi || '').trim() || '-'],
    ] as [string, string][],
    dasarKalimat: `Berdasarkan surat permohonan Nomor: ${nomorPermohonan} tanggal ${tglPermohonan}, dengan rincian sebagai berikut:`,
    rincianRows: [
      ['Jenis Kegiatan', jenisKegiatan],
      ['Hari / Tanggal', hariTanggal],
      ['Waktu', waktuStr],
      ['Tempat', tempat],
    ] as [string, string][],
    penutup: 'Demikian surat izin ini dibuat untuk dipergunakan sebagaimana mestinya.',
  };
}

// ==================== SURAT TUGAS GURU / PEGAWAI ====================
export const SURAT_TUGAS_META_PREFIX = 'SURATTUGASMETA:';

export function isSuratTugasTanpaDasarJenis(jenis?: string | null): boolean {
  return (
    String(jenis || '').trim().toLowerCase() ===
    SURAT_TUGAS_TANPA_DASAR_JENIS_LABEL.toLowerCase()
  );
}

export function isSuratTugasJenis(jenis?: string | null): boolean {
  const s = String(jenis || '').trim().toLowerCase();
  return (
    s === SURAT_TUGAS_JENIS_LABEL.toLowerCase() ||
    s === SURAT_TUGAS_TANPA_DASAR_JENIS_LABEL.toLowerCase()
  );
}

export function encodeSuratTugasMeta(
  meta: Pick<SuratTugasMeta, 'dasar' | 'pegawai' | 'hariTanggal' | 'waktu' | 'tempat'>
): string {
  const maxEncodedLen = 4000;
  let dasar = truncate(meta.dasar, 1200);
  const hariTanggal = truncate(meta.hariTanggal, 160);
  const waktu = truncate(meta.waktu, 120);
  const tempat = truncate(meta.tempat, 300);
  let pegawai: SuratTugasPegawaiRow[] = (Array.isArray(meta.pegawai) ? meta.pegawai : [])
    .map((row) => ({
      nama: truncate(row.nama, 120),
      nip: truncate(row.nip, 40),
      pangkatGol: truncate(row.pangkatGol, 80),
    }))
    .filter((row) => row.nama || row.nip || row.pangkatGol)
    .slice(0, 20);

  const encode = () =>
    `${SURAT_TUGAS_META_PREFIX}${JSON.stringify({ dasar, hariTanggal, waktu, tempat, pegawai })}`;
  let encoded = encode();

  while (encoded.length > maxEncodedLen && dasar.length > 0) {
    const excess = encoded.length - maxEncodedLen;
    dasar = dasar.slice(0, Math.max(0, dasar.length - Math.max(excess, 16))).trimEnd();
    encoded = encode();
  }

  while (encoded.length > maxEncodedLen && pegawai.length > 1) {
    pegawai = pegawai.slice(0, -1);
    encoded = encode();
  }

  return encoded;
}

export function parseSuratTugasMeta(source?: Partial<LetterRequest> | null): SuratTugasMeta {
  const raw = String(source?.siswaRekomendasi || '').trim();
  let parsed: Partial<Pick<SuratTugasMeta, 'dasar' | 'pegawai' | 'hariTanggal' | 'waktu' | 'tempat'>> = {};
  if (raw.startsWith(SURAT_TUGAS_META_PREFIX)) {
    try {
      const obj = JSON.parse(raw.slice(SURAT_TUGAS_META_PREFIX.length));
      if (obj && typeof obj === 'object') parsed = obj;
    } catch {
      parsed = {};
    }
  }
  const pegawai: SuratTugasPegawaiRow[] = Array.isArray(parsed.pegawai)
    ? parsed.pegawai
        .map((row) => ({
          nama: String(row?.nama || '').trim(),
          nip: String(row?.nip || '').trim(),
          pangkatGol: String(row?.pangkatGol || '').trim(),
        }))
        .filter((row) => row.nama || row.nip || row.pangkatGol)
    : [];

  if (pegawai.length === 0 && source?.nama) {
    pegawai.push({
      nama: String(source.nama || '').trim(),
      nip: String(source.identitas || '').trim(),
      pangkatGol: '-',
    });
  }

  return {
    menimbang: String(source?.keperluan || '').trim(),
    dasar: String(parsed.dasar || '').trim(),
    pegawai,
    hariTanggal: String(parsed.hariTanggal || source?.tglPenelitian || '').trim(),
    waktu: String(parsed.waktu || source?.lombaJamMulai || '').trim(),
    tempat: String(parsed.tempat || source?.alamat || '').trim(),
  };
}

export function buildSuratTugasContentData(req: LetterRequest) {
  const meta = parseSuratTugasMeta(req);
  const rawDasar = meta.dasar || '-';
  const hasMaka = /maka\s+dengan\s+ini\s*:?\s*$/i.test(rawDasar);
  const dasarText =
    rawDasar === '-' || hasMaka
      ? rawDasar
      : `${rawDasar.replace(/[.,;:\s]+$/, '')}, maka dengan ini :`;

  const menimbangRaw = meta.menimbang || '-';
  const menimbangText =
    menimbangRaw === '-'
      ? '-'
      : menimbangRaw.endsWith(':') || menimbangRaw.endsWith(';')
        ? menimbangRaw
        : `${menimbangRaw.replace(/[.\s]+$/, '')}:`;

  return {
    menimbang: menimbangText,
    dasar: dasarText,
    pegawai:
      meta.pegawai.length > 0
        ? meta.pegawai
        : [{ nama: req.nama || '-', nip: req.identitas || '-', pangkatGol: '-' }],
    hariTanggal: meta.hariTanggal || '-',
    waktu: meta.waktu || '-',
    tempat: meta.tempat || '-',
  };
}

export function buildSuratTugasTanpaDasarContentData(req: LetterRequest) {
  const meta = parseSuratTugasMeta(req);
  const rawKegiatan = String(meta.menimbang || '')
    .trim()
    .replace(/^dalam\s+rangka\s+(?:kegiatan\s+)?/i, '')
    .replace(/^kegiatan\s+/i, '')
    .replace(/[.,;:\s]+$/, '');
  const pembuka = rawKegiatan
    ? `Dalam rangka kegiatan ${rawKegiatan}, Kepala Madrasah memberikan tugas kepada:`
    : 'Dalam rangka kegiatan -, Kepala Madrasah memberikan tugas kepada:';

  return {
    pembuka,
    pegawai:
      meta.pegawai.length > 0
        ? meta.pegawai.map((row) => ({
            nama: row.nama || '-',
            pangkatGol: row.pangkatGol || '-',
          }))
        : [{ nama: req.nama || '-', pangkatGol: '-' }],
    kalimatJadwal: 'Yang kegiatan tersebut akan dilaksanakan pada:',
    hariTanggal: meta.hariTanggal || '-',
    waktu: meta.waktu || '-',
    tempat: meta.tempat || '-',
    penutup:
      'Demikian surat tugas ini diberikan, untuk dilaksanakan dengan penuh tanggung jawab.',
  };
}

export function applyTemplatePlaceholders(
  templateIsi: string,
  replacements: Record<string, string>
): string {
  let isi = templateIsi || '';
  for (const [token, value] of Object.entries(replacements)) {
    isi = isi.split(token).join(value);
  }
  return isi;
}

export interface DetectedTemplateFields {
  hasNama: boolean;
  hasKontak: boolean;
  useIdentitas: boolean;
  useNisn: boolean;
  useNip: boolean;
  usePangkatGolongan: boolean;
  useNamaOrtu: boolean;
  useKelas: boolean;
  useTahun: boolean;
  useTtl: boolean;
  useAlamat: boolean;
  useInstansi: boolean;
  useKeperluan: boolean;
  useWaktu: boolean;
  tokens: string[];
}

export function detectTemplateFields(templateIsi: string): DetectedTemplateFields {
  const text = templateIsi || '';
  const hasNama = /\{nama\}/i.test(text);
  const hasKontak = /\{kontak\}/i.test(text);
  const useIdentitas = /\{identitas\}/i.test(text);
  const useNisn = /\{nisn\}/i.test(text);
  const useNip = /\{nip\}/i.test(text);
  const usePangkatGolongan = /\{pangkat_golongan\}/i.test(text);
  const useNamaOrtu = /\{nama_ortu\}/i.test(text);
  const useKelas = /\{kelas\}/i.test(text);
  const useTahun = /\{tahun_ajaran\}/i.test(text);
  const useTtl = /\{ttl\}/i.test(text);
  const useAlamat = /\{alamat\}/i.test(text);
  const useInstansi = /\{instansi\}/i.test(text);
  const useKeperluan = /\{keperluan\}/i.test(text);
  const useWaktu = /\{(hari_tanggal|waktu)\}/i.test(text);

  const tokens: string[] = [];
  if (hasNama) tokens.push('{nama}');
  if (useIdentitas) tokens.push('{identitas}');
  if (useNisn) tokens.push('{nisn}');
  if (useNip) tokens.push('{nip}');
  if (usePangkatGolongan) tokens.push('{pangkat_golongan}');
  if (useNamaOrtu) tokens.push('{nama_ortu}');
  if (useKelas) tokens.push('{kelas}');
  if (useTahun) tokens.push('{tahun_ajaran}');
  if (useTtl) tokens.push('{ttl}');
  if (useAlamat) tokens.push('{alamat}');
  if (useInstansi) tokens.push('{instansi}');
  if (useKeperluan) tokens.push('{keperluan}');
  if (/\{hari_tanggal\}/i.test(text)) tokens.push('{hari_tanggal}');
  if (/\{waktu\}/i.test(text)) tokens.push('{waktu}');
  if (hasKontak) tokens.push('{kontak}');

  return {
    hasNama,
    hasKontak,
    useIdentitas,
    useNisn,
    useNip,
    usePangkatGolongan,
    useNamaOrtu,
    useKelas,
    useTahun,
    useTtl,
    useAlamat,
    useInstansi,
    useKeperluan,
    useWaktu,
    tokens,
  };
}

const CUSTOM_FIELDS_META_PREFIX = 'CUSTMETA:';

export interface CustomTemplateExtraMeta {
  nisn: string;
  nip: string;
  pangkatGolongan: string;
}

export function encodeCustomFieldsMeta(meta: Partial<CustomTemplateExtraMeta>): string {
  const clean = {
    nisn: String(meta.nisn || '').trim().slice(0, 40),
    nip: String(meta.nip || '').trim().slice(0, 40),
    pangkatGolongan: String(meta.pangkatGolongan || '').trim().slice(0, 120),
  };
  if (!clean.nisn && !clean.nip && !clean.pangkatGolongan) return '';
  return `${CUSTOM_FIELDS_META_PREFIX}${JSON.stringify(clean)}`;
}

export function parseCustomFieldsMeta(raw?: string | null): CustomTemplateExtraMeta {
  const str = String(raw || '').trim();
  if (!str.startsWith(CUSTOM_FIELDS_META_PREFIX)) {
    return { nisn: '', nip: '', pangkatGolongan: '' };
  }
  try {
    const parsed = JSON.parse(str.slice(CUSTOM_FIELDS_META_PREFIX.length)) as Partial<CustomTemplateExtraMeta>;
    return {
      nisn: String(parsed?.nisn || '').trim(),
      nip: String(parsed?.nip || '').trim(),
      pangkatGolongan: String(parsed?.pangkatGolongan || '').trim(),
    };
  } catch {
    return { nisn: '', nip: '', pangkatGolongan: '' };
  }
}

function isBlankPlaceholderValue(rawVal: string): boolean {
  const trimmed = rawVal.trim();
  if (!trimmed) return true;
  if (/^[\.\_\-\u2026\s]+$/.test(trimmed)) return true;
  if (/^(\[[^\]]*\]|<[^>]*>|\([^)]*isi[^)]*\))$/i.test(trimmed)) return true;
  return false;
}

export function convertCopiedTemplateText(rawText: string): {
  text: string;
  convertedCount: number;
  suggestedJudul: string;
  suggestedLblIdentitas: string;
  detected: DetectedTemplateFields;
} {
  let convertedCount = 0;
  let suggestedLblIdentitas = '';
  let text = String(rawText || '').replace(/\r\n/g, '\n');

  // Normalize explicit bracketed/angled variants into canonical tokens
  const bracketRules: Array<[RegExp, string]> = [
    [/[\[\{<]\s*nama(?:\s+lengkap|\s+siswa|\s+murid|\s+pegawai|\s+pemohon)?\s*[\]\}>]/gi, '{nama}'],
    [/[\[\{<]\s*nisn\s*[\]\}>]/gi, '{nisn}'],
    [/[\[\{<]\s*nip\s*[\]\}>]/gi, '{nip}'],
    [/[\[\{<]\s*(?:pangkat[\s,\/&]*(?:dan\s+)?(?:gol(?:ongan)?(?:[\s\/]*ruang)?)?|gol(?:ongan)?(?:[\s\/]*ruang)?)\s*[\]\}>]/gi, '{pangkat_golongan}'],
    [/[\[\{<]\s*(?:nama\s+)?(?:orang\s+tua(?:\s*\/\s*wali)?|ortu(?:\s*\/\s*wali)?|wali|ayah|ibu)\s*[\]\}>]/gi, '{nama_ortu}'],
    [/[\[\{<]\s*(?:nis|nim|nik|identitas|no\.?\s*identitas|nomor\s+identitas)\s*[\]\}>]/gi, '{identitas}'],
    [/[\[\{<]\s*(?:kelas|kelas\s*\/\s*jurusan|rombel)\s*[\]\}>]/gi, '{kelas}'],
    [/[\[\{<]\s*(?:tahun[\s_]+(?:ajaran|pelajaran))\s*[\]\}>]/gi, '{tahun_ajaran}'],
    [/[\[\{<]\s*(?:ttl|tempat[\s,\/&]*(?:tgl|tanggal)[\s]*lahir)\s*[\]\}>]/gi, '{ttl}'],
    [/[\[\{<]\s*(?:alamat(?:\s+lengkap|\s+sekarang)?)\s*[\]\}>]/gi, '{alamat}'],
    [/[\[\{<]\s*(?:instansi|asal\s+instansi|asal\s+sekolah|sekolah\s+asal|universitas|perguruan\s+tinggi)\s*[\]\}>]/gi, '{instansi}'],
    [/[\[\{<]\s*(?:keperluan(?:\s*\/\s*keterangan)?)\s*[\]\}>]/gi, '{keperluan}'],
    [/[\[\{<]\s*(?:hari[\s,\/_]*tanggal|tanggal\s+pelaksanaan)\s*[\]\}>]/gi, '{hari_tanggal}'],
    [/[\[\{<]\s*(?:waktu(?:\s+pelaksanaan)?)\s*[\]\}>]/gi, '{waktu}'],
    [/[\[\{<]\s*(?:kontak|no\.?\s*(?:wa|hp)|nomor\s+(?:wa|whatsapp|hp))\s*[\]\}>]/gi, '{kontak}'],
  ];

  for (const [pattern, replacement] of bracketRules) {
    text = text.replace(pattern, (match) => {
      if (match !== replacement) convertedCount += 1;
      return replacement;
    });
  }

  // Convert label : blank/dots/underscores/[isi] lines without altering fixed template text
  const labelRules: Array<{ match: RegExp; token: string; idLabel?: string }> = [
    { match: /^nama(?:\s+lengkap|\s+siswa|\s+murid|\s+pegawai|\s+pemohon)?$/i, token: '{nama}' },
    { match: /^nisn$/i, token: '{nisn}' },
    { match: /^nip$/i, token: '{nip}' },
    {
      match: /^(?:pangkat[\s,\/&]*(?:dan\s+)?(?:gol(?:ongan)?(?:[\s\/]*ruang)?)?|gol(?:ongan)?(?:[\s\/]*ruang)?)$/i,
      token: '{pangkat_golongan}',
    },
    {
      match: /^(?:nama\s+)?(?:orang\s+tua(?:\s*\/\s*wali)?|ortu(?:\s*\/\s*wali)?|wali|ayah|ibu)$/i,
      token: '{nama_ortu}',
    },
    { match: /^nis$/i, token: '{identitas}', idLabel: 'NIS' },
    { match: /^nim$/i, token: '{identitas}', idLabel: 'NIM' },
    { match: /^nik$/i, token: '{identitas}', idLabel: 'NIK' },
    { match: /^(?:no\.?\s*identitas|nomor\s+identitas|identitas)$/i, token: '{identitas}', idLabel: 'NISN / NIM / NIP' },
    { match: /^(?:kelas|kelas\s*\/\s*jurusan|rombel)$/i, token: '{kelas}' },
    { match: /^tahun\s+(?:ajaran|pelajaran)$/i, token: '{tahun_ajaran}' },
    { match: /^(?:tempat[\s,\/&]+(?:tgl\.?|tanggal)\s+lahir|ttl)$/i, token: '{ttl}' },
    { match: /^alamat(?:\s+lengkap|\s+sekarang|\s+domisili)?$/i, token: '{alamat}' },
    { match: /^(?:instansi|asal\s+instansi|sekolah\s+asal|asal\s+sekolah|perguruan\s+tinggi|universitas)$/i, token: '{instansi}' },
    { match: /^(?:keperluan|keperluan\s+surat|keterangan)$/i, token: '{keperluan}' },
    { match: /^(?:hari\s*[,\/]\s*tanggal|hari\s+dan\s+tanggal|tanggal\s+pelaksanaan)$/i, token: '{hari_tanggal}' },
    { match: /^(?:no\.?\s*(?:hp|wa|telepon)|nomor\s+(?:wa|whatsapp|hp)|kontak)$/i, token: '{kontak}' },
  ];

  const lines = text.split('\n').map((line) => {
    const colonMatch = line.match(/^(\s*)([^:\n]{2,45}?)(\s*:\s*)(.*)$/);
    if (!colonMatch) return line;
    const [, indent, rawLabel, sep, rawValue] = colonMatch;
    const cleanLabel = rawLabel.trim();
    if (!isBlankPlaceholderValue(rawValue)) return line;
    const rule = labelRules.find((r) => r.match.test(cleanLabel));
    if (!rule) return line;
    if (rule.idLabel && !suggestedLblIdentitas) suggestedLblIdentitas = rule.idLabel;
    convertedCount += 1;
    return `${indent}${rawLabel}${sep}${rule.token}`;
  });
  text = lines.join('\n');

  // Suggest uppercase heading from the first non-empty line if it looks like a letter title
  let suggestedJudul = '';
  const firstLine = text
    .split('\n')
    .map((l) => l.trim())
    .find(Boolean);
  if (
    firstLine &&
    firstLine.length >= 6 &&
    firstLine.length <= 80 &&
    !firstLine.includes(':') &&
    firstLine === firstLine.toUpperCase() &&
    /[A-Z]{4,}/.test(firstLine)
  ) {
    suggestedJudul = firstLine;
  }

  return {
    text,
    convertedCount,
    suggestedJudul,
    suggestedLblIdentitas,
    detected: detectTemplateFields(text),
  };
}

export function buildLetterBodyContent(
  req: LetterRequest,
  customTemplates: CustomTemplate[]
): { judul: string; nomorSurat: string; tglCetak: string; isCustom: boolean; customIsi: string } {
  const nomorSurat = formatNomorSuratLengkap(req);
  const tglCetak = req.tanggalCetak || getTanggalHariIniIndo();
  const jenis = req.jenis || 'Surat Keterangan';

  if (req.customTemplateId) {
    const tpl = customTemplates.find((t) => t.id === req.customTemplateId);
    if (tpl) {
      const waktuVal = req.tglPenelitian || req.lombaHariTanggal || req.izinHariTanggal || '-';
      const extraMeta = parseCustomFieldsMeta(req.siswaRekomendasi);
      const customIsi = applyTemplatePlaceholders(tpl.isi, {
        '{nama}': req.nama || '-',
        '{identitas}': req.identitas || extraMeta.nisn || extraMeta.nip || '-',
        '{nisn}': extraMeta.nisn || req.identitas || '-',
        '{nip}': extraMeta.nip || req.identitas || '-',
        '{pangkat_golongan}': extraMeta.pangkatGolongan || '-',
        '{nama_ortu}': req.namaOrtu || '-',
        '{kelas}': req.kelas || '-',
        '{tahun_ajaran}': req.tahunAjaran || '-',
        '{ttl}': req.ttl || '-',
        '{alamat}': req.alamat || '-',
        '{instansi}': req.instansi || '-',
        '{keperluan}': req.keperluan || '-',
        '{hari_tanggal}': waktuVal,
        '{waktu}': waktuVal,
        '{kontak}': req.kontak || '-',
      });
      return {
        judul: (tpl.judul || tpl.nama || jenis).toUpperCase(),
        nomorSurat,
        tglCetak,
        isCustom: true,
        customIsi,
      };
    }
  }

  const defaultJudul =
    isSuratTugasJenis(jenis)
      ? 'SURAT TUGAS'
      : jenis === 'Surat Balasan Kegiatan'
        ? 'SURAT IZIN / PERSETUJUAN KEGIATAN'
        : jenis === 'Surat Keterangan Telah Melakukan Penelitian'
          ? 'KETERANGAN PENELITIAN'
          : jenis === 'Surat Izin Mengikuti Lomba atau Kegiatan' ||
              jenis === 'Surat Izin Mengikuti Lomba / Kegiatan Murid' ||
              jenis === 'Surat Izin Mengikuti Lomba / Kegiatan Siswa'
            ? 'SURAT IZIN'
            : jenis === 'Surat Rekomendasi' ||
                jenis === 'Surat Rekomendasi Lomba Murid' ||
                jenis === 'Surat Rekomendasi Lomba Siswa'
              ? 'SURAT REKOMENDASI'
              : isIzinKeluarJenis(jenis)
                ? 'SURAT KETERANGAN IZIN MENINGGALKAN KELAS/MADRASAH'
                : jenis === 'Surat Keterangan Tidak Terbit SKHU' ||
                    jenis === 'Surat Keterangan Kelas XII' ||
                    jenis === 'Surat Keterangan Lulus' ||
                    jenis === 'Surat Keterangan Aktif Murid' ||
                    jenis === 'Surat Keterangan Aktif Siswa' ||
                    isKesalahanIjazahJenis(jenis) ||
                    jenis === PERBAIKAN_IDENTITAS_JENIS_LABEL
                  ? 'SURAT KETERANGAN'
                  : jenis.toUpperCase();

  return {
    judul: defaultJudul,
    nomorSurat,
    tglCetak,
    isCustom: false,
    customIsi: '',
  };
}

// ==================== SURAT LOMBA, WA GURU & SHARE HELPERS ====================

export function normalizeWaTo62(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('08')) return `62${digits.slice(1)}`;
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export function isSuratLomba(letter: Pick<IncomingLetter, 'kategoriSurat'> | null | undefined): boolean {
  return String(letter?.kategoriSurat || '').trim() === 'Undangan/Proposal Lomba';
}

export function getKategoriSuratDisplay(
  letter: Pick<IncomingLetter, 'kategoriSurat' | 'kategoriSuratLainnya'> | null | undefined
): string {
  const kat = String(letter?.kategoriSurat || '').trim();
  if (!kat) return '';
  if (kat === 'Lainnya') {
    const custom = String(letter?.kategoriSuratLainnya || '').trim();
    return custom || 'Lainnya';
  }
  return kat;
}

export function getBidangLombaDisplay(
  letter: Pick<IncomingLetter, 'bidangLomba' | 'bidangLombaLainnya'> | null | undefined
): string {
  const bid = String(letter?.bidangLomba || '').trim();
  if (!bid) return '';
  if (bid === 'Lainnya') {
    const custom = String(letter?.bidangLombaLainnya || '').trim();
    return custom || 'Lainnya';
  }
  return bid;
}

export function formatIsoDateIndo(dateStr: string): string {
  const clean = String(dateStr || '').trim();
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return clean || '-';
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11 || !day || !year) return clean;
  return `${day} ${BULAN_INDO[monthIdx]} ${year}`;
}

export function getDaysUntilDeadline(dateStr: string, now: Date = new Date()): number | null {
  const clean = String(dateStr || '').trim();
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const target = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / 86400000);
}

export function getDeadlineBadgeInfo(
  dateStr: string,
  now: Date = new Date()
): { label: string; isUrgent: boolean; isPast: boolean; days: number | null } {
  const days = getDaysUntilDeadline(dateStr, now);
  if (days === null) {
    return { label: '', isUrgent: false, isPast: false, days: null };
  }
  if (days < 0) {
    return { label: `Terlewat ${Math.abs(days)} hari`, isUrgent: true, isPast: true, days };
  }
  if (days === 0) {
    return { label: 'Hari ini!', isUrgent: true, isPast: false, days };
  }
  if (days <= 3) {
    return { label: `H-${days} (Segera)`, isUrgent: true, isPast: false, days };
  }
  return { label: `${days} hari lagi`, isUrgent: false, isPast: false, days };
}

export function generateShareToken(length = 28): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  let out = '';
  const globalCrypto = typeof crypto !== 'undefined' ? crypto : null;
  if (globalCrypto && typeof globalCrypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(length);
    globalCrypto.getRandomValues(bytes);
    for (let i = 0; i < length; i++) {
      out += alphabet[bytes[i] % alphabet.length];
    }
    return out;
  }
  for (let i = 0; i < length; i++) {
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return out;
}

export function buildLombaShareUrl(token: string, origin?: string): string {
  const base =
    (origin || (typeof window !== 'undefined' ? window.location.origin : '')).replace(/\/+$/, '');
  return `${base}/?share=${encodeURIComponent(token)}`;
}

export function buildGuruWaMessage(params: {
  guruTujuan: string;
  instansi: string;
  pengirim: string;
  perihal: string;
  bidangLomba: string;
  tingkatLomba: string;
  batasPendaftaran: string;
  instruksi: string;
  shareUrl: string;
}): string {
  const batas = params.batasPendaftaran ? formatIsoDateIndo(params.batasPendaftaran) : '-';
  const bidang = params.bidangLomba || '-';
  const tingkat = params.tingkatLomba || '-';
  const instansi = params.instansi || '-';
  const pengirim = params.pengirim || '-';
  const instruksi = params.instruksi || 'Mohon ditindaklanjuti sesuai arahan pimpinan.';
  return [
    '*PEMBERITAHUAN DISPOSISI SURAT LOMBA - MAN 2 KOTA MAKASSAR*',
    '',
    `Kepada Yth.: ${params.guruTujuan || '-'}`,
    `Instansi Penyelenggara: ${instansi} (Kontak: ${pengirim})`,
    `Perihal/Judul Lomba: ${params.perihal || '-'}`,
    `Bidang & Tingkat: ${bidang} (${tingkat})`,
    `Batas Pendaftaran: ${batas}`,
    `Instruksi Waka Humas: ${instruksi}`,
    `Tautan Akses Surat & Lampiran: ${params.shareUrl}`,
  ].join('\n');
}

export function mergeLetterWithShare(
  letter: IncomingLetter,
  share?: LetterShare | null
): IncomingLetter {
  if (!share) return letter;
  const hasNewerShareStatus = Boolean(share.guruStatus);
  return {
    ...letter,
    shareToken: letter.shareToken || share.token,
    guruWa: letter.guruWa || share.guruWa,
    guruWaSentAt: letter.guruWaSentAt || share.guruWaSentAt,
    guruStatus: hasNewerShareStatus ? share.guruStatus : letter.guruStatus,
    guruAlasan: hasNewerShareStatus ? share.guruAlasan : letter.guruAlasan,
    guruKonfirmasiAt: hasNewerShareStatus ? share.guruKonfirmasiAt : letter.guruKonfirmasiAt,
  };
}

export interface DefaultWaTarget {
  phone: string;
  raw: string;
  source: 'guru' | 'profile' | 'none';
  label: string;
}

function isLeadershipOrAdminStaffName(staffName: string, role?: string): boolean {
  if (role === 'admin') return true;
  const s = String(staffName || '').trim().toLowerCase();
  if (!s) return false;
  return /(kepala\s+madrasah|wakil\s+kepala|wakamad|\bwaka\b|kepala\s+tata\s+usaha|\bktu\b|admin\s+ptsp)/.test(s);
}

export function resolveDefaultWaTarget(
  letter: Pick<IncomingLetter, 'guruWa' | 'tujuan' | 'riwayat_disposisi'> & { kontak?: string },
  staffList: Array<{ id: string; name: string; email?: string; role?: string }> = [],
  profilesMap: Record<string, { noHp?: string; namaLengkap?: string }> = {}
): DefaultWaTarget {
  const savedGuru = normalizeWaTo62(letter.guruWa || '');
  if (savedGuru.length >= 9) {
    return {
      phone: savedGuru,
      raw: letter.guruWa || savedGuru,
      source: 'guru',
      label: 'Nomor WA pembina/guru tersimpan',
    };
  }

  const latestDisp =
    Array.isArray(letter.riwayat_disposisi) && letter.riwayat_disposisi.length > 0
      ? letter.riwayat_disposisi[letter.riwayat_disposisi.length - 1]
      : null;
  const targetRaw = String(latestDisp?.tujuan || letter.tujuan || '').trim();
  const targetLower = targetRaw.toLowerCase();
  const strippedTarget = stripTargetCategoryPrefix(targetLower);

  if (targetLower && staffList.length > 0 && !isLeadershipOrAdminStaffName(targetLower)) {
    const matchedStaff = staffList.find((s) => {
      const staffName = String(s.name || '').trim().toLowerCase();
      if (!staffName || isLeadershipOrAdminStaffName(staffName, s.role)) return false;
      const prof = profilesMap[s.id];
      const profPhone = normalizeWaTo62(prof?.noHp || '');
      if (profPhone.length < 9) return false;
      if (staffName === targetLower || staffName === strippedTarget) return true;
      const profName = String(prof?.namaLengkap || '').trim().toLowerCase();
      if (profName && (profName === targetLower || profName === strippedTarget)) return true;
      return doesTargetMatchPejabat(targetRaw, staffName);
    });
    if (matchedStaff) {
      const prof = profilesMap[matchedStaff.id];
      const raw = String(prof?.noHp || '').trim();
      const phone = normalizeWaTo62(raw);
      if (phone.length >= 9) {
        return {
          phone,
          raw,
          source: 'profile',
          label: prof?.namaLengkap?.trim() || matchedStaff.name,
        };
      }
    }
  }

  return {
    phone: '',
    raw: '',
    source: 'none',
    label: '',
  };
}

export function getEffectiveLombaStatusLabel(
  letter: Pick<IncomingLetter, 'status' | 'guruStatus' | 'balasanAdminPesan'>
): string {
  if (letter.guruStatus === 'Diterima') return 'Diterima Guru';
  if (letter.guruStatus) return letter.guruStatus;
  if (
    letter.status === 'Selesai' ||
    letter.status === STATUS_DITERUSKAN_GURU_WA ||
    letter.status === STATUS_DITERUSKAN_LANGSUNG_WA ||
    hasAdminBalasSelesai(letter)
  ) {
    return 'Sudah Diinfokan / Selesai';
  }
  return letter.status || 'Menunggu Verifikasi';
}

export function getLetterMonthYearKey(letter: Pick<IncomingLetter, 'timestamp' | 'tanggal'>): string {
  const d = letter.timestamp ? new Date(letter.timestamp) : null;
  if (d && !Number.isNaN(d.getTime())) {
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${d.getFullYear()}-${mm}`;
  }
  const parts = String(letter.tanggal || '').match(/([A-Za-z]+)\s+(\d{4})/);
  if (parts) {
    const idx = BULAN_INDO.findIndex((b) => b.toLowerCase() === parts[1].toLowerCase());
    if (idx >= 0) {
      return `${parts[2]}-${String(idx + 1).padStart(2, '0')}`;
    }
  }
  return '';
}

export function formatMonthYearKeyLabel(key: string): string {
  const match = String(key || '').match(/^(\d{4})-(\d{2})$/);
  if (!match) return key;
  const idx = Number(match[2]) - 1;
  return `${BULAN_INDO[idx] || match[2]} ${match[1]}`;
}

export type TimelineItemKind =
  | 'forward'
  | 'disposisi'
  | 'lembar_disposisi'
  | 'teruskan_admin'
  | 'wa_direct'
  | 'wa_admin'
  | 'selesai_langsung'
  | 'balas_selesai'
  | 'acc'
  | 'tolak'
  | 'guru_confirm'
  | 'other';

export interface TimelineItem {
  id: string;
  kind: TimelineItemKind;
  badge: string;
  waktu: string;
  body: string;
  catatan?: string;
}

export function buildUnifiedLetterTimeline(params: {
  entries?: RiwayatDisposisiEntry[];
  riwayat?: RiwayatEntry[];
  guruStatus?: string;
  guruAlasan?: string;
  guruKonfirmasiAt?: string;
  fallbackJabatan?: string;
  staffList?: Array<{ id: string; name: string }>;
  profilesMap?: Record<string, { namaLengkap?: string }>;
}): TimelineItem[] {
  const rawRiwayat = Array.isArray(params.riwayat) ? params.riwayat : [];
  const rawDisp = Array.isArray(params.entries)
    ? [...params.entries].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0))
    : [];
  const usedDispIdx = new Set<number>();
  const items: TimelineItem[] = [];
  let dispCounter = 0;

  const findMatchingDisp = (r: RiwayatEntry, predicate?: (d: RiwayatDisposisiEntry) => boolean) => {
    const idx = rawDisp.findIndex((d, i) => {
      if (usedDispIdx.has(i)) return false;
      if (predicate && !predicate(d)) return false;
      if (d.waktu && r.tanggal && d.waktu === r.tanggal) return true;
      return false;
    });
    if (idx >= 0) {
      usedDispIdx.add(idx);
      return rawDisp[idx];
    }
    return null;
  };

  const resolveOleh = (rawOleh: string, keHint?: string) => {
    const hint =
      keHint && isLeadershipRoleLabel(keHint) ? keHint : params.fallbackJabatan;
    return resolveActorJabatan(rawOleh, hint, params.staffList, params.profilesMap);
  };

  rawRiwayat.forEach((r, idx) => {
    const aksi = String(r.aksi || '').trim();
    const ke = String(r.ke || '').trim();
    const oleh = resolveOleh(r.oleh || 'Sistem', ke);
    const catatan = normalizeTindakLanjutSpelling(String(r.catatan || '').trim());
    const waktu = String(r.tanggal || '').trim();
    const aksiLower = aksi.toLowerCase();

    if (isAdminForwardEntry(r)) {
      items.push({
        id: `riw-${idx}-${waktu}`,
        kind: 'forward',
        badge: 'Diteruskan Admin PTSP',
        waktu,
        body: aksi,
        catatan: catatan || undefined,
      });
      return;
    }

    if (/lembar disposisi telah diisi/i.test(aksiLower)) {
      items.push({
        id: `riw-${idx}-${waktu}`,
        kind: 'lembar_disposisi',
        badge: 'Lembar Disposisi Diisi',
        waktu,
        body: aksi,
        catatan: catatan || undefined,
      });
      return;
    }

    if (/diteruskan langsung.*wa/i.test(aksiLower)) {
      const waMatch = catatan.match(/WA:\s*([+\d]+)/i);
      const waInfo = waMatch ? waMatch[1] : '';
      const targetPart =
        ke && !isLeadershipRoleLabel(ke)
          ? ` kepada ${ke}`
          : '';
      const waSuffix = waInfo && !targetPart.includes(waInfo) ? ` ke ${waInfo}` : '';
      items.push({
        id: `riw-${idx}-${waktu}`,
        kind: 'wa_direct',
        badge: 'Diteruskan Langsung via WA · Selesai',
        waktu,
        body: `${oleh} meneruskan surat langsung via WA${targetPart}${waSuffix} — Selesai.`,
        catatan: catatan && !/^WA:\s*[+\d]+/i.test(catatan) ? catatan : undefined,
      });
      return;
    }

    if (/diteruskan ke guru.*wa/i.test(aksiLower)) {
      const waMatch = catatan.match(/WA:\s*([+\d]+)/i);
      const waInfo = waMatch ? waMatch[1] : '';
      const targetPart = ke ? ` kepada ${ke}` : '';
      const waSuffix = waInfo && !targetPart.includes(waInfo) ? ` ke ${waInfo}` : '';
      items.push({
        id: `riw-${idx}-${waktu}`,
        kind: 'wa_admin',
        badge: 'Diteruskan Admin via WA · Selesai',
        waktu,
        body: `${oleh} meneruskan surat via WA${targetPart}${waSuffix} — Selesai.`,
        catatan: catatan && !/^WA:\s*[+\d]+/i.test(catatan) ? catatan : undefined,
      });
      return;
    }

    if (/teruskan ke admin ptsp/i.test(aksiLower)) {
      const matched = findMatchingDisp(r);
      const actor = matched
        ? resolveActorJabatan(matched.jabatan || matched.namaLengkap, params.fallbackJabatan, params.staffList, params.profilesMap)
        : oleh;
      const target = matched?.tujuan || ke || 'Guru / Pembina Tujuan';
      const note = normalizeTindakLanjutSpelling(String(matched?.catatan || catatan || '').trim());
      items.push({
        id: `riw-${idx}-${waktu}`,
        kind: 'teruskan_admin',
        badge: 'Teruskan ke Admin PTSP · Menunggu WA',
        waktu: matched?.waktu || waktu,
        body: `${actor} meneruskan kepada ${target} melalui Admin PTSP untuk diinfokan via WA — Catatan: ${note || '-'}`,
      });
      return;
    }

    if (/diinfokan.*selesai|selesai.*langsung/i.test(aksiLower)) {
      const matched = findMatchingDisp(r, (d) =>
        /diinfokan langsung \(selesai\)/i.test(d.tujuan || '')
      );
      const actor = matched
        ? resolveActorJabatan(matched.jabatan || matched.namaLengkap, params.fallbackJabatan, params.staffList, params.profilesMap)
        : oleh;
      const note = normalizeTindakLanjutSpelling(String(matched?.catatan || catatan || '').trim());
      items.push({
        id: `riw-${idx}-${waktu}`,
        kind: 'selesai_langsung',
        badge: 'Selesai · Diinfokan Langsung',
        waktu: matched?.waktu || waktu,
        body: `Sudah diinfokan langsung & diselesaikan oleh ${actor} pada ${matched?.waktu || waktu} — Catatan: ${note || '-'}`,
      });
      return;
    }

    if (aksiLower === 'disposisi') {
      const matched = findMatchingDisp(
        r,
        (d) => !/diinfokan langsung \(selesai\)/i.test(d.tujuan || '')
      );
      dispCounter += 1;
      if (matched) {
        items.push({
          id: `riw-${idx}-${waktu}`,
          kind: 'disposisi',
          badge: `Disposisi #${dispCounter}`,
          waktu: matched.waktu || waktu,
          body: formatRiwayatDisposisiLine(matched),
        });
      } else {
        items.push({
          id: `riw-${idx}-${waktu}`,
          kind: 'disposisi',
          badge: `Disposisi #${dispCounter}`,
          waktu,
          body: `Telah didisposisikan oleh ${oleh} kepada ${ke || '-'} pada ${waktu} — Catatan: ${catatan || '-'}`,
        });
      }
      return;
    }

    if (/balasan admin/i.test(aksiLower)) {
      items.push({
        id: `riw-${idx}-${waktu}`,
        kind: 'balas_selesai',
        badge: 'Balasan Admin · Selesai',
        waktu,
        body: `${oleh} menandai surat selesai${catatan ? ` — ${catatan}` : '.'}`,
      });
      return;
    }

    if (/\bacc\b|disetujui/i.test(aksiLower)) {
      items.push({
        id: `riw-${idx}-${waktu}`,
        kind: 'acc',
        badge: 'Disetujui / ACC',
        waktu,
        body: `${oleh} menyetujui surat${ke ? ` (diteruskan ke ${ke})` : ''}${catatan ? ` — Catatan: ${catatan}` : '.'}`,
      });
      return;
    }

    if (/ditolak|\btolak\b/i.test(aksiLower)) {
      items.push({
        id: `riw-${idx}-${waktu}`,
        kind: 'tolak',
        badge: 'Ditolak',
        waktu,
        body: `${oleh} menolak surat${catatan ? ` — Alasan: ${catatan}` : '.'}`,
      });
      return;
    }

    items.push({
      id: `riw-${idx}-${waktu}`,
      kind: 'other',
      badge: aksi || 'Progres Surat',
      waktu,
      body: `${oleh}${ke ? ` → ${ke}` : ''}${catatan ? ` — ${catatan}` : ''}`,
    });
  });

  // Legacy entries present only in riwayat_disposisi without a matching riwayat entry
  rawDisp.forEach((d, idx) => {
    if (usedDispIdx.has(idx)) return;
    const isDirectDone = /diinfokan langsung \(selesai\)/i.test(d.tujuan || '');
    if (isDirectDone) {
      items.push({
        id: `disp-${d.timestamp}-${idx}`,
        kind: 'selesai_langsung',
        badge: 'Selesai · Diinfokan Langsung',
        waktu: d.waktu,
        body: `Sudah diinfokan langsung & diselesaikan oleh ${formatDisplayRoleOrName(d.namaLengkap)} (${formatDisplayRoleOrName(d.jabatan)}) pada ${d.waktu} — Catatan: ${String(d.catatan || '').trim() || '-'}`,
      });
      return;
    }
    dispCounter += 1;
    items.push({
      id: `disp-${d.timestamp}-${idx}`,
      kind: 'disposisi',
      badge: `Disposisi #${dispCounter}`,
      waktu: d.waktu,
      body: formatRiwayatDisposisiLine(d),
    });
  });

  if (params.guruStatus) {
    const label =
      params.guruStatus === 'Diterima' ? 'Telah Diterima' : params.guruStatus;
    items.push({
      id: `guru-confirm-${params.guruKonfirmasiAt || 'latest'}`,
      kind: 'guru_confirm',
      badge: `Konfirmasi Guru · ${label}`,
      waktu: params.guruKonfirmasiAt || '',
      body: `Guru/pembina mengonfirmasi: ${label}.${params.guruAlasan ? ` Alasan/Catatan: ${params.guruAlasan}` : ''}`,
    });
  }

  return items;
}

export function isMutasiMasuk(
  letter: Pick<IncomingLetter, 'kategoriSurat'> | null | undefined
): boolean {
  return String(letter?.kategoriSurat || '').trim() === MUTASI_MASUK_KATEGORI;
}

export function validateGoogleDriveUrl(
  raw: string
): { valid: boolean; normalized: string; message?: string } {
  const trimmed = String(raw || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      normalized: '',
      message: 'Link Google Drive wajib diisi.',
    };
  }
  let candidate = trimmed;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(candidate)) {
    if (/^(drive|docs)\.google\.com\//i.test(candidate)) {
      candidate = `https://${candidate}`;
    } else {
      return {
        valid: false,
        normalized: '',
        message: 'Masukkan tautan Google Drive yang valid (contoh: https://drive.google.com/drive/folders/...).',
      };
    }
  }
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      valid: false,
      normalized: '',
      message: 'Format URL tidak valid. Pastikan diawali https://drive.google.com/...',
    };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      normalized: '',
      message: 'Gunakan tautan https:// Google Drive yang aman.',
    };
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== 'drive.google.com' && host !== 'docs.google.com') {
    return {
      valid: false,
      normalized: '',
      message: 'Tautan harus berasal dari Google Drive (drive.google.com atau docs.google.com).',
    };
  }
  const hasResource = parsed.pathname.length > 1 || parsed.search.includes('id=');
  if (!hasResource) {
    return {
      valid: false,
      normalized: '',
      message: 'Tempelkan tautan folder atau file Google Drive yang spesifik, bukan halaman utama.',
    };
  }
  parsed.protocol = 'https:';
  const normalized = parsed.toString();
  if (normalized.length > 500) {
    return {
      valid: false,
      normalized: '',
      message: 'Tautan terlalu panjang (maksimal 500 karakter).',
    };
  }
  return { valid: true, normalized };
}

export function getSafeDriveHref(raw: string | null | undefined): string {
  const res = validateGoogleDriveUrl(String(raw || ''));
  return res.valid ? res.normalized : '';
}

export interface MutasiMasukMeta {
  driveLink: string;
  kelasTujuan: string;
  namaOrtu: string;
  alamatPemohon: string;
}

const MUTASI_META_PREFIX = 'MUTASI_META:';

export function encodeMutasiMeta(meta: MutasiMasukMeta): string {
  return `${MUTASI_META_PREFIX}${JSON.stringify({
    driveLink: truncate(meta.driveLink, 500),
    kelasTujuan: truncate(meta.kelasTujuan, 20),
    namaOrtu: truncate(meta.namaOrtu, 120),
    alamatPemohon: truncate(meta.alamatPemohon, 300),
  })}`;
}

export function parseMutasiMeta(
  letter:
    | Partial<
        Pick<
          IncomingLetter,
          'driveLink' | 'kelasTujuan' | 'namaOrtu' | 'alamatPemohon' | 'fileData'
        >
      >
    | null
    | undefined
): MutasiMasukMeta {
  let parsedDrive = '';
  let parsedKelas = '';
  let parsedOrtu = '';
  let parsedAlamat = '';

  const rawFileData = String(letter?.fileData || '').trim();
  if (rawFileData.startsWith(MUTASI_META_PREFIX)) {
    try {
      const obj = JSON.parse(rawFileData.slice(MUTASI_META_PREFIX.length)) as Record<string, unknown>;
      if (obj && typeof obj === 'object') {
        parsedDrive = typeof obj.driveLink === 'string' ? obj.driveLink : '';
        parsedKelas = typeof obj.kelasTujuan === 'string' ? obj.kelasTujuan : '';
        parsedOrtu = typeof obj.namaOrtu === 'string' ? obj.namaOrtu : '';
        parsedAlamat = typeof obj.alamatPemohon === 'string' ? obj.alamatPemohon : '';
      }
    } catch {
      // Ignore malformed metadata
    }
  } else if (rawFileData) {
    parsedDrive = getSafeDriveHref(rawFileData);
  }

  const driveCandidate = String(letter?.driveLink || parsedDrive || '').trim();
  return {
    driveLink: getSafeDriveHref(driveCandidate),
    kelasTujuan: String(letter?.kelasTujuan || parsedKelas || '').trim(),
    namaOrtu: String(letter?.namaOrtu || parsedOrtu || '').trim(),
    alamatPemohon: String(letter?.alamatPemohon || parsedAlamat || '').trim(),
  };
}

export function formatLembarDisposisiRiwayatMessage(
  namaLengkap: string,
  jabatan: string,
  waktu: string
): string {
  const cleanNama = String(namaLengkap || '').trim();
  const cleanJabatan = String(jabatan || '').trim();
  const actor =
    cleanNama && cleanJabatan && !cleanNama.toLowerCase().includes(cleanJabatan.toLowerCase())
      ? `${cleanNama} (${cleanJabatan})`
      : cleanNama || cleanJabatan || 'Pimpinan';
  const cleanWaktu = String(waktu || '').trim() || '-';
  return `Lembar disposisi telah diisi oleh ${actor} pada ${cleanWaktu}.`;
}

export function canEditSavedLembarDisposisi(
  saved: Pick<SavedLembarDisposisi, 'disimpanOleh' | 'disimpanJabatan'> | null | undefined,
  canSave: boolean,
  currentNama: string,
  currentJabatan: string
): boolean {
  if (!canSave) return false;
  if (!saved) return true;
  const savedOleh = String(saved.disimpanOleh || '').trim().toLowerCase();
  const savedJab = String(saved.disimpanJabatan || '').trim().toLowerCase();
  const meNama = String(currentNama || '').trim().toLowerCase();
  const meJab = String(currentJabatan || '').trim().toLowerCase();
  if (savedOleh && meNama && savedOleh === meNama) return true;
  if (savedJab && meJab && savedJab === meJab) return true;
  return false;
}

export function encodeCutiMeta(meta: CutiMeta): string {
  const compact: Record<string, string> = {
    nama: String(meta.nama || '').trim(),
    nip: String(meta.nip || '').trim(),
    jabatan: String(meta.jabatan || '').trim(),
    masaKerja: String(meta.masaKerja || '').trim(),
    unitKerja: String(meta.unitKerja || '').trim() || 'MAN 2 Kota Makassar',
    golPangkat: String(meta.golPangkat || '').trim(),
    jenisCutiId: meta.jenisCutiId || '1',
    alasanCuti: String(meta.alasanCuti || '').trim(),
    lamaCuti: String(meta.lamaCuti || '').trim(),
    tglMulai: String(meta.tglMulai || '').trim(),
    tglSelesai: String(meta.tglSelesai || '').trim(),
    alamatCuti: String(meta.alamatCuti || '').trim(),
    telpon: String(meta.telpon || '').trim(),
    tglSurat: String(meta.tglSurat || '').trim(),
  };
  if (meta.tglMulaiIso) compact.tglMulaiIso = meta.tglMulaiIso;
  if (meta.tglSelesaiIso) compact.tglSelesaiIso = meta.tglSelesaiIso;
  return `CUTI_META:${JSON.stringify(compact)}`.slice(0, 4000);
}

const VALID_CUTI_DECISIONS = new Set<CutiKeputusan>([
  '',
  'DISETUJUI',
  'PERUBAHAN',
  'DITANGGUHKAN',
  'TIDAK_DISETUJUI',
]);

export function encodeCutiDecisionCompact(params: {
  pertimbanganAtasan?: CutiKeputusan;
  keputusanPejabat?: CutiKeputusan;
  catatanN2Sisa?: string;
  catatanN1Sisa?: string;
  catatanNSisa?: string;
}): string {
  const parts = [
    `A:${params.pertimbanganAtasan || ''}`,
    `P:${params.keputusanPejabat || ''}`,
    `N2:${String(params.catatanN2Sisa || '').replace(/[|:]/g, '').trim().slice(0, 12)}`,
    `N1:${String(params.catatanN1Sisa || '').replace(/[|:]/g, '').trim().slice(0, 12)}`,
    `N:${String(params.catatanNSisa || '').replace(/[|:]/g, '').trim().slice(0, 12)}`,
  ];
  return parts.join('|').slice(0, 120);
}

export function parseCutiDecisionCompact(raw?: string): {
  pertimbanganAtasan: CutiKeputusan;
  keputusanPejabat: CutiKeputusan;
  catatanN2Sisa: string;
  catatanN1Sisa: string;
  catatanNSisa: string;
} {
  const out = {
    pertimbanganAtasan: '' as CutiKeputusan,
    keputusanPejabat: '' as CutiKeputusan,
    catatanN2Sisa: '',
    catatanN1Sisa: '',
    catatanNSisa: '',
  };
  const s = String(raw || '').trim();
  if (!s.includes(':')) return out;
  for (const token of s.split('|')) {
    const idx = token.indexOf(':');
    if (idx < 0) continue;
    const key = token.slice(0, idx).trim();
    const val = token.slice(idx + 1).trim();
    if (key === 'A' && VALID_CUTI_DECISIONS.has(val as CutiKeputusan)) {
      out.pertimbanganAtasan = val as CutiKeputusan;
    } else if (key === 'P' && VALID_CUTI_DECISIONS.has(val as CutiKeputusan)) {
      out.keputusanPejabat = val as CutiKeputusan;
    } else if (key === 'N2') out.catatanN2Sisa = val;
    else if (key === 'N1') out.catatanN1Sisa = val;
    else if (key === 'N') out.catatanNSisa = val;
  }
  return out;
}

export function normalizeCutiConfig(
  raw?: Partial<CutiConfig> | null,
  ttdConfig?: Partial<TtdConfig> | null
): CutiConfig {
  const src = raw && typeof raw === 'object' ? raw : null;
  const kepala = getPejabatKepalaConfig(ttdConfig);
  const hasCustomAtasan = Boolean(src && String(src.atasanNama ?? '').trim());
  const hasCustomPejabat = Boolean(src && String(src.pejabatNama ?? '').trim());
  return {
    atasanNama: hasCustomAtasan
      ? String(src?.atasanNama ?? '').trim()
      : kepala.nama || DEFAULT_CUTI_CONFIG.atasanNama,
    atasanNip: hasCustomAtasan
      ? String(src?.atasanNip ?? '').trim()
      : kepala.nip || DEFAULT_CUTI_CONFIG.atasanNip,
    pejabatJabatan:
      String(src?.pejabatJabatan ?? '').trim() || DEFAULT_CUTI_PEJABAT.jabatan,
    pejabatNama: hasCustomPejabat
      ? String(src?.pejabatNama ?? '').trim()
      : DEFAULT_CUTI_PEJABAT.nama,
    pejabatNip: hasCustomPejabat
      ? String(src?.pejabatNip ?? '').trim()
      : DEFAULT_CUTI_PEJABAT.nip,
  };
}

export function parseCutiMeta(
  source?: Partial<LetterRequest> | null,
  ttdConfig?: Partial<TtdConfig> | null,
  cutiConfig?: Partial<CutiConfig> | null
): CutiMeta {
  const raw = String(source?.siswaRekomendasi || '').trim();
  let parsed: Record<string, string> = {};
  if (raw.startsWith('CUTI_META:')) {
    try {
      const obj = JSON.parse(raw.slice('CUTI_META:'.length));
      if (obj && typeof obj === 'object') parsed = obj;
    } catch {
      parsed = {};
    }
  }
  const decision = parseCutiDecisionCompact(source?.nomorResi);
  const cutiCfg = normalizeCutiConfig(cutiConfig, ttdConfig);
  const validIds = new Set<string>(CUTI_JENIS_OPTIONS.map((o) => o.id));
  const rawId = String(parsed.jenisCutiId || '').trim();
  const jenisCutiId: CutiJenisId = (validIds.has(rawId)
    ? rawId
    : (() => {
        const shortMatch = CUTI_JENIS_OPTIONS.find(
          (o) => o.short.toLowerCase() === String(source?.jenisPpl || '').trim().toLowerCase()
        );
        return shortMatch?.id || '1';
      })()) as CutiJenisId;

  return {
    nama: String(parsed.nama || source?.nama || '').trim(),
    nip: String(parsed.nip || source?.identitas || '').trim(),
    jabatan: String(parsed.jabatan || source?.kelas || '').trim(),
    masaKerja: String(parsed.masaKerja || source?.tahunAjaran || '').trim(),
    unitKerja: String(parsed.unitKerja || source?.instansi || 'MAN 2 Kota Makassar').trim(),
    golPangkat: String(parsed.golPangkat || source?.prodi || '').trim(),
    jenisCutiId,
    alasanCuti: String(parsed.alasanCuti || source?.keperluan || '').trim(),
    lamaCuti: String(parsed.lamaCuti || source?.jamKeluar || '').trim(),
    tglMulai: String(parsed.tglMulai || source?.noKemenag || '').trim(),
    tglSelesai: String(parsed.tglSelesai || source?.tglKemenag || '').trim(),
    tglMulaiIso: parsed.tglMulaiIso || '',
    tglSelesaiIso: parsed.tglSelesaiIso || '',
    alamatCuti: String(parsed.alamatCuti || source?.alamat || '').trim(),
    telpon: String(parsed.telpon || source?.kontak || '').trim(),
    tglSurat: String(parsed.tglSurat || source?.tanggalPengajuan || getTanggalHariIniIndo()).trim(),
    catatanN2Sisa: decision.catatanN2Sisa,
    catatanN1Sisa: decision.catatanN1Sisa,
    catatanNSisa: decision.catatanNSisa,
    pertimbanganAtasan: decision.pertimbanganAtasan,
    atasanLabel: 'Atasan Langsung',
    atasanNama: cutiCfg.atasanNama,
    atasanNip: cutiCfg.atasanNip,
    keputusanPejabat: decision.keputusanPejabat,
    pejabatJabatan: cutiCfg.pejabatJabatan,
    pejabatNama: cutiCfg.pejabatNama,
    pejabatNip: cutiCfg.pejabatNip,
  };
}

export function getCutiJenisLabel(jenisCutiId: CutiJenisId | string): string {
  const found = CUTI_JENIS_OPTIONS.find((o) => o.id === String(jenisCutiId));
  return found ? found.full : CUTI_JENIS_OPTIONS[0].full;
}

export function computeCutiDaysIndo(startIso: string, endIso: string): string {
  const m1 = String(startIso || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const m2 = String(endIso || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m1 || !m2) return '';
  const d1 = Date.UTC(Number(m1[1]), Number(m1[2]) - 1, Number(m1[3]));
  const d2 = Date.UTC(Number(m2[1]), Number(m2[2]) - 1, Number(m2[3]));
  if (d2 < d1) return '';
  const diffDays = Math.floor((d2 - d1) / (1000 * 60 * 60 * 24)) + 1;
  return `${diffDays} Hari`;
}

// ==================== DUMAS (ADUAN MASYARAKAT) ====================
export const DUMAS_META_PREFIX = 'DUMASMETA:';

export function encodeDumasMeta(meta: Pick<DumasMeta, 'tanggalAduan' | 'kejadian' | 'saran'>): string {
  const maxEncodedLen = 4000;
  const tanggalAduan = truncate(meta.tanggalAduan, 40);
  let kejadian = truncate(meta.kejadian, 2400);
  let saran = truncate(meta.saran, 1200);

  const encode = () => `${DUMAS_META_PREFIX}${JSON.stringify({ tanggalAduan, kejadian, saran })}`;
  let encoded = encode();

  while (encoded.length > maxEncodedLen && saran.length > 0) {
    const excess = encoded.length - maxEncodedLen;
    saran = saran.slice(0, Math.max(0, saran.length - Math.max(excess, 16))).trimEnd();
    encoded = encode();
  }

  while (encoded.length > maxEncodedLen && kejadian.length > 0) {
    const excess = encoded.length - maxEncodedLen;
    kejadian = kejadian.slice(0, Math.max(0, kejadian.length - Math.max(excess, 16))).trimEnd();
    encoded = encode();
  }

  return encoded;
}

export function parseDumasMeta(source?: Partial<LetterRequest> | null): DumasMeta {
  const raw = String(source?.siswaRekomendasi || '').trim();
  let parsed: Partial<Pick<DumasMeta, 'tanggalAduan' | 'kejadian' | 'saran'>> = {};
  if (raw.startsWith(DUMAS_META_PREFIX)) {
    try {
      const obj = JSON.parse(raw.slice(DUMAS_META_PREFIX.length));
      if (obj && typeof obj === 'object') parsed = obj;
    } catch {
      parsed = {};
    }
  }
  return {
    tanggalAduan: String(parsed.tanggalAduan || source?.tanggalPengajuan || getTanggalHariIniIndo()).trim(),
    nama: String(source?.nama || '').trim(),
    kontak: String(source?.kontak || '').trim(),
    hal: String(source?.keperluan || '').trim(),
    kejadian: String(parsed.kejadian || '').trim(),
    saran: String(parsed.saran || '').trim(),
  };
}

// ==================== RBAC: SUPER ADMIN & ADMIN TERBATAS ====================

const SUPER_ADMIN_EMAIL = 'deeraa384@gmail.com';

export function normalizeAdminPermissions(raw: unknown): AdminPermission[] {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set<string>(ADMIN_PERMISSION_IDS);
  const unique = new Set<AdminPermission>();
  for (const item of raw) {
    if (typeof item === 'string' && allowed.has(item)) {
      unique.add(item as AdminPermission);
    }
  }
  return ADMIN_PERMISSION_IDS.filter((id) => unique.has(id));
}

export function isSuperAdminSession(
  session?: Pick<AuthSession, 'email' | 'role'> | null
): boolean {
  if (!session) return false;
  return (
    session.role === 'admin' ||
    String(session.email || '').trim().toLowerCase() === SUPER_ADMIN_EMAIL
  );
}

export function isLimitedAdminSession(
  session?: Pick<AuthSession, 'email' | 'role'> | null
): boolean {
  if (!session) return false;
  if (isSuperAdminSession(session)) return false;
  return session.role === 'admin_terbatas';
}

export function isAnyAdminSession(
  session?: Pick<AuthSession, 'email' | 'role'> | null
): boolean {
  return isSuperAdminSession(session) || isLimitedAdminSession(session);
}

export function isReadOnlyAdminSession(
  session?: Pick<AuthSession, 'email' | 'role' | 'permissions'> | null
): boolean {
  if (!session || isSuperAdminSession(session) || session.role !== 'admin_terbatas') {
    return false;
  }
  return normalizeAdminPermissions(session.permissions).includes('tidak_bisa_edit');
}

export function hasAdminPermission(
  session: Pick<AuthSession, 'email' | 'role' | 'permissions'> | null | undefined,
  permission: AdminPermission
): boolean {
  if (!session) return false;
  if (permission === 'tidak_bisa_edit') {
    return isReadOnlyAdminSession(session);
  }
  if (isSuperAdminSession(session)) return true;
  if (session.role !== 'admin_terbatas') return false;
  const perms = normalizeAdminPermissions(session.permissions);
  return perms.includes(permission);
}

/**
 * Every Admin and Admin Terbatas account always has baseline access to forward incoming letters
 * to leadership (pejabat) for disposition.
 */
export function canForwardLetterToPejabat(
  session: Pick<AuthSession, 'email' | 'role' | 'permissions'> | null | undefined
): boolean {
  if (!session) return false;
  if (isAnyAdminSession(session)) return true;
  return hasAdminPermission(session, 'disposisi_surat');
}

/**
 * Every Admin and Admin Terbatas account always has baseline access to assign incoming and outgoing
 * letter numbers.
 */
export function canAssignLetterNumber(
  session: Pick<AuthSession, 'email' | 'role' | 'permissions'> | null | undefined
): boolean {
  if (!session) return false;
  if (isAnyAdminSession(session)) return true;
  return hasAdminPermission(session, 'penomoran_surat');
}

export function canAccessAdminTab(
  session: Pick<AuthSession, 'email' | 'role' | 'permissions'> | null | undefined,
  tab: AppTab
): boolean {
  if (!session) return false;
  if (isSuperAdminSession(session)) {
    return (
      tab === 'admin' ||
      tab === 'req-admin' ||
      tab === 'balasan-admin' ||
      tab === 'izin-keluar-admin' ||
      tab === 'cuti-admin' ||
      tab === 'dumas-admin' ||
      tab === 'pmbm-admin' ||
      tab === 'akun' ||
      tab === 'template' ||
      tab === 'akreditasi-admin' ||
      tab === 'ttd' ||
      tab === 'pengaturan' ||
      tab === 'profil'
    );
  }
  if (session.role !== 'admin_terbatas') return false;
  if (tab === 'profil' || tab === 'pengaturan') return true;
  if (tab === 'akun' || tab === 'ttd') return false;
  if (tab === 'admin') {
    return (
      hasAdminPermission(session, 'kelola_surat') ||
      hasAdminPermission(session, 'disposisi_surat') ||
      hasAdminPermission(session, 'penomoran_surat') ||
      hasAdminPermission(session, 'verifikasi_status') ||
      hasAdminPermission(session, 'hapus_data')
    );
  }
  if (tab === 'req-admin') {
    return (
      hasAdminPermission(session, 'kelola_surat') ||
      hasAdminPermission(session, 'buat_cetak_surat') ||
      hasAdminPermission(session, 'penomoran_surat') ||
      hasAdminPermission(session, 'verifikasi_status') ||
      hasAdminPermission(session, 'hapus_data')
    );
  }
  if (tab === 'balasan-admin') {
    return hasAdminPermission(session, 'buat_cetak_surat');
  }
  if (tab === 'izin-keluar-admin') {
    return (
      hasAdminPermission(session, 'kelola_surat') ||
      hasAdminPermission(session, 'verifikasi_status') ||
      hasAdminPermission(session, 'buat_cetak_surat') ||
      hasAdminPermission(session, 'hapus_data')
    );
  }
  if (tab === 'cuti-admin') {
    return (
      hasAdminPermission(session, 'kelola_surat') ||
      hasAdminPermission(session, 'verifikasi_status') ||
      hasAdminPermission(session, 'buat_cetak_surat') ||
      hasAdminPermission(session, 'hapus_data')
    );
  }
  if (tab === 'dumas-admin') {
    return (
      hasAdminPermission(session, 'kelola_surat') ||
      hasAdminPermission(session, 'verifikasi_status') ||
      hasAdminPermission(session, 'hapus_data')
    );
  }
  if (tab === 'pmbm-admin') {
    return hasAdminPermission(session, 'kelola_surat');
  }
  if (tab === 'akreditasi-admin') {
    return hasAdminPermission(session, 'kelola_surat');
  }
  if (tab === 'template') {
    return hasAdminPermission(session, 'buat_cetak_surat');
  }
  return false;
}

export function getDefaultAdminTab(
  session: Pick<AuthSession, 'email' | 'role' | 'permissions'> | null | undefined
): AppTab {
  if (!session) return 'login';
  if (isSuperAdminSession(session)) return 'admin';
  if (session.role === 'pejabat') return 'pejabat';
  if (session.role === 'penerima') return 'penerima';
  const priority: AppTab[] = [
    'admin',
    'req-admin',
    'balasan-admin',
    'izin-keluar-admin',
    'cuti-admin',
    'dumas-admin',
    'pmbm-admin',
    'template',
    'profil',
  ];
  for (const tab of priority) {
    if (canAccessAdminTab(session, tab)) return tab;
  }
  return 'profil';
}

export function getStaffRoleLabel(role?: StaffRole | 'unauthorized' | string): string {
  if (role === 'admin') return 'Super Admin';
  if (role === 'admin_terbatas') return 'Admin Terbatas';
  if (role === 'pejabat') return 'Pejabat';
  if (role === 'penerima') return 'Penerima';
  return 'Tidak Terdaftar';
}

export function normalizeSafeHttpUrl(raw: string): { ok: boolean; url: string; error?: string } {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { ok: true, url: '' };
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  if (candidate.length > 500) {
    return { ok: false, url: '', error: 'Tautan pendaftaran terlalu panjang (maksimal 500 karakter).' };
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { ok: false, url: '', error: 'Tautan pendaftaran harus menggunakan https:// atau http://.' };
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return { ok: false, url: '', error: 'Format alamat situs pendaftaran tidak valid.' };
    }
    return { ok: true, url: parsed.toString() };
  } catch {
    return { ok: false, url: '', error: 'Format tautan pendaftaran tidak valid.' };
  }
}

export function getSafeExternalHref(raw?: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (!/^https?:\/\//i.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

