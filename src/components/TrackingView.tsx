import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  ImageIcon,
  Loader2,
  MessageCircle,
  SearchCheck,
  ShieldCheck,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import { NARAHUBUNG_WA, TrackingHistoryEntry, TrackingRecord } from '../types';
import { lookupTrackingByWaLast4 } from '../lib/dataService';
import { downloadDataUrl } from '../lib/documentExport';
import {
  formatCompactTrackingTime,
  formatJenisDisplay,
  formatJenisLower,
  formatTrackingTimestamp,
  formatWhatsAppUrl,
  getLegalisasiCatatanPublik,
  getLegalisasiStageText,
  getTrackingStageNumber,
  isDownloadableKeluarJenis,
  parseLegalisasiMeta,
} from '../lib/letterLogic';

interface Props {
  initialWaLast4?: string;
  onBack: () => void;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

function getStepState(
  status: string,
  kategori: TrackingRecord['kategori']
): {
  step: 1 | 2 | 3 | 4;
  rejected: boolean;
  labelBadge: string;
  badgeClass: string;
} {
  const s = (status || '').toLowerCase();
  if (s.includes('ditolak')) {
    return {
      step: kategori === 'KELUAR' || kategori === 'LEGALISIR' ? 4 : 3,
      rejected: true,
      labelBadge: 'Ditolak',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    };
  }
  if (kategori === 'LEGALISIR') {
    const step = getTrackingStageNumber(status, 'LEGALISIR');
    if (step === 4) {
      return {
        step: 4,
        rejected: false,
        labelBadge: 'Selesai',
        badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      };
    }
    if (step === 3) {
      return {
        step: 3,
        rejected: false,
        labelBadge: 'Menunggu Pengesahan',
        badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      };
    }
    if (step === 2) {
      return {
        step: 2,
        rejected: false,
        labelBadge: 'Sedang Diverifikasi',
        badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
      };
    }
    return {
      step: 1,
      rejected: false,
      labelBadge: 'Menunggu Verifikasi',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  if (kategori === 'KELUAR') {
    if (s.includes('telah ditandatangani') || s.includes('telah di ttd') || s.includes('selesai')) {
      return {
        step: 4,
        rejected: false,
        labelBadge: 'Telah Ditandatangani',
        badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      };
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
      return {
        step: 3,
        rejected: false,
        labelBadge: 'Telah Dicetak',
        badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      };
    }
    if (s.includes('sedang diproses') || s.includes('diproses oleh admin')) {
      return {
        step: 2,
        rejected: false,
        labelBadge: 'Sedang Diproses',
        badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
      };
    }
    return {
      step: 1,
      rejected: false,
      labelBadge: 'Menunggu Diproses',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  if (s.includes('selesai') || s.includes('telah ditandatangani') || s.includes('telah di ttd')) {
    return {
      step: 3,
      rejected: false,
      labelBadge: 'Selesai',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    };
  }
  if (
    s.includes('menunggu') ||
    s.includes('pemohon telah mengajukan') ||
    s.includes('pemohon telah mengirimkan') ||
    s.includes('diterima oleh admin')
  ) {
    return {
      step: 1,
      rejected: false,
      labelBadge: 'Menunggu',
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  return {
    step: 2,
    rejected: false,
    labelBadge: 'Diproses',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
  };
}

function getKategoriLabel(kat: TrackingRecord['kategori']): string {
  if (kat === 'MASUK') return 'Surat Masuk';
  if (kat === 'LEGALISIR') return 'LEGALISASI DOKUMEN';
  return 'Surat Keluar';
}

function getStageMeta(
  entry: TrackingHistoryEntry,
  kategori: TrackingRecord['kategori']
): {
  title: string;
  dotClass: string;
  ringClass: string;
  labelClass: string;
  lineClass: string;
  isRejected: boolean;
} {
  const isRejected = entry.label.toLowerCase().includes('ditolak');
  if (isRejected) {
    return {
      title: `Tahap ${entry.tahap} · Ditolak`,
      dotClass: 'bg-rose-600 text-white',
      ringClass: 'ring-4 ring-rose-100',
      labelClass: 'text-rose-700',
      lineClass: 'bg-rose-200',
      isRejected: true,
    };
  }
  if (kategori === 'LEGALISIR') {
    if (entry.tahap === 4) {
      return {
        title: 'Tahap 4 · Selesai',
        dotClass: 'bg-emerald-600 text-white',
        ringClass: 'ring-4 ring-emerald-100',
        labelClass: 'text-emerald-700',
        lineClass: 'bg-emerald-200',
        isRejected: false,
      };
    }
    if (entry.tahap === 3) {
      return {
        title: 'Tahap 3 · Proses Pengesahan',
        dotClass: 'bg-indigo-600 text-white',
        ringClass: 'ring-4 ring-indigo-100',
        labelClass: 'text-indigo-700',
        lineClass: 'bg-indigo-200',
        isRejected: false,
      };
    }
    if (entry.tahap === 2) {
      return {
        title: 'Tahap 2 · Verifikasi & Stempel',
        dotClass: 'bg-sky-600 text-white',
        ringClass: 'ring-4 ring-sky-100',
        labelClass: 'text-sky-700',
        lineClass: 'bg-sky-200',
        isRejected: false,
      };
    }
    return {
      title: 'Tahap 1 · Permohonan Dikirim',
      dotClass: 'bg-emerald-600 text-white',
      ringClass: 'ring-4 ring-emerald-100',
      labelClass: 'text-emerald-700',
      lineClass: 'bg-emerald-200',
      isRejected: false,
    };
  }
  if (kategori === 'KELUAR') {
    if (entry.tahap === 4) {
      return {
        title: 'Tahap 4 · Selesai',
        dotClass: 'bg-emerald-600 text-white',
        ringClass: 'ring-4 ring-emerald-100',
        labelClass: 'text-emerald-700',
        lineClass: 'bg-emerald-200',
        isRejected: false,
      };
    }
    if (entry.tahap === 3) {
      return {
        title: 'Tahap 3 · Sudah Dicetak',
        dotClass: 'bg-indigo-600 text-white',
        ringClass: 'ring-4 ring-indigo-100',
        labelClass: 'text-indigo-700',
        lineClass: 'bg-indigo-200',
        isRejected: false,
      };
    }
    if (entry.tahap === 2) {
      return {
        title: 'Tahap 2 · Diproses',
        dotClass: 'bg-sky-600 text-white',
        ringClass: 'ring-4 ring-sky-100',
        labelClass: 'text-sky-700',
        lineClass: 'bg-sky-200',
        isRejected: false,
      };
    }
    return {
      title: 'Tahap 1 · Permohonan Dikirim',
      dotClass: 'bg-emerald-600 text-white',
      ringClass: 'ring-4 ring-emerald-100',
      labelClass: 'text-emerald-700',
      lineClass: 'bg-emerald-200',
      isRejected: false,
    };
  }
  if (entry.tahap === 3 || entry.tahap === 4) {
    return {
      title: 'Tahap 3 · Selesai',
      dotClass: 'bg-emerald-600 text-white',
      ringClass: 'ring-4 ring-emerald-100',
      labelClass: 'text-emerald-700',
      lineClass: 'bg-emerald-200',
      isRejected: false,
    };
  }
  if (entry.tahap === 2) {
    return {
      title: 'Tahap 2 · Diproses',
      dotClass: 'bg-sky-600 text-white',
      ringClass: 'ring-4 ring-sky-100',
      labelClass: 'text-sky-700',
      lineClass: 'bg-sky-200',
      isRejected: false,
    };
  }
  return {
    title: 'Tahap 1 · Diterima',
    dotClass: 'bg-emerald-600 text-white',
    ringClass: 'ring-4 ring-emerald-100',
    labelClass: 'text-emerald-700',
    lineClass: 'bg-emerald-200',
    isRejected: false,
  };
}

function normalizeEntryForDisplay(
  item: TrackingRecord,
  entry: TrackingHistoryEntry
): TrackingHistoryEntry {
  const raw = String(entry.label || '').trim();
  const lower = raw.toLowerCase();
  const jenisLower = formatJenisLower(item.jenis);

  if (item.kategori === 'LEGALISIR') {
    if (lower.includes('ditolak')) return entry;
    const legMeta = parseLegalisasiMeta(item);
    const stage = getTrackingStageNumber(raw, 'LEGALISIR');
    const resolvedTahap: 1 | 2 | 3 | 4 =
      lower.includes('telah dilegalisasi') || lower.includes('resmi dilegalisasi') || lower.includes('selesai')
        ? 4
        : lower.includes('menunggu pengesahan') || lower.includes('proses pengesahan')
          ? 3
          : lower.includes('sedang diverifikasi') || lower.includes('dibubuhi cap') || lower.includes('sedang diproses')
            ? 2
            : lower.includes('menunggu verifikasi') ||
                lower.includes('menunggu diproses') ||
                lower.includes('pemohon telah mengajukan') ||
                lower.includes('pemohon telah mengirimkan') ||
                lower.includes('diterima oleh admin')
              ? 1
              : entry.tahap || stage;
    return {
      ...entry,
      tahap: resolvedTahap,
      label: getLegalisasiStageText(resolvedTahap, legMeta),
    };
  }

  if (item.kategori === 'KELUAR') {
    if (lower.includes('telah ditandatangani') || lower.includes('telah di ttd') || lower.includes('selesai')) {
      return {
        ...entry,
        tahap: 4,
        label: 'Surat telah ditandatangani',
      };
    }
    if (
      lower.includes('sudah dicetak') ||
      lower.includes('telah dicetak') ||
      lower.includes('telah di cetak') ||
      lower.includes('menunggu tanda tangan') ||
      lower.includes('menunggu ttd')
    ) {
      return {
        ...entry,
        tahap: 3,
        label: 'Surat telah dicetak (menunggu tanda tangan basah atau tanda tangan digital)',
      };
    }
    if (lower === 'sedang diproses' || lower.includes('diproses oleh admin')) {
      return {
        ...entry,
        tahap: 2,
        label: 'Sedang diproses oleh admin PTSP',
      };
    }
    if (
      !raw ||
      lower === 'menunggu diproses' ||
      lower.includes('diterima oleh admin') ||
      lower.includes('pemohon telah mengirimkan') ||
      lower.includes('pemohon telah mengajukan')
    ) {
      return {
        ...entry,
        tahap: 1,
        label: `Pemohon telah mengajukan permohonan ${jenisLower}`,
      };
    }
  }
  return entry;
}

function getDisplayStageHistory(item: TrackingRecord, fallbackUpdated: string): TrackingHistoryEntry[] {
  const stageNow = getTrackingStageNumber(item.status, item.kategori);
  if (Array.isArray(item.tahapRiwayat) && item.tahapRiwayat.length > 0) {
    const normalized = item.tahapRiwayat.map((entry) => normalizeEntryForDisplay(item, entry));
    if (item.kategori === 'KELUAR' || item.kategori === 'LEGALISIR') {
      // Keep the latest recorded entry per stage in clean ascending order up to the current stage
      const latestByStage = new Map<number, TrackingHistoryEntry>();
      for (const entry of normalized) {
        if (entry.tahap <= stageNow) {
          latestByStage.set(entry.tahap, entry);
        }
      }
      const ordered = Array.from(latestByStage.values()).sort((a, b) => a.tahap - b.tahap);
      if (ordered.length > 0) return ordered;
    }
    return normalized;
  }
  const jenisLower = formatJenisLower(item.jenis);
  const legMeta = item.kategori === 'LEGALISIR' ? parseLegalisasiMeta(item) : null;
  const rows: TrackingHistoryEntry[] = [];
  const t1 = item.tahap1At || formatTrackingTimestamp(item.tanggalPengajuan, item.createdAt, item.timestamp);
  if (t1 && t1 !== '-') {
    rows.push({
      tahap: 1,
      label:
        item.kategori === 'MASUK'
          ? 'Menunggu Verifikasi'
          : legMeta
            ? getLegalisasiStageText(1, legMeta)
            : `Pemohon telah mengajukan permohonan ${jenisLower}`,
      waktu: t1,
    });
  }
  if (item.tahap2At) {
    rows.push({
      tahap: 2,
      label:
        item.kategori === 'MASUK' && item.tujuan
          ? `Diproses (${item.tujuan})`
          : legMeta
            ? getLegalisasiStageText(2, legMeta)
            : 'Sedang diproses oleh admin PTSP',
      waktu: item.tahap2At,
    });
  }
  if (item.tahap3At) {
    rows.push(
      normalizeEntryForDisplay(item, {
        tahap: 3,
        label:
          item.kategori === 'LEGALISIR' && legMeta
            ? getLegalisasiStageText(3, legMeta)
            : item.kategori === 'KELUAR'
              ? 'Surat telah dicetak (menunggu tanda tangan basah atau tanda tangan digital)'
              : item.status,
        waktu: item.tahap3At,
      })
    );
  }
  if (item.tahap4At) {
    rows.push(normalizeEntryForDisplay(item, { tahap: 4, label: item.status, waktu: item.tahap4At }));
  } else if (stageNow >= 2 && rows.length === 1 && fallbackUpdated && fallbackUpdated !== t1) {
    rows.push(normalizeEntryForDisplay(item, { tahap: stageNow, label: item.status, waktu: fallbackUpdated }));
  }
  return rows;
}

export function TrackingView({
  initialWaLast4 = '',
  onBack,
  onToast,
}: Props) {
  const [waLast4, setWaLast4] = useState(initialWaLast4.replace(/\D/g, '').slice(0, 4));
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [lastSearchedDigits, setLastSearchedDigits] = useState('');
  const [results, setResults] = useState<TrackingRecord[]>([]);
  const [lightboxProof, setLightboxProof] = useState<{
    imageData: string;
    nomorResi?: string;
    title: string;
  } | null>(null);

  useEffect(() => {
    if (!lightboxProof) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxProof(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxProof]);

  const runLookup = useCallback(
    async (digits: string) => {
      const cleanLast4 = digits.replace(/\D/g, '').slice(0, 4);
      if (cleanLast4.length !== 4) {
        onToast('Masukkan tepat 4 digit terakhir nomor WhatsApp.', 'warning');
        return;
      }

      setLoading(true);
      setSearched(true);
      setLastSearchedDigits(cleanLast4);
      try {
        const records = await lookupTrackingByWaLast4(cleanLast4);
        setResults(records);
        if (records.length === 0) {
          onToast('Tidak ada layanan dengan 4 digit terakhir WhatsApp tersebut.', 'info');
        }
      } catch (err) {
        console.error(err);
        setResults([]);
        onToast('Gagal memeriksa status surat. Silakan coba lagi.', 'error');
      } finally {
        setLoading(false);
      }
    },
    [onToast]
  );

  useEffect(() => {
    const clean = initialWaLast4.replace(/\D/g, '').slice(0, 4);
    if (clean.length === 4) {
      void runLookup(clean);
    }
  }, [initialWaLast4, runLookup]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await runLookup(waLast4);
  };

  return (
    <div className="min-h-full bg-slate-50/70 py-7 pb-28 md:pb-10 px-4 sm:px-6 view-enter">
      <div className="max-w-4xl mx-auto rounded-2xl shadow-sm border border-slate-200/90 overflow-hidden">
        <div className="bg-gradient-to-br from-emerald-950 via-teal-900 to-emerald-800 p-6 sm:p-8 text-white">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-lime-200 mb-1.5">
            <SearchCheck className="w-4 h-4 shrink-0" />
            <span>Pelacakan Cepat · MAN 2 Kota Makassar</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Lacak Layanan
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/85 mt-1.5">
            Akses cepat tanpa login dan kode registrasi. Masukkan 4 digit terakhir nomor WhatsApp yang digunakan saat pengajuan.
          </p>
        </div>

        <div className="bg-white p-6 sm:p-8 space-y-6">
          <form onSubmit={handleSearch} className="space-y-4">
            <div>
              <label htmlFor="trk-wa" className="block text-xs font-bold text-slate-700 mb-1.5">
                4 Digit Terakhir Nomor WhatsApp <span className="text-rose-600">*</span>
              </label>
              <input
                id="trk-wa"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                required
                maxLength={4}
                value={waLast4}
                onChange={(e) => setWaLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Cth: 6789"
                className="w-full px-4 py-3.5 field-input rounded-xl text-xl font-bold font-mono tracking-[0.45em] text-center tabular-nums placeholder:tracking-normal placeholder:font-sans placeholder:font-normal placeholder:text-sm"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2 text-sm cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <SearchCheck className="w-4 h-4" />}
                {loading ? 'Mencari...' : 'Cek Status Layanan'}
              </button>
              <button
                type="button"
                onClick={onBack}
                className="px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors text-sm cursor-pointer"
              >
                Kembali
              </button>
            </div>
          </form>

          <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 border border-slate-200/80 px-4 py-3 text-xs text-slate-600 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <span>
              Demi privasi, hanya status proses, kode registrasi, inisial pemohon, dan catatan umum dari Tata Usaha yang ditampilkan. Jika terdapat lebih dari satu pengajuan dengan 4 digit terakhir WhatsApp yang sama, semuanya akan ditampilkan.
            </span>
          </div>

          {searched && !loading && results.length === 0 && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 text-center space-y-2">
              <p className="text-sm font-bold text-amber-950">Data tidak ditemukan</p>
              <p className="text-xs text-amber-900/80 leading-relaxed">
                Belum ada pengajuan yang tercatat dengan 4 digit terakhir WhatsApp{' '}
                <strong className="font-mono">{lastSearchedDigits}</strong>. Pastikan angka sesuai nomor yang dimasukkan saat mengirim pengajuan.
              </p>
              <a
                href={formatWhatsAppUrl(
                  NARAHUBUNG_WA,
                  `Assalamu'alaikum Admin TU MAN 2 Kota Makassar, saya ingin menanyakan status pengajuan dengan 4 digit terakhir WhatsApp ${lastSearchedDigits}.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 mt-1 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Tanya Admin TU via WhatsApp
              </a>
            </div>
          )}

          {results.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-600 px-1">
                <span>
                  Ditemukan <strong className="text-emerald-800">{results.length}</strong> layanan untuk akhiran WhatsApp{' '}
                  <strong className="font-mono text-slate-900">{lastSearchedDigits}</strong>
                </span>
              </div>

              {results.map((item) => {
                const isLegalisir = item.kategori === 'LEGALISIR';
                const legMeta = isLegalisir ? parseLegalisasiMeta(item) : null;
                const stepState = getStepState(item.status, item.kategori);
                const updatedText = formatTrackingTimestamp(item.updatedLabel, item.updatedAt, item.timestamp);
                const historyList = getDisplayStageHistory(item, updatedText);
                const passedStageLabels: string[] = [];
                if (isLegalisir) {
                  if (historyList.some((h) => h.tahap === 1)) passedStageLabels.push('Dikirim');
                  if (historyList.some((h) => h.tahap === 2)) passedStageLabels.push('Diverifikasi');
                  if (historyList.some((h) => h.tahap === 3)) passedStageLabels.push('Pengesahan');
                  if (historyList.some((h) => h.tahap === 4)) {
                    passedStageLabels.push(stepState.rejected ? 'Ditolak' : 'Selesai');
                  }
                } else if (item.kategori === 'KELUAR') {
                  if (historyList.some((h) => h.tahap === 1)) passedStageLabels.push('Dikirim');
                  if (historyList.some((h) => h.tahap === 2)) passedStageLabels.push('Diproses');
                  if (historyList.some((h) => h.tahap === 3)) passedStageLabels.push('Sudah Dicetak');
                  if (historyList.some((h) => h.tahap === 4)) {
                    passedStageLabels.push(stepState.rejected ? 'Ditolak' : 'Selesai');
                  }
                } else {
                  if (historyList.some((h) => h.tahap === 1)) passedStageLabels.push('Diterima');
                  if (historyList.some((h) => h.tahap === 2)) passedStageLabels.push('Diproses');
                  if (historyList.some((h) => h.tahap === 3)) {
                    passedStageLabels.push(stepState.rejected ? 'Ditolak' : 'Selesai');
                  }
                }
                const displayCatatan = isLegalisir && legMeta
                  ? getLegalisasiCatatanPublik(stepState.step, legMeta) || item.catatanPublik
                  : item.catatanPublik;

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wide">
                          {isLegalisir ? 'LEGALISASI DOKUMEN' : getKategoriLabel(item.kategori)}
                        </div>
                        <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">
                          {isLegalisir ? 'Legalisasi Ijazah / Rapor' : formatJenisDisplay(item.jenis)}
                        </h2>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Pemohon: <strong className="text-slate-800">{item.namaInitial}</strong> · Diajukan {item.tanggalPengajuan}
                        </p>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-xs font-bold border ${stepState.badgeClass}`}>
                        {stepState.labelBadge}
                      </span>
                    </div>

                    {/* Connected Tracking Trail (only stages actually passed) */}
                    <div className="rounded-2xl bg-white border border-slate-200/90 p-4 sm:p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                        <div className="text-xs font-bold text-slate-900">
                          Linimasa Layanan
                        </div>
                        <div className="flex flex-wrap items-center gap-1 text-[10px] font-semibold text-slate-500">
                          {passedStageLabels.map((lbl, idx) => (
                            <React.Fragment key={lbl}>
                              {idx > 0 && <ArrowRight className="w-3 h-3 text-slate-300 shrink-0" />}
                              <span
                                className={
                                  lbl === 'Ditolak'
                                    ? 'text-rose-700'
                                    : idx === passedStageLabels.length - 1
                                      ? 'text-emerald-700'
                                      : 'text-slate-600'
                                }
                              >
                                {lbl}
                              </span>
                            </React.Fragment>
                          ))}
                        </div>
                      </div>

                      <ol className="relative space-y-0">
                        {historyList.map((entry, idx) => {
                          const isLatest = idx === historyList.length - 1;
                          const isLast = idx === historyList.length - 1;
                          const meta = getStageMeta(entry, item.kategori);
                          const compact = formatCompactTrackingTime(entry.waktu);
                          const showCourierProof =
                            isLegalisir &&
                            entry.tahap === 4 &&
                            (Boolean(item.buktiKirimData) || Boolean(item.nomorResi));
                          const isKeluarDoneStage =
                            item.kategori === 'KELUAR' &&
                            entry.tahap === 4 &&
                            !meta.isRejected;
                          const canDownloadKeluar = isDownloadableKeluarJenis(item.jenis);
                          const isFourStageFlow = item.kategori === 'KELUAR' || isLegalisir;
                          return (
                            <li
                              key={`${entry.tahap}-${entry.waktu}-${idx}`}
                              className="relative flex items-start gap-3.5 pb-4 last:pb-0"
                            >
                              {/* Vertical connector line linking passed stages */}
                              {!isLast && (
                                <span
                                  aria-hidden="true"
                                  className={`absolute left-[13px] top-7 bottom-0 w-0.5 ${meta.lineClass}`}
                                />
                              )}

                              {/* Stage icon badge */}
                              <div
                                className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${meta.dotClass} ${isLatest ? meta.ringClass : ''}`}
                              >
                                {meta.isRejected ? (
                                  <XCircle className="w-4 h-4" />
                                ) : (isFourStageFlow ? entry.tahap === 2 || entry.tahap === 3 : entry.tahap === 2) ? (
                                  <ArrowRight className="w-3.5 h-3.5" />
                                ) : (
                                  <CheckCircle2 className="w-4 h-4" />
                                )}
                              </div>

                              {/* Stage details & timestamp */}
                              <div
                                className={`flex-1 min-w-0 rounded-xl px-3.5 py-2.5 border transition-colors ${
                                  isLatest
                                    ? meta.isRejected
                                      ? 'bg-rose-50/70 border-rose-200'
                                      : entry.tahap === 3 && isFourStageFlow
                                        ? 'bg-indigo-50/60 border-indigo-200'
                                        : entry.tahap === 2
                                          ? 'bg-sky-50/60 border-sky-200'
                                          : 'bg-emerald-50/60 border-emerald-200'
                                    : 'bg-slate-50/70 border-slate-200/70'
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                                    <span className={`text-[10px] font-bold uppercase tracking-wide ${meta.labelClass}`}>
                                      {meta.title}
                                    </span>
                                    {isLatest && (
                                      <span className="px-1.5 py-0.5 rounded bg-white border border-current/15 text-[9px] font-bold text-slate-700">
                                        Saat Ini
                                      </span>
                                    )}
                                  </div>
                                  {compact && (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-slate-600 tabular-nums">
                                      <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                                      {entry.waktu}
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs font-semibold text-slate-900 mt-1 leading-snug">
                                  {entry.label}
                                </div>

                                {showCourierProof && (
                                  <div className="mt-3 pt-2.5 border-t border-emerald-200/70 space-y-2">
                                    {item.nomorResi && (
                                      <div className="text-[11px] text-emerald-950 font-semibold">
                                        Nomor Resi / Kurir:{' '}
                                        <span className="font-mono font-bold text-emerald-800">{item.nomorResi}</span>
                                      </div>
                                    )}
                                    {item.buktiKirimData && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setLightboxProof({
                                            imageData: item.buktiKirimData || '',
                                            nomorResi: item.nomorResi,
                                            title: `Bukti Pengiriman · Legalisasi Ijazah / Rapor`,
                                          })
                                        }
                                        className="group inline-flex flex-col sm:flex-row sm:items-center gap-3 p-2 rounded-xl bg-white border border-emerald-200 hover:border-emerald-400 shadow-xs transition-colors text-left cursor-pointer"
                                      >
                                        <div className="relative w-24 h-20 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                                          <img
                                            src={item.buktiKirimData}
                                            alt="Bukti pengiriman legalisasi"
                                            className="w-full h-full object-cover"
                                          />
                                          <span className="absolute inset-0 bg-slate-950/0 group-hover:bg-slate-950/30 transition-colors flex items-center justify-center">
                                            <ZoomIn className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                                          </span>
                                        </div>
                                        <div className="pr-2 space-y-0.5">
                                          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 group-hover:text-emerald-900">
                                            <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                                            <span>Lihat Bukti Pengiriman / Foto Berkas</span>
                                          </div>
                                          <p className="text-[11px] text-slate-500">
                                            Klik untuk memperbesar gambar
                                          </p>
                                        </div>
                                      </button>
                                    )}
                                  </div>
                                )}

                                {isKeluarDoneStage && canDownloadKeluar && (
                                  <div className="mt-3 pt-2.5 border-t border-emerald-200/70">
                                    {item.hasilSuratData ? (
                                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl bg-white border border-emerald-200 px-3 py-2.5">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                          <span className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                                            <FileText className="w-4 h-4" />
                                          </span>
                                          <div className="min-w-0">
                                            <div className="text-xs font-bold text-slate-900">
                                              Surat sudah jadi &amp; siap diunduh
                                            </div>
                                            <div className="text-[11px] text-slate-500 truncate">
                                              {item.hasilSuratName || `${item.jenis.replace(/\s+/g, '_')}.pdf`}
                                            </div>
                                          </div>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            downloadDataUrl(
                                              item.hasilSuratName ||
                                                `${item.jenis.replace(/\s+/g, '_')}.pdf`,
                                              item.hasilSuratData || '',
                                              item.hasilSuratType || 'application/pdf'
                                            )
                                          }
                                          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold whitespace-nowrap cursor-pointer shrink-0 transition-colors"
                                        >
                                          <Download className="w-3.5 h-3.5" />
                                          Unduh Surat
                                        </button>
                                      </div>
                                    ) : (
                                      <p className="text-[11px] text-slate-600">
                                        File surat belum tersedia untuk diunduh — silakan hubungi Admin PTSP atau ambil di loket.
                                      </p>
                                    )}
                                  </div>
                                )}

                                {isKeluarDoneStage && !canDownloadKeluar && (
                                  <div className="mt-3 pt-2.5 border-t border-emerald-200/70">
                                    <p className="text-[11px] text-slate-600">
                                      Surat ini tidak tersedia untuk diunduh online. Silakan ambil berkas asli di loket PTSP MAN 2 Kota Makassar.
                                    </p>
                                  </div>
                                )}
                              </div>
                            </li>
                          );
                        })}
                      </ol>

                      <div className="flex flex-wrap justify-between items-center gap-2 pt-3 border-t border-slate-100 text-xs">
                        <span className="text-slate-500">Pembaruan Terakhir</span>
                        <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-emerald-900 tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          {updatedText}
                        </span>
                      </div>

                      {displayCatatan && (
                        <div className="pt-3 border-t border-slate-100 text-xs">
                          <div className="text-[11px] font-semibold text-emerald-800 mb-0.5">
                            Catatan Tata Usaha / Pimpinan:
                          </div>
                          <p className="text-slate-800 leading-relaxed">{displayCatatan}</p>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {lightboxProof && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pratinjau bukti pengiriman legalisasi"
          onClick={() => setLightboxProof(null)}
        >
          <div
            className="bg-white rounded-3xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">{lightboxProof.title}</h3>
                {lightboxProof.nomorResi && (
                  <p className="text-xs text-emerald-800 font-semibold mt-0.5">
                    Nomor Resi / Kurir:{' '}
                    <span className="font-mono font-bold">{lightboxProof.nomorResi}</span>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setLightboxProof(null)}
                aria-label="Tutup pratinjau bukti pengiriman"
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-50 flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={lightboxProof.imageData}
                alt="Foto bukti pengiriman legalisasi"
                className="max-h-[68vh] w-auto object-contain rounded-xl border border-slate-200 bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
