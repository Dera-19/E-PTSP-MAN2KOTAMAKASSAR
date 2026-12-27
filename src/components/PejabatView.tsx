import { useMemo } from 'react';
import { Bell, CheckCircle2, Eye, Gavel, History, Printer, ShieldCheck } from 'lucide-react';
import { IncomingLetter } from '../types';
import {
  formatDisplayRoleOrName,
  formatRiwayatDisposisiLine,
  getStatusRekapanSuratMasuk,
  hasAdminBalasSelesai,
  hasAtasanAcc,
  isLetterReadyForPejabatDisposition,
  isSuratForPejabat,
} from '../lib/letterLogic';

interface Props {
  pejabatName: string;
  canDispose: boolean;
  letters: IncomingLetter[];
  loading: boolean;
  onPreviewDoc: (letter: IncomingLetter) => void;
  onOpenTindakLanjut: (letter: IncomingLetter) => void;
  onOpenRiwayat: (letter: IncomingLetter) => void;
  onPrintDisposisi: (letter: IncomingLetter) => void;
}

export function PejabatView({
  pejabatName,
  canDispose,
  letters,
  loading,
  onPreviewDoc,
  onOpenTindakLanjut,
  onOpenRiwayat,
  onPrintDisposisi,
}: Props) {
  const mine = useMemo(
    () => letters.filter((l) => isSuratForPejabat(l, pejabatName)),
    [letters, pejabatName]
  );

  const accWaitingAdmin = useMemo(
    () => mine.filter((l) => hasAtasanAcc(l) && !hasAdminBalasSelesai(l)),
    [mine]
  );

  return (
    <div className="py-7 px-4 sm:px-6 max-w-7xl mx-auto view-enter">
      <div className="mb-6">
        <p className="text-xs font-medium text-teal-700 mb-1">Portal Pimpinan</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Ruang {formatDisplayRoleOrName(pejabatName)}
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          {canDispose
            ? 'Daftar surat masuk yang siap ditinjau, disetujui, atau didisposisikan beserta riwayatnya.'
            : 'Daftar surat masuk yang diteruskan ke akun Anda beserta hasil dan riwayat disposisinya (mode lihat saja).'}
        </p>
      </div>

      <div className="surface-card rounded-3xl p-5 sm:p-6">
        {!canDispose && (
          <div className="mb-4 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Akun ini hanya dapat melihat hasil dan riwayat disposisi. Pengisian disposisi hanya tersedia untuk <strong>Admin</strong>, <strong>Kepala Madrasah</strong>, dan <strong>Wakil Kepala Madrasah</strong>.
            </span>
          </div>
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
                <th className="py-3.5 px-4 font-semibold">Perihal &amp; Dokumen</th>
                <th className="py-3.5 px-4 font-semibold">Status &amp; Riwayat Disposisi</th>
                <th className="py-3.5 px-4 font-semibold text-center">Tindak Lanjut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    Memuat data disposisi...
                  </td>
                </tr>
              ) : mine.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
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
                  return (
                    <tr key={l.id} className="hover:bg-slate-50 align-top">
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-slate-900">
                          {l.nomorMadrasah || l.noSurat}
                        </div>
                        {l.nomorMadrasah && (
                          <div className="text-[10px] font-mono text-slate-500">{l.noSurat}</div>
                        )}
                        <div className="text-[11px] text-slate-500">{l.tanggal}</div>
                        <div className="text-[11px] font-mono text-teal-700 mt-0.5">{l.noSuratAsli}</div>
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{l.pengirim}</td>
                      <td className="py-3 px-4">
                        <div className="text-slate-800 mb-1.5">{l.perihal}</div>
                        <button
                          type="button"
                          onClick={() => onPreviewDoc(l)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-[11px] font-semibold cursor-pointer"
                        >
                          <Eye className="w-3 h-3" />
                          Lihat Dokumen
                        </button>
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
                              {formatDisplayRoleOrName(l.keputusanOleh)}: {l.keputusanCatatan || l.keputusanStatus}
                            </div>
                          )
                        )}
                        {canDispose && !isSelesai && !readyForDisposition && (
                          <div className="text-[11px] text-amber-700 mt-1 font-medium">
                            Menunggu ACC / tindak lanjut Admin PTSP sebelum dapat didisposisikan.
                          </div>
                        )}
                        {l.lembarDisposisi && (
                          <div className="inline-flex items-center gap-1 px-2 py-0.5 mt-1.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            Lembar Disposisi Tersimpan
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <div className="flex flex-col gap-1.5 items-center min-w-[140px]">
                          {canDispose ? (
                            <button
                              type="button"
                              disabled={isSelesai || !readyForDisposition}
                              onClick={() => onOpenTindakLanjut(l)}
                              className="inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 disabled:text-slate-600 text-white rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer disabled:cursor-not-allowed w-full"
                            >
                              <Gavel className="w-3 h-3" />
                              {isSelesai
                                ? 'Selesai'
                                : !readyForDisposition
                                  ? 'Menunggu ACC Admin'
                                  : 'Tindak Lanjut'}
                            </button>
                          ) : (
                            <span className="inline-flex items-center justify-center px-3 py-1 bg-slate-100 text-slate-600 border border-slate-200 rounded-lg text-[10px] font-bold whitespace-nowrap w-full">
                              Hanya Lihat
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenRiwayat(l)}
                            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer w-full"
                          >
                            <History className="w-3 h-3" />
                            Riwayat Disposisi
                          </button>
                          <button
                            type="button"
                            onClick={() => onPrintDisposisi(l)}
                            className={`inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer w-full ${
                              l.lembarDisposisi
                                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                : 'bg-slate-900 hover:bg-slate-800 text-white'
                            }`}
                          >
                            <Printer className="w-3 h-3" />
                            {l.lembarDisposisi ? 'Lihat Lembar Disposisi' : 'Lembar Disposisi'}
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
