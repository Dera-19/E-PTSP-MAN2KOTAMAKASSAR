import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Bell,
  CheckCircle2,
  ExternalLink,
  Eye,
  Gavel,
  History,
  MessageCircle,
  Send,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import { IncomingLetter, STATUS_DITERUSKAN_LANGSUNG_WA } from '../types';
import { TindakLanjutAction } from './Modals';
import {
  formatDisplayRoleOrName,
  formatIsoDateIndo,
  formatRiwayatDisposisiLine,
  formatWhatsAppUrl,
  getBidangLombaDisplay,
  getDeadlineBadgeInfo,
  getKategoriSuratDisplay,
  getSafeDriveHref,
  getStatusRekapanSuratMasuk,
  hasAdminBalasSelesai,
  hasAtasanAcc,
  isLetterReadyForPejabatDisposition,
  isMutasiMasuk,
  isSuratForPejabat,
  isSuratLomba,
  normalizeTindakLanjutSpelling,
  parseMutasiMeta,
  resolveActorJabatan,
} from '../lib/letterLogic';

interface Props {
  pejabatName: string;
  canDispose: boolean;
  isWakaOrKtu?: boolean;
  readOnly?: boolean;
  letters: IncomingLetter[];
  loading: boolean;
  onPreviewDoc: (letter: IncomingLetter) => void;
  onOpenTindakLanjut: (letter: IncomingLetter, preset?: TindakLanjutAction | '') => void;
  onOpenRiwayat: (letter: IncomingLetter) => void;
  onOpenKirimWaDirect?: (letter: IncomingLetter) => void;
}

