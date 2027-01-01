import React, { useEffect, useRef, useState } from 'react';
import {
  Award,
  Download,
  ExternalLink,
  FileUp,
  Loader2,
  Lock,
  RotateCcw,
  Save,
} from 'lucide-react';
import {
  AkreditasiDocId,
  AkreditasiDocItem,
  DEFAULT_AKREDITASI_DOCS,
  MAX_AKREDITASI_UPLOAD_BYTES,
} from '../types';
import {
  fetchAkreditasiDocs,
  resetAkreditasiDoc,
  saveAkreditasiDoc,
} from '../lib/dataService';

interface Props {
  readOnly?: boolean;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file PDF.'));
    reader.readAsDataURL(file);
  });
}

function formatUpdatedDate(ts: number): string {
  if (!ts) return 'Dokumen bawaan sistem';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return 'Baru diperbarui';
  }
}

export function AdminAkreditasiView({ readOnly = false, onToast }: Props) {
  const [docs, setDocs] = useState<AkreditasiDocItem[]>(DEFAULT_AKREDITASI_DOCS);
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState<
    Record<string, { title: string; subtitle: string; file: File | null; error: string }>
  >({});
  const [savingId, setSavingId] = useState<AkreditasiDocId | null>(null);
  const [resettingId, setResettingId] = useState<AkreditasiDocId | null>(null);
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const loadDocs = async () => {
    setLoading(true);
    try {
      const items = await fetchAkreditasiDocs();
      setDocs(items);
      const nextDrafts: Record<
        string,
        { title: string; subtitle: string; file: File | null; error: string }
      > = {};
      for (const item of items) {
        nextDrafts[item.id] = {
          title: item.title,
          subtitle: item.subtitle,
          file: null,
          error: '',
        };
      }
      setDrafts(nextDrafts);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDocs();
  }, []);

  const handleFileChange = (id: AkreditasiDocId, file: File | null) => {
    if (!file) {
      setDrafts((prev) => ({
        ...prev,
        [id]: { ...prev[id], file: null, error: '' },
      }));
      return;
    }
    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setDrafts((prev) => ({
        ...prev,
        [id]: { ...prev[id], file: null, error: 'File harus berformat PDF.' },
      }));
      if (inputRefs.current[id]) inputRefs.current[id]!.value = '';
      return;
    }
    if (file.size > MAX_AKREDITASI_UPLOAD_BYTES) {
      setDrafts((prev) => ({
        ...prev,
        [id]: {
          ...prev[id],
          file: null,
          error: 'Ukuran file PDF maksimal 3 MB.',
        },
      }));
      if (inputRefs.current[id]) inputRefs.current[id]!.value = '';
      return;
    }
    setDrafts((prev) => ({
      ...prev,
      [id]: { ...prev[id], file, error: '' },
    }));
  };

  const handleSave = async (doc: AkreditasiDocItem) => {
    const draft = drafts[doc.id];
    if (!draft) return;
    if (!draft.title.trim()) {
      onToast('Judul sertifikat wajib diisi.', 'warning');
      return;
    }
    if (!draft.file && !doc.isCustom) {
      onToast('Pilih file PDF baru terlebih dahulu untuk mengganti sertifikat.', 'warning');
      return;
    }
    setSavingId(doc.id);
    try {
      const fileData = draft.file ? await readFileAsDataUrl(draft.file) : undefined;
      await saveAkreditasiDoc(doc.id, {
        title: draft.title.trim(),
        subtitle: draft.subtitle.trim(),
        fileName: draft.file ? draft.file.name : doc.fileName,
        fileData,
      });
      if (inputRefs.current[doc.id]) inputRefs.current[doc.id]!.value = '';
      await loadDocs();
      onToast(`${draft.title.trim()} berhasil diperbarui di server.`, 'success');
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal menyimpan sertifikat akreditasi. Pastikan database MySQL aktif.';
      onToast(msg, 'error');
    } finally {
      setSavingId(null);
    }
  };

  const handleReset = async (doc: AkreditasiDocItem) => {
    setResettingId(doc.id);
    try {
      await resetAkreditasiDoc(doc.id);
      if (inputRefs.current[doc.id]) inputRefs.current[doc.id]!.value = '';
      await loadDocs();
      onToast(`${doc.title} dikembalikan ke file bawaan sistem.`, 'info');
    } catch (err: unknown) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal mengembalikan file sertifikat bawaan.';
      onToast(msg, 'error');
    } finally {
      setResettingId(null);
    }
  };

  return (
    <div className="min-h-full bg-slate-50/70 py-7 px-4 sm:px-6 view-enter">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="rounded-3xl bg-gradient-to-br from-emerald-950 via-teal-900 to-emerald-800 p-6 sm:p-8 text-white shadow-sm">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-lime-200 mb-2">
            <Award className="w-4 h-4" />
            <span>Konfigurasi · MAN 2 Kota Makassar</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Sertifikat Akreditasi Madrasah
          </h1>
          <p className="text-xs sm:text-sm text-emerald-100/85 mt-1.5 max-w-2xl leading-relaxed">
            Kelola dokumen Sertifikat Akreditasi yang dapat diunduh langsung oleh pemohon dan alumni pada menu{' '}
            <strong>Legalisasi Sertifikat Akreditasi Madrasah</strong>. Anda dapat mengganti file PDF (maks. 3 MB) kapan saja saat sertifikat diperpanjang.
          </p>
        </div>

        {readOnly && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
            <Lock className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong>Mode Hanya Lihat:</strong> Akun Anda memiliki pembatasan <em>Tidak Bisa Mengedit</em>. Anda hanya dapat melihat dan mengunduh sertifikat akreditasi aktif tanpa dapat mengganti atau mengembalikan dokumen.
            </p>
          </div>
        )}

        {loading ? (
          <div className="surface-card rounded-3xl p-10 flex items-center justify-center gap-2.5 text-sm text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
            <span>Memuat data sertifikat akreditasi...</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {docs.map((doc) => {
              const draft = drafts[doc.id] || {
                title: doc.title,
                subtitle: doc.subtitle,
                file: null,
                error: '',
              };
              const isSaving = savingId === doc.id;
              const isResetting = resettingId === doc.id;
              const previewUrl = doc.isCustom ? `${doc.downloadUrl}?inline=1` : doc.downloadUrl;

              return (
                <div
                  key={doc.id}
                  className="surface-card rounded-3xl p-6 flex flex-col gap-5 border border-slate-200/90"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                        <Award className="w-5 h-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold text-slate-900 leading-snug">
                          {doc.title}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                          {doc.isCustom
                            ? `Diunggah oleh ${doc.uploadedBy} · ${formatUpdatedDate(doc.updatedAt)}`
                            : 'Menggunakan dokumen bawaan sistem'}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold whitespace-nowrap shrink-0 border ${
                        doc.isCustom
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {doc.isCustom ? 'Custom Admin' : 'Bawaan'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <a
                      href={doc.downloadUrl}
                      download={doc.fileName}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh Aktif</span>
                    </a>
                    <a
                      href={previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Pratinjau PDF</span>
                    </a>
                    {!readOnly && doc.isCustom && (
                      <button
                        type="button"
                        onClick={() => handleReset(doc)}
                        disabled={isResetting || isSaving}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {isResetting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="w-3.5 h-3.5" />
                        )}
                        <span>Kembalikan Bawaan</span>
                      </button>
                    )}
                  </div>

                  {!readOnly && (
                  <div className="pt-4 border-t border-slate-100 space-y-3.5">
                    <div>
                      <label
                        htmlFor={`akred-title-${doc.id}`}
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        Judul Dokumen
                      </label>
                      <input
                        id={`akred-title-${doc.id}`}
                        type="text"
                        maxLength={160}
                        value={draft.title}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [doc.id]: { ...prev[doc.id], title: e.target.value },
                          }))
                        }
                        className="w-full px-3.5 py-2 field-input rounded-xl text-sm"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`akred-sub-${doc.id}`}
                        className="block text-xs font-bold text-slate-700 mb-1"
                      >
                        Keterangan / Masa Berlaku
                      </label>
                      <textarea
                        id={`akred-sub-${doc.id}`}
                        rows={2}
                        maxLength={240}
                        value={draft.subtitle}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [doc.id]: { ...prev[doc.id], subtitle: e.target.value },
                          }))
                        }
                        className="w-full px-3.5 py-2 field-input rounded-xl text-xs leading-relaxed"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor={`akred-file-${doc.id}`}
                        className="block text-xs font-bold text-slate-700 mb-1.5"
                      >
                        Ganti File PDF Sertifikat <span className="text-slate-400 font-normal">(maks. 3 MB)</span>
                      </label>
                      <label
                        htmlFor={`akred-file-${doc.id}`}
                        className="flex flex-col items-center justify-center gap-1.5 px-4 py-4 rounded-xl border-2 border-dashed border-emerald-200 hover:border-emerald-400 bg-emerald-50/40 cursor-pointer transition-colors text-center"
                      >
                        <FileUp className="w-5 h-5 text-emerald-700" />
                        <span className="text-xs font-semibold text-emerald-950 break-all">
                          {draft.file
                            ? `Terpilih: ${draft.file.name}`
                            : 'Klik untuk memilih file PDF baru'}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {draft.file
                            ? `${(draft.file.size / 1024).toFixed(0)} KB · siap disimpan`
                            : 'Format PDF saja, maksimal 3 MB'}
                        </span>
                        <input
                          ref={(el) => {
                            inputRefs.current[doc.id] = el;
                          }}
                          id={`akred-file-${doc.id}`}
                          type="file"
                          accept="application/pdf,.pdf"
                          onChange={(e) =>
                            handleFileChange(doc.id, e.target.files?.[0] || null)
                          }
                          className="sr-only"
                        />
                      </label>
                      {draft.error && (
                        <p className="text-[11px] text-rose-600 font-medium mt-1">
                          {draft.error}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSave(doc)}
                      disabled={isSaving || isResetting}
                      className="w-full py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-emerald-400 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {isSaving ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Save className="w-4 h-4" />
                      )}
                      <span>
                        {isSaving ? 'Menyimpan...' : 'Simpan Penggantian Sertifikat'}
                      </span>
                    </button>
                  </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
