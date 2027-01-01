import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileWarning,
  MessageCircle,
  Wallet,
} from 'lucide-react';
import { NARAHUBUNG_WA } from '../types';
import { formatWhatsAppUrl } from '../lib/letterLogic';

interface Props {
  onBack: () => void;
}

const PERSYARATAN_ITEMS = [
  'Pemohon adalah pemilik Ijazah/STTB atau penerima kuasa (melampirkan surat kuasa bermeterai jika dikuasakan).',
  'Fotokopi/legalisir Ijazah/STTB (jika ada), buku rapor asli, dan/atau dokumen pendukung lain yang terkait.',
  'Pasfoto terbaru berlatar belakang merah ukuran 3x4 cm sebanyak 2 (dua) lembar dan meterai Rp10.000 sebanyak 2 (dua) lembar.',
  'Surat Keterangan Kehilangan dari pihak Kepolisian.',
  'Formulir permohonan dan Surat Pernyataan Tanggung Jawab Mutlak (SPTJM) yang diisi saat pengajuan.',
];

const PROSEDUR_ITEMS = [
  'Pemohon menyampaikan permohonan ke PTSP dengan menyerahkan berkas persyaratan serta mengisi formulir permohonan dan SPTJM.',
  'Petugas memverifikasi kelengkapan berkas, membuat draf Surat Keterangan Pengganti Ijazah/STTB, dan meneruskannya untuk ditandatangani Kepala Madrasah.',
  'Dokumen dimintakan tanda tangan mengetahui kepada Kepala Kantor Kementerian Agama Kota Makassar.',
  'Petugas menyerahkan Surat Keterangan Pengganti Ijazah/STTB yang telah lengkap ditandatangani kepada pemohon setelah pemohon menandatangani bukti tanda terima.',
];

export function PenggantiIjazahView({ onBack }: Props) {
  return (
    <div className="min-h-full bg-slate-50/70 py-7 px-4 sm:px-6 view-enter">
      <div className="max-w-4xl mx-auto rounded-2xl shadow-sm border border-slate-200/90 overflow-hidden">
        {/* Hero Banner */}
        <div className="bg-gradient-to-br from-emerald-950 via-teal-900 to-emerald-800 p-6 sm:p-8 text-white">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-100 hover:text-white mb-4 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Beranda</span>
          </button>

          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <FileWarning className="w-6 h-6 text-lime-200" />
            </div>
            <div>
              <p className="text-xs font-medium text-lime-200 mb-1">
                Layanan Akademik &amp; Alumni · MAN 2 Kota Makassar
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                Layanan Surat Keterangan Pengganti Ijazah/STTB
              </h1>
              <p className="text-xs sm:text-sm text-emerald-100/85 mt-1.5">
                Informasi persyaratan, prosedur pengajuan, estimasi waktu penyelesaian, dan biaya layanan.
              </p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="bg-white p-6 sm:p-8 space-y-7">
          {/* Persyaratan */}
          <section aria-labelledby="pi-persyaratan-title" className="space-y-3">
            <h2
              id="pi-persyaratan-title"
              className="text-base sm:text-lg font-extrabold text-emerald-950 tracking-tight"
            >
              Persyaratan
            </h2>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 sm:p-5">
              <ul className="space-y-3 text-sm text-slate-700 leading-relaxed">
                {PERSYARATAN_ITEMS.map((text, idx) => (
                  <li key={idx} className="flex items-start gap-3">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-1 shrink-0" />
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Prosedur */}
          <section aria-labelledby="pi-prosedur-title" className="space-y-3">
            <h2
              id="pi-prosedur-title"
              className="text-base sm:text-lg font-extrabold text-emerald-950 tracking-tight"
            >
              Prosedur
            </h2>
            <ol className="space-y-3 text-sm text-slate-700 leading-relaxed">
              {PROSEDUR_ITEMS.map((text, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3.5 rounded-xl border border-slate-200 bg-white p-4"
                >
                  <span className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span className="pt-0.5">{text}</span>
                </li>
              ))}
            </ol>
          </section>

          {/* Estimasi Waktu & Biaya */}
          <section
            aria-labelledby="pi-waktu-biaya-title"
            className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 space-y-3"
          >
            <h2
              id="pi-waktu-biaya-title"
              className="text-base font-extrabold text-emerald-950 tracking-tight"
            >
              Estimasi Waktu &amp; Biaya
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="flex items-center gap-3 bg-white border border-emerald-100 rounded-xl p-4">
                <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-500">Estimasi Waktu</div>
                  <div className="font-bold text-slate-900">
                    1 hari kerja (jika seluruh persyaratan terpenuhi).
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 bg-white border border-emerald-100 rounded-xl p-4">
                <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                  <Wallet className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-slate-500">Biaya</div>
                  <div className="font-bold text-slate-900">Gratis (Rp0,-).</div>
                </div>
              </div>
            </div>
          </section>

          {/* Actions */}
          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <a
              href={formatWhatsAppUrl(NARAHUBUNG_WA)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 py-3 px-5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2 text-sm"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Tanya / Konfirmasi via WhatsApp PTSP</span>
            </a>
            <button
              type="button"
              onClick={onBack}
              className="px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors text-sm cursor-pointer"
            >
              Kembali
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
