import React, { useMemo, useRef, useState } from 'react';
import { CheckCircle2, Edit3, FileText, Lock, Sparkles, Trash2, Wand2 } from 'lucide-react';
import {
  CustomTemplate,
  FIELD_LIMITS,
  KODE_SURAT_OPTIONS,
  SAMPLE_TEMPLATE_TEXT,
} from '../types';
import { convertCopiedTemplateText, detectTemplateFields } from '../lib/letterLogic';

interface Props {
  templates: CustomTemplate[];
  onSave: (tpl: Omit<CustomTemplate, 'createdAt' | 'updatedAt'>, isExisting: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onPreviewPDF: (tpl: Pick<CustomTemplate, 'nama' | 'judul' | 'kode' | 'isi'>) => void;
  canDelete?: boolean;
  readOnly?: boolean;
}

const PLACEHOLDERS = [
  '{nama}',
  '{identitas}',
  '{nisn}',
  '{nip}',
  '{pangkat_golongan}',
  '{nama_ortu}',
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

function toTitleCaseFromHeading(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function AdminTemplatesView({
  templates,
  onSave,
  onDelete,
  onPreviewPDF,
  canDelete = true,
  readOnly = false,
}: Props) {
  const [editId, setEditId] = useState('');
  const [nama, setNama] = useState('');
  const [judul, setJudul] = useState('');
  const [kode, setKode] = useState('PP.00.6');
  const [lblNama, setLblNama] = useState('Nama Lengkap');
  const [lblIdentitas, setLblIdentitas] = useState('NISN / NIM / NIP');
  const [lblKeperluan, setLblKeperluan] = useState('Keperluan / Keterangan');
  const [lblWaktu, setLblWaktu] = useState('Hari / Tanggal Pelaksanaan');
  const [useIdentitas, setUseIdentitas] = useState(false);
  const [useNisn, setUseNisn] = useState(false);
  const [useNip, setUseNip] = useState(false);
  const [usePangkatGolongan, setUsePangkatGolongan] = useState(false);
  const [useNamaOrtu, setUseNamaOrtu] = useState(false);
  const [useKelas, setUseKelas] = useState(false);
  const [useTahun, setUseTahun] = useState(false);
  const [useTtl, setUseTtl] = useState(false);
  const [useAlamat, setUseAlamat] = useState(false);
  const [useInstansi, setUseInstansi] = useState(false);
  const [useKeperluan, setUseKeperluan] = useState(false);
  const [useWaktu, setUseWaktu] = useState(false);
  const [isi, setIsi] = useState('');
  const [saving, setSaving] = useState(false);
  const [syncNotice, setSyncNotice] = useState('');
  const isiRef = useRef<HTMLTextAreaElement>(null);

  const activeFieldLabels = useMemo(() => {
    const list: string[] = [lblNama.trim() || 'Nama Lengkap'];
    if (useIdentitas) list.push(lblIdentitas.trim() || 'NISN / NIM / NIP');
    if (useNisn) list.push('NISN');
    if (useNip) list.push('NIP');
    if (usePangkatGolongan) list.push('Pangkat / Golongan');
    if (useNamaOrtu) list.push('Nama Orang Tua / Wali');
    if (useKelas) list.push('Kelas');
    if (useTahun) list.push('Tahun Ajaran');
    if (useTtl) list.push('Tempat, Tgl Lahir');
    if (useAlamat) list.push('Alamat');
    if (useInstansi) list.push('Instansi');
    if (useKeperluan) list.push(lblKeperluan.trim() || 'Keperluan / Keterangan');
    if (useWaktu) list.push(lblWaktu.trim() || 'Hari / Tanggal Pelaksanaan');
    list.push('Nomor WhatsApp');
    return list;
  }, [
    lblNama,
    lblIdentitas,
    lblKeperluan,
    lblWaktu,
    useIdentitas,
    useNisn,
    useNip,
    usePangkatGolongan,
    useNamaOrtu,
    useKelas,
    useTahun,
    useTtl,
    useAlamat,
    useInstansi,
    useKeperluan,
    useWaktu,
  ]);

  const applyDetectedFlags = (rawIsi: string) => {
    const d = detectTemplateFields(rawIsi);
    setUseIdentitas(d.useIdentitas);
    setUseNisn(d.useNisn);
    setUseNip(d.useNip);
    setUsePangkatGolongan(d.usePangkatGolongan);
    setUseNamaOrtu(d.useNamaOrtu);
    setUseKelas(d.useKelas);
    setUseTahun(d.useTahun);
    setUseTtl(d.useTtl);
    setUseAlamat(d.useAlamat);
    setUseInstansi(d.useInstansi);
    setUseKeperluan(d.useKeperluan);
    setUseWaktu(d.useWaktu);
    return d;
  };

  const toggleTokenField = (
    token: string,
    defaultLine: string,
    checked: boolean,
    setter: (v: boolean) => void
  ) => {
    setter(checked);
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const tokenRegex = new RegExp(escaped, 'i');
    if (checked) {
      if (!tokenRegex.test(isi)) {
        setIsi((prev) => (prev.trim() ? `${prev.replace(/\s+$/, '')}\n${defaultLine}` : defaultLine));
      }
    } else if (tokenRegex.test(isi)) {
      const cleaned = isi
        .split('\n')
        .filter((line) => !(tokenRegex.test(line) && line.trim() === defaultLine.trim()))
        .join('\n')
        .replace(new RegExp(escaped, 'gi'), '');
      setIsi(cleaned);
    }
  };

  const runSmartConvert = (rawText: string, mode: 'paste' | 'manual') => {
    const result = convertCopiedTemplateText(rawText);
    setIsi(result.text);
    setUseIdentitas(result.detected.useIdentitas);
    setUseNisn(result.detected.useNisn);
    setUseNip(result.detected.useNip);
    setUsePangkatGolongan(result.detected.usePangkatGolongan);
    setUseNamaOrtu(result.detected.useNamaOrtu);
    setUseKelas(result.detected.useKelas);
    setUseTahun(result.detected.useTahun);
    setUseTtl(result.detected.useTtl);
    setUseAlamat(result.detected.useAlamat);
    setUseInstansi(result.detected.useInstansi);
    setUseKeperluan(result.detected.useKeperluan);
    setUseWaktu(result.detected.useWaktu);

    if (result.suggestedLblIdentitas) {
      setLblIdentitas(result.suggestedLblIdentitas);
    }
    if (result.suggestedJudul) {
      if (!judul.trim()) setJudul(result.suggestedJudul);
      if (!nama.trim()) setNama(toTitleCaseFromHeading(result.suggestedJudul));
    }

    const totalTokens = result.detected.tokens.length;
    if (totalTokens > 0 || result.convertedCount > 0) {
      setSyncNotice(
        `${mode === 'paste' ? 'Template berhasil ditempel.' : 'Deteksi selesai.'} ` +
          `${result.convertedCount > 0 ? `${result.convertedCount} baris identitas otomatis diubah ke kolom isian. ` : ''}` +
          `Form pemohon disesuaikan otomatis (${totalTokens} penanda terdeteksi).`
      );
    } else {
      setSyncNotice(
        'Belum ada kolom identitas pemohon terdeteksi di isi template. Pemohon hanya mengisi Nama Lengkap & Nomor WhatsApp, atau klik tombol +{token} di bawah untuk menambahkan kolom isian.'
      );
    }
  };

  const resetForm = () => {
    setEditId('');
    setNama('');
    setJudul('');
    setKode('PP.00.6');
    setLblNama('Nama Lengkap');
    setLblIdentitas('NISN / NIM / NIP');
    setLblKeperluan('Keperluan / Keterangan');
    setLblWaktu('Hari / Tanggal Pelaksanaan');
    setUseIdentitas(false);
    setUseNisn(false);
    setUseNip(false);
    setUsePangkatGolongan(false);
    setUseNamaOrtu(false);
    setUseKelas(false);
    setUseTahun(false);
    setUseTtl(false);
    setUseAlamat(false);
    setUseInstansi(false);
    setUseKeperluan(false);
    setUseWaktu(false);
    setIsi('');
    setSyncNotice('');
  };

  const handleEdit = (tpl: CustomTemplate) => {
    const d = detectTemplateFields(tpl.isi);
    setEditId(tpl.id);
    setNama(tpl.nama);
    setJudul(tpl.judul);
    setKode(tpl.kode || 'PP.00.6');
    setLblNama(tpl.lblNama || 'Nama Lengkap');
    setLblIdentitas(tpl.lblIdentitas || 'NISN / NIM / NIP');
    setLblKeperluan(tpl.lblKeperluan || 'Keperluan / Keterangan');
    setLblWaktu(tpl.lblWaktu || 'Hari / Tanggal Pelaksanaan');
    setUseIdentitas(Boolean(tpl.useIdentitas));
    setUseNisn(d.useNisn);
    setUseNip(d.useNip);
    setUsePangkatGolongan(d.usePangkatGolongan);
    setUseNamaOrtu(d.useNamaOrtu);
    setUseKelas(Boolean(tpl.useKelas));
    setUseTahun(Boolean(tpl.useTahun));
    setUseTtl(Boolean(tpl.useTtl));
    setUseAlamat(Boolean(tpl.useAlamat));
    setUseInstansi(Boolean(tpl.useInstansi));
    setUseKeperluan(Boolean(tpl.useKeperluan));
    setUseWaktu(Boolean(tpl.useWaktu));
    setIsi(tpl.isi);
    setSyncNotice('');
  };

  const insertToken = (token: string) => {
    const el = isiRef.current;
    let next = '';
    if (!el) {
      next = isi + token;
      setIsi(next);
      applyDetectedFlags(next);
      return;
    }
    const start = el.selectionStart || 0;
    const end = el.selectionEnd || 0;
    next = isi.slice(0, start) + token + isi.slice(end);
    setIsi(next);
    applyDetectedFlags(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = e.clipboardData.getData('text');
    if (!pasted) return;
    // Only auto-convert full template paste when pasting into empty textarea or pasting multi-line content
    if (!isi.trim() || pasted.includes('\n')) {
      e.preventDefault();
      const el = isiRef.current;
      const start = el?.selectionStart ?? isi.length;
      const end = el?.selectionEnd ?? isi.length;
      const combined = isi.slice(0, start) + pasted + isi.slice(end);
      runSmartConvert(combined, 'paste');
    }
  };

  const fillSample = () => {
    setNama('Surat Keterangan Berkelakuan Baik');
    setJudul('SURAT KETERANGAN BERKELAKUAN BAIK');
    setKode('PP.00.6');
    setIsi(SAMPLE_TEMPLATE_TEXT);
    const d = applyDetectedFlags(SAMPLE_TEMPLATE_TEXT);
    setSyncNotice(
      `Contoh dimuat. Form pemohon disesuaikan otomatis (${d.tokens.length} penanda terdeteksi).`
    );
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
          Cukup salin dan tempel template surat; sistem otomatis menyesuaikan kolom identitas pemohon sementara isi surat lainnya tetap mengikuti template.
        </p>
      </div>

      {readOnly && (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
          <Lock className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Mode Hanya Lihat:</strong> Akun Anda memiliki pembatasan <em>Tidak Bisa Mengedit</em>. Anda hanya dapat melihat daftar dan pratinjau PDF format surat tambahan tanpa dapat menambah, mengubah, atau menghapus format surat.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {!readOnly && (
        <form onSubmit={handleSubmit} className="surface-card rounded-3xl p-6 lg:col-span-7 space-y-5">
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

          {/* Step 1: Paste Template */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="tpl-isi" className="block text-xs font-bold text-slate-800">
                1. Tempel (Copy-Paste) Template Isi Surat <span className="text-rose-600">*</span>
              </label>
              <button
                type="button"
                onClick={() => runSmartConvert(isi, 'manual')}
                disabled={!isi.trim()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 text-white text-[11px] font-bold rounded-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <Wand2 className="w-3.5 h-3.5" />
                Deteksi &amp; Sesuaikan Form
              </button>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              Baris seperti <span className="font-mono text-slate-700">Nama : ...</span>,{' '}
              <span className="font-mono text-slate-700">NISN : ...</span>, atau{' '}
              <span className="font-mono text-slate-700">[kelas]</span> otomatis diubah menjadi kolom isian pemohon saat ditempel. Kalimat lain tetap utuh mengikuti template.
            </p>
            <textarea
              ref={isiRef}
              id="tpl-isi"
              rows={9}
              required
              minLength={10}
              maxLength={FIELD_LIMITS.templateIsi}
              value={isi}
              onPaste={handlePaste}
              onChange={(e) => setIsi(e.target.value)}
              placeholder={`Tempel template surat Anda di sini, contoh:\n\nYang bertanda tangan di bawah ini menerangkan bahwa:\nNama Lengkap : .......\nNISN : .......\nKelas : .......\n\nAdalah benar murid MAN 2 Kota Makassar...`}
              className="w-full px-4 py-3 field-input rounded-2xl text-xs font-mono leading-relaxed"
            />
            <div className="flex flex-wrap gap-1.5 pt-0.5">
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
            {syncNotice && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs leading-relaxed">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>{syncNotice}</span>
              </div>
            )}
          </div>

          {/* Step 2: Jenis & Identitas Surat */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label htmlFor="tpl-nama" className="block text-xs font-bold text-slate-700 mb-1.5">
                2. Nama Jenis Surat <span className="text-rose-600">*</span>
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

          {/* Step 3: Auto-synced Applicant Fields */}
          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
            <div className="text-xs font-bold text-slate-800">
              3. Kolom Identitas Pemohon yang Aktif (Otomatis Sesuai Template):
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              {[
                { label: 'No. Identitas', val: useIdentitas, onChange: setUseIdentitas },
                {
                  label: 'NISN',
                  val: useNisn,
                  onChange: (v: boolean) => toggleTokenField('{nisn}', 'NISN : {nisn}', v, setUseNisn),
                },
                {
                  label: 'NIP',
                  val: useNip,
                  onChange: (v: boolean) => toggleTokenField('{nip}', 'NIP : {nip}', v, setUseNip),
                },
                {
                  label: 'Pangkat / Golongan',
                  val: usePangkatGolongan,
                  onChange: (v: boolean) =>
                    toggleTokenField(
                      '{pangkat_golongan}',
                      'Pangkat / Golongan : {pangkat_golongan}',
                      v,
                      setUsePangkatGolongan
                    ),
                },
                {
                  label: 'Nama Orang Tua / Wali',
                  val: useNamaOrtu,
                  onChange: (v: boolean) =>
                    toggleTokenField(
                      '{nama_ortu}',
                      'Nama Orang Tua / Wali : {nama_ortu}',
                      v,
                      setUseNamaOrtu
                    ),
                },
                { label: 'Kelas', val: useKelas, onChange: setUseKelas },
                { label: 'Tahun Ajaran', val: useTahun, onChange: setUseTahun },
                { label: 'Tempat, Tgl Lahir', val: useTtl, onChange: setUseTtl },
                { label: 'Alamat', val: useAlamat, onChange: setUseAlamat },
                { label: 'Instansi', val: useInstansi, onChange: setUseInstansi },
                { label: 'Keperluan', val: useKeperluan, onChange: setUseKeperluan },
                { label: 'Hari & Tanggal', val: useWaktu, onChange: setUseWaktu },
              ].map((item) => (
                <label
                  key={item.label}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border cursor-pointer transition-colors ${
                    item.val
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      : 'bg-white border-slate-200 text-slate-500'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={item.val}
                    onChange={(e) => item.onChange(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="font-medium leading-tight">{item.label}</span>
                </label>
              ))}
            </div>
            {(useKeperluan || useWaktu) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {useKeperluan && (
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
                )}
                {useWaktu && (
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
                )}
              </div>
            )}
            <p className="text-[11px] text-slate-600 pt-2 border-t border-slate-200/80 leading-relaxed">
              <strong className="text-slate-800">Pemohon hanya mengisi:</strong>{' '}
              {activeFieldLabels.join(', ')}. Seluruh isi &amp; redaksi surat lainnya mengikuti template.
            </p>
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
        )}

        <div className={`surface-card rounded-3xl p-6 h-fit ${readOnly ? 'lg:col-span-12' : 'lg:col-span-5'}`}>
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
              {templates.map((tpl) => {
                const d = detectTemplateFields(tpl.isi);
                const fields: string[] = [tpl.lblNama || 'Nama'];
                if (tpl.useIdentitas) fields.push(tpl.lblIdentitas || 'Identitas');
                if (d.useNisn) fields.push('NISN');
                if (d.useNip) fields.push('NIP');
                if (d.usePangkatGolongan) fields.push('Pangkat/Gol');
                if (d.useNamaOrtu) fields.push('Orang Tua/Wali');
                if (tpl.useKelas) fields.push('Kelas');
                if (tpl.useTahun) fields.push('Tahun');
                if (tpl.useTtl) fields.push('TTL');
                if (tpl.useAlamat) fields.push('Alamat');
                if (tpl.useInstansi) fields.push('Instansi');
                if (tpl.useKeperluan) fields.push('Keperluan');
                if (tpl.useWaktu) fields.push('Hari/Tgl');
                return (
                  <div
                    key={tpl.id}
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-slate-900 text-xs">{tpl.nama}</div>
                      <div className="text-[11px] font-mono text-teal-700 mt-0.5">
                        Kode: {tpl.kode || 'PP.00.6'}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1">
                        Isian: {fields.join(', ')}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onPreviewPDF(tpl)}
                        title="Pratinjau PDF format surat"
                        aria-label={`Pratinjau PDF format ${tpl.nama}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 rounded-lg text-[11px] font-semibold cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-rose-600" />
                        {readOnly && <span>Pratinjau PDF</span>}
                      </button>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => handleEdit(tpl)}
                          aria-label={`Edit format ${tpl.nama}`}
                          className="p-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-lg cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {!readOnly && canDelete && (
                        <button
                          type="button"
                          onClick={() => onDelete(tpl.id)}
                          aria-label={`Hapus format ${tpl.nama}`}
                          className="p-1.5 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
