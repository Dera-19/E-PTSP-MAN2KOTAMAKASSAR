import React, { useRef, useState } from 'react';
import { BadgeCheck, CloudUpload, Loader2, Send } from 'lucide-react';
import { FIELD_LIMITS, MAX_UPLOAD_BYTES } from '../types';
import { createLetterRequest } from '../lib/dataService';
import { readFileAsDataURL } from '../lib/documentExport';
import {
  composeTtl,
  generatePublicRegCode,
  getKodeBulanTahunSekarang,
  getTanggalHariIniIndo,
} from '../lib/letterLogic';

interface Props {
  onBack: () => void;
  onSuccess: (title: string, kode: string, wa: string, subtitle: string) => void;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

type JenisLegalisasi = '' | 'IJAZAH' | 'RAPOR';

const LEMBAR_OPTIONS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];

export function LegalisirFormView({ onBack, onSuccess, onToast }: Props) {
  const [jenisLegalisasi, setJenisLegalisasi] = useState<JenisLegalisasi>('');
  const [nama, setNama] = useState('');
  const [identitas, setIdentitas] = useState('');
  const [kelasSemester, setKelasSemester] = useState('');
  const [tahunLulus, setTahunLulus] = useState('');
  const [tempatLahir, setTempatLahir] = useState('');
  const [tanggalLahir, setTanggalLahir] = useState('');
  const [jumlahLembar, setJumlahLembar] = useState('3');
  const [keperluan, setKeperluan] = useState('');
  const [kontak, setKontak] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isRapor = jenisLegalisasi === 'RAPOR';
  const docLabel = isRapor ? 'Rapor' : 'Ijazah';

  const handleJenisChange = (value: JenisLegalisasi) => {
    setJenisLegalisasi(value);
    setFile(null);
    setFileError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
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
      setFileError('Ukuran file melebihi batas maksimal 500 KB.');
      onToast(`Ukuran file scan ${docLabel.toLowerCase()} melebihi batas maksimal 500 KB!`, 'error');
      e.target.value = '';
      return;
    }
    setFile(selected);
    setFileError('');
  };

  const resetForm = () => {
    setJenisLegalisasi('');
    setNama('');
    setIdentitas('');
    setKelasSemester('');
    setTahunLulus('');
    setTempatLahir('');
    setTanggalLahir('');
    setJumlahLembar('3');
    setKeperluan('');
    setKontak('');
    setFile(null);
    setFileError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jenisLegalisasi) {
      onToast('Silakan pilih jenis legalisasi terlebih dahulu.', 'warning');
      return;
    }
    if (
      !nama.trim() ||
      !identitas.trim() ||
      (isRapor && !kelasSemester.trim()) ||
      !tahunLulus.trim() ||
      !keperluan.trim() ||
      !kontak.trim()
    ) {
      onToast('Mohon lengkapi semua kolom wajib.', 'warning');
      return;
    }
    if (kontak.trim().length < 6) {
      onToast('Nomor WhatsApp tidak valid (minimal 6 karakter).', 'warning');
      return;
    }
    if (!file) {
      onToast(`Silakan unggah scan ${docLabel.toLowerCase()} asli (PDF / JPG / PNG).`, 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const buktiData = await readFileAsDataURL(file);
      const now = new Date();
      const kodeReg = generatePublicRegCode('LGL', now);
      const tglNow = getTanggalHariIniIndo(now);
      const id = `LG-${now.getTime()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const jenisLabel = isRapor ? 'Legalisasi Rapor' : 'Legalisasi Ijazah';

      await createLetterRequest({
        id,
        kodeReg,
        noUrut: '001',
        kodeKlasifikasi: 'PP.01',
        bulanTahun: getKodeBulanTahunSekarang(now),
        jenis: jenisLabel,
        customTemplateId: '',
        nama: nama.trim(),
        identitas: identitas.trim(),
        namaOrtu: '',
        kelas: isRapor ? kelasSemester.trim() : '',
        tahunAjaran: tahunLulus.trim(),
        ttl: isRapor ? '' : composeTtl(tempatLahir, tanggalLahir),
        instansi: '',
        jenjang: '',
        jenisPpl: '',
        prodi: '',
        noKemenag: '',
        tglKemenag: '',
        siswaRekomendasi: '',
        tglPenelitian: '',
        lombaHariTanggal: '',
        lombaJamMulai: '',
        lombaJamSelesai: '',
        izinHariTanggal: '',
        jamKeluar: '',
        jamKembali: '',
        alamat: '',
        keperluan: `Jumlah: ${jumlahLembar} ${isRapor ? 'rangkap' : 'lembar'} — ${keperluan.trim()}`,
        kontak: kontak.trim(),
        buktiName: file.name,
        buktiType: file.type || 'application/octet-stream',
        buktiData,
        tanggalPengajuan: tglNow,
        tanggalCetak: tglNow,
        timestamp: now.getTime(),
        status: 'Menunggu Diproses',
      });

      const savedWa = kontak.trim();
      const savedIsRapor = isRapor;
      resetForm();
      onSuccess(
        `Permohonan ${jenisLabel} Terkirim`,
        kodeReg,
        savedWa,
        savedIsRapor
          ? 'Pengajuan legalisasi rapor Anda masuk antrean Admin PTSP. Bawa buku rapor asli saat pengambilan.'
          : 'Pengajuan legalisasi ijazah Anda masuk antrean Admin PTSP. Bawa ijazah asli saat pengambilan.'
      );
    } catch (err) {
      console.error(err);
      onToast('Gagal mengirim permohonan legalisasi. Pastikan file valid dan koneksi stabil.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-full bg-beranda-custom py-8 px-4 sm:px-6 view-enter">
      <div className="max-w-3xl mx-auto rounded-3xl shadow-xl border border-white/15 overflow-hidden">
        <div className="bg-gradient-to-br from-emerald-950 via-teal-900 to-emerald-800 p-6 sm:p-8 text-white">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-lime-200 mb-1.5">
            <BadgeCheck className="w-4 h-4 shrink-0" />
            <span>Layanan Alumni &amp; Siswa · MAN 2 Kota Makassar</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Legalisasi Ijazah/Rapor
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/85 mt-1.5">
            Pilih jenis dokumen yang akan dilegalisasi, lengkapi data sesuai kolom, lalu unggah scan dokumen asli.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white p-6 sm:p-8 space-y-5">
          <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80">
            <label htmlFor="lg-jenis" className="block text-xs font-bold text-emerald-950 mb-2">
              Pilih Jenis Legalisasi <span className="text-rose-600">*</span>
            </label>
            <select
              id="lg-jenis"
              required
              value={jenisLegalisasi}
              onChange={(e) => handleJenisChange(e.target.value as JenisLegalisasi)}
              className="w-full px-4 py-2.5 border border-emerald-300 rounded-xl text-sm font-semibold text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="">-- Pilih Jenis Legalisasi --</option>
              <option value="IJAZAH">Legalisasi Ijazah</option>
              <option value="RAPOR">Legalisasi Rapor</option>
            </select>
          </div>

          {!jenisLegalisasi && (
            <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Kolom isian akan tampil otomatis sesuai jenis legalisasi yang Anda pilih di atas.
              </p>
              <button
                type="button"
                onClick={onBack}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors text-xs cursor-pointer shrink-0 self-start sm:self-auto"
              >
                Kembali ke Beranda
              </button>
            </div>
          )}

          {jenisLegalisasi && (
            <>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 px-4 py-3 text-xs text-emerald-950 leading-relaxed">
                <strong>Catatan:</strong> Pengambilan hasil legalisasi dilakukan di loket PTSP MAN 2 Kota Makassar dengan menunjukkan{' '}
                <strong>{isRapor ? 'buku rapor asli' : 'ijazah asli'}</strong> kepada petugas Tata Usaha.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="lg-nama" className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isRapor ? 'Nama Lengkap Siswa / Alumni' : 'Nama Lengkap Alumni'}{' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="lg-nama"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.nama}
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder={isRapor ? 'Sesuai yang tertera di rapor' : 'Sesuai yang tertera di ijazah'}
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="lg-identitas" className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isRapor ? 'NISN' : 'NISN / Nomor Seri Ijazah'}{' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="lg-identitas"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.identitas}
                    value={identitas}
                    onChange={(e) => setIdentitas(e.target.value)}
                    placeholder={isRapor ? 'Cth: 0061234567' : 'Cth: 0061234567 / MA-01...'}
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
                  />
                </div>
              </div>

              {isRapor && (
                <div>
                  <label htmlFor="lg-kelas" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Kelas / Semester yang Dilegalisasi <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="lg-kelas"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.kelas}
                    value={kelasSemester}
                    onChange={(e) => setKelasSemester(e.target.value)}
                    placeholder="Cth: Semester 1–5 / Kelas XII IPA 1"
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="lg-tahun" className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isRapor ? 'Tahun Ajaran / Lulus' : 'Tahun Lulus'}{' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="lg-tahun"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.tahunAjaran}
                    value={tahunLulus}
                    onChange={(e) => setTahunLulus(e.target.value)}
                    placeholder={isRapor ? 'Cth: 2025/2026' : 'Cth: 2024'}
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="lg-lembar" className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isRapor ? 'Jumlah Rangkap' : 'Jumlah Lembar'}{' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  <select
                    id="lg-lembar"
                    value={jumlahLembar}
                    onChange={(e) => setJumlahLembar(e.target.value)}
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm bg-white"
                  >
                    {LEMBAR_OPTIONS.map((n) => (
                      <option key={n} value={n}>
                        {n} {isRapor ? 'Rangkap' : 'Lembar'}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="lg-kontak" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Nomor WhatsApp <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="lg-kontak"
                    type="tel"
                    required
                    maxLength={FIELD_LIMITS.kontak}
                    value={kontak}
                    onChange={(e) => setKontak(e.target.value)}
                    placeholder="Cth: 081234567890"
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
                  />
                </div>
              </div>

              {!isRapor && (
                <div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="lg-tempat-lahir" className="block text-xs font-bold text-slate-700 mb-1.5">
                        Tempat Lahir (Opsional)
                      </label>
                      <input
                        id="lg-tempat-lahir"
                        type="text"
                        maxLength={65}
                        value={tempatLahir}
                        onChange={(e) => setTempatLahir(e.target.value)}
                        placeholder="Cth: Makassar"
                        className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="lg-tanggal-lahir" className="block text-xs font-bold text-slate-700 mb-1.5">
                        Tanggal Lahir (Opsional)
                      </label>
                      <input
                        id="lg-tanggal-lahir"
                        type="date"
                        max={new Date().toISOString().split('T')[0]}
                        value={tanggalLahir}
                        onChange={(e) => setTanggalLahir(e.target.value)}
                        className="w-full px-4 py-2.5 field-input rounded-xl text-sm bg-white"
                      />
                    </div>
                  </div>
                  {(tempatLahir.trim() || tanggalLahir) && (
                    <p className="text-[11px] text-emerald-700 mt-1.5">
                      Format tersimpan: <strong className="font-semibold">{composeTtl(tempatLahir, tanggalLahir)}</strong>
                    </p>
                  )}
                </div>
              )}

              <div>
                <label htmlFor="lg-keperluan" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Keperluan Legalisasi <span className="text-rose-600">*</span>
                </label>
                <textarea
                  id="lg-keperluan"
                  rows={2}
                  required
                  maxLength={900}
                  value={keperluan}
                  onChange={(e) => setKeperluan(e.target.value)}
                  placeholder={
                    isRapor
                      ? 'Cth: Pendaftaran SNBP / beasiswa / pindah sekolah...'
                      : 'Cth: Pendaftaran kuliah / sekolah kedinasan / lamaran kerja...'
                  }
                  className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                />
              </div>

              <div>
                <label htmlFor="lg-file" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Unggah Scan {docLabel} Asli (PDF / JPG / PNG) <span className="text-rose-600">*</span>
                </label>
                <label
                  htmlFor="lg-file"
                  className="flex flex-col items-center justify-center w-full p-6 border-2 border-dashed border-emerald-300 rounded-2xl bg-emerald-50/40 hover:bg-emerald-50 cursor-pointer transition-colors"
                >
                  <CloudUpload className="w-8 h-8 text-emerald-700 mb-2" />
                  <span className={`text-xs font-bold text-center ${fileError ? 'text-rose-700' : 'text-slate-800'}`}>
                    {file
                      ? `${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`
                      : fileError || `Klik untuk memilih scan ${docLabel.toLowerCase()} asli`}
                  </span>
                  <span className="text-[11px] text-slate-500 mt-1">
                    Format PDF / JPG / PNG · Maksimal 500 KB
                  </span>
                  <input
                    ref={fileInputRef}
                    id="lg-file"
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
                  {submitting ? 'Mengirim...' : `Ajukan Legalisasi ${docLabel}`}
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors text-sm cursor-pointer"
                >
                  Kembali
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
