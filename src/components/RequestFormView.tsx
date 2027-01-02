import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpenCheck,
  BriefcaseBusiness,
  CalendarCheck2,
  CalendarOff,
  CheckCircle2,
  ChevronRight,
  DoorOpen,
  FilePenLine,
  FileSignature,
  FileX2,
  GraduationCap,
  Loader2,
  MailCheck,
  Microscope,
  Paperclip,
  Plus,
  School,
  Send,
  ShieldCheck,
  Trash2,
  Trophy,
  UserCheck,
} from 'lucide-react';
import {
  BUILTIN_JENIS_SURAT,
  CustomTemplate,
  FIELD_LIMITS,
  IZIN_KELUAR_ATAS_PERMINTAAN_OPTIONS,
  IZIN_KELUAR_TRANSPORT_OPTIONS,
  KESALAHAN_IJAZAH_JENIS_LABEL,
  KesalahanIjazahRow,
  MAX_UPLOAD_BYTES,
  PERBAIKAN_IDENTITAS_COLUMN_OPTIONS,
  PERBAIKAN_IDENTITAS_JENIS_LABEL,
  PerbaikanIdentitasRow,
  SURAT_TUGAS_JENIS_LABEL,
  SURAT_TUGAS_TANPA_DASAR_JENIS_LABEL,
  SuratTugasPegawaiRow,
  UPLOAD_FORMAT_GUIDE,
} from '../types';
import { createLetterRequest } from '../lib/dataService';
import { prepareUploadFileData } from '../lib/documentExport';
import {
  composeHariTanggalRange,
  composeTanggalRangeNoDay,
  composeTtl,
  detectTemplateFields,
  encodeCustomFieldsMeta,
  encodeIzinKeluarMeta,
  encodeIzinLombaPembinaLine,
  encodeKesalahanIjazahMeta,
  encodePerbaikanIdentitasMeta,
  encodeSuratTugasMeta,
  formatSlashDateIndo,
  getDefaultKodeForJenis,
  getKodeBulanTahunSekarang,
  getTanggalHariIniIndo,
  isIzinKeluarJenis,
} from '../lib/letterLogic';
import { KelasSelector } from './KelasSelector';
import { JamMenitPicker } from './JamMenitPicker';

