import React, { useEffect, useRef, useState } from 'react';
import { BadgeCheck, CloudUpload, FileUp, Info, Loader2, Send, UserRound } from 'lucide-react';
import {
  FIELD_LIMITS,
  LEGALISASI_AKREDITASI_LABEL,
  LEGALISASI_MEKANISME_OPTIONS,
  MAX_UPLOAD_BYTES,
  UPLOAD_FORMAT_GUIDE,
} from '../types';
import { createLetterRequest } from '../lib/dataService';
import { prepareUploadFileData } from '../lib/documentExport';
import {
  composeTtl,
  getKodeBulanTahunSekarang,
  getTanggalHariIniIndo,
  isKurirPengambilan,
} from '../lib/letterLogic';

export type JenisLegalisasi = '' | 'IJAZAH' | 'RAPOR' | 'AKREDITASI';

interface Props {
  initialJenis?: JenisLegalisasi;
  onBack: () => void;
  onSuccess: (title: string, kode: string, wa: string, subtitle: string) => void;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

const RANGKAP_OPTIONS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];

export function LegalisirFormView({ initialJenis = '', onBack, onSuccess, onToast }: Props) {
  const [jenisLegalisasi, setJenisLegalisasi] = useState<JenisLegalisasi>(initialJenis);
  const [nama, setNama] = useState('');
  const [instansi, setInstansi] = useState('');
  const [identitas, setIdentitas] = useState('');
  const [kelasSemester, setKelasSemester] = useState('');
  const [tahunLulus, setTahunLulus] = useState('');
  const [tempatLahir, setTempatLahir] = useState('');
  const [tanggalLahir, setTanggalLahir] = useState('');
  const [jumlahRangkap, setJumlahRangkap] = useState('');
  const [mekanismePengambilan, setMekanismePengambilan] = useState<string>(LEGALISASI_MEKANISME_OPTIONS[0]);
  const [alamatDomisili, setAlamatDomisili] = useState('');
  const [samaDenganDomisili, setSamaDenganDomisili] = useState(false);
  const [alamatPengiriman, setAlamatPengiriman] = useState('');
  const [keperluan, setKeperluan] = useState('');
  const [kontak, setKontak] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setJenisLegalisasi(initialJenis);
    setFile(null);
    setFileError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, [initialJenis]);

  const isRapor = jenisLegalisasi === 'RAPOR';
  const isAkreditasi = jenisLegalisasi === 'AKREDITASI';
  const docLabel = isAkreditasi
    ? 'Sertifikat Akreditasi'
    : isRapor
      ? 'Rapor'
      : 'Ijazah';
  const isKurir = isKurirPengambilan(mekanismePengambilan);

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
      setFileError('Ukuran file melebihi batas maksimal 1 MB.');
      onToast(`Ukuran file scan ${docLabel.toLowerCase()} melebihi batas maksimal 1 MB! ${UPLOAD_FORMAT_GUIDE}`, 'error');
      e.target.value = '';
      return;
    }
    setFile(selected);
    setFileError('');
  };

  const handleMekanismeChange = (val: string) => {
    setMekanismePengambilan(val);
    if (!isKurirPengambilan(val)) {
      setSamaDenganDomisili(false);
      setAlamatPengiriman('');
    }
  };

  const resetForm = () => {
    setJenisLegalisasi(initialJenis);
    setNama('');
    setInstansi('');
    setIdentitas('');
    setKelasSemester('');
    setTahunLulus('');
    setTempatLahir('');
    setTanggalLahir('');
    setJumlahRangkap('');
    setMekanismePengambilan(LEGALISASI_MEKANISME_OPTIONS[0]);
    setAlamatDomisili('');
    setSamaDenganDomisili(false);
    setAlamatPengiriman('');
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
      (!isAkreditasi && !identitas.trim()) ||
      (isRapor && !kelasSemester.trim()) ||
      !tahunLulus.trim() ||
      !keperluan.trim() ||
      !kontak.trim()
    ) {
      onToast('Mohon lengkapi semua kolom wajib.', 'warning');
      return;
    }
    if (!jumlahRangkap) {
      onToast('Silakan pilih jumlah rangkap legalisasi.', 'warning');
      return;
    }
    if (!mekanismePengambilan) {
      onToast('Silakan pilih mekanisme pengambilan berkas.', 'warning');
      return;
    }
    if (!alamatDomisili.trim()) {
      onToast('Silakan isi Alamat Sekarang / Domisili.', 'warning');
      return;
    }
    if (isKurir && !alamatPengiriman.trim()) {
      onToast('Silakan isi Alamat Lengkap Pengiriman untuk opsi kurir/ekspedisi.', 'warning');
      return;
    }
    if (kontak.trim().length < 6) {
      onToast('Nomor WhatsApp tidak valid (minimal 6 karakter).', 'warning');
      return;
    }
    if (!isAkreditasi && !file) {
      onToast(`Silakan unggah scan ${docLabel.toLowerCase()} asli (PDF / JPG / PNG).`, 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const prepared = file ? await prepareUploadFileData(file) : null;
      const buktiData = prepared ? prepared.fileData : '';
      const now = new Date();
      const tglNow = getTanggalHariIniIndo(now);
      const id = `LG-${now.getTime()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const jenisLabel = isAkreditasi
        ? LEGALISASI_AKREDITASI_LABEL
        : isRapor
          ? 'Legalisasi Rapor'
          : 'Legalisasi Ijazah';
      const isDelivery = isKurirPengambilan(mekanismePengambilan);
      const domisiliClean = alamatDomisili.trim();
      const pengirimanClean = alamatPengiriman.trim();
      const needsSeparateDomisili =
        isDelivery && domisiliClean.toLowerCase() !== pengirimanClean.toLowerCase();
      const keperluanText = (
        needsSeparateDomisili
          ? `Jumlah: ${jumlahRangkap} rangkap | Pengambilan: ${mekanismePengambilan} | Domisili: ${domisiliClean} — ${keperluan.trim()}`
          : `Jumlah: ${jumlahRangkap} rangkap | Pengambilan: ${mekanismePengambilan} — ${keperluan.trim()}`
      ).slice(0, FIELD_LIMITS.keperluan);

      const kodeReg = await createLetterRequest(
        {
          id,
          kodeReg: '',
          noUrut: '001',
          kodeKlasifikasi: 'LEGALISASI',
          bulanTahun: getKodeBulanTahunSekarang(now),
          jenis: jenisLabel,
          customTemplateId: '',
          nama: nama.trim(),
          identitas: isAkreditasi ? '' : identitas.trim(),
          namaOrtu: '',
          kelas: isRapor ? kelasSemester.trim() : '',
          tahunAjaran: tahunLulus.trim(),
          ttl: isRapor || isAkreditasi ? '' : composeTtl(tempatLahir, tanggalLahir),
          instansi: isAkreditasi ? instansi.trim() : '',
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
          alamat: isDelivery ? pengirimanClean : domisiliClean,
          keperluan: keperluanText,
          kontak: kontak.trim(),
          buktiName: prepared ? prepared.fileName : '',
          buktiType: prepared ? prepared.fileType : '',
          buktiData,
          jumlahRangkap,
          mekanismePengambilan,
          tanggalPengajuan: tglNow,
          tanggalCetak: tglNow,
          timestamp: now.getTime(),
          status: 'Menunggu Verifikasi',
        },
        { serviceCode: 'LGL', date: now }
      );

      const savedWa = kontak.trim();
      const savedIsRapor = isRapor;
      const savedIsAkreditasi = isAkreditasi;
      resetForm();
      onSuccess(
        `Permohonan ${jenisLabel} Terkirim`,
        kodeReg,
        savedWa,
        isDelivery
          ? `Pengajuan ${jenisLabel.toLowerCase()} Anda masuk antrean Admin PTSP untuk verifikasi. Pengiriman melalui kurir/ekspedisi dan biaya ongkir akan dikonfirmasi via WhatsApp.`
          : savedIsAkreditasi
            ? 'Pengajuan legalisasi sertifikat akreditasi madrasah Anda masuk antrean Admin PTSP. Petugas akan menginformasikan jadwal pengambilan melalui WhatsApp.'
            : savedIsRapor
              ? 'Pengajuan legalisasi rapor Anda masuk antrean Admin PTSP. Bawa buku rapor asli saat verifikasi fisik/pengambilan.'
              : 'Pengajuan legalisasi ijazah Anda masuk antrean Admin PTSP. Bawa ijazah asli saat verifikasi fisik/pengambilan.'
      );
    } catch (err) {
      console.error(err);
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal mengirim permohonan legalisasi. Pastikan file valid dan koneksi stabil.';
      onToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-full bg-slate-50/70 py-7 px-4 sm:px-6 view-enter">
      <div className="max-w-4xl mx-auto rounded-2xl shadow-sm border border-slate-200/90 overflow-hidden">
        <div className="bg-gradient-to-br from-emerald-950 via-teal-900 to-emerald-800 p-6 sm:p-8 text-white">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-lime-200 mb-1.5">
            <BadgeCheck className="w-4 h-4 shrink-0" />
            <span>Layanan Alumni &amp; Siswa · MAN 2 Kota Makassar</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {isAkreditasi ? LEGALISASI_AKREDITASI_LABEL : 'Legalisasi Ijazah / Rapor'}
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/85 mt-1.5">
            {isAkreditasi
              ? 'Ajukan pengesahan salinan Sertifikat Akreditasi MAN 2 Kota Makassar secara daring.'
              : 'Pilih jenis dokumen yang akan dilegalisasi, lengkapi data sesuai kolom, lalu unggah scan dokumen asli.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white p-6 sm:p-8 space-y-5">
          {initialJenis !== 'AKREDITASI' && (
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
          )}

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
                <strong>Catatan:</strong>{' '}
                {isAkreditasi ? (
                  <>
                    Pengambilan hasil legalisasi sertifikat akreditasi madrasah dapat dilakukan di loket PTSP MAN 2 Kota Makassar setelah dikonfirmasi petugas, atau dikirimkan ke alamat melalui kurir/ekspedisi.
                  </>
                ) : (
                  <>
                    Pengambilan hasil legalisasi dapat dilakukan di loket PTSP MAN 2 Kota Makassar dengan menunjukkan{' '}
                    <strong>{isRapor ? 'buku rapor asli' : 'ijazah asli'}</strong>, atau dikirimkan ke alamat melalui konfirmasi WhatsApp.
                  </>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="lg-nama" className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isAkreditasi
                      ? 'Nama Lengkap Pemohon'
                      : isRapor
                        ? 'Nama Lengkap Siswa / Alumni'
                        : 'Nama Lengkap Alumni'}{' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="lg-nama"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.nama}
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder={
                      isAkreditasi
                        ? 'Sesuai KTP / identitas pemohon'
                        : isRapor
                          ? 'Sesuai yang tertera di rapor'
                          : 'Sesuai yang tertera di ijazah'
                    }
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                  />
                </div>
                {isAkreditasi ? (
                  <div>
                    <label htmlFor="lg-instansi" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Asal Instansi / Lembaga / Status Pemohon (Opsional)
                    </label>
                    <input
                      id="lg-instansi"
                      type="text"
                      maxLength={FIELD_LIMITS.instansi}
                      value={instansi}
                      onChange={(e) => setInstansi(e.target.value)}
                      placeholder="Cth: Alumni 2023 / Universitas / Instansi Pemerintah"
                      className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                    />
                  </div>
                ) : (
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
                )}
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="lg-tahun" className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isAkreditasi
                      ? 'Tahun Akreditasi / Masa Berlaku'
                      : isRapor
                        ? 'Tahun Ajaran / Lulus'
                        : 'Tahun Lulus'}{' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="lg-tahun"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.tahunAjaran}
                    value={tahunLulus}
                    onChange={(e) => setTahunLulus(e.target.value)}
                    placeholder={
                      isAkreditasi
                        ? 'Cth: 2024–2029'
                        : isRapor
                          ? 'Cth: 2025/2026'
                          : 'Cth: 2024'
                    }
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="lg-kontak" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Nomor WhatsApp <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="lg-kontak"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="tel-national"
                    required
                    maxLength={FIELD_LIMITS.kontak}
                    value={kontak}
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
                    onChange={(e) => setKontak(e.target.value.replace(/\D/g, '').slice(0, FIELD_LIMITS.kontak))}
                    placeholder="Cth: 081234567890"
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">Wajib angka saja (tanpa huruf atau simbol).</p>
                </div>
              </div>

              {!isRapor && !isAkreditasi && (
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
                <label htmlFor="lg-alamat-domisili" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Alamat Sekarang / Domisili <span className="text-rose-600">*</span>
                </label>
                <textarea
                  id="lg-alamat-domisili"
                  rows={2}
                  required
                  maxLength={FIELD_LIMITS.alamat}
                  value={alamatDomisili}
                  onChange={(e) => {
                    const val = e.target.value;
                    setAlamatDomisili(val);
                    if (samaDenganDomisili) setAlamatPengiriman(val);
                  }}
                  placeholder="Cth: Jl. Sultan Alauddin No. 105, RT/RW, Kel., Kec., Kota/Kab."
                  className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                />
              </div>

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
                    isAkreditasi
                      ? 'Cth: Pendaftaran PPG / beasiswa / akreditasi kampus / administrasi instansi...'
                      : isRapor
                        ? 'Cth: Pendaftaran SNBP / beasiswa / pindah sekolah...'
                        : 'Cth: Pendaftaran kuliah / sekolah kedinasan / lamaran kerja...'
                  }
                  className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                />
              </div>

              {/* Bagian Khusus Pengajuan Legalisasi */}
              <div className="rounded-2xl border border-amber-200 bg-amber-50/35 p-5 sm:p-6 space-y-5">
                <div className="flex items-center gap-2.5 pb-3 border-b border-amber-200/80">
                  <span className="w-8 h-8 rounded-xl bg-amber-600 text-white flex items-center justify-center shrink-0">
                    <UserRound className="w-4 h-4" />
                  </span>
                  <h2 className="text-xs sm:text-sm font-extrabold text-amber-950 tracking-wide uppercase">
                    Pengajuan Legalisasi
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                  <div>
                    <label htmlFor="lg-lembar" className="block text-xs font-bold text-amber-950 mb-1.5">
                      Jumlah Rangkap Legalisasi <span className="text-rose-600">*</span>
                    </label>
                    <select
                      id="lg-lembar"
                      required
                      value={jumlahRangkap}
                      onChange={(e) => setJumlahRangkap(e.target.value)}
                      className="w-full px-4 py-2.5 border border-amber-300 rounded-xl text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      <option value="">Pilih Jumlah Rangkap</option>
                      {RANGKAP_OPTIONS.map((n) => (
                        <option key={n} value={n}>
                          {n} Rangkap
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="lg-mekanisme" className="block text-xs font-bold text-amber-950 mb-1.5">
                      Mekanisme Pengambilan Berkas <span className="text-rose-600">*</span>
                    </label>
                    <select
                      id="lg-mekanisme"
                      required
                      value={mekanismePengambilan}
                      onChange={(e) => handleMekanismeChange(e.target.value)}
                      className="w-full px-4 py-2.5 border border-amber-300 rounded-xl text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    >
                      {LEGALISASI_MEKANISME_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    <p className="flex items-start gap-1.5 text-[11px] text-amber-900/85 mt-1.5 leading-snug">
                      <Info className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                      <span>
                        {isKurir
                          ? 'Mohon isi alamat lengkap pengiriman di bawah. Biaya kurir/ekspedisi akan dikonfirmasi melalui WhatsApp.'
                          : isAkreditasi
                            ? 'Pengambilan hasil legalisasi sertifikat akreditasi dilakukan di loket PTSP MAN 2 Kota Makassar setelah dikonfirmasi petugas.'
                            : 'Pengambilan dilakukan di loket PTSP MAN 2 Kota Makassar dengan menunjukkan dokumen asli.'}
                      </span>
                    </p>
                  </div>
                </div>

                {isKurir && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="lg-alamat-kirim" className="block text-xs font-bold text-amber-950">
                        Alamat Lengkap Pengiriman <span className="text-rose-600">*</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-900 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={samaDenganDomisili}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setSamaDenganDomisili(checked);
                            if (checked) setAlamatPengiriman(alamatDomisili);
                          }}
                          className="rounded border-amber-400 text-amber-600 focus:ring-amber-500"
                        />
                        <span>Sama dengan alamat domisili</span>
                      </label>
                    </div>
                    <textarea
                      id="lg-alamat-kirim"
                      rows={3}
                      required
                      maxLength={FIELD_LIMITS.alamat}
                      value={alamatPengiriman}
                      onChange={(e) => {
                        setAlamatPengiriman(e.target.value);
                        if (samaDenganDomisili) setSamaDenganDomisili(false);
                      }}
                      placeholder="Masukkan alamat lengkap penerima (nama jalan, nomor rumah, RT/RW, kelurahan, kecamatan, kota/kabupaten, kode pos)"
                      className="w-full px-4 py-2.5 border border-amber-300 rounded-xl text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="lg-file" className="flex items-center gap-1.5 text-xs font-bold text-amber-950 mb-2">
                    <FileUp className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                    <span>
                      Upload Scan {docLabel}
                      {isAkreditasi ? ' (Opsional)' : ''}
                    </span>
                    {!isAkreditasi && <span className="text-rose-600">*</span>}
                  </label>
                  <label
                    htmlFor="lg-file"
                    className="flex flex-col items-center justify-center w-full px-5 py-7 border-2 border-dashed border-amber-400 rounded-2xl bg-white hover:bg-amber-50/60 cursor-pointer transition-colors"
                  >
                    <span className="w-12 h-12 rounded-full bg-amber-600 text-white flex items-center justify-center mb-3">
                      <CloudUpload className="w-6 h-6" />
                    </span>
                    <span className={`text-xs sm:text-sm font-bold text-center ${fileError ? 'text-rose-700' : 'text-slate-800'}`}>
                      {file
                        ? `${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`
                        : fileError || `No file chosen — Klik untuk memilih file scan ${docLabel.toLowerCase()} (PDF / JPG / PNG)`}
                    </span>
                    <span className="text-[11px] text-amber-900/80 text-center mt-1">
                      {isAkreditasi
                        ? 'Unggah jika Anda memiliki salinan sertifikat akreditasi madrasah yang ingin dilegalisasi. (Maks. 1 MB)'
                        : `Pastikan scan ${docLabel.toLowerCase()} asli/terlegalisir terlihat jelas dan tidak terpotong. (Maks. 1 MB)`}
                    </span>
                    <span className="text-[11px] text-amber-900 font-medium text-center mt-1 max-w-md leading-snug">
                      {UPLOAD_FORMAT_GUIDE}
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
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2 text-sm cursor-pointer shadow-sm"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {submitting ? 'Mengirim...' : `Ajukan Legalisasi ${docLabel}`}
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="px-6 py-3 bg-white hover:bg-emerald-50 text-slate-700 border border-emerald-200 font-semibold rounded-xl transition-colors text-sm cursor-pointer"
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
