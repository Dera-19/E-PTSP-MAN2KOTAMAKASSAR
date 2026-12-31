import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  DoorOpen,
  Download,
  Eye,
  FileText,
  Loader2,
  MessageCircle,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { CustomTemplate, LetterRequest, RequestStatus, TtdConfig } from '../types';
import {
  buildIzinKeluarContentData,
  formatWhatsAppUrl,
  isIzinKeluarJenis,
  isRequestDone,
} from '../lib/letterLogic';
import {
  buildLetterRequestPdfDataUrl,
  exportIzinKeluarReportPDF,
  exportIzinKeluarReportWord,
  exportLetterRequestPDF,
  exportLetterRequestWord,
} from '../lib/documentExport';
import { PdfCanvasViewer } from './PdfCanvasViewer';

interface Props {
  requests: LetterRequest[];
  loading: boolean;
  ttdConfig: TtdConfig;
  customTemplates: CustomTemplate[];
  onUpdateStatus: (id: string, status: RequestStatus) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
  canVerifyStatus?: boolean;
  canCreatePrint?: boolean;
  canDelete?: boolean;
}

const IZIN_STATUS_OPTIONS: Array<{ value: RequestStatus; label: string }> = [
  { value: 'Menunggu Diproses', label: 'Menunggu Diproses' },
  { value: 'Sedang Diproses', label: 'Sedang Diproses' },
  { value: 'Selesai / Sudah Dicetak', label: 'Selesai / Sudah Dicetak' },
];

type StatusFilter = 'ALL' | 'MENUNGGU' | 'PROSES' | 'SELESAI';

function getStatusBadge(status: RequestStatus): { label: string; cls: string } {
  if (isRequestDone(status)) {
    return {
      label: 'Selesai / Sudah Dicetak',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    };
  }
  if (status === 'Sedang Diproses' || status === 'Sedang Diverifikasi') {
    return {
      label: 'Sedang Diproses',
      cls: 'bg-amber-50 text-amber-700 border-amber-200',
    };
  }
  return {
    label: 'Menunggu Diproses',
    cls: 'bg-rose-50 text-rose-700 border-rose-200',
  };
}

