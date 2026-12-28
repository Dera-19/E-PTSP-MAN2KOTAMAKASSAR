import React, { useRef, useState } from 'react';
import { CloudUpload, Loader2, Send, Trophy } from 'lucide-react';
import {
  BIDANG_LOMBA_OPTIONS,
  FIELD_LIMITS,
  KATEGORI_SURAT_OPTIONS,
  MAX_UPLOAD_BYTES,
  TINGKAT_LOMBA_OPTIONS,
} from '../types';
import { createIncomingLetter } from '../lib/dataService';
import { readFileAsDataURL } from '../lib/documentExport';
import { generatePublicRegCode, getTanggalHariIniIndo } from '../lib/letterLogic';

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
  const [kategoriSurat, setKategoriSurat] = useState('');
  const [kategoriSuratLainnya, setKategoriSuratLainnya] = useState('');
  const [bidangLomba, setBidangLomba] = useState('');
  const [bidangLombaLainnya, setBidangLombaLainnya] = useState('');
  const [tingkatLomba, setTingkatLomba] = useState('');
  const [batasPendaftaran, setBatasPendaftaran] = useState('');
  const [perihal, setPerihal] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isLomba = kategoriSurat === 'Undangan/Proposal Lomba';
  const isKategoriLainnya = kategoriSurat === 'Lainnya';
  const isBidangLainnya = isLomba && bidangLomba === 'Lainnya';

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
      onToast('Ukuran file melebihi batas maksimal 500 KB!', 'error');
      e.target.value = '';
      return;
    }
    setFile(selected);
    setFileError('');
  };

  const handleKategoriChange = (val: string) => {
    setKategoriSurat(val);
    if (val !== 'Lainnya') setKategoriSuratLainnya('');
    if (val !== 'Undangan/Proposal Lomba') {
      setBidangLomba('');
      setBidangLombaLainnya('');
      setTingkatLomba('');
      setBatasPendaftaran('');
    }
  };

  const handleBidangChange = (val: string) => {
    setBidangLomba(val);
    if (val !== 'Lainnya') setBidangLombaLainnya('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !pengirim.trim() ||
      !instansi.trim() ||
      !kontak.trim() ||
      !noSuratAsli.trim() ||
      !kategoriSurat ||
      !perihal.trim()
    ) {
      onToast('Mohon lengkapi semua kolom wajib.', 'warning');
      return;
    }
    if (isKategoriLainnya && !kategoriSuratLainnya.trim()) {
      onToast('Mohon sebutkan kategori surat/proposal secara spesifik.', 'warning');
      return;
    }
    if (isLomba) {
      if (!bidangLomba || !tingkatLomba || !batasPendaftaran) {
        onToast('Mohon lengkapi Bidang Lomba, Tingkat Lomba, dan Batas Waktu Pendaftaran.', 'warning');
        return;
      }
      if (isBidangLainnya && !bidangLombaLainnya.trim()) {
        onToast('Mohon sebutkan bidang lomba secara spesifik.', 'warning');
        return;
      }
    }
    if (kontak.trim().length < 6) {
      onToast('Nomor WhatsApp tidak valid (minimal 6 karakter).', 'warning');
      return;
    }
    if (!file) {
      onToast('Silakan unggah dokumen surat (PDF / JPG / PNG).', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const fileData = await readFileAsDataURL(file);
      const now = new Date();
      const noReg = generatePublicRegCode('REG', now);
      const tglNow = getTanggalHariIniIndo(now);
      const id = `SM-${now.getTime()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

      await createIncomingLetter({
        id,
        noSurat: noReg,
        noSuratAsli: noSuratAsli.trim(),
        tanggal: tglNow,
        timestamp: now.getTime(),
        pengirim: pengirim.trim(),
        instansi: instansi.trim(),
        kontak: kontak.trim(),
        perihal: perihal.trim(),
        kategoriSurat,
        kategoriSuratLainnya: isKategoriLainnya ? kategoriSuratLainnya.trim() : '',
        bidangLomba: isLomba ? bidangLomba : '',
        bidangLombaLainnya: isBidangLainnya ? bidangLombaLainnya.trim() : '',
        tingkatLomba: isLomba ? tingkatLomba : '',
        batasPendaftaran: isLomba ? batasPendaftaran : '',
        fileName: file.name,
        fileType: file.type || 'application/octet-stream',
        fileData,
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
            catatan: 'Dokumen berhasil diterima sistem.',
            tanggal: tglNow,
          },
        ],
      });

      const savedWa = kontak.trim();
      setPengirim('');
      setInstansi('');
      setKontak('');
      setNoSuratAsli('');
      setKategoriSurat('');
      setKategoriSuratLainnya('');
      setBidangLomba('');
      setBidangLombaLainnya('');
      setTingkatLomba('');
      setBatasPendaftaran('');
      setPerihal('');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';

      onSuccess(
        'Surat Masuk Berhasil Dikirim',
        noReg,
        savedWa,
        'Dokumen Anda telah masuk ke antrean Admin TU'
      );
    } catch (err) {
      console.error(err);
      onToast('Gagal mengirim surat masuk. Pastikan file valid dan koneksi stabil.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-full bg-beranda-custom py-8 px-4 sm:px-6 view-enter">
      <div className="max-w-3xl mx-auto rounded-3xl shadow-xl border border-white/15 overflow-hidden">
        <div className="bg-gradient-to-br from-emerald-950 via-teal-900 to-emerald-800 p-6 sm:p-8 text-white">
          <p className="text-xs font-medium text-lime-200 mb-1.5">
            Layanan Surat Masuk Digital · MAN 2 Kota Makassar
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Pengiriman Surat/Proposal</h1>
          <p className="text-xs sm:text-sm text-emerald-100/85 mt-1.5">
            Lengkapi identitas pengirim dan unggah file surat resmi (PDF, JPG, atau PNG maksimal 500 KB).
          </p>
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
                placeholder="Ahmad Fauzi"
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>
            <div>
              <label htmlFor="sm-instansi" className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Instansi/Lembaga <span className="text-rose-600">*</span>
              </label>
              <input
                id="sm-instansi"
                type="text"
                required
                maxLength={FIELD_LIMITS.instansi}
                value={instansi}
                onChange={(e) => setInstansi(e.target.value)}
                placeholder="Kemenag Kota Makassar / BEM UNHAS"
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
                type="tel"
                required
                maxLength={FIELD_LIMITS.kontak}
                value={kontak}
                onChange={(e) => setKontak(e.target.value)}
                placeholder="Cth: 081234567890"
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
              />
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

          <div>
            <label htmlFor="sm-kategori" className="block text-xs font-bold text-slate-700 mb-1.5">
              Kategori Surat/Proposal <span className="text-rose-600">*</span>
            </label>
            <select
              id="sm-kategori"
              required
              value={kategoriSurat}
              onChange={(e) => handleKategoriChange(e.target.value)}
              className="w-full px-4 py-2.5 field-input rounded-xl text-sm bg-white"
            >
              <option value="">-- Pilih Kategori Surat/Proposal --</option>
              {KATEGORI_SURAT_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          {isKategoriLainnya && (
            <div>
              <label htmlFor="sm-kategori-lainnya" className="block text-xs font-bold text-slate-700 mb-1.5">
                Sebutkan Kategori Surat/Proposal <span className="text-rose-600">*</span>
              </label>
              <input
                id="sm-kategori-lainnya"
                type="text"
                required
                maxLength={FIELD_LIMITS.kategoriSuratLainnya}
                value={kategoriSuratLainnya}
                onChange={(e) => setKategoriSuratLainnya(e.target.value)}
                placeholder="Tuliskan kategori surat/proposal secara spesifik..."
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>
          )}

          {isLomba && (
            <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-4">
              <div className="flex items-center gap-2 text-amber-900 text-xs font-extrabold">
                <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Detail Undangan / Proposal Lomba</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="sm-bidang-lomba" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Bidang Lomba <span className="text-rose-600">*</span>
                  </label>
                  <select
                    id="sm-bidang-lomba"
                    required
                    value={bidangLomba}
                    onChange={(e) => handleBidangChange(e.target.value)}
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm bg-white"
                  >
                    <option value="">-- Pilih Bidang Lomba --</option>
                    {BIDANG_LOMBA_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="sm-tingkat-lomba" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Tingkat Lomba <span className="text-rose-600">*</span>
                  </label>
                  <select
                    id="sm-tingkat-lomba"
                    required
                    value={tingkatLomba}
                    onChange={(e) => setTingkatLomba(e.target.value)}
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm bg-white"
                  >
                    <option value="">-- Pilih Tingkat Lomba --</option>
                    {TINGKAT_LOMBA_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isBidangLainnya && (
                <div>
                  <label htmlFor="sm-bidang-lainnya" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Sebutkan Bidang Lomba <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="sm-bidang-lainnya"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.bidangLombaLainnya}
                    value={bidangLombaLainnya}
                    onChange={(e) => setBidangLombaLainnya(e.target.value)}
                    placeholder="Tuliskan bidang lomba secara spesifik..."
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm bg-white"
                  />
                </div>
              )}

              <div>
                <label htmlFor="sm-batas-daftar" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Batas Waktu Pendaftaran <span className="text-rose-600">*</span>
                </label>
                <input
                  id="sm-batas-daftar"
                  type="date"
                  required
                  value={batasPendaftaran}
                  onChange={(e) => setBatasPendaftaran(e.target.value)}
                  className="w-full sm:max-w-xs px-4 py-2.5 field-input rounded-xl text-sm bg-white"
                />
              </div>
            </div>
          )}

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
                Format PDF / JPG / PNG · Maksimal 500 KB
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
    </div>
  );
}
