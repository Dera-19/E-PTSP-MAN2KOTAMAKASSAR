import React, { useRef, useState } from 'react';
import { Edit3, FileText, Sparkles, Trash2 } from 'lucide-react';
import {
  CustomTemplate,
  FIELD_LIMITS,
  KODE_SURAT_OPTIONS,
  SAMPLE_TEMPLATE_TEXT,
} from '../types';

interface Props {
  templates: CustomTemplate[];
  onSave: (tpl: Omit<CustomTemplate, 'createdAt' | 'updatedAt'>, isExisting: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onPreviewPDF: (tpl: Pick<CustomTemplate, 'nama' | 'judul' | 'kode' | 'isi'>) => void;
}

const PLACEHOLDERS = [
  '{nama}',
  '{identitas}',
  '{kelas}',
  '{tahun_ajaran}',
  '{ttl}',
  '{alamat}',
  '{instansi}',
  '{keperluan}',
  '{hari_tanggal}',
  '{waktu}',
  '{kontak}',
];

export function AdminTemplatesView({ templates, onSave, onDelete, onPreviewPDF }: Props) {
  const [editId, setEditId] = useState('');
  const [nama, setNama] = useState('');
  const [judul, setJudul] = useState('');
  const [kode, setKode] = useState('PP.00.6');
  const [lblNama, setLblNama] = useState('Nama Lengkap');
  const [lblIdentitas, setLblIdentitas] = useState('NISN / NIM / NIP');
  const [lblKeperluan, setLblKeperluan] = useState('Keperluan / Keterangan');
  const [lblWaktu, setLblWaktu] = useState('Hari / Tanggal Pelaksanaan');
  const [useIdentitas, setUseIdentitas] = useState(true);
  const [useKelas, setUseKelas] = useState(false);
  const [useTahun, setUseTahun] = useState(false);
  const [useTtl, setUseTtl] = useState(false);
  const [useAlamat, setUseAlamat] = useState(false);
  const [useInstansi, setUseInstansi] = useState(false);
  const [useKeperluan, setUseKeperluan] = useState(true);
  const [useWaktu, setUseWaktu] = useState(false);
  const [isi, setIsi] = useState('');
  const [saving, setSaving] = useState(false);
  const isiRef = useRef<HTMLTextAreaElement>(null);

  const resetForm = () => {
    setEditId('');
    setNama('');
    setJudul('');
    setKode('PP.00.6');
    setLblNama('Nama Lengkap');
    setLblIdentitas('NISN / NIM / NIP');
    setLblKeperluan('Keperluan / Keterangan');
    setLblWaktu('Hari / Tanggal Pelaksanaan');
    setUseIdentitas(true);
    setUseKelas(false);
    setUseTahun(false);
    setUseTtl(false);
    setUseAlamat(false);
    setUseInstansi(false);
    setUseKeperluan(true);
    setUseWaktu(false);
    setIsi('');
  };

  const handleEdit = (tpl: CustomTemplate) => {
    setEditId(tpl.id);
    setNama(tpl.nama);
    setJudul(tpl.judul);
    setKode(tpl.kode || 'PP.00.6');
    setLblNama(tpl.lblNama || 'Nama Lengkap');
    setLblIdentitas(tpl.lblIdentitas || 'NISN / NIM / NIP');
    setLblKeperluan(tpl.lblKeperluan || 'Keperluan / Keterangan');
    setLblWaktu(tpl.lblWaktu || 'Hari / Tanggal Pelaksanaan');
    setUseIdentitas(Boolean(tpl.useIdentitas));
    setUseKelas(Boolean(tpl.useKelas));
    setUseTahun(Boolean(tpl.useTahun));
    setUseTtl(Boolean(tpl.useTtl));
    setUseAlamat(Boolean(tpl.useAlamat));
    setUseInstansi(Boolean(tpl.useInstansi));
    setUseKeperluan(Boolean(tpl.useKeperluan));
    setUseWaktu(Boolean(tpl.useWaktu));
    setIsi(tpl.isi);
  };

  const insertToken = (token: string) => {
    const el = isiRef.current;
    if (!el) {
      setIsi((prev) => prev + token);
      return;
    }
    const start = el.selectionStart || 0;
    const end = el.selectionEnd || 0;
    const next = isi.slice(0, start) + token + isi.slice(end);
    setIsi(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const fillSample = () => {
    setNama('Surat Keterangan Berkelakuan Baik');
    setJudul('SURAT KETERANGAN BERKELAKUAN BAIK');
    setKode('PP.00.6');
    setUseIdentitas(true);
    setUseKelas(true);
    setUseTahun(true);
    setUseKeperluan(true);
    setIsi(SAMPLE_TEMPLATE_TEXT);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim() || isi.trim().length < 10) return;
    setSaving(true);
    try {
      const id = editId || `TPL-${String(Date.now()).slice(-6)}`;
      await onSave(
        {
          id,
          nama: nama.trim(),
          judul: (judul.trim() || nama.trim()).toUpperCase(),
          kode: kode.trim() || 'PP.00.6',
          lblNama: lblNama.trim() || 'Nama Lengkap',
          lblIdentitas: lblIdentitas.trim() || 'NISN / NIM / NIP',
          lblKeperluan: lblKeperluan.trim() || 'Keperluan / Keterangan',
          lblWaktu: lblWaktu.trim() || 'Hari / Tanggal Pelaksanaan',
          useIdentitas,
          useKelas,
          useTahun,
          useTtl,
          useAlamat,
          useInstansi,
          useKeperluan,
          useWaktu,
          isi: isi.trim(),
        },
        Boolean(editId)
      );
      resetForm();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="py-7 px-4 sm:px-6 max-w-7xl mx-auto view-enter">
      <div className="mb-6">
        <p className="text-xs font-medium text-emerald-700 mb-1">Template Builder</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Kelola Format Surat Tambahan
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Tambahkan jenis surat baru agar otomatis tersedia pada formulir pengajuan pemohon.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="surface-card rounded-3xl p-6 lg:col-span-7 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {editId ? 'Edit Jenis & Format Surat' : 'Tambah Jenis & Format Surat Baru'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Kop surat, nomor otomatis, dan blok TTD disusun langsung oleh sistem.
              </p>
            </div>
            <button
              type="button"
              onClick={fillSample}
              className="inline-flex items-center gap-1.5 text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold px-3.5 py-2 rounded-xl border border-emerald-200 w-fit cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Isi Contoh
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="tpl-nama" className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Jenis Surat <span className="text-rose-600">*</span>
              </label>
              <input
                id="tpl-nama"
                type="text"
                required
                maxLength={FIELD_LIMITS.nama}
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Cth: Surat Keterangan Berkelakuan Baik"
                className="w-full px-3.5 py-2 field-input rounded-xl text-sm"
              />
            </div>
            <div>
              <label htmlFor="tpl-judul" className="block text-xs font-bold text-slate-700 mb-1.5">
                Judul pada Kepala Surat (Cetak)
              </label>
              <input
                id="tpl-judul"
                type="text"
                maxLength={FIELD_LIMITS.templateJudul}
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="SURAT KETERANGAN BERKELAKUAN BAIK"
                className="w-full px-3.5 py-2 field-input rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="tpl-kode" className="block text-xs font-bold text-slate-700 mb-1.5">
                Kode Klasifikasi
              </label>
              <select
                id="tpl-kode"
                value={kode}
                onChange={(e) => setKode(e.target.value)}
                className="w-full px-3.5 py-2 field-input rounded-xl text-sm font-mono font-semibold"
              >
                {kode && !(KODE_SURAT_OPTIONS as readonly string[]).includes(kode) && (
                  <option value={kode}>{kode}</option>
                )}
                {KODE_SURAT_OPTIONS.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="tpl-lbl-nama" className="block text-xs font-bold text-slate-700 mb-1.5">
                Label Nama Pemohon
              </label>
              <input
                id="tpl-lbl-nama"
                type="text"
                maxLength={FIELD_LIMITS.templateLabel}
                value={lblNama}
                onChange={(e) => setLblNama(e.target.value)}
                className="w-full px-3.5 py-2 field-input rounded-xl text-sm"
              />
            </div>
            <div>
              <label htmlFor="tpl-lbl-id" className="block text-xs font-bold text-slate-700 mb-1.5">
                Label Identitas
              </label>
              <input
                id="tpl-lbl-id"
                type="text"
                maxLength={FIELD_LIMITS.templateLabel}
                value={lblIdentitas}
                onChange={(e) => setLblIdentitas(e.target.value)}
                className="w-full px-3.5 py-2 field-input rounded-xl text-sm"
              />
            </div>
          </div>

          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
            <div className="text-xs font-bold text-slate-700">Kolom yang Harus Diisi Pemohon:</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {[
                { label: 'No. Identitas', val: useIdentitas, set: setUseIdentitas },
                { label: 'Kelas', val: useKelas, set: setUseKelas },
                { label: 'Tahun Ajaran', val: useTahun, set: setUseTahun },
                { label: 'Tempat, Tgl Lahir', val: useTtl, set: setUseTtl },
                { label: 'Alamat', val: useAlamat, set: setUseAlamat },
                { label: 'Instansi', val: useInstansi, set: setUseInstansi },
                { label: 'Keperluan', val: useKeperluan, set: setUseKeperluan },
                { label: 'Hari & Tanggal', val: useWaktu, set: setUseWaktu },
              ].map((item) => (
                <label
                  key={item.label}
                  className="flex items-center gap-2 bg-white px-2.5 py-2 rounded-lg border border-slate-200 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={item.val}
                    onChange={(e) => item.set(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="font-medium text-slate-700 truncate">{item.label}</span>
                </label>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="tpl-lbl-kep" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Label Kolom Keperluan
                </label>
                <input
                  id="tpl-lbl-kep"
                  type="text"
                  maxLength={FIELD_LIMITS.templateLabel}
                  value={lblKeperluan}
                  onChange={(e) => setLblKeperluan(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                />
              </div>
              <div>
                <label htmlFor="tpl-lbl-waktu" className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Label Kolom Hari &amp; Tanggal
                </label>
                <input
                  id="tpl-lbl-waktu"
                  type="text"
                  maxLength={FIELD_LIMITS.templateLabel}
                  value={lblWaktu}
                  onChange={(e) => setLblWaktu(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-xs bg-white"
                />
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="tpl-isi" className="block text-xs font-bold text-slate-700 mb-1.5">
              Format Isi Surat <span className="text-rose-600">*</span>
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {PLACEHOLDERS.map((tok) => (
                <button
                  key={tok}
                  type="button"
                  onClick={() => insertToken(tok)}
                  className="px-2 py-1 bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 rounded-md text-[11px] font-mono font-semibold transition-colors cursor-pointer"
                >
                  +{tok}
                </button>
              ))}
            </div>
            <textarea
              ref={isiRef}
              id="tpl-isi"
              rows={9}
              required
              minLength={10}
              maxLength={FIELD_LIMITS.templateIsi}
              value={isi}
              onChange={(e) => setIsi(e.target.value)}
              placeholder="Tulis susunan kalimat isi surat di sini..."
              className="w-full px-4 py-3 field-input rounded-2xl text-xs font-mono leading-relaxed"
            />
          </div>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-sm font-bold rounded-xl cursor-pointer"
            >
              {saving ? 'Menyimpan...' : editId ? 'Perbarui Format Surat' : 'Simpan Format Surat'}
            </button>
            <button
              type="button"
              onClick={() => onPreviewPDF({ nama, judul, kode, isi })}
              className="inline-flex items-center gap-1.5 px-4 py-3 bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 text-xs font-bold rounded-xl cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-rose-600" />
              Tes PDF
            </button>
            {editId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-3 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Batal
              </button>
            )}
          </div>
        </form>

        <div className="surface-card rounded-3xl p-6 lg:col-span-5 h-fit">
          <div className="pb-3 mb-4 border-b border-slate-100">
            <h2 className="text-base font-bold text-slate-900">Daftar Format Surat Tambahan</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Format surat buatan Admin yang aktif pada formulir publik.
            </p>
          </div>
          {templates.length === 0 ? (
            <div className="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-500">
              Belum ada format surat tambahan.
            </div>
          ) : (
            <div className="space-y-3">
              {templates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 text-xs">{tpl.nama}</div>
                    <div className="text-[11px] font-mono text-teal-700 mt-0.5">
                      Kode: {tpl.kode || 'PP.00.6'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleEdit(tpl)}
                      aria-label={`Edit format ${tpl.nama}`}
                      className="p-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(tpl.id)}
                      aria-label={`Hapus format ${tpl.nama}`}
                      className="p-1.5 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
