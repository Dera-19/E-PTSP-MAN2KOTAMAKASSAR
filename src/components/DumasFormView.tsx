import React, { useState } from 'react';
import { Loader2, MessageSquareWarning, Send } from 'lucide-react';
import { DUMAS_JENIS_LABEL, FIELD_LIMITS } from '../types';
import { createLetterRequest } from '../lib/dataService';
import {
  encodeDumasMeta,
  formatIsoDateIndo,
  getKodeBulanTahunSekarang,
  getTanggalHariIniIndo,
} from '../lib/letterLogic';

interface Props {
  onBack: () => void;
  onSuccess: (title: string, kode: string, wa: string, subtitle: string) => void;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function DumasFormView({ onBack, onSuccess, onToast }: Props) {
  const [tanggalIso, setTanggalIso] = useState(getTodayIso);
  const [nama, setNama] = useState('');
  const [kontak, setKontak] = useState('');
  const [kejadian, setKejadian] = useState('');
  const [saran, setSaran] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const resetForm = () => {
    setTanggalIso(getTodayIso());
    setNama('');
    setKontak('');
    setKejadian('');
    setSaran('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim() || nama.trim().length < 2) {
      onToast('Nama lengkap pelapor wajib diisi (minimal 2 karakter).', 'warning');
      return;
    }
    if (!kontak.trim() || kontak.trim().length < 6) {
      onToast('No. HP / WhatsApp wajib diisi dengan benar (minimal 6 angka).', 'warning');
      return;
    }
    if (!kejadian.trim()) {
      onToast('Silakan ceritakan kejadian atau keluhan Anda.', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const now = new Date();
      const tanggalAduan = tanggalIso ? formatIsoDateIndo(tanggalIso) : getTanggalHariIniIndo(now);
      const id = `DM-${now.getTime()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

      const encodedMeta = encodeDumasMeta({
        tanggalAduan,
        kejadian: kejadian.trim(),
        saran: saran.trim(),
      });

      const kodeReg = await createLetterRequest(
        {
          id,
          kodeReg: '',
          noUrut: '001',
          kodeKlasifikasi: 'DUMAS',
          bulanTahun: getKodeBulanTahunSekarang(now),
          jenis: DUMAS_JENIS_LABEL,
          customTemplateId: '',
          nama: nama.trim(),
          identitas: '',
          namaOrtu: '',
          kelas: '',
          tahunAjaran: '',
          ttl: '',
          instansi: 'MAN 2 Kota Makassar',
          jenjang: '',
          jenisPpl: '',
          prodi: '',
          noKemenag: '',
          tglKemenag: '',
          siswaRekomendasi: encodedMeta,
          tglPenelitian: '',
          lombaHariTanggal: '',
          lombaJamMulai: '',
          lombaJamSelesai: '',
          izinHariTanggal: '',
          jamKeluar: '',
          jamKembali: '',
          alamat: '',
          keperluan: '',
          kontak: kontak.trim().slice(0, FIELD_LIMITS.kontak),
          buktiName: '',
          buktiType: '',
          buktiData: '',
          tanggalPengajuan: tanggalAduan,
          tanggalCetak: tanggalAduan,
          timestamp: now.getTime(),
          status: 'Menunggu Diproses',
        },
        { serviceCode: 'SRT', date: now }
      );

      const submittedWa = kontak.trim();
      resetForm();
      onSuccess(
        'Pengaduan Masyarakat Terkirim',
        kodeReg,
        submittedWa,
        'Simpan kode registrasi di atas untuk memantau tindak lanjut pengaduan Anda melalui menu Lacak Layanan.'
      );
    } catch (err) {
      console.error('Failed to submit Dumas:', err);
      const code = (err as { code?: string } | null)?.code || '';
      const msg = String((err as { message?: string } | null)?.message || '').toLowerCase();
      if (code === 'permission-denied' || msg.includes('permission')) {
        onToast('Pengaduan ditolak oleh sistem keamanan database. Hubungi admin untuk memeriksa izin pengajuan.', 'error');
      } else if (code === 'resource-exhausted' || msg.includes('quota')) {
        onToast('Layanan sedang mencapai batas harian. Silakan coba beberapa saat lagi atau hubungi admin.', 'error');
      } else if (code === 'unavailable' || msg.includes('offline') || msg.includes('network')) {
        onToast('Koneksi internet terputus. Periksa jaringan Anda lalu coba kirim ulang.', 'error');
      } else {
        onToast('Gagal mengirim pengaduan. Periksa isian dan koneksi Anda lalu coba lagi.', 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="py-7 px-4 sm:px-6 max-w-3xl mx-auto view-enter">
      <div className="mb-6">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700 mb-1.5">
          <MessageSquareWarning className="w-4 h-4" />
          <span>Layanan Pengaduan Masyarakat</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Dumas (Aduan Masyarakat)
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Sampaikan laporan, keluhan, atau saran perbaikan layanan PTSP MAN 2 Kota Makassar. Data Anda akan tercatat dalam format resmi Formulir Pengaduan Masyarakat.
        </p>
      </div>

      <div className="surface-card rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs">
        <form onSubmit={handleSubmit} className="p-5 sm:p-7 space-y-7">
          {/* 1. DATA PELAPOR */}
          <section className="space-y-4">
            <div className="bg-emerald-900 text-white px-4 py-2.5 rounded-lg text-xs font-bold tracking-wide uppercase">
              1. Data Pelapor
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="dumas-tanggal" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Tanggal Aduan <span className="text-rose-600">*</span>
                </label>
                <input
                  id="dumas-tanggal"
                  type="date"
                  required
                  value={tanggalIso}
                  onChange={(e) => setTanggalIso(e.target.value)}
                  className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm"
                />
                {tanggalIso && (
                  <p className="text-[11px] text-slate-500 mt-1">
                    Tercetak: <span className="font-medium text-slate-700">{formatIsoDateIndo(tanggalIso)}</span>
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="dumas-kontak" className="block text-xs font-bold text-slate-700 mb-1.5">
                  No. HP / WhatsApp <span className="text-rose-600">*</span>
                </label>
                <input
                  id="dumas-kontak"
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
                  className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm font-mono"
                />
                <p className="text-[11px] text-slate-500 mt-1">Wajib angka saja (tanpa huruf atau simbol).</p>
              </div>
            </div>

            <div>
              <label htmlFor="dumas-nama" className="block text-xs font-bold text-slate-700 mb-1.5">
                Nama Lengkap <span className="text-rose-600">*</span>
              </label>
              <input
                id="dumas-nama"
                type="text"
                required
                maxLength={FIELD_LIMITS.nama}
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Masukkan nama lengkap pelapor"
                className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm"
              />
            </div>
          </section>

          {/* 2. ISI PENGADUAN / KELUHAN */}
          <section className="space-y-4">
            <div className="bg-emerald-900 text-white px-4 py-2.5 rounded-lg text-xs font-bold tracking-wide uppercase">
              2. Isi Pengaduan / Keluhan
            </div>

            <div>
              <label htmlFor="dumas-kejadian" className="block text-xs font-bold text-slate-700 mb-1.5">
                Ceritakan Kejadian / Keluhan Anda <span className="text-rose-600">*</span>
              </label>
              <textarea
                id="dumas-kejadian"
                rows={6}
                required
                maxLength={2400}
                value={kejadian}
                onChange={(e) => setKejadian(e.target.value)}
                placeholder="Uraikan secara jelas kronologi kejadian, waktu, lokasi, atau keluhan yang dialami..."
                className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm leading-relaxed"
              />
              <div className="flex justify-end mt-1">
                <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                  {kejadian.length}/2400
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="dumas-saran" className="block text-xs font-bold text-slate-700 mb-1.5">
                Saran / Harapan Perbaikan
              </label>
              <textarea
                id="dumas-saran"
                rows={4}
                maxLength={1200}
                value={saran}
                onChange={(e) => setSaran(e.target.value)}
                placeholder="Tuliskan saran atau harapan perbaikan yang diinginkan (opsional)..."
                className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm leading-relaxed"
              />
              <div className="flex justify-end mt-1">
                <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                  {saran.length}/1200
                </span>
              </div>
            </div>
          </section>

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-3 bg-emerald-700 hover:bg-emerald-800 disabled:bg-emerald-400 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2 text-sm cursor-pointer shadow-xs"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {submitting ? 'Mengirim Pengaduan...' : 'Kirim Pengaduan'}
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
