import React, { useEffect, useRef, useState } from 'react';
import {
  CloudUpload,
  Download,
  FileCheck2,
  FileText,
  ImageIcon,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import { LetterRequest, MAX_DATA_URL_CHARS, MAX_UPLOAD_BYTES } from '../types';
import { formatJenisDisplay, isRequestEffectivelyDone } from '../lib/letterLogic';
import { downloadDataUrl, readFileAsDataURL } from '../lib/documentExport';

interface HasilSuratModalProps {
  request: LetterRequest | null;
  onClose: () => void;
  onGenerateAutoPdf: (req: LetterRequest) => {
    fileName: string;
    fileType: string;
    fileData: string;
    tooLarge: boolean;
  };
  onSave: (
    request: LetterRequest,
    file: {
      hasilSuratName: string;
      hasilSuratType: string;
      hasilSuratData: string;
    },
    markSigned: boolean
  ) => Promise<void>;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_PDF_TYPE = 'application/pdf';

function normalizePdfDataUrl(rawUrl: string): string {
  const commaIdx = rawUrl.indexOf(',');
  if (commaIdx === -1) return '';
  const body = rawUrl.slice(commaIdx + 1).replace(/\s+/g, '');
  return body ? `data:application/pdf;base64,${body}` : '';
}

function compressImageToDataUrl(file: File): Promise<{ dataUrl: string; mime: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      const normalizedMime = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
      if (
        rawUrl.length <= MAX_DATA_URL_CHARS &&
        /^data:image\/(jpeg|jpg|png|webp);base64,/.test(rawUrl)
      ) {
        resolve({ dataUrl: rawUrl, mime: normalizedMime });
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak dapat diproses.'));
      img.onload = () => {
        const maxSide = 1400;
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
          reject(
            new Error('Ukuran gambar masih terlalu besar setelah dikompresi. Gunakan file yang lebih kecil.')
          );
          return;
        }
        resolve({ dataUrl: out, mime: 'image/jpeg' });
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function HasilSuratModal({
  request,
  onClose,
  onGenerateAutoPdf,
  onSave,
  onToast,
}: HasilSuratModalProps) {
  const [fileData, setFileData] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState('');
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!request) return;
    setFileData(request.hasilSuratData || '');
    setFileName(request.hasilSuratName || '');
    setFileType(request.hasilSuratType || '');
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

  const isDone = isRequestEffectivelyDone(request);
  const isImage = fileType.startsWith('image/') || /^data:image\//.test(fileData);
  const isPdf = fileType === ALLOWED_PDF_TYPE || /^data:application\/pdf/.test(fileData);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    const lowerType = selected.type.toLowerCase();
    const isSelectedPdf =
      lowerType === ALLOWED_PDF_TYPE || selected.name.toLowerCase().endsWith('.pdf');
    const isSelectedImg = ALLOWED_IMAGE_TYPES.has(lowerType);

    if (!isSelectedPdf && !isSelectedImg) {
      onToast('Format surat jadi harus PDF, JPG, PNG, atau WEBP.', 'error');
      e.target.value = '';
      return;
    }

    setProcessing(true);
    try {
      if (isSelectedPdf) {
        if (selected.size > MAX_UPLOAD_BYTES) {
          onToast(
            `Ukuran file PDF maksimal ${Math.round(MAX_UPLOAD_BYTES / 1024)} KB. Kompres PDF terlebih dahulu.`,
            'error'
          );
          e.target.value = '';
          return;
        }
        const rawUrl = await readFileAsDataURL(selected);
        const normalized = normalizePdfDataUrl(rawUrl);
        if (!normalized || normalized.length > MAX_DATA_URL_CHARS) {
          onToast('Ukuran PDF melebihi batas penyimpanan. Gunakan file PDF yang lebih kecil.', 'error');
          e.target.value = '';
          return;
        }
        setFileData(normalized);
        setFileName(selected.name);
        setFileType(ALLOWED_PDF_TYPE);
      } else {
        const { dataUrl, mime } = await compressImageToDataUrl(selected);
        setFileData(dataUrl);
        setFileName(selected.name);
        setFileType(mime);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal memproses file surat jadi.';
      onToast(msg, 'error');
      e.target.value = '';
    } finally {
      setProcessing(false);
    }
  };

  const handleUseAutoPdf = () => {
    try {
      const built = onGenerateAutoPdf(request);
      if (built.tooLarge || !built.fileData) {
        onToast('PDF otomatis melebihi batas ukuran. Silakan unggah PDF yang telah dikompresi.', 'warning');
        return;
      }
      setFileData(built.fileData);
      setFileName(built.fileName);
      setFileType(built.fileType);
      onToast('PDF otomatis siap disimpan untuk diunduh pemohon.', 'info');
    } catch {
      onToast('Gagal membuat PDF otomatis.', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileData) {
      onToast('Silakan unggah file surat jadi atau buat PDF otomatis terlebih dahulu.', 'warning');
      return;
    }
    setSaving(true);
    try {
      await onSave(
        request,
        {
          hasilSuratName: fileName || `${request.jenis.replace(/\s+/g, '_')}.pdf`,
          hasilSuratType: fileType || ALLOWED_PDF_TYPE,
          hasilSuratData: fileData,
        },
        true
      );
      onClose();
    } catch {
      onToast('Gagal menyimpan file surat jadi. Periksa koneksi lalu coba lagi.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hasil-surat-modal-title"
    >
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden">
        <div className="bg-gradient-to-br from-emerald-950 via-teal-900 to-emerald-800 px-6 py-4 text-white flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <FileCheck2 className="w-5 h-5 text-lime-200" />
            </span>
            <div>
              <h2 id="hasil-surat-modal-title" className="text-sm sm:text-base font-extrabold leading-tight">
                File Surat Jadi (Unduhan Lacak Layanan)
              </h2>
              <p className="text-[11px] text-emerald-100/85 mt-0.5">
                {request.nama} · {formatJenisDisplay(request.jenis)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Tutup modal file surat jadi"
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Saat file surat jadi disimpan, status surat otomatis berubah menjadi{' '}
            <strong className="text-emerald-800">Telah Ditandatangani</strong> dan langsung tersedia untuk diunduh pemohon melalui menu{' '}
            <strong className="text-slate-900">Lacak Layanan</strong>.
          </p>

          <div>
            <label htmlFor="hasil-surat-file-input" className="block text-xs font-bold text-slate-700 mb-1.5">
              Unggah Scan / PDF Surat yang Sudah Ditandatangani (PDF / JPG / PNG / WEBP)
            </label>
            <label
              htmlFor="hasil-surat-file-input"
              className="flex flex-col items-center justify-center w-full px-4 py-5 border-2 border-dashed border-emerald-300 rounded-2xl bg-emerald-50/40 hover:bg-emerald-50 cursor-pointer transition-colors"
            >
              {processing ? (
                <div className="flex flex-col items-center gap-2 py-2 text-emerald-800">
                  <Loader2 className="w-6 h-6 animate-spin" />
                  <span className="text-xs font-semibold">Memproses file...</span>
                </div>
              ) : fileData ? (
                <div className="w-full space-y-2.5">
                  {isImage ? (
                    <div className="rounded-xl overflow-hidden border border-emerald-200 bg-white max-h-48 flex items-center justify-center">
                      <img
                        src={fileData}
                        alt="Pratinjau file surat jadi"
                        className="max-h-48 w-auto object-contain"
                      />
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 p-3 rounded-xl bg-white border border-emerald-200">
                      <span className="w-10 h-10 rounded-lg bg-rose-50 text-rose-700 flex items-center justify-center shrink-0">
                        <FileText className="w-5 h-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {fileName || 'Surat_Jadi.pdf'}
                        </div>
                        <div className="text-[11px] text-emerald-700 font-medium">
                          {isPdf ? 'Dokumen PDF siap diunduh pemohon' : 'File siap diunduh pemohon'}
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-emerald-800">
                    {isImage ? (
                      <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <FileText className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate max-w-[260px]">{fileName || 'File terpilih'}</span>
                    <span className="text-slate-500 font-normal">· Klik untuk ganti</span>
                  </div>
                </div>
              ) : (
                <>
                  <span className="w-11 h-11 rounded-full bg-emerald-600 text-white flex items-center justify-center mb-2">
                    <CloudUpload className="w-5 h-5" />
                  </span>
                  <span className="text-xs font-bold text-slate-800 text-center">
                    Klik untuk memilih file surat jadi
                  </span>
                  <span className="text-[11px] text-slate-500 text-center mt-0.5">
                    PDF maks. 500 KB, atau gambar JPG/PNG/WEBP (otomatis dikompresi).
                  </span>
                </>
              )}
              <input
                ref={inputRef}
                id="hasil-surat-file-input"
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleUseAutoPdf}
              disabled={saving || processing}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Gunakan PDF Otomatis
            </button>
            {fileData && (
              <button
                type="button"
                onClick={() => downloadDataUrl(fileName || 'Surat_Jadi.pdf', fileData, fileType || ALLOWED_PDF_TYPE)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Tes Unduh
              </button>
            )}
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
              disabled={saving || processing || !fileData}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {saving
                ? 'Menyimpan...'
                : isDone
                  ? 'Simpan Perubahan (Telah Ditandatangani)'
                  : 'Simpan & Tandai Telah Ditandatangani'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
