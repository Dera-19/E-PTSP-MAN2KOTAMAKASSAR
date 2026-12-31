import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CalendarOff,
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  MapPin,
  MessageCircle,
  Paperclip,
  RotateCcw,
  Save,
  Search,
  Trash2,
  UserCog,
  X,
} from 'lucide-react';
import {
  CUTI_JENIS_OPTIONS,
  CUTI_KEPUTUSAN_OPTIONS,
  CutiConfig,
  CutiKeputusan,
  CutiMeta,
  FIELD_LIMITS,
  LetterRequest,
  RequestStatus,
  TtdConfig,
} from '../types';
import {
  encodeCutiDecisionCompact,
  formatMonthYearKeyLabel,
  formatWhatsAppUrl,
  getCutiJenisLabel,
  isCutiJenis,
  isRequestDone,
  normalizeCutiConfig,
  parseCutiMeta,
} from '../lib/letterLogic';
import { buildCutiPdfDataUrl, exportCutiPDF } from '../lib/cutiPdf';
import {
  exportCutiItemWord,
  exportCutiReportPDF,
  exportCutiReportWord,
} from '../lib/documentExport';
import { PdfCanvasViewer } from './PdfCanvasViewer';

interface Props {
  requests: LetterRequest[];
  loading: boolean;
  ttdConfig: TtdConfig;
  cutiConfig: CutiConfig | null;
  onSaveCutiConfig: (cfg: CutiConfig) => Promise<boolean>;
  onResetCutiConfig: () => Promise<boolean>;
  onUpdateStatus: (id: string, status: RequestStatus) => Promise<void>;
  onSaveCutiProcess: (
    req: LetterRequest,
    params: {
      status: RequestStatus;
      nomorResi: string;
      hasilSurat?: { hasilSuratName: string; hasilSuratType: string; hasilSuratData: string };
    }
  ) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onPreviewBukti: (req: LetterRequest) => void;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
  canManageConfig?: boolean;
  canCreatePrint?: boolean;
  canVerifyStatus?: boolean;
  canDelete?: boolean;
}

const CUTI_STATUS_OPTIONS: { value: RequestStatus; label: string }[] = [
  { value: 'Menunggu Verifikasi', label: 'Menunggu Verifikasi' },
  { value: 'Sedang Diverifikasi', label: 'Sedang Diverifikasi' },
  { value: 'Menunggu Pengesahan', label: 'Menunggu Pengesahan' },
  { value: 'Telah di TTD', label: 'Selesai / Telah di TTD' },
];

