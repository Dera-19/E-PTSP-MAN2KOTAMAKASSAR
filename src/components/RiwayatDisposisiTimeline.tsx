import {
  CheckCircle2,
  Clock,
  FileCheck2,
  History,
  MessageCircle,
  Printer,
  Send,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  IncomingLetter,
  RiwayatDisposisiEntry,
  RiwayatEntry,
  StaffMember,
  StaffProfile,
} from '../types';
import {
  buildUnifiedLetterTimeline,
  TimelineItemKind,
} from '../lib/letterLogic';

function getTimelineVisual(kind: TimelineItemKind) {
  switch (kind) {
    case 'forward':
      return {
        dot: 'bg-sky-600 text-white',
        ring: 'ring-sky-100',
        line: 'bg-sky-200',
        card: 'bg-sky-50/70 border-sky-200',
        label: 'text-sky-800',
        icon: Send,
      };
    case 'teruskan_admin':
      return {
        dot: 'bg-amber-600 text-white',
        ring: 'ring-amber-100',
        line: 'bg-amber-200',
        card: 'bg-amber-50/70 border-amber-200',
        label: 'text-amber-900',
        icon: Send,
      };
    case 'wa_direct':
    case 'wa_admin':
      return {
        dot: 'bg-emerald-600 text-white',
        ring: 'ring-emerald-100',
        line: 'bg-emerald-200',
        card: 'bg-emerald-50/80 border-emerald-200',
        label: 'text-emerald-800',
        icon: MessageCircle,
      };
    case 'selesai_langsung':
    case 'balas_selesai':
    case 'acc':
    case 'guru_confirm':
      return {
        dot: 'bg-emerald-600 text-white',
        ring: 'ring-emerald-100',
        line: 'bg-emerald-200',
        card: 'bg-emerald-50/70 border-emerald-200',
        label: 'text-emerald-800',
        icon: CheckCircle2,
      };
    case 'tolak':
      return {
        dot: 'bg-rose-600 text-white',
        ring: 'ring-rose-100',
        line: 'bg-rose-200',
        card: 'bg-rose-50/70 border-rose-200',
        label: 'text-rose-800',
        icon: XCircle,
      };
    case 'lembar_disposisi':
      return {
        dot: 'bg-sky-600 text-white',
        ring: 'ring-sky-100',
        line: 'bg-sky-200',
        card: 'bg-sky-50/80 border-sky-200',
        label: 'text-sky-900',
        icon: FileCheck2,
      };
    case 'disposisi':
      return {
        dot: 'bg-indigo-600 text-white',
        ring: 'ring-indigo-100',
        line: 'bg-indigo-200',
        card: 'bg-indigo-50/60 border-indigo-200',
        label: 'text-indigo-800',
        icon: UserCheck,
      };
    default:
      return {
        dot: 'bg-slate-600 text-white',
        ring: 'ring-slate-100',
        line: 'bg-slate-200',
        card: 'bg-slate-50 border-slate-200',
        label: 'text-slate-700',
        icon: Clock,
      };
  }
}

