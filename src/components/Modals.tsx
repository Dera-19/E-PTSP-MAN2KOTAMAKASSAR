import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  MessageCircle,
  Pencil,
  Printer,
  Save,
  SearchCheck,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  BIDANG_LOMBA_OPTIONS,
  DEFAULT_TUJUAN_DISPOSISI,
  FIELD_LIMITS,
  GURU_MAPEL_SUGGESTIONS,
  IncomingLetter,
  KODE_KATEGORI_DEFAULT,
  LetterRequest,
  PEMBINA_KLUB_SUGGESTIONS,
  PEMBINA_ORGANISASI_SUGGESTIONS,
  RekapanFilter,
  StaffMember,
  TINGKAT_LOMBA_OPTIONS,
} from '../types';
import { dataUrlToBlob, downloadDataUrl } from '../lib/documentExport';
import { PdfCanvasViewer } from './PdfCanvasViewer';
import { RiwayatDisposisiTimeline } from './RiwayatDisposisiTimeline';
import {
  buildDefaultDisposisiOptions,
  DISPOSISI_KEPADA_LIST,
  DisposisiSifatSurat,
  DisposisiStatusSurat,
  generateLembarDisposisiPdfDataUrl,
  LembarDisposisiOptions,
  PETUNJUK_LEFT_LIST,
  PETUNJUK_RIGHT_LIST,
} from '../lib/disposisiPdf';
import {
  canEditSavedLembarDisposisi,
  DispositionTargetCategory,
  formatDispositionTarget,
  formatNomorSuratLengkap,
  getKodeKategoriPrefix,
  getSafeDriveHref,
  getStatusRekapanSuratMasuk,
  getWaLast4,
  hasAtasanAcc,
  isDispositionAuthorized,
  isLegalisasiJenis,
  isMutasiMasuk,
  isSuratLomba,
  parseMutasiMeta,
} from '../lib/letterLogic';

