import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Loader2,
  Send,
  Trophy,
} from 'lucide-react';
import {
  GURU_TINDAK_LANJUT_OPTIONS,
  GuruStatus,
  LetterShare,
  LetterShareFile,
} from '../types';
import {
  fetchLetterShareByToken,
  fetchLetterShareFileByToken,
  submitTeacherConfirmation,
} from '../lib/dataService';
import { downloadDataUrl } from '../lib/documentExport';
import {
  formatIsoDateIndo,
  getBidangLombaDisplay,
  getDeadlineBadgeInfo,
  getKategoriSuratDisplay,
  getTanggalJamSekarangIndo,
} from '../lib/letterLogic';
import { PdfCanvasViewer } from './PdfCanvasViewer';

interface Props {
  token: string;
}

export function TeacherShareView({ token }: Props) {
  const [share, setShare] = useState<LetterShare | null>(null);
  const [filePayload, setFilePayload] = useState<LetterShareFile | null>(null);
  const [loading, setLoading] = useState(true);
  const [fileLoading, setFileLoading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [error, setError] = useState('');

  const [selectedStatus, setSelectedStatus] = useState<Exclude<GuruStatus, '' | 'Diterima'>>('Siap Menyiapkan Peserta');
  const [alasan, setAlasan] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchLetterShareByToken(token)
      .then((data) => {
        if (!active) return;
        if (!data) {
          setError('Tautan surat tidak ditemukan atau sudah tidak berlaku.');
        } else {
          setShare(data);
          if (
            data.guruStatus === 'Siap Menyiapkan Peserta' ||
            data.guruStatus === 'Sedang Koordinasi' ||
            data.guruStatus === 'Tidak Dapat Mengikuti'
          ) {
            setSelectedStatus(data.guruStatus);
          }
          if (data.guruAlasan) setAlasan(data.guruAlasan);
        }
      })
      .catch(() => {
        if (active) setError('Gagal memuat detail surat. Periksa koneksi internet Anda.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const ensureFileLoaded = async (): Promise<LetterShareFile | null> => {
    if (filePayload) return filePayload;
    setFileLoading(true);
    try {
      const f = await fetchLetterShareFileByToken(token);
      setFilePayload(f);
      return f;
    } catch {
      setError('Gagal memuat lampiran file surat.');
      return null;
    } finally {
      setFileLoading(false);
    }
  };

  const handleOpenPreview = async () => {
    const f = await ensureFileLoaded();
    if (f?.fileData) {
      setShowPreview(true);
    }
  };

  const handleDownloadFile = async () => {
    const f = await ensureFileLoaded();
    if (f?.fileData) {
      downloadDataUrl(f.fileName || share?.fileName || 'lampiran-surat', f.fileData, f.fileType);
    }
  };

  const handleConfirmReceived = async () => {
    if (!share) return;
    setSubmitting(true);
    setFeedback('');
    try {
      const waktu = getTanggalJamSekarangIndo();
      await submitTeacherConfirmation(token, {
        guruStatus: 'Diterima',
        guruAlasan: '',
        guruKonfirmasiAt: waktu,
      });
      setShare((prev) =>
        prev ? { ...prev, guruStatus: 'Diterima', guruAlasan: '', guruKonfirmasiAt: waktu } : prev
      );
      setFeedback('Terima kasih! Konfirmasi penerimaan surat berhasil tercatat di sistem.');
    } catch {
      setError('Gagal menyimpan konfirmasi penerimaan.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!share) return;
    if (selectedStatus === 'Tidak Dapat Mengikuti' && alasan.trim().length < 2) {
      setError('Mohon tuliskan alasan mengapa belum dapat mengikuti lomba/kegiatan ini.');
      return;
    }
    setError('');
    setSubmitting(true);
    setFeedback('');
    try {
      const waktu = getTanggalJamSekarangIndo();
      const savedAlasan = selectedStatus === 'Tidak Dapat Mengikuti' ? alasan.trim() : '';
      await submitTeacherConfirmation(token, {
        guruStatus: selectedStatus,
        guruAlasan: savedAlasan,
        guruKonfirmasiAt: waktu,
      });
      setShare((prev) =>
        prev
          ? {
              ...prev,
              guruStatus: selectedStatus,
              guruAlasan: savedAlasan,
              guruKonfirmasiAt: waktu,
            }
          : prev
      );
      setFeedback(`Status tindak lanjut berhasil diperbarui menjadi "${selectedStatus}".`);
    } catch {
      setError('Gagal menyimpan status tindak lanjut. Pastikan alasan sudah diisi jika tidak dapat mengikuti.');
    } finally {
      setSubmitting(false);
    }
  };

  const isPdf = Boolean(
    filePayload?.fileType?.toLowerCase().includes('pdf') ||
      share?.fileName?.toLowerCase().endsWith('.pdf')
  );
  const isImage = Boolean(
    filePayload?.fileType?.toLowerCase().startsWith('image/') ||
      /\.(jpe?g|png|webp|gif)$/i.test(share?.fileName || '')
  );

  const deadlineInfo = share?.batasPendaftaran ? getDeadlineBadgeInfo(share.batasPendaftaran) : null;
  const kategoriDisplay = getKategoriSuratDisplay(share);
  const bidangDisplay = getBidangLombaDisplay(share);

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-3 sm:px-6">
      <div className="max-w-2xl mx-auto space-y-4">
        {/* Header Card */}
        <div className="rounded-3xl bg-gradient-to-br from-emerald-950 via-teal-900 to-emerald-800 text-white p-5 sm:p-7 shadow-lg">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-white p-1 shrink-0">
              <img
                src="/assets/aistudio/images__1__34cdaa64.jpg"
                alt="Logo MAN 2 Kota Makassar"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <p className="text-[11px] font-semibold text-lime-200 uppercase tracking-wide">
                E-PTSP MAN 2 Kota Makassar
              </p>
              <h1 className="text-lg sm:text-xl font-extrabold leading-tight">
                Akses Disposisi Surat &amp; Konfirmasi Guru
              </h1>
            </div>
          </div>
          <p className="text-xs text-emerald-100/90 leading-relaxed">
            Halaman resmi untuk melihat detail surat, membaca instruksi pimpinan, mengunduh lampiran, dan mengonfirmasi tindak lanjut secara langsung.
          </p>
        </div>

        {loading ? (
          <div className="bg-white rounded-3xl p-10 text-center shadow-sm border border-slate-200">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-600 mx-auto mb-2" />
            <p className="text-sm text-slate-600">Memuat rincian surat...</p>
          </div>
        ) : !share ? (
          <div className="bg-white rounded-3xl p-8 text-center shadow-sm border border-rose-200 space-y-2">
            <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
            <h2 className="text-base font-bold text-slate-900">Dokumen Tidak Tersedia</h2>
            <p className="text-xs text-slate-600">{error || 'Tautan tidak valid.'}</p>
          </div>
        ) : (
          <>
            {error && (
              <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {feedback && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{feedback}</span>
              </div>
            )}

            {/* Letter Details */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <span className="text-[11px] font-bold text-teal-700 uppercase tracking-wide">
                    {kategoriDisplay || 'Surat Masuk'}
                  </span>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5 leading-snug">
                    {share.perihal}
                  </h2>
                </div>
                {share.guruStatus && (
                  <span
                    className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                      share.guruStatus === 'Tidak Dapat Mengikuti'
                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    }`}
                  >
                    {share.guruStatus === 'Diterima' ? 'Diterima' : share.guruStatus}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[11px] text-slate-500">Nomor Agenda / Surat Asli</div>
                  <div className="font-mono font-bold text-slate-900 mt-0.5">
                    {share.nomorMadrasah || 'Belum Bernomor'}
                  </div>
                  <div className="font-mono text-[11px] text-slate-600">{share.noSuratAsli || '-'}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[11px] text-slate-500">Instansi Penyelenggara</div>
                  <div className="font-bold text-slate-900 mt-0.5">{share.instansi || share.pengirim}</div>
                  <div className="text-[11px] text-slate-600">Kontak: {share.pengirim} ({share.kontak})</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[11px] text-slate-500">Kepada Yth.</div>
                  <div className="font-bold text-teal-800 mt-0.5">{share.tujuan}</div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-[11px] text-slate-500">Tanggal Surat Masuk</div>
                  <div className="font-bold text-slate-900 mt-0.5">{share.tanggal}</div>
                </div>
              </div>

              {(bidangDisplay || share.tingkatLomba || share.batasPendaftaran) && (
                <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2 text-xs">
                  <div className="flex items-center gap-1.5 font-extrabold text-amber-900">
                    <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Informasi Lomba</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <span className="text-slate-600">Bidang Lomba: </span>
                      <strong className="text-slate-900">{bidangDisplay || '-'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-600">Tingkat Lomba: </span>
                      <strong className="text-slate-900">{share.tingkatLomba || '-'}</strong>
                    </div>
                  </div>
                  {share.batasPendaftaran && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <Calendar className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                      <span className="text-slate-700">
                        Batas Pendaftaran: <strong>{formatIsoDateIndo(share.batasPendaftaran)}</strong>
                      </span>
                      {deadlineInfo?.label && (
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            deadlineInfo.isUrgent
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {deadlineInfo.label}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Disposition Note */}
              <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-1 text-xs">
                <div className="font-extrabold text-indigo-950">Catatan Disposisi Pimpinan / Waka Humas</div>
                <p className="text-slate-800 leading-relaxed">
                  {share.disposisiCatatan || 'Mohon ditindaklanjuti sesuai arahan pimpinan.'}
                </p>
                <div className="text-[11px] text-indigo-800 pt-1">
                  Oleh: <strong>{share.disposisiOleh || 'Pimpinan'}</strong>
                  {share.disposisiWaktu ? ` · ${share.disposisiWaktu}` : ''}
                </div>
              </div>

              {/* Attachment Actions */}
              <div className="pt-1 flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  disabled={fileLoading}
                  onClick={handleOpenPreview}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  {fileLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
                  Lihat/Unduh File Surat (PDF/Gambar)
                </button>
                <button
                  type="button"
                  disabled={fileLoading}
                  onClick={handleDownloadFile}
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Unduh File
                </button>
              </div>

              {showPreview && filePayload?.fileData && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700 truncate flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      {filePayload.fileName}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowPreview(false)}
                      className="text-slate-500 hover:text-slate-800 font-semibold cursor-pointer"
                    >
                      Tutup Pratinjau
                    </button>
                  </div>
                  {isPdf ? (
                    <PdfCanvasViewer fileData={filePayload.fileData} />
                  ) : isImage ? (
                    <img
                      src={filePayload.fileData}
                      alt={filePayload.fileName}
                      referrerPolicy="no-referrer"
                      className="max-h-[65vh] mx-auto rounded-xl border border-slate-200 bg-white"
                    />
                  ) : (
                    <p className="text-xs text-slate-600 text-center py-6">
                      Pratinjau tidak tersedia untuk format ini. Gunakan tombol Unduh File.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Confirmation & Follow-up Form */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  Konfirmasi &amp; Tindak Lanjut Guru
                </h3>
                {share.guruKonfirmasiAt && (
                  <span className="text-[11px] text-slate-500">
                    Diperbarui: {share.guruKonfirmasiAt}
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={submitting || share.guruStatus === 'Diterima'}
                onClick={handleConfirmReceived}
                className={`w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-bold transition-colors cursor-pointer disabled:cursor-default ${
                  share.guruStatus
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-teal-600 hover:bg-teal-700 text-white'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                {share.guruStatus ? 'Surat Sudah Dikonfirmasi Diterima' : 'Konfirmasi Diterima'}
              </button>

              <form onSubmit={handleSubmitFollowUp} className="space-y-3 pt-2 border-t border-slate-100">
                <label className="block text-xs font-bold text-slate-700">
                  Pilih Status Tindak Lanjut Lomba / Kegiatan
                </label>
                <div className="space-y-2">
                  {GURU_TINDAK_LANJUT_OPTIONS.map((opt) => (
                    <label
                      key={opt}
                      className={`flex items-center gap-2.5 p-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                        selectedStatus === opt
                          ? opt === 'Tidak Dapat Mengikuti'
                            ? 'bg-rose-50 border-rose-300 text-rose-900'
                            : 'bg-emerald-50 border-emerald-300 text-emerald-900'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="guru-status"
                        checked={selectedStatus === opt}
                        onChange={() => {
                          setSelectedStatus(opt);
                          setError('');
                        }}
                        className="accent-emerald-600"
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>

                {selectedStatus === 'Tidak Dapat Mengikuti' && (
                  <div>
                    <label htmlFor="guru-alasan" className="block text-xs font-bold text-rose-800 mb-1.5">
                      Alasan Tidak Dapat Mengikuti <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      id="guru-alasan"
                      rows={3}
                      required
                      maxLength={500}
                      value={alasan}
                      onChange={(e) => setAlasan(e.target.value)}
                      placeholder="Tuliskan alasan singkat (mis. jadwal bentrok, murid belum siap, dll.)..."
                      className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  Simpan Status Tindak Lanjut
                </button>
              </form>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
