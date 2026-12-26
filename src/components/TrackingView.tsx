import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  MessageCircle,
  SearchCheck,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { NARAHUBUNG_WA, TrackingHistoryEntry, TrackingRecord } from '../types';
import { lookupTrackingByWaLast4 } from '../lib/dataService';
import {
  formatCompactTrackingTime,
  formatJenisDisplay,
  formatTrackingTimestamp,
  formatWhatsAppUrl,
  getTrackingStageNumber,
} from '../lib/letterLogic';

interface Props {
  initialWaLast4?: string;
  onBack: () => void;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

function getStepState(status: string): {
  step: 1 | 2 | 3;
  rejected: boolean;
  labelBadge: string;
  badgeClass: string;
} {
  const s = (status || '').toLowerCase();
  if (s.includes('ditolak')) {
    return {
      step: 3,
      rejected: true,
      labelBadge: 'Ditolak',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    };
  }
  if (s.includes('selesai')) {
    return {
      step: 3,
      rejected: false,
      labelBadge: 'Selesai',
      badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    };
  }
  if (s.includes('menunggu')) {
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
  if (kat === 'LEGALISIR') return 'Legalisasi Ijazah/Rapor';
  return 'Surat Keluar';
}

function getStageMeta(entry: TrackingHistoryEntry): {
  title: string;
  dotClass: string;
  ringClass: string;
  labelClass: string;
  lineClass: string;
  isRejected: boolean;
} {
  const isRejected = entry.tahap === 3 && entry.label.toLowerCase().includes('ditolak');
  if (isRejected) {
    return {
      title: 'Tahap 3 · Ditolak',
      dotClass: 'bg-rose-600 text-white',
      ringClass: 'ring-4 ring-rose-100',
      labelClass: 'text-rose-700',
      lineClass: 'bg-rose-200',
      isRejected: true,
    };
  }
  if (entry.tahap === 3) {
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

function getDisplayStageHistory(item: TrackingRecord, fallbackUpdated: string): TrackingHistoryEntry[] {
  if (Array.isArray(item.tahapRiwayat) && item.tahapRiwayat.length > 0) {
    return item.tahapRiwayat;
  }
  const stageNow = getTrackingStageNumber(item.status);
  const rows: TrackingHistoryEntry[] = [];
  const t1 = item.tahap1At || formatTrackingTimestamp(item.tanggalPengajuan, item.createdAt, item.timestamp);
  if (t1 && t1 !== '-') {
    rows.push({ tahap: 1, label: item.kategori === 'MASUK' ? 'Menunggu Verifikasi' : 'Menunggu Diproses', waktu: t1 });
  }
  if (item.tahap2At) {
    rows.push({ tahap: 2, label: item.kategori === 'MASUK' && item.tujuan ? `Diproses (${item.tujuan})` : 'Sedang Diproses', waktu: item.tahap2At });
  }
  if (item.tahap3At) {
    rows.push({ tahap: 3, label: item.status, waktu: item.tahap3At });
  } else if (stageNow >= 2 && rows.length === 1 && fallbackUpdated && fallbackUpdated !== t1) {
    rows.push({ tahap: stageNow, label: item.status, waktu: fallbackUpdated });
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
    <div className="min-h-full bg-beranda-custom py-8 pb-28 md:pb-10 px-4 sm:px-6 view-enter">
      <div className="max-w-3xl mx-auto rounded-3xl shadow-xl border border-white/15 overflow-hidden">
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
                const stepState = getStepState(item.status);
                const updatedText = formatTrackingTimestamp(item.updatedLabel, item.updatedAt, item.timestamp);
                const historyList = getDisplayStageHistory(item, updatedText);
                const passedStageLabels: string[] = [];
                if (historyList.some((h) => h.tahap === 1)) passedStageLabels.push('Diterima');
                if (historyList.some((h) => h.tahap === 2)) passedStageLabels.push('Diproses');
                if (historyList.some((h) => h.tahap === 3)) {
                  passedStageLabels.push(stepState.rejected ? 'Ditolak' : 'Selesai');
                }

                return (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-semibold text-emerald-800 uppercase tracking-wide">
                          {getKategoriLabel(item.kategori)} · <span className="font-mono">{item.kodeReg}</span>
                        </div>
                        <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">
                          {formatJenisDisplay(item.jenis)}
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
                          const meta = getStageMeta(entry);
                          const compact = formatCompactTrackingTime(entry.waktu);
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
                                ) : entry.tahap === 2 ? (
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

                      {item.catatanPublik && (
                        <div className="pt-3 border-t border-slate-100 text-xs">
                          <div className="text-[11px] font-semibold text-emerald-800 mb-0.5">
                            Catatan Tata Usaha / Pimpinan:
                          </div>
                          <p className="text-slate-800 leading-relaxed">{item.catatanPublik}</p>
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
    </div>
  );
}
