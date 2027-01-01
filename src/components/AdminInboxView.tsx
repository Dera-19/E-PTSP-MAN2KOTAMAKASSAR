import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  Database,
  ExternalLink,
  Eye,
  FileSignature,
  FileSpreadsheet,
  FileText,
  History,
  Mail,
  MessageCircle,
  Printer,
  Save,
  Search,
  Share2,
  Table2,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  IncomingLetter,
  LetterRequest,
  StaffMember,
  StaffProfile,
  STATUS_DITERUSKAN_GURU_WA,
  STATUS_DITERUSKAN_LANGSUNG_WA,
} from '../types';
import {
  formatIsoDateIndo,
  formatWhatsAppUrl,
  getBidangLombaDisplay,
  getDeadlineBadgeInfo,
  getKategoriSuratDisplay,
  getSafeDriveHref,
  getStatusRekapanSuratMasuk,
  hasAdminBalasSelesai,
  hasAtasanAcc,
  isLetterWaitingAdminForward,
  isMutasiMasuk,
  isSuratLomba,
  normalizeTindakLanjutSpelling,
  parseMutasiMeta,
  resolveActorJabatan,
} from '../lib/letterLogic';
import { TindakLanjutAction } from './Modals';

interface Props {
  letters: IncomingLetter[];
  requests: LetterRequest[];
  staffList?: StaffMember[];
  profilesMap?: Record<string, StaffProfile>;
  loading: boolean;
  onSaveNomor: (id: string, nomorAngka: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onPreviewDoc: (letter: IncomingLetter) => void;
  onOpenTindakLanjut: (letter: IncomingLetter, preset?: TindakLanjutAction | '') => void;
  onOpenRiwayat: (letter: IncomingLetter) => void;
  onOpenKirimWa?: (letter: IncomingLetter) => void;
  onPrintDisposisi: (letter: IncomingLetter) => void;
  onOpenRekapan: () => void;
  onExportCSV: () => void;
  onExportPDF: () => void;
  onExportJSON: () => void;
  canNumber?: boolean;
  canDispose?: boolean;
  canForward?: boolean;
  canVerifyStatus?: boolean;
  canDelete?: boolean;
  canBackup?: boolean;
}

export function AdminInboxView({
  letters,
  requests,
  staffList = [],
  profilesMap = {},
  loading,
  onSaveNomor,
  onDelete,
  onPreviewDoc,
  onOpenTindakLanjut,
  onOpenRiwayat,
  onOpenKirimWa,
  onPrintDisposisi,
  onOpenRekapan,
  onExportCSV,
  onExportPDF,
  onExportJSON,
  canNumber = true,
  canDispose = true,
  canForward,
  canVerifyStatus = true,
  canDelete = true,
  canBackup = true,
}: Props) {
  const [search, setSearch] = useState('');
  const [posisiFilter, setPosisiFilter] = useState('ALL');
  const [nomorDrafts, setNomorDrafts] = useState<Record<string, string>>({});

  const { latestNumbered, suggestedNumbers } = useMemo(() => {
    let maxNo = 0;
    let latest: IncomingLetter | undefined;
    letters.forEach((l) => {
      const raw = String(l.nomorMadrasah || l.noUrut || '').replace(/\D/g, '');
      if (!raw) return;
      const num = parseInt(raw, 10);
      if (Number.isFinite(num) && num >= maxNo) {
        maxNo = num;
        latest = l;
      }
    });

    const suggested: Record<string, string> = {};
    let next = maxNo + 1;
    const unnumberedOldestFirst = letters
      .filter((l) => !String(l.nomorMadrasah || l.noUrut || '').replace(/\D/g, ''))
      .sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));

    unnumberedOldestFirst.forEach((l) => {
      suggested[l.id] = String(next).padStart(3, '0');
      next += 1;
    });

    return { latestNumbered: latest, suggestedNumbers: suggested };
  }, [letters]);

  const getDraft = (l: IncomingLetter) =>
    nomorDrafts[l.id] ?? (l.nomorMadrasah || l.noUrut || suggestedNumbers[l.id] || '001');

  const stats = useMemo(() => {
    const selesai = letters.filter((l) => getStatusRekapanSuratMasuk(l).code === 'SELESAI').length;
    const proses = letters.filter((l) => {
      const c = getStatusRekapanSuratMasuk(l).code;
      return c !== 'SELESAI' && c !== 'DITOLAK' && l.status !== STATUS_DITERUSKAN_LANGSUNG_WA;
    }).length;
    const needAdminReply = letters.filter(
      (l) =>
        hasAtasanAcc(l) &&
        !hasAdminBalasSelesai(l) &&
        l.status !== 'Selesai' &&
        l.status !== STATUS_DITERUSKAN_LANGSUNG_WA
    );
    const needWaForward = letters.filter(
      (l) => isLetterWaitingAdminForward(l) && !l.guruWaSentAt
    );
    return {
      total: letters.length,
      proses,
      selesai,
      totalReq: requests.length,
      needAdminReply,
      needWaForward,
    };
  }, [letters, requests]);

  const posisiCounts = useMemo(() => {
    const map: Record<string, number> = { ALL: letters.length };
    letters.forEach((l) => {
      const pos = l.tujuan || 'Admin TU';
      map[pos] = (map[pos] || 0) + 1;
    });
    return map;
  }, [letters]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return letters.filter((l) => {
      if (posisiFilter !== 'ALL' && (l.tujuan || 'Admin TU') !== posisiFilter) return false;
      if (!q) return true;
      const mutasiMeta = isMutasiMasuk(l) ? parseMutasiMeta(l) : null;
      return [
        l.noSurat,
        l.nomorMadrasah,
        l.noSuratAsli,
        l.pengirim,
        l.instansi,
        getKategoriSuratDisplay(l),
        getBidangLombaDisplay(l),
        l.tingkatLomba,
        mutasiMeta?.kelasTujuan,
        mutasiMeta?.namaOrtu,
        mutasiMeta?.alamatPemohon,
        l.perihal,
        l.tujuan,
        l.status,
      ].some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [letters, posisiFilter, search]);

  return (
    <div className="py-7 px-4 sm:px-6 max-w-7xl mx-auto view-enter">
      <div className="mb-6">
        <p className="text-xs font-medium text-emerald-700 mb-1">Dashboard Tata Usaha</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Kotak Masuk &amp; Disposisi
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Verifikasi surat masuk, teruskan ke pimpinan atau Wakamad, dan pantau persetujuan secara real-time.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="surface-card rounded-2xl p-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500 font-medium">Total Surat Masuk</div>
            <div className="text-3xl font-extrabold text-slate-900 mt-1 tabular-nums">{stats.total}</div>
          </div>
          <Mail className="w-6 h-6 text-slate-400 shrink-0" />
        </div>
        <div className="surface-card rounded-2xl p-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-amber-700 font-medium">Dalam Proses</div>
            <div className="text-3xl font-extrabold text-amber-700 mt-1 tabular-nums">{stats.proses}</div>
          </div>
          <Clock className="w-6 h-6 text-amber-500 shrink-0" />
        </div>
        <div className="surface-card rounded-2xl p-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-emerald-700 font-medium">Disetujui / Selesai</div>
            <div className="text-3xl font-extrabold text-emerald-700 mt-1 tabular-nums">{stats.selesai}</div>
          </div>
          <CheckCircle2 className="w-6 h-6 text-emerald-500 shrink-0" />
        </div>
        <div className="surface-card rounded-2xl p-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-teal-700 font-medium">Surat Keluar</div>
            <div className="text-3xl font-extrabold text-teal-700 mt-1 tabular-nums">{stats.totalReq}</div>
          </div>
          <FileSignature className="w-6 h-6 text-teal-500 shrink-0" />
        </div>
      </div>

      <div className="surface-card rounded-3xl p-5 sm:p-6">
        {/* Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Cari surat masuk"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nomor, pengirim, atau perihal..."
              className="w-full pl-10 pr-4 py-2 field-input rounded-xl text-xs"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenRekapan}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Table2 className="w-3.5 h-3.5" />
              Lihat Rekapan
            </button>
            <button
              type="button"
              onClick={onExportCSV}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={onExportPDF}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              PDF
            </button>
            {canBackup && (
              <button
                type="button"
                onClick={onExportJSON}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <Database className="w-3.5 h-3.5" />
                Backup
              </button>
            )}
          </div>
        </div>

        {/* Alert banner for dispositions awaiting Admin WA forwarding to teacher */}
        {canDispose && stats.needWaForward.length > 0 && (
          <div className="mb-4 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Ada <strong>{stats.needWaForward.length}</strong> surat dari Waka/KTU/Pimpinan yang <strong>menunggu penerusan WA Admin PTSP</strong> ke guru tujuan.
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenRiwayat(stats.needWaForward[0])}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold whitespace-nowrap w-fit cursor-pointer"
            >
              Teruskan ke WA Guru
            </button>
          </div>
        )}

        {/* Alert banner for ACC letters awaiting admin reply */}
        {(canDispose || canVerifyStatus) && stats.needAdminReply.length > 0 && (
          <div className="mb-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Ada <strong>{stats.needAdminReply.length}</strong> surat masuk yang sudah di-ACC atasan dan menunggu balasan &ldquo;Selesai&rdquo; dari Admin.
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenTindakLanjut(stats.needAdminReply[0], 'BALAS_SELESAI')}
              className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-semibold whitespace-nowrap w-fit cursor-pointer"
            >
              Balas Sekarang
            </button>
          </div>
        )}

        {/* Position filter segmented bar */}
        <div className="flex flex-wrap items-center gap-1.5 mb-5">
          <span className="text-xs font-medium text-slate-500 mr-1">Posisi:</span>
          {Object.entries(posisiCounts).map(([pos, count]) => (
            <button
              key={pos}
              type="button"
              onClick={() => setPosisiFilter(pos)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                posisiFilter === pos
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {pos === 'ALL' ? 'Semua' : pos} ({count})
            </button>
          ))}
        </div>

        {/* Nomor Surat Terakhir */}
        <div className="mb-5 p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80">
          <div className="text-xs font-bold text-teal-950">Nomor Surat Masuk Terakhir Digunakan</div>
          <div className="font-mono text-sm font-bold text-slate-900 mt-0.5 tabular-nums">
            {latestNumbered
              ? latestNumbered.nomorMadrasah || latestNumbered.noUrut
              : 'Belum ada nomor surat masuk tercatat.'}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900 text-white">
              <tr>
                <th className="py-3.5 px-4 font-semibold">Penomoran Surat</th>
                <th className="py-3.5 px-4 font-semibold">No. Surat Asli</th>
                <th className="py-3.5 px-4 font-semibold">Pengirim</th>
                <th className="py-3.5 px-4 font-semibold">Perihal</th>
                <th className="py-3.5 px-4 font-semibold">File</th>
                <th className="py-3.5 px-4 font-semibold">Status &amp; Keputusan</th>
                <th className="py-3.5 px-4 font-semibold text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Memuat data surat masuk...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Belum ada surat masuk yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                filtered.map((l) => {
                  const rek = getStatusRekapanSuratMasuk(l);
                  const draftVal = getDraft(l);
                  const mutasiMeta = isMutasiMasuk(l) ? parseMutasiMeta(l) : null;
                  const waUrl = formatWhatsAppUrl(
                    l.kontak,
                    `Assalamu'alaikum, terkait surat masuk No. ${l.noSuratAsli} (${l.nomorMadrasah || l.noSurat}) perihal ${l.perihal}. Status: ${rek.keterangan}.`
                  );

                  return (
                    <tr key={l.id} className="hover:bg-slate-50 align-top">
                      <td className="py-3 px-4 min-w-[180px]">
                        {canNumber && (
                          <div className="flex items-center gap-1.5 mb-1">
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              maxLength={12}
                              aria-label={`Nomor surat masuk ${l.noSurat}`}
                              value={draftVal}
                              onChange={(e) =>
                                setNomorDrafts((prev) => ({
                                  ...prev,
                                  [l.id]: e.target.value.replace(/\D/g, ''),
                                }))
                              }
                              placeholder="Cth: 001"
                              className="w-24 px-2.5 py-1 border border-slate-300 rounded-md font-mono font-bold text-center tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                await onSaveNomor(l.id, draftVal);
                                setNomorDrafts((prev) => {
                                  const next = { ...prev };
                                  delete next[l.id];
                                  return next;
                                });
                              }}
                              aria-label={`Simpan nomor ${l.noSurat}`}
                              className="p-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-md cursor-pointer"
                            >
                              <Save className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                        {l.nomorMadrasah ? (
                          <div className="font-mono text-[11px] font-bold text-teal-800">
                            No. {l.nomorMadrasah}
                          </div>
                        ) : (
                          <div className="font-mono text-[11px] text-amber-700 font-medium">
                            {canNumber ? `Saran: No. ${draftVal} (belum disimpan)` : 'Belum diberi nomor'}
                          </div>
                        )}
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {l.noSurat} · {l.tanggal}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-700">{l.noSuratAsli}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{l.pengirim}</div>
                        {l.instansi && (
                          <div className="text-[11px] text-slate-600 mt-0.5">{l.instansi}</div>
                        )}
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-emerald-700 hover:underline mt-0.5 font-mono"
                        >
                          <MessageCircle className="w-3 h-3" />
                          {l.kontak}
                        </a>
                      </td>
                      <td className="py-3 px-4">
                        {getKategoriSuratDisplay(l) && (
                          <div className="flex flex-wrap gap-1 mb-1">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                                isMutasiMasuk(l)
                                  ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                                  : 'bg-teal-50 text-teal-900 border-teal-200'
                              }`}
                            >
                              {isSuratLomba(l) && <Trophy className="w-2.5 h-2.5 text-amber-600 shrink-0" />}
                              {isMutasiMasuk(l) && <ArrowRightLeft className="w-2.5 h-2.5 text-emerald-700 shrink-0" />}
                              {getKategoriSuratDisplay(l)}
                            </span>
                            {mutasiMeta?.kelasTujuan && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-[10px] font-bold">
                                {mutasiMeta.kelasTujuan}
                              </span>
                            )}
                            {isSuratLomba(l) && l.batasPendaftaran && (() => {
                              const dl = getDeadlineBadgeInfo(l.batasPendaftaran);
                              return dl.label ? (
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                                    dl.isUrgent
                                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                                      : 'bg-slate-100 text-slate-600 border-slate-200'
                                  }`}
                                >
                                  {dl.isUrgent && <AlertTriangle className="w-2.5 h-2.5 shrink-0" />}
                                  {formatIsoDateIndo(l.batasPendaftaran)} · {dl.label}
                                </span>
                              ) : null;
                            })()}
                          </div>
                        )}
                        {isSuratLomba(l) && (getBidangLombaDisplay(l) || l.tingkatLomba) && (
                          <div className="text-[10px] text-slate-500 mb-1">
                            {[getBidangLombaDisplay(l), l.tingkatLomba].filter(Boolean).join(' · ')}
                          </div>
                        )}
                        {mutasiMeta && (mutasiMeta.namaOrtu || mutasiMeta.alamatPemohon) && (
                          <div className="text-[11px] text-slate-600 mb-1 max-w-[230px] space-y-0.5">
                            {mutasiMeta.namaOrtu && (
                              <div>
                                Ortu/Wali: <strong className="text-slate-800">{mutasiMeta.namaOrtu}</strong>
                              </div>
                            )}
                            {mutasiMeta.alamatPemohon && (
                              <div className="text-[10px] text-slate-500 leading-snug">{mutasiMeta.alamatPemohon}</div>
                            )}
                          </div>
                        )}
                        <div className="text-slate-800 max-w-[240px] leading-relaxed">{l.perihal}</div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-col gap-1.5 min-w-[130px]">
                          {mutasiMeta && getSafeDriveHref(mutasiMeta.driveLink) && (
                            <a
                              href={getSafeDriveHref(mutasiMeta.driveLink)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-semibold whitespace-nowrap"
                            >
                              <ExternalLink className="w-3 h-3 shrink-0" />
                              Buka Folder Drive
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => onPreviewDoc(l)}
                            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                          >
                            <Eye className="w-3 h-3 shrink-0" />
                            {mutasiMeta ? 'Detail Berkas' : 'Lihat File'}
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className={`font-bold ${rek.textClass}`}>{rek.keterangan}</div>
                        {l.keputusanStatus !== 'NONE' && (
                          <div className="text-[11px] text-slate-600 mt-1">
                            <strong>{resolveActorJabatan(l.keputusanOleh, l.tujuan, staffList, profilesMap)}</strong>: {normalizeTindakLanjutSpelling(l.keputusanCatatan) || l.keputusanStatus}
                          </div>
                        )}
                        {l.guruStatus && (
                          <div className="text-[11px] text-emerald-800 mt-1">
                            Guru: <strong>{l.guruStatus === 'Diterima' ? 'Diterima' : l.guruStatus}</strong>
                            {l.guruAlasan ? ` — ${l.guruAlasan}` : ''}
                          </div>
                        )}
                        {l.balasanAdminPesan && (
                          <div className="text-[11px] text-teal-800 mt-1">
                            Balasan: {normalizeTindakLanjutSpelling(l.balasanAdminPesan)}
                          </div>
                        )}
                        {l.lembarDisposisi && (
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 mt-1.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-300 text-[10px] font-bold">
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            Lembar Disposisi Sudah Diisi oleh Pimpinan
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-col gap-1.5 min-w-[126px]">
                          {canDispose &&
                            (isLetterWaitingAdminForward(l) ||
                              Boolean(l.guruWaSentAt) ||
                              l.status === STATUS_DITERUSKAN_GURU_WA ||
                              l.status === STATUS_DITERUSKAN_LANGSUNG_WA ||
                              (isSuratLomba(l) && (l.riwayat_disposisi || []).length > 0)) && (
                            <div className="flex flex-col gap-0.5">
                              <button
                                type="button"
                                onClick={() => (onOpenKirimWa ? onOpenKirimWa(l) : onOpenRiwayat(l))}
                                title={l.guruWaSentAt ? `Pesan WA terkirim pada ${l.guruWaSentAt}` : 'Kirim pesan WhatsApp ke pembina/guru'}
                                className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                                  l.guruWaSentAt
                                    ? 'bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-300'
                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                }`}
                              >
                                {l.guruWaSentAt ? (
                                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                                ) : (
                                  <MessageCircle className="w-3 h-3 shrink-0" />
                                )}
                                {l.guruWaSentAt ? 'WA Terkirim · Kirim Ulang' : 'Kirim WA Guru'}
                              </button>
                              {l.guruWaSentAt && (
                                <span className="text-[9px] text-sky-700 font-medium text-center leading-tight">
                                  Terkirim: {l.guruWaSentAt}
                                </span>
                              )}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenRiwayat(l)}
                            className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                          >
                            <History className="w-3 h-3" />
                            Riwayat Disposisi
                          </button>
                          {(canForward ?? canDispose) && (
                            <button
                              type="button"
                              onClick={() => onOpenTindakLanjut(l, 'TERUSKAN')}
                              className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                            >
                              <Share2 className="w-3 h-3" />
                              {canDispose ? 'Teruskan / Status' : 'Teruskan ke Pejabat'}
                            </button>
                          )}
                          {(canDispose || canVerifyStatus) &&
                            hasAtasanAcc(l) &&
                            !hasAdminBalasSelesai(l) &&
                            l.status !== 'Selesai' &&
                            l.status !== STATUS_DITERUSKAN_LANGSUNG_WA && (
                              <button
                                type="button"
                                onClick={() => onOpenTindakLanjut(l, 'BALAS_SELESAI')}
                                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                              >
                                <CheckCheck className="w-3 h-3" />
                                Balas Selesai
                              </button>
                            )}
                          {(canDispose || Boolean(l.lembarDisposisi)) && (
                            <button
                              type="button"
                              onClick={() => onPrintDisposisi(l)}
                              className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                                l.lembarDisposisi
                                  ? 'bg-sky-600 hover:bg-sky-700 text-white'
                                  : 'bg-slate-900 hover:bg-slate-800 text-white'
                              }`}
                            >
                              <Printer className="w-3 h-3" />
                              {l.lembarDisposisi ? 'Lihat Lembar Disposisi' : 'Lembar Disposisi'}
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => onDelete(l.id)}
                              aria-label={`Hapus surat ${l.noSurat}`}
                              className="inline-flex items-center justify-center gap-1 px-2.5 py-1 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              Hapus
                            </button>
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
      </div>
    </div>
  );
}
