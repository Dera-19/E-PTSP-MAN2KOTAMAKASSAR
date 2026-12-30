import React, { useMemo, useState } from 'react';
import { CalendarOff, Loader2, Send } from 'lucide-react';
import {
  CUTI_JENIS_LABEL,
  CUTI_JENIS_OPTIONS,
  CutiJenisId,
  FIELD_LIMITS,
} from '../types';
import { createLetterRequest } from '../lib/dataService';
import {
  computeCutiDaysIndo,
  encodeCutiMeta,
  formatIsoDateIndo,
  getKodeBulanTahunSekarang,
  getTanggalHariIniIndo,
} from '../lib/letterLogic';

interface Props {
  onBack: () => void;
  onSuccess: (title: string, kode: string, wa: string, subtitle: string) => void;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

export function CutiFormView({ onBack, onSuccess, onToast }: Props) {
  const [nama, setNama] = useState('');
  const [nip, setNip] = useState('');
  const [jabatan, setJabatan] = useState('');
  const [masaKerja, setMasaKerja] = useState('');
  const [unitKerja, setUnitKerja] = useState('MAN 2 Kota Makassar');
  const [golPangkat, setGolPangkat] = useState('');
  const [jenisCutiId, setJenisCutiId] = useState<CutiJenisId>('1');
  const [alasanCuti, setAlasanCuti] = useState('');
  const [tglMulaiIso, setTglMulaiIso] = useState('');
  const [tglSelesaiIso, setTglSelesaiIso] = useState('');
  const [lamaCutiManual, setLamaCutiManual] = useState('');
  const [alamatCuti, setAlamatCuti] = useState('');
  const [telpon, setTelpon] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const autoLamaCuti = useMemo(
    () => computeCutiDaysIndo(tglMulaiIso, tglSelesaiIso),
    [tglMulaiIso, tglSelesaiIso]
  );
  const effectiveLamaCuti = lamaCutiManual.trim() || autoLamaCuti;

  const resetForm = () => {
    setNama('');
    setNip('');
    setJabatan('');
    setMasaKerja('');
    setUnitKerja('MAN 2 Kota Makassar');
    setGolPangkat('');
    setJenisCutiId('1');
    setAlasanCuti('');
    setTglMulaiIso('');
    setTglSelesaiIso('');
    setLamaCutiManual('');
    setAlamatCuti('');
    setTelpon('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !nama.trim() ||
      !nip.trim() ||
      !jabatan.trim() ||
      !masaKerja.trim() ||
      !unitKerja.trim() ||
      !golPangkat.trim()
    ) {
      onToast('Mohon lengkapi seluruh Data Pegawai terlebih dahulu.', 'warning');
      return;
    }
    if (!alasanCuti.trim()) {
      onToast('Silakan isi Alasan Cuti.', 'warning');
      return;
    }
    if (!tglMulaiIso || !tglSelesaiIso) {
      onToast('Silakan pilih Tanggal Mulai dan Tanggal Selesai cuti.', 'warning');
      return;
    }
    if (tglSelesaiIso < tglMulaiIso) {
      onToast('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.', 'warning');
      return;
    }
    if (!effectiveLamaCuti) {
      onToast('Silakan isi Lamanya Cuti.', 'warning');
      return;
    }
    if (!alamatCuti.trim() || !telpon.trim()) {
      onToast('Alamat selama menjalankan cuti dan nomor telpon wajib diisi.', 'warning');
      return;
    }
    if (telpon.trim().length < 6) {
      onToast('Nomor telpon/WhatsApp tidak valid (minimal 6 karakter).', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const now = new Date();
      const tglNow = getTanggalHariIniIndo(now);
      const tglMulaiIndo = formatIsoDateIndo(tglMulaiIso);
      const tglSelesaiIndo = formatIsoDateIndo(tglSelesaiIso);
      const chosenOpt =
        CUTI_JENIS_OPTIONS.find((o) => o.id === jenisCutiId) || CUTI_JENIS_OPTIONS[0];
      const id = `CT-${now.getTime()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

      const encodedMeta = encodeCutiMeta({
        nama: nama.trim(),
        nip: nip.trim(),
        jabatan: jabatan.trim(),
        masaKerja: masaKerja.trim(),
        unitKerja: unitKerja.trim(),
        golPangkat: golPangkat.trim(),
        jenisCutiId,
        alasanCuti: alasanCuti.trim(),
        lamaCuti: effectiveLamaCuti,
        tglMulai: tglMulaiIndo,
        tglSelesai: tglSelesaiIndo,
        tglMulaiIso,
        tglSelesaiIso,
        alamatCuti: alamatCuti.trim(),
        telpon: telpon.trim(),
        tglSurat: tglNow,
      });

      const kodeReg = await createLetterRequest(
        {
          id,
          kodeReg: '',
          noUrut: '001',
          kodeKlasifikasi: 'CUTI',
          bulanTahun: getKodeBulanTahunSekarang(now),
          jenis: CUTI_JENIS_LABEL,
          customTemplateId: '',
          nama: nama.trim(),
          identitas: nip.trim(),
          namaOrtu: '',
          kelas: jabatan.trim().slice(0, FIELD_LIMITS.kelas),
          tahunAjaran: masaKerja.trim().slice(0, FIELD_LIMITS.tahunAjaran),
          ttl: '',
          instansi: unitKerja.trim().slice(0, FIELD_LIMITS.instansi),
          jenjang: '',
          jenisPpl: chosenOpt.short,
          prodi: golPangkat.trim().slice(0, FIELD_LIMITS.prodi),
          noKemenag: tglMulaiIndo,
          tglKemenag: tglSelesaiIndo,
          siswaRekomendasi: encodedMeta,
          tglPenelitian: '',
          lombaHariTanggal: '',
          lombaJamMulai: '',
          lombaJamSelesai: '',
          izinHariTanggal: '',
          jamKeluar: effectiveLamaCuti.slice(0, FIELD_LIMITS.jam),
          jamKembali: '',
          alamat: alamatCuti.trim().slice(0, FIELD_LIMITS.alamat),
          keperluan: alasanCuti.trim().slice(0, FIELD_LIMITS.keperluan),
          kontak: telpon.trim().slice(0, FIELD_LIMITS.kontak),
          buktiName: '',
          buktiType: '',
          buktiData: '',
          tanggalPengajuan: tglNow,
          tanggalCetak: tglNow,
          timestamp: now.getTime(),
          status: 'Menunggu Verifikasi',
        },
        { serviceCode: 'SRT', date: now }
      );

      const savedWa = telpon.trim();
      resetForm();
      onSuccess(
        'Pengajuan Cuti Berhasil Dikirim',
        kodeReg,
        savedWa,
        'Formulir permintaan cuti Anda telah masuk ke menu Pengajuan Cuti Admin PTSP untuk diproses dan diterbitkan PDF-nya.'
      );
    } catch (err) {
      console.error(err);
      onToast('Gagal mengirim pengajuan cuti. Periksa kembali isian Anda dan coba lagi.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-full bg-slate-50/70 py-7 px-4 sm:px-6 view-enter">
      <div className="max-w-4xl mx-auto rounded-2xl shadow-sm border border-slate-200/90 overflow-hidden">
        <div className="bg-gradient-to-br from-emerald-950 via-teal-900 to-emerald-800 p-6 sm:p-8 text-white">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-lime-200 mb-1.5">
            <CalendarOff className="w-4 h-4 shrink-0" />
            <span>Formulir Permintaan &amp; Pemberian Cuti PNS · MAN 2 Kota Makassar</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Pengajuan Cuti</h1>
          <p className="text-xs sm:text-sm text-emerald-100/85 mt-1.5">
            Lengkapi data sesuai format Anak Lampiran 1.b BKN No. 24 Tahun 2017. Admin akan memproses dan menerbitkan PDF resmi.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white p-6 sm:p-8 space-y-6">
          {/* I. DATA PEGAWAI */}
          <section className="space-y-4">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 border-b border-emerald-100 pb-2">
              I. Data Pegawai
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cuti-nama" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Nama Lengkap <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cuti-nama"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.nama}
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Cth: Hasnawati Mahmuri"
                  className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                />
              </div>
              <div>
                <label htmlFor="cuti-nip" className="block text-xs font-bold text-slate-700 mb-1.5">
                  NIP <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cuti-nip"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.identitas}
                  value={nip}
                  onChange={(e) => setNip(e.target.value)}
                  placeholder="Cth: 197609162005012004"
                  className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="cuti-jabatan" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Jabatan <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cuti-jabatan"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.kelas}
                  value={jabatan}
                  onChange={(e) => setJabatan(e.target.value)}
                  placeholder="Cth: Guru Matematika"
                  className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                />
              </div>
              <div>
                <label htmlFor="cuti-masa-kerja" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Masa Kerja <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cuti-masa-kerja"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.tahunAjaran}
                  value={masaKerja}
                  onChange={(e) => setMasaKerja(e.target.value)}
                  placeholder="Cth: 21 thn"
                  className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                />
              </div>
              <div>
                <label htmlFor="cuti-unit" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Unit Kerja <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cuti-unit"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.instansi}
                  value={unitKerja}
                  onChange={(e) => setUnitKerja(e.target.value)}
                  placeholder="MAN 2 Kota Makassar"
                  className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                />
              </div>
              <div>
                <label htmlFor="cuti-gol" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Gol / Pangkat <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cuti-gol"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.prodi}
                  value={golPangkat}
                  onChange={(e) => setGolPangkat(e.target.value)}
                  placeholder="Cth: IVb/Pembina Tk.I"
                  className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                />
              </div>
            </div>
          </section>

          {/* II. JENIS CUTI */}
          <section className="space-y-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 border-b border-emerald-100 pb-2">
              II. Jenis Cuti yang Diambil <span className="text-rose-600">*</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CUTI_JENIS_OPTIONS.map((opt) => {
                const active = jenisCutiId === opt.id;
                return (
                  <label
                    key={opt.id}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-sm font-semibold cursor-pointer transition-colors ${
                      active
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="jenis-cuti"
                      value={opt.id}
                      checked={active}
                      onChange={() => setJenisCutiId(opt.id)}
                      className="text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>{opt.label}</span>
                  </label>
                );
              })}
            </div>
          </section>

          {/* III. ALASAN CUTI */}
          <section className="space-y-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 border-b border-emerald-100 pb-2">
              III. Alasan Cuti <span className="text-rose-600">*</span>
            </h2>
            <textarea
              id="cuti-alasan"
              rows={3}
              required
              maxLength={FIELD_LIMITS.keperluan}
              value={alasanCuti}
              onChange={(e) => setAlasanCuti(e.target.value)}
              placeholder="Cth: Berduka / Istirahat sakit / Urusan keluarga penting..."
              className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
            />
          </section>

          {/* IV. LAMANYA CUTI */}
          <section className="space-y-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 border-b border-emerald-100 pb-2">
              IV. Lamanya Cuti <span className="text-rose-600">*</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="cuti-mulai" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Mulai Tanggal <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cuti-mulai"
                  type="date"
                  required
                  value={tglMulaiIso}
                  onChange={(e) => {
                    const v = e.target.value;
                    setTglMulaiIso(v);
                    if (!tglSelesaiIso || tglSelesaiIso < v) {
                      setTglSelesaiIso(v);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm bg-white"
                />
              </div>
              <div>
                <label htmlFor="cuti-selesai" className="block text-xs font-bold text-slate-700 mb-1.5">
                  s/d Tanggal <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cuti-selesai"
                  type="date"
                  required
                  min={tglMulaiIso || undefined}
                  value={tglSelesaiIso}
                  onChange={(e) => setTglSelesaiIso(e.target.value)}
                  className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm bg-white"
                />
              </div>
              <div>
                <label htmlFor="cuti-lama" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Selama <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cuti-lama"
                  type="text"
                  required
                  maxLength={FIELD_LIMITS.jam}
                  value={lamaCutiManual || autoLamaCuti}
                  onChange={(e) => setLamaCutiManual(e.target.value)}
                  placeholder="Cth: 1 Hari"
                  className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm"
                />
              </div>
            </div>
            {tglMulaiIso && tglSelesaiIso && (
              <p className="text-[11px] text-emerald-700">
                Tercetak di PDF: <strong>{effectiveLamaCuti || '-'}</strong> ({formatIsoDateIndo(tglMulaiIso)} s/d {formatIsoDateIndo(tglSelesaiIso)})
              </p>
            )}
          </section>

          {/* V. ALAMAT SELAMA MENJALANKAN CUTI */}
          <section className="space-y-4">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 border-b border-emerald-100 pb-2">
              V. Alamat Selama Menjalankan Cuti
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cuti-alamat" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Alamat Lengkap <span className="text-rose-600">*</span>
                </label>
                <textarea
                  id="cuti-alamat"
                  rows={2}
                  required
                  maxLength={FIELD_LIMITS.alamat}
                  value={alamatCuti}
                  onChange={(e) => setAlamatCuti(e.target.value)}
                  placeholder="Cth: Makassar / Alamat lengkap domisili selama cuti"
                  className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                />
              </div>
              <div>
                <label htmlFor="cuti-telp" className="block text-xs font-bold text-slate-700 mb-1.5">
                  No. Telpon / WhatsApp <span className="text-rose-600">*</span>
                </label>
                <input
                  id="cuti-telp"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="tel-national"
                  required
                  maxLength={FIELD_LIMITS.kontak}
                  value={telpon}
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
                  onChange={(e) => setTelpon(e.target.value.replace(/\D/g, '').slice(0, FIELD_LIMITS.kontak))}
                  placeholder="Cth: 087841029030"
                  className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
                />
                <p className="text-[11px] text-slate-500 mt-1">Wajib angka saja (tanpa huruf atau simbol).</p>
              </div>
            </div>
          </section>

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2 text-sm cursor-pointer shadow-sm"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {submitting ? 'Mengirim...' : 'Kirim Pengajuan Cuti'}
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
