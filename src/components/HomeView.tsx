import {
  BadgeCheck,
  CalendarOff,
  Copy,
  Eye,
  FileSignature,
  Layers,
  MessageCircle,
  SearchCheck,
  Send,
  Zap,
} from 'lucide-react';
import { AppTab, NARAHUBUNG_WA } from '../types';
import { formatWhatsAppUrl } from '../lib/letterLogic';

interface Props {
  onNavigate: (tab: AppTab) => void;
  onCopyPhone: (phone: string, label: string) => void;
}

export function HomeView({ onNavigate, onCopyPhone }: Props) {
  return (
    <div className="min-h-full bg-beranda-custom flex flex-col overflow-hidden view-enter">
      <div className="flex-1 flex flex-col items-center justify-between max-w-5xl w-full mx-auto px-5 sm:px-8 pt-6 pb-5 sm:pt-10 sm:pb-7 text-center">
        <div className="flex-1 flex flex-col items-center justify-center w-full py-2">
          {/* Logo MAN 2 Kota Makassar */}
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-[1.75rem] bg-white border border-white/80 ring-4 ring-white/15 flex items-center justify-center p-2.5 mb-6 shadow-[0_0_40px_rgba(163,230,53,0.18)]">
            <img
              src="/assets/aistudio/images__1__34cdaa64.jpg"
              alt="Logo MAN 2 Kota Makassar"
              className="w-full h-full object-contain"
            />
          </div>

          {/* Welcome Pill */}
          <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white/10 border border-white/25 text-xs sm:text-sm font-semibold text-white mb-5 backdrop-blur-sm">
            <span className="w-2 h-2 rounded-full bg-lime-300 shrink-0" aria-hidden="true" />
            <span>Selamat Datang • Portal Layanan Digital Resmi</span>
          </div>

          {/* Main Heading */}
          <h1 className="flex flex-col items-center mb-4">
            <span className="text-5xl sm:text-6xl md:text-[4.5rem] font-extrabold text-white tracking-tight leading-none">
              E-PTSP
            </span>
            <span className="text-2xl sm:text-4xl md:text-[2.5rem] font-extrabold bg-gradient-to-r from-lime-200 via-lime-200 to-emerald-200 bg-clip-text text-transparent tracking-normal sm:tracking-tight leading-tight mt-2">
              MAN 2 Kota Makassar
            </span>
          </h1>

          {/* CERIA Tagline */}
          <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm sm:text-base md:text-lg max-w-3xl">
            <span className="font-extrabold text-lime-300 tracking-widest">
              &ldquo;CERIA&rdquo;
            </span>
            <span className="italic font-medium text-white/95">
              Cepat, Efektif, Ramah, Integritas, Adaptif
            </span>
          </p>

          {/* Subtle Gradient Divider */}
          <div
            aria-hidden="true"
            className="h-0.5 w-28 bg-gradient-to-r from-transparent via-lime-300/80 to-transparent my-5"
          />

          {/* Description */}
          <p className="max-w-2xl text-emerald-50/95 text-sm sm:text-base md:text-[1.0625rem] leading-relaxed mb-6">
            Pelayanan Terpadu Satu Pintu Digital.
            <br />
            Wujudkan pelayanan administrasi madrasah berbasis digital yang mudah diakses, transparan, akuntabel, dan terintegrasi dalam satu pintu.
          </p>

          {/* 3 Compact Feature Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 mb-8">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs sm:text-sm font-semibold text-white">
              <Zap className="w-3.5 h-3.5 text-lime-300 shrink-0" />
              <span>Cepat &amp; Praktis</span>
            </div>
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs sm:text-sm font-semibold text-white">
              <Eye className="w-3.5 h-3.5 text-lime-300 shrink-0" />
              <span>Transparan</span>
            </div>
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs sm:text-sm font-semibold text-white">
              <Layers className="w-3.5 h-3.5 text-lime-300 shrink-0" />
              <span>Terintegrasi Digital</span>
            </div>
          </div>

          {/* Primary Action Buttons */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap gap-3 justify-center items-stretch sm:items-center w-full max-w-3xl">
            <button
              type="button"
              onClick={() => onNavigate('user')}
              className="px-6 py-3.5 bg-gradient-to-r from-lime-300 to-emerald-300 hover:from-lime-200 hover:to-emerald-200 text-emerald-950 font-extrabold rounded-xl transition-colors flex items-center justify-center gap-2 text-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Pengiriman Surat/Proposal
            </button>

            <button
              type="button"
              onClick={() => onNavigate('req-user')}
              className="px-6 py-3.5 bg-gradient-to-r from-lime-300 to-emerald-300 hover:from-lime-200 hover:to-emerald-200 text-emerald-950 font-extrabold rounded-xl transition-colors flex items-center justify-center gap-2 text-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSignature className="w-4 h-4" />
              Permohonan Surat
            </button>

            <button
              type="button"
              onClick={() => onNavigate('legalisir')}
              className="px-6 py-3.5 bg-gradient-to-r from-lime-300 to-emerald-300 hover:from-lime-200 hover:to-emerald-200 text-emerald-950 font-extrabold rounded-xl transition-colors flex items-center justify-center gap-2 text-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BadgeCheck className="w-4 h-4" />
              Legalisasi Ijazah/Rapor
            </button>

            <button
              type="button"
              onClick={() => onNavigate('cuti')}
              className="px-6 py-3.5 bg-gradient-to-r from-lime-300 to-emerald-300 hover:from-lime-200 hover:to-emerald-200 text-emerald-950 font-extrabold rounded-xl transition-colors flex items-center justify-center gap-2 text-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CalendarOff className="w-4 h-4" />
              Pengajuan Cuti
            </button>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('tracking')}
            className="mt-4 inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-lime-200 hover:text-white underline underline-offset-4 cursor-pointer transition-colors"
          >
            <SearchCheck className="w-4 h-4" />
            <span>Sudah mengajukan? Cek Lacak Layanan Anda di sini</span>
          </button>
        </div>

        <footer className="mt-6 pt-4 border-t border-white/15 w-full max-w-3xl flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-emerald-100/90">
          <span>
            Narahubung Tata Usaha:{' '}
            <strong className="font-mono text-white tabular-nums">{NARAHUBUNG_WA}</strong>
          </span>
          <span aria-hidden="true" className="text-white/30">·</span>
          <a
            href={formatWhatsAppUrl(NARAHUBUNG_WA)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-semibold text-lime-200 hover:text-white underline-offset-4 hover:underline"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            Chat WhatsApp
          </a>
          <span aria-hidden="true" className="text-white/30">·</span>
          <button
            type="button"
            onClick={() => onCopyPhone(NARAHUBUNG_WA, 'Nomor narahubung')}
            className="inline-flex items-center gap-1.5 font-semibold text-white hover:text-lime-200 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            Salin Nomor
          </button>
        </footer>
      </div>
    </div>
  );
}
