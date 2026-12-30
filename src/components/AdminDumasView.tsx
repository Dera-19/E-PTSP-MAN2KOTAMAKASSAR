import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Loader2,
  MessageCircle,
  MessageSquareWarning,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { LetterRequest, RequestStatus } from '../types';
import {
  formatWhatsAppUrl,
  isDumasJenis,
  isRequestDone,
  parseDumasMeta,
} from '../lib/letterLogic';
import { buildDumasPdfDataUrl, exportDumasPDF } from '../lib/dumasPdf';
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
      <div className="mb-6">
        <p className="text-xs font-medium text-emerald-700 mb-1">Pengelolaan Pengaduan</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Aduan Masyarakat (Dumas)
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Kelola laporan dan keluhan masyarakat, tinjau isi pengaduan, perbarui status tindak lanjut, dan unduh PDF sesuai format resmi Formulir Pengaduan Masyarakat.
        </p>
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
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh PDF</span>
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
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh PDF</span>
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
    </div>
  );
}
