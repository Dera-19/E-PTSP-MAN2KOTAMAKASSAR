import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CloudUpload,
  ExternalLink,
  Eye,
  FileText,
  GraduationCap,
  Loader2,
  Lock,
  Save,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_PMBM_CONFIG,
  FIELD_LIMITS,
  MAX_UPLOAD_BYTES,
  PmbmConfig,
  PmbmPoster,
  ToastItem,
} from '../types';
import { compressImageFileToDataUrl, normalizePdfDataUrl, readFileAsDataURL } from '../lib/documentExport';
import { getSafeExternalHref, normalizeSafeHttpUrl } from '../lib/letterLogic';

interface Props {
  config: PmbmConfig | null;
  posters: PmbmPoster[];
  loading: boolean;
  adminName: string;
  readOnly?: boolean;
  onSaveConfig: (
    cfg: Pick<PmbmConfig, 'title' | 'description' | 'buttonLabel' | 'registrationUrl' | 'isOpen'>
  ) => Promise<void>;
  onUploadPoster: (poster: {
    id: string;
    title: string;
    fileName: string;
    fileType: string;
    fileData: string;
    orderIndex: number;
    uploadedBy: string;
  }) => Promise<void>;
  onUpdatePosterTitle: (id: string, title: string) => Promise<void>;
  onSwapPosterOrder: (a: PmbmPoster, b: PmbmPoster) => Promise<void>;
  onDeletePoster: (id: string) => Promise<void>;
  onOpenPublicPreview: () => void;
  onToast: (message: string, type: ToastItem['type']) => void;
}

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_PDF_TYPE = 'application/pdf';
const MAX_POSTERS = 30;

