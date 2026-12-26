import { useMemo, useState } from 'react';
import {
  Archive,
  FileSpreadsheet,
  FileText,
  MessageCircle,
  Paperclip,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import {
  KODE_KATEGORI_DEFAULT,
  LetterRequest,
  RequestStatus,
  SignatoryKey,
  TtdConfig,
} from '../types';
import {
  formatJenisDisplay,
  formatNomorSuratLengkap,
  formatWhatsAppUrl,
  getKodeKategoriPrefix,
} from '../lib/letterLogic';

interface Props {
  requests: LetterRequest[];
  loading: boolean;
  ttdConfig: TtdConfig;
  signatoryKey: SignatoryKey;
  onChangeSignatory: (key: SignatoryKey) => void;
  onSaveNomor: (id: string, noUrut: string, kodeKlasifikasi: string, bulanTahun: string) => Promise<void>;
  onUpdateStatus: (id: string, status: RequestStatus) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onPreviewBukti: (req: LetterRequest) => void;
  onExportWord: (req: LetterRequest) => Promise<void>;
  onExportPDF: (req: LetterRequest) => Promise<void>;
  onOpenArsip: () => void;
  onExportCSV: () => void;
  onExportListPDF: () => void;
}

export function AdminRequestsView({
  requests,
  loading,
  ttdConfig,
  signatoryKey,
  onChangeSignatory,
  onSaveNomor,
  onUpdateStatus,
  onDelete,
  onPreviewBukti,
  onExportWord,
  onExportPDF,
  onOpenArsip,
  onExportCSV,
  onExportListPDF,
}: Props) {
  const [search, setSearch] = useState('');
  const [drafts, setDrafts] = useState<Record<string, { noUrut: string; kode: string }>>({});

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (!q) return true;
      return [r.nama, r.jenis, r.identitas, r.status, formatNomorSuratLengkap(r), r.kodeReg].some((v) =>
        String(v || '').toLowerCase().includes(q)
      );
    });
  }, [requests, search]);

  const latest = requests[0] || null;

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
              <option value="humas">TTD: a.n. Wakil Kepala Madrasah Humas ({ttdConfig.ttdHumas})</option>
              <option value="kesiswaan">TTD: a.n. Wakil Kepala Madrasah Kesiswaan ({ttdConfig.ttdKesiswaan})</option>
              <option value="kurikulum">TTD: a.n. Wakil Kepala Madrasah Kurikulum ({ttdConfig.ttdKurikulum})</option>
              <option value="sarpras">TTD: a.n. Wakil Kepala Madrasah Sarpras ({ttdConfig.ttdSarpras})</option>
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
            <div>
              <div className="text-xs font-bold text-teal-950">Nomor Surat Terakhir Digunakan</div>
              <div className="font-mono text-xs font-bold text-slate-800 mt-0.5 tabular-nums">
                {latest ? formatNomorSuratLengkap(latest) : 'Belum ada surat keluar tercatat.'}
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
              const match = requests.find((r) => getKodeKategoriPrefix(r.kodeKlasifikasi) === kat);
              return (
                <span key={kat}>
                  <strong className="text-teal-800">{kat}:</strong>{' '}
                  {match ? String(match.noUrut || '001').padStart(3, '0') : '-'}
                </span>
              );
            })}
          </div>
        </div>

        <datalist id="kode-surat-list">
          <option value="PP.00.6">Pendidikan &amp; Pengajaran</option>
          <option value="HM.00">Hubungan Masyarakat</option>
          <option value="HK.00">Hukum</option>
          <option value="Ka.00">Kearsipan / Keagamaan</option>
          <option value="Ku.00">Keuangan</option>
          <option value="TL.00">Penelitian</option>
          <option value="TL.001">PPL / Praktik Lapangan</option>
          <option value="KP.00">Kepegawaian</option>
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
                  const d = getDraft(r);
                  const previewNo = formatNomorSuratLengkap({
                    noUrut: d.noUrut,
                    kodeKlasifikasi: d.kode,
                    bulanTahun: r.bulanTahun,
                  });
                  const kat = getKodeKategoriPrefix(d.kode);
                  const isDone = r.status === 'Selesai / Sudah Dicetak';
                  const waUrl = formatWhatsAppUrl(
                    r.kontak,
                    `Assalamu'alaikum, permintaan ${r.jenis} atas nama ${r.nama} (Nomor: ${previewNo}) saat ini berstatus: ${r.status}.`
                  );

                  return (
                    <tr key={r.id} className="hover:bg-slate-50 align-top">
                      <td className="py-3 px-4 min-w-[245px]">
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
                            aria-label={`Kategori kode ${r.kodeReg}`}
                            value={kat}
                            onChange={(e) => {
                              const nextKode = KODE_KATEGORI_DEFAULT[e.target.value] || 'PP.00.6';
                              setDrafts((prev) => ({
                                ...prev,
                                [r.id]: { ...d, kode: nextKode },
                              }));
                            }}
                            className="px-1.5 py-1 border border-slate-300 rounded-md bg-white"
                          >
                            {Object.keys(KODE_KATEGORI_DEFAULT).map((k) => (
                              <option key={k} value={k}>{k}</option>
                            ))}
                          </select>
                          <input
                            type="text"
                            aria-label={`Kode klasifikasi ${r.kodeReg}`}
                            list="kode-surat-list"
                            value={d.kode}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [r.id]: { ...d, kode: e.target.value },
                              }))
                            }
                            className="w-20 px-2 py-1 border border-slate-300 rounded-md font-mono"
                          />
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
                        <div className="font-mono text-[11px] font-bold text-teal-800">{previewNo}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {r.kodeReg} · {r.tanggalPengajuan}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{r.nama}</div>
                        {r.identitas && <div className="font-mono text-[11px] text-slate-600">{r.identitas}</div>}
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
                        <div className="font-semibold text-slate-900">{formatJenisDisplay(r.jenis)}</div>
                        {r.keperluan && (
                          <div className="text-[11px] text-slate-600 mt-0.5 max-w-[200px] truncate">
                            {r.keperluan}
                          </div>
                        )}
                        {r.buktiData && (
                          <button
                            type="button"
                            onClick={() => onPreviewBukti(r)}
                            className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded text-[11px] font-semibold cursor-pointer"
                          >
                            <Paperclip className="w-3 h-3" />
                            Lihat Bukti
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Status permintaan ${r.kodeReg}`}
                          value={r.status}
                          onChange={(e) => onUpdateStatus(r.id, e.target.value as RequestStatus)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border focus:outline-none ${
                            isDone
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : 'bg-amber-50 text-amber-800 border-amber-300'
                          }`}
                        >
                          <option value="Menunggu Diproses">Menunggu Diproses</option>
                          <option value="Sedang Diproses">Sedang Diproses</option>
                          <option value="Selesai / Sudah Dicetak">Selesai / Sudah Dicetak</option>
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap justify-center gap-1.5">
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
                          <button
                            type="button"
                            onClick={() => onDelete(r.id)}
                            aria-label={`Hapus permintaan ${r.kodeReg}`}
                            className="p-1.5 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