export function RiwayatDisposisiTimeline({
  entries,
  riwayat,
  guruStatus,
  guruAlasan,
  guruKonfirmasiAt,
  fallbackJabatan,
  staffList,
  profilesMap,
  compact = false,
}: {
  entries?: RiwayatDisposisiEntry[];
  riwayat?: RiwayatEntry[];
  guruStatus?: string;
  guruAlasan?: string;
  guruKonfirmasiAt?: string;
  fallbackJabatan?: string;
  staffList?: StaffMember[];
  profilesMap?: Record<string, StaffProfile>;
  compact?: boolean;
}) {
  const items = buildUnifiedLetterTimeline({
    entries,
    riwayat,
    guruStatus,
    guruAlasan,
    guruKonfirmasiAt,
    fallbackJabatan,
    staffList,
    profilesMap,
  });

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-5 text-center">
        <History className="w-5 h-5 text-slate-400 mx-auto mb-1.5" />
        <p className="text-xs font-medium text-slate-500">
          Belum ada riwayat disposisi atau progres untuk surat ini.
        </p>
      </div>
    );
  }

  return (
    <ol className="relative space-y-0">
      {items.map((item, idx) => {
        const isFirst = idx === 0;
        const isLast = idx === items.length - 1;
        const vis = getTimelineVisual(item.kind);
        const Icon = vis.icon;
        return (
          <li
            key={item.id}
            className="relative flex items-start gap-3 pb-3.5 last:pb-0"
          >
            {!isLast && (
              <span
                aria-hidden="true"
                className={`absolute left-[13px] top-7 bottom-0 w-0.5 ${vis.line}`}
              />
            )}

            <div
              className={`relative z-10 w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${vis.dot} ${
                isLast ? `ring-4 ${vis.ring}` : ''
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
            </div>

            <div
              className={`flex-1 min-w-0 rounded-xl border ${compact ? 'px-3 py-2' : 'px-3.5 py-2.5'} ${vis.card}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <span className={`text-[10px] font-bold uppercase tracking-wide ${vis.label}`}>
                  {item.badge}
                  {isFirst && item.kind === 'forward' ? ' · Riwayat Pertama' : ''}
                  {isLast && items.length > 1 ? ' · Terbaru' : ''}
                </span>
                {item.waktu && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-slate-500 tabular-nums">
                    <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                    {item.waktu}
                  </span>
                )}
              </div>
              <p className="text-xs font-medium text-slate-900 leading-relaxed">
                {item.body}
              </p>
              {item.catatan && (
                <p className="text-[11px] text-slate-600 mt-1">
                  Catatan: {item.catatan}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function RiwayatDisposisiModal({
  letter,
  staffList = [],
  profilesMap = {},
  onClose,
  onOpenDisposisi,
}: {
  letter: IncomingLetter | null;
  staffList?: StaffMember[];
  profilesMap?: Record<string, StaffProfile>;
  onClose: () => void;
  onOpenDisposisi?: (letter: IncomingLetter) => void;
}) {
  if (!letter) return null;
  const totalLogs = buildUnifiedLetterTimeline({
    entries: letter.riwayat_disposisi,
    riwayat: letter.riwayat,
    guruStatus: letter.guruStatus,
    guruAlasan: letter.guruAlasan,
    guruKonfirmasiAt: letter.guruKonfirmasiAt,
    fallbackJabatan: letter.tujuan,
    staffList,
    profilesMap,
  }).length;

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
              Riwayat Disposisi
            </h2>
            <p className="text-xs text-indigo-100/80 mt-0.5 truncate">
              {letter.nomorMadrasah || 'Belum Bernomor'}
              {letter.noSuratAsli ? ` · ${letter.noSuratAsli}` : ''}
              {letter.perihal ? ` — ${letter.perihal}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup riwayat disposisi"
            className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-3">
          {letter.lembarDisposisi && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-emerald-50 border border-emerald-300 px-4 py-3 text-emerald-950">
              <div className="flex items-start gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <div className="font-extrabold text-emerald-900">
                    Lembar Disposisi Sudah Diisi oleh Pimpinan
                  </div>
                  <div className="text-[11px] text-emerald-800 mt-0.5">
                    {letter.lembarDisposisi.disimpanOleh} ({letter.lembarDisposisi.disimpanJabatan}) · {letter.lembarDisposisi.disimpanWaktu}
                  </div>
                </div>
              </div>
              {onOpenDisposisi && (
                <button
                  type="button"
                  onClick={() => onOpenDisposisi(letter)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold shrink-0 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Lihat Lembar Disposisi
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700">Linimasa Disposisi &amp; Progres</span>
            <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
              {totalLogs} log tercatat
            </span>
          </div>
          <RiwayatDisposisiTimeline
            entries={letter.riwayat_disposisi}
            riwayat={letter.riwayat}
            guruStatus={letter.guruStatus}
            guruAlasan={letter.guruAlasan}
            guruKonfirmasiAt={letter.guruKonfirmasiAt}
            fallbackJabatan={letter.tujuan}
            staffList={staffList}
            profilesMap={profilesMap}
          />
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap justify-end gap-2">
          {letter.lembarDisposisi && onOpenDisposisi && (
            <button
              type="button"
              onClick={() => onOpenDisposisi(letter)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Lihat Lembar Disposisi
            </button>
          )}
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
