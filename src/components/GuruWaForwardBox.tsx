import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Copy, ExternalLink, Loader2, MessageCircle, Send, X } from 'lucide-react';
import { IncomingLetter, StaffMember, StaffProfile } from '../types';
import {
  buildGuruWaMessage,
  buildLombaShareUrl,
  generateShareToken,
  getBidangLombaDisplay,
  normalizeWaTo62,
  resolveDefaultWaTarget,
} from '../lib/letterLogic';

interface Props {
  letter: IncomingLetter;
  mode?: 'admin' | 'leader';
  staffList?: StaffMember[];
  profilesMap?: Record<string, StaffProfile>;
  onMarkComplete?: () => void;
  onForwardWa: (
    letter: IncomingLetter,
    params: {
      guruWa: string;
      shareToken: string;
      waUrl: string;
      message: string;
    }
  ) => Promise<void>;
  onCopy: (text: string, label: string) => void;
}

export function GuruWaForwardBox({
  letter,
  mode = 'admin',
  staffList = [],
  profilesMap = {},
  onMarkComplete,
  onForwardWa,
  onCopy,
}: Props) {
  const isLeader = mode === 'leader';
  const defaultTarget = useMemo(
    () => resolveDefaultWaTarget(letter, staffList, profilesMap),
    [letter, staffList, profilesMap]
  );
  const [waInput, setWaInput] = useState(defaultTarget.phone);
  const [sending, setSending] = useState(false);
  const [lastWaUrl, setLastWaUrl] = useState('');
  const [lastMessage, setLastMessage] = useState('');
  const userEditedRef = useRef(false);
  const lastLetterIdRef = useRef(letter.id);

  useEffect(() => {
    const letterChanged = lastLetterIdRef.current !== letter.id;
    if (letterChanged) {
      lastLetterIdRef.current = letter.id;
      userEditedRef.current = false;
      setLastWaUrl('');
      setLastMessage('');
    }
    if (!userEditedRef.current) {
      setWaInput(defaultTarget.phone);
    }
  }, [letter.id, defaultTarget.phone]);

  const latestDisp =
    Array.isArray(letter.riwayat_disposisi) && letter.riwayat_disposisi.length > 0
      ? letter.riwayat_disposisi[letter.riwayat_disposisi.length - 1]
      : null;

  const normalizedPhone = normalizeWaTo62(waInput);
  const isUsingAuto = Boolean(defaultTarget.phone && normalizedPhone === defaultTarget.phone);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const phone = normalizeWaTo62(waInput);
    if (!phone || phone.length < 9) {
      return;
    }
    setSending(true);
    try {
      const token = letter.shareToken && letter.shareToken.length >= 20
        ? letter.shareToken
        : generateShareToken(28);
      const shareUrl = buildLombaShareUrl(token);
      const rawTarget = (latestDisp?.tujuan || letter.tujuan || '').trim();
      const message = buildGuruWaMessage({
        guruTujuan:
          rawTarget && !/^admin\s+(ptsp|tu)$/i.test(rawTarget)
            ? rawTarget
            : 'Guru Mata Pelajaran/Pembina',
        instansi: letter.instansi || letter.pengirim,
        pengirim: letter.pengirim,
        perihal: letter.perihal,
        bidangLomba: getBidangLombaDisplay(letter),
        tingkatLomba: letter.tingkatLomba || '',
        batasPendaftaran: letter.batasPendaftaran || '',
        instruksi: latestDisp?.catatan || letter.keputusanCatatan || '',
        shareUrl,
      });
      const waUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
      setWaInput(phone);
      userEditedRef.current = true;

      await onForwardWa(letter, {
        guruWa: phone,
        shareToken: token,
        waUrl,
        message,
      });

      setLastMessage(message);
      setLastWaUrl(waUrl);
    } catch {
      // Friendly error feedback is displayed via toast in App.tsx
    } finally {
      setSending(false);
    }
  };

  const hasSentWa = Boolean(letter.guruWaSentAt);

  return (
    <div
      className={`rounded-2xl border p-4 space-y-3 ${
        hasSentWa ? 'bg-sky-50/70 border-sky-200' : 'bg-emerald-50/80 border-emerald-200'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className={`flex items-center gap-2 font-extrabold text-xs sm:text-sm ${
            hasSentWa ? 'text-sky-950' : 'text-emerald-950'
          }`}
        >
          {hasSentWa ? (
            <CheckCircle2 className="w-4 h-4 text-sky-600 shrink-0" />
          ) : (
            <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
          <span>
            {isLeader
              ? 'Kirim WA Langsung (Tanpa Kembali ke Admin PTSP)'
              : 'Tindak Lanjut Penerusan ke Guru'}
          </span>
        </div>
        {hasSentWa ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-sky-600 text-white text-[10px] font-bold">
            <CheckCircle2 className="w-3 h-3 shrink-0" />
            Sudah Terkirim · {letter.guruWaSentAt}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-amber-200 text-[10px] font-bold">
            Belum Terkirim
          </span>
        )}
      </div>

      {letter.guruStatus && (
        <div className="rounded-xl bg-white border border-emerald-200 px-3.5 py-2.5 text-xs space-y-1">
          <div className="flex items-center gap-1.5 font-bold text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>Konfirmasi Guru: {letter.guruStatus === 'Diterima' ? 'Telah Diterima' : letter.guruStatus}</span>
          </div>
          {letter.guruKonfirmasiAt && (
            <div className="text-[11px] text-slate-500">Waktu konfirmasi: {letter.guruKonfirmasiAt}</div>
          )}
          {letter.guruAlasan && (
            <div className="text-[11px] text-slate-700">
              Alasan/Catatan: <strong>{letter.guruAlasan}</strong>
            </div>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-2.5">
        <label htmlFor={`guru-wa-${letter.id}`} className="block text-xs font-bold text-slate-700">
          Nomor WhatsApp Pembina / Guru Mapel Tujuan
        </label>
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <input
              id={`guru-wa-${letter.id}`}
              type="tel"
              required
              value={waInput}
              onChange={(e) => {
                userEditedRef.current = true;
                setWaInput(e.target.value);
              }}
              onBlur={() => {
                if (waInput.trim()) setWaInput(normalizeWaTo62(waInput));
              }}
              placeholder="081234567890 (otomatis menjadi 628...)"
              className="w-full pl-3.5 pr-9 py-2.5 field-input rounded-xl text-sm font-mono bg-white"
            />
            {waInput && (
              <button
                type="button"
                onClick={() => {
                  userEditedRef.current = true;
                  setWaInput('');
                }}
                aria-label="Hapus nomor WhatsApp"
                title="Ganti nomor WA"
                className="w-6 h-6 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={sending || normalizedPhone.length < 9}
            className={`inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-white text-xs font-bold rounded-xl whitespace-nowrap cursor-pointer disabled:cursor-not-allowed transition-colors ${
              hasSentWa
                ? 'bg-sky-600 hover:bg-sky-700 disabled:bg-sky-300'
                : 'bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300'
            }`}
          >
            {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            {hasSentWa
              ? isLeader
                ? 'Kirim Ulang WA Langsung'
                : 'Kirim Ulang WA'
              : isLeader
                ? 'Kirim WA Langsung'
                : 'Kirim WA'}
          </button>
        </div>
        {isUsingAuto && defaultTarget.source !== 'none' ? (
          <p className={`text-[11px] ${hasSentWa ? 'text-sky-800' : 'text-emerald-800'}`}>
            Terisi dari{' '}
            <strong>
              {defaultTarget.source === 'guru'
                ? 'nomor WA pembina/guru tersimpan'
                : `profil ${defaultTarget.label}`}
            </strong>{' '}
            — klik {hasSentWa ? 'Kirim Ulang WA' : isLeader ? 'Kirim WA Langsung' : 'Kirim WA'} atau hapus untuk mengganti.
          </p>
        ) : (
          <p className="text-[11px] text-slate-600">
            Masukkan nomor WA pembina organisasi, pembina klub, atau guru mapel yang dituju (bukan nomor pengirim surat).
          </p>
        )}
        {!isUsingAuto && waInput.trim() && normalizedPhone !== waInput.trim() && (
          <p className="text-[11px] text-emerald-800 font-mono">
            Akan dikirim ke: <strong>{normalizedPhone}</strong>
          </p>
        )}
      </form>

      {lastWaUrl && (
        <div className="rounded-xl bg-white border border-emerald-200 p-3 space-y-2 text-xs">
          <p className="text-slate-700">
            {isLeader ? (
              <>
                Tautan dokumen dibuat &amp; status surat otomatis menjadi{' '}
                <strong>Selesai</strong> (Diteruskan Langsung via WA tanpa masuk ke antrean Admin PTSP).
                Jika WhatsApp tidak terbuka otomatis, gunakan tombol di bawah:
              </>
            ) : (
              <>
                Status surat otomatis diperbarui menjadi <strong>Selesai</strong>{' '}
                (Diteruskan ke Guru via WA). Jika WhatsApp tidak terbuka otomatis, gunakan tombol di bawah:
              </>
            )}
          </p>
          <div className="flex flex-wrap gap-2">
            <a
              href={lastWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg text-xs"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Buka WhatsApp Sekarang
            </a>
            <button
              type="button"
              onClick={() => onCopy(lastMessage, 'Pesan WhatsApp')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-lg text-xs cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Salin Pesan
            </button>
          </div>
        </div>
      )}

      {isLeader && onMarkComplete && (
        <div className="pt-2 border-t border-emerald-200/80 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-emerald-900">
            Sudah selesai menginfokan via WA atau koordinasi langsung?
          </span>
          <button
            type="button"
            onClick={onMarkComplete}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded-lg text-xs cursor-pointer whitespace-nowrap"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Tandai Sudah Diinfokan / Selesai
          </button>
        </div>
      )}
    </div>
  );
}

export function KirimWaModal({
  letter,
  mode = 'admin',
  staffList = [],
  profilesMap = {},
  onClose,
  onMarkComplete,
  onForwardWa,
  onCopy,
}: {
  letter: IncomingLetter | null;
  mode?: 'admin' | 'leader';
  staffList?: StaffMember[];
  profilesMap?: Record<string, StaffProfile>;
  onClose: () => void;
  onMarkComplete?: (letter: IncomingLetter) => void;
  onForwardWa: (
    letter: IncomingLetter,
    params: { guruWa: string; shareToken: string; waUrl: string; message: string }
  ) => Promise<void>;
  onCopy: (text: string, label: string) => void;
}) {
  if (!letter) return null;
  const isLeader = mode === 'leader';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="kirim-wa-modal-title"
      className="fixed inset-0 z-[103] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200">
        <div className="flex justify-between items-center px-6 py-4 bg-gradient-to-r from-emerald-800 to-teal-900 text-white">
          <div className="min-w-0 pr-3">
            <h2
              id="kirim-wa-modal-title"
              className="text-base sm:text-lg font-extrabold flex flex-wrap items-center gap-2"
            >
              <MessageCircle className="w-5 h-5 text-emerald-200 shrink-0" />
              {isLeader ? 'Kirim WA Langsung' : 'Kirim WA Pembina / Guru'}
              {letter.guruWaSentAt && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/90 text-white text-[10px] font-bold">
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  Sudah Terkirim
                </span>
              )}
            </h2>
            <p className="text-xs text-emerald-100/85 mt-0.5 truncate">
              {letter.perihal || letter.noSuratAsli || letter.noSurat}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela kirim WhatsApp"
            className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs space-y-1">
            <div className="font-semibold text-slate-900">
              {letter.pengirim}
              {letter.instansi ? ` · ${letter.instansi}` : ''}
            </div>
            <div className="text-[11px] text-slate-600">
              Tujuan saat ini: <strong className="text-indigo-800">{letter.tujuan || 'Admin TU'}</strong>
            </div>
          </div>

          <GuruWaForwardBox
            letter={letter}
            mode={mode}
            staffList={staffList}
            profilesMap={profilesMap}
            onMarkComplete={
              isLeader && onMarkComplete && letter.status !== 'Selesai'
                ? () => {
                    onClose();
                    onMarkComplete(letter);
                  }
                : undefined
            }
            onForwardWa={onForwardWa}
            onCopy={onCopy}
          />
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
