import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowRightLeft,
  ArrowUpRight,
  BadgeCheck,
  CalendarOff,
  Copy,
  FileSignature,
  MessageCircle,
  Search,
  SearchCheck,
  Send,
  X,
} from 'lucide-react';
import { AppTab, NARAHUBUNG_WA } from '../types';
import { formatWhatsAppUrl } from '../lib/letterLogic';

interface Props {
  onNavigate: (tab: AppTab) => void;
  onCopyPhone: (phone: string, label: string) => void;
}

type ServiceFilter = 'all' | 'surat' | 'akademik' | 'kepegawaian';

interface ServiceCardItem {
  id: AppTab;
  title: string;
  tag: string;
  description: string;
  footerLabel: string;
  categories: Exclude<ServiceFilter, 'all'>[];
  Icon: typeof Send;
  iconBoxCls: string;
}

const SERVICES: ServiceCardItem[] = [
  {
    id: 'user',
    title: 'Pengiriman Surat / Proposal',
    tag: 'surat-masuk',
    description:
      'Kirim surat resmi, undangan, atau proposal kegiatan dari instansi luar langsung ke Tata Usaha madrasah.',
    footerLabel: 'Buka formulir',
    categories: ['surat'],
    Icon: Send,
    iconBoxCls: 'bg-emerald-900 text-lime-300',
  },
  {
    id: 'req-user',
    title: 'Permohonan Surat',
    tag: 'surat-keluar',
    description:
      'Ajukan surat keterangan aktif, lulus, penelitian, PPL, rekomendasi, izin lomba, atau balasan kegiatan.',
    footerLabel: 'Buka formulir',
    categories: ['surat'],
    Icon: FileSignature,
    iconBoxCls: 'bg-teal-700 text-white',
  },
  {
    id: 'legalisir',
    title: 'Legalisasi Ijazah / Rapor',
    tag: 'legalisasi',
    description:
      'Permohonan pengesahan salinan ijazah, SKHU, atau rapor siswa dan alumni MAN 2 Kota Makassar.',
    footerLabel: 'Buka formulir',
    categories: ['akademik'],
    Icon: BadgeCheck,
    iconBoxCls: 'bg-emerald-600 text-white',
  },
  {
    id: 'cuti',
    title: 'Pengajuan Cuti',
    tag: 'kepegawaian',
    description:
      'Formulir pengajuan cuti pegawai PNS sesuai format resmi dengan penerbitan dokumen PDF otomatis.',
    footerLabel: 'Buka formulir',
    categories: ['kepegawaian'],
    Icon: CalendarOff,
    iconBoxCls: 'bg-lime-300 text-emerald-950',
  },
  {
    id: 'mutasi-masuk',
    title: 'Mutasi Masuk',
    tag: 'mutasi-siswa',
    description:
      'Pendaftaran administrasi perpindahan siswa masuk ke MAN 2 Kota Makassar beserta kelengkapan berkas.',
    footerLabel: 'Buka formulir',
    categories: ['akademik'],
    Icon: ArrowRightLeft,
    iconBoxCls: 'bg-teal-950 text-emerald-200',
  },
  {
    id: 'tracking',
    title: 'Lacak Layanan',
    tag: 'pelacakan',
    description:
      'Pantau progres verifikasi, disposisi, dan unduh hasil surat menggunakan kode registrasi dan nomor WA.',
    footerLabel: 'Cek status',
    categories: ['surat', 'akademik', 'kepegawaian'],
    Icon: SearchCheck,
    iconBoxCls: 'bg-emerald-100 text-emerald-900 border border-emerald-200',
  },
];

const FILTERS: Array<{ id: ServiceFilter; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'surat', label: 'Surat & Proposal' },
  { id: 'akademik', label: 'Akademik & Alumni' },
  { id: 'kepegawaian', label: 'Kepegawaian' },
];

