import { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  Loader2,
  MessageCircle,
  MessageSquareWarning,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { LetterRequest, RequestStatus } from '../types';
import {
  formatMonthYearKeyLabel,
  formatWhatsAppUrl,
  isDumasJenis,
  isRequestDone,
  parseDumasMeta,
} from '../lib/letterLogic';
import { buildDumasPdfDataUrl, exportDumasPDF } from '../lib/dumasPdf';
import {
  exportDumasItemWord,
  exportDumasReportPDF,
  exportDumasReportWord,
} from '../lib/documentExport';
import { PdfCanvasViewer } from './PdfCanvasViewer';

interface Props {
  requests: LetterRequest[];
  loading: boolean;
  onUpdateStatus: (id: string, status: RequestStatus) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
  canVerifyStatus?: boolean;
  canDelete?: boolean;
}

const DUMAS_STATUS_OPTIONS: Array<{ value: RequestStatus; label: string }> = [
  { value: 'Menunggu Diproses', label: 'Menunggu Ditinjau' },
  { value: 'Sedang Diproses', label: 'Sedang Ditindaklanjuti' },
  { value: 'Selesai / Sudah Dicetak', label: 'Selesai Ditindaklanjuti' },
];

type StatusFilter = 'ALL' | 'MENUNGGU' | 'PROSES' | 'SELESAI';

function getDumasStatusBadge(status: RequestStatus): { label: string; cls: string } {
  if (isRequestDone(status)) {
    return { label: 'Selesai Ditindaklanjuti', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  }
  if (status === 'Sedang Diproses' || status === 'Sedang Diverifikasi') {
    return { label: 'Sedang Ditindaklanjuti', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
  }
  return { label: 'Menunggu Ditinjau', cls: 'bg-rose-50 text-rose-700 border-rose-200' };
}

export function AdminDumasView({
  requests,
  loading,
  onUpdateStatus,
  onDelete,
  onToast,
  canVerifyStatus = true,
  canDelete = true,
}: Props) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [activeReq, setActiveReq] = useState<LetterRequest | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);

  const dumasList = useMemo(
    () => requests.filter((r) => isDumasJenis(r.jenis)),
    [requests]
  );

  const counts = useMemo(() => {
    const total = dumasList.length;
    const menunggu = dumasList.filter(
      (r) => r.status === 'Menunggu Diproses' || r.status === 'Menunggu Verifikasi'
    ).length;
    const selesai = dumasList.filter((r) => isRequestDone(r.status)).length;
    const proses = total - menunggu - selesai;
    return { total, menunggu, proses, selesai };
  }, [dumasList]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dumasList.filter((r) => {
      const done = isRequestDone(r.status);
      const isWait = r.status === 'Menunggu Diproses' || r.status === 'Menunggu Verifikasi';
      if (statusFilter === 'MENUNGGU' && !isWait) return false;
      if (statusFilter === 'PROSES' && (isWait || done)) return false;
      if (statusFilter === 'SELESAI' && !done) return false;
      if (!q) return true;
      const meta = parseDumasMeta(r);
      return [
        r.kodeReg,
        meta.tanggalAduan,
        meta.nama,
        meta.kontak,
        meta.hal,
        meta.kejadian,
        meta.saran,
        getDumasStatusBadge(r.status).label,
      ].some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [dumasList, search, statusFilter]);

  const handleChangeStatus = async (req: LetterRequest, nextStatus: RequestStatus) => {
    setSavingId(req.id);
    try {
      await onUpdateStatus(req.id, nextStatus);
      setActiveReq((prev) => (prev && prev.id === req.id ? { ...prev, status: nextStatus } : prev));
    } finally {
      setSavingId(null);
    }
  };

  const handleDownloadPdf = (req: LetterRequest) => {
    try {
      exportDumasPDF(req);
      onToast('PDF Formulir Pengaduan Masyarakat berhasil diunduh.', 'success');
    } catch {
      onToast('Gagal membuat PDF pengaduan.', 'error');
    }
  };

  const handleDownloadWord = (req: LetterRequest) => {
    try {
      exportDumasItemWord(req);
      onToast('Word Formulir Pengaduan Masyarakat berhasil diunduh.', 'success');
    } catch {
      onToast('Gagal membuat Word pengaduan.', 'error');
    }
  };

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDelete(id);
      if (activeReq?.id === id) setActiveReq(null);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const activeMeta = useMemo(() => (activeReq ? parseDumasMeta(activeReq) : null), [activeReq]);
  const activePdf = useMemo(() => {
    if (!activeReq) return null;
    try {
      return buildDumasPdfDataUrl(activeReq);
    } catch {
      return null;
    }
  }, [activeReq]);

  return (
    <div className="py-7 px-4 sm:px-6 max-w-7xl mx-auto view-enter">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-emerald-700 mb-1">Pengelolaan Pengaduan</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Aduan Masyarakat (Dumas)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Kelola laporan dan keluhan masyarakat, tinjau isi pengaduan, perbarui status tindak lanjut, dan unduh PDF/Word sesuai format resmi.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setArchiveOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold shadow-xs whitespace-nowrap cursor-pointer"
          >
            <Archive className="w-3.5 h-3.5" />
            Lihat Arsip Lengkap
          </button>
          <button
            type="button"
            onClick={() => {
              const label =
                statusFilter === 'ALL'
                  ? 'Semua Aduan Masyarakat'
                  : `Status: ${statusFilter}`;
              exportDumasReportPDF(filtered, label);
              onToast('Laporan Aduan Masyarakat (PDF) berhasil diunduh.', 'success');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold shadow-xs whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Laporan PDF
          </button>
          <button
            type="button"
            onClick={() => {
              const label =
                statusFilter === 'ALL'
                  ? 'Semua Aduan Masyarakat'
                  : `Status: ${statusFilter}`;
              exportDumasReportWord(filtered, label);
              onToast('Laporan Aduan Masyarakat (Word) berhasil diunduh.', 'success');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-xl text-xs font-bold shadow-xs whitespace-nowrap cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            Laporan Word
          </button>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="surface-card rounded-2xl p-4 border border-slate-200/90">
          <div className="text-xs font-semibold text-slate-500">Total Aduan</div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1 tabular-nums">{counts.total}</div>
        </div>
        <div className="surface-card rounded-2xl p-4 border border-rose-100">
          <div className="text-xs font-semibold text-rose-600">Menunggu Ditinjau</div>
          <div className="text-2xl font-extrabold text-rose-700 mt-1 tabular-nums">{counts.menunggu}</div>
        </div>
        <div className="surface-card rounded-2xl p-4 border border-amber-100">
          <div className="text-xs font-semibold text-amber-700">Sedang Ditindaklanjuti</div>
          <div className="text-2xl font-extrabold text-amber-700 mt-1 tabular-nums">{counts.proses}</div>
        </div>
        <div className="surface-card rounded-2xl p-4 border border-emerald-100">
          <div className="text-xs font-semibold text-emerald-700">Selesai</div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1 tabular-nums">{counts.selesai}</div>
        </div>
      </div>

      {/* Search & Status Filters */}
      <div className="surface-card rounded-2xl p-4 mb-5 border border-slate-200/90 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama pelapor, keluhan, kode reg..."
            className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Hapus pencarian"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ['ALL', 'Semua'],
            ['MENUNGGU', 'Menunggu'],
            ['PROSES', 'Diproses'],
            ['SELESAI', 'Selesai'],
          ] as Array<[StatusFilter, string]>).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                statusFilter === val
                  ? 'bg-emerald-700 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="surface-card rounded-2xl p-12 text-center border border-slate-200/90">
          <Loader2 className="w-6 h-6 text-emerald-600 animate-spin mx-auto mb-2" />
          <p className="text-sm text-slate-500">Memuat daftar aduan masyarakat...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="surface-card rounded-2xl p-12 text-center border border-dashed border-slate-300">
          <MessageSquareWarning className="w-10 h-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">
            {dumasList.length === 0
              ? 'Belum ada aduan masyarakat yang masuk.'
              : 'Tidak ada aduan yang cocok dengan pencarian atau filter.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((req) => {
            const meta = parseDumasMeta(req);
            const badge = getDumasStatusBadge(req.status);
            return (
              <div
                key={req.id}
                className="surface-card rounded-2xl p-4 sm:p-5 border border-slate-200/90 hover:border-emerald-300 transition-colors"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                        {req.kodeReg}
                      </span>
                      <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${badge.cls}`}>
                        {isRequestDone(req.status) ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        {badge.label}
                      </span>
                      <span className="text-xs text-slate-500">{meta.tanggalAduan}</span>
                    </div>

                    <h2 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                      {meta.nama || 'Pelapor'}
                    </h2>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                      <span className="font-mono">{meta.kontak}</span>
                    </div>

                    {meta.kejadian && (
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {meta.kejadian}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveReq(req)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Lihat &amp; Proses</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(req)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDownloadWord(req)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Word</span>
                    </button>

                    <a
                      href={formatWhatsAppUrl(meta.kontak)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Hubungi pelapor via WhatsApp"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WA</span>
                    </a>

                    {canDelete &&
                      (confirmDeleteId === req.id ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={deletingId === req.id}
                            onClick={() => handleConfirmDelete(req.id)}
                            className="px-2.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                          >
                            {deletingId === req.id ? '...' : 'Hapus'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(req.id)}
                          aria-label="Hapus aduan"
                          title="Hapus aduan"
                          className="p-2 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-600 hover:text-white transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail & PDF Preview Modal */}
      {activeReq && activeMeta && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          onClick={() => setActiveReq(null)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                    {activeReq.kodeReg}
                  </span>
                  <span className="text-xs text-slate-500">{activeMeta.tanggalAduan}</span>
                </div>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate mt-1">
                  Pengaduan — {activeMeta.nama || 'Pelapor'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveReq(null)}
                aria-label="Tutup modal"
                className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-5 gap-5">
              {/* Left: Structured Data + Status Control */}
              <div className="lg:col-span-2 space-y-4">
                <div className="rounded-xl border border-slate-200 overflow-hidden text-xs">
                  <div className="bg-emerald-900 text-white font-bold px-3.5 py-2 uppercase tracking-wide">
                    1. Data Pelapor
                  </div>
                  <div className="divide-y divide-slate-200">
                    <div className="grid grid-cols-3">
                      <div className="bg-slate-50 px-3 py-2 font-semibold text-slate-700">Tanggal</div>
                      <div className="col-span-2 px-3 py-2 text-slate-900">{activeMeta.tanggalAduan}</div>
                    </div>
                    <div className="grid grid-cols-3">
                      <div className="bg-slate-50 px-3 py-2 font-semibold text-slate-700">Nama</div>
                      <div className="col-span-2 px-3 py-2 text-slate-900 font-semibold">{activeMeta.nama}</div>
                    </div>
                    <div className="grid grid-cols-3">
                      <div className="bg-slate-50 px-3 py-2 font-semibold text-slate-700">No. HP / WA</div>
                      <div className="col-span-2 px-3 py-2 text-slate-900 font-mono">{activeMeta.kontak}</div>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 overflow-hidden text-xs">
                  <div className="bg-emerald-900 text-white font-bold px-3.5 py-2 uppercase tracking-wide">
                    2. Isi Pengaduan / Keluhan
                  </div>
                  <div className="p-3.5 space-y-3">
                    <div>
                      <div className="font-bold text-slate-700 mb-0.5">Ceritakan Kejadian / Keluhan Anda</div>
                      <div className="text-slate-800 whitespace-pre-wrap leading-relaxed">
                        {activeMeta.kejadian || '-'}
                      </div>
                    </div>
                    <div>
                      <div className="font-bold text-slate-700 mb-0.5">Saran / Harapan Perbaikan</div>
                      <div className="text-slate-800 whitespace-pre-wrap leading-relaxed">
                        {activeMeta.saran || '-'}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5 bg-slate-50/70">
                  <label htmlFor="dumas-status-select" className="block text-xs font-bold text-slate-700">
                    Status Tindak Lanjut
                  </label>
                  <select
                    id="dumas-status-select"
                    value={
                      DUMAS_STATUS_OPTIONS.some((o) => o.value === activeReq.status)
                        ? activeReq.status
                        : isRequestDone(activeReq.status)
                          ? 'Selesai / Sudah Dicetak'
                          : 'Menunggu Diproses'
                    }
                    disabled={!canVerifyStatus || savingId === activeReq.id}
                    onChange={(e) => handleChangeStatus(activeReq, e.target.value as RequestStatus)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white disabled:bg-slate-100 disabled:text-slate-500 text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-600"
                  >
                    {DUMAS_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(activeReq)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>PDF</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadWord(activeReq)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Word</span>
                    </button>
                    <a
                      href={formatWhatsAppUrl(activeMeta.kontak)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>Chat WA</span>
                    </a>
                  </div>
                </div>
              </div>

              {/* Right: Live PDF Preview */}
              <div className="lg:col-span-3 flex flex-col min-h-[420px]">
                <div className="text-xs font-bold text-slate-600 mb-2">
                  Pratinjau PDF (Formulir Pengaduan Masyarakat)
                </div>
                <div className="flex-1 rounded-xl border border-slate-200 bg-slate-100 overflow-hidden p-2">
                  {activePdf?.fileData ? (
                    <PdfCanvasViewer fileData={activePdf.fileData} />
                  ) : (
                    <div className="h-full flex items-center justify-center text-xs text-slate-500 p-6 text-center">
                      Pratinjau tidak tersedia karena ukuran dokumen terlalu besar. Gunakan tombol Unduh PDF.
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
      {archiveOpen && (
        <DumasArchiveModal
          items={dumasList}
          onClose={() => setArchiveOpen(false)}
          onOpenDetail={(req) => {
            setArchiveOpen(false);
            setActiveReq(req);
          }}
          onDownloadPdf={handleDownloadPdf}
          onDownloadWord={handleDownloadWord}
          onToast={onToast}
        />
      )}
    </div>
  );
}

function getDumasMonthKey(r: LetterRequest): string {
  const raw = String(r.bulanTahun || '').trim();
  const m = raw.match(/^(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[2]}-${m[1].padStart(2, '0')}`;
  return '';
}

function DumasArchiveModal({
  items,
  onClose,
  onOpenDetail,
  onDownloadPdf,
  onDownloadWord,
  onToast,
}: {
  items: LetterRequest[];
  onClose: () => void;
  onOpenDetail: (req: LetterRequest) => void;
  onDownloadPdf: (req: LetterRequest) => void;
  onDownloadWord: (req: LetterRequest) => void;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [monthFilter, setMonthFilter] = useState('ALL');

  const monthKeys = useMemo(() => {
    const set = new Set<string>();
    items.forEach((r) => {
      const k = getDumasMonthKey(r);
      if (k) set.add(k);
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((r) => {
      const done = isRequestDone(r.status);
      const isWait = r.status === 'Menunggu Diproses' || r.status === 'Menunggu Verifikasi';
      if (statusFilter === 'MENUNGGU' && !isWait) return false;
      if (statusFilter === 'PROSES' && (isWait || done)) return false;
      if (statusFilter === 'SELESAI' && !done) return false;
      if (monthFilter !== 'ALL' && getDumasMonthKey(r) !== monthFilter) return false;
      if (!q) return true;
      const meta = parseDumasMeta(r);
      return [
        r.kodeReg,
        meta.tanggalAduan,
        meta.nama,
        meta.kontak,
        meta.kejadian,
        meta.saran,
        getDumasStatusBadge(r.status).label,
      ].some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [items, search, statusFilter, monthFilter]);

  const summary = useMemo(() => {
    const menunggu = filtered.filter(
      (r) => r.status === 'Menunggu Diproses' || r.status === 'Menunggu Verifikasi'
    ).length;
    const selesai = filtered.filter((r) => isRequestDone(r.status)).length;
    return { total: filtered.length, menunggu, proses: filtered.length - menunggu - selesai, selesai };
  }, [filtered]);

  const filterSubtitle = [
    monthFilter !== 'ALL' ? formatMonthYearKeyLabel(monthFilter) : 'Semua Bulan',
    statusFilter !== 'ALL' ? statusFilter : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="dumas-arsip-title"
      className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
    >
      <div className="bg-white rounded-3xl shadow-2xl max-w-6xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
        <div className="flex justify-between items-center px-6 py-4 bg-gradient-to-r from-slate-900 to-teal-950 text-white shrink-0">
          <div>
            <h2 id="dumas-arsip-title" className="text-base sm:text-lg font-extrabold">
              Arsip Lengkap Aduan Masyarakat (Dumas)
            </h2>
            <p className="text-xs text-teal-100/80 mt-0.5">
              Telusuri seluruh riwayat pengaduan, filter per bulan/status, lalu unduh laporan PDF atau Word.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup arsip aduan"
            className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-3 shrink-0">
          <div className="flex flex-wrap gap-2 items-center justify-between">
            <div className="flex flex-wrap gap-1.5">
              {([
                ['ALL', 'Semua'],
                ['MENUNGGU', 'Menunggu'],
                ['PROSES', 'Diproses'],
                ['SELESAI', 'Selesai'],
              ] as Array<[StatusFilter, string]>).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setStatusFilter(val)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    statusFilter === val
                      ? 'bg-emerald-700 text-white'
                      : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 items-center">
              <select
                aria-label="Filter bulan arsip aduan"
                value={monthFilter}
                onChange={(e) => setMonthFilter(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white font-medium"
              >
                <option value="ALL">Semua Bulan</option>
                {monthKeys.map((k) => (
                  <option key={k} value={k}>
                    {formatMonthYearKeyLabel(k)}
                  </option>
                ))}
              </select>
              <input
                type="search"
                aria-label="Cari arsip aduan"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari pelapor, keluhan, kode..."
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-600">
            <span>Total tampil: <strong className="text-slate-900">{summary.total}</strong></span>
            <span>Menunggu: <strong className="text-rose-700">{summary.menunggu}</strong></span>
            <span>Diproses: <strong className="text-amber-700">{summary.proses}</strong></span>
            <span>Selesai: <strong className="text-emerald-700">{summary.selesai}</strong></span>
          </div>
        </div>

        <div className="overflow-y-auto flex-1">
          <table className="w-full text-left text-xs min-w-[780px]">
            <thead className="bg-slate-100 text-slate-700 border-b border-slate-200 sticky top-0">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Kode &amp; Tgl</th>
                <th className="py-2.5 px-3 font-semibold">Pelapor &amp; WA</th>
                <th className="py-2.5 px-3 font-semibold">Kejadian / Keluhan</th>
                <th className="py-2.5 px-3 font-semibold">Saran / Harapan</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold text-center">Unduh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Tidak ada data arsip aduan yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const m = parseDumasMeta(r);
                  const badge = getDumasStatusBadge(r.status);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50 align-top">
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900">{r.kodeReg}</div>
                        <div className="text-[11px] text-slate-500">{m.tanggalAduan || r.tanggalPengajuan}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{m.nama || '-'}</div>
                        <div className="font-mono text-[11px] text-slate-500">{m.kontak || '-'}</div>
                      </td>
                      <td className="py-2.5 px-3 max-w-[260px]">
                        <div className="text-[11px] text-slate-700 line-clamp-3">{m.kejadian || '-'}</div>
                      </td>
                      <td className="py-2.5 px-3 max-w-[220px]">
                        <div className="text-[11px] text-slate-600 line-clamp-2">{m.saran || '-'}</div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-bold ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenDetail(r)}
                            className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-[10px] font-semibold cursor-pointer"
                          >
                            Buka
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadPdf(r)}
                            className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-md text-[10px] font-bold cursor-pointer"
                          >
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadWord(r)}
                            className="px-2 py-1 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-md text-[10px] font-bold cursor-pointer"
                          >
                            Word
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                exportDumasReportPDF(filtered, filterSubtitle);
                onToast('Laporan Arsip Aduan Masyarakat (PDF) berhasil diunduh.', 'success');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Laporan PDF
            </button>
            <button
              type="button"
              onClick={() => {
                exportDumasReportWord(filtered, filterSubtitle);
                onToast('Laporan Arsip Aduan Masyarakat (Word) berhasil diunduh.', 'success');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              Unduh Laporan Word
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