export function AdminPmbmView({
  config,
  posters,
  loading,
  adminName,
  readOnly = false,
  onSaveConfig,
  onUploadPoster,
  onUpdatePosterTitle,
  onSwapPosterOrder,
  onDeletePoster,
  onOpenPublicPreview,
  onToast,
}: Props) {
  const [title, setTitle] = useState(DEFAULT_PMBM_CONFIG.title);
  const [description, setDescription] = useState(DEFAULT_PMBM_CONFIG.description);
  const [buttonLabel, setButtonLabel] = useState(DEFAULT_PMBM_CONFIG.buttonLabel);
  const [registrationUrl, setRegistrationUrl] = useState('');
  const [isOpen, setIsOpen] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState('');
  const [captionDrafts, setCaptionDrafts] = useState<Record<string, string>>({});
  const [savingCaptionId, setSavingCaptionId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const src = config || DEFAULT_PMBM_CONFIG;
    setTitle(src.title);
    setDescription(src.description);
    setButtonLabel(src.buttonLabel);
    setRegistrationUrl(src.registrationUrl);
    setIsOpen(src.isOpen);
  }, [config]);

  const handleSaveConfigSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const urlCheck = normalizeSafeHttpUrl(registrationUrl);
    if (!urlCheck.ok) {
      onToast(urlCheck.error || 'Tautan pendaftaran tidak valid.', 'error');
      return;
    }
    if (title.trim().length < 2) {
      onToast('Judul informasi PMBM minimal 2 karakter.', 'warning');
      return;
    }
    if (buttonLabel.trim().length < 2) {
      onToast('Teks tombol pendaftaran minimal 2 karakter.', 'warning');
      return;
    }
    setSavingConfig(true);
    try {
      await onSaveConfig({
        title: title.trim(),
        description: description.trim(),
        buttonLabel: buttonLabel.trim(),
        registrationUrl: urlCheck.url,
        isOpen,
      });
      setRegistrationUrl(urlCheck.url);
    } finally {
      setSavingConfig(false);
    }
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    e.target.value = '';
    if (fileList.length === 0) return;

    const remaining = MAX_POSTERS - posters.length;
    if (remaining <= 0) {
      onToast(`Maksimal ${MAX_POSTERS} poster dapat disimpan. Hapus poster lama terlebih dahulu.`, 'warning');
      return;
    }

    const toProcess = fileList.slice(0, remaining);
    if (fileList.length > remaining) {
      onToast(
        `Hanya ${remaining} file pertama yang diunggah agar tidak melewati batas ${MAX_POSTERS} poster.`,
        'warning'
      );
    }

    setUploading(true);
    let successCount = 0;
    let nextOrder = posters.reduce((max, p) => Math.max(max, Number(p.orderIndex || 0)), -1) + 1;

    try {
      for (let i = 0; i < toProcess.length; i++) {
        const file = toProcess[i];
        const mimeLower = file.type.toLowerCase();
        const isImg = ALLOWED_IMAGE_TYPES.has(mimeLower);
        const isPdf = mimeLower === ALLOWED_PDF_TYPE;

        if (!isImg && !isPdf) {
          onToast(`File "${file.name}" dilewati (hanya JPG, PNG, WEBP, atau PDF).`, 'warning');
          continue;
        }
        if (isPdf && file.size > MAX_UPLOAD_BYTES) {
          onToast(`PDF "${file.name}" melebihi batas ukuran 1 MB.`, 'error');
          continue;
        }
        if (isImg && file.size > 10 * 1024 * 1024) {
          onToast(`Gambar "${file.name}" terlalu besar (maksimal 10 MB sebelum dikompres).`, 'error');
          continue;
        }

        setUploadProgressText(`Mengunggah ${i + 1} dari ${toProcess.length}: ${file.name}`);

        try {
          let fileData = '';
          let finalMime = mimeLower;

          if (isImg) {
            const compressed = await compressImageFileToDataUrl(file, {
              maxSide: 1440,
              maxChars: 680000,
            });
            fileData = compressed.dataUrl;
            finalMime = compressed.mime;
          } else {
            const rawPdf = await readFileAsDataURL(file);
            fileData = normalizePdfDataUrl(rawPdf);
            finalMime = ALLOWED_PDF_TYPE;
          }

          const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
          const id = `pmbm_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 7)}`;

          await onUploadPoster({
            id,
            title: baseName.slice(0, FIELD_LIMITS.pmbmTitle),
            fileName: file.name,
            fileType: finalMime,
            fileData,
            orderIndex: nextOrder++,
            uploadedBy: adminName || 'Admin PTSP',
          });
          successCount++;
        } catch (err) {
          const msg = err instanceof Error ? err.message : `Gagal mengunggah ${file.name}.`;
          onToast(msg, 'error');
        }
      }

      if (successCount > 0) {
        onToast(`${successCount} poster PMBM berhasil diunggah dan langsung tampil di Beranda.`, 'success');
      }
    } finally {
      setUploading(false);
      setUploadProgressText('');
    }
  };

  const previewHref = getSafeExternalHref(normalizeSafeHttpUrl(registrationUrl).url);

  return (
    <div className="py-7 px-4 sm:px-6 max-w-6xl mx-auto view-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-medium text-teal-700 mb-1">Konten Publik Beranda</p>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Kelola Informasi &amp; Poster PMBM
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Unggah beberapa poster PPDB/PMBM agar bisa digulir ke bawah oleh pengunjung, serta atur teks dan tautan tombol pendaftaran.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenPublicPreview}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-800 hover:bg-emerald-900 text-white text-xs sm:text-sm font-semibold shadow-xs cursor-pointer self-start sm:self-auto whitespace-nowrap"
        >
          <Eye className="w-4 h-4" />
          <span>Lihat Tampilan Publik</span>
        </button>
      </div>

      {readOnly && (
        <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
          <Lock className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Mode Hanya Lihat:</strong> Akun Anda memiliki pembatasan <em>Tidak Bisa Mengedit</em>. Pengaturan informasi dan daftar poster PMBM/PPDB hanya dapat dilihat tanpa bisa diubah atau dihapus.
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Registration Info & Button Settings */}
        <form
          onSubmit={(e) => {
            if (readOnly) {
              e.preventDefault();
              return;
            }
            void handleSaveConfigSubmit(e);
          }}
          className="lg:col-span-5 surface-card rounded-3xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Pengaturan Informasi &amp; Tombol Daftar
              </h2>
              <p className="text-[11px] text-slate-500">
                Teks dan link tombol dapat diubah kapan saja
              </p>
            </div>
          </div>

          <fieldset disabled={readOnly} className="space-y-4 disabled:opacity-80">
          <div>
            <label htmlFor="pmbm-title" className="block text-xs font-semibold text-slate-700 mb-1">
              Judul Informasi
            </label>
            <input
              id="pmbm-title"
              type="text"
              maxLength={FIELD_LIMITS.pmbmTitle}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Penerimaan Murid Baru Madrasah (PMBM)"
              className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm"
            />
          </div>

          <div>
            <label htmlFor="pmbm-desc" className="block text-xs font-semibold text-slate-700 mb-1">
              Keterangan / Informasi Singkat
            </label>
            <textarea
              id="pmbm-desc"
              rows={4}
              maxLength={FIELD_LIMITS.pmbmDescription}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tulis informasi jadwal gelombang, syarat singkat, atau petunjuk pendaftaran..."
              className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm resize-y"
            />
          </div>

          <div>
            <label htmlFor="pmbm-btn-label" className="block text-xs font-semibold text-slate-700 mb-1">
              Teks Tombol Pendaftaran
            </label>
            <input
              id="pmbm-btn-label"
              type="text"
              maxLength={FIELD_LIMITS.pmbmButtonLabel}
              value={buttonLabel}
              onChange={(e) => setButtonLabel(e.target.value)}
              placeholder="Daftar di Sini"
              className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Contoh: &ldquo;Daftar di Sini&rdquo; atau &ldquo;Daftar Sekarang&rdquo;.
            </p>
          </div>

          <div>
            <label htmlFor="pmbm-url" className="block text-xs font-semibold text-slate-700 mb-1">
              Link Pendaftaran Online
            </label>
            <input
              id="pmbm-url"
              type="text"
              maxLength={FIELD_LIMITS.pmbmRegistrationUrl}
              value={registrationUrl}
              onChange={(e) => setRegistrationUrl(e.target.value)}
              placeholder="https://ppdb.man2kotamakassar.sch.id"
              className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm font-mono"
            />
            {previewHref && (
              <a
                href={previewHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline mt-1.5"
              >
                <ExternalLink className="w-3 h-3" />
                <span>Uji buka tautan pendaftaran</span>
              </a>
            )}
          </div>

          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div>
              <div className="text-xs font-bold text-slate-800">Status Pendaftaran</div>
              <div className="text-[11px] text-slate-500">
                {isOpen ? 'Tombol daftar aktif untuk pengunjung' : 'Tombol daftar dinonaktifkan sementara'}
              </div>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isOpen}
                onChange={(e) => setIsOpen(e.target.checked)}
                className="w-4 h-4 accent-emerald-700 rounded cursor-pointer"
              />
              <span className={`text-xs font-bold ${isOpen ? 'text-emerald-800' : 'text-slate-500'}`}>
                {isOpen ? 'Dibuka' : 'Ditutup'}
              </span>
            </label>
          </div>
          </fieldset>

          {!readOnly && (
            <button
              type="submit"
              disabled={savingConfig}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-sm font-bold cursor-pointer shadow-xs"
            >
              {savingConfig ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{savingConfig ? 'Menyimpan...' : 'Simpan Pengaturan PMBM'}</span>
            </button>
          )}
        </form>

        {/* Right: Multi-Poster Upload & Order Management */}
        <section className="lg:col-span-7 surface-card rounded-3xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Daftar Poster PMBM / PPDB ({posters.length}/{MAX_POSTERS})
              </h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Bisa pilih beberapa file gambar (JPG/PNG/WEBP) atau PDF sekaligus. Urutan di sini menjadi urutan gulir halaman pengunjung.
              </p>
            </div>

            {!readOnly && (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  multiple
                  onChange={handleFilesSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading || posters.length >= MAX_POSTERS}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-bold cursor-pointer whitespace-nowrap shadow-xs"
                >
                  {uploading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CloudUpload className="w-4 h-4" />
                  )}
                  <span>{uploading ? 'Mengunggah...' : 'Unggah Poster'}</span>
                </button>
              </div>
            )}
          </div>

          {uploading && uploadProgressText && (
            <div className="mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-xs font-medium text-emerald-900">
              <Loader2 className="w-4 h-4 animate-spin shrink-0 text-emerald-700" />
              <span className="truncate">{uploadProgressText}</span>
            </div>
          )}

          <div className="mt-4 space-y-3">
            {loading ? (
              <div className="py-12 text-center text-sm text-slate-500">
                <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-emerald-700" />
                Memuat daftar poster...
              </div>
            ) : posters.length === 0 ? (
              readOnly ? (
                <div className="w-full py-12 px-4 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 text-center">
                  <CloudUpload className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-500">Belum ada poster diunggah</p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-12 px-4 rounded-2xl border-2 border-dashed border-slate-300 hover:border-emerald-500 hover:bg-emerald-50/40 text-center transition-colors cursor-pointer"
                >
                  <CloudUpload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-700">Belum ada poster diunggah</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Klik di sini untuk memilih satu atau beberapa file poster (JPG, PNG, WEBP, atau PDF maks. 1 MB).
                  </p>
                </button>
              )
            ) : (
              posters.map((poster, index) => {
                const isPdf = poster.fileType.toLowerCase().includes('pdf');
                const draftCaption =
                  captionDrafts[poster.id] !== undefined ? captionDrafts[poster.id] : poster.title;
                const isDirty = draftCaption.trim() !== poster.title.trim();

                return (
                  <div
                    key={poster.id}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-white flex flex-col sm:flex-row gap-3.5 items-start"
                  >
                    <div className="w-full sm:w-28 h-36 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
                      {isPdf ? (
                        <div className="text-center p-2">
                          <FileText className="w-8 h-8 text-rose-600 mx-auto mb-1" />
                          <span className="text-[10px] font-bold text-slate-600 uppercase">
                            Dokumen PDF
                          </span>
                        </div>
                      ) : (
                        <img
                          src={poster.fileData}
                          alt={poster.title || `Poster ${index + 1}`}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 w-full space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                          Halaman {index + 1}
                        </span>
                        <span className="text-[11px] text-slate-400 truncate max-w-[180px]">
                          {poster.fileName}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          disabled={readOnly}
                          maxLength={FIELD_LIMITS.pmbmTitle}
                          aria-label={`Judul poster halaman ${index + 1}`}
                          value={draftCaption}
                          onChange={(e) =>
                            setCaptionDrafts((prev) => ({
                              ...prev,
                              [poster.id]: e.target.value,
                            }))
                          }
                          placeholder="Judul / keterangan halaman (opsional)"
                          className="flex-1 min-w-0 px-3 py-1.5 field-input rounded-lg text-xs disabled:bg-slate-50 disabled:text-slate-500"
                        />
                        {!readOnly && isDirty && (
                          <button
                            type="button"
                            disabled={savingCaptionId === poster.id}
                            onClick={async () => {
                              setSavingCaptionId(poster.id);
                              try {
                                await onUpdatePosterTitle(poster.id, draftCaption.trim());
                                setCaptionDrafts((prev) => {
                                  const next = { ...prev };
                                  delete next[poster.id];
                                  return next;
                                });
                              } finally {
                                setSavingCaptionId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer shrink-0"
                          >
                            {savingCaptionId === poster.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Save className="w-3.5 h-3.5" />
                            )}
                            <span>Simpan</span>
                          </button>
                        )}
                      </div>

                      {!readOnly && (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={index === 0 || busyId === poster.id}
                              onClick={async () => {
                                setBusyId(poster.id);
                                try {
                                  await onSwapPosterOrder(poster, posters[index - 1]);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 text-[11px] font-semibold cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                              <span>Naik</span>
                            </button>
                            <button
                              type="button"
                              disabled={index === posters.length - 1 || busyId === poster.id}
                              onClick={async () => {
                                setBusyId(poster.id);
                                try {
                                  await onSwapPosterOrder(poster, posters[index + 1]);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 disabled:opacity-40 text-slate-700 text-[11px] font-semibold cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                              <span>Turun</span>
                            </button>
                          </div>

                          {confirmDeleteId === poster.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyId === poster.id}
                                onClick={async () => {
                                  setBusyId(poster.id);
                                  try {
                                    await onDeletePoster(poster.id);
                                    setConfirmDeleteId(null);
                                  } finally {
                                    setBusyId(null);
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                              >
                                Ya, Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 text-[11px] font-semibold cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(poster.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white text-[11px] font-semibold cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Hapus</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
