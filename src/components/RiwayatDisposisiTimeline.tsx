import { CheckCircle2, Clock, Gavel, History, Printer, ShieldCheck, UserCheck, X } from 'lucide-react';
import { IncomingLetter, RiwayatDisposisiEntry } from '../types';
import {
  formatRiwayatDisposisiLine,
  getStatusRekapanSuratMasuk,
  isLetterReadyForPejabatDisposition,
} from '../lib/letterLogic';

export function RiwayatDisposisiTimeline({
  entries,
  compact = false,
}: {
  entries?: RiwayatDisposisiEntry[];
  compact?: boolean;
}) {
  const list = Array.isArray(entries) ? [...entries].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0)) : [];

  if (list.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-5 text-center">
        <History className="w-5 h-5 text-slate-400 mx-auto mb-1.5" />
        <p className="text-xs font-medium text-slate-500">
          Belum ada riwayat disposisi untuk surat ini.
        </p>
      </div>
    );
  }

  return (
    <ol className="relative space-y-0">
      {list.map((entry, idx) => {
        const isLast = idx === list.length - 1;
        return (
          <li
            key={`${entry.timestamp}-${idx}`}
            className="relative flex items-start gap-3 pb-3.5 last:pb-0"
          >
            {!isLast && (
              <span
                aria-hidden="true"
                className="absolute left-[13px] top-7 bottom-0 w-0.5 bg-indigo-200"
              />
            )}

            <div
              className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                isLast
                  ? 'bg-indigo-600 text-white ring-4 ring-indigo-100'
                  : 'bg-emerald-600 text-white'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
            </div>

            <div
              className={`flex-1 min-w-0 rounded-xl border ${compact ? 'px-3 py-2' : 'px-3.5 py-2.5'} ${
                isLast
                  ? 'bg-indigo-50/60 border-indigo-200'
                  : 'bg-slate-50/80 border-slate-200/80'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <span
                  className={`text-[10px] font-bold uppercase tracking-wide ${
                    isLast ? 'text-indigo-700' : 'text-emerald-700'
                  }`}
                >
                  Disposisi #{idx + 1}
                  {isLast ? ' · Terbaru' : ''}
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-slate-500 tabular-nums">
                  <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                  {entry.waktu}
                </span>
              </div>
              <p className="text-xs text-slate-800 leading-relaxed">
                {formatRiwayatDisposisiLine(entry)}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function RiwayatDisposisiModal({
  letter,
  canDispose,
  isAdmin = false,
  onClose,
  onOpenDisposisi,
  onOpenLembarDisposisi,
}: {
  letter: IncomingLetter | null;
  canDispose: boolean;
  isAdmin?: boolean;
  onClose: () => void;
  onOpenDisposisi?: (letter: IncomingLetter) => void;
  onOpenLembarDisposisi?: (letter: IncomingLetter) => void;
}) {
  if (!letter) return null;
  const rek = getStatusRekapanSuratMasuk(letter);
  const entries = letter.riwayat_disposisi || [];
  const isDisposed = letter.status === 'Telah Didisposisikan';
  const canOpenDisposisiNow =
    canDispose &&
    rek.code !== 'SELESAI' &&
    letter.status !== 'Selesai' &&
    (isAdmin || isLetterReadyForPejabatDisposition(letter));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="riwayat-disp-title"
      className="fixed inset-0 z-[102] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        <div className="flex justify-between items-center px-6 py-4 bg-gradient-to-r from-slate-900 to-indigo-950 text-white">
          <div className="min-w-0 pr-3">
            <h2
              id="riwayat-disp-title"
              className="text-base sm:text-lg font-extrabold flex items-center gap-2"
            >
              <History className="w-5 h-5 text-indigo-200 shrink-0" />
              Detail Surat &amp; Riwayat Disposisi
            </h2>
            <p className="text-xs text-indigo-100/80 font-mono mt-0.5 truncate">
              {letter.nomorMadrasah || letter.noSurat} · {letter.noSuratAsli}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail riwayat disposisi"
            className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {/* Letter detail summary */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="text-[11px] font-medium text-slate-500">Pengirim</div>
                <div className="text-sm font-bold text-slate-900">{letter.pengirim}</div>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                  isDisposed
                    ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                    : rek.code === 'SELESAI'
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : rek.code === 'DITOLAK'
                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {letter.status === 'Telah Didisposisikan' ? 'Telah Didisposisikan' : rek.keterangan}
              </span>
            </div>
            <div>
              <div className="text-[11px] font-medium text-slate-500">Perihal</div>
              <div className="text-slate-800 font-medium leading-relaxed">{letter.perihal}</div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1.5 border-t border-slate-200/80">
              <div>
                <span className="text-slate-500">Tanggal Masuk: </span>
                <strong className="text-slate-800">{letter.tanggal}</strong>
              </div>
              <div>
                <span className="text-slate-500">Tujuan Saat Ini: </span>
                <strong className="text-indigo-800">{letter.tujuan || 'Admin TU'}</strong>
              </div>
            </div>
          </div>

          {/* Read-only notice for non-leadership accounts */}
          {!canDispose && (
            <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-[11px] text-amber-900">
              <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Mode lihat saja. Formulir disposisi surat hanya dapat diakses dan dikirimkan oleh{' '}
                <strong>Admin</strong>, <strong>Kepala Madrasah</strong>, dan <strong>Wakil Kepala Madrasah</strong>.
              </span>
            </div>
          )}

          {/* Saved Lembar Disposisi preview link */}
          {letter.lembarDisposisi && (
            <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed">
                  <div className="font-bold text-emerald-950">Lembar Disposisi Tersimpan</div>
                  <div className="text-[11px] text-emerald-800 mt-0.5">
                    Oleh <strong>{letter.lembarDisposisi.disimpanOleh}</strong> ({letter.lembarDisposisi.disimpanJabatan}) · {letter.lembarDisposisi.disimpanWaktu}
                  </div>
                  {letter.lembarDisposisi.kepada.length > 0 && (
                    <div className="text-[11px] text-emerald-900 mt-1">
                      Kepada: <strong>{letter.lembarDisposisi.kepada.join(', ')}</strong>
                    </div>
                  )}
                </div>
              </div>
              {onOpenLembarDisposisi && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLembarDisposisi(letter);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Lihat Lembar Disposisi
                </button>
              )}
            </div>
          )}

          {/* Real-time Riwayat Disposisi Timeline */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-slate-900">Riwayat Disposisi</h3>
              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                {entries.length} log tercatat
              </span>
            </div>
            <RiwayatDisposisiTimeline entries={entries} />
          </div>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <div>
            {canOpenDisposisiNow && onOpenDisposisi && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDisposisi(letter);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg cursor-pointer"
              >
                <Gavel className="w-3.5 h-3.5" />
                Isi Disposisi Surat
              </button>
            )}
            {canDispose && !isAdmin && rek.code !== 'SELESAI' && letter.status !== 'Selesai' && !isLetterReadyForPejabatDisposition(letter) && (
              <span className="text-[11px] font-medium text-amber-700">
                Menunggu ACC / tindak lanjut Admin PTSP sebelum dapat didisposisikan.
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