export function AdminIzinKeluarView({
  requests,
  loading,
  ttdConfig,
  customTemplates,
  onUpdateStatus,
  onDelete,
  onToast,
  canVerifyStatus = true,
  canCreatePrint = true,
  canDelete = true,
}: Props) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [activeReq, setActiveReq] = useState<LetterRequest | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const izinList = useMemo(
    () => requests.filter((r) => isIzinKeluarJenis(r.jenis)),
    [requests]
  );

  // Nomor urut langsung 1, 2, 3, ... secara kronologis (tanpa kode SRT-...)
  const numberById = useMemo(() => {
    const map = new Map<string, number>();
    const chronological = [...izinList].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    chronological.forEach((item, idx) => {
      map.set(item.id, idx + 1);
    });
    return map;
  }, [izinList]);

  const counts = useMemo(() => {
    const total = izinList.length;
    const menunggu = izinList.filter(
      (r) => r.status === 'Menunggu Diproses' || r.status === 'Menunggu Verifikasi'
    ).length;
    const selesai = izinList.filter((r) => isRequestDone(r.status)).length;
    const proses = total - menunggu - selesai;
    return { total, menunggu, proses, selesai };
  }, [izinList]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return izinList.filter((r) => {
      if (statusFilter === 'MENUNGGU') {
        if (r.status !== 'Menunggu Diproses' && r.status !== 'Menunggu Verifikasi') return false;
      } else if (statusFilter === 'SELESAI') {
        if (!isRequestDone(r.status)) return false;
      } else if (statusFilter === 'PROSES') {
        if (
          r.status === 'Menunggu Diproses' ||
          r.status === 'Menunggu Verifikasi' ||
          isRequestDone(r.status)
        ) {
          return false;
        }
      }
      if (!q) return true;
      const content = buildIzinKeluarContentData(r);
      const transport = content.rows.find(([l]) => l === 'Transport')?.[1] || '';
      const atasPermintaan = content.rows.find(([l]) => l === 'Atas Permintaan')?.[1] || '';
      const seqNo = numberById.get(r.id);
      const hay = [
        seqNo ? String(seqNo) : '',
        r.nama,
        r.identitas,
        r.kelas,
        r.keperluan,
        r.kontak,
        r.jamKeluar,
        transport,
        atasPermintaan,
        content.tanggalSurat,
        content.waliKelas,
        content.guruMapel,
        content.mataPelajaran,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [izinList, numberById, search, statusFilter]);

  const filterSubtitle = useMemo(() => {
    if (statusFilter === 'MENUNGGU') return 'Status Menunggu Diproses';
    if (statusFilter === 'PROSES') return 'Status Sedang Diproses';
    if (statusFilter === 'SELESAI') return 'Status Selesai / Dicetak';
    return 'Semua Pengajuan Izin Keluar';
  }, [statusFilter]);

  const previewPdf = useMemo(() => {
    if (!activeReq) return null;
    try {
      return buildLetterRequestPdfDataUrl(activeReq, 'kepala', ttdConfig, customTemplates);
    } catch {
      return null;
    }
  }, [activeReq, ttdConfig, customTemplates]);

  const handleStatusChange = async (id: string, nextStatus: RequestStatus) => {
    setSavingId(id);
    try {
      await onUpdateStatus(id, nextStatus);
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'Gagal memperbarui status surat izin keluar.',
        'error'
      );
    } finally {
      setSavingId(null);
    }
  };

  const handleDeleteConfirm = async (id: string) => {
    setDeletingId(id);
    try {
      await onDelete(id);
      setConfirmDeleteId(null);
      if (activeReq?.id === id) setActiveReq(null);
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : 'Gagal menghapus data surat izin keluar.',
        'error'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownloadPdf = (req: LetterRequest) => {
    try {
      exportLetterRequestPDF(req, 'kepala', ttdConfig, customTemplates);
      onToast('PDF Surat Izin Keluar berhasil diunduh.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengunduh PDF.', 'error');
    }
  };

  const handleDownloadWord = (req: LetterRequest) => {
    try {
      exportLetterRequestWord(req, 'kepala', ttdConfig, customTemplates);
      onToast('File Word Surat Izin Keluar berhasil diunduh.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengunduh file Word.', 'error');
    }
  };

  const handleDownloadReportPdf = () => {
    if (filtered.length === 0) {
      onToast('Tidak ada data untuk diunduh sebagai laporan.', 'warning');
      return;
    }
    try {
      exportIzinKeluarReportPDF(filtered, filterSubtitle);
      onToast('Laporan Izin Keluar (PDF) berhasil diunduh.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengunduh laporan PDF.', 'error');
    }
  };

  const handleDownloadReportWord = () => {
    if (filtered.length === 0) {
      onToast('Tidak ada data untuk diunduh sebagai laporan.', 'warning');
      return;
    }
    try {
      exportIzinKeluarReportWord(filtered, filterSubtitle);
      onToast('Laporan Izin Keluar (Word) berhasil diunduh.', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Gagal mengunduh laporan Word.', 'error');
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div className="bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 rounded-2xl p-5 sm:p-6 text-white shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <DoorOpen className="w-6 h-6 text-lime-200" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Surat Izin Keluar Madrasah
              </h1>
              <p className="text-sm text-emerald-100/90 mt-1">
                Daftar hasil permohonan Surat Keterangan Izin Meninggalkan Kelas/Madrasah lengkap dengan pratinjau cetak PDF, Word, dan unduh laporan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadReportPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold transition-colors shadow-xs cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Laporan PDF
            </button>
            <button
              type="button"
              onClick={handleDownloadReportWord}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-50 text-emerald-900 text-xs font-bold transition-colors shadow-xs cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              Laporan Word
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Total Pengajuan', value: counts.total, Icon: DoorOpen, cls: 'text-slate-800 bg-slate-100' },
          { label: 'Menunggu Diproses', value: counts.menunggu, Icon: Clock, cls: 'text-rose-700 bg-rose-50' },
          { label: 'Sedang Diproses', value: counts.proses, Icon: Loader2, cls: 'text-amber-700 bg-amber-50' },
          { label: 'Selesai / Dicetak', value: counts.selesai, Icon: CheckCircle2, cls: 'text-emerald-700 bg-emerald-50' },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-3.5"
          >
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${card.cls}`}>
              <card.Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-2xl font-extrabold text-slate-900 tabular-nums leading-none">
                {card.value}
              </div>
              <div className="text-xs font-medium text-slate-500 mt-1 truncate">
                {card.label}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nomor, nama murid, NIS, kelas, atau keperluan..."
              className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['ALL', `Semua (${counts.total})`],
                ['MENUNGGU', `Menunggu (${counts.menunggu})`],
                ['PROSES', `Diproses (${counts.proses})`],
                ['SELESAI', `Selesai (${counts.selesai})`],
              ] as Array<[StatusFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  statusFilter === key
                    ? 'bg-emerald-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-slate-500 flex flex-col items-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
            <span className="text-sm">Memuat data surat izin keluar...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
            <DoorOpen className="w-9 h-9 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              Belum ada data Surat Izin Keluar
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Pengajuan baru dari formulir permohonan akan otomatis muncul di sini.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((req, idx) => {
              const d = buildIzinKeluarContentData(req);
              const transport = d.rows.find(([l]) => l === 'Transport')?.[1] || '-';
              const atasPermintaan = d.rows.find(([l]) => l === 'Atas Permintaan')?.[1] || '-';
              const badge = getStatusBadge(req.status);
              const waUrl = formatWhatsAppUrl(req.kontak);
              const isSaving = savingId === req.id;
              const isDeleting = deletingId === req.id;
              const seqNo = numberById.get(req.id) ?? idx + 1;

              return (
                <div
                  key={req.id}
                  className="p-4 rounded-2xl border border-slate-200 hover:border-emerald-300 bg-white transition-colors space-y-3"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center justify-center min-w-[28px] text-xs font-mono font-extrabold text-emerald-900 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md tabular-nums">
                          {seqNo}
                        </span>
                        <span className="text-xs text-slate-500 font-medium">
                          {d.tanggalSurat || req.tanggalPengajuan}
                        </span>
                        {req.jamKeluar && (
                          <span className="text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                            Jam Keluar: {req.jamKeluar}
                          </span>
                        )}
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-md border ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </div>

                      <div className="text-base font-extrabold text-slate-900">
                        {req.nama}
                        {req.kelas && (
                          <span className="text-sm font-semibold text-emerald-700 ml-2">
                            {req.kelas}
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-1 text-xs text-slate-600 pt-1">
                        <div>
                          <span className="font-semibold text-slate-500">NIS:</span>{' '}
                          <span className="font-mono text-slate-800">{req.identitas || '-'}</span>
                        </div>
                        <div>
                          <span className="font-semibold text-slate-500">Keperluan:</span>{' '}
                          <span className="text-slate-800">{req.keperluan || '-'}</span>
                        </div>
                        <div>
                          <span className="font-semibold text-slate-500">Transport:</span>{' '}
                          <span className="text-slate-800">{transport}</span>
                        </div>
                        <div>
                          <span className="font-semibold text-slate-500">Atas Permintaan:</span>{' '}
                          <span className="text-slate-800">{atasPermintaan}</span>
                        </div>
                      </div>

                      {(d.waliKelas || d.guruMapel || d.mataPelajaran || req.kontak) && (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 pt-0.5">
                          {d.waliKelas && (
                            <span>
                              Wali/BK: <strong className="text-slate-700">{d.waliKelas}</strong>
                            </span>
                          )}
                          {(d.guruMapel || d.mataPelajaran) && (
                            <span>
                              Guru Mapel:{' '}
                              <strong className="text-slate-700">
                                {d.guruMapel || '-'}
                                {d.mataPelajaran ? ` (${d.mataPelajaran})` : ''}
                              </strong>
                            </span>
                          )}
                          {req.kontak && waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-medium"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              {req.kontak}
                            </a>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {canVerifyStatus && (
                        <select
                          aria-label={`Status izin keluar ${req.nama}`}
                          disabled={isSaving}
                          value={
                            isRequestDone(req.status)
                              ? 'Selesai / Sudah Dicetak'
                              : req.status === 'Sedang Diproses' || req.status === 'Sedang Diverifikasi'
                                ? 'Sedang Diproses'
                                : 'Menunggu Diproses'
                          }
                          onChange={(e) =>
                            handleStatusChange(req.id, e.target.value as RequestStatus)
                          }
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 disabled:opacity-60"
                        >
                          {IZIN_STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      )}

                      <button
                        type="button"
                        onClick={() => setActiveReq(req)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Lihat Surat
                      </button>

                      {canCreatePrint && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(req)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadWord(req)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-colors cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Word
                          </button>
                        </>
                      )}

                      {canDelete && (
                        confirmDeleteId === req.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={isDeleting}
                              onClick={() => handleDeleteConfirm(req.id)}
                              className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
                            >
                              {isDeleting ? 'Menghapus...' : 'Ya, Hapus'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(req.id)}
                            title="Hapus data"
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {activeReq && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-slate-900 truncate">
                  Pratinjau Surat Izin Keluar — {activeReq.nama}
                </h2>
                <p className="text-xs text-slate-500 truncate">
                  No. {numberById.get(activeReq.id) ?? '-'} · {activeReq.kelas || '-'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {canCreatePrint && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleDownloadPdf(activeReq)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Unduh PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadWord(activeReq)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      Unduh Word
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setActiveReq(null)}
                  className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                  aria-label="Tutup pratinjau"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto bg-slate-100 p-4">
              {previewPdf?.fileData ? (
                <PdfCanvasViewer fileData={previewPdf.fileData} />
              ) : (
                <div className="py-12 text-center text-sm text-slate-600">
                  Pratinjau PDF tidak tersedia. Silakan gunakan tombol Unduh PDF atau Word.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
