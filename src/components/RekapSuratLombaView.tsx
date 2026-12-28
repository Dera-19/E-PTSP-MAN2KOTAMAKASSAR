import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  History,
  MessageCircle,
  Printer,
  Search,
  Trophy,
} from 'lucide-react';
import {
  BIDANG_LOMBA_OPTIONS,
  IncomingLetter,
  STATUS_DITERUSKAN_GURU_WA,
  STATUS_DITERUSKAN_LANGSUNG_WA,
} from '../types';
import {
  formatIsoDateIndo,
  formatMonthYearKeyLabel,
  getBidangLombaDisplay,
  getDeadlineBadgeInfo,
  getEffectiveLombaStatusLabel,
  getLetterMonthYearKey,
  hasAdminBalasSelesai,
  isLetterWaitingAdminForward,
  isSuratLomba,
} from '../lib/letterLogic';
import { downloadDataUrl } from '../lib/documentExport';

interface Props {
  letters: IncomingLetter[];
  loading: boolean;
  isAdmin: boolean;
  onPreviewDoc: (letter: IncomingLetter) => void;
  onOpenRiwayat: (letter: IncomingLetter) => void;
  onOpenKirimWa?: (letter: IncomingLetter) => void;
  onExportCSV: (filtered: IncomingLetter[]) => void;
  onExportPDF: (filtered: IncomingLetter[]) => void;
}

type LombaStatusFilter =
  | 'ALL'
  | 'MENUNGGU_DISPOSISI'
  | 'MENUNGGU_WA'
  | 'DITERUSKAN_WA'
  | 'SIAP_KOORDINASI'
  | 'SELESAI'
  | 'TIDAK_MENGIKUTI';

function getLombaStatusGroup(letter: IncomingLetter): Exclude<LombaStatusFilter, 'ALL'> {
  if (letter.guruStatus === 'Tidak Dapat Mengikuti') return 'TIDAK_MENGIKUTI';
  if (
    letter.guruStatus === 'Siap Menyiapkan Peserta' ||
    letter.guruStatus === 'Sedang Koordinasi'
  ) {
    return 'SIAP_KOORDINASI';
  }
  if (
    letter.status === 'Selesai' ||
    letter.status === STATUS_DITERUSKAN_GURU_WA ||
    letter.status === STATUS_DITERUSKAN_LANGSUNG_WA ||
    hasAdminBalasSelesai(letter)
  ) {
    return 'SELESAI';
  }
  if (letter.guruStatus === 'Diterima' || letter.guruWaSentAt) {
    return 'DITERUSKAN_WA';
  }
  if (
    isLetterWaitingAdminForward(letter) ||
    (letter.riwayat_disposisi || []).length > 0
  ) {
    return 'MENUNGGU_WA';
  }
  return 'MENUNGGU_DISPOSISI';
}

