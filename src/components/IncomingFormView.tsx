import React, { useRef, useState } from 'react';
import {
  BookOpen,
  CalendarRange,
  CheckCircle2,
  Clock,
  CloudUpload,
  FileText,
  FlaskConical,
  Loader2,
  Send,
  Trophy,
  Wallet,
  X,
} from 'lucide-react';
import { FIELD_LIMITS, MAX_UPLOAD_BYTES, UPLOAD_FORMAT_GUIDE } from '../types';
import { createIncomingLetter } from '../lib/dataService';
import { prepareUploadFileData } from '../lib/documentExport';
import { formatIsoDateIndo, getTanggalHariIniIndo, truncate } from '../lib/letterLogic';

interface Props {
  onBack: () => void;
  onSuccess: (title: string, kode: string, wa: string, subtitle: string) => void;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

export function IncomingFormView({ onBack, onSuccess, onToast }: Props) {
  const [pengirim, setPengirim] = useState('');
  const [instansi, setInstansi] = useState('');
  const [kontak, setKontak] = useState('');
  const [noSuratAsli, setNoSuratAsli] = useState('');
  const [isLomba, setIsLomba] = useState(false);
  const [tglMulaiDaftar, setTglMulaiDaftar] = useState('');
  const [batasPendaftaran, setBatasPendaftaran] = useState('');
  const [perihal, setPerihal] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideTab, setGuideTab] = useState<'umum' | 'penelitian'>('umum');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleKontakKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const allowedKeys = [
      'Backspace',
      'Delete',
      'Tab',
      'Enter',
      'Escape',
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Home',
      'End',
    ];
    if (allowedKeys.includes(e.key)) return;
    if (!/^\d$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleKontakChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, FIELD_LIMITS.kontak);
    setKontak(digitsOnly);
  };

  const handleLombaToggle = (checked: boolean) => {
    setIsLomba(checked);
    if (!checked) {
      setTglMulaiDaftar('');
      setBatasPendaftaran('');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] || null;
    if (!selected) {
      setFile(null);
      setFileError('');
      return;
    }
    if (selected.size > MAX_UPLOAD_BYTES) {
      setFile(null);
      setFileError('Ukuran file melebihi batas maksimal 1 MB.');
      onToast(`Ukuran file melebihi batas maksimal 1 MB! ${UPLOAD_FORMAT_GUIDE}`, 'error');
      e.target.value = '';
      return;
    }
    setFile(selected);
    setFileError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanKontak = kontak.replace(/\D/g, '');
    if (
      !pengirim.trim() ||
      !instansi.trim() ||
      !cleanKontak ||
      !noSuratAsli.trim() ||
      !perihal.trim()
    ) {
      onToast('Mohon lengkapi semua kolom wajib.', 'warning');
      return;
    }
    if (!/^\d+$/.test(cleanKontak) || cleanKontak.length < 6) {
      onToast('Nomor WhatsApp wajib berupa angka saja (minimal 6 digit).', 'warning');
      return;
    }
    if (isLomba) {
      if (!tglMulaiDaftar || !batasPendaftaran) {
        onToast('Mohon lengkapi Tanggal Pendaftaran sampai Akhir Tanggal Lomba.', 'warning');
        return;
      }
      if (tglMulaiDaftar > batasPendaftaran) {
        onToast('Tanggal akhir lomba tidak boleh lebih awal dari tanggal mulai pendaftaran.', 'warning');
        return;
      }
    }
    if (!file) {
      onToast('Silakan unggah dokumen surat (PDF / JPG / PNG).', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const prepared = await prepareUploadFileData(file);
      const now = new Date();
      const tglNow = getTanggalHariIniIndo(now);
      const id = `SM-${now.getTime()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

      const jadwalLabel =
        isLomba && tglMulaiDaftar && batasPendaftaran
          ? `Pendaftaran s.d. Akhir Lomba: ${formatIsoDateIndo(tglMulaiDaftar)} s.d. ${formatIsoDateIndo(batasPendaftaran)}`
          : '';
      const finalPerihal = jadwalLabel
        ? truncate(`${perihal.trim()} (${jadwalLabel})`, FIELD_LIMITS.perihal)
        : perihal.trim();

      const noReg = await createIncomingLetter(
        {
          id,
          noSurat: '',
          noSuratAsli: noSuratAsli.trim(),
          tanggal: tglNow,
          timestamp: now.getTime(),
          pengirim: pengirim.trim(),
          instansi: instansi.trim(),
          kontak: cleanKontak,
          perihal: finalPerihal,
          kategoriSurat: isLomba ? 'Undangan/Proposal Lomba' : '',
          kategoriSuratLainnya: '',
          bidangLomba: '',
          bidangLombaLainnya: '',
          tingkatLomba: '',
          batasPendaftaran: isLomba ? batasPendaftaran : '',
          fileName: prepared.fileName,
          fileType: prepared.fileType,
          fileData: prepared.fileData,
          tujuan: 'Admin TU',
          status: 'Menunggu Verifikasi',
          keputusanStatus: 'NONE',
          keputusanOleh: '',
          keputusanTanggal: '',
          keputusanCatatan: '',
          balasanAdminOleh: '',
          balasanAdminPesan: '',
          balasanAdminTanggal: '',
          riwayat: [
            {
              oleh: 'Pemohon',
              aksi: 'Surat Masuk Dikirim',
              ke: 'Admin TU',
              catatan: jadwalLabel
                ? truncate(`Dokumen berhasil diterima sistem. ${jadwalLabel}.`, FIELD_LIMITS.catatan)
                : 'Dokumen berhasil diterima sistem.',
              tanggal: tglNow,
            },
          ],
        },
        { serviceCode: 'MSK', date: now }
      );

      setPengirim('');
      setInstansi('');
      setKontak('');
      setNoSuratAsli('');
      setIsLomba(false);
      setTglMulaiDaftar('');
      setBatasPendaftaran('');
      setPerihal('');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';

      onSuccess(
        'Surat Masuk Berhasil Dikirim',
        noReg,
        cleanKontak,
        'Dokumen Anda telah masuk ke antrean Admin TU'
      );
    } catch (err) {
      console.error(err);
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal mengirim surat masuk. Pastikan file valid dan koneksi stabil.';
      onToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-full bg-slate-50/70 py-7 px-4 sm:px-6 view-enter">
      <div className="max-w-4xl mx-auto rounded-2xl shadow-sm border border-slate-200/90 overflow-hidden">
        <div className="bg-gradient-to-br from-emerald-950 via-teal-900 to-emerald-800 p-6 sm:p-8 text-white">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-lime-200 mb-1.5">
                Layanan Surat Masuk Digital · MAN 2 Kota Makassar
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Kirim Surat</h1>
              <p className="text-xs sm:text-sm text-emerald-100/85 mt-1.5">
                Lengkapi identitas pengirim dan unggah file surat resmi (PDF, JPG, atau PNG maksimal 1 MB).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              className="self-start sm:self-center inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-lime-300 hover:bg-lime-200 text-emerald-950 text-xs sm:text-sm font-bold shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>Persyaratan &amp; Prosedur</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="bg-white p-6 sm:p-8 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sm-pengirim" className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Pengirim <span className="text-rose-600">*</span>
              </label>
              <input
                id="sm-pengirim"
                type="text"
                required
                maxLength={FIELD_LIMITS.pengirim}
                value={pengirim}
                onChange={(e) => setPengirim(e.target.value)}
                placeholder="Cth: Ahmad Fauzi"
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>
            <div>
              <label htmlFor="sm-instansi" className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Asal Instansi / Lembaga <span className="text-rose-600">*</span>
              </label>
              <input
                id="sm-instansi"
                type="text"
                required
                maxLength={FIELD_LIMITS.instansi}
                value={instansi}
                onChange={(e) => setInstansi(e.target.value)}
                placeholder="Cth: Kemenag Kota Makassar / BEM UNHAS"
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sm-kontak" className="block text-xs font-bold text-slate-700 mb-1.5">
                Nomor WhatsApp Aktif <span className="text-rose-600">*</span>
              </label>
              <input
                id="sm-kontak"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                autoComplete="tel-national"
                required
                maxLength={FIELD_LIMITS.kontak}
                value={kontak}
                onKeyDown={handleKontakKeyDown}
                onChange={handleKontakChange}
                placeholder="Cth: 081234567890"
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
              />
              <p className="text-[11px] text-slate-500 mt-1">Wajib angka saja (tanpa huruf atau simbol).</p>
            </div>
            <div>
              <label htmlFor="sm-no-asli" className="block text-xs font-bold text-slate-700 mb-1.5">
                Nomor Surat Asli <span className="text-rose-600">*</span>
              </label>
              <input
                id="sm-no-asli"
                type="text"
                required
                maxLength={FIELD_LIMITS.noSuratAsli}
                value={noSuratAsli}
                onChange={(e) => setNoSuratAsli(e.target.value)}
                placeholder="Cth: B-123/Kk.21.12/PP.00/12/2026"
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
              />
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
            <label
              htmlFor="sm-is-lomba"
              className="flex items-center gap-2.5 cursor-pointer select-none"
            >
              <input
                id="sm-is-lomba"
                type="checkbox"
                checked={isLomba}
                onChange={(e) => handleLombaToggle(e.target.checked)}
                className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
              />
              <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="text-xs font-bold text-slate-800">
                Centang jika merupakan surat undangan/proposal lomba
              </span>
            </label>

            {isLomba && (
              <div className="pt-2 border-t border-amber-200/80 space-y-3">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-900">
                  <CalendarRange className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Periode Pendaftaran sampai Akhir Tanggal Lomba</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="sm-mulai-daftar" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Tanggal Mulai Pendaftaran <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="sm-mulai-daftar"
                      type="date"
                      required={isLomba}
                      value={tglMulaiDaftar}
                      max={batasPendaftaran || undefined}
                      onChange={(e) => setTglMulaiDaftar(e.target.value)}
                      className="w-full px-4 py-2.5 field-input rounded-xl text-sm bg-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="sm-akhir-lomba" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Akhir Tanggal Lomba <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="sm-akhir-lomba"
                      type="date"
                      required={isLomba}
                      value={batasPendaftaran}
                      min={tglMulaiDaftar || undefined}
                      onChange={(e) => setBatasPendaftaran(e.target.value)}
                      className="w-full px-4 py-2.5 field-input rounded-xl text-sm bg-white"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="sm-perihal" className="block text-xs font-bold text-slate-700 mb-1.5">
              Perihal / Isi Ringkas Surat <span className="text-rose-600">*</span>
            </label>
            <textarea
              id="sm-perihal"
              rows={3}
              required
              maxLength={FIELD_LIMITS.perihal}
              value={perihal}
              onChange={(e) => setPerihal(e.target.value)}
              placeholder="Tuliskan perihal surat masuk..."
              className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
            />
          </div>

          <div>
            <label htmlFor="sm-file" className="block text-xs font-bold text-slate-700 mb-1.5">
              Unggah Dokumen Surat (PDF / JPG / PNG) <span className="text-rose-600">*</span>
            </label>
            <label
              htmlFor="sm-file"
              className="flex flex-col items-center justify-center w-full p-6 border-2 border-dashed border-emerald-300 rounded-2xl bg-emerald-50/40 hover:bg-emerald-50 cursor-pointer transition-colors"
            >
              <CloudUpload className="w-8 h-8 text-emerald-700 mb-2" />
              <span className={`text-xs font-bold text-center ${fileError ? 'text-rose-700' : 'text-slate-800'}`}>
                {file
                  ? `${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`
                  : fileError || 'Klik untuk memilih file dokumen surat'}
              </span>
              <span className="text-[11px] text-slate-500 mt-1">
                Format PDF / JPG / PNG · Maksimal 1 MB
              </span>
              <span className="text-[11px] text-amber-800 font-medium text-center mt-1 max-w-md leading-snug">
                {UPLOAD_FORMAT_GUIDE}
              </span>
              <input
                ref={fileInputRef}
                id="sm-file"
                type="file"
                accept=".pdf,image/*"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2 text-sm cursor-pointer"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {submitting ? 'Mengirim...' : 'Kirim Surat/Proposal'}
            </button>
            <button
              type="button"
              onClick={onBack}
              className="px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors text-sm cursor-pointer"
            >
              Kembali
            </button>
          </div>
        </form>
      </div>

      {guideOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setGuideOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="guide-modal-title"
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-br from-emerald-950 via-teal-900 to-emerald-800 px-5 sm:px-6 py-4 text-white flex items-start justify-between gap-3 shrink-0">
              <div>
                <p className="text-[11px] font-semibold text-lime-200">
                  Panduan Pengguna Layanan · MAN 2 Kota Makassar
                </p>
                <h2 id="guide-modal-title" className="text-lg font-extrabold tracking-tight mt-0.5">
                  Persyaratan &amp; Prosedur Surat Masuk
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Tutup panduan"
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 sm:px-6 pt-4 pb-3 border-b border-slate-200 bg-slate-50/70 shrink-0">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setGuideTab('umum')}
                  className={`flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                    guideTab === 'umum'
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <FileText className="w-4 h-4 shrink-0" />
                  <span>A. Surat Masuk Umum</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGuideTab('penelitian')}
                  className={`flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                    guideTab === 'penelitian'
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <FlaskConical className="w-4 h-4 shrink-0" />
                  <span>B. Permohonan Penelitian</span>
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-sm text-slate-700">
              {guideTab === 'umum' ? (
                <>
                  <div className="space-y-2.5">
                    <h3 className="text-sm font-extrabold text-emerald-950">Persyaratan</h3>
                    <ul className="space-y-2">
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                        <span>
                          Dokumen surat resmi yang sah (berkop, bernomor, bertanggal, bertandatangan, dan berstempel) beserta lampiran jika ada.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                        <span>
                          Nomor WhatsApp aktif pemohon untuk konfirmasi tindak lanjut dan pelacakan status.
                        </span>
                      </li>
                    </ul>
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="text-sm font-extrabold text-emerald-950">Prosedur</h3>
                    <ol className="space-y-2.5">
                      <li className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold flex items-center justify-center shrink-0">
                          1
                        </span>
                        <span className="pt-0.5">
                          Pemohon menyerahkan dokumen surat ke petugas PTSP (atau mengunggah salinan PDF melalui E-PTSP).
                        </span>
                      </li>
                      <li className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold flex items-center justify-center shrink-0">
                          2
                        </span>
                        <span className="pt-0.5">
                          Petugas PTSP memproses surat untuk di disposisi oleh pimpinan.
                        </span>
                      </li>
                      <li className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold flex items-center justify-center shrink-0">
                          3
                        </span>
                        <span className="pt-0.5">
                          Pemohon dapat melacak progres surat secara mandiri menggunakan 4 angka terakhir nomor WhatsApp yang terdaftar, serta mengunduh langsung dokumen surat persetujuan.
                        </span>
                      </li>
                    </ol>
                  </div>

                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5">
                    <h3 className="text-sm font-extrabold text-emerald-950">
                      Estimasi Waktu &amp; Biaya
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                      <div className="flex items-center gap-2.5 bg-white border border-emerald-100 rounded-lg px-3 py-2.5">
                        <Clock className="w-4 h-4 text-emerald-700 shrink-0" />
                        <div>
                          <div className="text-[11px] font-semibold text-slate-500">Waktu</div>
                          <div className="font-bold text-slate-900">1 hari kerja.</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 bg-white border border-emerald-100 rounded-lg px-3 py-2.5">
                        <Wallet className="w-4 h-4 text-emerald-700 shrink-0" />
                        <div>
                          <div className="text-[11px] font-semibold text-slate-500">Biaya</div>
                          <div className="font-bold text-slate-900">Gratis (Rp0,-).</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-2.5">
                    <h3 className="text-sm font-extrabold text-emerald-950">Persyaratan</h3>
                    <ul className="space-y-2">
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                        <span>
                          <strong>Jenjang D-3 / S-1:</strong> Surat Permohonan Penelitian dan Proposal dari Fakultas atau lembaga terkait.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                        <span>
                          <strong>Jenjang S-2 / S-3:</strong> Surat Permohonan Penelitian dan Proposal dari Fakultas/lembaga terkait, ditambah Surat Rekomendasi Penelitian dari Kepala Kantor Kementerian Agama Kota Makassar.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                        <span>
                          Nomor WhatsApp aktif pemohon untuk konfirmasi dan pelacakan layanan.
                        </span>
                      </li>
                    </ul>
                  </div>

                  <div className="space-y-2.5">
                    <h3 className="text-sm font-extrabold text-emerald-950">Prosedur</h3>
                    <ol className="space-y-2.5">
                      <li className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold flex items-center justify-center shrink-0">
                          1
                        </span>
                        <span className="pt-0.5">
                          Calon peneliti menyerahkan berkas ke PTSP MAN 2 Kota Makassar dan mengisi formulir pengajuan dengan memindai Kode QR (QR Code) yang tersedia.
                        </span>
                      </li>
                      <li className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold flex items-center justify-center shrink-0">
                          2
                        </span>
                        <span className="pt-0.5">
                          Petugas PTSP memproses surat untuk di disposisi oleh pimpinan.
                        </span>
                      </li>
                      <li className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold flex items-center justify-center shrink-0">
                          3
                        </span>
                        <span className="pt-0.5">
                          Pemohon dapat memantau status pengajuan menggunakan 4 angka terakhir nomor WhatsApp, lalu mengunduh langsung (atau mengambil) Surat Rekomendasi Penelitian setelah diterbitkan.
                        </span>
                      </li>
                      <li className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold flex items-center justify-center shrink-0">
                          4
                        </span>
                        <span className="pt-0.5">
                          Peneliti melaksanakan penelitian sesuai jadwal yang ditentukan, menyesuaikan agenda madrasah tanpa mengganggu KBM, serta wajib mengenakan Kartu Tanda Pengunjung dari Front Office PTSP.
                        </span>
                      </li>
                    </ol>
                  </div>

                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5">
                    <h3 className="text-sm font-extrabold text-emerald-950">
                      Estimasi Waktu &amp; Biaya
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                      <div className="flex items-center gap-2.5 bg-white border border-emerald-100 rounded-lg px-3 py-2.5">
                        <Clock className="w-4 h-4 text-emerald-700 shrink-0" />
                        <div>
                          <div className="text-[11px] font-semibold text-slate-500">Waktu</div>
                          <div className="font-bold text-slate-900">1 hari kerja setelah berkas lengkap.</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5 bg-white border border-emerald-100 rounded-lg px-3 py-2.5">
                        <Wallet className="w-4 h-4 text-emerald-700 shrink-0" />
                        <div>
                          <div className="text-[11px] font-semibold text-slate-500">Biaya</div>
                          <div className="font-bold text-slate-900">Gratis (Rp0,-).</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="px-5 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                className="px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer"
              >
                Mengerti &amp; Lanjut Isi Form
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