// ==================== CONFIRMATION MODAL ====================
export function ConfirmServiceModal({
  open,
  title,
  subtitle,
  kode,
  wa,
  onClose,
  onTrack,
}: {
  open: boolean;
  title: string;
  subtitle: string;
  kode: string;
  wa: string;
  onClose: () => void;
  onTrack?: (waLast4: string) => void;
}) {
  if (!open) return null;
  const last4 = getWaLast4(wa);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="konf-title"
      className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200">
        <div className="bg-gradient-to-br from-emerald-800 to-teal-700 px-6 py-6 text-center text-white">
          <div className="w-14 h-14 bg-white/15 rounded-2xl flex items-center justify-center mx-auto mb-3 border border-white/30">
            <CheckCircle2 className="w-8 h-8 text-lime-200" />
          </div>
          <h2 id="konf-title" className="text-xl font-extrabold tracking-tight">
            {title}
          </h2>
          <p className="text-xs text-emerald-100 mt-1">{subtitle}</p>
        </div>

        <div className="p-6 text-center space-y-4">
          <div className="text-xs font-medium text-slate-600">
            Kode Registrasi:{' '}
            <strong className="font-mono text-sm font-bold text-emerald-800 tabular-nums">{kode}</strong>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-sm leading-relaxed text-slate-700">
            <p className="font-bold text-slate-900 mb-1">
              Terima kasih telah menggunakan layanan ini.
            </p>
            <p className="text-xs sm:text-sm">
              Tindak lanjut dan informasi selanjutnya akan disampaikan oleh admin melalui{' '}
              <strong className="text-emerald-700">WhatsApp</strong>.
            </p>
          </div>

          <div className="text-xs text-slate-600 inline-flex items-center justify-center gap-1.5">
            <MessageCircle className="w-4 h-4 text-emerald-600" />
            <span>
              WhatsApp tujuan: <strong className="font-mono text-slate-900">{wa || '-'}</strong>
            </span>
          </div>

          {last4 && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 px-3.5 py-2.5 text-[11px] text-emerald-950 leading-relaxed">
              Cukup masukkan 4 digit terakhir WA{' '}
              <strong className="font-mono">{last4}</strong> pada menu <strong>Lacak Layanan</strong> untuk memantau progres kapan saja.
            </div>
          )}

          <div className="flex flex-col gap-2">
            {onTrack && last4 && (
              <button
                type="button"
                onClick={() => onTrack(last4)}
                className="w-full py-2.5 bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 font-bold rounded-xl transition-colors text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <SearchCheck className="w-4 h-4" />
                Lihat Lacak Layanan
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition-colors text-sm cursor-pointer"
            >
              Mengerti &amp; Kembali ke Beranda
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ==================== DOCUMENT PREVIEW MODAL ====================
function detectPreviewKind(fileName: string, fileType: string, fileData: string): 'pdf' | 'image' | 'other' {
  const lowerName = (fileName || '').toLowerCase();
  const lowerType = (fileType || '').toLowerCase();
  if (lowerType.includes('pdf') || fileData.startsWith('data:application/pdf') || lowerName.endsWith('.pdf')) {
    return 'pdf';
  }
  if (
    lowerType.startsWith('image/') ||
    fileData.startsWith('data:image/') ||
    /\.(png|jpe?g|webp|gif|bmp)$/.test(lowerName)
  ) {
    return 'image';
  }
  return 'other';
}

export function DocPreviewModal({
  doc,
  letter,
  onClose,
  onOpenDisposisi,
}: {
  doc: { title: string; fileName: string; fileType: string; fileData: string } | null;
  letter?: IncomingLetter | null;
  onClose: () => void;
  onOpenDisposisi?: (letter: IncomingLetter) => void;
}) {
  const kind = doc ? detectPreviewKind(doc.fileName, doc.fileType, doc.fileData) : 'other';

  const blobUrl = useMemo(() => {
    if (!doc?.fileData || kind !== 'pdf') return '';
    const blob = dataUrlToBlob(doc.fileData, 'application/pdf');
    return blob ? URL.createObjectURL(blob) : doc.fileData;
  }, [doc, kind]);

  useEffect(() => {
    return () => {
      if (blobUrl && blobUrl.startsWith('blob:')) URL.revokeObjectURL(blobUrl);
    };
  }, [blobUrl]);

  if (!doc) return null;

  const savedDisp = letter?.lembarDisposisi;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-doc-title"
      className="fixed inset-0 z-[100] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        <div className="flex justify-between items-center px-6 py-4 border-b border-slate-100 bg-slate-50">
          <div className="min-w-0 pr-4">
            <h2 id="preview-doc-title" className="text-base font-bold text-slate-900 truncate">
              {doc.title}
            </h2>
            {savedDisp && (
              <div className="inline-flex items-center gap-1 px-2 py-0.5 mt-1 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 text-[10px] font-bold">
                <CheckCircle2 className="w-3 h-3 shrink-0" />
                Lembar Disposisi Sudah Diisi oleh Pimpinan
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {letter && savedDisp && onOpenDisposisi && (
              <button
                type="button"
                onClick={() => onOpenDisposisi(letter)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                Lihat Lembar Disposisi
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau"
              className="w-8 h-8 rounded-lg hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="p-4 bg-slate-100 flex-1 overflow-auto flex flex-col items-center justify-start gap-3">
          {letter && isMutasiMasuk(letter) ? (() => {
            const mutasiMeta = parseMutasiMeta(letter);
            const safeDrive = getSafeDriveHref(mutasiMeta.driveLink);
            return (
              <div className="w-full max-w-2xl my-2 p-5 sm:p-6 bg-white rounded-2xl border border-emerald-200 shadow-xs space-y-4">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <FolderOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                      Detail Berkas Pengajuan Mutasi Masuk
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Seluruh 7 berkas persyaratan disimpan di folder Google Drive pemohon.
                    </p>
                  </div>
                </div>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs border-t border-slate-100 pt-3">
                  <div>
                    <dt className="text-slate-500 font-medium">Nama Murid</dt>
                    <dd className="font-bold text-slate-900 mt-0.5">{letter.pengirim || '-'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 font-medium">Kelas Tujuan</dt>
                    <dd className="font-bold text-emerald-800 mt-0.5">{mutasiMeta.kelasTujuan || '-'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 font-medium">Asal Sekolah</dt>
                    <dd className="font-semibold text-slate-800 mt-0.5">{letter.instansi || '-'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 font-medium">Nama Orang Tua / Wali</dt>
                    <dd className="font-semibold text-slate-800 mt-0.5">{mutasiMeta.namaOrtu || '-'}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 font-medium">Nomor WhatsApp</dt>
                    <dd className="font-mono font-semibold text-slate-800 mt-0.5">{letter.kontak || '-'}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-slate-500 font-medium">Alamat Lengkap</dt>
                    <dd className="font-semibold text-slate-800 mt-0.5 whitespace-pre-wrap">{mutasiMeta.alamatPemohon || '-'}</dd>
                  </div>
                </dl>
                {safeDrive ? (
                  <div className="pt-2 flex flex-wrap items-center gap-2">
                    <a
                      href={safeDrive}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs"
                    >
                      <ExternalLink className="w-4 h-4" />
                      Buka Folder Google Drive
                    </a>
                    <span className="text-[11px] text-slate-500 break-all">{safeDrive}</span>
                  </div>
                ) : (
                  <p className="text-xs text-rose-600 font-semibold">
                    Tautan Google Drive tidak tersedia atau tidak valid.
                  </p>
                )}
              </div>
            );
          })() : !doc.fileData ? (
            <p className="text-sm text-slate-500 py-10">Tidak ada lampiran dokumen.</p>
          ) : kind === 'pdf' ? (
            <>
              <div className="flex flex-wrap gap-2">
                {blobUrl && (
                  <a
                    href={blobUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-semibold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Buka di Tab Baru
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => downloadDataUrl(doc.fileName || 'dokumen.pdf', doc.fileData, 'application/pdf')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh PDF
                </button>
              </div>
              <PdfCanvasViewer fileData={doc.fileData} />
            </>
          ) : kind === 'image' ? (
            <>
              <img
                src={doc.fileData}
                alt={doc.fileName || 'Lampiran'}
                referrerPolicy="no-referrer"
                className="max-h-[65vh] max-w-full rounded-xl border border-slate-200 bg-white"
              />
              <button
                type="button"
                onClick={() => downloadDataUrl(doc.fileName || 'gambar.png', doc.fileData)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh Gambar
              </button>
            </>
          ) : (
            <div className="w-full max-w-md my-8 p-6 bg-white rounded-2xl border border-slate-200 text-center space-y-3">
              <FileText className="w-10 h-10 text-emerald-600 mx-auto" />
              <div className="text-sm font-bold text-slate-900 break-all">
                {doc.fileName || 'Lampiran Dokumen'}
              </div>
              <p className="text-xs text-slate-500">
                Pratinjau langsung tidak tersedia untuk format file ini. Silakan unduh untuk membukanya.
              </p>
              <button
                type="button"
                onClick={() => downloadDataUrl(doc.fileName || 'dokumen', doc.fileData)}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh File
              </button>
            </div>
          )}

          {letter && (
            <div className="w-full max-w-3xl mt-2 rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-3 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Riwayat Disposisi</h3>
                  <p className="text-[11px] text-slate-500">
                    Status saat ini:{' '}
                    <strong className={letter.status === 'Telah Didisposisikan' ? 'text-indigo-700' : 'text-slate-800'}>
                      {letter.status}
                    </strong>
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                  {(letter.riwayat_disposisi || []).length} disposisi
                </span>
              </div>
              <RiwayatDisposisiTimeline entries={letter.riwayat_disposisi} riwayat={letter.riwayat} compact />
            </div>
          )}
        </div>
        <div className="px-6 py-3 border-t border-slate-100 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

// ==================== TINDAK LANJUT MODAL ====================
export type TindakLanjutAction =
  | 'TERUSKAN'
  | 'DISPOSISI'
  | 'TERUSKAN_ADMIN'
  | 'SELESAI_LANGSUNG'
  | 'BALAS_SELESAI'
  | 'ACC'
  | 'TOLAK';

export interface TindakLanjutMeta {
  instansi?: string;
  bidangLomba?: string;
  bidangLombaLainnya?: string;
  tingkatLomba?: string;
  batasPendaftaran?: string;
  lembarDisposisi?: LembarDisposisiOptions;
}

export function TindakLanjutModal({
  letter,
  presetAction,
  isAdmin,
  isPejabat = false,
  canDispose,
  isWakaOrKtu = false,
  staffList,
  currentStaffEmail,
  onClose,
  onOpenDisposisi,
  onSave,
}: {
  letter: IncomingLetter | null;
  presetAction: TindakLanjutAction | '';
  isAdmin: boolean;
  isPejabat?: boolean;
  canDispose: boolean;
  isWakaOrKtu?: boolean;
  staffList: StaffMember[];
  currentStaffEmail: string;
  onClose: () => void;
  onOpenDisposisi?: (letter: IncomingLetter) => void;
  onSave: (
    aksi: TindakLanjutAction,
    tujuan: string,
    catatan: string,
    meta?: TindakLanjutMeta
  ) => Promise<void>;
}) {
  const canForward = isAdmin || isPejabat;
  const [aksi, setAksi] = useState<TindakLanjutAction | ''>(presetAction);
  const [targetCategory, setTargetCategory] = useState<DispositionTargetCategory>('pejabat');
  const [tujuan, setTujuan] = useState('');
  const [customTujuan, setCustomTujuan] = useState('');
  const [catatan, setCatatan] = useState('');
  const [instansiDraft, setInstansiDraft] = useState('');
  const [bidangDraft, setBidangDraft] = useState('');
  const [bidangLainnyaDraft, setBidangLainnyaDraft] = useState('');
  const [tingkatDraft, setTingkatDraft] = useState('');
  const [batasDraft, setBatasDraft] = useState('');
  const [dispError, setDispError] = useState('');
  const [saving, setSaving] = useState(false);

  const tujuanOptions = useMemo(() => {
    const result: string[] = [...DEFAULT_TUJUAN_DISPOSISI];
    const seen = new Set(result.map((v) => v.toLowerCase()));
    staffList
      .filter(
        (s) =>
          s.role === 'pejabat' &&
          s.email.toLowerCase() !== currentStaffEmail.toLowerCase() &&
          isDispositionAuthorized('pejabat', s.name)
      )
      .forEach((s) => {
        const clean = s.name.trim();
        if (clean && !seen.has(clean.toLowerCase())) {
          seen.add(clean.toLowerCase());
          result.push(clean);
        }
      });
    return result;
  }, [staffList, currentStaffEmail]);

  const registeredCustomSuggestions = useMemo(() => {
    const names = staffList
      .filter(
        (s) =>
          s.role === 'pejabat' &&
          s.email.toLowerCase() !== currentStaffEmail.toLowerCase() &&
          !isDispositionAuthorized('pejabat', s.name)
      )
      .map((s) => s.name.trim())
      .filter(Boolean);
    if (targetCategory === 'organisasi') {
      return Array.from(
        new Set([...PEMBINA_ORGANISASI_SUGGESTIONS, ...names.filter((n) => /pembina|osis|pmr|pramuka|rohis|paskibra|pik/i.test(n))])
      );
    }
    if (targetCategory === 'klub') {
      return Array.from(
        new Set([...PEMBINA_KLUB_SUGGESTIONS, ...names.filter((n) => /klub|club|kir|ekskul|pembina/i.test(n))])
      );
    }
    if (targetCategory === 'guru') {
      return Array.from(
        new Set([...GURU_MAPEL_SUGGESTIONS, ...names.filter((n) => /guru|mapel|wali/i.test(n))])
      );
    }
    return [];
  }, [staffList, currentStaffEmail, targetCategory]);

  useEffect(() => {
    if (!letter) return;
    let safePreset = presetAction;
    if (
      isAdmin &&
      (safePreset === 'DISPOSISI' ||
        safePreset === 'ACC' ||
        safePreset === 'TERUSKAN_ADMIN' ||
        safePreset === 'SELESAI_LANGSUNG')
    ) {
      safePreset = 'TERUSKAN';
    } else if (!canForward && safePreset === 'TERUSKAN') {
      safePreset = '';
    } else if (!isAdmin && safePreset === 'BALAS_SELESAI') {
      safePreset = '';
    } else if (safePreset === 'DISPOSISI' && !canDispose) {
      safePreset = canForward ? 'TERUSKAN' : '';
    } else if (
      (safePreset === 'TERUSKAN_ADMIN' || safePreset === 'SELESAI_LANGSUNG') &&
      !isWakaOrKtu
    ) {
      safePreset = canDispose ? 'DISPOSISI' : canForward ? 'TERUSKAN' : '';
    }
    const lomba = isSuratLomba(letter);
    setAksi(safePreset);
    setTargetCategory(
      safePreset === 'TERUSKAN_ADMIN' || (lomba && !isAdmin) ? 'guru' : 'pejabat'
    );
    setCustomTujuan('');
    setCatatan(
      safePreset === 'BALAS_SELESAI'
        ? 'Selesai diproses dan ditindaklanjuti.'
        : safePreset === 'SELESAI_LANGSUNG'
          ? 'Sudah diinfokan langsung kepada tujuan — Selesai.'
          : ''
    );
    setTujuan(tujuanOptions[0] || 'Kepala Madrasah');
    setInstansiDraft(letter.instansi || '');
    setBidangDraft(letter.bidangLomba || '');
    setBidangLainnyaDraft(letter.bidangLombaLainnya || '');
    setTingkatDraft(letter.tingkatLomba || '');
    setBatasDraft(letter.batasPendaftaran || '');
    setDispError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [letter?.id, presetAction, canDispose, isAdmin, isPejabat, isWakaOrKtu]);

  useEffect(() => {
    if (letter?.lembarDisposisi) {
      setDispError('');
    }
  }, [letter?.lembarDisposisi]);

  if (!letter) return null;

  const isLomba = isSuratLomba(letter);
  const isDisposisiAction = aksi === 'DISPOSISI';
  const isTeruskanAdminAction = aksi === 'TERUSKAN_ADMIN';
  const isNoteOptional = aksi === 'TERUSKAN';
  const isCustomTarget = isTeruskanAdminAction && targetCategory !== 'pejabat';
  const resolvedTujuan = isCustomTarget
    ? formatDispositionTarget(targetCategory, customTujuan)
    : tujuan;
  const hasSavedDisposisi = Boolean(letter.lembarDisposisi);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aksi) return;
    if (isDisposisiAction) {
      if (!canDispose || !tujuan) return;
      if (!letter.lembarDisposisi) {
        setDispError(
          'Silakan klik tombol Lembar Disposisi di atas untuk mengisi dan menyimpan disposisi terlebih dahulu.'
        );
        return;
      }
      if (isLomba && bidangDraft === 'Lainnya' && !bidangLainnyaDraft.trim()) {
        return;
      }
      setDispError('');
      const saved = letter.lembarDisposisi;
      const petunjukSummary = [...(saved.petunjuk || []), (saved.petunjukLainnya || '').trim()]
        .filter(Boolean)
        .join(', ');
      const derivedNote =
        (saved.catatan || '').trim() ||
        (petunjukSummary ? `Petunjuk: ${petunjukSummary}` : 'Sesuai Lembar Disposisi');
      setSaving(true);
      try {
        const meta: TindakLanjutMeta | undefined = isLomba
          ? {
              instansi: instansiDraft.trim(),
              bidangLomba: bidangDraft,
              bidangLombaLainnya: bidangDraft === 'Lainnya' ? bidangLainnyaDraft.trim() : '',
              tingkatLomba: tingkatDraft,
              batasPendaftaran: batasDraft,
            }
          : undefined;
        await onSave('DISPOSISI', tujuan, derivedNote, meta);
      } catch {
        // Error feedback is already displayed via toast in App.tsx
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!isNoteOptional && !catatan.trim()) return;
    if (aksi === 'TERUSKAN' && (!canForward || !tujuan)) return;
    if (isTeruskanAdminAction && (!canDispose || !resolvedTujuan)) return;
    if (aksi === 'SELESAI_LANGSUNG' && !isWakaOrKtu) return;
    if (aksi === 'ACC' && !canDispose) return;
    if (
      isLomba &&
      isTeruskanAdminAction &&
      bidangDraft === 'Lainnya' &&
      !bidangLainnyaDraft.trim()
    ) {
      return;
    }
    setSaving(true);
    try {
      const meta: TindakLanjutMeta | undefined =
        isLomba && isTeruskanAdminAction
          ? {
              instansi: instansiDraft.trim(),
              bidangLomba: bidangDraft,
              bidangLombaLainnya: bidangDraft === 'Lainnya' ? bidangLainnyaDraft.trim() : '',
              tingkatLomba: tingkatDraft,
              batasPendaftaran: batasDraft,
            }
          : undefined;
      await onSave(aksi, resolvedTujuan, catatan.trim(), meta);
    } catch {
      // Error feedback is already displayed via toast in App.tsx
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tl-title"
      className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 border border-slate-200">
        <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-100">
          <h2 id="tl-title" className="text-lg font-bold text-slate-900">
            Tindak Lanjut Surat
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal tindak lanjut"
            className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {aksi === 'BALAS_SELESAI' && !hasAtasanAcc(letter) && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              Catatan: Surat ini belum mendapatkan ACC dari Atasan.
            </div>
          )}

          <div>
            <label htmlFor="tl-aksi-select" className="block text-xs font-bold text-slate-700 mb-1.5">
              Aksi Tindak Lanjut <span className="text-rose-600">*</span>
            </label>
            <select
              id="tl-aksi-select"
              required
              value={aksi}
              onChange={(e) => {
                const next = e.target.value as TindakLanjutAction | '';
                setAksi(next);
                if (next === 'BALAS_SELESAI' && !catatan) {
                  setCatatan('Selesai diproses dan ditindaklanjuti.');
                }
                if (next === 'SELESAI_LANGSUNG' && !catatan) {
                  setCatatan('Sudah diinfokan langsung kepada tujuan — Selesai.');
                }
                if (next === 'TERUSKAN_ADMIN') {
                  setTargetCategory('guru');
                }
                setDispError('');
              }}
              className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm bg-white"
            >
              <option value="">-- Pilih Aksi --</option>
              {isAdmin ? (
                <>
                  <option value="TERUSKAN">Teruskan Surat (Untuk Didisposisikan)</option>
                  <option value="BALAS_SELESAI">Balas Admin (Tandai Selesai)</option>
                  <option value="TOLAK">Tolak / Kembalikan Surat</option>
                </>
              ) : isWakaOrKtu ? (
                <>
                  <option value="TERUSKAN_ADMIN">
                    Opsi A — Teruskan ke Admin PTSP (Untuk Diinfokan via WA)
                  </option>
                  <option value="SELESAI_LANGSUNG">
                    Opsi B — Tandai Sudah Diinfokan / Selesai
                  </option>
                  <option value="DISPOSISI">Disposisi dan Teruskan</option>
                  <option value="TERUSKAN">Teruskan Surat</option>
                  <option value="TOLAK">Tolak Surat</option>
                </>
              ) : canDispose ? (
                <>
                  <option value="ACC">Setujui / ACC Surat</option>
                  <option value="DISPOSISI">Disposisi dan Teruskan</option>
                  <option value="TERUSKAN">Teruskan Surat</option>
                  <option value="TOLAK">Tolak Surat</option>
                </>
              ) : canForward ? (
                <option value="TERUSKAN">Teruskan Surat</option>
              ) : (
                <option value="" disabled>
                  Tidak memiliki izin tindak lanjut
                </option>
              )}
            </select>
          </div>

          {aksi === 'TERUSKAN' && (
            <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 leading-relaxed">
              {isAdmin
                ? 'Admin PTSP hanya meneruskan surat kepada penerima terpilih (Kepala Madrasah, Kepala Tata Usaha, atau Wakil Kepala Madrasah) untuk didisposisikan.'
                : 'Surat akan diteruskan kepada penerima terpilih untuk ditindaklanjuti atau didisposisikan.'}
            </div>
          )}

          {aksi === 'TERUSKAN_ADMIN' && (
            <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-900 leading-relaxed">
              Status surat akan berubah menjadi <strong>Menunggu Penerusan Admin PTSP</strong> dan memicu notifikasi suara di panel Admin PTSP agar admin segera mengirimkan pesan WA beserta tautan dokumennya.
            </div>
          )}

          {aksi === 'SELESAI_LANGSUNG' && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 leading-relaxed">
              Surat akan langsung tercatat <strong>Sudah Diinfokan / Selesai</strong> di linimasa riwayat dan tabel Rekap Surat Lomba <strong>tanpa masuk ke antrean tugas Admin PTSP</strong>.
            </div>
          )}

          {isDisposisiAction && (
            <div className="space-y-4">
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    setDispError('');
                    onOpenDisposisi?.(letter);
                  }}
                  className={`w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold border transition-colors cursor-pointer ${
                    hasSavedDisposisi
                      ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border-emerald-300'
                      : 'bg-slate-900 hover:bg-slate-800 text-white border-slate-900'
                  }`}
                >
                  {hasSavedDisposisi ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <Printer className="w-4 h-4 text-lime-200 shrink-0" />
                  )}
                  <span>Lembar Disposisi</span>
                  {hasSavedDisposisi && (
                    <span className="ml-1 inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold">
                      Sudah Diisi
                    </span>
                  )}
                </button>
                {hasSavedDisposisi && letter.lembarDisposisi && (
                  <p className="text-[11px] text-emerald-800 leading-snug px-1">
                    Sudah diisi oleh <strong>{letter.lembarDisposisi.disimpanOleh}</strong> pada{' '}
                    {letter.lembarDisposisi.disimpanWaktu}.
                  </p>
                )}
                {dispError && (
                  <div
                    role="alert"
                    className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-800"
                  >
                    {dispError}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="tl-tujuan-select" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Teruskan ke <span className="text-rose-600">*</span>
                </label>
                <select
                  id="tl-tujuan-select"
                  required
                  value={tujuan}
                  onChange={(e) => setTujuan(e.target.value)}
                  className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm bg-white"
                >
                  {tujuanOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {(isDisposisiAction || isTeruskanAdminAction) && (
            <div className="space-y-3">
              {isLomba && (
                <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3.5 space-y-2.5">
                  <div className="text-[11px] font-extrabold uppercase tracking-wide text-emerald-900">
                    Data Undangan / Proposal Lomba (Dapat Disunting)
                  </div>
                  <div>
                    <label htmlFor="tl-lomba-instansi" className="block text-[11px] font-bold text-slate-700 mb-1">
                      Nama Instansi/Lembaga
                    </label>
                    <input
                      id="tl-lomba-instansi"
                      type="text"
                      maxLength={FIELD_LIMITS.instansi}
                      value={instansiDraft}
                      onChange={(e) => setInstansiDraft(e.target.value)}
                      placeholder="Cth: Kemenag Kota Makassar / BEM UNHAS"
                      className="w-full px-3 py-2 field-input rounded-xl text-xs bg-white"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label htmlFor="tl-lomba-bidang" className="block text-[11px] font-bold text-slate-700 mb-1">
                        Bidang Lomba
                      </label>
                      <select
                        id="tl-lomba-bidang"
                        value={bidangDraft}
                        onChange={(e) => {
                          setBidangDraft(e.target.value);
                          if (e.target.value !== 'Lainnya') setBidangLainnyaDraft('');
                        }}
                        className="w-full px-3 py-2 field-input rounded-xl text-xs bg-white"
                      >
                        <option value="">-- Pilih Bidang --</option>
                        {BIDANG_LOMBA_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="tl-lomba-tingkat" className="block text-[11px] font-bold text-slate-700 mb-1">
                        Tingkat Lomba
                      </label>
                      <select
                        id="tl-lomba-tingkat"
                        value={tingkatDraft}
                        onChange={(e) => setTingkatDraft(e.target.value)}
                        className="w-full px-3 py-2 field-input rounded-xl text-xs bg-white"
                      >
                        <option value="">-- Pilih Tingkat --</option>
                        {TINGKAT_LOMBA_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  {bidangDraft === 'Lainnya' && (
                    <div>
                      <label htmlFor="tl-lomba-bidang-lain" className="block text-[11px] font-bold text-slate-700 mb-1">
                        Sebutkan Bidang Lomba <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="tl-lomba-bidang-lain"
                        type="text"
                        required
                        maxLength={FIELD_LIMITS.bidangLombaLainnya}
                        value={bidangLainnyaDraft}
                        onChange={(e) => setBidangLainnyaDraft(e.target.value)}
                        placeholder="Tuliskan bidang lomba secara spesifik..."
                        className="w-full px-3 py-2 field-input rounded-xl text-xs bg-white"
                      />
                    </div>
                  )}
                  <div>
                    <label htmlFor="tl-lomba-batas" className="block text-[11px] font-bold text-slate-700 mb-1">
                      Batas Waktu Pendaftaran
                    </label>
                    <input
                      id="tl-lomba-batas"
                      type="date"
                      value={batasDraft}
                      onChange={(e) => setBatasDraft(e.target.value)}
                      className="w-full px-3 py-2 field-input rounded-xl text-xs bg-white"
                    />
                  </div>
                </div>
              )}

              {isTeruskanAdminAction && (
                <>
                  <div>
                    <label htmlFor="tl-target-cat" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Tujuan Disposisi <span className="text-rose-600">*</span>
                    </label>
                    <select
                      id="tl-target-cat"
                      value={targetCategory}
                      onChange={(e) => {
                        setTargetCategory(e.target.value as DispositionTargetCategory);
                        setCustomTujuan('');
                      }}
                      className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm bg-white"
                    >
                      <option value="guru">Guru Mata Pelajaran / Pembina / Staf</option>
                      <option value="organisasi">Pembina Organisasi (OSIS, Pramuka, PMR, dll.)</option>
                      <option value="klub">Pembina Klub (Sains, Olahraga, Bahasa, dll.)</option>
                      <option value="pejabat">Pimpinan / Wakamad / Kepala TU</option>
                    </select>
                  </div>

                  {targetCategory === 'pejabat' ? (
                    <div>
                      <label htmlFor="tl-tujuan-select" className="block text-xs font-bold text-slate-700 mb-1.5">
                        Teruskan Ke <span className="text-rose-600">*</span>
                      </label>
                      <select
                        id="tl-tujuan-select"
                        required
                        value={tujuan}
                        onChange={(e) => setTujuan(e.target.value)}
                        className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm bg-white"
                      >
                        {tujuanOptions.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="tl-custom-tujuan" className="block text-xs font-bold text-slate-700 mb-1.5">
                        {targetCategory === 'organisasi'
                          ? 'Nama Pembina / Organisasi'
                          : targetCategory === 'klub'
                            ? 'Nama Pembina / Klub'
                            : 'Guru Mapel / Nama Guru'}{' '}
                        <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="tl-custom-tujuan"
                        type="text"
                        required
                        maxLength={80}
                        list="tl-custom-suggestions"
                        value={customTujuan}
                        onChange={(e) => setCustomTujuan(e.target.value)}
                        placeholder={
                          targetCategory === 'organisasi'
                            ? 'Cth: Pembina OSIS / Pembina PMR'
                            : targetCategory === 'klub'
                              ? 'Cth: Pembina Klub Sains / Olahraga'
                              : 'Cth: Guru Mapel Matematika (Nama Guru)'
                        }
                        className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm bg-white"
                      />
                      <datalist id="tl-custom-suggestions">
                        {registeredCustomSuggestions.map((item) => (
                          <option key={item} value={item} />
                        ))}
                      </datalist>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {aksi === 'TERUSKAN' && (
            <div>
              <label htmlFor="tl-tujuan-select" className="block text-xs font-bold text-slate-700 mb-1.5">
                Penerima Surat (Untuk Didisposisikan) <span className="text-rose-600">*</span>
              </label>
              <select
                id="tl-tujuan-select"
                required
                value={tujuan}
                onChange={(e) => setTujuan(e.target.value)}
                className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm bg-white"
              >
                {tujuanOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          )}

          {!isDisposisiAction && (
            <div>
              <label htmlFor="tl-catatan-input" className="block text-xs font-bold text-slate-700 mb-1.5">
                {aksi === 'TERUSKAN'
                  ? 'Catatan Pengantar (Opsional)'
                  : aksi === 'TERUSKAN_ADMIN'
                    ? 'Arahan Lanjutan untuk Guru / Admin PTSP'
                    : aksi === 'SELESAI_LANGSUNG'
                      ? 'Catatan Penyelesaian / Koordinasi Langsung'
                      : aksi === 'BALAS_SELESAI'
                        ? 'Balasan Admin (Wajib memuat kata "Selesai")'
                        : 'Catatan / Instruksi / Balasan'}{' '}
                {!isNoteOptional && <span className="text-rose-600">*</span>}
              </label>
              <textarea
                id="tl-catatan-input"
                rows={3}
                required={!isNoteOptional}
                maxLength={500}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder={
                  aksi === 'TERUSKAN'
                    ? 'Tambahkan catatan pengantar singkat jika perlu...'
                    : aksi === 'TERUSKAN_ADMIN'
                      ? 'Tuliskan arahan lanjutan agar Admin PTSP segera meneruskan ke WhatsApp guru tujuan...'
                      : aksi === 'SELESAI_LANGSUNG'
                        ? 'Contoh: Sudah diinfokan langsung kepada Guru Mapel / Pembina — Selesai.'
                        : "Tulis alasan terima, tolak, instruksi, atau balasan 'Selesai'..."
                }
                className="w-full px-3.5 py-2.5 field-input rounded-xl text-sm"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving || (!canForward && !canDispose)}
              className={`px-5 py-2.5 text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-60 ${
                aksi === 'TERUSKAN_ADMIN'
                  ? 'bg-indigo-600 hover:bg-indigo-700'
                  : 'bg-emerald-600 hover:bg-emerald-700'
              }`}
            >
              {saving
                ? 'Menyimpan...'
                : aksi === 'TERUSKAN_ADMIN'
                  ? 'Teruskan ke Admin PTSP'
                  : aksi === 'SELESAI_LANGSUNG'
                    ? 'Tandai Sudah Diinfokan / Selesai'
                    : 'Simpan Tindak Lanjut'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ==================== REKAPAN SURAT MASUK MODAL ====================
export function RekapanMasukModal({
  open,
  letters,
  onClose,
  onExportCSV,
  onExportPDF,
  onPrintDisposisi,
  onExportBatchDisposisi,
}: {
  open: boolean;
  letters: IncomingLetter[];
  onClose: () => void;
  onExportCSV: () => void;
  onExportPDF: () => void;
  onPrintDisposisi: (letter: IncomingLetter) => void;
  onExportBatchDisposisi: (filteredLetters: IncomingLetter[]) => void;
}) {
  const [filter, setFilter] = useState<RekapanFilter>('ALL');

  const filtered = useMemo(() => {
    if (filter === 'ALL') return letters;
    return letters.filter((l) => getStatusRekapanSuratMasuk(l).code === filter);
  }, [letters, filter]);

  if (!open) return null;

  const tabs: Array<{ id: RekapanFilter; label: string }> = [
    { id: 'ALL', label: 'Semua' },
    { id: 'SELESAI', label: 'Selesai' },
    { id: 'PERLU_BALASAN', label: 'Sudah ACC (Perlu Balasan)' },
    { id: 'BELUM', label: 'Belum Selesai' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rekapan-title"
      className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        <div className="flex justify-between items-center px-6 py-5 bg-gradient-to-r from-slate-900 to-emerald-950 text-white">
          <div>
            <h2 id="rekapan-title" className="text-base sm:text-lg font-extrabold flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-lime-200" />
              Rekapan Status Surat Masuk
            </h2>
            <p className="text-xs text-emerald-100/80 mt-0.5">
              Status &ldquo;Selesai&rdquo; otomatis tercatat jika Atasan telah ACC dan Admin membalas dengan kata &ldquo;Selesai&rdquo;.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup rekapan"
            className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row gap-3 justify-between items-stretch sm:items-center">
          <div className="flex flex-wrap gap-1.5">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  filter === t.id
                    ? 'bg-teal-600 text-white'
                    : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="text-xs font-semibold text-teal-900 tabular-nums">
            Menampilkan {filtered.length} dari {letters.length} surat
          </div>
        </div>

        <div className="overflow-y-auto flex-1">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-slate-700 border-b border-slate-200 sticky top-0">
              <tr>
                <th className="py-3 px-4 font-semibold">No. Reg &amp; Tgl</th>
                <th className="py-3 px-4 font-semibold">Pengirim &amp; No. Surat</th>
                <th className="py-3 px-4 font-semibold">Perihal</th>
                <th className="py-3 px-4 font-semibold">ACC Atasan</th>
                <th className="py-3 px-4 font-semibold">Balasan Admin</th>
                <th className="py-3 px-4 font-semibold">Keterangan</th>
                <th className="py-3 px-4 font-semibold text-center">Lembar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    Tidak ada data pada filter ini.
                  </td>
                </tr>
              ) : (
                filtered.map((l) => {
                  const rek = getStatusRekapanSuratMasuk(l);
                  return (
                    <tr key={l.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-slate-900">
                          {l.nomorMadrasah || l.noSurat}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {l.nomorMadrasah ? `${l.noSurat} · ` : ''}{l.tanggal}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{l.pengirim}</div>
                        <div className="font-mono text-[11px] text-teal-700">{l.noSuratAsli}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{l.perihal}</td>
                      <td className="py-3 px-4">
                        {hasAtasanAcc(l) ? (
                          <span className="text-emerald-700 font-semibold">Sudah ACC ({l.keputusanOleh})</span>
                        ) : l.keputusanStatus === 'DITOLAK' ? (
                          <span className="text-rose-700 font-semibold">Ditolak</span>
                        ) : (
                          <span className="text-slate-500">Belum ACC</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{l.balasanAdminPesan || '-'}</td>
                      <td className={`py-3 px-4 font-bold ${rek.textClass}`}>{rek.keterangan}</td>
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => onPrintDisposisi(l)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-slate-900 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                        >
                          <Printer className="w-3 h-3" />
                          Cetak
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap justify-between items-center gap-2">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onExportCSV}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Unduh CSV
            </button>
            <button
              type="button"
              onClick={onExportPDF}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              Rekap Tabel PDF
            </button>
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={() => onExportBatchDisposisi(filtered)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Lembar Disposisi (PDF)
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

// ==================== ARSIP NOMOR SURAT KELUAR MODAL ====================
export function ArsipNomorModal({
  open,
  requests,
  onClose,
  onCopy,
}: {
  open: boolean;
  requests: LetterRequest[];
  onClose: () => void;
  onCopy: (text: string, label: string) => void;
}) {
  const [kat, setKat] = useState('ALL');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (isLegalisasiJenis(r.jenis)) return false;
      if (kat !== 'ALL' && getKodeKategoriPrefix(r.kodeKlasifikasi) !== kat) return false;
      if (!q) return true;
      return [formatNomorSuratLengkap(r), r.nama, r.jenis].some((v) =>
        String(v || '').toLowerCase().includes(q)
      );
    });
  }, [requests, kat, search]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="arsip-title"
      className="fixed inset-0 z-[100] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        <div className="flex justify-between items-center px-6 py-5 bg-gradient-to-r from-slate-900 to-teal-950 text-white">
          <div>
            <h2 id="arsip-title" className="text-base sm:text-lg font-extrabold">
              Arsip Nomor Surat Keluar Terakhir
            </h2>
            <p className="text-xs text-teal-100/80 mt-0.5">
              Daftar riwayat penomoran surat keluar untuk referensi nomor urut berikutnya.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup arsip nomor"
            className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row gap-3 justify-between items-stretch sm:items-center">
          <div className="flex flex-wrap gap-1.5">
            {['ALL', ...Object.keys(KODE_KATEGORI_DEFAULT)].map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKat(k)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  kat === k
                    ? 'bg-teal-600 text-white'
                    : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
                }`}
              >
                {k === 'ALL' ? 'Semua' : k}
              </button>
            ))}
          </div>
          <input
            type="search"
            aria-label="Cari arsip nomor surat"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor atau pemohon..."
            className="px-3.5 py-2 border border-slate-300 rounded-xl text-xs bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div className="overflow-y-auto flex-1">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-slate-700 border-b border-slate-200 sticky top-0">
              <tr>
                <th className="py-3 px-4 font-semibold">No. Urut</th>
                <th className="py-3 px-4 font-semibold">Nomor Surat Lengkap</th>
                <th className="py-3 px-4 font-semibold">Kode</th>
                <th className="py-3 px-4 font-semibold">Jenis &amp; Pemohon</th>
                <th className="py-3 px-4 font-semibold">Tanggal</th>
                <th className="py-3 px-4 font-semibold text-center">Salin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    Belum ada arsip nomor surat.
                  </td>
                </tr>
              ) : (
                filtered.map((r) => {
                  const fullNo = formatNomorSuratLengkap(r);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        {String(r.noUrut || '001').padStart(3, '0')}
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-teal-800">{fullNo}</td>
                      <td className="py-3 px-4 font-mono text-slate-700">{r.kodeKlasifikasi}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{r.jenis}</div>
                        <div className="text-[11px] text-slate-600">{r.nama}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{r.tanggalPengajuan}</td>
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => onCopy(fullNo, 'Nomor surat')}
                          aria-label={`Salin ${fullNo}`}
                          className="p-1.5 rounded-lg bg-teal-50 hover:bg-teal-600 text-teal-800 hover:text-white border border-teal-200 transition-colors cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

// ==================== LEMBAR DISPOSISI PDF MODAL ====================
export function LembarDisposisiModal({
  letter,
  canSave = false,
  currentUserName = '',
  currentUserJabatan = '',
  onClose,
  onSave,
  onDownload,
}: {
  letter: IncomingLetter | null;
  canSave?: boolean;
  currentUserName?: string;
  currentUserJabatan?: string;
  onClose: () => void;
  onSave?: (letter: IncomingLetter, options: LembarDisposisiOptions) => Promise<void>;
  onDownload: (letter: IncomingLetter, options: LembarDisposisiOptions) => Promise<void>;
}) {
  const [opts, setOpts] = useState<LembarDisposisiOptions>({
    statusSurat: 'Asli',
    sifatSurat: 'Biasa',
    lampiran: '-',
    kepada: [],
    kepadaLainnya: '',
    petunjuk: [],
    petunjukLainnya: '',
    catatan: '',
  });
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState('');

  useEffect(() => {
    if (!letter) return;
    setOpts(buildDefaultDisposisiOptions(letter));
    // Default to read-only result view whenever Lembar Disposisi has already been saved
    setIsEditing(!letter.lembarDisposisi && canSave);
    setPreviewPdfUrl(null);
    setLoadingPreview(false);
    setPreviewError('');
  }, [letter, canSave]);

  if (!letter) return null;

  const savedInfo = letter.lembarDisposisi;
  const canEditExisting = canEditSavedLembarDisposisi(
    savedInfo,
    canSave,
    currentUserName,
    currentUserJabatan
  );
  const isReadOnly = savedInfo ? !isEditing : !canSave;

  const toggleItem = (field: 'kepada' | 'petunjuk', value: string) => {
    if (isReadOnly) return;
    setOpts((prev) => {
      const exists = prev[field].includes(value);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((v) => v !== value) : [...prev[field], value],
      };
    });
  };

  const handleSave = async () => {
    if (!canSave || !onSave) return;
    setSaving(true);
    try {
      await onSave(letter, opts);
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePreview = async () => {
    if (previewPdfUrl) {
      setPreviewPdfUrl(null);
      setPreviewError('');
      return;
    }
    setLoadingPreview(true);
    setPreviewError('');
    try {
      const dataUrl = await generateLembarDisposisiPdfDataUrl(letter, opts);
      setPreviewPdfUrl(dataUrl);
    } catch {
      setPreviewError('Gagal menyiapkan pratinjau PDF Lembar Disposisi. Silakan gunakan tombol Unduh PDF.');
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await onDownload(letter, opts);
      onClose();
    } finally {
      setDownloading(false);
    }
  };

  const tujuanList = [
    ...(savedInfo?.kepada || opts.kepada),
    (savedInfo?.kepadaLainnya ?? opts.kepadaLainnya).trim(),
  ].filter(Boolean);
  const petunjukList = [
    ...(savedInfo?.petunjuk || opts.petunjuk),
    (savedInfo?.petunjukLainnya ?? opts.petunjukLainnya).trim(),
  ].filter(Boolean);
  const sifatValue = savedInfo?.sifatSurat || opts.sifatSurat;
  const sifatClass =
    sifatValue === 'Rahasia'
      ? 'bg-rose-100 text-rose-800 border-rose-300'
      : sifatValue === 'Segera'
        ? 'bg-amber-100 text-amber-900 border-amber-300'
        : sifatValue === 'Penting'
          ? 'bg-sky-100 text-sky-900 border-sky-300'
          : 'bg-slate-100 text-slate-700 border-slate-300';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lembar-disp-title"
      className="fixed inset-0 z-[105] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        className={`bg-white rounded-3xl shadow-2xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-200 transition-all ${
          previewPdfUrl ? 'max-w-4xl' : 'max-w-3xl'
        }`}
      >
        <div className="flex justify-between items-center px-6 py-4 bg-gradient-to-r from-slate-900 to-emerald-950 text-white">
          <div className="min-w-0 pr-3">
            <h2 id="lembar-disp-title" className="text-base sm:text-lg font-extrabold flex items-center gap-2">
              <Printer className="w-5 h-5 text-lime-200 shrink-0" />
              {savedInfo && !isEditing ? 'Lihat Lembar Disposisi' : isEditing && savedInfo ? 'Edit Lembar Disposisi' : 'Lembar Disposisi'}
            </h2>
            <p className="text-xs text-emerald-100/80 font-mono mt-0.5 truncate">
              No. Agenda: {letter.nomorMadrasah || 'Belum Bernomor'} · {letter.pengirim}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal lembar disposisi"
            className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4 text-xs">
          {savedInfo && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-emerald-50 border border-emerald-300 px-4 py-3 text-emerald-950">
              <div className="flex items-start gap-2.5 min-w-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <div className="font-extrabold text-emerald-900 text-xs sm:text-[13px]">
                    Lembar Disposisi Sudah Diisi oleh Pimpinan
                  </div>
                  <div className="text-[11px] text-emerald-800 mt-0.5">
                    Diisi oleh <strong>{savedInfo.disimpanOleh}</strong> ({savedInfo.disimpanJabatan}) pada{' '}
                    <span className="font-mono font-semibold">{savedInfo.disimpanWaktu}</span>.
                  </div>
                </div>
              </div>
              {isReadOnly && canEditExisting && (
                <button
                  type="button"
                  onClick={() => {
                    setPreviewPdfUrl(null);
                    setPreviewError('');
                    setIsEditing(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-[11px] font-bold shrink-0 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Edit Disposisi
                </button>
              )}
            </div>
          )}

          {previewError && (
            <div
              role="alert"
              className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-800"
            >
              {previewError}
            </div>
          )}

          {previewPdfUrl ? (
            <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-100 h-[62vh] min-h-[380px]">
              <PdfCanvasViewer fileData={previewPdfUrl} />
            </div>
          ) : savedInfo && isReadOnly ? (
            /* Print-ready read-only detail view */
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-extrabold text-slate-900 text-sm">
                    Rincian Lembar Disposisi
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Perihal: {letter.perihal || '-'}
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {savedInfo.statusSurat && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-800 border border-slate-300 text-[11px] font-bold">
                      {savedInfo.statusSurat}
                    </span>
                  )}
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${sifatClass}`}>
                    Sifat: {sifatValue}
                  </span>
                </div>
              </div>

              <dl className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <dt className="text-[11px] font-semibold text-slate-500">Pimpinan yang Mendisposisi</dt>
                  <dd className="font-bold text-slate-900 mt-0.5">{savedInfo.disimpanOleh}</dd>
                  <dd className="text-[11px] text-emerald-700 font-semibold">{savedInfo.disimpanJabatan}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold text-slate-500">Tanggal &amp; Jam Pengisian</dt>
                  <dd className="font-mono font-bold text-slate-900 mt-0.5">{savedInfo.disimpanWaktu}</dd>
                  {savedInfo.lampiran && (
                    <dd className="text-[11px] text-slate-600 mt-0.5">Lampiran: {savedInfo.lampiran}</dd>
                  )}
                </div>
                <div className="sm:col-span-2 pt-3 border-t border-slate-100">
                  <dt className="text-[11px] font-semibold text-slate-500 mb-1.5">
                    Tujuan Disposisi / Unit Pelaksana
                  </dt>
                  {tujuanList.length > 0 ? (
                    <dd className="flex flex-wrap gap-1.5">
                      {tujuanList.map((t) => (
                        <span
                          key={t}
                          className="inline-flex items-center px-2.5 py-1 rounded-lg bg-sky-50 text-sky-900 border border-sky-200 font-bold text-[11px]"
                        >
                          {t}
                        </span>
                      ))}
                    </dd>
                  ) : (
                    <dd className="text-slate-500 italic">Belum ditentukan</dd>
                  )}
                </div>
                <div className="sm:col-span-2 pt-3 border-t border-slate-100">
                  <dt className="text-[11px] font-semibold text-slate-500 mb-1.5">
                    Petunjuk / Arahan Tindak Lanjut
                  </dt>
                  {petunjukList.length > 0 ? (
                    <dd className="flex flex-wrap gap-1.5">
                      {petunjukList.map((p) => (
                        <span
                          key={p}
                          className="inline-flex items-center px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-900 border border-emerald-200 font-semibold text-[11px]"
                        >
                          {p}
                        </span>
                      ))}
                    </dd>
                  ) : (
                    <dd className="text-slate-500 italic">Tidak ada petunjuk centang khusus</dd>
                  )}
                </div>
                <div className="sm:col-span-2 pt-3 border-t border-slate-100">
                  <dt className="text-[11px] font-semibold text-slate-500 mb-1.5">
                    Isi Instruksi / Catatan Disposisi
                  </dt>
                  <dd className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-slate-900 leading-relaxed whitespace-pre-wrap font-medium">
                    {savedInfo.catatan?.trim() || 'Tidak ada catatan tambahan.'}
                  </dd>
                </div>
              </dl>
            </div>
          ) : (
            <>
              {!canSave && !savedInfo && (
                <div className="flex items-start gap-2 rounded-2xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-amber-900">
                  <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    Lembar disposisi belum diisi oleh pimpinan. Anda dapat meninjau atau mencetak formulir sementara sebagai PDF.
                  </span>
                </div>
              )}

              {/* Status / Sifat / Lampiran */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div>
                  <label htmlFor="disp-status" className="block font-bold text-slate-700 mb-1.5">
                    Status Surat
                  </label>
                  <select
                    id="disp-status"
                    disabled={isReadOnly}
                    value={opts.statusSurat}
                    onChange={(e) =>
                      setOpts((p) => ({ ...p, statusSurat: e.target.value as DisposisiStatusSurat }))
                    }
                    className="w-full px-3 py-2 field-input rounded-lg bg-white text-xs disabled:bg-slate-100 disabled:text-slate-600"
                  >
                    <option value="Asli">Asli</option>
                    <option value="Tembusan">Tembusan</option>
                    <option value="">Kosongkan</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="disp-sifat" className="block font-bold text-slate-700 mb-1.5">
                    Sifat Surat
                  </label>
                  <select
                    id="disp-sifat"
                    disabled={isReadOnly}
                    value={opts.sifatSurat}
                    onChange={(e) =>
                      setOpts((p) => ({ ...p, sifatSurat: e.target.value as DisposisiSifatSurat }))
                    }
                    className="w-full px-3 py-2 field-input rounded-lg bg-white text-xs disabled:bg-slate-100 disabled:text-slate-600"
                  >
                    <option value="Biasa">Biasa</option>
                    <option value="Penting">Penting</option>
                    <option value="Segera">Segera</option>
                    <option value="Rahasia">Rahasia</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="disp-lampiran" className="block font-bold text-slate-700 mb-1.5">
                    Lampiran
                  </label>
                  <input
                    id="disp-lampiran"
                    type="text"
                    disabled={isReadOnly}
                    value={opts.lampiran}
                    onChange={(e) => setOpts((p) => ({ ...p, lampiran: e.target.value }))}
                    placeholder="Cth: 1 Berkas atau -"
                    className="w-full px-3 py-2 field-input rounded-lg text-xs disabled:bg-slate-100 disabled:text-slate-600"
                  />
                </div>
              </div>

              {/* Disposisi Kepada */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-5 p-4 rounded-2xl border border-slate-200 space-y-2">
                  <div className="font-bold text-slate-900 border-b border-slate-100 pb-1.5">
                    Disposisi Kepala Kepada:
                  </div>
                  <div className="space-y-1.5">
                    {DISPOSISI_KEPADA_LIST.map((item) => (
                      <label
                        key={item}
                        className={`flex items-center gap-2 text-slate-700 ${isReadOnly ? 'cursor-default opacity-90' : 'cursor-pointer'}`}
                      >
                        <input
                          type="checkbox"
                          disabled={isReadOnly}
                          checked={opts.kepada.includes(item)}
                          onChange={() => toggleItem('kepada', item)}
                          className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 disabled:accent-emerald-600"
                        />
                        <span>{item}</span>
                      </label>
                    ))}
                  </div>
                  <input
                    type="text"
                    disabled={isReadOnly}
                    value={opts.kepadaLainnya}
                    onChange={(e) => setOpts((p) => ({ ...p, kepadaLainnya: e.target.value }))}
                    placeholder="Tujuan lainnya (opsional)"
                    className="w-full px-3 py-1.5 field-input rounded-lg text-xs mt-1 disabled:bg-slate-100 disabled:text-slate-600"
                  />
                </div>

                {/* Petunjuk */}
                <div className="md:col-span-7 p-4 rounded-2xl border border-slate-200 space-y-2">
                  <div className="font-bold text-slate-900 border-b border-slate-100 pb-1.5">
                    Petunjuk:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1.5">
                    {[...PETUNJUK_LEFT_LIST, ...PETUNJUK_RIGHT_LIST].map((item) => (
                      <label
                        key={item}
                        className={`flex items-center gap-2 text-slate-700 ${isReadOnly ? 'cursor-default opacity-90' : 'cursor-pointer'}`}
                      >
                        <input
                          type="checkbox"
                          disabled={isReadOnly}
                          checked={opts.petunjuk.includes(item)}
                          onChange={() => toggleItem('petunjuk', item)}
                          className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 disabled:accent-emerald-600"
                        />
                        <span>{item}</span>
                      </label>
                    ))}
                  </div>
                  <input
                    type="text"
                    disabled={isReadOnly}
                    value={opts.petunjukLainnya}
                    onChange={(e) => setOpts((p) => ({ ...p, petunjukLainnya: e.target.value }))}
                    placeholder="Petunjuk lainnya (opsional)"
                    className="w-full px-3 py-1.5 field-input rounded-lg text-xs mt-1 disabled:bg-slate-100 disabled:text-slate-600"
                  />
                </div>
              </div>

              {/* Catatan */}
              <div>
                <label htmlFor="disp-catatan" className="block font-bold text-slate-700 mb-1.5">
                  Isi Instruksi / Catatan Lembar Disposisi
                </label>
                <textarea
                  id="disp-catatan"
                  rows={3}
                  disabled={isReadOnly}
                  value={opts.catatan}
                  onChange={(e) => setOpts((p) => ({ ...p, catatan: e.target.value }))}
                  placeholder="Tuliskan instruksi atau catatan tambahan pada lembar disposisi..."
                  className="w-full px-3.5 py-2.5 field-input rounded-xl text-xs disabled:bg-slate-100 disabled:text-slate-600"
                />
              </div>
            </>
          )}

          <p className="text-[11px] text-slate-500 leading-relaxed">
            PDF dicetak ukuran A4 dengan kop MAN 2 Kota Makassar, kotak <strong>Disposisi 1 &amp; 2</strong> otomatis dari riwayat surat, serta <strong>QR Code</strong> status surat yang dapat dipindai.
          </p>
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap justify-end gap-2">
          {savedInfo && isEditing ? (
            <button
              type="button"
              onClick={() => {
                setOpts(buildDefaultDisposisiOptions(letter));
                setIsEditing(false);
              }}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer"
            >
              Batal Edit
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer"
            >
              {isReadOnly ? 'Tutup' : 'Batal'}
            </button>
          )}
          {!isReadOnly && !previewPdfUrl && canSave && onSave && (
            <button
              type="button"
              disabled={saving || downloading || loadingPreview}
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-xs font-bold rounded-lg cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Menyimpan...' : 'Simpan Lembar Disposisi'}
            </button>
          )}
          <button
            type="button"
            disabled={loadingPreview || downloading || saving}
            onClick={handleTogglePreview}
            className="inline-flex items-center gap-1.5 px-5 py-2 bg-sky-600 hover:bg-sky-700 disabled:bg-sky-400 text-white text-xs font-bold rounded-lg cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            {loadingPreview
              ? 'Membuka Pratinjau...'
              : previewPdfUrl
                ? isReadOnly
                  ? 'Kembali ke Ringkasan'
                  : 'Kembali ke Form'
                : 'Lihat Lembar Disposisi'}
          </button>
          <button
            type="button"
            disabled={downloading || saving || loadingPreview}
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-bold rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {downloading ? 'Membuat PDF...' : 'Unduh PDF Lembar Disposisi'}
          </button>
        </div>
      </div>
    </div>
  );
}