export function HomeView({ onNavigate, onCopyPhone }: Props) {
  const [filter, setFilter] = useState<ServiceFilter>('all');
  const [query, setQuery] = useState('');

  const filteredServices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SERVICES.filter((item) => {
      const matchCat = filter === 'all' || item.categories.includes(filter);
      if (!matchCat) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.tag.toLowerCase().includes(q)
      );
    });
  }, [filter, query]);

  return (
    <div className="min-h-full bg-white view-enter">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 sm:py-8">
        {/* Section Heading & Primary Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              Layanan Digital Madrasah
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Pelayanan Terpadu Satu Pintu &ldquo;CERIA&rdquo; — Cepat, Efektif, Ramah, Integritas, Adaptif.
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href={formatWhatsAppUrl(NARAHUBUNG_WA)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-emerald-300 text-slate-700 text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 text-emerald-700" />
              <span>Hubungi TU</span>
            </a>
            <button
              type="button"
              onClick={() => onNavigate('tracking')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-900 hover:bg-emerald-800 text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer"
            >
              <SearchCheck className="w-4 h-4 text-lime-300" />
              <span>Lacak Layanan</span>
            </button>
          </div>
        </div>

        {/* Segmented Filter Bar & Search */}
        <div className="mt-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Filter kategori layanan"
            className="inline-flex items-center border border-slate-200 rounded-lg bg-white divide-x divide-slate-200 overflow-x-auto max-w-full self-start"
          >
            {FILTERS.map((item) => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(item.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-[13px] whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-50/70 text-emerald-950 font-semibold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 font-medium'
                  }`}
                >
                  {active && (
                    <span className="w-1.5 h-1.5 rounded-full bg-lime-500 shrink-0" aria-hidden="true" />
                  )}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari layanan..."
              aria-label="Cari layanan"
              className="w-full pl-9 pr-8 py-2 rounded-lg border border-slate-200 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 transition-colors"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* 3-Column Service Card Grid */}
        {filteredServices.length > 0 ? (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredServices.map(({ id, title, tag, description, footerLabel, Icon, iconBoxCls }) => (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className="group text-left bg-slate-100 hover:bg-slate-200/75 border border-slate-200 hover:border-emerald-600/40 rounded-xl overflow-hidden flex flex-col transition-all hover:shadow-[0_8px_24px_-12px_rgba(15,23,42,0.18)] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2"
              >
                <div className="p-5 flex-1 w-full">
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${iconBoxCls}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 group-hover:text-emerald-800 transition-colors">
                      <span>{tag}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </div>

                  <h2 className="mt-4 text-[15px] font-bold text-slate-900 group-hover:text-emerald-950 transition-colors leading-snug">
                    {title}
                  </h2>
                  <p className="mt-1.5 text-[13px] text-slate-600 leading-relaxed line-clamp-2">
                    {description}
                  </p>
                </div>

                <div className="w-full px-5 py-3 border-t border-slate-200/90 bg-slate-200/60 group-hover:bg-slate-200 flex items-center justify-between transition-colors">
                  <span className="text-xs font-semibold text-slate-700 group-hover:text-emerald-950 transition-colors">
                    {footerLabel}
                  </span>
                  <span className="w-8 h-6 rounded-full bg-emerald-900 group-hover:bg-emerald-700 text-white flex items-center justify-center transition-colors">
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-6 rounded-xl border border-dashed border-slate-300 py-12 px-4 text-center">
            <p className="text-sm font-semibold text-slate-700">
              Layanan &ldquo;{query}&rdquo; tidak ditemukan.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setFilter('all');
              }}
              className="mt-3 px-4 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-emerald-800 cursor-pointer"
            >
              Tampilkan semua layanan
            </button>
          </div>
        )}

        {/* Quiet Footer */}
        <footer className="mt-10 pt-5 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            E-PTSP MAN 2 Kota Makassar · Mudah diakses, transparan, akuntabel, dan terintegrasi.
          </span>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span>
              Narahubung TU:{' '}
              <strong className="font-mono text-slate-800 tabular-nums">{NARAHUBUNG_WA}</strong>
            </span>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => onCopyPhone(NARAHUBUNG_WA, 'Nomor narahubung')}
              className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:text-emerald-950 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Salin Nomor</span>
            </button>
            <span aria-hidden="true" className="text-slate-300">·</span>
            <a
              href={formatWhatsAppUrl(NARAHUBUNG_WA)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:text-emerald-950"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Chat WhatsApp</span>
            </a>
          </div>
        </footer>
      </div>
    </div>
  );
}