export function RekapSuratLombaView({
  letters,
  loading,
  isAdmin,
  onPreviewDoc,
  onOpenRiwayat,
  onOpenKirimWa,
  onExportCSV,
  onExportPDF,
}: Props) {
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState('ALL');
  const [bidangFilter, setBidangFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<LombaStatusFilter>('ALL');

  const lombaLetters = useMemo(() => letters.filter(isSuratLomba), [letters]);

  const monthOptions = useMemo(() => {
    const keys = new Set<string>();
    lombaLetters.forEach((l) => {
      const k = getLetterMonthYearKey(l);
      if (k) keys.add(k);
    });
    return Array.from(keys).sort((a, b) => b.localeCompare(a));
  }, [lombaLetters]);

  const bidangOptions = useMemo(() => {
    const set = new Set<string>();
    BIDANG_LOMBA_OPTIONS.forEach((b) => {
      if (b !== 'Lainnya') set.add(b);
    });
    lombaLetters.forEach((l) => {
      const display = getBidangLombaDisplay(l);
      if (display) set.add(display);
    });
    return Array.from(set);
  }, [lombaLetters]);

  const stats = useMemo(() => {
    const total = lombaLetters.length;
    const menunggu = lombaLetters.filter((l) => {
      const grp = getLombaStatusGroup(l);
      return grp === 'MENUNGGU_DISPOSISI' || grp === 'MENUNGGU_WA';
    }).length;
    const siapSedang = lombaLetters.filter((l) => {
      const grp = getLombaStatusGroup(l);
      return grp === 'SIAP_KOORDINASI' || grp === 'SELESAI';
    }).length;
    const urgent = lombaLetters.filter((l) => {
      if (!l.batasPendaftaran) return false;
      return getDeadlineBadgeInfo(l.batasPendaftaran).isUrgent;
    }).length;
    return { total, menunggu, siapSedang, urgent };
  }, [lombaLetters]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return lombaLetters.filter((l) => {
      if (monthFilter !== 'ALL' && getLetterMonthYearKey(l) !== monthFilter) return false;
      if (bidangFilter !== 'ALL' && getBidangLombaDisplay(l) !== bidangFilter) return false;
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'DITERUSKAN_WA') {
          const sentViaWa =
            Boolean(l.guruWaSentAt) ||
            l.status === STATUS_DITERUSKAN_GURU_WA ||
            l.status === STATUS_DITERUSKAN_LANGSUNG_WA ||
            l.guruStatus === 'Diterima';
          if (!sentViaWa) return false;
        } else if (getLombaStatusGroup(l) !== statusFilter) {
          return false;
        }
      }
      if (!q) return true;
      return [
        l.noSurat,
        l.nomorMadrasah,
        l.noSuratAsli,
        l.instansi,
        l.pengirim,
        l.perihal,
        getBidangLombaDisplay(l),
        l.tingkatLomba,
        l.tujuan,
        l.guruStatus,
        l.guruAlasan,
        l.status,
      ].some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [lombaLetters, monthFilter, bidangFilter, statusFilter, search]);

  const handleDownloadFile = (letter: IncomingLetter) => {
    if (!letter.fileData) {
      onPreviewDoc(letter);
      return;
    }
    downloadDataUrl(
      letter.fileName || `Surat_Lomba_${letter.noSurat}.pdf`,
      letter.fileData,
      letter.fileType || undefined
    );
  };

  return (
    <div className="py-7 px-4 sm:px-6 max-w-7xl mx-auto view-enter">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-emerald-700 mb-1 flex items-center gap-1.5">
            <Trophy className="w-3.5 h-3.5 text-amber-600" />
            Monitoring Undangan &amp; Proposal Kompetisi
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Rekap Surat Lomba
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Ringkasan otomatis seluruh surat berkategori Undangan/Proposal Lomba, tenggat pendaftaran, disposisi, hingga konfirmasi guru pembina.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => onExportCSV(filtered)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Ekspor Rekap (CSV/Excel)
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => onExportPDF(filtered)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            <Printer className="w-3.5 h-3.5" />
            Cetak Laporan
          </button>
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="surface-card rounded-2xl p-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500 font-medium">Total Surat Lomba</div>
            <div className="text-3xl font-extrabold text-slate-900 mt-1 tabular-nums">{stats.total}</div>
          </div>
          <Trophy className="w-6 h-6 text-amber-500 shrink-0" />
        </div>
        <div className="surface-card rounded-2xl p-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-amber-700 font-medium">Menunggu Disposisi/Penerusan</div>
            <div className="text-3xl font-extrabold text-amber-700 mt-1 tabular-nums">{stats.menunggu}</div>
          </div>
          <Clock className="w-6 h-6 text-amber-500 shrink-0" />
        </div>
        <div className="surface-card rounded-2xl p-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-emerald-700 font-medium">Siap / Selesai</div>
            <div className="text-3xl font-extrabold text-emerald-700 mt-1 tabular-nums">{stats.siapSedang}</div>
          </div>
          <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0" />
        </div>
        <div className="surface-card rounded-2xl p-5 flex items-center justify-between gap-3 border border-rose-200/80">
          <div>
            <div className="text-xs text-rose-700 font-medium">Mendekati Batas (H-3)</div>
            <div className="text-3xl font-extrabold text-rose-700 mt-1 tabular-nums">{stats.urgent}</div>
          </div>
          <AlertTriangle className="w-6 h-6 text-rose-500 shrink-0" />
        </div>
      </div>

      <div className="surface-card rounded-3xl p-5 sm:p-6">
        {/* Search & Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5 pb-4 border-b border-slate-100">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Cari surat lomba"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari instansi, judul, guru..."
              className="w-full pl-10 pr-4 py-2 field-input rounded-xl text-xs"
            />
          </div>

          <select
            aria-label="Filter bulan dan tahun"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="w-full px-3.5 py-2 field-input rounded-xl text-xs bg-white"
          >
            <option value="ALL">Semua Bulan / Tahun</option>
            {monthOptions.map((key) => (
              <option key={key} value={key}>
                {formatMonthYearKeyLabel(key)}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter bidang lomba"
            value={bidangFilter}
            onChange={(e) => setBidangFilter(e.target.value)}
            className="w-full px-3.5 py-2 field-input rounded-xl text-xs bg-white"
          >
            <option value="ALL">Semua Bidang Lomba</option>
            {bidangOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter status tindak lanjut"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as LombaStatusFilter)}
            className="w-full px-3.5 py-2 field-input rounded-xl text-xs bg-white"
          >
            <option value="ALL">Semua Status Tindak Lanjut</option>
            <option value="MENUNGGU_DISPOSISI">Menunggu Disposisi</option>
            <option value="MENUNGGU_WA">Menunggu Tindak Lanjut Admin (WA)</option>
            <option value="DITERUSKAN_WA">Diteruskan ke Guru (via WA)</option>
            <option value="SIAP_KOORDINASI">Siap / Sedang Koordinasi</option>
            <option value="SELESAI">Sudah Diinfokan / Selesai</option>
            <option value="TIDAK_MENGIKUTI">Tidak Dapat Mengikuti</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 mb-3 text-xs text-slate-600">
          <span>
            Menampilkan <strong className="tabular-nums text-slate-900">{filtered.length}</strong> dari{' '}
            <strong className="tabular-nums text-slate-900">{lombaLetters.length}</strong> surat lomba
          </span>
          {(search || monthFilter !== 'ALL' || bidangFilter !== 'ALL' || statusFilter !== 'ALL') && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setMonthFilter('ALL');
                setBidangFilter('ALL');
                setStatusFilter('ALL');
              }}
              className="text-emerald-700 hover:underline font-semibold cursor-pointer"
            >
              Reset Filter
            </button>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900 text-white">
              <tr>
                <th className="py-3.5 px-4 font-semibold">No. Registrasi &amp; Tgl Masuk</th>
                <th className="py-3.5 px-4 font-semibold">Instansi Penyelenggara &amp; Judul Lomba</th>
                <th className="py-3.5 px-4 font-semibold">Bidang &amp; Tingkat Lomba</th>
                <th className="py-3.5 px-4 font-semibold">Batas Waktu Pendaftaran</th>
                <th className="py-3.5 px-4 font-semibold">Guru Tujuan Disposisi</th>
                <th className="py-3.5 px-4 font-semibold">Status Tindak Lanjut</th>
                <th className="py-3.5 px-4 font-semibold text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Memuat rekap surat lomba...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Belum ada surat berkategori Undangan/Proposal Lomba yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                filtered.map((l) => {
                  const deadline = l.batasPendaftaran
                    ? getDeadlineBadgeInfo(l.batasPendaftaran)
                    : null;
                  const statusLabel = getEffectiveLombaStatusLabel(l);
                  const grp = getLombaStatusGroup(l);
                  const statusCls =
                    grp === 'TIDAK_MENGIKUTI'
                      ? 'bg-rose-50 text-rose-800 border-rose-200'
                      : grp === 'SIAP_KOORDINASI' || grp === 'SELESAI' || grp === 'DITERUSKAN_WA'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : grp === 'MENUNGGU_WA'
                          ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200';
                  const bidangDisplay = getBidangLombaDisplay(l);

                  return (
                    <tr key={l.id} className="hover:bg-slate-50 align-top">
                      <td className="py-3 px-4 min-w-[140px]">
                        <div className="font-mono font-bold text-slate-900">
                          {l.nomorMadrasah || (isAdmin ? l.noSurat : 'Belum Bernomor')}
                        </div>
                        {isAdmin && l.nomorMadrasah && (
                          <div className="font-mono text-[11px] text-slate-500">{l.noSurat}</div>
                        )}
                        <div className="text-[11px] text-slate-500 mt-0.5">{l.tanggal}</div>
                      </td>
                      <td className="py-3 px-4 min-w-[210px]">
                        <div className="font-bold text-slate-900">{l.instansi || l.pengirim}</div>
                        <div className="text-[11px] text-slate-500">Kontak: {l.pengirim}</div>
                        <div className="text-slate-700 mt-1 leading-relaxed">{l.perihal}</div>
                      </td>
                      <td className="py-3 px-4 min-w-[155px]">
                        <div className="font-semibold text-slate-900">{bidangDisplay || '-'}</div>
                        <div className="text-[11px] text-teal-800 font-medium mt-0.5">
                          {l.tingkatLomba || '-'}
                        </div>
                      </td>
                      <td className="py-3 px-4 min-w-[150px]">
                        {l.batasPendaftaran ? (
                          <div className="space-y-1">
                            <div className="font-semibold text-slate-800">
                              {formatIsoDateIndo(l.batasPendaftaran)}
                            </div>
                            {deadline?.label && (
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold whitespace-nowrap ${
                                  deadline.isUrgent
                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                    : 'bg-slate-100 text-slate-600 border-slate-200'
                                }`}
                              >
                                {deadline.isUrgent && <AlertTriangle className="w-3 h-3 shrink-0" />}
                                {deadline.label}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-4 min-w-[160px]">
                        <div className="font-semibold text-indigo-900">{l.tujuan || 'Admin TU'}</div>
                        {l.guruWa && (
                          <div className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-700 mt-0.5">
                            <MessageCircle className="w-3 h-3 shrink-0" />
                            {l.guruWa}
                          </div>
                        )}
                        {l.guruWaSentAt && (
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            WA: {l.guruWaSentAt}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 min-w-[180px]">
                        <span className={`inline-block px-2.5 py-1 rounded-lg border text-[11px] font-bold leading-snug ${statusCls}`}>
                          {statusLabel}
                        </span>
                        {l.guruAlasan && (
                          <div className="text-[11px] text-slate-600 mt-1">
                            Alasan: <strong>{l.guruAlasan}</strong>
                          </div>
                        )}
                        {l.guruKonfirmasiAt && (
                          <div className="text-[10px] text-slate-500 mt-0.5">
                            Konfirmasi: {l.guruKonfirmasiAt}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-col gap-1.5 min-w-[125px]">
                          {isAdmin && (grp === 'MENUNGGU_WA' || Boolean(l.guruWaSentAt)) && onOpenKirimWa && (
                            <button
                              type="button"
                              onClick={() => onOpenKirimWa(l)}
                              className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                            >
                              <MessageCircle className="w-3 h-3" />
                              {l.guruWaSentAt ? 'Kelola WA Guru' : 'Kirim WA Guru'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenRiwayat(l)}
                            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                          >
                            <History className="w-3 h-3" />
                            Riwayat Disposisi
                          </button>
                          <button
                            type="button"
                            onClick={() => onPreviewDoc(l)}
                            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            Lihat File
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadFile(l)}
                            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                          >
                            {l.fileData ? (
                              <>
                                <Download className="w-3 h-3" />
                                Unduh File
                              </>
                            ) : (
                              <>
                                <FileText className="w-3 h-3" />
                                File
                              </>
                            )}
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
      </div>
    </div>
  );
}
