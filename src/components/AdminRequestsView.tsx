import { useMemo, useState } from 'react';
import {
  Archive,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  ImageIcon,
  MailPlus,
  MapPin,
  MessageCircle,
  Paperclip,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import {
  KODE_KATEGORI_DEFAULT,
  KODE_SURAT_OPTIONS,
  LetterRequest,
  RequestStatus,
  SignatoryKey,
  TtdConfig,
} from '../types';
import {
  formatJenisDisplay,
  formatNomorLegalisasi,
  formatNomorSuratLengkap,
  formatWhatsAppUrl,
  getKodeBulanTahunSekarang,
  getKodeKategoriPrefix,
  getLatestLegalisasiRequest,
  isCutiJenis,
  isDownloadableKeluarJenis,
  isDumasJenis,
  isIzinKeluarJenis,
  isLegalisasiJenis,
  IZIN_LOMBA_PEMBINA_PREFIX,
  isRequestEffectivelyDone,
  parseIzinLombaPendampingList,
  parseLegalisasiMeta,
} from '../lib/letterLogic';

interface Props {
  requests: LetterRequest[];
  loading: boolean;
  ttdConfig: TtdConfig;
  signatoryKey: SignatoryKey;
  onChangeSignatory: (key: SignatoryKey) => void;
  onSaveNomor: (id: string, noUrut: string, kodeKlasifikasi: string, bulanTahun: string) => Promise<void>;
  onUpdateStatus: (id: string, status: RequestStatus) => Promise<void>;
  onOpenProofModal: (req: LetterRequest) => void;
  onOpenHasilSuratModal: (req: LetterRequest) => void;
  onDelete: (id: string) => Promise<void>;
  onPreviewBukti: (req: LetterRequest) => void;
  onExportWord: (req: LetterRequest) => Promise<void>;
  onExportPDF: (req: LetterRequest) => Promise<void>;
  onOpenArsip: () => void;
  onExportCSV: () => void;
  onExportListPDF: () => void;
  onCreateBalasan?: () => void;
  canNumber?: boolean;
  canCreatePrint?: boolean;
  canVerifyStatus?: boolean;
  canDelete?: boolean;
}

export function AdminRequestsView({
  requests,
  loading,
  ttdConfig,
  signatoryKey,
  onChangeSignatory,
  onSaveNomor,
  onUpdateStatus,
  onOpenProofModal,
  onOpenHasilSuratModal,
  onDelete,
  onPreviewBukti,
  onExportWord,
  onExportPDF,
  onOpenArsip,
  onExportCSV,
  onExportListPDF,
  onCreateBalasan,
  canNumber = true,
  canCreatePrint = true,
  canVerifyStatus = true,
  canDelete = true,
}: Props) {
  const [search, setSearch] = useState('');
  const [drafts, setDrafts] = useState<Record<string, { noUrut: string; kode: string }>>({});

  const nonCutiRequests = useMemo(
    () => requests.filter((r) => !isCutiJenis(r.jenis) && !isDumasJenis(r.jenis) && !isIzinKeluarJenis(r.jenis)),
    [requests]
  );

  const outgoingOnly = useMemo(
    () => nonCutiRequests.filter((r) => !isLegalisasiJenis(r.jenis)),
    [nonCutiRequests]
  );

  const latestLegalisasi = useMemo(
    () => getLatestLegalisasiRequest(nonCutiRequests),
    [nonCutiRequests]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return nonCutiRequests.filter((r) => {
      if (!q) return true;
      const isLegalisasi = isLegalisasiJenis(r.jenis);
      const hasPembinaMeta = Boolean(r.siswaRekomendasi?.includes(IZIN_LOMBA_PEMBINA_PREFIX));
      const fields = [
        r.nama,
        hasPembinaMeta ? parseIzinLombaPendampingList(r).join(' ') : '',
        formatJenisDisplay(r.jenis),
        r.jenis,
        r.identitas,
        r.status,
        r.kodeReg,
        isLegalisasi ? formatNomorLegalisasi(r) : '',
        isLegalisasi ? '' : formatNomorSuratLengkap(r),
      ];
      return fields.some((v) => String(v || '').toLowerCase().includes(q));
    });
  }, [nonCutiRequests, search]);

  const latest = outgoingOnly[0] || null;

  const getDraft = (r: LetterRequest) =>
    drafts[r.id] || {
      noUrut: String(r.noUrut || '001').padStart(3, '0'),
      kode: r.kodeKlasifikasi || 'PP.00.6',
    };

  return (
    <div className="py-7 px-4 sm:px-6 max-w-7xl mx-auto view-enter">
      <div className="mb-6">
        <p className="text-xs font-medium text-teal-700 mb-1">Administrasi Surat Keluar</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Kelola Permintaan Surat Keluar
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Atur nomor urut, kode klasifikasi (HM, HK, Ka, Ku, TL, KP, PP), pilih penandatangan, lalu cetak PDF atau Ms. Word.
        </p>
      </div>

      <div className="surface-card rounded-3xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Pilih pejabat penandatangan"
              value={signatoryKey}
              onChange={(e) => onChangeSignatory(e.target.value as SignatoryKey)}
              className="px-3.5 py-2 border border-teal-300 rounded-xl text-xs font-bold text-teal-950 bg-teal-50/80 focus:outline-none focus:ring-2 focus:ring-teal-500"
            >
              <option value="kepala">TTD: Kepala Madrasah ({ttdConfig.ttdKepala})</option>
              <option value="humas">TTD: a.n. Wakamad Humas ({ttdConfig.ttdHumas})</option>
              <option value="kesiswaan">TTD: a.n. Wakamad Kesiswaan ({ttdConfig.ttdKesiswaan})</option>
              <option value="kurikulum">TTD: a.n. Wakamad Bidang Akademik ({ttdConfig.ttdKurikulum})</option>
              <option value="sarpras">TTD: a.n. Wakamad Sarpras ({ttdConfig.ttdSarpras})</option>
            </select>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                aria-label="Cari pemohon atau jenis surat"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari pemohon / jenis surat..."
                className="pl-9 pr-4 py-2 field-input rounded-xl text-xs w-56 sm:w-64"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canCreatePrint && onCreateBalasan && (
              <button
                type="button"
                onClick={onCreateBalasan}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold cursor-pointer shadow-xs"
              >
                <MailPlus className="w-3.5 h-3.5" />
                Buat Surat Balasan
              </button>
            )}
            <button
              type="button"
              onClick={onExportCSV}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-semibold cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={onExportListPDF}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              PDF
            </button>
          </div>
        </div>

        {/* Arsip Nomor Terakhir */}
        <div className="mb-5 p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
              <div>
                <div className="text-xs font-bold text-teal-950">Nomor Surat Terakhir Digunakan</div>
                <div className="font-mono text-xs font-bold text-slate-800 mt-0.5 tabular-nums">
                  {latest ? formatNomorSuratLengkap(latest) : 'Belum ada surat keluar tercatat.'}
                </div>
              </div>
              <div className="sm:border-l sm:border-emerald-200 sm:pl-6">
                <div className="text-xs font-bold text-teal-950">Nomor Legalisasi Terakhir Digunakan</div>
                <div className="font-mono text-xs font-bold text-slate-800 mt-0.5 tabular-nums">
                  {latestLegalisasi
                    ? formatNomorLegalisasi(latestLegalisasi)
                    : 'Belum ada legalisasi tercatat.'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenArsip}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-semibold w-fit whitespace-nowrap cursor-pointer"
            >
              <Archive className="w-3.5 h-3.5" />
              Lihat Arsip Lengkap
            </button>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3 text-xs text-slate-700 font-mono tabular-nums">
            {Object.keys(KODE_KATEGORI_DEFAULT).map((kat) => {
              const match = outgoingOnly.find((r) => getKodeKategoriPrefix(r.kodeKlasifikasi) === kat);
              return (
                <span key={kat}>
                  <strong className="text-teal-800">{kat}:</strong>{' '}
                  {match ? String(match.noUrut || '001').padStart(3, '0') : '-'}
                </span>
              );
            })}
            <span>
              <strong className="text-teal-800">LEG:</strong>{' '}
              {latestLegalisasi
                ? String(latestLegalisasi.noUrut || '').replace(/\D/g, '').padStart(3, '0')
                : '-'}
            </span>
          </div>
        </div>

        <datalist id="kode-surat-list">
          {KODE_SURAT_OPTIONS.map((code) => (
            <option key={code} value={code} />
          ))}
        </datalist>

        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900 text-white">
              <tr>
                <th className="py-3.5 px-4 font-semibold">Penomoran Surat</th>
                <th className="py-3.5 px-4 font-semibold">Pemohon</th>
                <th className="py-3.5 px-4 font-semibold">Jenis Surat</th>
                <th className="py-3.5 px-4 font-semibold">Status</th>
                <th className="py-3.5 px-4 font-semibold text-center">Cetak &amp; Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    Memuat data permintaan surat...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    Belum ada permintaan surat keluar.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const isLegalisasi = isLegalisasiJenis(r.jenis);
                  const isDownloadableKeluar = isDownloadableKeluarJenis(r.jenis);
                  const jenisDisplay = formatJenisDisplay(r.jenis);
                  const d = getDraft(r);
                  const previewNo = formatNomorSuratLengkap({
                    noUrut: d.noUrut,
                    kodeKlasifikasi: d.kode,
                    bulanTahun: r.bulanTahun,
                  });
                  const isDone = isRequestEffectivelyDone(r);
                  const legMeta = isLegalisasi ? parseLegalisasiMeta(r) : null;
                  const isInProgress =
                    r.status === 'Sedang Diproses' || r.status === 'Sedang Diverifikasi';
                  const isStage3 =
                    r.status === 'Sudah Dicetak' || r.status === 'Menunggu Pengesahan';
                  const selectValue: RequestStatus = isLegalisasi
                    ? isDone
                      ? 'Telah Dilegalisasi'
                      : r.status === 'Menunggu Pengesahan'
                        ? 'Menunggu Pengesahan'
                        : r.status === 'Sedang Diverifikasi' || r.status === 'Sedang Diproses'
                          ? 'Sedang Diverifikasi'
                          : 'Menunggu Verifikasi'
                    : isDone
                      ? 'Telah di TTD'
                      : r.status;
                  const statusLabelForWa = isLegalisasi
                    ? selectValue === 'Telah Dilegalisasi'
                      ? legMeta?.isKurir
                        ? 'Telah Dilegalisasi (Diserahkan ke kurir/ekspedisi)'
                        : 'Telah Dilegalisasi (Siap diambil di loket PTSP)'
                      : selectValue
                    : isDone
                      ? 'Surat telah ditandatangani'
                      : isStage3
                        ? 'Surat telah dicetak (menunggu tanda tangan basah atau tanda tangan digital)'
                        : isInProgress
                          ? 'Sedang diproses oleh admin PTSP'
                          : 'Menunggu Diproses';
                  const legNoDigits = String(d.noUrut || '').replace(/\D/g, '');
                  const legNoPadded = (legNoDigits || '001').padStart(3, '0');
                  const legBlnThn = String(r.bulanTahun || getKodeBulanTahunSekarang()).trim();
                  const legPreviewNo = formatNomorLegalisasi({
                    noUrut: legNoPadded,
                    bulanTahun: legBlnThn,
                  });
                  const savedLegDigits = String(r.noUrut || '').replace(/\D/g, '');
                  const legSaved = isLegalisasi && r.kodeKlasifikasi === 'LEGALISASI' && Boolean(savedLegDigits);
                  const legDirty =
                    isLegalisasi &&
                    Boolean(drafts[r.id]) &&
                    legNoPadded !== (savedLegDigits || '001').padStart(3, '0');
                  const waUrl = formatWhatsAppUrl(
                    r.kontak,
                    isLegalisasi
                      ? `Assalamu'alaikum, pengajuan ${jenisDisplay} atas nama ${r.nama} (Nomor: ${legPreviewNo}) saat ini berstatus: ${statusLabelForWa}.`
                      : `Assalamu'alaikum, permintaan ${jenisDisplay} atas nama ${r.nama} (Nomor: ${previewNo}) saat ini berstatus: ${statusLabelForWa}.`
                  );

                  return (
                    <tr key={r.id} className="hover:bg-slate-50 align-top">
                      <td className="py-3 px-4 min-w-[245px]">
                        {isLegalisasi ? (
                          <>
                            {canNumber && (
                              <div className="flex items-center gap-1.5 mb-1">
                                <div className="flex items-center border border-slate-300 rounded-md overflow-hidden bg-white focus-within:ring-2 focus-within:ring-teal-500 focus-within:border-teal-500">
                                  <span className="px-1.5 py-1 bg-slate-100 text-slate-500 font-mono text-[11px] font-semibold border-r border-slate-200 select-none">
                                    LEG.
                                  </span>
                                  <input
                                    type="text"
                                    inputMode="numeric"
                                    pattern="[0-9]*"
                                    maxLength={12}
                                    aria-label={`Nomor legalisasi ${r.kodeReg}`}
                                    value={legNoDigits}
                                    onChange={(e) =>
                                      setDrafts((prev) => ({
                                        ...prev,
                                        [r.id]: { ...d, noUrut: e.target.value.replace(/\D/g, '') },
                                      }))
                                    }
                                    placeholder="145"
                                    className="w-16 px-2 py-1 font-mono font-bold text-center tabular-nums focus:outline-none"
                                  />
                                  <span className="px-1.5 py-1 bg-slate-100 text-slate-500 font-mono text-[10px] font-semibold border-l border-slate-200 select-none whitespace-nowrap">
                                    /MA/{legBlnThn}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const cleanDigits = legNoDigits || '001';
                                    await onSaveNomor(
                                      r.id,
                                      cleanDigits.padStart(3, '0'),
                                      'LEGALISASI',
                                      legBlnThn
                                    );
                                    setDrafts((prev) => {
                                      const next = { ...prev };
                                      delete next[r.id];
                                      return next;
                                    });
                                  }}
                                  aria-label={`Simpan nomor legalisasi ${r.kodeReg}`}
                                  className="p-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-md cursor-pointer"
                                >
                                  <Save className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                            {legSaved ? (
                              <div
                                className={`font-mono text-[11px] ${
                                  legDirty ? 'text-amber-700 font-medium' : 'font-bold text-teal-800'
                                }`}
                              >
                                {legDirty ? `${legPreviewNo} (belum disimpan)` : formatNomorLegalisasi(r)}
                              </div>
                            ) : (
                              <div className="font-mono text-[11px] text-amber-700 font-medium">
                                {canNumber ? `${legPreviewNo} (belum disimpan)` : 'Belum diberi nomor'}
                              </div>
                            )}
                          </>
                        ) : (
                          <>
                            {canNumber && (
                              <div className="flex items-center gap-1.5 mb-1">
                                <input
                                  type="text"
                                  aria-label={`Nomor urut ${r.kodeReg}`}
                                  value={d.noUrut}
                                  onChange={(e) =>
                                    setDrafts((prev) => ({
                                      ...prev,
                                      [r.id]: { ...d, noUrut: e.target.value },
                                    }))
                                  }
                                  className="w-14 px-2 py-1 border border-slate-300 rounded-md font-mono font-bold text-center"
                                />
                                <select
                                  aria-label={`Kode klasifikasi ${r.kodeReg}`}
                                  value={d.kode || 'PP.00.6'}
                                  onChange={(e) =>
                                    setDrafts((prev) => ({
                                      ...prev,
                                      [r.id]: { ...d, kode: e.target.value },
                                    }))
                                  }
                                  className="min-w-[104px] px-2.5 py-1 border border-slate-300 rounded-md bg-white font-mono font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                                >
                                  {d.kode &&
                                    !(KODE_SURAT_OPTIONS as readonly string[]).includes(d.kode) && (
                                      <option value={d.kode}>{d.kode}</option>
                                    )}
                                  {KODE_SURAT_OPTIONS.map((code) => (
                                    <option key={code} value={code}>
                                      {code}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSaveNomor(
                                      r.id,
                                      d.noUrut.padStart(3, '0'),
                                      d.kode || 'PP.00.6',
                                      r.bulanTahun
                                    )
                                  }
                                  aria-label={`Simpan penomoran ${r.kodeReg}`}
                                  className="p-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-md cursor-pointer"
                                >
                                  <Save className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                            <div className="font-mono text-[11px] font-bold text-teal-800">{previewNo}</div>
                          </>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{r.nama}</div>
                        {r.siswaRekomendasi?.includes(IZIN_LOMBA_PEMBINA_PREFIX) && (
                          <div className="text-[11px] text-slate-600 leading-snug">
                            <span className="font-semibold text-slate-700">Pembina:</span>{' '}
                            {parseIzinLombaPendampingList(r).join(', ')}
                          </div>
                        )}
                        {r.identitas && <div className="font-mono text-[11px] text-slate-600">{r.identitas}</div>}
                        {isLegalisasi && r.instansi && (
                          <div className="text-[11px] text-slate-600">{r.instansi}</div>
                        )}
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-emerald-700 hover:underline mt-0.5 font-mono"
                        >
                          <MessageCircle className="w-3 h-3" />
                          {r.kontak}
                        </a>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{jenisDisplay}</div>
                        {isLegalisasi && legMeta && (
                          <div className="mt-1 space-y-1 max-w-[260px]">
                            <div className="text-[11px] font-semibold text-emerald-800">
                              {legMeta.jumlahRangkap} rangkap ·{' '}
                              <span className={legMeta.isKurir ? 'text-amber-800' : 'text-slate-700'}>
                                {legMeta.isKurir ? 'Kurir / Ekspedisi' : 'Ambil di PTSP'}
                              </span>
                            </div>
                            {r.alamat && (
                              <div
                                className={`flex items-start gap-1 text-[11px] rounded-lg px-2 py-1 leading-snug break-words border ${
                                  legMeta.isKurir
                                    ? 'text-amber-950 bg-amber-50 border-amber-200/80'
                                    : 'text-slate-700 bg-slate-50 border-slate-200/80'
                                }`}
                              >
                                <MapPin
                                  className={`w-3 h-3 shrink-0 mt-0.5 ${
                                    legMeta.isKurir ? 'text-amber-700' : 'text-slate-500'
                                  }`}
                                />
                                <span>
                                  <strong>{legMeta.isKurir ? 'Kirim:' : 'Domisili:'}</strong> {r.alamat}
                                </span>
                              </div>
                            )}
                            {legMeta.isKurir && r.nomorResi && (
                              <div className="text-[10px] font-mono font-semibold text-emerald-900">
                                Resi: {r.nomorResi}
                              </div>
                            )}
                          </div>
                        )}
                        {r.keperluan && (
                          <div
                            title={r.keperluan}
                            className="text-[11px] text-slate-600 mt-0.5 max-w-[240px] leading-snug break-words"
                          >
                            {r.keperluan}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {r.buktiData && (
                            <button
                              type="button"
                              onClick={() => onPreviewBukti(r)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded text-[11px] font-semibold cursor-pointer"
                            >
                              <Paperclip className="w-3 h-3" />
                              {isLegalisasi ? 'Lihat Scan' : 'Lihat Bukti'}
                            </button>
                          )}
                          {isLegalisasi && legMeta?.isKurir && r.buktiKirimData && (
                            <button
                              type="button"
                              onClick={() => onOpenProofModal(r)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded text-[11px] font-semibold cursor-pointer"
                            >
                              <ImageIcon className="w-3 h-3" />
                              Bukti Kirim
                            </button>
                          )}
                          {isDownloadableKeluar && r.hasilSuratData && (
                            <button
                              type="button"
                              onClick={() => onOpenHasilSuratModal(r)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded text-[11px] font-semibold cursor-pointer"
                            >
                              <FileCheck2 className="w-3 h-3" />
                              File Siap Unduh
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {canVerifyStatus ? (
                          <select
                            aria-label={`Status permintaan ${r.kodeReg}`}
                            value={selectValue}
                            onChange={(e) => {
                              const nextStatus = e.target.value as RequestStatus;
                              if (
                                isLegalisasi &&
                                legMeta?.isKurir &&
                                nextStatus === 'Telah Dilegalisasi'
                              ) {
                                onOpenProofModal(r);
                                return;
                              }
                              void onUpdateStatus(r.id, nextStatus);
                            }}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border focus:outline-none ${
                              isDone
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                : isStage3
                                  ? 'bg-indigo-50 text-indigo-800 border-indigo-300'
                                  : isInProgress
                                    ? 'bg-sky-50 text-sky-800 border-sky-300'
                                    : 'bg-amber-50 text-amber-800 border-amber-300'
                            }`}
                          >
                            {isLegalisasi ? (
                              <>
                                <option value="Menunggu Verifikasi">Menunggu Verifikasi</option>
                                <option value="Sedang Diverifikasi">Sedang Diverifikasi</option>
                                <option value="Menunggu Pengesahan">Menunggu Pengesahan</option>
                                <option value="Telah Dilegalisasi">Telah Dilegalisasi</option>
                              </>
                            ) : (
                              <>
                                <option value="Menunggu Diproses">Menunggu Diproses</option>
                                <option value="Sedang Diproses">Sedang Diproses</option>
                                <option value="Sudah Dicetak">Telah Dicetak</option>
                                <option value="Telah di TTD">Telah Ditandatangani</option>
                              </>
                            )}
                          </select>
                        ) : (
                          <span
                            className={`inline-block px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                              isDone
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                : isStage3
                                  ? 'bg-indigo-50 text-indigo-800 border-indigo-300'
                                  : isInProgress
                                    ? 'bg-sky-50 text-sky-800 border-sky-300'
                                    : 'bg-amber-50 text-amber-800 border-amber-300'
                            }`}
                          >
                            {selectValue}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap justify-center items-center gap-1.5">
                          {isLegalisasi ? (
                            canVerifyStatus && legMeta?.isKurir && isDone ? (
                              <button
                                type="button"
                                onClick={() => onOpenProofModal(r)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                              >
                                <ImageIcon className="w-3 h-3" />
                                {r.buktiKirimData ? 'Edit Bukti Kirim' : 'Unggah Bukti'}
                              </button>
                            ) : (
                              <span className="px-2.5 py-1.5 rounded-lg bg-slate-50 text-slate-500 border border-slate-200 text-[11px] font-medium whitespace-nowrap">
                                Hanya Legalisasi
                              </span>
                            )
                          ) : (
                            <>
                              {canCreatePrint && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onExportPDF(r)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                                  >
                                    <FileText className="w-3 h-3" />
                                    PDF
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onExportWord(r)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-sky-700 hover:bg-sky-800 text-white rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                                  >
                                    <FileText className="w-3 h-3" />
                                    Word
                                  </button>
                                </>
                              )}
                              {isDownloadableKeluar && canVerifyStatus && (
                                <button
                                  type="button"
                                  onClick={() => onOpenHasilSuratModal(r)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                                >
                                  <FileCheck2 className="w-3 h-3" />
                                  {r.hasilSuratData ? 'Edit Surat Jadi' : 'Unggah Surat Jadi'}
                                </button>
                              )}
                            </>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => onDelete(r.id)}
                              aria-label={`Hapus permintaan ${r.kodeReg}`}
                              className="p-1.5 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 rounded-lg cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
