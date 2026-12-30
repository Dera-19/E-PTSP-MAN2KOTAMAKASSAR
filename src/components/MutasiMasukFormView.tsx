import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FolderOpen,
  Loader2,
  Send,
  UserRound,
} from 'lucide-react';
import {
  FIELD_LIMITS,
  KELAS_TUJUAN_MUTASI_OPTIONS,
  MUTASI_MASUK_KATEGORI,
  MUTASI_MASUK_REQUIREMENTS,
} from '../types';
import { createIncomingLetter } from '../lib/dataService';
import {
  encodeMutasiMeta,
  getTanggalHariIniIndo,
  validateGoogleDriveUrl,
} from '../lib/letterLogic';

interface Props {
  onBack: () => void;
  onSuccess: (title: string, kode: string, wa: string, subtitle: string) => void;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

export function MutasiMasukFormView({ onBack, onSuccess, onToast }: Props) {
  const [namaMurid, setNamaMurid] = useState('');
  const [kelasTujuan, setKelasTujuan] = useState('');
  const [asalSekolah, setAsalSekolah] = useState('');
  const [alamatLengkap, setAlamatLengkap] = useState('');
  const [namaOrtu, setNamaOrtu] = useState('');
  const [noWa, setNoWa] = useState('');
  const [driveLink, setDriveLink] = useState('');
  const [driveError, setDriveError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const driveCheck = driveLink.trim() ? validateGoogleDriveUrl(driveLink) : null;

  const resetForm = () => {
    setNamaMurid('');
    setKelasTujuan('');
    setAsalSekolah('');
    setAlamatLengkap('');
    setNamaOrtu('');
    setNoWa('');
    setDriveLink('');
    setDriveError('');
  };

  const handleDriveChange = (val: string) => {
    setDriveLink(val);
    if (!val.trim()) {
      setDriveError('');
      return;
    }
    const res = validateGoogleDriveUrl(val);
    setDriveError(res.valid ? '' : res.message || 'Link Google Drive tidak valid.');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (
      !namaMurid.trim() ||
      !kelasTujuan ||
      !asalSekolah.trim() ||
      !alamatLengkap.trim() ||
      !namaOrtu.trim() ||
      !noWa.trim() ||
      !driveLink.trim()
    ) {
      onToast('Mohon lengkapi seluruh kolom formulir pengajuan mutasi masuk.', 'warning');
      return;
    }

    if (namaMurid.trim().length < 2) {
      onToast('Nama Murid minimal 2 karakter.', 'warning');
      return;
    }

    const cleanWaDigits = noWa.replace(/\D/g, '');
    if (cleanWaDigits.length < 9 || cleanWaDigits.length > 16) {
      onToast('Nomor WhatsApp tidak valid. Masukkan 9–16 digit angka (contoh: 0812xxxxxxxx).', 'warning');
      return;
    }

    const validatedDrive = validateGoogleDriveUrl(driveLink);
    if (!validatedDrive.valid) {
      setDriveError(validatedDrive.message || 'Link Google Drive tidak valid.');
      onToast(validatedDrive.message || 'Link Google Drive tidak valid.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const now = new Date();
      const tglNow = getTanggalHariIniIndo(now);
      const id = `MT-${now.getTime()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

      const cleanNama = namaMurid.trim();
      const cleanAsal = asalSekolah.trim();
      const cleanAlamat = alamatLengkap.trim();
      const cleanOrtu = namaOrtu.trim();
      const cleanWa = noWa.trim();

      const kodeReg = await createIncomingLetter(
        {
          id,
          noSurat: '',
          noSuratAsli: 'MUTASI-MASUK',
        tanggal: tglNow,
        timestamp: now.getTime(),
        pengirim: cleanNama,
        instansi: cleanAsal,
        kontak: cleanWa,
        kategoriSurat: MUTASI_MASUK_KATEGORI,
        perihal: `Pengajuan Mutasi Masuk (${kelasTujuan}) - Asal: ${cleanAsal}`,
        fileName: 'Folder Google Drive Persyaratan Mutasi',
        fileType: 'text/uri-list',
        fileData: encodeMutasiMeta({
          driveLink: validatedDrive.normalized,
          kelasTujuan,
          namaOrtu: cleanOrtu,
          alamatPemohon: cleanAlamat,
        }),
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
            catatan: `Pengajuan Mutasi Masuk (${kelasTujuan}) atas nama ${cleanNama} dari ${cleanAsal}.`,
            tanggal: tglNow,
          },
        ],
      }, { serviceCode: 'MTS', date: now });

      resetForm();
      onSuccess(
        'Pengajuan Mutasi Masuk Terkirim',
        kodeReg,
        cleanWa,
        'Pengajuan mutasi masuk Anda telah masuk ke antrean Admin PTSP untuk diverifikasi dan didisposisikan. Simpan nomor resi ini untuk memantau statusnya di menu Lacak Layanan.'
      );
    } catch (err) {
      console.error(err);
      onToast('Gagal mengirim pengajuan mutasi masuk. Pastikan data valid dan koneksi stabil.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-full bg-slate-50/70 py-7 px-4 sm:px-6 view-enter">
      <div className="max-w-4xl mx-auto rounded-2xl shadow-sm border border-slate-200/90 overflow-hidden bg-white">
        {/* Header */}
        <div className="bg-gradient-to-br from-emerald-950 via-teal-900 to-emerald-800 p-6 sm:p-8 text-white">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-lime-200 mb-1.5">
            <ArrowRightLeft className="w-4 h-4 shrink-0" />
            <span>Layanan Publik · MAN 2 Kota Makassar</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Pengajuan Mutasi Masuk
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/85 mt-1.5">
            Siapkan seluruh berkas persyaratan dalam satu folder Google Drive, lalu lengkapi formulir pengajuan di bawah ini.
          </p>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {/* Kotak Informasi Persyaratan */}
          <section
            aria-labelledby="persyaratan-mutasi-title"
            className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <ClipboardCheck className="w-5 h-5" />
              </div>
              <div>
                <h2
                  id="persyaratan-mutasi-title"
                  className="text-base sm:text-lg font-extrabold text-emerald-950"
                >
                  Persyaratan Berkas Mutasi Masuk
                </h2>
                <p className="text-xs text-emerald-800/80 mt-0.5">
                  Pastikan seluruh dokumen berikut tersedia dengan jelas sebelum mengisi formulir.
                </p>
              </div>
            </div>

            <ol className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {MUTASI_MASUK_REQUIREMENTS.map((item, idx) => (
                <li
                  key={item}
                  className="flex items-center gap-2.5 rounded-xl bg-white border border-emerald-200/80 px-3.5 py-2.5 text-xs sm:text-sm text-slate-800 font-medium"
                >
                  <span className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>

            <div className="rounded-xl bg-amber-50 border border-amber-300/90 p-4 flex items-start gap-3 text-amber-950">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-[13px] leading-relaxed">
                <div className="font-bold text-amber-900 mb-0.5">Catatan Penting</div>
                <p>
                  Seluruh berkas persyaratan di atas wajib digabung/dimasukkan ke dalam satu folder Google Drive. Pastikan pengaturan akses link Google Drive diubah menjadi &lsquo;Siapa saja yang memiliki link (Anyone with the link) - Pelihat (Viewer)&rsquo; agar dapat diperiksa oleh panitia/admin.
                </p>
              </div>
            </div>
          </section>

          {/* Formulir Pengajuan Mutasi Masuk */}
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
              <UserRound className="w-4 h-4 text-emerald-700" />
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                Formulir Pengajuan Mutasi Masuk
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="mt-nama-murid" className="block text-xs font-bold text-slate-800 mb-1.5">
                  Nama Murid <span className="text-rose-600">*</span>
                </label>
                <input
                  id="mt-nama-murid"
                  type="text"
                  required
                  minLength={2}
                  maxLength={FIELD_LIMITS.pengirim}
                  value={namaMurid}
                  onChange={(e) => setNamaMurid(e.target.value)}
                  placeholder="Masukkan nama lengkap murid"
                  className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm"
                />
              </div>

              <div>
                <label htmlFor="mt-kelas-tujuan" className="block text-xs font-bold text-slate-800 mb-1.5">
                  Kelas Tujuan <span className="text-rose-600">*</span>
                </label>
                <select
                  id="mt-kelas-tujuan"
                  required
                  value={kelasTujuan}
                  onChange={(e) => setKelasTujuan(e.target.value)}
                  className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm bg-white"
                >
                  <option value="">-- Pilih Kelas Tujuan --</option>
                  {KELAS_TUJUAN_MUTASI_OPTIONS.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="mt-asal-sekolah" className="block text-xs font-bold text-slate-800 mb-1.5">
                Asal Sekolah <span className="text-rose-600">*</span>
              </label>
              <input
                id="mt-asal-sekolah"
                type="text"
                required
                maxLength={FIELD_LIMITS.instansi}
                value={asalSekolah}
                onChange={(e) => setAsalSekolah(e.target.value)}
                placeholder="Contoh: SMAN 1 / MAN 1 / MA ..."
                className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm"
              />
            </div>

            <div>
              <label htmlFor="mt-alamat" className="block text-xs font-bold text-slate-800 mb-1.5">
                Alamat Lengkap <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="mt-alamat"
                required
                rows={3}
                maxLength={FIELD_LIMITS.alamat}
                value={alamatLengkap}
                onChange={(e) => setAlamatLengkap(e.target.value)}
                placeholder="Jalan, RT/RW, Kelurahan, Kecamatan, Kota/Kabupaten"
                className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm resize-y"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="mt-ortu" className="block text-xs font-bold text-slate-800 mb-1.5">
                  Nama Orang Tua / Wali <span className="text-rose-600">*</span>
                </label>
                <input
                  id="mt-ortu"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.nama}
                  value={namaOrtu}
                  onChange={(e) => setNamaOrtu(e.target.value)}
                  placeholder="Masukkan nama orang tua / wali"
                  className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm"
                />
              </div>

              <div>
                <label htmlFor="mt-wa" className="block text-xs font-bold text-slate-800 mb-1.5">
                  Nomor WhatsApp yang Dapat Dihubungi <span className="text-rose-600">*</span>
                </label>
                <input
                  id="mt-wa"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="tel-national"
                  required
                  maxLength={FIELD_LIMITS.kontak}
                  value={noWa}
                  onKeyDown={(e) => {
                    if (e.ctrlKey || e.metaKey || e.altKey) return;
                    if (
                      ['Backspace', 'Delete', 'Tab', 'Escape', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(
                        e.key
                      )
                    )
                      return;
                    if (!/^\d$/.test(e.key)) e.preventDefault();
                  }}
                  onChange={(e) => setNoWa(e.target.value.replace(/\D/g, '').slice(0, FIELD_LIMITS.kontak))}
                  placeholder="0812xxxxxxxx"
                  className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm font-mono"
                />
                <p className="text-[11px] text-slate-500 mt-1">Wajib angka saja (tanpa huruf atau simbol).</p>
              </div>
            </div>

            <div>
              <label htmlFor="mt-drive" className="block text-xs font-bold text-slate-800 mb-1.5">
                Link Google Drive Berkas Persyaratan <span className="text-rose-600">*</span>
              </label>
              <div className="relative">
                <FolderOpen className="w-4 h-4 text-emerald-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="mt-drive"
                  type="url"
                  required
                  maxLength={FIELD_LIMITS.driveLink}
                  value={driveLink}
                  onChange={(e) => handleDriveChange(e.target.value)}
                  placeholder="https://drive.google.com/drive/folders/..."
                  className={`w-full pl-10 pr-4 py-2.5 field-input rounded-xl text-sm ${
                    driveError ? 'border-rose-400 focus:ring-rose-400' : ''
                  }`}
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1.5">
                Tempelkan tautan folder/file Google Drive yang berisi 7 berkas persyaratan mutasi masuk
              </p>
              {driveError && (
                <p className="text-xs font-semibold text-rose-600 mt-1">{driveError}</p>
              )}
              {driveCheck?.valid && (
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-emerald-700 font-semibold">
                  <span className="inline-flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Tautan Google Drive valid
                  </span>
                  <a
                    href={driveCheck.normalized}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 underline hover:text-emerald-900"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Uji buka tautan
                  </a>
                </div>
              )}
            </div>

            <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={onBack}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors text-xs cursor-pointer"
              >
                Kembali ke Beranda
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 disabled:opacity-60 text-white font-bold rounded-xl shadow-md transition-all text-sm cursor-pointer disabled:cursor-not-allowed"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Mengirim Pengajuan...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    Kirim Pengajuan Mutasi Masuk
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