export function PejabatView({
  pejabatName,
  canDispose,
  isWakaOrKtu = false,
  readOnly = false,
  letters,
  loading,
  onPreviewDoc,
  onOpenTindakLanjut,
  onOpenRiwayat,
  onOpenKirimWaDirect,
}: Props) {
  const mine = useMemo(
    () => letters.filter((l) => isSuratForPejabat(l, pejabatName)),
    [letters, pejabatName]
  );

  const accWaitingAdmin = useMemo(
    () =>
      mine.filter(
        (l) =>
          hasAtasanAcc(l) &&
          !hasAdminBalasSelesai(l) &&
          l.status !== 'Selesai' &&
          l.status !== STATUS_DITERUSKAN_LANGSUNG_WA
      ),
    [mine]
  );

  return (
    <div className="py-7 px-4 sm:px-6 max-w-7xl mx-auto view-enter">
      <div className="mb-6">
        <p className={`text-xs font-medium mb-1 ${readOnly ? 'text-sky-700' : 'text-teal-700'}`}>
          {readOnly ? 'Kotak Surat Penerima' : 'Portal Pimpinan'}
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          {readOnly ? formatDisplayRoleOrName(pejabatName) : `Akun ${formatDisplayRoleOrName(pejabatName)}`}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          {readOnly
            ? 'Daftar surat yang diteruskan kepada Anda oleh Admin atau Pejabat. Akun ini hanya dapat melihat dan mengunduh dokumen serta riwayat disposisinya.'
            : isWakaOrKtu
              ? 'Pilih tindak lanjut untuk setiap surat masuk: Disposisi / Teruskan, Kirim WA Langsung, atau tandai Sudah Diinfokan / Selesai.'
              : canDispose
                ? 'Surat masuk yang diteruskan Admin ke akun Anda. Disposisikan surat kepada Wakamad (Humas/Kesiswaan/Akademik/Sarpras) atau Kepala Tata Usaha (KTU) disertai catatan instruksi.'
                : 'Daftar surat masuk yang diteruskan ke akun Anda beserta hasil dan riwayat disposisinya. Anda juga dapat meneruskan surat kepada pejabat lain.'}
        </p>
      </div>

      <div className="surface-card rounded-3xl p-5 sm:p-6">
        {readOnly ? (
          <div className="mb-4 p-3.5 rounded-2xl bg-sky-50 border border-sky-200 text-sky-900 text-xs flex items-center gap-2">
            <Eye className="w-4 h-4 text-sky-600 shrink-0" />
            <span>
              <strong>Mode Penerima (Hanya Lihat):</strong> Anda hanya melihat surat yang diteruskan kepada <strong>{formatDisplayRoleOrName(pejabatName)}</strong>.
            </span>
          </div>
        ) : (
          !canDispose && (
            <div className="mb-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                Akun ini dapat melihat riwayat dan <strong>meneruskan surat</strong>. Pengisian Lembar Disposisi hanya tersedia untuk <strong>Kepala Madrasah</strong>, <strong>Kepala Tata Usaha</strong>, dan <strong>Wakamad</strong>.
              </span>
            </div>
          )
        )}

        {canDispose && accWaitingAdmin.length > 0 && (
          <div className="mb-5 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs flex items-center gap-2">
            <Bell className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Ada <strong>{accWaitingAdmin.length}</strong> surat masuk yang telah didisposisikan/di-ACC dan menunggu balasan Admin TU.
            </span>
          </div>
        )}

        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-900 text-white">
              <tr>
                <th className="py-3.5 px-4 font-semibold">Tgl &amp; No. Surat</th>
                <th className="py-3.5 px-4 font-semibold">Pengirim</th>
                <th className="py-3.5 px-4 font-semibold">Perihal</th>
                <th className="py-3.5 px-4 font-semibold">File</th>
                <th className="py-3.5 px-4 font-semibold">Status &amp; Riwayat Disposisi</th>
                <th className="py-3.5 px-4 font-semibold text-center">
                  {readOnly ? 'Detail' : 'Tindak Lanjut'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Memuat data disposisi...
                  </td>
                </tr>
              ) : mine.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Belum ada surat masuk yang diteruskan ke akun Anda.
                  </td>
                </tr>
              ) : (
                mine.map((l) => {
                  const rek = getStatusRekapanSuratMasuk(l);
                  const dispLogs = l.riwayat_disposisi || [];
                  const latestDisp = dispLogs.length > 0 ? dispLogs[dispLogs.length - 1] : null;
                  const isSelesai = rek.code === 'SELESAI' || l.status === 'Selesai';
                  const readyForDisposition = isLetterReadyForPejabatDisposition(l);
                  const mutasiMeta = isMutasiMasuk(l) ? parseMutasiMeta(l) : null;
                  return (
                    <tr key={l.id} className="hover:bg-slate-50 align-top">
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-slate-900">
                          {l.nomorMadrasah || 'Belum Bernomor'}
                        </div>
                        <div className="text-[11px] text-slate-500">{l.tanggal}</div>
                        {l.noSuratAsli && (
                          <div className="text-[11px] font-mono text-teal-700 mt-0.5">{l.noSuratAsli}</div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{l.pengirim}</div>
                        {l.instansi && (
                          <div className="text-[11px] text-slate-600 mt-0.5">{l.instansi}</div>
                        )}
                        {l.kontak && (
                          <a
                            href={formatWhatsAppUrl(l.kontak)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-emerald-700 hover:underline mt-0.5 font-mono whitespace-nowrap"
                          >
                            <MessageCircle className="w-3 h-3 shrink-0" />
                            {l.kontak}
                          </a>
                        )}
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
                          <div className="text-[11px] text-slate-600 mb-1 space-y-0.5">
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
                            {mutasiMeta ? 'Detail Berkas' : 'Lihat Dokumen'}
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 max-w-[300px]">
                        <div className={`font-bold ${rek.textClass}`}>{rek.keterangan}</div>
                        {latestDisp ? (
                          <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                            {formatRiwayatDisposisiLine(latestDisp)}
                          </p>
                        ) : (
                          l.keputusanStatus !== 'NONE' && (
                            <div className="text-[11px] text-slate-600 mt-1">
                              {resolveActorJabatan(l.keputusanOleh, l.tujuan)}: {normalizeTindakLanjutSpelling(l.keputusanCatatan) || l.keputusanStatus}
                            </div>
                          )
                        )}
                        {l.guruStatus && (
                          <div className="text-[11px] text-emerald-800 mt-1">
                            Konfirmasi Guru: <strong>{l.guruStatus === 'Diterima' ? 'Diterima' : l.guruStatus}</strong>
                            {l.guruAlasan ? ` — ${l.guruAlasan}` : ''}
                          </div>
                        )}
                        {canDispose && !isSelesai && !readyForDisposition && (
                          <div className="text-[11px] text-amber-700 mt-1 font-medium">
                            Menunggu diteruskan oleh Admin PTSP sebelum dapat didisposisikan.
                          </div>
                        )}
                        {l.lembarDisposisi && (
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 mt-1.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-300 text-[10px] font-bold">
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            Lembar Disposisi Sudah Diisi oleh Pimpinan
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex flex-col gap-1.5 items-center min-w-[178px]">
                          {readOnly ? (
                            isSelesai && (
                              <span className="inline-flex items-center justify-center gap-1 text-[10px] font-bold text-emerald-700 leading-tight">
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                Selesai
                              </span>
                            )
                          ) : (
                            <>
                          {isWakaOrKtu && !isSelesai && readyForDisposition ? (
                            <div className="w-full space-y-1.5">
                              <button
                                type="button"
                                onClick={() => onOpenTindakLanjut(l, 'DISPOSISI')}
                                className="inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer w-full"
                              >
                                <Gavel className="w-3 h-3 shrink-0" />
                                Disposisi / Teruskan
                              </button>
                              <div
                                className={`w-full rounded-xl border p-1.5 space-y-1 ${
                                  l.guruWaSentAt
                                    ? 'bg-sky-50/70 border-sky-200'
                                    : 'bg-emerald-50/70 border-emerald-200'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    onOpenKirimWaDirect ? onOpenKirimWaDirect(l) : onOpenRiwayat(l)
                                  }
                                  title={l.guruWaSentAt ? `Pesan WA terkirim pada ${l.guruWaSentAt}` : 'Kirim pesan WhatsApp langsung'}
                                  className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer w-full transition-colors ${
                                    l.guruWaSentAt
                                      ? 'bg-white hover:bg-sky-100 text-sky-800 border border-sky-300'
                                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                  }`}
                                >
                                  {l.guruWaSentAt ? (
                                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                                  ) : (
                                    <MessageCircle className="w-3 h-3 shrink-0" />
                                  )}
                                  {l.guruWaSentAt ? 'WA Terkirim · Kirim Ulang' : 'Kirim WA Langsung'}
                                </button>
                                {l.guruWaSentAt && (
                                  <div className="text-[9px] text-sky-700 font-medium text-center leading-tight">
                                    Terkirim: {l.guruWaSentAt}
                                  </div>
                                )}
                                <button
                                  type="button"
                                  onClick={() => onOpenTindakLanjut(l, 'SELESAI_LANGSUNG')}
                                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded-lg text-[10px] font-bold whitespace-nowrap cursor-pointer w-full"
                                >
                                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                                  Sudah Diinfokan / Selesai
                                </button>
                              </div>
                            </div>
                          ) : canDispose ? (
                            <div className="w-full flex flex-col gap-1">
                              <button
                                type="button"
                                disabled={!readyForDisposition && !isSelesai && !latestDisp && !l.lembarDisposisi}
                                onClick={() => onOpenTindakLanjut(l, 'DISPOSISI')}
                                className={`inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 w-full transition-colors ${
                                  latestDisp || l.lembarDisposisi || isSelesai
                                    ? 'bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-300'
                                    : 'bg-teal-600 hover:bg-teal-700 text-white'
                                }`}
                              >
                                <Gavel className="w-3 h-3 shrink-0" />
                                {!readyForDisposition && !isSelesai && !latestDisp && !l.lembarDisposisi
                                  ? 'Menunggu Admin'
                                  : 'Disposisi / Teruskan'}
                              </button>
                              {isSelesai && (
                                <span className="inline-flex items-center justify-center gap-1 text-[9px] font-bold text-emerald-700 leading-tight">
                                  <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
                                  Sudah Diinfokan / Selesai
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="w-full flex flex-col gap-1">
                              <button
                                type="button"
                                onClick={() => onOpenTindakLanjut(l, 'TERUSKAN')}
                                className="inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer w-full"
                              >
                                <Send className="w-3 h-3 shrink-0" />
                                Teruskan Surat
                              </button>
                              {isSelesai && (
                                <span className="inline-flex items-center justify-center gap-1 text-[9px] font-bold text-emerald-700 leading-tight">
                                  <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
                                  Sudah Diinfokan / Selesai
                                </span>
                              )}
                            </div>
                          )}
                          {Boolean(l.guruWaSentAt) && !(isWakaOrKtu && !isSelesai && readyForDisposition) && (
                            <div className="w-full flex flex-col gap-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenKirimWaDirect ? onOpenKirimWaDirect(l) : onOpenRiwayat(l)
                                }
                                title={`Pesan WA terkirim pada ${l.guruWaSentAt}`}
                                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-300 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer w-full transition-colors"
                              >
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                WA Terkirim · Kirim Ulang
                              </button>
                              <span className="text-[9px] text-sky-700 font-medium text-center leading-tight">
                                Terkirim: {l.guruWaSentAt}
                              </span>
                            </div>
                          )}
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenRiwayat(l)}
                            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer w-full"
                          >
                            <History className="w-3 h-3" />
                            Riwayat Disposisi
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
