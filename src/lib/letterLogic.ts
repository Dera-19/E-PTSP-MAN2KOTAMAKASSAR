import {
  BULAN_INDO,
  CustomTemplate,
  DEFAULT_TTD_CONFIG,
  HARI_INDO,
  IncomingLetter,
  KODE_KATEGORI_DEFAULT,
  LEGALISASI_MEKANISME_OPTIONS,
  LetterRequest,
  MAX_DATA_URL_CHARS,
  RiwayatDisposisiEntry,
  SignatoryKey,
  StaffRole,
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

export function isKurirPengambilan(mekanisme?: string): boolean {
  const s = String(mekanisme || '').toLowerCase();
  return s.includes('kurir') || s.includes('ekspedisi') || s.includes('dikirimkan');
}

export function parseLegalisasiMeta(source?: {
  jumlahRangkap?: string;
  mekanismePengambilan?: string;
  keperluan?: string;
  tahapRiwayat?: TrackingHistoryEntry[];
}): {
  jumlahRangkap: string;
  mekanismePengambilan: string;
  isKurir: boolean;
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

  return { jumlahRangkap, mekanismePengambilan, isKurir };
}

export function getLegalisasiStageText(
  tahap: 1 | 2 | 3 | 4,
  meta: { jumlahRangkap: string; mekanismePengambilan: string; isKurir: boolean }
): string {
  const jumlah = meta.jumlahRangkap || '1';
  if (tahap === 1) {
    return `Pemohon telah mengajukan permohonan legalisasi ijazah/rapor sebanyak ${jumlah} rangkap (Pengambilan: ${meta.mekanismePengambilan})`;
  }
  if (tahap === 2) {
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
  meta: { jumlahRangkap: string; mekanismePengambilan: string; isKurir: boolean }
): string {
  const jumlah = meta.jumlahRangkap || '1';
  if (tahap === 2 && !meta.isKurir) {
    return 'Silakan membawa ijazah/rapor asli beserta fotokopi ke loket PTSP MAN 2 Kota Makassar untuk verifikasi fisik.';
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

export function formatWhatsAppUrl(rawPhone: string, message = ''): string {
  let digits = String(rawPhone || '').replace(/\D/g, '');
  if (!digits) return '#';
  if (digits.startsWith('0')) digits = '62' + digits.slice(1);
  else if (!digits.startsWith('62')) digits = '62' + digits;
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${digits}${query}`;
}

export function generatePublicRegCode(prefix: 'REG' | 'REQ' | 'LGL', now: Date = new Date(), randomSuffix?: string): string {
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const suffix = (
    randomSuffix ||
    Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, '0')
  ).toUpperCase();
  return `${prefix}-${yy}${mm}${dd}-${suffix}`;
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
  if (jenis === 'Surat Keterangan Telah Melakukan Penelitian') return 'TL.00';
  if (jenis === 'Surat Keterangan Telah Melakukan PPL') return 'TL.001';
  if (jenis === 'Surat Rekomendasi' || jenis === 'Surat Izin Mengikuti Lomba atau Kegiatan') return 'HM.00';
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

export function normalizeTtdConfig(raw?: Partial<TtdConfig> | null): TtdConfig {
  const src = raw && typeof raw === 'object' ? raw : {};
  const pick = (key: Exclude<keyof TtdConfig, 'updatedAt'>) => {
    const v = String(src[key] ?? '').trim();
    return v || DEFAULT_TTD_CONFIG[key];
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
  };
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

export function getSignatoryInfo(roleKey: SignatoryKey, ttdConfig?: Partial<TtdConfig> | null) {
  const cfg = normalizeTtdConfig(ttdConfig);
  const map: Record<SignatoryKey, { jabatanAtas: string; jabatanBaris1: string; nama: string; nip: string }> = {
    kepala: {
      jabatanAtas: 'Kepala,',
      jabatanBaris1: 'Kepala,',
      nama: cfg.ttdKepala,
      nip: '',
    },
    humas: {
      jabatanAtas: 'a.n. Kepala',
      jabatanBaris1: 'Wakil Kepala Madrasah Bidang Humas,',
      nama: cfg.ttdHumas,
      nip: '',
    },
    kesiswaan: {
      jabatanAtas: 'a.n. Kepala',
      jabatanBaris1: 'Wakil Kepala Madrasah Bidang Kesiswaan,',
      nama: cfg.ttdKesiswaan,
      nip: '',
    },
    kurikulum: {
      jabatanAtas: 'a.n. Kepala',
      jabatanBaris1: 'Wakil Kepala Madrasah Bidang Kurikulum,',
      nama: cfg.ttdKurikulum,
      nip: '',
    },
    sarpras: {
      jabatanAtas: 'a.n. Kepala',
      jabatanBaris1: 'Wakil Kepala Madrasah Bidang Sarpras,',
      nama: cfg.ttdSarpras,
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
  if (!s || s.includes('tata usaha') || s.includes('wakil kepala') || s.includes('wakamad')) {
    return false;
  }
  return /kepala\s+madrasah/.test(s);
}

export function isDispositionAuthorized(
  role: StaffRole | 'unauthorized' | string,
  staffName: string
): boolean {
  if (role === 'admin') return true;
  if (role !== 'pejabat') return false;
  const s = String(staffName || '').trim().toLowerCase();
  if (!s || s.includes('tata usaha')) return false;
  return /(kepala\s+madrasah|wakil\s+kepala|wakamad)/.test(s);
}

export function getDispositionRoleLabel(staffName: string, role?: string): string {
  if (role === 'admin') return 'Admin PTSP';
  const clean = String(staffName || '').trim();
  const s = clean.toLowerCase();
  if (s.includes('wakil kepala') || s.includes('wakamad')) {
    if (s.startsWith('wakil kepala madrasah')) return clean;
    return 'Wakil Kepala Madrasah';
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

export function formatRiwayatDisposisiLine(entry: RiwayatDisposisiEntry): string {
  const catatan = String(entry.catatan || '').trim() || '-';
  const nama = formatDisplayRoleOrName(entry.namaLengkap);
  const jabatan = formatDisplayRoleOrName(entry.jabatan);
  return `Telah didisposisikan oleh ${nama} (${jabatan}) kepada ${entry.tujuan} pada ${entry.waktu} — Catatan: ${catatan}`;
}

export function getStatusRekapanSuratMasuk(letter: IncomingLetter): StatusRekapanInfo {
  if (letter.keputusanStatus === 'DITOLAK') {
    return {
      code: 'DITOLAK',
      keterangan: 'Ditolak Atasan',
      textClass: 'text-rose-700',
    };
  }
  if (hasAtasanAcc(letter) && hasAdminBalasSelesai(letter)) {
    return {
      code: 'SELESAI',
      keterangan: 'Selesai',
      textClass: 'text-emerald-700',
    };
  }
  if (hasAtasanAcc(letter)) {
    return {
      code: 'PERLU_BALASAN',
      keterangan:
        letter.status === 'Telah Didisposisikan'
          ? 'Telah Didisposisikan'
          : 'Sudah ACC (Perlu Balasan Admin)',
      textClass: letter.status === 'Telah Didisposisikan' ? 'text-indigo-700' : 'text-amber-700',
    };
  }
  return {
    code: 'BELUM',
    keterangan: letter.status || 'Dalam Proses',
    textClass: letter.status === 'Telah Didisposisikan' ? 'text-indigo-700' : 'text-sky-700',
  };
}

const DISPOSISI_UNIT_KEYWORDS = [
  ['tata usaha', 'ktu'],
  ['kurikulum'],
  ['kesiswaan'],
  ['sarpras'],
  ['humas'],
  ['p2mm'],
  ["ma'had", 'mahad', 'qalam'],
  ['ldc'],
];

function doesTargetMatchPejabat(target: string, pejabatNameLower: string): boolean {
  const t = String(target || '').trim().toLowerCase();
  if (!t || !pejabatNameLower) return false;
  if (t === pejabatNameLower) return true;
  return DISPOSISI_UNIT_KEYWORDS.some(
    (keys) =>
      keys.some((k) => t.includes(k)) &&
      keys.some((k) => pejabatNameLower.includes(k))
  );
}

export function isSuratForPejabat(letter: IncomingLetter, pejabatName: string): boolean {
  const me = String(pejabatName || '').trim().toLowerCase();
  if (!me) return false;
  if (isKepalaMadrasahRole('pejabat', pejabatName)) return true;
  if (String(letter.tujuan || '').trim().toLowerCase() === me) return true;
  const riwayat = Array.isArray(letter.riwayat) ? letter.riwayat : [];
  if (
    riwayat.some(
      (r) =>
        String(r.ke || '').trim().toLowerCase() === me ||
        String(r.oleh || '').trim().toLowerCase() === me
    )
  ) {
    return true;
  }
  const disposisi = Array.isArray(letter.riwayat_disposisi) ? letter.riwayat_disposisi : [];
  if (disposisi.some((d) => String(d.tujuan || '').trim().toLowerCase() === me)) {
    return true;
  }
  if (letter.lembarDisposisi) {
    const savedTargets = [
      ...(Array.isArray(letter.lembarDisposisi.kepada) ? letter.lembarDisposisi.kepada : []),
      letter.lembarDisposisi.kepadaLainnya || '',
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

  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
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

export function buildPenelitianContentData(req: LetterRequest, ttdConfig?: Partial<TtdConfig> | null) {
  const pejabat = getPejabatKepalaConfig(ttdConfig);
  const jenjang = req.jenjang || 'S1';
  const karyaMap: Record<string, string> = {
    S1: 'Skripsi (S1)',
    S2: 'Tesis (S2)',
    S3: 'Disertasi (S3)',
    D3: 'Tugas Akhir (D3)',
  };
  const karyaIlmiah = karyaMap[jenjang] || `Skripsi (${jenjang})`;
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
    pembuka: `Berdasarkan Surat Kementerian Agama Republik Indonesia Kantor Wilayah Kementerian Agama Provinsi Nomor: ${noKemenag} Tanggal ${tglKemenag}, perihal: Persetujuan Penelitian, yang bertanda tangan di bawah ini`,
    pejabatRows: [
      ['nama', pejabat.nama],
      ['NIP', pejabat.nip],
      ['pangkat/golongan', pejabat.pangkat],
      ['jabatan', pejabat.jabatan],
    ] as [string, string][],
    penelitiRows: [
      ['nama', req.nama || '-'],
      ['tempat, tanggal lahir', req.ttl || '-'],
      ['NIM', req.identitas || '-'],
      ['pekerjaan', `Mahasiswa (${jenjang})`],
      ['alamat', req.alamat || '-'],
    ] as [string, string][],
    isiUtama: `benar telah melaksanakan penelitian pada tanggal ${tglPelaksanaan} di MAN 2 Kota Makassar dalam rangka penyelesaian penyusunan ${karyaIlmiah} dengan judul “${judulClean}”.`,
    penutup: 'Demikian surat keterangan ini dibuat untuk dipergunakan seperlunya.',
  };
}

export function buildPPLContentData(req: LetterRequest, ttdConfig?: Partial<TtdConfig> | null) {
  const pejabat = getPejabatKepalaConfig(ttdConfig);
  const students = parsePPLStudentsList(req);
  const rawTgl = String(req.tglPenelitian || '').replace(/^tanggal\s+/i, '').trim() || '-';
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

export function buildRekomendasiContentData(req: LetterRequest, ttdConfig?: Partial<TtdConfig> | null) {
  const pejabat = getPejabatKepalaConfig(ttdConfig);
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
    kalimatKegiatan: `Untuk mengikuti kegiatan ${kegiatanClean}, akan diadakan pada`,
    eventRows: [
      ['hari/tanggal', hariTanggal],
      ['waktu', waktuStr],
      ['tempat', (req.alamat || '').trim()],
    ] as [string, string][],
    penutup: 'Demikian surat rekomendasi ini diberikan untuk dipergunakan seperlunya.',
  };
}

export function buildIzinLombaContentData(req: LetterRequest) {
  const students = parseRekomendasiStudentsList(req);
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
    pembuka: `Dalam rangka mengikuti kegiatan ${kegiatanClean}, maka Kepala Madrasah memberikan izin kepada`,
    pendamping: (req.nama || '-').trim(),
    students,
    kalimatKegiatan: 'Untuk mengikuti kegiatan tersebut, yang akan dilaksanakan pada',
    eventRows: [
      ['hari,tanggal', hariTanggal],
      ['waktu', waktuStr],
      ['tempat', (req.alamat || '').trim()],
    ] as [string, string][],
    penutup: 'Demikian surat izin ini dibuat untuk dipergunakan sebagaimana mestinya.',
  };
}

export function buildTidakTerbitSKHUContentData(req: LetterRequest, ttdConfig?: Partial<TtdConfig> | null) {
  const pejabat = getPejabatKepalaConfig(ttdConfig);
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

export function buildKelasXIIContentData(req: LetterRequest, ttdConfig?: Partial<TtdConfig> | null) {
  const pejabat = getPejabatKepalaConfig(ttdConfig);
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

export function buildLulusContentData(req: LetterRequest, ttdConfig?: Partial<TtdConfig> | null) {
  const pejabat = getPejabatKepalaConfig(ttdConfig);
  const tahunPelajaran = (req.tahunAjaran || '').trim() || '2025/2026';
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
      ['NISN / No. Peserta', req.identitas || '-'],
      ['Tempat, Tanggal Lahir', req.ttl || '-'],
      ['Nama Orang Tua', req.namaOrtu || '-'],
    ] as [string, string][],
    isiUtama: `Yang bersangkutan telah dinyatakan LULUS dari Madrasah Aliyah Negeri 2 Kota Makassar Tahun Pelajaran ${tahunPelajaran}. Surat keterangan ini diberikan untuk keperluan ${keperluan}.`,
    penutup: 'Demikian surat keterangan ini dibuat untuk dipergunakan sebagaimana mestinya.',
  };
}

export function buildAktifSiswaContentData(req: LetterRequest, ttdConfig?: Partial<TtdConfig> | null) {
  const pejabat = getPejabatKepalaConfig(ttdConfig);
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
      const customIsi = applyTemplatePlaceholders(tpl.isi, {
        '{nama}': req.nama || '-',
        '{identitas}': req.identitas || '-',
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
    jenis === 'Surat Keterangan Telah Melakukan Penelitian'
      ? 'KETERANGAN PENELITIAN'
      : jenis === 'Surat Izin Mengikuti Lomba atau Kegiatan'
        ? 'SURAT IZIN'
        : jenis === 'Surat Keterangan Tidak Terbit SKHU' ||
            jenis === 'Surat Keterangan Kelas XII' ||
            jenis === 'Surat Keterangan Lulus' ||
            jenis === 'Surat Keterangan Aktif Siswa'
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