export function AdminCutiView({
  requests,
  loading,
  ttdConfig,
  cutiConfig,
  onSaveCutiConfig,
  onResetCutiConfig,
  onUpdateStatus,
  onSaveCutiProcess,
  onDelete,
  onPreviewBukti,
  onToast,
  canManageConfig = true,
  canCreatePrint = true,
  canVerifyStatus = true,
  canDelete = true,
}: Props) {
  const [search, setSearch] = useState('');
  const [filterJenis, setFilterJenis] = useState('ALL');
  const [activeCuti, setActiveCuti] = useState<LetterRequest | null>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  const effectiveCutiConfig = useMemo(
    () => normalizeCutiConfig(cutiConfig, ttdConfig),
    [cutiConfig, ttdConfig]
  );

  const cutiList = useMemo(
    () => requests.filter((r) => isCutiJenis(r.jenis)),
    [requests]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cutiList.filter((r) => {
      const meta = parseCutiMeta(r, ttdConfig, effectiveCutiConfig);
      if (filterJenis !== 'ALL' && meta.jenisCutiId !== filterJenis) return false;
      if (!q) return true;
      return [
        r.kodeReg,
        meta.nama,
        meta.nip,
        meta.jabatan,
        meta.unitKerja,
        meta.golPangkat,
        getCutiJenisLabel(meta.jenisCutiId),
        meta.alasanCuti,
        r.status,
      ].some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [cutiList, search, filterJenis, ttdConfig, effectiveCutiConfig]);

  const counts = useMemo(() => {
    const total = cutiList.length;
    const menunggu = cutiList.filter(
      (r) => r.status === 'Menunggu Verifikasi' || r.status === 'Menunggu Diproses'
    ).length;
    const selesai = cutiList.filter((r) => isRequestDone(r.status)).length;
    const proses = total - menunggu - selesai;
    return { total, menunggu, proses, selesai };
  }, [cutiList]);

  return (
    <div className="py-7 px-4 sm:px-6 max-w-7xl mx-auto view-enter">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-emerald-700 mb-1">Administrasi Kepegawaian</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Pengajuan Cuti Pegawai
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Kelola pengajuan cuti PNS, lengkapi catatan cuti &amp; keputusan pejabat, lalu terbitkan PDF sesuai format Anak Lampiran 1.b BKN No. 24 Tahun 2017.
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
              exportCutiReportPDF(filtered, ttdConfig, effectiveCutiConfig, filterJenis === 'ALL' ? 'Semua Pengajuan Cuti' : getCutiJenisLabel(filterJenis));
              onToast('Laporan Cuti (PDF) berhasil diunduh.', 'success');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold shadow-xs whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Laporan PDF
          </button>
          <button
            type="button"
            onClick={() => {
              exportCutiReportWord(filtered, ttdConfig, effectiveCutiConfig, filterJenis === 'ALL' ? 'Semua Pengajuan Cuti' : getCutiJenisLabel(filterJenis));
              onToast('Laporan Cuti (Word) berhasil diunduh.', 'success');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-xl text-xs font-bold shadow-xs whitespace-nowrap cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            Laporan Word
          </button>
          {canManageConfig && (
            <button
              type="button"
              onClick={() => setConfigOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-bold shadow-xs whitespace-nowrap cursor-pointer"
            >
              <UserCog className="w-3.5 h-3.5" />
              Ubah Atasan &amp; Kepala
            </button>
          )}
        </div>
      </div>

      {/* Ringkasan Atasan Langsung & Kepala aktif */}
      <div className="surface-card rounded-2xl p-4 mb-5 flex flex-col md:flex-row md:items-center justify-between gap-3 border border-emerald-100">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1 text-xs">
          <div>
            <div className="text-[11px] font-semibold text-slate-500">Atasan Langsung (Bagian VII)</div>
            <div className="font-bold text-slate-900 mt-0.5 truncate">{effectiveCutiConfig.atasanNama}</div>
            <div className="font-mono text-[11px] text-slate-600">
              {effectiveCutiConfig.atasanNip ? `NIP. ${effectiveCutiConfig.atasanNip}` : 'NIP belum diisi'}
            </div>
          </div>
          <div>
            <div className="text-[11px] font-semibold text-slate-500">
              {effectiveCutiConfig.pejabatJabatan || 'KEPALA'} (Bagian VIII)
            </div>
            <div className="font-bold text-slate-900 mt-0.5 truncate">{effectiveCutiConfig.pejabatNama}</div>
            <div className="font-mono text-[11px] text-slate-600">
              {effectiveCutiConfig.pejabatNip ? `NIP. ${effectiveCutiConfig.pejabatNip}` : 'NIP belum diisi'}
            </div>
          </div>
        </div>
        {canManageConfig && (
          <button
            type="button"
            onClick={() => setConfigOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold w-fit whitespace-nowrap cursor-pointer shrink-0"
          >
            <UserCog className="w-3.5 h-3.5" />
            Ubah Nama &amp; NIP
          </button>
        )}
      </div>

      {/* Ringkasan */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <div className="surface-card rounded-2xl p-4">
          <div className="text-xs font-medium text-slate-500">Total Pengajuan</div>
          <div className="text-2xl font-extrabold text-slate-900 tabular-nums mt-1">{counts.total}</div>
        </div>
        <div className="surface-card rounded-2xl p-4 border-l-4 border-l-amber-400">
          <div className="text-xs font-medium text-amber-800">Menunggu Verifikasi</div>
          <div className="text-2xl font-extrabold text-amber-700 tabular-nums mt-1">{counts.menunggu}</div>
        </div>
        <div className="surface-card rounded-2xl p-4 border-l-4 border-l-sky-400">
          <div className="text-xs font-medium text-sky-800">Sedang Diproses</div>
          <div className="text-2xl font-extrabold text-sky-700 tabular-nums mt-1">{counts.proses}</div>
        </div>
        <div className="surface-card rounded-2xl p-4 border-l-4 border-l-emerald-500">
          <div className="text-xs font-medium text-emerald-800">Selesai / Telah di TTD</div>
          <div className="text-2xl font-extrabold text-emerald-700 tabular-nums mt-1">{counts.selesai}</div>
        </div>
      </div>

      <div className="surface-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, NIP, jabatan, kode registrasi..."
              className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-xl text-xs bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <select
            aria-label="Filter jenis cuti"
            value={filterJenis}
            onChange={(e) => setFilterJenis(e.target.value)}
            className="px-3.5 py-2 border border-slate-200 rounded-xl text-xs font-semibold bg-white text-slate-700"
          >
            <option value="ALL">Semua Jenis Cuti</option>
            {CUTI_JENIS_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            Memuat data pengajuan cuti...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-14 text-center">
            <CalendarOff className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <div className="text-sm font-bold text-slate-700">Belum ada pengajuan cuti</div>
            <p className="text-xs text-slate-500 mt-1">
              Pengajuan cuti baru dari halaman Beranda akan tampil otomatis di sini.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto -mx-5 sm:-mx-6 px-5 sm:px-6">
            <table className="w-full text-left border-collapse min-w-[920px]">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-3">Registrasi</th>
                  <th className="py-3 px-3">Pegawai</th>
                  <th className="py-3 px-3">Jenis &amp; Alasan Cuti</th>
                  <th className="py-3 px-3">Alamat &amp; Kontak</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filtered.map((r) => {
                  const meta = parseCutiMeta(r, ttdConfig, effectiveCutiConfig);
                  const done = isRequestDone(r.status);
                  const selectVal: RequestStatus = done
                    ? 'Telah di TTD'
                    : r.status === 'Menunggu Diproses'
                      ? 'Menunggu Verifikasi'
                      : r.status === 'Sedang Diproses'
                        ? 'Sedang Diverifikasi'
                        : r.status;
                  const waUrl = formatWhatsAppUrl(
                    meta.telpon,
                    `Assalamu'alaikum Bapak/Ibu ${meta.nama}, terkait pengajuan ${getCutiJenisLabel(meta.jenisCutiId)} (${r.kodeReg}) di MAN 2 Kota Makassar, status saat ini: ${r.status}.`
                  );

                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3.5 px-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900">{r.kodeReg}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{meta.tglSurat}</div>
                        {meta.keputusanPejabat && (
                          <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                            <CheckCircle2 className="w-3 h-3" />
                            Pejabat: {meta.keputusanPejabat.replace(/_/g, ' ')}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="font-bold text-slate-900">{meta.nama}</div>
                        <div className="font-mono text-[11px] text-slate-600">NIP. {meta.nip}</div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          {meta.jabatan} · {meta.golPangkat}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {meta.unitKerja} · Masa Kerja: {meta.masaKerja}
                        </div>
                      </td>
                      <td className="py-3.5 px-3 max-w-[260px]">
                        <div className="font-bold text-emerald-900">
                          {getCutiJenisLabel(meta.jenisCutiId)}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-700 mt-0.5">
                          {meta.lamaCuti} ({meta.tglMulai} s/d {meta.tglSelesai})
                        </div>
                        <div className="text-[11px] text-slate-600 mt-1 break-words leading-snug">
                          {meta.alasanCuti}
                        </div>
                        {r.buktiData && (
                          <button
                            type="button"
                            onClick={() => onPreviewBukti(r)}
                            className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold cursor-pointer"
                          >
                            <Paperclip className="w-3 h-3" />
                            Lihat Lampiran
                          </button>
                        )}
                      </td>
                      <td className="py-3.5 px-3 max-w-[210px]">
                        <div className="flex items-start gap-1 text-[11px] text-slate-700 break-words">
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                          <span>{meta.alamatCuti || '-'}</span>
                        </div>
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-[11px] text-emerald-700 hover:underline font-mono"
                        >
                          <MessageCircle className="w-3 h-3" />
                          {meta.telpon}
                        </a>
                      </td>
                      <td className="py-3.5 px-3">
                        {canVerifyStatus ? (
                          <select
                            aria-label={`Status cuti ${r.kodeReg}`}
                            value={selectVal}
                            onChange={(e) => onUpdateStatus(r.id, e.target.value as RequestStatus)}
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                              done
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                : selectVal === 'Menunggu Verifikasi'
                                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                                  : 'bg-sky-50 border-sky-300 text-sky-800'
                            }`}
                          >
                            {CUTI_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            className={`inline-block px-2.5 py-1 rounded-lg border text-[11px] font-bold ${
                              done
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                : selectVal === 'Menunggu Verifikasi'
                                  ? 'bg-amber-50 border-amber-300 text-amber-800'
                                  : 'bg-sky-50 border-sky-300 text-sky-800'
                            }`}
                          >
                            {selectVal}
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3">
                        <div className="flex flex-col items-end gap-1.5">
                          {canVerifyStatus && (
                            <button
                              type="button"
                              onClick={() => setActiveCuti(r)}
                              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              Proses / PDF
                            </button>
                          )}
                          <div className="flex items-center gap-1">
                            {canCreatePrint && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    exportCutiPDF(r, ttdConfig, undefined, effectiveCutiConfig);
                                    onToast('Formulir cuti PDF berhasil diunduh.', 'success');
                                  }}
                                  title="Unduh PDF cepat"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-[11px] font-semibold cursor-pointer"
                                >
                                  <Download className="w-3 h-3" />
                                  PDF
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    exportCutiItemWord(r, ttdConfig, undefined, effectiveCutiConfig);
                                    onToast('Formulir cuti Word berhasil diunduh.', 'success');
                                  }}
                                  title="Unduh Word (.doc)"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-lg text-[11px] font-semibold cursor-pointer"
                                >
                                  <FileText className="w-3 h-3" />
                                  Word
                                </button>
                              </>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => onDelete(r.id)}
                                title="Hapus pengajuan cuti"
                                className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-lg cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {activeCuti && (
        <CutiProcessModal
          request={activeCuti}
          ttdConfig={ttdConfig}
          cutiConfig={effectiveCutiConfig}
          canManageConfig={canManageConfig}
          onSaveCutiConfig={onSaveCutiConfig}
          onClose={() => setActiveCuti(null)}
          onSave={onSaveCutiProcess}
          onToast={onToast}
        />
      )}

      {configOpen && (
        <CutiSignatoryConfigModal
          config={effectiveCutiConfig}
          onClose={() => setConfigOpen(false)}
          onSave={onSaveCutiConfig}
          onReset={onResetCutiConfig}
        />
      )}

      {archiveOpen && (
        <CutiArchiveModal
          items={cutiList}
          ttdConfig={ttdConfig}
          cutiConfig={effectiveCutiConfig}
          canCreatePrint={canCreatePrint}
          onClose={() => setArchiveOpen(false)}
          onOpenProcess={(req) => {
            setArchiveOpen(false);
            setActiveCuti(req);
          }}
          onToast={onToast}
        />
      )}
    </div>
  );
}

function getReqMonthKey(r: LetterRequest): string {
  const raw = String(r.bulanTahun || '').trim();
  const m = raw.match(/^(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[2]}-${m[1].padStart(2, '0')}`;
  return '';
}

function CutiArchiveModal({
  items,
  ttdConfig,
  cutiConfig,
  canCreatePrint,
  onClose,
  onOpenProcess,
  onToast,
}: {
  items: LetterRequest[];
  ttdConfig: TtdConfig;
  cutiConfig: CutiConfig;
  canCreatePrint: boolean;
  onClose: () => void;
  onOpenProcess: (req: LetterRequest) => void;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'MENUNGGU' | 'PROSES' | 'SELESAI'>('ALL');
  const [jenisFilter, setJenisFilter] = useState('ALL');
  const [monthFilter, setMonthFilter] = useState('ALL');

  const monthKeys = useMemo(() => {
    const set = new Set<string>();
    items.forEach((r) => {
      const k = getReqMonthKey(r);
      if (k) set.add(k);
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((r) => {
      const meta = parseCutiMeta(r, ttdConfig, cutiConfig);
      const done = isRequestDone(r.status);
      const isWait = r.status === 'Menunggu Verifikasi' || r.status === 'Menunggu Diproses';
      if (statusFilter === 'MENUNGGU' && !isWait) return false;
      if (statusFilter === 'PROSES' && (isWait || done)) return false;
      if (statusFilter === 'SELESAI' && !done) return false;
      if (jenisFilter !== 'ALL' && meta.jenisCutiId !== jenisFilter) return false;
      if (monthFilter !== 'ALL' && getReqMonthKey(r) !== monthFilter) return false;
      if (!q) return true;
      return [
        r.kodeReg,
        meta.nama,
        meta.nip,
        meta.jabatan,
        meta.unitKerja,
        getCutiJenisLabel(meta.jenisCutiId),
        meta.alasanCuti,
        r.status,
      ].some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [items, search, statusFilter, jenisFilter, monthFilter, ttdConfig, cutiConfig]);

  const summary = useMemo(() => {
    const menunggu = filtered.filter(
      (r) => r.status === 'Menunggu Verifikasi' || r.status === 'Menunggu Diproses'
    ).length;
    const selesai = filtered.filter((r) => isRequestDone(r.status)).length;
    return { total: filtered.length, menunggu, proses: filtered.length - menunggu - selesai, selesai };
  }, [filtered]);

  const filterSubtitle = [
    monthFilter !== 'ALL' ? formatMonthYearKeyLabel(monthFilter) : 'Semua Bulan',
    jenisFilter !== 'ALL' ? getCutiJenisLabel(jenisFilter) : '',
    statusFilter !== 'ALL' ? statusFilter : '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cuti-arsip-title"
      className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
    >
      <div className="bg-white rounded-3xl shadow-2xl max-w-6xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-200">
        <div className="flex justify-between items-center px-6 py-4 bg-gradient-to-r from-slate-900 to-teal-950 text-white shrink-0">
          <div>
            <h2 id="cuti-arsip-title" className="text-base sm:text-lg font-extrabold">
              Arsip Lengkap Pengajuan Cuti Pegawai
            </h2>
            <p className="text-xs text-teal-100/80 mt-0.5">
              Cari, filter berdasarkan bulan/jenis/status, lalu unduh laporan dalam format PDF atau Word.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup arsip cuti"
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
              ] as const).map(([val, label]) => (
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
                aria-label="Filter bulan arsip cuti"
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
              <select
                aria-label="Filter jenis cuti arsip"
                value={jenisFilter}
                onChange={(e) => setJenisFilter(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs bg-white font-medium"
              >
                <option value="ALL">Semua Jenis Cuti</option>
                {CUTI_JENIS_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
              <input
                type="search"
                aria-label="Cari arsip cuti"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, NIP, kode..."
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-600">
            <span>Total tampil: <strong className="text-slate-900">{summary.total}</strong></span>
            <span>Menunggu: <strong className="text-amber-700">{summary.menunggu}</strong></span>
            <span>Diproses: <strong className="text-sky-700">{summary.proses}</strong></span>
            <span>Selesai: <strong className="text-emerald-700">{summary.selesai}</strong></span>
          </div>
        </div>

        <div className="overflow-y-auto flex-1">
          <table className="w-full text-left text-xs min-w-[780px]">
            <thead className="bg-slate-100 text-slate-700 border-b border-slate-200 sticky top-0">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Kode &amp; Tgl</th>
                <th className="py-2.5 px-3 font-semibold">Pegawai &amp; NIP</th>
                <th className="py-2.5 px-3 font-semibold">Jenis &amp; Periode</th>
                <th className="py-2.5 px-3 font-semibold">Alasan &amp; Keputusan</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
                <th className="py-2.5 px-3 font-semibold text-center">Unduh</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Tidak ada data arsip cuti yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const m = parseCutiMeta(r, ttdConfig, cutiConfig);
                  const done = isRequestDone(r.status);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50 align-top">
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900">{r.kodeReg}</div>
                        <div className="text-[11px] text-slate-500">{m.tglSurat || r.tanggalPengajuan}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{m.nama}</div>
                        <div className="font-mono text-[11px] text-slate-500">NIP. {m.nip || '-'}</div>
                        <div className="text-[11px] text-slate-500">{m.unitKerja || '-'}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-emerald-800">{getCutiJenisLabel(m.jenisCutiId)}</div>
                        <div className="text-[11px] text-slate-600">
                          {m.lamaCuti} ({m.tglMulai} s/d {m.tglSelesai})
                        </div>
                      </td>
                      <td className="py-2.5 px-3 max-w-[230px]">
                        <div className="text-[11px] text-slate-700 line-clamp-2">{m.alasanCuti || '-'}</div>
                        {m.keputusanPejabat && (
                          <div className="text-[10px] font-bold text-emerald-700 mt-0.5">
                            Pejabat: {m.keputusanPejabat.replace(/_/g, ' ')}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                            done
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                              : 'bg-amber-50 border-amber-200 text-amber-800'
                          }`}
                        >
                          {done ? 'Selesai / TTD' : r.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenProcess(r)}
                            className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-[10px] font-semibold cursor-pointer"
                          >
                            Buka
                          </button>
                          {canCreatePrint && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  exportCutiPDF(r, ttdConfig, undefined, cutiConfig);
                                  onToast('PDF formulir cuti diunduh.', 'success');
                                }}
                                className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-md text-[10px] font-bold cursor-pointer"
                              >
                                PDF
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  exportCutiItemWord(r, ttdConfig, undefined, cutiConfig);
                                  onToast('Word formulir cuti diunduh.', 'success');
                                }}
                                className="px-2 py-1 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-md text-[10px] font-bold cursor-pointer"
                              >
                                Word
                              </button>
                            </>
                          )}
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
                exportCutiReportPDF(filtered, ttdConfig, cutiConfig, filterSubtitle);
                onToast('Laporan Arsip Cuti (PDF) berhasil diunduh.', 'success');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh Laporan PDF
            </button>
            <button
              type="button"
              onClick={() => {
                exportCutiReportWord(filtered, ttdConfig, cutiConfig, filterSubtitle);
                onToast('Laporan Arsip Cuti (Word) berhasil diunduh.', 'success');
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

interface ConfigModalProps {
  config: CutiConfig;
  onClose: () => void;
  onSave: (cfg: CutiConfig) => Promise<boolean>;
  onReset: () => Promise<boolean>;
}

function CutiSignatoryConfigModal({ config, onClose, onSave, onReset }: ConfigModalProps) {
  const [atasanNama, setAtasanNama] = useState(config.atasanNama);
  const [atasanNip, setAtasanNip] = useState(config.atasanNip);
  const [pejabatJabatan, setPejabatJabatan] = useState(config.pejabatJabatan);
  const [pejabatNama, setPejabatNama] = useState(config.pejabatNama);
  const [pejabatNip, setPejabatNip] = useState(config.pejabatNip);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setAtasanNama(config.atasanNama);
    setAtasanNip(config.atasanNip);
    setPejabatJabatan(config.pejabatJabatan);
    setPejabatNama(config.pejabatNama);
    setPejabatNip(config.pejabatNip);
  }, [config]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [saving, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!atasanNama.trim() || !pejabatNama.trim() || !pejabatJabatan.trim()) return;
    setSaving(true);
    try {
      const ok = await onSave({
        atasanNama: atasanNama.trim(),
        atasanNip: atasanNip.trim(),
        pejabatJabatan: pejabatJabatan.trim(),
        pejabatNama: pejabatNama.trim(),
        pejabatNip: pejabatNip.trim(),
      });
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleResetClick = async () => {
    setSaving(true);
    try {
      const ok = await onReset();
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              Ubah Nama &amp; NIP Atasan Langsung dan Kepala
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Berlaku otomatis sebagai bawaan pada seluruh formulir PDF Pengajuan Cuti.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Tutup modal"
            className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto text-xs">
          <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200/80 space-y-3">
            <div className="font-extrabold text-emerald-950 uppercase tracking-wide">
              VII. Atasan Langsung
            </div>
            <div>
              <label htmlFor="cuti-cfg-atasan-nama" className="block font-bold text-slate-700 mb-1">
                Nama Lengkap Atasan Langsung <span className="text-rose-600">*</span>
              </label>
              <input
                id="cuti-cfg-atasan-nama"
                type="text"
                required
                minLength={2}
                maxLength={FIELD_LIMITS.nama}
                value={atasanNama}
                onChange={(e) => setAtasanNama(e.target.value)}
                className="w-full px-3.5 py-2 border border-emerald-300 rounded-xl bg-white text-sm"
              />
            </div>
            <div>
              <label htmlFor="cuti-cfg-atasan-nip" className="block font-bold text-slate-700 mb-1">
                NIP Atasan Langsung
              </label>
              <input
                id="cuti-cfg-atasan-nip"
                type="text"
                maxLength={FIELD_LIMITS.kepalaNip}
                value={atasanNip}
                onChange={(e) => setAtasanNip(e.target.value)}
                placeholder="Kosongkan jika tidak ada NIP"
                className="w-full px-3.5 py-2 border border-emerald-200 rounded-xl bg-white text-sm font-mono"
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-sky-50/50 border border-sky-200/80 space-y-3">
            <div className="font-extrabold text-sky-950 uppercase tracking-wide">
              VIII. Kepala / Pejabat yang Berwenang
            </div>
            <div>
              <label htmlFor="cuti-cfg-pejabat-jabatan" className="block font-bold text-slate-700 mb-1">
                Label Jabatan <span className="text-rose-600">*</span>
              </label>
              <input
                id="cuti-cfg-pejabat-jabatan"
                type="text"
                required
                minLength={2}
                maxLength={FIELD_LIMITS.jabatan}
                value={pejabatJabatan}
                onChange={(e) => setPejabatJabatan(e.target.value)}
                placeholder="KEPALA"
                className="w-full px-3.5 py-2 border border-sky-200 rounded-xl bg-white text-sm"
              />
            </div>
            <div>
              <label htmlFor="cuti-cfg-pejabat-nama" className="block font-bold text-slate-700 mb-1">
                Nama Lengkap Kepala <span className="text-rose-600">*</span>
              </label>
              <input
                id="cuti-cfg-pejabat-nama"
                type="text"
                required
                minLength={2}
                maxLength={FIELD_LIMITS.nama}
                value={pejabatNama}
                onChange={(e) => setPejabatNama(e.target.value)}
                className="w-full px-3.5 py-2 border border-sky-300 rounded-xl bg-white text-sm"
              />
            </div>
            <div>
              <label htmlFor="cuti-cfg-pejabat-nip" className="block font-bold text-slate-700 mb-1">
                NIP Kepala
              </label>
              <input
                id="cuti-cfg-pejabat-nip"
                type="text"
                maxLength={FIELD_LIMITS.kepalaNip}
                value={pejabatNip}
                onChange={(e) => setPejabatNip(e.target.value)}
                placeholder="Kosongkan jika tidak ada NIP"
                className="w-full px-3.5 py-2 border border-sky-200 rounded-xl bg-white text-sm font-mono"
              />
            </div>
          </div>
        </div>

        <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={handleResetClick}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Bawaan
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white rounded-xl text-xs font-bold cursor-pointer"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Simpan Perubahan
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

interface ModalProps {
  request: LetterRequest;
  ttdConfig: TtdConfig;
  cutiConfig: CutiConfig;
  canManageConfig?: boolean;
  onSaveCutiConfig: (cfg: CutiConfig) => Promise<boolean>;
  onClose: () => void;
  onSave: (
    req: LetterRequest,
    params: {
      status: RequestStatus;
      nomorResi: string;
      hasilSurat?: { hasilSuratName: string; hasilSuratType: string; hasilSuratData: string };
    }
  ) => Promise<void>;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

function CutiProcessModal({
  request,
  ttdConfig,
  cutiConfig,
  canManageConfig = true,
  onSaveCutiConfig,
  onClose,
  onSave,
  onToast,
}: ModalProps) {
  const initial = useMemo(
    () => parseCutiMeta(request, ttdConfig, cutiConfig),
    [request, ttdConfig, cutiConfig]
  );
  const [form, setForm] = useState<CutiMeta>(initial);
  const [status, setStatus] = useState<RequestStatus>(
    isRequestDone(request.status) ? 'Telah di TTD' : request.status
  );
  const [saveAsDefault, setSaveAsDefault] = useState(false);
  const [saving, setSaving] = useState(false);
  const [previewDataUrl, setPreviewDataUrl] = useState('');

  useEffect(() => {
    const built = buildCutiPdfDataUrl(request, ttdConfig, form, cutiConfig);
    setPreviewDataUrl(built.fileData);
  }, [request, ttdConfig, form, cutiConfig]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [saving, onClose]);

  const setField = <K extends keyof CutiMeta>(key: K, val: CutiMeta[K]) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (canManageConfig && saveAsDefault) {
        const nextAtasan = (form.atasanNama || '').trim();
        const nextPejabat = (form.pejabatNama || '').trim();
        const nextJabatan = (form.pejabatJabatan || 'KEPALA').trim();
        if (nextAtasan.length >= 2 && nextPejabat.length >= 2 && nextJabatan.length >= 2) {
          await onSaveCutiConfig({
            atasanNama: nextAtasan,
            atasanNip: (form.atasanNip || '').trim(),
            pejabatJabatan: nextJabatan,
            pejabatNama: nextPejabat,
            pejabatNip: (form.pejabatNip || '').trim(),
          });
        }
      }
      const built = buildCutiPdfDataUrl(request, ttdConfig, form, cutiConfig);
      const compactResi = encodeCutiDecisionCompact({
        pertimbanganAtasan: form.pertimbanganAtasan,
        keputusanPejabat: form.keputusanPejabat,
        catatanN2Sisa: form.catatanN2Sisa,
        catatanN1Sisa: form.catatanN1Sisa,
        catatanNSisa: form.catatanNSisa,
      });
      await onSave(request, {
        status,
        nomorResi: compactResi,
        hasilSurat: !built.tooLarge && built.fileData
          ? {
              hasilSuratName: built.fileName,
              hasilSuratType: built.fileType,
              hasilSuratData: built.fileData,
            }
          : undefined,
      });
      onClose();
    } catch (err) {
      console.error(err);
      onToast('Gagal menyimpan perubahan pengajuan cuti.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
              Proses Formulir Cuti · {form.nama}
            </h2>
            <p className="text-xs text-slate-500 truncate">
              {request.kodeReg} · {getCutiJenisLabel(form.jenisCutiId)} · {form.lamaCuti}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Tutup modal"
            className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {/* Left: Form Editor */}
          <div className="p-5 space-y-5 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Status Pengajuan</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as RequestStatus)}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl font-semibold bg-white"
              >
                {CUTI_STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>

            {/* V. Catatan Cuti */}
            <div className="space-y-2.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="font-extrabold text-slate-800 uppercase tracking-wide">
                V. Catatan Cuti (Opsional — diisi Kepegawaian)
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Sisa N-2</label>
                  <input
                    type="text"
                    value={form.catatanN2Sisa || ''}
                    onChange={(e) => setField('catatanN2Sisa', e.target.value)}
                    placeholder="Sisa"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Sisa N-1</label>
                  <input
                    type="text"
                    value={form.catatanN1Sisa || ''}
                    onChange={(e) => setField('catatanN1Sisa', e.target.value)}
                    placeholder="Sisa"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Sisa N</label>
                  <input
                    type="text"
                    value={form.catatanNSisa || ''}
                    onChange={(e) => setField('catatanNSisa', e.target.value)}
                    placeholder="Sisa"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={form.catatanN2Ket || ''}
                  onChange={(e) => setField('catatanN2Ket', e.target.value)}
                  placeholder="Ket. N-2"
                  className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="text"
                  value={form.catatanN1Ket || ''}
                  onChange={(e) => setField('catatanN1Ket', e.target.value)}
                  placeholder="Ket. N-1"
                  className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                />
                <input
                  type="text"
                  value={form.catatanNKet || ''}
                  onChange={(e) => setField('catatanNKet', e.target.value)}
                  placeholder="Ket. N"
                  className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                />
              </div>
            </div>

            {/* VII. Pertimbangan Atasan Langsung */}
            <div className="space-y-2.5 p-3.5 rounded-2xl bg-emerald-50/50 border border-emerald-200/80">
              <div className="font-extrabold text-emerald-950 uppercase tracking-wide">
                VII. Pertimbangan Atasan Langsung
              </div>
              <select
                value={form.pertimbanganAtasan || ''}
                onChange={(e) => setField('pertimbanganAtasan', e.target.value as CutiKeputusan)}
                className="w-full px-3 py-1.5 border border-emerald-300 rounded-lg bg-white font-semibold"
              >
                {CUTI_KEPUTUSAN_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={form.catatanAtasan || ''}
                onChange={(e) => setField('catatanAtasan', e.target.value)}
                placeholder="Alasan perubahan / penangguhan / penolakan (opsional)"
                className="w-full px-3 py-1.5 border border-emerald-200 rounded-lg bg-white"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={form.atasanNama || ''}
                  onChange={(e) => setField('atasanNama', e.target.value)}
                  placeholder="Nama Atasan Langsung"
                  className="px-3 py-1.5 border border-emerald-200 rounded-lg bg-white"
                />
                <input
                  type="text"
                  value={form.atasanNip || ''}
                  onChange={(e) => setField('atasanNip', e.target.value)}
                  placeholder="NIP Atasan Langsung"
                  className="px-3 py-1.5 border border-emerald-200 rounded-lg bg-white font-mono"
                />
              </div>
            </div>

            {/* VIII. Keputusan Pejabat Berwenang */}
            <div className="space-y-2.5 p-3.5 rounded-2xl bg-sky-50/50 border border-sky-200/80">
              <div className="font-extrabold text-sky-950 uppercase tracking-wide">
                VIII. Keputusan Pejabat yang Berwenang
              </div>
              <select
                value={form.keputusanPejabat || ''}
                onChange={(e) => setField('keputusanPejabat', e.target.value as CutiKeputusan)}
                className="w-full px-3 py-1.5 border border-sky-300 rounded-lg bg-white font-semibold"
              >
                {CUTI_KEPUTUSAN_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={form.catatanPejabat || ''}
                onChange={(e) => setField('catatanPejabat', e.target.value)}
                placeholder="Alasan perubahan / penangguhan / penolakan (opsional)"
                className="w-full px-3 py-1.5 border border-sky-200 rounded-lg bg-white"
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={form.pejabatJabatan || ''}
                  onChange={(e) => setField('pejabatJabatan', e.target.value)}
                  placeholder="Jabatan (KEPALA)"
                  className="px-3 py-1.5 border border-sky-200 rounded-lg bg-white"
                />
                <input
                  type="text"
                  value={form.pejabatNama || ''}
                  onChange={(e) => setField('pejabatNama', e.target.value)}
                  placeholder="Nama Pejabat"
                  className="px-3 py-1.5 border border-sky-200 rounded-lg bg-white"
                />
                <input
                  type="text"
                  value={form.pejabatNip || ''}
                  onChange={(e) => setField('pejabatNip', e.target.value)}
                  placeholder="NIP Pejabat"
                  className="px-3 py-1.5 border border-sky-200 rounded-lg bg-white font-mono"
                />
              </div>
              {canManageConfig && (
                <label className="flex items-start gap-2 pt-1 cursor-pointer select-none text-[11px] text-slate-700">
                  <input
                    type="checkbox"
                    checked={saveAsDefault}
                    onChange={(e) => setSaveAsDefault(e.target.checked)}
                    className="mt-0.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>
                    Simpan Nama &amp; NIP Atasan Langsung dan Kepala ini sebagai default untuk semua pengajuan cuti
                  </span>
                </label>
              )}
            </div>
          </div>

          {/* Right: Live PDF Preview */}
          <div className="p-4 bg-slate-100 flex flex-col min-h-[380px]">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-bold text-slate-700">Pratinjau PDF (Anak Lampiran 1.b)</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    exportCutiPDF(request, ttdConfig, form, cutiConfig);
                    onToast('PDF Formulir Cuti berhasil diunduh.', 'success');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg text-[11px] font-bold text-rose-700 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh PDF
                </button>
                <button
                  type="button"
                  onClick={() => {
                    exportCutiItemWord(request, ttdConfig, form, cutiConfig);
                    onToast('Word Formulir Cuti berhasil diunduh.', 'success');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg text-[11px] font-bold text-sky-800 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  Unduh Word
                </button>
              </div>
            </div>
            <div className="flex-1 bg-white rounded-xl border border-slate-200 overflow-auto max-h-[540px]">
              {previewDataUrl ? (
                <PdfCanvasViewer fileData={previewDataUrl} />
              ) : (
                <div className="p-8 text-center text-xs text-slate-500">Menyiapkan pratinjau PDF...</div>
              )}
            </div>
          </div>
        </div>

        <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            className="px-5 py-2.5 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded-xl text-xs font-semibold cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white rounded-xl text-xs font-bold cursor-pointer"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            Simpan &amp; Terbitkan PDF
          </button>
        </div>
      </div>
    </div>
  );
}
