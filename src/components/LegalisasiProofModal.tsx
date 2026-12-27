import React, { useEffect, useRef, useState } from 'react';
import { CloudUpload, ImageIcon, Loader2, PackageCheck, X } from 'lucide-react';
import { FIELD_LIMITS, LetterRequest, MAX_DATA_URL_CHARS } from '../types';
import { parseLegalisasiMeta } from '../lib/letterLogic';

interface ProofModalProps {
  request: LetterRequest | null;
  onClose: () => void;
  onSave: (
    request: LetterRequest,
    proof: {
      buktiKirimName: string;
      buktiKirimType: string;
      buktiKirimData: string;
      nomorResi: string;
    }
  ) => Promise<void>;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

function compressImageToDataUrl(file: File): Promise<{ dataUrl: string; mime: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      const normalizedMime = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
      if (rawUrl.length <= MAX_DATA_URL_CHARS && /^data:image\/(jpeg|jpg|png|webp);base64,/.test(rawUrl)) {
        resolve({ dataUrl: rawUrl, mime: normalizedMime });
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak dapat diproses.'));
      img.onload = () => {
        const maxSide = 1280;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser tidak mendukung pemrosesan gambar.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let quality = 0.82;
        let out = canvas.toDataURL('image/jpeg', quality);
        while (out.length > MAX_DATA_URL_CHARS && quality > 0.45) {
          quality -= 0.12;
          out = canvas.toDataURL('image/jpeg', quality);
        }
        if (out.length > MAX_DATA_URL_CHARS) {
          reject(new Error('Ukuran gambar masih terlalu besar setelah dikompresi. Gunakan foto yang lebih kecil.'));
          return;
        }
        resolve({ dataUrl: out, mime: 'image/jpeg' });
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function LegalisasiProofModal({ request, onClose, onSave, onToast }: ProofModalProps) {
  const [nomorResi, setNomorResi] = useState('');
  const [previewData, setPreviewData] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState('');
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!request) return;
    setNomorResi(request.nomorResi || '');
    setPreviewData(request.buktiKirimData || '');
    setFileName(request.buktiKirimName || '');
    setFileType(request.buktiKirimType || '');
  }, [request]);

  useEffect(() => {
    if (!request) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [request, saving, onClose]);

  if (!request) return null;
  const meta = parseLegalisasiMeta(request);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    if (!ALLOWED_TYPES.has(selected.type.toLowerCase())) {
      onToast('Format bukti pengiriman harus JPG, PNG, atau WEBP.', 'error');
      e.target.value = '';
      return;
    }
    setProcessing(true);
    try {
      const { dataUrl, mime } = await compressImageToDataUrl(selected);
      setPreviewData(dataUrl);
      setFileName(selected.name);
      setFileType(mime);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memproses foto bukti kirim.';
      onToast(msg, 'error');
      e.target.value = '';
    } finally {
      setProcessing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewData) {
      onToast('Silakan unggah foto bukti pengiriman atau foto fisik berkas terlebih dahulu.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await onSave(request, {
        buktiKirimName: fileName || 'bukti-pengiriman.jpg',
        buktiKirimType: fileType || 'image/jpeg',
        buktiKirimData: previewData,
        nomorResi: nomorResi.trim(),
      });
      onClose();
    } catch {
      onToast('Gagal menyimpan bukti pengiriman. Periksa koneksi lalu coba lagi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="proof-modal-title"
    >
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
        <div className="bg-gradient-to-br from-emerald-950 via-teal-900 to-emerald-800 px-6 py-4 text-white flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <PackageCheck className="w-5 h-5 text-lime-200" />
            </span>
            <div>
              <h2 id="proof-modal-title" className="text-sm sm:text-base font-extrabold leading-tight">
                Bukti Pengiriman Legalisasi
              </h2>
              <p className="text-[11px] text-emerald-100/85 mt-0.5">
                {request.nama} · {meta.jumlahRangkap} rangkap · Kurir / Ekspedisi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Tutup modal bukti pengiriman"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {request.alamat && (
            <div className="rounded-xl bg-amber-50 border border-amber-200/80 px-3.5 py-2.5 text-xs text-amber-950">
              <div className="font-bold text-[11px] uppercase tracking-wide text-amber-800 mb-0.5">
                Alamat Tujuan Pengiriman
              </div>
              <p className="leading-snug break-words">{request.alamat}</p>
            </div>
          )}

          <div>
            <label htmlFor="proof-file-input" className="block text-xs font-bold text-slate-700 mb-1.5">
              Unggah Foto Bukti Kirim / Foto Fisik Berkas (JPG / PNG / WEBP) <span className="text-rose-600">*</span>
            </label>
            <label
              htmlFor="proof-file-input"
              className="flex flex-col items-center justify-center w-full px-4 py-5 border-2 border-dashed border-emerald-300 rounded-2xl bg-emerald-50/40 hover:bg-emerald-50 cursor-pointer transition-colors"
            >
              {processing ? (
                <div className="flex flex-col items-center gap-2 py-2 text-emerald-800">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span className="text-xs font-semibold">Memproses foto...</span>
                </div>
              ) : previewData ? (
                <div className="w-full space-y-2.5">
                  <div className="rounded-xl overflow-hidden border border-emerald-200 bg-white max-h-52 flex items-center justify-center">
                    <img
                      src={previewData}
                      alt="Pratinjau bukti pengiriman legalisasi"
                      className="max-h-52 w-auto object-contain"
                    />
                  </div>
                  <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-emerald-800">
                    <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate max-w-[300px]">{fileName || 'Foto bukti terpilih'}</span>
                    <span className="text-slate-500 font-normal">· Klik untuk ganti</span>
                  </div>
                </div>
              ) : (
                <>
                  <span className="w-11 h-11 rounded-full bg-emerald-600 text-white flex items-center justify-center mb-2">
                    <CloudUpload className="w-5 h-5" />
                  </span>
                  <span className="text-xs font-bold text-slate-800 text-center">
                    Klik untuk memilih foto bukti pengiriman
                  </span>
                  <span className="text-[11px] text-slate-500 text-center mt-0.5">
                    Format JPG, PNG, atau WEBP. Foto besar akan dikompresi otomatis.
                  </span>
                </>
              )}
              <input
                ref={inputRef}
                id="proof-file-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          <div>
            <label htmlFor="proof-resi-input" className="block text-xs font-bold text-slate-700 mb-1.5">
              Nomor Resi / Nama Kurir (Opsional)
            </label>
            <input
              id="proof-resi-input"
              type="text"
              maxLength={FIELD_LIMITS.nomorResi}
              value={nomorResi}
              onChange={(e) => setNomorResi(e.target.value)}
              placeholder="Cth: JNE REG - JP1234567890"
              className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm"
            />
          </div>

          <div className="pt-2 flex flex-col-reverse sm:flex-row gap-2.5 justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || processing || !previewData}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {saving ? 'Menyimpan...' : 'Simpan & Tandai Telah Dilegalisasi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
