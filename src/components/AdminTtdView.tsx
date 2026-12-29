import React, { useEffect, useState } from 'react';
import { RotateCcw, Save } from 'lucide-react';
import { CutiConfig, FIELD_LIMITS, TtdConfig } from '../types';

interface Props {
  config: TtdConfig;
  cutiConfig: CutiConfig;
  onSavePejabatAtas: (partial: Pick<TtdConfig, 'kepalaNama' | 'kepalaNip' | 'kepalaPangkat' | 'kepalaJabatan'>) => Promise<void>;
  onSaveTtdBawah: (partial: Pick<TtdConfig, 'ttdKepala' | 'ttdHumas' | 'ttdKesiswaan' | 'ttdKurikulum' | 'ttdSarpras'>) => Promise<void>;
  onSaveCutiConfig: (cfg: CutiConfig) => Promise<boolean>;
  onReset: () => Promise<void>;
}

export function AdminTtdView({
  config,
  cutiConfig,
  onSavePejabatAtas,
  onSaveTtdBawah,
  onSaveCutiConfig,
  onReset,
}: Props) {
  const [kepalaNama, setKepalaNama] = useState(config.kepalaNama);
  const [kepalaNip, setKepalaNip] = useState(config.kepalaNip);
  const [kepalaPangkat, setKepalaPangkat] = useState(config.kepalaPangkat);
  const [kepalaJabatan, setKepalaJabatan] = useState(config.kepalaJabatan);

  const [ttdKepala, setTtdKepala] = useState(config.ttdKepala);
  const [ttdHumas, setTtdHumas] = useState(config.ttdHumas);
  const [ttdKesiswaan, setTtdKesiswaan] = useState(config.ttdKesiswaan);
  const [ttdKurikulum, setTtdKurikulum] = useState(config.ttdKurikulum);
  const [ttdSarpras, setTtdSarpras] = useState(config.ttdSarpras);

  const [atasanNama, setAtasanNama] = useState(cutiConfig.atasanNama);
  const [atasanNip, setAtasanNip] = useState(cutiConfig.atasanNip);
  const [pejabatJabatan, setPejabatJabatan] = useState(cutiConfig.pejabatJabatan);
  const [pejabatNama, setPejabatNama] = useState(cutiConfig.pejabatNama);
  const [pejabatNip, setPejabatNip] = useState(cutiConfig.pejabatNip);

  const [savingAtas, setSavingAtas] = useState(false);
  const [savingBawah, setSavingBawah] = useState(false);
  const [savingCuti, setSavingCuti] = useState(false);

  useEffect(() => {
    setKepalaNama(config.kepalaNama);
    setKepalaNip(config.kepalaNip);
    setKepalaPangkat(config.kepalaPangkat);
    setKepalaJabatan(config.kepalaJabatan);
    setTtdKepala(config.ttdKepala);
    setTtdHumas(config.ttdHumas);
    setTtdKesiswaan(config.ttdKesiswaan);
    setTtdKurikulum(config.ttdKurikulum);
    setTtdSarpras(config.ttdSarpras);
  }, [config]);

  useEffect(() => {
    setAtasanNama(cutiConfig.atasanNama);
    setAtasanNip(cutiConfig.atasanNip);
    setPejabatJabatan(cutiConfig.pejabatJabatan);
    setPejabatNama(cutiConfig.pejabatNama);
    setPejabatNip(cutiConfig.pejabatNip);
  }, [cutiConfig]);

  const handleSubmitAtas = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAtas(true);
    try {
      await onSavePejabatAtas({
        kepalaNama: kepalaNama.trim(),
        kepalaNip: kepalaNip.trim(),
        kepalaPangkat: kepalaPangkat.trim(),
        kepalaJabatan: kepalaJabatan.trim(),
      });
    } finally {
      setSavingAtas(false);
    }
  };

  const handleSubmitBawah = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBawah(true);
    try {
      await onSaveTtdBawah({
        ttdKepala: ttdKepala.trim(),
        ttdHumas: ttdHumas.trim(),
        ttdKesiswaan: ttdKesiswaan.trim(),
        ttdKurikulum: ttdKurikulum.trim(),
        ttdSarpras: ttdSarpras.trim(),
      });
    } finally {
      setSavingBawah(false);
    }
  };

  const handleSubmitCuti = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCuti(true);
    try {
      await onSaveCutiConfig({
        atasanNama: atasanNama.trim(),
        atasanNip: atasanNip.trim(),
        pejabatJabatan: pejabatJabatan.trim() || 'KEPALA',
        pejabatNama: pejabatNama.trim(),
        pejabatNip: pejabatNip.trim(),
      });
    } finally {
      setSavingCuti(false);
    }
  };

  return (
    <div className="py-7 px-4 sm:px-6 max-w-5xl mx-auto view-enter">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-emerald-700 mb-1">Konfigurasi Penandatangan</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Pejabat Atas &amp; Penandatangan (TTD)
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Identitas pejabat bagian atas surat dipisahkan dari daftar nama penandatangan pada blok TTD bawah.
          </p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-semibold w-fit whitespace-nowrap cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset ke Bawaan
        </button>
      </div>

      <div className="space-y-6">
        <form onSubmit={handleSubmitAtas} className="surface-card rounded-3xl p-6 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900">
              1. Identitas Pejabat Atas Surat (Kepala Madrasah)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tampil pada bagian &ldquo;Yang bertanda tangan di bawah ini&rdquo; di seluruh format surat.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ttd-kepala-nama" className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Lengkap <span className="text-rose-600">*</span>
              </label>
              <input
                id="ttd-kepala-nama"
                type="text"
                required
                maxLength={FIELD_LIMITS.nama}
                value={kepalaNama}
                onChange={(e) => setKepalaNama(e.target.value)}
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>
            <div>
              <label htmlFor="ttd-kepala-nip" className="block text-xs font-bold text-slate-700 mb-1.5">
                NIP <span className="text-rose-600">*</span>
              </label>
              <input
                id="ttd-kepala-nip"
                type="text"
                required
                maxLength={FIELD_LIMITS.kepalaNip}
                value={kepalaNip}
                onChange={(e) => setKepalaNip(e.target.value)}
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
              />
            </div>
            <div>
              <label htmlFor="ttd-kepala-pangkat" className="block text-xs font-bold text-slate-700 mb-1.5">
                Pangkat / Golongan Ruang <span className="text-rose-600">*</span>
              </label>
              <input
                id="ttd-kepala-pangkat"
                type="text"
                required
                maxLength={FIELD_LIMITS.kepalaPangkat}
                value={kepalaPangkat}
                onChange={(e) => setKepalaPangkat(e.target.value)}
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>
            <div>
              <label htmlFor="ttd-kepala-jabatan" className="block text-xs font-bold text-slate-700 mb-1.5">
                Jabatan <span className="text-rose-600">*</span>
              </label>
              <input
                id="ttd-kepala-jabatan"
                type="text"
                required
                maxLength={FIELD_LIMITS.nama}
                value={kepalaJabatan}
                onChange={(e) => setKepalaJabatan(e.target.value)}
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingAtas}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs sm:text-sm font-bold rounded-xl cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {savingAtas ? 'Menyimpan...' : 'Simpan Identitas Pejabat Atas'}
            </button>
          </div>
        </form>

        <form onSubmit={handleSubmitBawah} className="surface-card rounded-3xl p-6 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900">
              2. Daftar Nama Pejabat Penandatangan Bawah (Blok TTD)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Digunakan di blok tanda tangan bawah pada menu Kelola Permintaan tanpa mengubah pejabat atas.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="ttd-bawah-kepala" className="block text-xs font-bold text-slate-700 mb-1.5">
                Kepala Madrasah (Kepala,) <span className="text-rose-600">*</span>
              </label>
              <input
                id="ttd-bawah-kepala"
                type="text"
                required
                maxLength={FIELD_LIMITS.ttdNama}
                value={ttdKepala}
                onChange={(e) => setTtdKepala(e.target.value)}
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>
            <div>
              <label htmlFor="ttd-bawah-humas" className="block text-xs font-bold text-slate-700 mb-1.5">
                Wakil Kepala Madrasah Bidang Humas (a.n. Kepala) <span className="text-rose-600">*</span>
              </label>
              <input
                id="ttd-bawah-humas"
                type="text"
                required
                maxLength={FIELD_LIMITS.ttdNama}
                value={ttdHumas}
                onChange={(e) => setTtdHumas(e.target.value)}
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>
            <div>
              <label htmlFor="ttd-bawah-kesiswaan" className="block text-xs font-bold text-slate-700 mb-1.5">
                Wakil Kepala Madrasah Bidang Kesiswaan (a.n. Kepala) <span className="text-rose-600">*</span>
              </label>
              <input
                id="ttd-bawah-kesiswaan"
                type="text"
                required
                maxLength={FIELD_LIMITS.ttdNama}
                value={ttdKesiswaan}
                onChange={(e) => setTtdKesiswaan(e.target.value)}
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>
            <div>
              <label htmlFor="ttd-bawah-kurikulum" className="block text-xs font-bold text-slate-700 mb-1.5">
                Wakil Kepala Madrasah Bidang Kurikulum (a.n. Kepala) <span className="text-rose-600">*</span>
              </label>
              <input
                id="ttd-bawah-kurikulum"
                type="text"
                required
                maxLength={FIELD_LIMITS.ttdNama}
                value={ttdKurikulum}
                onChange={(e) => setTtdKurikulum(e.target.value)}
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>
            <div>
              <label htmlFor="ttd-bawah-sarpras" className="block text-xs font-bold text-slate-700 mb-1.5">
                Wakil Kepala Madrasah Bidang Sarpras (a.n. Kepala) <span className="text-rose-600">*</span>
              </label>
              <input
                id="ttd-bawah-sarpras"
                type="text"
                required
                maxLength={FIELD_LIMITS.ttdNama}
                value={ttdSarpras}
                onChange={(e) => setTtdSarpras(e.target.value)}
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingBawah}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-teal-600 hover:bg-teal-700 disabled:bg-teal-400 text-white text-xs sm:text-sm font-bold rounded-xl cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {savingBawah ? 'Menyimpan...' : 'Simpan Nama Penandatangan (TTD)'}
            </button>
          </div>
        </form>

        <form onSubmit={handleSubmitCuti} className="surface-card rounded-3xl p-6 space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900">
              3. Pejabat Formulir Pengajuan Cuti (Atasan Langsung &amp; Kepala)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Digunakan pada Bagian VII (Atasan Langsung) dan Bagian VIII (Kepala / Pejabat Berwenang) di PDF Pengajuan Cuti.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ttd-cuti-atasan-nama" className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Atasan Langsung <span className="text-rose-600">*</span>
              </label>
              <input
                id="ttd-cuti-atasan-nama"
                type="text"
                required
                minLength={2}
                maxLength={FIELD_LIMITS.nama}
                value={atasanNama}
                onChange={(e) => setAtasanNama(e.target.value)}
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>
            <div>
              <label htmlFor="ttd-cuti-atasan-nip" className="block text-xs font-bold text-slate-700 mb-1.5">
                NIP Atasan Langsung
              </label>
              <input
                id="ttd-cuti-atasan-nip"
                type="text"
                maxLength={FIELD_LIMITS.kepalaNip}
                value={atasanNip}
                onChange={(e) => setAtasanNip(e.target.value)}
                placeholder="Kosongkan jika tidak ada NIP"
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="ttd-cuti-pejabat-jabatan" className="block text-xs font-bold text-slate-700 mb-1.5">
                Label Jabatan Kepala / Pejabat Berwenang <span className="text-rose-600">*</span>
              </label>
              <input
                id="ttd-cuti-pejabat-jabatan"
                type="text"
                required
                minLength={2}
                maxLength={FIELD_LIMITS.jabatan}
                value={pejabatJabatan}
                onChange={(e) => setPejabatJabatan(e.target.value)}
                placeholder="KEPALA"
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>
            <div>
              <label htmlFor="ttd-cuti-pejabat-nama" className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Kepala / Pejabat Berwenang <span className="text-rose-600">*</span>
              </label>
              <input
                id="ttd-cuti-pejabat-nama"
                type="text"
                required
                minLength={2}
                maxLength={FIELD_LIMITS.nama}
                value={pejabatNama}
                onChange={(e) => setPejabatNama(e.target.value)}
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
              />
            </div>
            <div>
              <label htmlFor="ttd-cuti-pejabat-nip" className="block text-xs font-bold text-slate-700 mb-1.5">
                NIP Kepala / Pejabat Berwenang
              </label>
              <input
                id="ttd-cuti-pejabat-nip"
                type="text"
                maxLength={FIELD_LIMITS.kepalaNip}
                value={pejabatNip}
                onChange={(e) => setPejabatNip(e.target.value)}
                placeholder="Kosongkan jika tidak ada NIP"
                className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
              />
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingCuti}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-sky-600 hover:bg-sky-700 disabled:bg-sky-400 text-white text-xs sm:text-sm font-bold rounded-xl cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {savingCuti ? 'Menyimpan...' : 'Simpan Atasan Langsung & Kepala'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
