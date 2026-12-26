import { useEffect, useRef, useState } from 'react';
import { Copy, X } from 'lucide-react';
import { NARAHUBUNG_WA } from '../types';
import { formatWhatsAppUrl } from '../lib/letterLogic';

interface Props {
  onCopyPhone: (phone: string, label: string) => void;
}

function WhatsAppLogo({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 1.67c2.2 0 4.26.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.24 8.23-1.48 0-2.93-.39-4.19-1.15l-.3-.17-3.12.82.83-3.04-.2-.31a8.19 8.19 0 0 1-1.26-4.38c0-4.54 3.7-8.25 8.25-8.25ZM8.53 7.33c-.16 0-.42.06-.64.3-.22.24-.85.83-.85 2.02s.87 2.34.99 2.5c.12.16 1.7 2.6 4.13 3.64.58.25 1.03.4 1.38.51.58.18 1.11.16 1.53.1.47-.07 1.44-.59 1.64-1.15.2-.57.2-1.05.14-1.15-.06-.1-.22-.16-.46-.28s-1.44-.71-1.66-.79c-.22-.08-.39-.12-.55.12-.16.24-.63.79-.77.95-.14.16-.28.18-.52.06-.24-.12-1.02-.38-1.94-1.2-.72-.64-1.2-1.43-1.34-1.67-.14-.24-.01-.37.11-.49.11-.11.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.55-1.33-.75-1.82-.2-.47-.4-.41-.55-.42h-.47Z" />
    </svg>
  );
}

const QUICK_TOPICS = [
  {
    label: 'Status surat masuk',
    text: "Assalamu'alaikum Admin TU, saya ingin menanyakan tindak lanjut surat masuk yang sudah dikirim.",
  },
  {
    label: 'Pengajuan surat keluar',
    text: "Assalamu'alaikum Admin TU, saya butuh bantuan terkait pengajuan permintaan surat keluar di E-PTSP.",
  },
  {
    label: 'Kendala unggah berkas',
    text: "Assalamu'alaikum Admin TU, saya mengalami kendala saat mengunggah berkas di formulir E-PTSP.",
  },
];

export function FloatingWhatsApp({ onCopyPhone }: Props) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState(
    "Assalamu'alaikum Admin TU MAN 2 Kota Makassar, saya ingin bertanya terkait layanan E-PTSP."
  );
  const containerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    textareaRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [open]);

  const waUrl = formatWhatsAppUrl(NARAHUBUNG_WA, message.trim());

  return (
    <div
      ref={containerRef}
      className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-40 flex flex-col items-end gap-3"
    >
      {open && (
        <div
          role="dialog"
          aria-label="Popup WhatsApp Tata Usaha"
          className="w-[calc(100vw-2rem)] max-w-[340px] rounded-2xl shadow-2xl border border-white/15 overflow-hidden view-enter"
        >
          {/* Header */}
          <div className="bg-gradient-to-br from-emerald-950 via-emerald-800 to-teal-700 px-4 py-3.5 text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#25D366] flex items-center justify-center shrink-0">
                <WhatsAppLogo className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0 leading-tight">
                <div className="text-sm font-bold truncate">TU MAN 2 Kota Makassar</div>
                <div className="text-[11px] text-emerald-100/90 font-mono tabular-nums truncate">
                  WA · {NARAHUBUNG_WA}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup popup WhatsApp"
              className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center text-emerald-100 hover:text-white transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-4 space-y-3 bg-slate-50">
            <div className="bg-white border border-slate-200/80 rounded-2xl rounded-tl-sm p-3 text-xs text-slate-700 leading-relaxed shadow-xs">
              Assalamu&apos;alaikum! Ada yang bisa kami bantu seputar surat masuk atau permintaan surat keluar?
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-500">Pilih pesan cepat:</div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_TOPICS.map((topic) => (
                  <button
                    key={topic.label}
                    type="button"
                    onClick={() => setMessage(topic.text)}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200/80 text-[11px] font-semibold transition-colors cursor-pointer"
                  >
                    {topic.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="wa-popup-msg" className="block text-[11px] font-semibold text-slate-600 mb-1">
                Pesan Anda
              </label>
              <textarea
                ref={textareaRef}
                id="wa-popup-msg"
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Tulis pesan untuk Admin TU..."
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
              />
            </div>

            <div className="flex items-center gap-2 pt-0.5">
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2.5 px-3 bg-[#25D366] hover:bg-[#1ebe5d] text-white font-bold rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <WhatsAppLogo className="w-4 h-4" />
                Kirim ke WhatsApp
              </a>
              <button
                type="button"
                onClick={() => onCopyPhone(NARAHUBUNG_WA, 'Nomor WhatsApp TU')}
                title="Salin nomor WhatsApp"
                aria-label="Salin nomor WhatsApp"
                className="py-2.5 px-3 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-semibold rounded-xl text-xs transition-colors flex items-center justify-center gap-1 cursor-pointer shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Salin</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating WhatsApp Logo Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={open ? 'Tutup chat WhatsApp Tata Usaha' : 'Hubungi WhatsApp Tata Usaha'}
        title="WhatsApp Tata Usaha"
        className="h-14 w-14 rounded-full bg-[#25D366] hover:bg-[#1ebe5d] text-white border-2 border-white/80 shadow-xl hover:shadow-2xl transition-all flex items-center justify-center cursor-pointer"
      >
        {open ? (
          <X className="w-6 h-6 shrink-0" />
        ) : (
          <WhatsAppLogo className="w-8 h-8 shrink-0" />
        )}
      </button>
    </div>
  );
}