function getTodayIsoLocal(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface Props {
  customTemplates: CustomTemplate[];
  fixedJenis?: string;
  onBack: () => void;
  onOpenCuti?: () => void;
  onSuccess: (title: string, kode: string, wa: string, subtitle: string) => void;
  onToast: (message: string, type: 'success' | 'error' | 'warning' | 'info') => void;
}

const HARI_OPTIONS = ['AUTO', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

type JenisIconComponent = typeof UserCheck;

const JENIS_SURAT_VISUALS: Record<string, { Icon: JenisIconComponent; boxCls: string }> = {
  'Surat Keterangan Aktif Murid': {
    Icon: UserCheck,
    boxCls: 'bg-emerald-100 text-emerald-700',
  },
  'Surat Keterangan Kelas XII': {
    Icon: BookOpenCheck,
    boxCls: 'bg-teal-100 text-teal-700',
  },
  'Surat Keterangan Lulus': {
    Icon: GraduationCap,
    boxCls: 'bg-sky-100 text-sky-700',
  },
  'Surat Keterangan Berkelakuan Baik': {
    Icon: ShieldCheck,
    boxCls: 'bg-green-100 text-green-700',
  },
  'Surat Keterangan Tidak Terbit SKHU': {
    Icon: FileX2,
    boxCls: 'bg-slate-200/80 text-slate-700',
  },
  [KESALAHAN_IJAZAH_JENIS_LABEL]: {
    Icon: FilePenLine,
    boxCls: 'bg-amber-100 text-amber-700',
  },
  'Surat Keterangan Perbaikan Identitas': {
    Icon: UserCheck,
    boxCls: 'bg-emerald-100 text-emerald-700',
  },
  'Surat Keterangan Telah Melakukan Penelitian': {
    Icon: Microscope,
    boxCls: 'bg-indigo-100 text-indigo-700',
  },
  'Surat Keterangan Telah Melakukan PPL': {
    Icon: School,
    boxCls: 'bg-cyan-100 text-cyan-700',
  },
  'Surat Rekomendasi Lomba Murid': {
    Icon: Trophy,
    boxCls: 'bg-yellow-100 text-yellow-700',
  },
  'Surat Izin Mengikuti Lomba / Kegiatan Murid': {
    Icon: CalendarCheck2,
    boxCls: 'bg-orange-100 text-orange-700',
  },
  'Surat Izin Keluar Madrasah Murid': {
    Icon: DoorOpen,
    boxCls: 'bg-rose-100 text-rose-700',
  },
  'Surat Balasan Kegiatan': {
    Icon: MailCheck,
    boxCls: 'bg-violet-100 text-violet-700',
  },
  'Surat Tugas Guru/Pegawai': {
    Icon: BriefcaseBusiness,
    boxCls: 'bg-emerald-900/10 text-emerald-900',
  },
  'Surat Tugas Guru/Pegawai (Tanpa Dasar Surat)': {
    Icon: BriefcaseBusiness,
    boxCls: 'bg-teal-100 text-teal-900',
  },
};

function getJenisSuratVisual(value: string): { Icon: JenisIconComponent; boxCls: string } {
  return (
    JENIS_SURAT_VISUALS[value] ?? {
      Icon: FileSignature,
      boxCls: 'bg-teal-100/80 text-teal-800',
    }
  );
}

export function RequestFormView({ customTemplates, fixedJenis, onBack, onOpenCuti, onSuccess, onToast }: Props) {
  const safeCustomTemplates = Array.isArray(customTemplates) ? customTemplates : [];
  const [jenisRaw, setJenisRaw] = useState(fixedJenis || '');
  const [nama, setNama] = useState('');
  const [identitas, setIdentitas] = useState('');
  const [namaOrtu, setNamaOrtu] = useState('');
  const [customNisn, setCustomNisn] = useState('');
  const [customNip, setCustomNip] = useState('');
  const [customPangkatGol, setCustomPangkatGol] = useState('');
  const [kelas, setKelas] = useState('');
  const [tahunAjaran, setTahunAjaran] = useState('2025/2026');
  const [tempatLahir, setTempatLahir] = useState('');
  const [tanggalLahir, setTanggalLahir] = useState('');
  const [instansi, setInstansi] = useState('');
  const [jenjang, setJenjang] = useState('S1');
  const [jenisPpl, setJenisPpl] = useState('PPL I');
  const [prodi, setProdi] = useState('');
  const [noKemenag, setNoKemenag] = useState('');
  const [tglKemenag, setTglKemenag] = useState('');
  const [siswaRekomendasi, setSiswaRekomendasi] = useState('');

  const [penHariMulai, setPenHariMulai] = useState('AUTO');
  const [penTglMulai, setPenTglMulai] = useState('');
  const [penHariSelesai, setPenHariSelesai] = useState('AUTO');
  const [penTglSelesai, setPenTglSelesai] = useState('');
  const [tglPenelitian, setTglPenelitian] = useState('');

  const [lombaHariMulai, setLombaHariMulai] = useState('AUTO');
  const [lombaTglMulai, setLombaTglMulai] = useState('');
  const [lombaHariSelesai, setLombaHariSelesai] = useState('AUTO');
  const [lombaTglSelesai, setLombaTglSelesai] = useState('');
  const [lombaJamMulai, setLombaJamMulai] = useState('');
  const [lombaJamSelesai, setLombaJamSelesai] = useState('');

  const [izinHari, setIzinHari] = useState('AUTO');
  const [izinTgl, setIzinTgl] = useState('');
  const [jamKeluar, setJamKeluar] = useState('');
  const [jamKembali, setJamKembali] = useState('');
  const [izinTransport, setIzinTransport] = useState<string>(IZIN_KELUAR_TRANSPORT_OPTIONS[0]);
  const [izinTransportLain, setIzinTransportLain] = useState('');
  const [izinAtasPermintaan, setIzinAtasPermintaan] = useState<string>(IZIN_KELUAR_ATAS_PERMINTAAN_OPTIONS[0]);
  const [izinAtasPermintaanLain, setIzinAtasPermintaanLain] = useState('');
  const [izinTanggalSurat, setIzinTanggalSurat] = useState<string>(() => getTodayIsoLocal());
  const [izinJamKeluarTime, setIzinJamKeluarTime] = useState('');
  const [izinWaliKelas, setIzinWaliKelas] = useState('');
  const [izinGuruMapel, setIzinGuruMapel] = useState('');
  const [izinMapel, setIzinMapel] = useState('');

  const [alamat, setAlamat] = useState('');
  const [keperluan, setKeperluan] = useState('');
  const [kontak, setKontak] = useState('');
  const [buktiFile, setBuktiFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [tugasMenimbang, setTugasMenimbang] = useState('');
  const [tugasDasar, setTugasDasar] = useState('');
  const [tugasPegawai, setTugasPegawai] = useState<SuratTugasPegawaiRow[]>([
    { nama: '', nip: '', pangkatGol: '' },
  ]);
  const [tugasTglMulai, setTugasTglMulai] = useState('');
  const [tugasTglSelesai, setTugasTglSelesai] = useState('');
  const [tugasHariTanggal, setTugasHariTanggal] = useState('');
  const [tugasJamMulai, setTugasJamMulai] = useState('');
  const [tugasJamSelesai, setTugasJamSelesai] = useState('');
  const [tugasWaktu, setTugasWaktu] = useState('');
  const [tugasTempat, setTugasTempat] = useState('');

  const [ijazahRows, setIjazahRows] = useState<KesalahanIjazahRow[]>([
    {
      yangSalah: '',
      yangBenar: '',
      keterangan: 'Sesuai Bukti Akta Kelahiran, KTP, Kartu Keluarga',
    },
  ]);

  const [perbaikanKolom, setPerbaikanKolom] = useState<string>('NAMA');
  const [perbaikanKolomLainnya, setPerbaikanKolomLainnya] = useState('');
  const [perbaikanKeterangan, setPerbaikanKeterangan] = useState('');
  const [perbaikanRows, setPerbaikanRows] = useState<PerbaikanIdentitasRow[]>([
    {
      yangSalah: '',
      yangBenar: '',
      keterangan: 'Sesuai Bukti Akta Kelahiran, KTP, Kartu Keluarga',
    },
  ]);

  const [pembinaRows, setPembinaRows] = useState<string[]>(['']);
  const [siswaRows, setSiswaRows] = useState<Array<{ nama: string; kelas: string }>>([
    { nama: '', kelas: '' },
  ]);
  const [pplRows, setPplRows] = useState<Array<{ nama: string; nim: string }>>([
    { nama: '', nim: '' },
  ]);

  const isSuratTugasTanpaDasar = jenisRaw === SURAT_TUGAS_TANPA_DASAR_JENIS_LABEL;
  const isSuratTugas = jenisRaw === SURAT_TUGAS_JENIS_LABEL || isSuratTugasTanpaDasar;
  const isIzinKeluar = isIzinKeluarJenis(jenisRaw);
  const isKesalahanIjazah = jenisRaw === KESALAHAN_IJAZAH_JENIS_LABEL;
  const isPerbaikanIdentitas = jenisRaw === PERBAIKAN_IDENTITAS_JENIS_LABEL;
  const resolvedPerbaikanKolom = (
    perbaikanKolom === 'LAINNYA' ? perbaikanKolomLainnya.trim() : perbaikanKolom
  ).toUpperCase();
  const perbaikanHeaderSalah = resolvedPerbaikanKolom
    ? `${resolvedPerbaikanKolom} YANG SALAH`
    : 'YANG SALAH';
  const perbaikanHeaderBenar = resolvedPerbaikanKolom
    ? `${resolvedPerbaikanKolom} YANG BENAR`
    : 'YANG BENAR';
  const isPplListRows = jenisRaw === 'Surat Keterangan Telah Melakukan PPL';
  const isIzinLomba =
    jenisRaw === 'Surat Izin Mengikuti Lomba / Kegiatan Murid' ||
    jenisRaw === 'Surat Izin Mengikuti Lomba / Kegiatan Siswa';
  const isStudentListRows =
    jenisRaw === 'Surat Rekomendasi Lomba Murid' ||
    jenisRaw === 'Surat Rekomendasi Lomba Siswa' ||
    isIzinLomba;

  const updatePembinaRow = (idx: number, val: string) => {
    setPembinaRows((prev) => prev.map((row, i) => (i === idx ? val : row)));
  };

  const addPembinaRow = () => {
    setPembinaRows((prev) => (prev.length >= 15 ? prev : [...prev, '']));
  };

  const removePembinaRow = (idx: number) => {
    setPembinaRows((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  const updateSiswaRow = (idx: number, field: 'nama' | 'kelas', val: string) => {
    setSiswaRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row))
    );
  };

  const addSiswaRow = () => {
    setSiswaRows((prev) =>
      prev.length >= 30 ? prev : [...prev, { nama: '', kelas: '' }]
    );
  };

  const removeSiswaRow = (idx: number) => {
    setSiswaRows((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  const updatePplRow = (idx: number, field: 'nama' | 'nim', val: string) => {
    setPplRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row))
    );
  };

  const addPplRow = () => {
    setPplRows((prev) =>
      prev.length >= 30 ? prev : [...prev, { nama: '', nim: '' }]
    );
  };

  const removePplRow = (idx: number) => {
    setPplRows((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  const updateIjazahRow = (
    idx: number,
    field: keyof KesalahanIjazahRow,
    val: string
  ) => {
    setIjazahRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row))
    );
  };

  const updatePerbaikanRow = (
    idx: number,
    field: keyof PerbaikanIdentitasRow,
    val: string
  ) => {
    setPerbaikanRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row))
    );
  };

  const addPerbaikanRow = () => {
    setPerbaikanRows((prev) =>
      prev.length >= 10
        ? prev
        : [
            ...prev,
            {
              yangSalah: '',
              yangBenar: '',
              keterangan: 'Sesuai Bukti Akta Kelahiran, KTP, Kartu Keluarga',
            },
          ]
    );
  };

  const removePerbaikanRow = (idx: number) => {
    setPerbaikanRows((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  const addIjazahRow = () => {
    setIjazahRows((prev) =>
      prev.length >= 10
        ? prev
        : [
            ...prev,
            {
              yangSalah: '',
              yangBenar: '',
              keterangan: 'Sesuai Bukti Akta Kelahiran, KTP, Kartu Keluarga',
            },
          ]
    );
  };

  const removeIjazahRow = (idx: number) => {
    setIjazahRows((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  const updateTugasDateRange = (tm: string, ts: string) => {
    setTugasTglMulai(tm);
    setTugasTglSelesai(ts);
    const composed = composeHariTanggalRange(tm, 'AUTO', ts, 'AUTO');
    if (composed) setTugasHariTanggal(composed);
  };

  const updateTugasTimeRange = (jm: string, js: string) => {
    setTugasJamMulai(jm);
    setTugasJamSelesai(js);
    const jmDot = jm.replace(':', '.');
    const jsDot = js.replace(':', '.');
    if (jmDot && jsDot) {
      setTugasWaktu(`Pukul ${jmDot} s.d. ${jsDot} WITA`);
    } else if (jmDot) {
      setTugasWaktu(`Pukul ${jmDot} WITA s.d. Selesai`);
    } else if (jsDot) {
      setTugasWaktu(`Pukul ${jsDot} WITA`);
    } else {
      setTugasWaktu('');
    }
  };

  const updateTugasPegawaiRow = (
    idx: number,
    field: keyof SuratTugasPegawaiRow,
    val: string
  ) => {
    setTugasPegawai((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row))
    );
  };

  const addTugasPegawaiRow = () => {
    setTugasPegawai((prev) =>
      prev.length >= 20 ? prev : [...prev, { nama: '', nip: '', pangkatGol: '' }]
    );
  };

  const removeTugasPegawaiRow = (idx: number) => {
    setTugasPegawai((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  const selectedCustomTpl = useMemo(() => {
    if (!jenisRaw.startsWith('CUSTOM:')) return null;
    const tplId = jenisRaw.replace('CUSTOM:', '');
    return safeCustomTemplates.find((t) => t.id === tplId) || null;
  }, [jenisRaw, safeCustomTemplates]);

  const lombaPreview = useMemo(
    () => composeHariTanggalRange(lombaTglMulai, lombaHariMulai, lombaTglSelesai, lombaHariSelesai),
    [lombaTglMulai, lombaHariMulai, lombaTglSelesai, lombaHariSelesai]
  );

  const izinPreview = useMemo(
    () => composeHariTanggalRange(izinTgl, izinHari, '', 'AUTO'),
    [izinTgl, izinHari]
  );

  const hideDayPicker =
    jenisRaw === 'Surat Keterangan Telah Melakukan Penelitian' ||
    jenisRaw === 'Surat Keterangan Telah Melakukan PPL';

  const showLaporanAkhirNotice =
    !fixedJenis &&
    (jenisRaw === 'Surat Keterangan Telah Melakukan Penelitian' ||
      jenisRaw === 'Surat Keterangan Telah Melakukan PPL');

  const formTopRef = useRef<HTMLDivElement>(null);

  const handleSelectJenis = (value: string) => {
    setJenisRaw(value);
    requestAnimationFrame(() => {
      formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const updatePenelitianRange = (
    hm: string,
    tm: string,
    hs: string,
    ts: string
  ) => {
    setPenHariMulai(hm);
    setPenTglMulai(tm);
    setPenHariSelesai(hs);
    setPenTglSelesai(ts);
    const composed = hideDayPicker
      ? composeTanggalRangeNoDay(tm, ts)
      : composeHariTanggalRange(tm, hm, ts, hs);
    if (composed) setTglPenelitian(composed);
  };

  // Field visibility rules matching all built-in and custom types
  const f = useMemo(() => {
    const cfg = {
      identitas: true,
      lblNama: 'Nama Lengkap',
      lblIdentitas: 'NISN / NIM / NIP',
      reqIdentitas: false,
      nisn: false,
      nip: false,
      pangkatGolongan: false,
      namaOrtu: false,
      lblNamaOrtu: 'Nama Orang Tua / Wali',
      placeholderNamaOrtu: 'Masukkan nama orang tua / wali',
      kelas: false,
      reqKelas: false,
      tahunAjaran: false,
      ttl: false,
      reqTtl: false,
      instansi: false,
      reqInstansi: false,
      jenjang: false,
      jenisPpl: false,
      prodi: false,
      kemenag: false,
      siswaRekomendasi: false,
      lblSiswa: 'Daftar Peserta',
      placeholderSiswa: 'Ketik daftar nama peserta...',
      hintSiswa: '',
      tglPenelitian: false,
      lblTglPenelitian: 'Hari & Tanggal Pelaksanaan',
      reqTglPenelitian: true,
      waktuLomba: false,
      jamKegiatan: false,
      tglIzin: false,
      jamIzin: false,
      alamat: false,
      lblAlamat: 'Alamat Lengkap',
      reqAlamat: false,
      keperluan: false,
      lblKeperluan: 'Keperluan Surat',
      reqKeperluan: false,
      bukti: false,
    };

    if (!jenisRaw) return cfg;

    if (selectedCustomTpl) {
      const detected = detectTemplateFields(selectedCustomTpl.isi);
      cfg.lblNama = selectedCustomTpl.lblNama || 'Nama Lengkap';
      cfg.lblIdentitas = selectedCustomTpl.lblIdentitas || 'NISN / NIM / NIP';
      cfg.identitas = Boolean(selectedCustomTpl.useIdentitas);
      cfg.reqIdentitas = Boolean(selectedCustomTpl.useIdentitas);
      cfg.nisn = detected.useNisn;
      cfg.nip = detected.useNip;
      cfg.pangkatGolongan = detected.usePangkatGolongan;
      cfg.namaOrtu = detected.useNamaOrtu;
      cfg.kelas = Boolean(selectedCustomTpl.useKelas);
      cfg.reqKelas = Boolean(selectedCustomTpl.useKelas);
      cfg.tahunAjaran = Boolean(selectedCustomTpl.useTahun);
      cfg.ttl = Boolean(selectedCustomTpl.useTtl);
      cfg.reqTtl = Boolean(selectedCustomTpl.useTtl);
      cfg.alamat = Boolean(selectedCustomTpl.useAlamat);
      cfg.reqAlamat = Boolean(selectedCustomTpl.useAlamat);
      cfg.instansi = Boolean(selectedCustomTpl.useInstansi);
      cfg.reqInstansi = Boolean(selectedCustomTpl.useInstansi);
      cfg.keperluan = Boolean(selectedCustomTpl.useKeperluan);
      cfg.reqKeperluan = Boolean(selectedCustomTpl.useKeperluan);
      cfg.lblKeperluan = selectedCustomTpl.lblKeperluan || 'Keperluan / Keterangan';
      cfg.tglPenelitian = Boolean(selectedCustomTpl.useWaktu);
      cfg.lblTglPenelitian = selectedCustomTpl.lblWaktu || 'Hari / Tanggal Pelaksanaan';
      return cfg;
    }

    switch (jenisRaw) {
      case 'Surat Keterangan Aktif Murid':
      case 'Surat Keterangan Aktif Siswa':
        cfg.lblNama = 'Nama Lengkap Murid';
        cfg.lblIdentitas = 'NISN';
        cfg.reqIdentitas = true;
        cfg.namaOrtu = true;
        cfg.kelas = true;
        cfg.reqKelas = true;
        cfg.tahunAjaran = true;
        cfg.ttl = true;
        cfg.reqTtl = true;
        cfg.alamat = true;
        cfg.reqAlamat = true;
        cfg.keperluan = true;
        cfg.reqKeperluan = true;
        break;
      case 'Surat Keterangan Kelas XII':
        cfg.lblNama = 'Nama Lengkap Murid';
        cfg.lblIdentitas = 'NISN';
        cfg.reqIdentitas = true;
        cfg.kelas = true;
        cfg.reqKelas = true;
        cfg.tahunAjaran = true;
        cfg.ttl = true;
        cfg.reqTtl = true;
        cfg.alamat = true;
        cfg.reqAlamat = true;
        break;
      case 'Surat Keterangan Lulus':
        cfg.lblNama = 'Nama Lengkap Murid';
        cfg.lblIdentitas = 'NISN';
        cfg.reqIdentitas = true;
        cfg.namaOrtu = true;
        cfg.ttl = true;
        cfg.reqTtl = true;
        cfg.tahunAjaran = true;
        break;
      case 'Surat Keterangan Berkelakuan Baik':
        cfg.lblNama = 'Nama Lengkap Murid';
        cfg.lblIdentitas = 'NISN';
        cfg.reqIdentitas = true;
        cfg.ttl = true;
        cfg.reqTtl = true;
        cfg.alamat = true;
        cfg.reqAlamat = true;
        cfg.tahunAjaran = true;
        break;
      case 'Surat Keterangan Tidak Terbit SKHU':
        cfg.lblNama = 'Nama Lengkap Murid';
        cfg.lblIdentitas = 'NISN';
        cfg.reqIdentitas = true;
        cfg.ttl = true;
        cfg.reqTtl = true;
        cfg.namaOrtu = true;
        cfg.tahunAjaran = true;
        break;
      case KESALAHAN_IJAZAH_JENIS_LABEL:
        cfg.lblNama = 'Nama Lengkap Murid / Alumni';
        cfg.lblIdentitas = 'NISN';
        cfg.reqIdentitas = true;
        cfg.ttl = true;
        cfg.reqTtl = true;
        cfg.namaOrtu = true;
        cfg.bukti = true;
        break;
      case PERBAIKAN_IDENTITAS_JENIS_LABEL:
        cfg.lblNama = 'Nama Lengkap';
        cfg.lblIdentitas = 'No. Induk';
        cfg.reqIdentitas = true;
        cfg.ttl = true;
        cfg.reqTtl = true;
        cfg.namaOrtu = true;
        cfg.bukti = true;
        break;
      case 'Surat Keterangan Telah Melakukan Penelitian':
        cfg.lblNama = 'Nama Lengkap Peneliti';
        cfg.lblIdentitas = 'NIM';
        cfg.reqIdentitas = true;
        cfg.namaOrtu = true;
        cfg.lblNamaOrtu = 'Pekerjaan';
        cfg.placeholderNamaOrtu = 'Cth: Mahasiswa / Dosen / Peneliti';
        cfg.ttl = true;
        cfg.reqTtl = true;
        cfg.alamat = true;
        cfg.reqAlamat = true;
        cfg.instansi = true;
        cfg.reqInstansi = true;
        cfg.jenjang = true;
        cfg.prodi = true;
        cfg.kemenag = true;
        cfg.tglPenelitian = true;
        cfg.keperluan = true;
        cfg.lblKeperluan = 'Judul Penelitian / Tugas Akhir / Skripsi / Tesis';
        cfg.reqKeperluan = true;
        cfg.bukti = true;
        break;
      case 'Surat Keterangan Telah Melakukan PPL':
        cfg.lblNama = 'Nama Koordinator / Mahasiswa';
        cfg.lblIdentitas = 'NIM Koordinator';
        cfg.reqIdentitas = true;
        cfg.instansi = true;
        cfg.reqInstansi = true;
        cfg.jenisPpl = true;
        cfg.prodi = true;
        cfg.siswaRekomendasi = true;
        cfg.lblSiswa = 'Daftar Mahasiswa PPL';
        cfg.hintSiswa = 'Otomatis dicetak menjadi tabel bernomor (NO, NAMA, NIM).';
        cfg.tglPenelitian = true;
        cfg.bukti = true;
        break;
      case 'Surat Rekomendasi Lomba Murid':
      case 'Surat Rekomendasi Lomba Siswa':
        cfg.lblNama = 'Nama Perwakilan / Pemohon';
        cfg.identitas = false;
        cfg.siswaRekomendasi = true;
        cfg.lblSiswa = 'Daftar Murid yang Direkomendasikan';
        cfg.hintSiswa = 'Otomatis dicetak menjadi tabel bernomor (NO, NAMA, KELAS).';
        cfg.waktuLomba = true;
        cfg.alamat = true;
        cfg.lblAlamat = 'Tempat Pelaksanaan Kegiatan';
        cfg.reqAlamat = true;
        cfg.keperluan = true;
        cfg.lblKeperluan = 'Nama Kegiatan / Lomba';
        cfg.reqKeperluan = true;
        break;
      case 'Surat Izin Mengikuti Lomba / Kegiatan Murid':
      case 'Surat Izin Mengikuti Lomba / Kegiatan Siswa':
        cfg.lblNama = 'Nama Guru / Pembina Pendamping';
        cfg.identitas = false;
        cfg.siswaRekomendasi = true;
        cfg.lblSiswa = 'Daftar Peserta Didik / Murid';
        cfg.hintSiswa = 'Otomatis dicetak menjadi tabel bernomor (NO, NAMA, KELAS).';
        cfg.waktuLomba = true;
        cfg.alamat = true;
        cfg.lblAlamat = 'Tempat Pelaksanaan Kegiatan';
        cfg.reqAlamat = true;
        cfg.keperluan = true;
        cfg.lblKeperluan = 'Nama Kegiatan / Lomba';
        cfg.reqKeperluan = true;
        break;
      case 'Surat Izin Keluar Madrasah Murid':
      case 'Surat Izin Keluar Madrasah Siswa':
        cfg.identitas = false;
        cfg.kelas = false;
        cfg.tglIzin = false;
        cfg.jamIzin = false;
        cfg.keperluan = false;
        cfg.bukti = false;
        break;
      case 'Surat Balasan Kegiatan':
        cfg.lblNama = 'Nama Pemohon / Ketua Rombongan';
        cfg.identitas = false;
        cfg.instansi = true;
        cfg.reqInstansi = true;
        cfg.kemenag = true;
        cfg.keperluan = true;
        cfg.lblKeperluan = 'Jenis Kegiatan (Sesuai surat yang dibalas)';
        cfg.reqKeperluan = true;
        cfg.tglPenelitian = true;
        cfg.lblTglPenelitian = 'Hari / Tanggal Pelaksanaan (Opsional)';
        cfg.reqTglPenelitian = false;
        cfg.jamKegiatan = true;
        cfg.alamat = true;
        cfg.lblAlamat = 'Tempat Pelaksanaan (Kosong = MAN 2 Kota Makassar)';
        cfg.reqAlamat = false;
        cfg.bukti = false;
        break;
      case SURAT_TUGAS_JENIS_LABEL:
      case SURAT_TUGAS_TANPA_DASAR_JENIS_LABEL:
        cfg.identitas = false;
        cfg.bukti = false;
        break;
      default:
        cfg.kelas = true;
        cfg.keperluan = true;
        cfg.reqKeperluan = true;
        cfg.bukti = true;
        break;
    }
    return cfg;
  }, [jenisRaw, selectedCustomTpl]);

  const handleBuktiChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] || null;
    if (!selected) {
      setBuktiFile(null);
      setFileError('');
      return;
    }
    if (selected.size > MAX_UPLOAD_BYTES) {
      setBuktiFile(null);
      setFileError('Ukuran file melebihi batas maksimal 1 MB.');
      onToast(`Ukuran file bukti melebihi batas maksimal 1 MB! ${UPLOAD_FORMAT_GUIDE}`, 'error');
      e.target.value = '';
      return;
    }
    setBuktiFile(selected);
    setFileError('');
  };

  const resetForm = () => {
    setJenisRaw(fixedJenis || '');
    setNama('');
    setIdentitas('');
    setNamaOrtu('');
    setKelas('');
    setTahunAjaran('2025/2026');
    setTempatLahir('');
    setTanggalLahir('');
    setInstansi('');
    setJenjang('S1');
    setJenisPpl('PPL I');
    setProdi('');
    setNoKemenag('');
    setTglKemenag('');
    setSiswaRekomendasi('');
    setCustomNisn('');
    setCustomNip('');
    setCustomPangkatGol('');
    setPenHariMulai('AUTO');
    setPenTglMulai('');
    setPenHariSelesai('AUTO');
    setPenTglSelesai('');
    setTglPenelitian('');
    setLombaHariMulai('AUTO');
    setLombaTglMulai('');
    setLombaHariSelesai('AUTO');
    setLombaTglSelesai('');
    setLombaJamMulai('');
    setLombaJamSelesai('');
    setIzinHari('AUTO');
    setIzinTgl('');
    setJamKeluar('');
    setJamKembali('');
    setIzinTransport(IZIN_KELUAR_TRANSPORT_OPTIONS[0]);
    setIzinTransportLain('');
    setIzinAtasPermintaan(IZIN_KELUAR_ATAS_PERMINTAAN_OPTIONS[0]);
    setIzinAtasPermintaanLain('');
    setIzinTanggalSurat(getTodayIsoLocal());
    setIzinJamKeluarTime('');
    setIzinWaliKelas('');
    setIzinGuruMapel('');
    setIzinMapel('');
    setAlamat('');
    setKeperluan('');
    setKontak('');
    setBuktiFile(null);
    setFileError('');
    setTugasMenimbang('');
    setTugasDasar('');
    setTugasPegawai([{ nama: '', nip: '', pangkatGol: '' }]);
    setTugasTglMulai('');
    setTugasTglSelesai('');
    setTugasHariTanggal('');
    setTugasJamMulai('');
    setTugasJamSelesai('');
    setTugasWaktu('');
    setTugasTempat('');
    setIjazahRows([
      {
        yangSalah: '',
        yangBenar: '',
        keterangan: 'Sesuai Bukti Akta Kelahiran, KTP, Kartu Keluarga',
      },
    ]);
    setPerbaikanKolom('NAMA');
    setPerbaikanKolomLainnya('');
    setPerbaikanKeterangan('');
    setPerbaikanRows([
      {
        yangSalah: '',
        yangBenar: '',
        keterangan: 'Sesuai Bukti Akta Kelahiran, KTP, Kartu Keluarga',
      },
    ]);
    setPembinaRows(['']);
    setSiswaRows([{ nama: '', kelas: '' }]);
    setPplRows([{ nama: '', nim: '' }]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jenisRaw) {
      onToast('Silakan pilih jenis surat terlebih dahulu.', 'warning');
      return;
    }

    if (isSuratTugas) {
      const validPegawai = tugasPegawai
        .map((r) => ({
          nama: r.nama.trim(),
          nip: r.nip.trim(),
          pangkatGol: r.pangkatGol.trim(),
        }))
        .filter((r) => r.nama);
      if (!tugasMenimbang.trim()) {
        onToast(
          isSuratTugasTanpaDasar
            ? 'Kolom Nama Kegiatan wajib diisi.'
            : 'Kolom Menimbang wajib diisi.',
          'warning'
        );
        return;
      }
      if (!isSuratTugasTanpaDasar && !tugasDasar.trim()) {
        onToast('Kolom Dasar wajib diisi.', 'warning');
        return;
      }
      if (validPegawai.length === 0) {
        onToast('Isi minimal 1 nama guru atau pegawai yang ditugaskan.', 'warning');
        return;
      }
      if (!tugasHariTanggal.trim() || !tugasWaktu.trim() || !tugasTempat.trim()) {
        onToast('Hari/tanggal, waktu, dan tempat pelaksanaan wajib diisi.', 'warning');
        return;
      }
    } else if (isIzinKeluar) {
      const resolvedTransport =
        izinTransport === 'Lainnya' ? izinTransportLain.trim() : izinTransport.trim();
      const resolvedAtasPermintaan =
        izinAtasPermintaan === 'Lainnya' ? izinAtasPermintaanLain.trim() : izinAtasPermintaan.trim();
      const resolvedJam = (izinJamKeluarTime || jamKeluar).trim();
      if (!nama.trim()) {
        onToast('Nama lengkap murid wajib diisi.', 'warning');
        return;
      }
      if (!kelas.trim()) {
        onToast('Kelas / Jurusan wajib diisi.', 'warning');
        return;
      }
      if (!keperluan.trim()) {
        onToast('Keperluan izin keluar wajib diisi.', 'warning');
        return;
      }
      if (!resolvedTransport) {
        onToast('Transport wajib dipilih atau diisi.', 'warning');
        return;
      }
      if (!resolvedJam) {
        onToast('Jam keluar wajib diisi.', 'warning');
        return;
      }
      if (!resolvedAtasPermintaan) {
        onToast('Atas permintaan wajib dipilih atau diisi.', 'warning');
        return;
      }
      if (!izinTanggalSurat.trim()) {
        onToast('Tanggal izin keluar wajib diisi.', 'warning');
        return;
      }
    } else if (isIzinLomba) {
      if (!nama.trim()) {
        onToast('Nama pemohon wajib diisi.', 'warning');
        return;
      }
      const validPembina = pembinaRows.map((p) => p.trim()).filter(Boolean);
      if (validPembina.length === 0) {
        onToast('Isi minimal 1 nama guru / pembina pendamping.', 'warning');
        return;
      }
    } else if (!nama.trim()) {
      onToast('Nama lengkap dan nomor WhatsApp pemohon wajib diisi.', 'warning');
      return;
    }

    if (!isIzinKeluar && !isSuratTugas && f.kelas && f.reqKelas && !kelas.trim()) {
      onToast('Silakan pilih kelas terlebih dahulu.', 'warning');
      return;
    }

    if (isKesalahanIjazah) {
      const validIjazahRows = ijazahRows
        .map((r) => ({
          yangSalah: r.yangSalah.trim(),
          yangBenar: r.yangBenar.trim(),
          keterangan: r.keterangan.trim(),
        }))
        .filter((r) => r.yangSalah && r.yangBenar);
      if (validIjazahRows.length === 0) {
        onToast('Isi minimal 1 baris data Yang Salah dan Yang Benar.', 'warning');
        return;
      }
    }

    if (isPerbaikanIdentitas) {
      if (perbaikanKolom === 'LAINNYA' && !perbaikanKolomLainnya.trim()) {
        onToast('Silakan sebutkan jenis kesalahan identitas pada kolom Lainnya.', 'warning');
        return;
      }
      if (!perbaikanKeterangan.trim()) {
        onToast('Silakan isi keterangan kesalahan (cth: penulisan nama, tidak menggunakan tanda titik (.) di belakang nama pada ijazah).', 'warning');
        return;
      }
      const validPerbaikanRows = perbaikanRows
        .map((r) => ({ yangSalah: r.yangSalah.trim(), yangBenar: r.yangBenar.trim() }))
        .filter((r) => r.yangSalah && r.yangBenar);
      if (validPerbaikanRows.length === 0) {
        onToast('Isi minimal 1 baris data pada kolom Yang Salah dan Yang Benar.', 'warning');
        return;
      }
    }

    if (isStudentListRows) {
      const validSiswa = siswaRows
        .map((r) => ({ nama: r.nama.trim(), kelas: r.kelas.trim() }))
        .filter((r) => r.nama);
      if (validSiswa.length === 0) {
        onToast('Isi minimal 1 nama murid pada daftar peserta.', 'warning');
        return;
      }
      if (validSiswa.some((r) => !r.kelas)) {
        onToast('Lengkapi kolom Kelas untuk setiap murid yang diisi.', 'warning');
        return;
      }
    }

    if (isPplListRows) {
      const validPpl = pplRows
        .map((r) => ({ nama: r.nama.trim(), nim: r.nim.trim() }))
        .filter((r) => r.nama);
      if (validPpl.length === 0) {
        onToast('Isi minimal 1 nama mahasiswa pada daftar mahasiswa PPL.', 'warning');
        return;
      }
      if (validPpl.some((r) => !r.nim)) {
        onToast('Lengkapi kolom NIM untuk setiap mahasiswa PPL yang diisi.', 'warning');
        return;
      }
    }

    if (!kontak.trim()) {
      onToast('Nomor WhatsApp pemohon wajib diisi.', 'warning');
      return;
    }
    if (kontak.trim().length < 6) {
      onToast('Nomor WhatsApp tidak valid (minimal 6 karakter).', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      let buktiData = '';
      let buktiName = '';
      let buktiType = '';
      if (buktiFile) {
        const prepared = await prepareUploadFileData(buktiFile);
        buktiData = prepared.fileData;
        buktiName = prepared.fileName;
        buktiType = prepared.fileType;
      }

      const now = new Date();
      const jenisLabel = selectedCustomTpl ? selectedCustomTpl.nama : jenisRaw;
      const tglNow = getTanggalHariIniIndo(now);
      const id = `RQ-${now.getTime()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

      const cleanPegawai = tugasPegawai
        .map((r) => ({
          nama: r.nama.trim(),
          nip: r.nip.trim(),
          pangkatGol: r.pangkatGol.trim(),
        }))
        .filter((r) => r.nama);

      const cleanIjazahRows = ijazahRows
        .map((r) => ({
          yangSalah: r.yangSalah.trim(),
          yangBenar: r.yangBenar.trim(),
          keterangan: r.keterangan.trim() || '-',
        }))
        .filter((r) => r.yangSalah || r.yangBenar);

      const cleanPerbaikanRows = perbaikanRows
        .map((r) => ({
          yangSalah: r.yangSalah.trim(),
          yangBenar: r.yangBenar.trim(),
          keterangan: (r.keterangan || '').trim() || '-',
        }))
        .filter((r) => r.yangSalah || r.yangBenar);

      const resolvedIzinTransport =
        izinTransport === 'Lainnya' ? izinTransportLain.trim() : izinTransport.trim();
      const resolvedIzinAtasPermintaan =
        izinAtasPermintaan === 'Lainnya' ? izinAtasPermintaanLain.trim() : izinAtasPermintaan.trim();
      const resolvedIzinJam = (izinJamKeluarTime || jamKeluar).trim().replace(':', '.');
      const resolvedIzinTanggal = formatSlashDateIndo(izinTanggalSurat.trim());

      const cleanPembina = pembinaRows
        .map((p) => p.replace(/[\t\r\n]+/g, ' ').trim())
        .filter(Boolean);
      const pembinaMetaLine = isIzinLomba ? encodeIzinLombaPembinaLine(cleanPembina) : '';

      const kodeReg = await createLetterRequest(
        {
          id,
          kodeReg: '',
          noUrut: '001',
          kodeKlasifikasi: getDefaultKodeForJenis(jenisLabel, selectedCustomTpl),
          bulanTahun: getKodeBulanTahunSekarang(now),
          jenis: jenisLabel,
          customTemplateId: selectedCustomTpl?.id || '',
          nama: isSuratTugas
            ? cleanPegawai[0].nama.slice(0, FIELD_LIMITS.nama)
            : nama.trim(),
          identitas: isSuratTugas
            ? cleanPegawai[0].nip.slice(0, FIELD_LIMITS.identitas)
            : identitas.trim() || customNisn.trim() || customNip.trim(),
          namaOrtu: isSuratTugas || isIzinKeluar ? '' : namaOrtu.trim(),
          kelas: isSuratTugas ? '' : kelas.trim(),
          tahunAjaran: tahunAjaran.trim() || '2025/2026',
          ttl: isSuratTugas || isIzinKeluar ? '' : composeTtl(tempatLahir, tanggalLahir),
          instansi: isSuratTugas ? 'MAN 2 Kota Makassar' : isIzinKeluar ? '' : instansi.trim(),
          jenjang,
          jenisPpl,
          prodi: isSuratTugas || isIzinKeluar ? '' : prodi.trim(),
          noKemenag: isSuratTugas || isIzinKeluar ? '' : noKemenag.trim(),
          tglKemenag: isSuratTugas || isIzinKeluar ? '' : tglKemenag.trim(),
          siswaRekomendasi: isSuratTugas
            ? encodeSuratTugasMeta({
                dasar: isSuratTugasTanpaDasar ? '' : tugasDasar.trim(),
                pegawai: isSuratTugasTanpaDasar
                  ? cleanPegawai.map((p) => ({
                      nama: p.nama,
                      nip: '',
                      pangkatGol: p.pangkatGol,
                    }))
                  : cleanPegawai,
                hariTanggal: tugasHariTanggal.trim(),
                waktu: tugasWaktu.trim(),
                tempat: tugasTempat.trim(),
              })
            : isIzinKeluar
              ? encodeIzinKeluarMeta({
                  transport: resolvedIzinTransport,
                  atasPermintaan: resolvedIzinAtasPermintaan,
                  tanggalSurat: resolvedIzinTanggal,
                  waliKelas: izinWaliKelas.trim(),
                  guruMapel: izinGuruMapel.trim(),
                  mataPelajaran: izinMapel.trim(),
                })
              : isKesalahanIjazah
                ? encodeKesalahanIjazahMeta({
                    jenisKesalahan: '',
                    rows: cleanIjazahRows,
                  })
                : isPerbaikanIdentitas
                  ? encodePerbaikanIdentitasMeta({
                      keteranganKesalahan: perbaikanKeterangan.trim(),
                      kolomHeader: resolvedPerbaikanKolom,
                      rows: cleanPerbaikanRows,
                    })
                  : isStudentListRows
                  ? (() => {
                      const studentLines = siswaRows
                        .map((r) => ({
                          nama: r.nama.replace(/[\t\r\n]+/g, ' ').trim(),
                          kelas: r.kelas.replace(/[\t\r\n]+/g, ' ').trim(),
                        }))
                        .filter((r) => r.nama)
                        .map((r, idx) => `${idx + 1}\t${r.nama}\t${r.kelas || '-'}`)
                        .join('\n');
                      const combined = pembinaMetaLine
                        ? `${pembinaMetaLine}\n${studentLines}`
                        : studentLines;
                      return combined.slice(0, FIELD_LIMITS.siswaRekomendasi);
                    })()
                    : isPplListRows
                      ? pplRows
                          .map((r) => ({
                            nama: r.nama.replace(/[\t\r\n]+/g, ' ').trim(),
                            nim: r.nim.replace(/[\t\r\n]+/g, ' ').trim(),
                          }))
                          .filter((r) => r.nama)
                          .map((r, idx) => `${idx + 1}\t${r.nama}\t${r.nim || '-'}`)
                          .join('\n')
                          .slice(0, FIELD_LIMITS.siswaRekomendasi)
                      : selectedCustomTpl && (customNisn.trim() || customNip.trim() || customPangkatGol.trim())
                        ? encodeCustomFieldsMeta({
                            nisn: customNisn,
                            nip: customNip,
                            pangkatGolongan: customPangkatGol,
                          })
                        : siswaRekomendasi.trim(),
          tglPenelitian: isSuratTugas ? tugasHariTanggal.trim().slice(0, 160) : isIzinKeluar ? '' : tglPenelitian.trim(),
          lombaHariTanggal:
            jenisRaw === 'Surat Balasan Kegiatan' || isSuratTugas || isIzinKeluar ? '' : lombaPreview,
          lombaJamMulai: isSuratTugas ? tugasWaktu.trim().slice(0, 40) : isIzinKeluar ? '' : lombaJamMulai.trim(),
          lombaJamSelesai: isSuratTugas || isIzinKeluar ? '' : lombaJamSelesai.trim(),
          izinHariTanggal: isSuratTugas ? '' : isIzinKeluar ? resolvedIzinTanggal : izinPreview,
          jamKeluar: isSuratTugas ? '' : isIzinKeluar ? resolvedIzinJam : jamKeluar.trim(),
          jamKembali: isSuratTugas || isIzinKeluar ? '' : jamKembali.trim(),
          alamat: isSuratTugas ? tugasTempat.trim().slice(0, FIELD_LIMITS.alamat) : isIzinKeluar ? '' : alamat.trim(),
          keperluan: isSuratTugas
            ? tugasMenimbang.trim().slice(0, FIELD_LIMITS.keperluan)
            : isKesalahanIjazah
              ? ''
              : isPerbaikanIdentitas
                ? perbaikanKeterangan.trim().slice(0, FIELD_LIMITS.keperluan)
                : keperluan.trim(),
          kontak: kontak.trim(),
          buktiName,
          buktiType,
          buktiData,
          tanggalPengajuan: tglNow,
          tanggalCetak: tglNow,
          timestamp: now.getTime(),
          status: 'Menunggu Diproses',
        },
        { serviceCode: 'SRT', date: now }
      );

      const savedWa = kontak.trim();
      resetForm();
      onSuccess(
        'Permohonan Surat Berhasil Diajukan',
        kodeReg,
        savedWa,
        'Pengajuan surat keluar Anda menunggu verifikasi Admin'
      );
    } catch (err) {
      console.error(err);
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal mengajukan permohonan surat. Periksa isian Anda dan coba lagi.';
      onToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-full bg-slate-50/70 py-7 px-4 sm:px-6 view-enter">
      <div
        ref={formTopRef}
        className="max-w-4xl mx-auto rounded-2xl shadow-sm border border-slate-200/90 overflow-hidden scroll-mt-4"
      >
        <div className="bg-gradient-to-br from-teal-950 via-emerald-900 to-teal-800 p-6 sm:p-8 text-white">
          <p className="text-xs font-medium text-lime-200 mb-1.5">
            {fixedJenis
              ? 'Panel Admin · MAN 2 Kota Makassar'
              : 'Layanan Pengajuan Surat Keluar · MAN 2 Kota Makassar'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {fixedJenis ? `Buat ${fixedJenis}` : 'Formulir Permohonan Surat'}
          </h1>
          <p className="text-xs sm:text-sm text-teal-100/85 mt-1.5">
            {fixedJenis
              ? 'Lengkapi data surat yang dibalas, lalu simpan agar langsung masuk ke Kelola Permintaan untuk penomoran dan cetak PDF/Word.'
              : 'Pilih jenis surat yang dibutuhkan, lengkapi data sesuai kolom, lalu kirim pengajuan.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="bg-white p-6 sm:p-8 space-y-5">
          {!fixedJenis && jenisRaw && (() => {
            const { Icon: SelectedIcon, boxCls: selectedBoxCls } = getJenisSuratVisual(jenisRaw);
            const selectedLabel =
              safeCustomTemplates.find((t) => `CUSTOM:${t.id}` === jenisRaw)?.nama ||
              (jenisRaw === SURAT_TUGAS_JENIS_LABEL
                ? 'Surat Tugas Guru/Pegawai (Dengan Dasar Surat)'
                : jenisRaw);
            return (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 sm:px-4 sm:py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${selectedBoxCls}`}
                  >
                    <SelectedIcon className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[11px] font-semibold text-emerald-700 leading-tight">
                      Jenis Surat Dipilih
                    </div>
                    <div className="text-sm font-bold text-emerald-950 leading-snug break-words">
                      {selectedLabel}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectJenis('')}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-emerald-700 text-emerald-800 hover:text-white border border-emerald-300 text-xs font-bold transition-colors cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Ganti Jenis Surat
                </button>
              </div>
            );
          })()}

          {!fixedJenis && !jenisRaw && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div id="req-jenis-label" className="text-xs font-bold text-emerald-950">
                Pilih Jenis Surat <span className="text-rose-600">*</span>
              </div>
              <span className="text-xs text-slate-500">
                Klik salah satu jenis surat di bawah untuk langsung mengisi formulir
              </span>
            </div>
            <div
              role="radiogroup"
              aria-labelledby="req-jenis-label"
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5"
            >
              {[
                ...BUILTIN_JENIS_SURAT.filter((name) => name !== 'Surat Balasan Kegiatan').map(
                  (name): { value: string; label: string; description?: string } =>
                    name === SURAT_TUGAS_JENIS_LABEL
                      ? {
                          value: name,
                          label: 'Surat Tugas Guru/Pegawai (Dengan Dasar Surat)',
                          description:
                            'Untuk kegiatan yang menindaklanjuti surat undangan, edaran, atau SK tertentu.',
                        }
                      : name === SURAT_TUGAS_TANPA_DASAR_JENIS_LABEL
                        ? {
                            value: name,
                            label: 'Surat Tugas Guru/Pegawai (Tanpa Dasar Surat)',
                            description:
                              'Untuk kegiatan internal/rutin yang tidak merujuk pada undangan atau SK resmi.',
                          }
                        : { value: name, label: name }
                ),
                ...safeCustomTemplates.map((tpl): { value: string; label: string; description?: string } => ({
                  value: `CUSTOM:${tpl.id}`,
                  label: tpl.nama,
                })),
              ].map((item) => {
                const { Icon, boxCls } = getJenisSuratVisual(item.value);
                return (
                  <button
                    key={item.value}
                    type="button"
                    role="radio"
                    aria-checked={false}
                    onClick={() => handleSelectJenis(item.value)}
                    className="group w-full min-h-[58px] px-3.5 py-2.5 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-1 bg-white border-slate-200 text-slate-800 hover:border-emerald-400 hover:bg-emerald-50/40 hover:text-emerald-950 hover:shadow-xs"
                  >
                    <span
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${boxCls}`}
                    >
                      <Icon className="w-[18px] h-[18px]" />
                    </span>
                    <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                      <span className="text-[13px] leading-snug font-semibold block">
                        {item.label}
                      </span>
                      {item.description && (
                        <span className="text-[11px] leading-snug font-normal block text-slate-500 group-hover:text-emerald-900/75">
                          {item.description}
                        </span>
                      )}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-emerald-600 group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>
                );
              })}
              {onOpenCuti && (
                <button
                  type="button"
                  onClick={onOpenCuti}
                  className="group w-full min-h-[58px] px-3.5 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50/35 text-left flex items-center gap-3 text-emerald-950 hover:border-emerald-500 hover:bg-emerald-50 hover:shadow-xs transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-1"
                >
                  <span className="w-9 h-9 rounded-lg bg-lime-200/85 text-emerald-900 flex items-center justify-center shrink-0 transition-transform group-hover:scale-105">
                    <CalendarOff className="w-[18px] h-[18px]" />
                  </span>
                  <span className="text-[13px] leading-snug font-semibold flex-1 min-w-0">
                    Pengajuan Cuti Pegawai
                  </span>
                  <ChevronRight className="w-4 h-4 text-emerald-600/80 group-hover:translate-x-0.5 transition-transform shrink-0" />
                </button>
              )}
            </div>
          </div>
          )}

          {!jenisRaw && !fixedJenis && (
            <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Kolom isian akan tampil otomatis sesuai jenis surat yang Anda pilih di atas.
              </p>
              <button
                type="button"
                onClick={onBack}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors text-xs cursor-pointer shrink-0 self-start sm:self-auto"
              >
                Kembali ke Beranda
              </button>
            </div>
          )}

          {jenisRaw && (
            <div className="space-y-4 pt-4 border-t border-slate-100">
              {selectedCustomTpl && (
                <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 leading-relaxed">
                  Anda hanya perlu mengisi data identitas di bawah ini. Seluruh isi dan format surat lainnya mengikuti template resmi <strong>{selectedCustomTpl.nama}</strong>.
                </div>
              )}

              {isSuratTugas && (
                <div className="space-y-5">
                  <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 leading-relaxed">
                    {isSuratTugasTanpaDasar ? (
                      <>
                        Lengkapi kolom isian di bawah ini untuk <strong>Surat Tugas Guru/Pegawai (Tanpa Dasar Surat)</strong> kegiatan internal/rutin. Hasil PDF dan Word akan dicetak rapi dengan teks hitam resmi berkop MAN 2 Kota Makassar sesuai format tabel 3 kolom (NO., NAMA, Pangkat Jabatan,Gol).
                      </>
                    ) : (
                      <>
                        Lengkapi kolom isian di bawah ini sesuai bagian teks merah pada format <strong>Surat Tugas</strong>. Hasil PDF dan Word akan dicetak rapi dengan teks hitam resmi berkop MAN 2 Kota Makassar.
                      </>
                    )}
                  </div>

                  {isSuratTugasTanpaDasar ? (
                    <div>
                      <label htmlFor="tugas-menimbang" className="block text-xs font-bold text-slate-700 mb-1">
                        Nama Kegiatan <span className="text-rose-600">*</span>
                      </label>
                      <p className="text-[11px] text-slate-500 leading-relaxed mb-1.5">
                        Cth: Perkemahan Pramuka Madrasah Se-Sulawesi Selatan
                      </p>
                      <textarea
                        id="tugas-menimbang"
                        rows={2}
                        required
                        maxLength={FIELD_LIMITS.keperluan}
                        value={tugasMenimbang}
                        onChange={(e) => setTugasMenimbang(e.target.value)}
                        placeholder="Tulis nama kegiatan internal/rutin..."
                        className="w-full px-4 py-2.5 field-input rounded-xl text-sm leading-relaxed"
                      />
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <span className="text-[11px] text-slate-500">
                          Otomatis dicetak menjadi: <span className="font-medium text-slate-700">&ldquo;Dalam rangka kegiatan [Nama Kegiatan], Kepala Madrasah memberikan tugas kepada:&rdquo;</span>
                        </span>
                        <span className="text-[11px] text-slate-400 font-mono tabular-nums shrink-0">
                          {tugasMenimbang.length}/{FIELD_LIMITS.keperluan}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div>
                        <label htmlFor="tugas-menimbang" className="block text-xs font-bold text-slate-700 mb-1">
                          Menimbang <span className="text-rose-600">*</span>
                        </label>
                        <p className="text-[11px] text-slate-500 leading-relaxed mb-1.5">
                          Cth: Menindaklanjuti Surat Keputusan Wali Kota Makassar Nomor ..., tentang ..., maka perlu menugaskan Guru/Pegawai pada kegiatan tersebut
                        </p>
                        <textarea
                          id="tugas-menimbang"
                          rows={3}
                          required
                          maxLength={FIELD_LIMITS.keperluan}
                          value={tugasMenimbang}
                          onChange={(e) => setTugasMenimbang(e.target.value)}
                          className="w-full px-4 py-2.5 field-input rounded-xl text-sm leading-relaxed"
                        />
                        <div className="flex justify-end mt-1">
                          <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                            {tugasMenimbang.length}/{FIELD_LIMITS.keperluan}
                          </span>
                        </div>
                      </div>

                      <div>
                        <label htmlFor="tugas-dasar" className="block text-xs font-bold text-slate-700 mb-1">
                          Dasar <span className="text-rose-600">*</span>
                        </label>
                        <p className="text-[11px] text-slate-500 leading-relaxed mb-1.5">
                          Cth: Surat Kementerian Agama Kota Makassar, Nomor: B-..., perihal: Undangan ...
                        </p>
                        <textarea
                          id="tugas-dasar"
                          rows={3}
                          required
                          maxLength={1200}
                          value={tugasDasar}
                          onChange={(e) => setTugasDasar(e.target.value)}
                          className="w-full px-4 py-2.5 field-input rounded-xl text-sm leading-relaxed"
                        />
                        <p className="text-[11px] text-slate-500 mt-1">
                          Akhiran <span className="font-medium text-slate-700">&ldquo;, maka dengan ini :&rdquo;</span> ditambahkan otomatis pada hasil surat.
                        </p>
                      </div>
                    </>
                  )}

                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-800">
                          {isSuratTugasTanpaDasar
                            ? 'Daftar Guru / Pegawai yang Ditugaskan'
                            : 'Kepada — Daftar Guru / Pegawai yang Ditugaskan'}{' '}
                          <span className="text-rose-600">*</span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {isSuratTugasTanpaDasar
                            ? 'Otomatis dicetak menjadi tabel 3 kolom (NO., NAMA, Pangkat Jabatan,Gol). Kosongkan Pangkat/Jabatan/Gol bila ingin tertulis "-".'
                            : 'Otomatis dicetak menjadi tabel bernomor (NO, NAMA, NIP, PANGKAT/GOL).'}
                        </p>
                        <p className="text-[11px] text-amber-800 font-medium mt-0.5">
                          Jika lebih dari 1 orang, silakan klik tombol &ldquo;+ Tambah Baris&rdquo; untuk penulisan nama selanjutnya.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={addTugasPegawaiRow}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Tambah Baris
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {tugasPegawai.map((row, idx) => (
                        <div
                          key={idx}
                          className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-emerald-800">
                              Pegawai / Guru #{idx + 1}
                            </span>
                            {tugasPegawai.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeTugasPegawaiRow(idx)}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Hapus
                              </button>
                            )}
                          </div>
                          <div
                            className={`grid grid-cols-1 gap-2.5 ${
                              isSuratTugasTanpaDasar ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
                            }`}
                          >
                            <div>
                              <label
                                htmlFor={`tugas-nama-${idx}`}
                                className="block text-[11px] font-semibold text-slate-600 mb-1"
                              >
                                Nama Lengkap &amp; Gelar <span className="text-rose-600">*</span>
                              </label>
                              <input
                                id={`tugas-nama-${idx}`}
                                type="text"
                                required
                                maxLength={120}
                                value={row.nama}
                                onChange={(e) => updateTugasPegawaiRow(idx, 'nama', e.target.value)}
                                placeholder={
                                  isSuratTugasTanpaDasar
                                    ? 'Cth: Nursakinah, S.Pd., M.Pd.'
                                    : 'Cth: Hj. Kamariah Rahman, S.Pd., M.Pd.'
                                }
                                className="w-full px-3 py-2 bg-white field-input rounded-lg text-xs"
                              />
                            </div>
                            {!isSuratTugasTanpaDasar && (
                              <div>
                                <label
                                  htmlFor={`tugas-nip-${idx}`}
                                  className="block text-[11px] font-semibold text-slate-600 mb-1"
                                >
                                  NIP
                                </label>
                                <input
                                  id={`tugas-nip-${idx}`}
                                  type="text"
                                  maxLength={40}
                                  value={row.nip}
                                  onChange={(e) => updateTugasPegawaiRow(idx, 'nip', e.target.value)}
                                  placeholder="Cth: 197401012007012047"
                                  className="w-full px-3 py-2 bg-white field-input rounded-lg text-xs font-mono"
                                />
                              </div>
                            )}
                            <div>
                              <label
                                htmlFor={`tugas-gol-${idx}`}
                                className="block text-[11px] font-semibold text-slate-600 mb-1"
                              >
                                {isSuratTugasTanpaDasar
                                  ? 'Pangkat / Jabatan / Gol (Opsional)'
                                  : 'Pangkat / Gol'}
                              </label>
                              <input
                                id={`tugas-gol-${idx}`}
                                type="text"
                                maxLength={80}
                                value={row.pangkatGol}
                                onChange={(e) => updateTugasPegawaiRow(idx, 'pangkatGol', e.target.value)}
                                placeholder={
                                  isSuratTugasTanpaDasar
                                    ? 'Cth: Pembina Tk I/IV/b (kosong = -)'
                                    : 'Cth: Pembina/IV/a'
                                }
                                className="w-full px-3 py-2 bg-white field-input rounded-lg text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-3.5">
                    <div className="text-xs font-bold text-slate-800">
                      {isSuratTugasTanpaDasar
                        ? 'Jadwal & Tempat Pelaksanaan Kegiatan'
                        : 'Untuk — Jadwal & Tempat Pelaksanaan Kegiatan'}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="tugas-tgl-mulai" className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Pilih Tanggal Mulai (Otomatis Hari)
                        </label>
                        <input
                          id="tugas-tgl-mulai"
                          type="date"
                          value={tugasTglMulai}
                          onChange={(e) => updateTugasDateRange(e.target.value, tugasTglSelesai)}
                          className="w-full px-3 py-2 bg-white field-input rounded-lg text-xs"
                        />
                      </div>
                      <div>
                        <label htmlFor="tugas-tgl-selesai" className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Tanggal Selesai (Opsional, bila &gt; 1 hari)
                        </label>
                        <input
                          id="tugas-tgl-selesai"
                          type="date"
                          value={tugasTglSelesai}
                          onChange={(e) => updateTugasDateRange(tugasTglMulai, e.target.value)}
                          className="w-full px-3 py-2 bg-white field-input rounded-lg text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="tugas-hari-tgl" className="block text-xs font-bold text-slate-700 mb-1">
                        {isSuratTugasTanpaDasar
                          ? 'Hari/tanggal (Tercetak di Surat)'
                          : 'Hari, Tanggal (Tercetak di Surat)'}{' '}
                        <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="tugas-hari-tgl"
                        type="text"
                        required
                        maxLength={160}
                        value={tugasHariTanggal}
                        onChange={(e) => setTugasHariTanggal(e.target.value)}
                        placeholder={
                          isSuratTugasTanpaDasar
                            ? 'Cth: Kamis s.d. Jumat, 3 – 4 September 2026'
                            : 'Cth: Selasa, 29 Desember 2026'
                        }
                        className="w-full px-3.5 py-2.5 bg-white field-input rounded-xl text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="tugas-jam-mulai" className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Pilih Waktu Mulai
                        </label>
                        <JamMenitPicker
                          id="tugas-jam-mulai"
                          format="colon"
                          compact
                          value={tugasJamMulai}
                          onChange={(val) => updateTugasTimeRange(val, tugasJamSelesai)}
                        />
                      </div>
                      <div>
                        <label htmlFor="tugas-jam-selesai" className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Waktu Selesai (Opsional)
                        </label>
                        <JamMenitPicker
                          id="tugas-jam-selesai"
                          format="colon"
                          compact
                          value={tugasJamSelesai}
                          onChange={(val) => updateTugasTimeRange(tugasJamMulai, val)}
                          emptyHint="Kosong = Selesai"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="tugas-waktu" className="block text-xs font-bold text-slate-700 mb-1">
                          Waktu (Tercetak di Surat) <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="tugas-waktu"
                          type="text"
                          required
                          maxLength={120}
                          value={tugasWaktu}
                          onChange={(e) => setTugasWaktu(e.target.value)}
                          placeholder={
                            isSuratTugasTanpaDasar
                              ? 'Cth: Pukul 13:00 WITA s.d. selesai'
                              : 'Cth: Pukul 08.00 WITA s.d. Selesai'
                          }
                          className="w-full px-3.5 py-2.5 bg-white field-input rounded-xl text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor="tugas-tempat" className="block text-xs font-bold text-slate-700 mb-1">
                          Tempat <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="tugas-tempat"
                          type="text"
                          required
                          maxLength={300}
                          value={tugasTempat}
                          onChange={(e) => setTugasTempat(e.target.value)}
                          placeholder={
                            isSuratTugasTanpaDasar
                              ? 'Cth: Bumi Perkemahan Caddika Gowa'
                              : 'Cth: Pondok Pesantren Puteri Ummul Mukminin'
                          }
                          className="w-full px-3.5 py-2.5 bg-white field-input rounded-xl text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {isIzinKeluar && (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-4 sm:p-5 space-y-4">
                    <div className="flex items-start gap-3">
                      <span className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                        <DoorOpen className="w-5 h-5" />
                      </span>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          Surat Keterangan Izin Meninggalkan Kelas/Madrasah
                        </h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Format tercetak tanpa nomor surat, lengkap dengan baris isian siswa dan kolom tanda tangan 3 pihak (Wali Kelas/Guru BK, Guru Mata Pelajaran, dan Yang Meminta Izin).
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2">
                        <label htmlFor="izin-nama" className="block text-xs font-bold text-slate-700 mb-1.5">
                          Nama Lengkap Murid <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="izin-nama"
                          type="text"
                          required
                          maxLength={FIELD_LIMITS.nama}
                          value={nama}
                          onChange={(e) => setNama(e.target.value)}
                          placeholder="Cth: Muh. Al-Fadil Muhaimin"
                          className="w-full px-4 py-2.5 bg-white field-input rounded-xl text-sm"
                        />
                      </div>

                      <div>
                        <label htmlFor="izin-nis" className="block text-xs font-bold text-slate-700 mb-1.5">
                          NIS <span className="text-slate-400 font-normal">(opsional)</span>
                        </label>
                        <input
                          id="izin-nis"
                          type="text"
                          maxLength={FIELD_LIMITS.identitas}
                          value={identitas}
                          onChange={(e) => setIdentitas(e.target.value)}
                          placeholder="Kosongkan jika belum ada"
                          className="w-full px-4 py-2.5 bg-white field-input rounded-xl text-sm font-mono"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="izin-kelas" className="block text-xs font-bold text-slate-700 mb-1.5">
                          Kelas / Jurusan <span className="text-rose-600">*</span>
                        </label>
                        <KelasSelector
                          id="izin-kelas"
                          required
                          value={kelas}
                          onChange={setKelas}
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label htmlFor="izin-keperluan" className="block text-xs font-bold text-slate-700 mb-1.5">
                          Keperluan <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="izin-keperluan"
                          type="text"
                          required
                          maxLength={FIELD_LIMITS.keperluan}
                          value={keperluan}
                          onChange={(e) => setKeperluan(e.target.value)}
                          placeholder="Cth: Keperluan Keluarga"
                          className="w-full px-4 py-2.5 bg-white field-input rounded-xl text-sm"
                        />
                      </div>

                      <div>
                        <label htmlFor="izin-transport" className="block text-xs font-bold text-slate-700 mb-1.5">
                          Transport <span className="text-rose-600">*</span>
                        </label>
                        <select
                          id="izin-transport"
                          value={izinTransport}
                          onChange={(e) => setIzinTransport(e.target.value)}
                          className="w-full px-4 py-2.5 bg-white field-input rounded-xl text-sm"
                        >
                          {IZIN_KELUAR_TRANSPORT_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                        {izinTransport === 'Lainnya' && (
                          <input
                            type="text"
                            required
                            maxLength={100}
                            value={izinTransportLain}
                            onChange={(e) => setIzinTransportLain(e.target.value)}
                            placeholder="Sebutkan jenis transport"
                            className="mt-2 w-full px-4 py-2 bg-white field-input rounded-xl text-sm"
                          />
                        )}
                      </div>

                      <div>
                        <label htmlFor="izin-jam-keluar" className="block text-xs font-bold text-slate-700 mb-1.5">
                          Jam Keluar <span className="text-rose-600">*</span>
                        </label>
                        <JamMenitPicker
                          id="izin-jam-keluar"
                          format="colon"
                          required
                          value={izinJamKeluarTime}
                          onChange={(val) => {
                            setIzinJamKeluarTime(val);
                            setJamKeluar(val.replace(':', '.'));
                          }}
                        />
                      </div>

                      <div>
                        <label htmlFor="izin-atas-permintaan" className="block text-xs font-bold text-slate-700 mb-1.5">
                          Atas Permintaan <span className="text-rose-600">*</span>
                        </label>
                        <select
                          id="izin-atas-permintaan"
                          value={izinAtasPermintaan}
                          onChange={(e) => setIzinAtasPermintaan(e.target.value)}
                          className="w-full px-4 py-2.5 bg-white field-input rounded-xl text-sm"
                        >
                          {IZIN_KELUAR_ATAS_PERMINTAAN_OPTIONS.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                        {izinAtasPermintaan === 'Lainnya' && (
                          <input
                            type="text"
                            required
                            maxLength={100}
                            value={izinAtasPermintaanLain}
                            onChange={(e) => setIzinAtasPermintaanLain(e.target.value)}
                            placeholder="Sebutkan atas permintaan siapa"
                            className="mt-2 w-full px-4 py-2 bg-white field-input rounded-xl text-sm"
                          />
                        )}
                      </div>

                      <div>
                        <label htmlFor="izin-tanggal-surat" className="block text-xs font-bold text-slate-700 mb-1.5">
                          Tanggal Izin <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="izin-tanggal-surat"
                          type="date"
                          required
                          value={izinTanggalSurat}
                          onChange={(e) => setIzinTanggalSurat(e.target.value)}
                          className="w-full px-4 py-2.5 bg-white field-input rounded-xl text-sm"
                        />
                        {izinTanggalSurat && (
                          <p className="text-[11px] text-slate-500 mt-1">
                            Tercetak: <span className="font-semibold text-slate-700">Makassar, {formatSlashDateIndo(izinTanggalSurat)}</span>
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-3">
                    <div>
                      <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                        Data Pengetahui (Opsional)
                      </h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Boleh dikosongkan untuk tanda tangan dan pengisian nama basah setelah surat dicetak.
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor="izin-wali-kelas" className="block text-xs font-semibold text-slate-700 mb-1">
                          Wali Kelas / Guru BK
                        </label>
                        <input
                          id="izin-wali-kelas"
                          type="text"
                          maxLength={100}
                          value={izinWaliKelas}
                          onChange={(e) => setIzinWaliKelas(e.target.value)}
                          placeholder="Nama Wali Kelas / BK"
                          className="w-full px-3.5 py-2 bg-white field-input rounded-xl text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor="izin-guru-mapel" className="block text-xs font-semibold text-slate-700 mb-1">
                          Guru Mata Pelajaran
                        </label>
                        <input
                          id="izin-guru-mapel"
                          type="text"
                          maxLength={100}
                          value={izinGuruMapel}
                          onChange={(e) => setIzinGuruMapel(e.target.value)}
                          placeholder="Nama Guru Mapel"
                          className="w-full px-3.5 py-2 bg-white field-input rounded-xl text-sm"
                        />
                      </div>
                      <div>
                        <label htmlFor="izin-mapel" className="block text-xs font-semibold text-slate-700 mb-1">
                          Mata Pelajaran
                        </label>
                        <input
                          id="izin-mapel"
                          type="text"
                          maxLength={80}
                          value={izinMapel}
                          onChange={(e) => setIzinMapel(e.target.value)}
                          placeholder="Cth: Bhs Arab"
                          className="w-full px-3.5 py-2 bg-white field-input rounded-xl text-sm"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {!isSuratTugas && !isIzinKeluar && isIzinLomba && (
                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="req-nama-pemohon-lomba"
                      className="block text-xs font-bold text-slate-700 mb-1.5"
                    >
                      Nama Pemohon <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="req-nama-pemohon-lomba"
                      type="text"
                      required
                      maxLength={FIELD_LIMITS.nama}
                      value={nama}
                      onChange={(e) => setNama(e.target.value)}
                      placeholder="Masukkan nama lengkap pemohon"
                      className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                    />
                    <p className="text-[11px] text-slate-500 mt-1">
                      Hanya tersimpan sebagai data pemohon untuk admin dan tidak dicetak di dalam surat.
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-slate-800">
                          {f.lblNama} <span className="text-rose-600">*</span>
                        </div>
                        <p className="text-[11px] text-amber-800 font-medium mt-0.5">
                          Jika lebih dari 1 pembina, silakan klik tombol &ldquo;+ Tambah Baris&rdquo; untuk penulisan nama pembina selanjutnya.
                        </p>
                      </div>
                    <button
                      type="button"
                      onClick={addPembinaRow}
                      disabled={pembinaRows.length >= 15}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 border border-emerald-200 text-emerald-800 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Baris
                    </button>
                  </div>
                  <div className="space-y-2.5">
                    {pembinaRows.map((val, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <label
                            htmlFor={`pembina-nama-${idx}`}
                            className="text-[11px] font-bold text-emerald-800"
                          >
                            Pembina #{idx + 1} <span className="text-rose-600">*</span>
                          </label>
                          {pembinaRows.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removePembinaRow(idx)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Hapus
                            </button>
                          )}
                        </div>
                        <input
                          id={`pembina-nama-${idx}`}
                          type="text"
                          required
                          maxLength={FIELD_LIMITS.nama}
                          value={val}
                          onChange={(e) => updatePembinaRow(idx, e.target.value)}
                          placeholder="Masukkan nama lengkap guru / pembina pendamping"
                          className="w-full px-3.5 py-2 bg-white field-input rounded-lg text-sm"
                        />
                      </div>
                    ))}
                  </div>
                  </div>
                </div>
              )}

              {!isSuratTugas && !isIzinKeluar && !isIzinLomba && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className={f.identitas ? '' : 'sm:col-span-2'}>
                  <label htmlFor="req-nama" className="block text-xs font-bold text-slate-700 mb-1.5">
                    {f.lblNama} <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="req-nama"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.nama}
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    placeholder="Masukkan nama lengkap"
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                  />
                </div>
                {f.identitas && (
                  <div>
                    <label htmlFor="req-identitas" className="block text-xs font-bold text-slate-700 mb-1.5">
                      {f.lblIdentitas} {f.reqIdentitas && <span className="text-rose-600">*</span>}
                    </label>
                    <input
                      id="req-identitas"
                      type="text"
                      required={f.reqIdentitas}
                      maxLength={FIELD_LIMITS.identitas}
                      value={identitas}
                      onChange={(e) => setIdentitas(e.target.value)}
                      placeholder="Masukkan nomor identitas"
                      className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
                    />
                  </div>
                )}
              </div>
              )}

              {(f.nisn || f.nip) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {f.nisn && (
                    <div>
                      <label htmlFor="req-custom-nisn" className="block text-xs font-bold text-slate-700 mb-1.5">
                        NISN <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="req-custom-nisn"
                        type="text"
                        required
                        maxLength={40}
                        value={customNisn}
                        onChange={(e) => setCustomNisn(e.target.value)}
                        placeholder="Masukkan NISN"
                        className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
                      />
                    </div>
                  )}
                  {f.nip && (
                    <div>
                      <label htmlFor="req-custom-nip" className="block text-xs font-bold text-slate-700 mb-1.5">
                        NIP <span className="text-rose-600">*</span>
                      </label>
                      <input
                        id="req-custom-nip"
                        type="text"
                        required
                        maxLength={40}
                        value={customNip}
                        onChange={(e) => setCustomNip(e.target.value)}
                        placeholder="Masukkan NIP"
                        className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
                      />
                    </div>
                  )}
                </div>
              )}

              {f.pangkatGolongan && (
                <div>
                  <label htmlFor="req-custom-pangkat" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Pangkat / Golongan <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="req-custom-pangkat"
                    type="text"
                    required
                    maxLength={120}
                    value={customPangkatGol}
                    onChange={(e) => setCustomPangkatGol(e.target.value)}
                    placeholder="Cth: Penata Tk. I / III/d"
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                  />
                </div>
              )}

              {f.namaOrtu && (
                <div>
                  <label htmlFor="req-ortu" className="block text-xs font-bold text-slate-700 mb-1.5">
                    {f.lblNamaOrtu} <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="req-ortu"
                    type="text"
                    required
                    maxLength={FIELD_LIMITS.nama}
                    value={namaOrtu}
                    onChange={(e) => setNamaOrtu(e.target.value)}
                    placeholder={f.placeholderNamaOrtu}
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                  />
                </div>
              )}

              {(f.kelas || f.tahunAjaran) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {f.kelas && (
                    <div className="sm:col-span-2">
                      <label htmlFor="req-kelas" className="block text-xs font-bold text-slate-700 mb-1.5">
                        Kelas {f.reqKelas && <span className="text-rose-600">*</span>}
                      </label>
                      <KelasSelector
                        id="req-kelas"
                        required={f.reqKelas}
                        value={kelas}
                        onChange={setKelas}
                      />
                    </div>
                  )}
                  {f.tahunAjaran && (
                    <div>
                      <label htmlFor="req-tahun" className="block text-xs font-bold text-slate-700 mb-1.5">
                        Tahun Pelajaran
                      </label>
                      <input
                        id="req-tahun"
                        type="text"
                        maxLength={FIELD_LIMITS.tahunAjaran}
                        value={tahunAjaran}
                        onChange={(e) => setTahunAjaran(e.target.value)}
                        placeholder="Cth: 2025/2026"
                        className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
                      />
                    </div>
                  )}
                </div>
              )}

              {f.ttl && (
                <div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="req-tempat-lahir" className="block text-xs font-bold text-slate-700 mb-1.5">
                        Tempat Lahir {f.reqTtl && <span className="text-rose-600">*</span>}
                      </label>
                      <input
                        id="req-tempat-lahir"
                        type="text"
                        required={f.reqTtl}
                        maxLength={65}
                        value={tempatLahir}
                        onChange={(e) => setTempatLahir(e.target.value)}
                        placeholder="Cth: Makassar"
                        className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                      />
                    </div>
                    <div>
                      <label htmlFor="req-tanggal-lahir" className="block text-xs font-bold text-slate-700 mb-1.5">
                        Tanggal Lahir {f.reqTtl && <span className="text-rose-600">*</span>}
                      </label>
                      <input
                        id="req-tanggal-lahir"
                        type="date"
                        required={f.reqTtl}
                        max={new Date().toISOString().split('T')[0]}
                        value={tanggalLahir}
                        onChange={(e) => setTanggalLahir(e.target.value)}
                        className="w-full px-4 py-2.5 field-input rounded-xl text-sm bg-white"
                      />
                    </div>
                  </div>
                  {(tempatLahir.trim() || tanggalLahir) && (
                    <p className="text-[11px] text-emerald-700 mt-1.5">
                      Format di surat: <strong className="font-semibold">{composeTtl(tempatLahir, tanggalLahir)}</strong>
                    </p>
                  )}
                </div>
              )}

              {f.instansi && (
                <div>
                  <label htmlFor="req-instansi" className="block text-xs font-bold text-slate-700 mb-1.5">
                    {jenisRaw === 'Surat Balasan Kegiatan'
                      ? 'Instansi / Lembaga'
                      : 'Asal Perguruan Tinggi / Instansi'}{' '}
                    {f.reqInstansi && <span className="text-rose-600">*</span>}
                  </label>
                  <input
                    id="req-instansi"
                    type="text"
                    required={f.reqInstansi}
                    maxLength={FIELD_LIMITS.instansi}
                    value={instansi}
                    onChange={(e) => setInstansi(e.target.value)}
                    placeholder={
                      jenisRaw === 'Surat Balasan Kegiatan'
                        ? 'Cth: UIN Alauddin Makassar / Komunitas...'
                        : 'Cth: Universitas Negeri Makassar'
                    }
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                  />
                </div>
              )}

              {(f.jenjang || f.jenisPpl || f.prodi) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {f.jenjang && (
                    <div>
                      <label htmlFor="req-jenjang" className="block text-xs font-bold text-slate-700 mb-1.5">
                        Jenjang Pendidikan
                      </label>
                      <select
                        id="req-jenjang"
                        value={jenjang}
                        onChange={(e) => setJenjang(e.target.value)}
                        className="w-full px-4 py-2.5 field-input rounded-xl text-sm bg-white"
                      >
                        <option value="S1">Skripsi (S1)</option>
                        <option value="S2">Tesis (S2)</option>
                        <option value="S3">Disertasi (S3)</option>
                        <option value="D3">Tugas Akhir (D3)</option>
                        <option value="Tugas Kuliah">Tugas Kuliah</option>
                      </select>
                    </div>
                  )}
                  {f.jenisPpl && (
                    <div>
                      <label htmlFor="req-ppl" className="block text-xs font-bold text-slate-700 mb-1.5">
                        Tahap / Jenis PPL
                      </label>
                      <select
                        id="req-ppl"
                        value={jenisPpl}
                        onChange={(e) => setJenisPpl(e.target.value)}
                        className="w-full px-4 py-2.5 field-input rounded-xl text-sm bg-white"
                      >
                        <option value="PPL I">Praktik Pengalaman Lapangan (PPL) I</option>
                        <option value="PPL II">Praktik Pengalaman Lapangan (PPL) II</option>
                        <option value="PPL III">Praktik Pengalaman Lapangan (PPL) III</option>
                        <option value="PPL">Praktik Pengalaman Lapangan (PPL)</option>
                      </select>
                    </div>
                  )}
                  {f.prodi && (
                    <div>
                      <label htmlFor="req-prodi" className="block text-xs font-bold text-slate-700 mb-1.5">
                        Program Studi / Jurusan
                      </label>
                      <input
                        id="req-prodi"
                        type="text"
                        maxLength={FIELD_LIMITS.prodi}
                        value={prodi}
                        onChange={(e) => setProdi(e.target.value)}
                        placeholder="Cth: Pendidikan Biologi"
                        className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                      />
                    </div>
                  )}
                </div>
              )}

              {f.kemenag && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-emerald-50/70 p-4 rounded-2xl border border-emerald-200/80">
                  <div>
                    <label htmlFor="req-no-kemenag" className="block text-xs font-bold text-emerald-950 mb-1">
                      {jenisRaw === 'Surat Balasan Kegiatan'
                        ? 'Nomor Surat Permohonan'
                        : 'Nomor Surat Izin Kemenag (Opsional)'}
                    </label>
                    <input
                      id="req-no-kemenag"
                      type="text"
                      maxLength={FIELD_LIMITS.noKemenag}
                      value={noKemenag}
                      onChange={(e) => setNoKemenag(e.target.value)}
                      placeholder={
                        jenisRaw === 'Surat Balasan Kegiatan'
                          ? 'Cth: 012/PAN/XII/2026'
                          : 'Cth: B-456/Kk.21.12/...'
                      }
                      className="w-full px-3.5 py-2 border border-emerald-200 rounded-xl text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="req-tgl-kemenag" className="block text-xs font-bold text-emerald-950 mb-1">
                      {jenisRaw === 'Surat Balasan Kegiatan'
                        ? 'Tanggal Surat Permohonan'
                        : 'Tanggal Surat Izin Kemenag'}
                    </label>
                    <input
                      id="req-tgl-kemenag"
                      type="text"
                      maxLength={FIELD_LIMITS.tglKemenag}
                      value={tglKemenag}
                      onChange={(e) => setTglKemenag(e.target.value)}
                      placeholder={
                        jenisRaw === 'Surat Balasan Kegiatan'
                          ? 'Cth: 29 Desember 2026'
                          : 'Cth: 10 November 2026'
                      }
                      className="w-full px-3.5 py-2 border border-emerald-200 rounded-xl text-xs bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>
              )}

              {f.siswaRekomendasi && isStudentListRows && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-800">
                        {f.lblSiswa} <span className="text-rose-600">*</span>
                      </div>
                      {f.hintSiswa && (
                        <p className="text-[11px] text-slate-500 mt-0.5">{f.hintSiswa}</p>
                      )}
                      <p className="text-[11px] text-amber-800 font-medium mt-0.5">
                        Jika lebih dari 1 orang, silakan klik tombol &ldquo;+ Tambah Baris&rdquo; untuk penulisan nama selanjutnya.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={addSiswaRow}
                      disabled={siswaRows.length >= 30}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 border border-emerald-200 text-emerald-800 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Baris
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {siswaRows.map((row, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-emerald-800">
                            Murid #{idx + 1}
                          </span>
                          {siswaRows.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeSiswaRow(idx)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Hapus
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label
                              htmlFor={`siswa-nama-${idx}`}
                              className="block text-[11px] font-semibold text-slate-600 mb-1"
                            >
                              Nama Lengkap <span className="text-rose-600">*</span>
                            </label>
                            <input
                              id={`siswa-nama-${idx}`}
                              type="text"
                              required
                              maxLength={120}
                              value={row.nama}
                              onChange={(e) => updateSiswaRow(idx, 'nama', e.target.value)}
                              placeholder="Cth: Raditya Ananta"
                              className="w-full px-3 py-2 bg-white field-input rounded-lg text-xs"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`siswa-kelas-${idx}`}
                              className="block text-[11px] font-semibold text-slate-600 mb-1"
                            >
                              Kelas <span className="text-rose-600">*</span>
                            </label>
                            <KelasSelector
                              id={`siswa-kelas-${idx}`}
                              required
                              compact
                              value={row.kelas}
                              onChange={(val) => updateSiswaRow(idx, 'kelas', val)}
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {f.siswaRekomendasi && isPplListRows && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-slate-800">
                        {f.lblSiswa} <span className="text-rose-600">*</span>
                      </div>
                      {f.hintSiswa && (
                        <p className="text-[11px] text-slate-500 mt-0.5">{f.hintSiswa}</p>
                      )}
                      <p className="text-[11px] text-amber-800 font-medium mt-0.5">
                        Jika lebih dari 1 orang, silakan klik tombol &ldquo;+ Tambah Baris&rdquo; untuk penulisan nama selanjutnya.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={addPplRow}
                      disabled={pplRows.length >= 30}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 border border-emerald-200 text-emerald-800 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Baris
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {pplRows.map((row, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-emerald-800">
                            Mahasiswa #{idx + 1}
                          </span>
                          {pplRows.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removePplRow(idx)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Hapus
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label
                              htmlFor={`ppl-nama-${idx}`}
                              className="block text-[11px] font-semibold text-slate-600 mb-1"
                            >
                              Nama Lengkap <span className="text-rose-600">*</span>
                            </label>
                            <input
                              id={`ppl-nama-${idx}`}
                              type="text"
                              required
                              maxLength={120}
                              value={row.nama}
                              onChange={(e) => updatePplRow(idx, 'nama', e.target.value)}
                              placeholder="Cth: Ahmad Fauzan"
                              className="w-full px-3 py-2 bg-white field-input rounded-lg text-xs"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`ppl-nim-${idx}`}
                              className="block text-[11px] font-semibold text-slate-600 mb-1"
                            >
                              NIM <span className="text-rose-600">*</span>
                            </label>
                            <input
                              id={`ppl-nim-${idx}`}
                              type="text"
                              required
                              maxLength={60}
                              value={row.nim}
                              onChange={(e) => updatePplRow(idx, 'nim', e.target.value)}
                              placeholder="Cth: 25903849501"
                              className="w-full px-3 py-2 bg-white field-input rounded-lg text-xs font-mono"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {f.siswaRekomendasi && !isStudentListRows && !isPplListRows && (
                <div>
                  <label htmlFor="req-daftar" className="block text-xs font-bold text-slate-700 mb-1.5">
                    {f.lblSiswa} <span className="text-rose-600">*</span>
                  </label>
                  <textarea
                    id="req-daftar"
                    rows={4}
                    required
                    maxLength={FIELD_LIMITS.siswaRekomendasi}
                    value={siswaRekomendasi}
                    onChange={(e) => setSiswaRekomendasi(e.target.value)}
                    placeholder={f.placeholderSiswa}
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
                  />
                  {f.hintSiswa && <p className="text-[11px] text-slate-500 mt-1">{f.hintSiswa}</p>}
                </div>
              )}

              {f.tglPenelitian && (
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                  <div className="text-xs font-bold text-slate-800">
                    {f.lblTglPenelitian} {f.reqTglPenelitian && <span className="text-rose-600">*</span>}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[11px] font-medium text-slate-600 mb-1">Tanggal Mulai</span>
                      <div className="flex gap-1.5">
                        {!hideDayPicker && (
                          <select
                            aria-label="Hari mulai"
                            value={penHariMulai}
                            onChange={(e) =>
                              updatePenelitianRange(e.target.value, penTglMulai, penHariSelesai, penTglSelesai)
                            }
                            className="px-2 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                          >
                            {HARI_OPTIONS.map((h) => (
                              <option key={h} value={h}>{h === 'AUTO' ? 'Otomatis' : h}</option>
                            ))}
                          </select>
                        )}
                        <input
                          aria-label="Tanggal mulai"
                          type="date"
                          value={penTglMulai}
                          onChange={(e) =>
                            updatePenelitianRange(penHariMulai, e.target.value, penHariSelesai, penTglSelesai)
                          }
                          className="flex-1 px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                        />
                      </div>
                    </div>
                    <div>
                      <span className="block text-[11px] font-medium text-slate-600 mb-1">Tanggal Selesai (Opsional)</span>
                      <div className="flex gap-1.5">
                        {!hideDayPicker && (
                          <select
                            aria-label="Hari selesai"
                            value={penHariSelesai}
                            onChange={(e) =>
                              updatePenelitianRange(penHariMulai, penTglMulai, e.target.value, penTglSelesai)
                            }
                            className="px-2 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                          >
                            {HARI_OPTIONS.map((h) => (
                              <option key={h} value={h}>{h === 'AUTO' ? 'Otomatis' : h}</option>
                            ))}
                          </select>
                        )}
                        <input
                          aria-label="Tanggal selesai"
                          type="date"
                          value={penTglSelesai}
                          onChange={(e) =>
                            updatePenelitianRange(penHariMulai, penTglMulai, penHariSelesai, e.target.value)
                          }
                          className="flex-1 px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                        />
                      </div>
                    </div>
                  </div>
                  <input
                    id="req-tgl-penelitian"
                    type="text"
                    required={f.reqTglPenelitian}
                    maxLength={FIELD_LIMITS.tglPenelitian}
                    value={tglPenelitian}
                    onChange={(e) => setTglPenelitian(e.target.value)}
                    placeholder={
                      f.reqTglPenelitian
                        ? hideDayPicker
                          ? 'Hasil format tanggal (bisa diedit manual)'
                          : 'Hasil format hari & tanggal (bisa diedit manual)'
                        : 'Kosongkan jika belum ditentukan (tampil - di surat)'
                    }
                    className="w-full px-3.5 py-2 border border-emerald-300 rounded-xl text-xs font-semibold bg-white"
                  />
                </div>
              )}

              {f.jamKegiatan && (
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2.5">
                  <div className="text-xs font-bold text-slate-800">
                    Waktu Pelaksanaan (Opsional)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="req-balasan-jam-mulai" className="block text-[11px] font-medium text-slate-600 mb-1">
                        Jam Mulai
                      </label>
                      <JamMenitPicker
                        id="req-balasan-jam-mulai"
                        format="dot"
                        suffix=" WITA"
                        compact
                        value={lombaJamMulai}
                        onChange={setLombaJamMulai}
                      />
                    </div>
                    <div>
                      <label htmlFor="req-balasan-jam-selesai" className="block text-[11px] font-medium text-slate-600 mb-1">
                        Jam Selesai
                      </label>
                      <JamMenitPicker
                        id="req-balasan-jam-selesai"
                        format="dot"
                        suffix=" WITA"
                        compact
                        value={lombaJamSelesai}
                        onChange={setLombaJamSelesai}
                        emptyHint="Kosong = Selesai"
                      />
                    </div>
                  </div>
                  {lombaJamMulai && (
                    <div className="text-xs text-emerald-900 bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-200">
                      Waktu tercetak:{' '}
                      <strong>
                        {lombaJamMulai} - {lombaJamSelesai || 'Selesai'}
                      </strong>
                    </div>
                  )}
                </div>
              )}

              {f.waktuLomba && (
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                  <div className="text-xs font-bold text-slate-800">
                    Hari, Tanggal &amp; Waktu Kegiatan <span className="text-rose-600">*</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <span className="block text-[11px] font-medium text-slate-600 mb-1">Tanggal Mulai</span>
                      <div className="flex gap-1.5">
                        <select
                          aria-label="Hari mulai kegiatan"
                          value={lombaHariMulai}
                          onChange={(e) => setLombaHariMulai(e.target.value)}
                          className="px-2 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                        >
                          {HARI_OPTIONS.map((h) => (
                            <option key={h} value={h}>{h === 'AUTO' ? 'Otomatis' : h}</option>
                          ))}
                        </select>
                        <input
                          aria-label="Tanggal mulai kegiatan"
                          type="date"
                          value={lombaTglMulai}
                          onChange={(e) => setLombaTglMulai(e.target.value)}
                          className="flex-1 px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                        />
                      </div>
                    </div>
                    <div>
                      <span className="block text-[11px] font-medium text-slate-600 mb-1">Tanggal Selesai (Opsional)</span>
                      <div className="flex gap-1.5">
                        <select
                          aria-label="Hari selesai kegiatan"
                          value={lombaHariSelesai}
                          onChange={(e) => setLombaHariSelesai(e.target.value)}
                          className="px-2 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                        >
                          {HARI_OPTIONS.map((h) => (
                            <option key={h} value={h}>{h === 'AUTO' ? 'Otomatis' : h}</option>
                          ))}
                        </select>
                        <input
                          aria-label="Tanggal selesai kegiatan"
                          type="date"
                          value={lombaTglSelesai}
                          onChange={(e) => setLombaTglSelesai(e.target.value)}
                          className="flex-1 px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-emerald-900 bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-200">
                    Pratinjau: <strong>{lombaPreview || '-'}</strong>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="req-jam-mulai" className="block text-[11px] font-medium text-slate-600 mb-1">
                        Jam Mulai
                      </label>
                      <JamMenitPicker
                        id="req-jam-mulai"
                        format="dot"
                        suffix=" WITA"
                        compact
                        value={lombaJamMulai}
                        onChange={setLombaJamMulai}
                      />
                    </div>
                    <div>
                      <label htmlFor="req-jam-selesai" className="block text-[11px] font-medium text-slate-600 mb-1">
                        Jam Selesai
                      </label>
                      <JamMenitPicker
                        id="req-jam-selesai"
                        format="dot"
                        suffix=" WITA"
                        compact
                        value={lombaJamSelesai}
                        onChange={setLombaJamSelesai}
                        emptyHint="Kosong = Selesai"
                      />
                    </div>
                  </div>
                  {lombaJamMulai && (
                    <div className="text-xs text-emerald-900 bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-200">
                      Waktu tercetak:{' '}
                      <strong>
                        {lombaJamMulai} - {lombaJamSelesai || 'Selesai'}
                      </strong>
                    </div>
                  )}
                </div>
              )}

              {f.tglIzin && (
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-2.5">
                  <div className="text-xs font-bold text-slate-800">
                    Hari &amp; Tanggal Izin Keluar <span className="text-rose-600">*</span>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      aria-label="Hari izin keluar"
                      value={izinHari}
                      onChange={(e) => setIzinHari(e.target.value)}
                      className="px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                    >
                      {HARI_OPTIONS.map((h) => (
                        <option key={h} value={h}>{h === 'AUTO' ? 'Hari Otomatis' : h}</option>
                      ))}
                    </select>
                    <input
                      aria-label="Tanggal izin keluar"
                      type="date"
                      required
                      value={izinTgl}
                      onChange={(e) => setIzinTgl(e.target.value)}
                      className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                    />
                  </div>
                  <div className="text-xs text-emerald-900 bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-200">
                    Tercetak di Surat: <strong>{izinPreview || '-'}</strong>
                  </div>
                </div>
              )}

              {f.jamIzin && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="req-jam-keluar" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Jam Keluar
                    </label>
                    <JamMenitPicker
                      id="req-jam-keluar"
                      format="dot"
                      suffix=" WITA"
                      value={jamKeluar}
                      onChange={setJamKeluar}
                    />
                  </div>
                  <div>
                    <label htmlFor="req-jam-kembali" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Jam Kembali
                    </label>
                    <JamMenitPicker
                      id="req-jam-kembali"
                      format="dot"
                      suffix=" WITA"
                      value={jamKembali}
                      onChange={setJamKembali}
                      emptyHint="Kosong = Selesai"
                    />
                  </div>
                </div>
              )}

              {f.alamat && (
                <div>
                  <label htmlFor="req-alamat" className="block text-xs font-bold text-slate-700 mb-1.5">
                    {f.lblAlamat} {f.reqAlamat && <span className="text-rose-600">*</span>}
                  </label>
                  <input
                    id="req-alamat"
                    type="text"
                    required={f.reqAlamat}
                    maxLength={FIELD_LIMITS.alamat}
                    value={alamat}
                    onChange={(e) => setAlamat(e.target.value)}
                    placeholder={
                      jenisRaw === 'Surat Balasan Kegiatan'
                        ? 'Default: MAN 2 Kota Makassar'
                        : 'Masukkan alamat / lokasi'
                    }
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                  />
                </div>
              )}

              {f.keperluan && (
                <div>
                  <label htmlFor="req-keperluan" className="block text-xs font-bold text-slate-700 mb-1.5">
                    {f.lblKeperluan} {f.reqKeperluan && <span className="text-rose-600">*</span>}
                  </label>
                  <textarea
                    id="req-keperluan"
                    rows={jenisRaw === 'Surat Balasan Kegiatan' ? 4 : 2}
                    required={f.reqKeperluan}
                    maxLength={FIELD_LIMITS.keperluan}
                    value={keperluan}
                    onChange={(e) => setKeperluan(e.target.value)}
                    placeholder={
                      jenisRaw === 'Surat Balasan Kegiatan'
                        ? 'Tuliskan jenis kegiatan sesuai surat yang dibalas...'
                        : 'Tuliskan keperluan atau rincian...'
                    }
                    className="w-full px-4 py-2.5 field-input rounded-xl text-sm"
                  />
                  {jenisRaw === 'Surat Balasan Kegiatan' && (
                    <p className="text-[11px] text-slate-500 mt-1 text-right">
                      {keperluan.length}/{FIELD_LIMITS.keperluan} karakter
                    </p>
                  )}
                </div>
              )}

              {isKesalahanIjazah && (
                <div className="space-y-4 p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40">
                  <div>
                    <div className="text-xs font-bold text-emerald-950">
                      Rincian Kesalahan Penulisan pada Ijazah / Identitas Lainnya <span className="text-rose-600">*</span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      Data di bawah akan dicetak menjadi tabel resmi 3 kolom (<strong>YANG SALAH</strong>, <strong>YANG BENAR</strong>, <strong>KETERANGAN</strong>).
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-slate-800">Tabel Perbaikan Data</span>
                        <p className="text-[11px] text-amber-800 font-medium mt-0.5">
                          Jika lebih dari 1 data perbaikan, silakan klik tombol &ldquo;+ Tambah Baris&rdquo; untuk baris selanjutnya.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={addIjazahRow}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Tambah Baris
                      </button>
                    </div>

                    {ijazahRows.map((row, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2.5"
                      >
                        {ijazahRows.length > 1 && (
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-emerald-800">
                              Perbaikan #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeIjazahRow(idx)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Hapus
                            </button>
                          </div>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label
                              htmlFor={`ijazah-salah-${idx}`}
                              className="block text-[11px] font-semibold text-slate-700 mb-1"
                            >
                              Yang Salah (di Ijazah) <span className="text-rose-600">*</span>
                            </label>
                            <textarea
                              id={`ijazah-salah-${idx}`}
                              rows={2}
                              required
                              maxLength={250}
                              value={row.yangSalah}
                              onChange={(e) => updateIjazahRow(idx, 'yangSalah', e.target.value)}
                              placeholder="Cth: MUH AKRAM ZAKI IRFAN"
                              className="w-full px-3 py-2 field-input rounded-lg text-xs"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`ijazah-benar-${idx}`}
                              className="block text-[11px] font-semibold text-slate-700 mb-1"
                            >
                              Yang Benar (Seharusnya) <span className="text-rose-600">*</span>
                            </label>
                            <textarea
                              id={`ijazah-benar-${idx}`}
                              rows={2}
                              required
                              maxLength={250}
                              value={row.yangBenar}
                              onChange={(e) => updateIjazahRow(idx, 'yangBenar', e.target.value)}
                              placeholder="Cth: MUHAMMAD AKRAM ZAKI IRFAN"
                              className="w-full px-3 py-2 field-input rounded-lg text-xs"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`ijazah-ket-${idx}`}
                              className="block text-[11px] font-semibold text-slate-700 mb-1"
                            >
                              Keterangan / Dasar Bukti <span className="text-rose-600">*</span>
                            </label>
                            <textarea
                              id={`ijazah-ket-${idx}`}
                              rows={2}
                              required
                              maxLength={300}
                              value={row.keterangan}
                              onChange={(e) => updateIjazahRow(idx, 'keterangan', e.target.value)}
                              placeholder="Cth: Sesuai Bukti Akta Kelahiran, KTP, Kartu Keluarga"
                              className="w-full px-3 py-2 field-input rounded-lg text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {isPerbaikanIdentitas && (
                <div className="space-y-4 p-4 rounded-2xl border border-emerald-200 bg-emerald-50/40">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="perbaikan-kolom"
                        className="block text-xs font-bold text-slate-700 mb-1.5"
                      >
                        Jenis Kesalahan <span className="text-rose-600">*</span>
                      </label>
                      <select
                        id="perbaikan-kolom"
                        value={perbaikanKolom}
                        onChange={(e) => setPerbaikanKolom(e.target.value)}
                        className="w-full px-4 py-2.5 field-input rounded-xl text-sm bg-white"
                      >
                        {PERBAIKAN_IDENTITAS_COLUMN_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                    {perbaikanKolom === 'LAINNYA' && (
                      <div>
                        <label
                          htmlFor="perbaikan-kolom-lainnya"
                          className="block text-xs font-bold text-slate-700 mb-1.5"
                        >
                          Sebutkan Jenis Kesalahan <span className="text-rose-600">*</span>
                        </label>
                        <input
                          id="perbaikan-kolom-lainnya"
                          type="text"
                          required
                          maxLength={60}
                          value={perbaikanKolomLainnya}
                          onChange={(e) => setPerbaikanKolomLainnya(e.target.value)}
                          placeholder="Cth: TAHUN LULUS"
                          className="w-full px-4 py-2.5 bg-white field-input rounded-xl text-sm uppercase"
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="perbaikan-keterangan"
                      className="block text-xs font-bold text-slate-700 mb-1.5"
                    >
                      Keterangan Kesalahan (Dicetak Tebal di Surat) <span className="text-rose-600">*</span>
                    </label>
                    <textarea
                      id="perbaikan-keterangan"
                      rows={2}
                      required
                      maxLength={350}
                      value={perbaikanKeterangan}
                      onChange={(e) => setPerbaikanKeterangan(e.target.value)}
                      placeholder="Cth: penulisan nama, tidak menggunakan tanda titik (.) di belakang nama pada ijazah"
                      className="w-full px-4 py-2.5 bg-white field-input rounded-xl text-sm"
                    />
                    <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                      Pratinjau kalimat surat:{' '}
                      <span>
                        Benar terjadi kesalahan{' '}
                        <strong className="text-emerald-950">
                          {perbaikanKeterangan.trim().replace(/[.,;]+$/, '') ||
                            'penulisan nama, tidak menggunakan tanda titik (.) di belakang nama pada ijazah'}
                        </strong>
                        , dengan perbaikan sebagai berikut:
                      </span>
                    </p>
                  </div>

                  {/* Live 3-column table preview matching printed letter */}
                  <div className="overflow-x-auto rounded-lg border border-slate-800 bg-white">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100">
                          <th className="w-[33%] border-b border-r border-slate-800 px-3 py-2 text-center font-bold text-slate-900">
                            {perbaikanHeaderSalah}
                          </th>
                          <th className="w-[37%] border-b border-r border-slate-800 px-3 py-2 text-center font-bold text-slate-900">
                            {perbaikanHeaderBenar}
                          </th>
                          <th className="w-[30%] border-b border-slate-800 px-3 py-2 text-center font-bold text-slate-900">
                            KETERANGAN
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {perbaikanRows.map((row, idx) => (
                          <tr key={idx}>
                            <td
                              className={`border-r border-slate-800 px-3 py-2 text-center font-bold text-slate-900 ${
                                idx < perbaikanRows.length - 1 ? 'border-b' : ''
                              }`}
                            >
                              {row.yangSalah.trim() || (
                                <span className="font-normal italic text-slate-400">
                                  (isi yang salah)
                                </span>
                              )}
                            </td>
                            <td
                              className={`border-r border-slate-800 px-3 py-2 text-center font-bold text-slate-900 ${
                                idx < perbaikanRows.length - 1 ? 'border-b' : ''
                              }`}
                            >
                              {row.yangBenar.trim() || (
                                <span className="font-normal italic text-slate-400">
                                  (isi yang benar)
                                </span>
                              )}
                            </td>
                            <td
                              className={`px-3 py-2 text-center text-slate-900 ${
                                idx < perbaikanRows.length - 1 ? 'border-b' : ''
                              }`}
                            >
                              {(row.keterangan || '').trim() || (
                                <span className="italic text-slate-400">
                                  (isi keterangan)
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-slate-800">
                          Tabel Perbaikan Data
                        </span>
                        <p className="text-[11px] text-amber-800 font-medium mt-0.5">
                          Jika lebih dari 1 data perbaikan, silakan klik tombol &ldquo;+ Tambah Baris&rdquo; untuk baris selanjutnya.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={addPerbaikanRow}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold transition-colors cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Tambah Baris
                      </button>
                    </div>

                    {perbaikanRows.map((row, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2.5"
                      >
                        {perbaikanRows.length > 1 && (
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-emerald-800">
                              Perbaikan #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => removePerbaikanRow(idx)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:text-rose-700 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Hapus
                            </button>
                          </div>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label
                              htmlFor={`perbaikan-salah-${idx}`}
                              className="block text-[11px] font-semibold text-slate-700 mb-1"
                            >
                              {perbaikanHeaderSalah} <span className="text-rose-600">*</span>
                            </label>
                            <textarea
                              id={`perbaikan-salah-${idx}`}
                              rows={2}
                              required
                              maxLength={250}
                              value={row.yangSalah}
                              onChange={(e) => updatePerbaikanRow(idx, 'yangSalah', e.target.value)}
                              placeholder="Cth: MUH AKRAM ZAKI IRFAN"
                              className="w-full px-3 py-2 field-input rounded-lg text-xs"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`perbaikan-benar-${idx}`}
                              className="block text-[11px] font-semibold text-slate-700 mb-1"
                            >
                              {perbaikanHeaderBenar} <span className="text-rose-600">*</span>
                            </label>
                            <textarea
                              id={`perbaikan-benar-${idx}`}
                              rows={2}
                              required
                              maxLength={250}
                              value={row.yangBenar}
                              onChange={(e) => updatePerbaikanRow(idx, 'yangBenar', e.target.value)}
                              placeholder="Cth: MUHAMMAD AKRAM ZAKI IRFAN"
                              className="w-full px-3 py-2 field-input rounded-lg text-xs"
                            />
                          </div>
                          <div>
                            <label
                              htmlFor={`perbaikan-ket-${idx}`}
                              className="block text-[11px] font-semibold text-slate-700 mb-1"
                            >
                              Keterangan / Dasar Bukti <span className="text-rose-600">*</span>
                            </label>
                            <textarea
                              id={`perbaikan-ket-${idx}`}
                              rows={2}
                              required
                              maxLength={300}
                              value={row.keterangan || ''}
                              onChange={(e) => updatePerbaikanRow(idx, 'keterangan', e.target.value)}
                              placeholder="Cth: Sesuai Bukti Akta Kelahiran, KTP, Kartu Keluarga"
                              className="w-full px-3 py-2 field-input rounded-lg text-xs"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {f.bukti && (
                <div>
                  <label htmlFor="req-bukti" className="block text-xs font-bold text-slate-700 mb-1.5">
                    {isKesalahanIjazah || isPerbaikanIdentitas
                      ? 'Dokumen Pendukung (Scan Ijazah / Akta / KTP / KK, Opsional, maks 1 MB)'
                      : 'Dokumen Pendukung / Surat Pengantar (Opsional, maks 1 MB)'}
                  </label>
                  <label
                    htmlFor="req-bukti"
                    className="flex flex-col items-center justify-center w-full p-5 border-2 border-dashed border-teal-300 rounded-2xl bg-teal-50/40 hover:bg-teal-50 cursor-pointer transition-colors"
                  >
                    <Paperclip className="w-5 h-5 text-teal-700 mb-1.5" />
                    <span className={`text-xs font-bold text-center ${fileError ? 'text-rose-700' : 'text-slate-800'}`}>
                      {buktiFile
                        ? `${buktiFile.name} (${Math.max(1, Math.round(buktiFile.size / 1024))} KB)`
                        : fileError || 'Klik untuk memilih file bukti (PDF / JPG / PNG)'}
                    </span>
                    <span className="text-[11px] text-slate-500 text-center mt-1">
                      Format PDF / JPG / PNG · Maksimal 1 MB
                    </span>
                    <span className="text-[11px] text-amber-800 font-medium text-center mt-1 max-w-md leading-snug">
                      {UPLOAD_FORMAT_GUIDE}
                    </span>
                    <input
                      ref={fileInputRef}
                      id="req-bukti"
                      type="file"
                      accept=".pdf,image/*"
                      onChange={handleBuktiChange}
                      className="sr-only"
                    />
                  </label>
                </div>
              )}

              <div>
                <label htmlFor="req-kontak" className="block text-xs font-bold text-slate-700 mb-1.5">
                  Nomor WhatsApp Pemohon (Untuk Konfirmasi Admin) <span className="text-rose-600">*</span>
                </label>
                <input
                  id="req-kontak"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="tel-national"
                  required
                  maxLength={FIELD_LIMITS.kontak}
                  value={kontak}
                  onKeyDown={(e) => {
                    if (e.ctrlKey || e.metaKey || e.altKey) return;
                    if (
                      ['Backspace', 'Delete', 'Tab', 'Escape', 'Enter', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(
                        e.key
                      )
                    )
                      return;
                    if (!/^\d$/.test(e.key)) e.preventDefault();
                  }}
                  onChange={(e) => setKontak(e.target.value.replace(/\D/g, '').slice(0, FIELD_LIMITS.kontak))}
                  placeholder="Cth: 081234567890"
                  className="w-full px-4 py-2.5 field-input rounded-xl text-sm font-mono"
                />
                <p className="text-[11px] text-slate-500 mt-1">Wajib angka saja (tanpa huruf atau simbol).</p>
              </div>

              {showLaporanAkhirNotice && (
                <div
                  role="note"
                  className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-950 leading-relaxed"
                >
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <p>
                    <strong className="font-bold">Catatan:</strong> Sebelum mengambil Surat Keterangan Telah Melakukan Penelitian / PPL, pemohon wajib menyerahkan laporan akhir kegiatan terlebih dahulu ke petugas PTSP MAN 2 Kota Makassar.
                  </p>
                </div>
              )}

              <div className="pt-2 flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 py-3 bg-teal-600 hover:bg-teal-700 disabled:bg-teal-400 text-white font-bold rounded-xl transition-colors flex items-center justify-center gap-2 text-sm cursor-pointer"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                  {submitting
                    ? fixedJenis
                      ? 'Menyimpan...'
                      : 'Mengajukan...'
                    : fixedJenis
                      ? 'Simpan Surat Balasan'
                      : 'Ajukan Permohonan Surat'}
                </button>
                <button
                  type="button"
                  onClick={onBack}
                  className="px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors text-sm cursor-pointer"
                >
                  Kembali
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
