import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Download,
  ExternalLink,
  GraduationCap,
  ImageOff,
  Loader2,
  X,
  ZoomIn,
} from 'lucide-react';
import { DEFAULT_PMBM_CONFIG, PmbmConfig, PmbmPoster } from '../types';
import { fetchPmbmConfigOnce, fetchPmbmPostersOnce } from '../lib/dataService';
import { getSafeExternalHref } from '../lib/letterLogic';
import { PdfCanvasViewer } from './PdfCanvasViewer';

interface Props {
  onBack: () => void;
  initialConfig?: PmbmConfig | null;
  initialPosters?: PmbmPoster[];
}

export function PmbmView({ onBack, initialConfig, initialPosters }: Props) {
  const [config, setConfig] = useState<PmbmConfig>(initialConfig || { ...DEFAULT_PMBM_CONFIG });
  const [posters, setPosters] = useState<PmbmPoster[]>(initialPosters || []);
  const [loading, setLoading] = useState(!initialConfig && (!initialPosters || initialPosters.length === 0));
  const [errorMsg, setErrorMsg] = useState('');
  const [zoomPoster, setZoomPoster] = useState<PmbmPoster | null>(null);

  useEffect(() => {
    if (initialConfig) setConfig(initialConfig);
  }, [initialConfig]);

  useEffect(() => {
    if (initialPosters) setPosters(initialPosters);
  }, [initialPosters]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setErrorMsg('');
    Promise.all([fetchPmbmConfigOnce(), fetchPmbmPostersOnce()])
      .then(([cfg, list]) => {
        if (!active) return;
        setConfig(cfg);
        setPosters(list);
      })
      .catch(() => {
        if (!active) return;
        setErrorMsg('Gagal memuat informasi PMBM. Periksa koneksi internet lalu coba lagi.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!zoomPoster) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomPoster(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomPoster]);

  const safeHref = getSafeExternalHref(config.registrationUrl);
  const canRegister = Boolean(config.isOpen && safeHref);
  const btnText = config.buttonLabel?.trim() || 'Daftar di Sini';

  return (
    <div className="min-h-full bg-slate-50/70 py-6 sm:py-8 px-4 sm:px-6 view-enter">
      <div className="max-w-4xl mx-auto">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-emerald-800 hover:text-emerald-950 mb-4 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Beranda</span>
        </button>

        {/* Header & Primary Registration CTA */}
        <section className="rounded-3xl overflow-hidden bg-white border border-slate-200 shadow-sm">
          <div className="bg-gradient-to-br from-[#022c22] via-[#064e3b] to-teal-800 px-6 sm:px-8 py-7 text-white">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-lime-300 text-emerald-950 flex items-center justify-center shrink-0">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-lime-300">
                    Informasi Resmi PPDB / PMBM
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                      config.isOpen
                        ? 'bg-lime-300/20 text-lime-200 border border-lime-300/35'
                        : 'bg-rose-500/25 text-rose-100 border border-rose-300/35'
                    }`}
                  >
                    {config.isOpen ? 'Pendaftaran Dibuka' : 'Pendaftaran Ditutup'}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight leading-snug">
                  {config.title}
                </h1>
              </div>
            </div>

            {config.description && (
              <p className="mt-4 text-xs sm:text-sm text-emerald-50/90 leading-relaxed whitespace-pre-line max-w-3xl">
                {config.description}
              </p>
            )}
          </div>

          {posters.length > 0 && (
            <div className="px-6 py-3 bg-emerald-50/70 border-t border-emerald-100 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
              <span className="font-semibold">
                {posters.length} halaman poster informasi tersedia — gulir ke bawah untuk membaca semuanya.
              </span>
            </div>
          )}
        </section>

        {/* Scrollable Vertical Poster Gallery */}
        <div className="mt-6 space-y-6">
          {loading ? (
            <div className="bg-white rounded-3xl border border-slate-200 py-16 px-6 text-center text-slate-500">
              <Loader2 className="w-7 h-7 animate-spin mx-auto mb-3 text-emerald-700" />
              <p className="text-sm font-medium">Memuat poster dan informasi PMBM...</p>
            </div>
          ) : errorMsg ? (
            <div className="bg-rose-50 rounded-3xl border border-rose-200 py-10 px-6 text-center">
              <p className="text-sm font-semibold text-rose-800">{errorMsg}</p>
            </div>
          ) : posters.length === 0 ? (
            <div className="bg-white rounded-3xl border border-dashed border-slate-300 py-14 px-6 text-center">
              <ImageOff className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <h2 className="text-base font-bold text-slate-800">
                Belum Ada Poster PMBM yang Diunggah
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-md mx-auto">
                Admin akan segera mengunggah poster informasi penerimaan murid baru. Silakan cek kembali halaman ini.
              </p>
              {canRegister && (
                <a
                  href={safeHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-sm font-bold transition-colors"
                >
                  <span>{btnText}</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
            </div>
          ) : (
            posters.map((poster, index) => {
              const isPdf = poster.fileType.toLowerCase().includes('pdf');
              return (
                <article
                  key={poster.id}
                  className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden"
                >
                  <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                        Halaman {index + 1} dari {posters.length}
                      </span>
                      {poster.title && (
                        <h2 className="text-sm font-bold text-slate-900 truncate">
                          {poster.title}
                        </h2>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {!isPdf && (
                        <button
                          type="button"
                          onClick={() => setZoomPoster(poster)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold cursor-pointer"
                        >
                          <ZoomIn className="w-3.5 h-3.5" />
                          <span>Perbesar</span>
                        </button>
                      )}
                      <a
                        href={poster.fileData}
                        download={poster.fileName || `poster-pmbm-${index + 1}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Unduh</span>
                      </a>
                    </div>
                  </div>

                  {isPdf ? (
                    <div className="p-3 sm:p-4 bg-slate-100">
                      <PdfCanvasViewer fileData={poster.fileData} />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setZoomPoster(poster)}
                      className="block w-full bg-slate-100 cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                      aria-label={`Perbesar ${poster.title || `poster halaman ${index + 1}`}`}
                    >
                      <img
                        src={poster.fileData}
                        alt={poster.title || `Poster PMBM halaman ${index + 1}`}
                        className="w-full h-auto block mx-auto"
                        loading="lazy"
                      />
                    </button>
                  )}
                </article>
              );
            })
          )}
        </div>

        {/* Bottom Registration CTA after scrolling posters */}
        {!loading && posters.length > 0 && (
          <section className="mt-8 rounded-3xl bg-gradient-to-r from-[#022c22] to-[#064e3b] text-white p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight">
                {config.isOpen
                  ? 'Sudah membaca informasi pendaftaran?'
                  : 'Pendaftaran PMBM saat ini ditutup'}
              </h2>
              <p className="text-xs sm:text-sm text-emerald-100/90 mt-1">
                {canRegister
                  ? 'Klik tombol di samping untuk membuka formulir pendaftaran resmi.'
                  : config.isOpen
                    ? 'Tautan pendaftaran resmi sedang disiapkan oleh admin madrasah.'
                    : 'Pantau halaman ini untuk pengumuman jadwal berikutnya.'}
              </p>
            </div>
            {canRegister && (
              <a
                href={safeHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-lime-300 hover:bg-lime-200 text-emerald-950 font-extrabold text-sm shadow-sm transition-colors whitespace-nowrap shrink-0"
              >
                <span>{btnText}</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            )}
          </section>
        )}
      </div>

      {/* Image Zoom Lightbox */}
      {zoomPoster && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={zoomPoster.title || 'Pratinjau poster PMBM'}
          onClick={() => setZoomPoster(null)}
        >
          <button
            type="button"
            onClick={() => setZoomPoster(null)}
            aria-label="Tutup pratinjau"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div
            className="max-w-5xl w-full max-h-[92vh] overflow-auto rounded-2xl bg-slate-900 p-2"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={zoomPoster.fileData}
              alt={zoomPoster.title || 'Poster PMBM'}
              className="w-full h-auto rounded-xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}
