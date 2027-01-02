export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export type AppTab =
  | 'home'
  | 'user'
  | 'req-user'
  | 'legalisir'
  | 'legalisir-akreditasi'
  | 'pengganti-ijazah'
  | 'mutasi-masuk'
  | 'cuti'
  | 'dumas'
  | 'pmbm'
  | 'tracking'
  | 'login'
  | 'admin'
  | 'req-admin'
  | 'balasan-admin'
  | 'izin-keluar-admin'
  | 'cuti-admin'
  | 'dumas-admin'
  | 'pmbm-admin'
  | 'akun'
  | 'template'
  | 'akreditasi-admin'
  | 'ttd'
  | 'pengaturan'
  | 'pejabat'
  | 'penerima'
  | 'profil';

export type StaffRole = 'admin' | 'admin_terbatas' | 'pejabat' | 'penerima';

export type AdminPermission =
  | 'disposisi_surat'
  | 'buat_cetak_surat'
  | 'penomoran_surat'
  | 'kelola_surat'
  | 'verifikasi_status'
  | 'hapus_data'
  | 'tidak_bisa_edit';

export interface AdminPermissionMeta {
  id: AdminPermission;
  label: string;
  description: string;
}

export const ADMIN_PERMISSIONS: readonly AdminPermissionMeta[] = [
  {
    id: 'disposisi_surat',
    label: 'Disposisi Surat',
    description: 'Meneruskan, mengisi lembar disposisi, dan membalas tindak lanjut surat masuk.',
  },
  {
    id: 'buat_cetak_surat',
    label: 'Buat / Cetak Surat',
    description: 'Membuat surat balasan kegiatan, mengunduh PDF/Word surat keluar, serta mengelola format surat.',
  },
  {
    id: 'penomoran_surat',
    label: 'Penomoran Surat',
    description: 'Mengisi dan menyimpan nomor agenda surat masuk serta nomor urut/kode surat keluar.',
  },
  {
    id: 'kelola_surat',
    label: 'Kelola Surat Masuk & Keluar',
    description: 'Mengakses kotak masuk, kelola permintaan surat, pengajuan cuti, dan aduan masyarakat.',
  },
  {
    id: 'verifikasi_status',
    label: 'Verifikasi / Ubah Status Layanan',
    description: 'Mengubah status layanan, mengunggah surat jadi/bukti kirim, dan memproses cuti/dumas.',
  },
  {
    id: 'hapus_data',
    label: 'Hapus Data',
    description: 'Menghapus data surat masuk, permintaan surat keluar, cuti, dumas, atau format surat.',
  },
  {
    id: 'tidak_bisa_edit',
    label: 'Tidak Bisa Mengedit Pengaturan & Master',
    description:
      'Membatasi akun agar tidak bisa mengedit Kelola Informasi & Poster PMBM, Kelola Akun Pengelola, Kelola Format Surat Tambahan, mengganti file Sertifikat Akreditasi Madrasah, maupun Konfigurasi Penandatangan (Pejabat Atas & TTD).',
  },
] as const;

export const ADMIN_PERMISSION_IDS: readonly AdminPermission[] = ADMIN_PERMISSIONS.map((p) => p.id);

export type KeputusanStatus = 'NONE' | 'DISETUJUI' | 'DITOLAK';

export type RequestStatus =
  | 'Menunggu Diproses'
  | 'Sedang Diproses'
  | 'Sudah Dicetak'
  | 'Telah di TTD'
  | 'Selesai / Sudah Dicetak'
  | 'Menunggu Verifikasi'
  | 'Sedang Diverifikasi'
  | 'Menunggu Pengesahan'
  | 'Telah Dilegalisasi';

export type SignatoryKey = 'kepala' | 'humas' | 'kesiswaan' | 'kurikulum' | 'sarpras';

export type RekapanFilter = 'ALL' | 'SELESAI' | 'PERLU_BALASAN' | 'BELUM' | 'DITOLAK';

export interface RiwayatEntry {
  oleh: string;
  aksi: string;
  ke: string;
  catatan: string;
  tanggal: string;
}

export interface RiwayatDisposisiEntry {
  namaLengkap: string;
  jabatan: string;
  tujuan: string;
  catatan: string;
  waktu: string;
  timestamp: number;
}

export interface StaffMember {
  id: string;
  email: string;
  name: string;
  role: StaffRole;
  permissions?: AdminPermission[];
  hasPassword?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type GenderOption = '' | 'Laki-laki' | 'Perempuan';

export interface StaffProfile {
  id: string;
  email: string;
  namaLengkap: string;
  nip: string;
  jabatan: string;
  unitKerja: string;
  pangkatGolongan: string;
  jenisKelamin: GenderOption;
  tempatLahir: string;
  tanggalLahir: string;
  noHp: string;
  alamat: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SavedLembarDisposisi {
  statusSurat: 'Asli' | 'Tembusan' | '';
  sifatSurat: 'Rahasia' | 'Segera' | 'Penting' | 'Biasa';
  lampiran: string;
  kepada: string[];
  kepadaLainnya: string;
  petunjuk: string[];
  petunjukLainnya: string;
  catatan: string;
  disimpanOleh: string;
  disimpanJabatan: string;
  disimpanWaktu: string;
  timestamp: number;
}

export interface IncomingLetter {
  id: string;
  noSurat: string;
  noSuratAsli: string;
  tanggal: string;
  timestamp: number;
  pengirim: string;
  kontak: string;
  perihal: string;
  fileName: string;
  fileType: string;
  fileData: string;
  fileDataChunks?: number;
  tujuan: string;
  status: string;
  keputusanStatus: KeputusanStatus;
  keputusanOleh: string;
  keputusanTanggal: string;
  keputusanCatatan: string;
  balasanAdminOleh: string;
  balasanAdminPesan: string;
  balasanAdminTanggal: string;
  riwayat: RiwayatEntry[];
  riwayat_disposisi?: RiwayatDisposisiEntry[];
  lembarDisposisi?: SavedLembarDisposisi;
  noUrut?: string;
  kodeKlasifikasi?: string;
  bulanTahun?: string;
  nomorMadrasah?: string;
  instansi?: string;
  kategoriSurat?: string;
  kategoriSuratLainnya?: string;
  bidangLomba?: string;
  bidangLombaLainnya?: string;
  tingkatLomba?: string;
  batasPendaftaran?: string;
  guruWa?: string;
  guruWaSentAt?: string;
  shareToken?: string;
  guruStatus?: GuruStatus;
  guruAlasan?: string;
  guruKonfirmasiAt?: string;
  driveLink?: string;
  kelasTujuan?: string;
  alamatPemohon?: string;
  namaOrtu?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type GuruStatus =
  | ''
  | 'Diterima'
  | 'Siap Menyiapkan Peserta'
  | 'Sedang Koordinasi'
  | 'Tidak Dapat Mengikuti';

export interface LetterShare {
  token: string;
  letterId: string;
  noSurat: string;
  nomorMadrasah: string;
  noSuratAsli: string;
  tanggal: string;
  pengirim: string;
  instansi: string;
  kontak: string;
  perihal: string;
  kategoriSurat: string;
  kategoriSuratLainnya: string;
  bidangLomba: string;
  bidangLombaLainnya: string;
  tingkatLomba: string;
  batasPendaftaran: string;
  tujuan: string;
  disposisiOleh: string;
  disposisiCatatan: string;
  disposisiWaktu: string;
  guruWa: string;
  guruWaSentAt: string;
  fileName: string;
  fileType: string;
  guruStatus: GuruStatus;
  guruAlasan: string;
  guruKonfirmasiAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LetterShareFile {
  token: string;
  letterId: string;
  fileName: string;
  fileType: string;
  fileData: string;
  fileDataChunks?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LetterRequest {
  id: string;
  kodeReg: string;
  noUrut: string;
  kodeKlasifikasi: string;
  bulanTahun: string;
  jenis: string;
  customTemplateId: string;
  nama: string;
  identitas: string;
  namaOrtu: string;
  kelas: string;
  tahunAjaran: string;
  ttl: string;
  instansi: string;
  jenjang: string;
  jenisPpl: string;
  prodi: string;
  noKemenag: string;
  tglKemenag: string;
  siswaRekomendasi: string;
  tglPenelitian: string;
  lombaHariTanggal: string;
  lombaJamMulai: string;
  lombaJamSelesai: string;
  izinHariTanggal: string;
  jamKeluar: string;
  jamKembali: string;
  alamat: string;
  keperluan: string;
  kontak: string;
  buktiName: string;
  buktiType: string;
  buktiData: string;
  buktiDataChunks?: number;
  jumlahRangkap?: string;
  mekanismePengambilan?: string;
  buktiKirimName?: string;
  buktiKirimType?: string;
  buktiKirimData?: string;
  nomorResi?: string;
  hasilSuratName?: string;
  hasilSuratType?: string;
  hasilSuratData?: string;
  hasilSuratDataChunks?: number;
  tanggalPengajuan: string;
  tanggalCetak: string;
  timestamp: number;
  status: RequestStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomTemplate {
  id: string;
  nama: string;
  judul: string;
  kode: string;
  lblNama: string;
  lblIdentitas: string;
  lblKeperluan: string;
  lblWaktu: string;
  useIdentitas: boolean;
  useKelas: boolean;
  useTahun: boolean;
  useTtl: boolean;
  useAlamat: boolean;
  useInstansi: boolean;
  useKeperluan: boolean;
  useWaktu: boolean;
  isi: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TtdConfig {
  kepalaNama: string;
  kepalaNip: string;
  kepalaPangkat: string;
  kepalaJabatan: string;
  ttdKepala: string;
  ttdHumas: string;
  ttdKesiswaan: string;
  ttdKurikulum: string;
  ttdSarpras: string;
  humasNama?: string;
  humasNip?: string;
  humasPangkat?: string;
  humasJabatan?: string;
  kesiswaanNama?: string;
  kesiswaanNip?: string;
  kesiswaanPangkat?: string;
  kesiswaanJabatan?: string;
  kurikulumNama?: string;
  kurikulumNip?: string;
  kurikulumPangkat?: string;
  kurikulumJabatan?: string;
  sarprasNama?: string;
  sarprasNip?: string;
  sarprasPangkat?: string;
  sarprasJabatan?: string;
  updatedAt?: unknown;
}

export type TrackingKategori = 'MASUK' | 'KELUAR' | 'LEGALISIR';

export interface TrackingHistoryEntry {
  tahap: 1 | 2 | 3 | 4;
  label: string;
  waktu: string;
}

export interface TrackingRecord {
  id: string;
  kodeReg: string;
  waLast4: string;
  kategori: TrackingKategori;
  jenis: string;
  namaInitial: string;
  tujuan: string;
  status: string;
  tanggalPengajuan: string;
  updatedLabel: string;
  catatanPublik: string;
  timestamp: number;
  tahap1At?: string;
  tahap2At?: string;
  tahap3At?: string;
  tahap4At?: string;
  tahapRiwayat?: TrackingHistoryEntry[];
  jumlahRangkap?: string;
  mekanismePengambilan?: string;
  buktiKirimName?: string;
  buktiKirimType?: string;
  buktiKirimData?: string;
  nomorResi?: string;
  hasilSuratName?: string;
  hasilSuratType?: string;
  hasilSuratData?: string;
  hasilSuratDataChunks?: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
}

export interface AuthSession {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  photoURL: string | null;
  role: StaffRole | 'unauthorized';
  staffName: string;
  permissions?: AdminPermission[];
}

export const BOOTSTRAPPED_ADMIN_EMAIL = 'deeraa384@gmail.com';
export const NARAHUBUNG_WA = '085111032276';

// Client upload limit: 1 MB raw binary. Data URLs > DATA_URL_CHUNK_SIZE split safely into 1 overflow Firestore chunk doc.
export const MAX_UPLOAD_BYTES = 1024 * 1024;
export const MAX_DATA_URL_CHARS = 750000;
export const DATA_URL_CHUNK_SIZE = 700000;
export const MAX_TOTAL_DATA_URL_CHARS = 1450000;
export const UPLOAD_FORMAT_GUIDE =
  'Agar tidak gagal unggah, gunakan PDF hasil simpan atau scan (bukan foto kamera langsung).';

export const FIELD_LIMITS = {
  id: 128,
  email: 120,
  staffName: 80,
  jabatan: 100,
  unitKerja: 100,
  tempatLahir: 80,
  tanggalLahir: 12,
  noSurat: 64,
  noSuratAsli: 120,
  tanggal: 40,
  pengirim: 120,
  kontak: 30,
  perihal: 600,
  fileName: 180,
  fileType: 100,
  tujuan: 100,
  status: 140,
  catatan: 500,
  kodeReg: 64,
  noUrut: 12,
  kodeKlasifikasi: 30,
  bulanTahun: 12,
  jenis: 120,
  nama: 120,
  identitas: 60,
  kelas: 60,
  tahunAjaran: 20,
  ttl: 100,
  instansi: 160,
  jenjang: 20,
  jenisPpl: 30,
  prodi: 100,
  noKemenag: 100,
  tglKemenag: 60,
  siswaRekomendasi: 4000,
  tglPenelitian: 160,
  lombaHariTanggal: 160,
  jam: 40,
  izinHariTanggal: 100,
  alamat: 300,
  keperluan: 1000,
  templateJudul: 140,
  templateLabel: 80,
  templateIsi: 8000,
  kepalaNip: 40,
  kepalaPangkat: 80,
  ttdNama: 100,
  jumlahRangkap: 20,
  mekanismePengambilan: 80,
  nomorResi: 120,
  kategoriSurat: 80,
  kategoriSuratLainnya: 150,
  bidangLomba: 80,
  bidangLombaLainnya: 150,
  tingkatLomba: 40,
  batasPendaftaran: 20,
  shareToken: 64,
  driveLink: 500,
  kelasTujuan: 20,
  pmbmTitle: 120,
  pmbmDescription: 1500,
  pmbmButtonLabel: 60,
  pmbmRegistrationUrl: 500,
} as const;

export const KATEGORI_SURAT_OPTIONS = [
  'Undangan/Proposal Lomba',
  'Surat Kedinasan',
  'Sosialisasi/Promosi',
  'Penawaran Kerja Sama/Pensponsoran',
  'Permohonan Penelitian/Pemagangan',
  'Lainnya',
] as const;

export const BIDANG_LOMBA_OPTIONS = [
  'Sains & Akademik',
  'Riset & Karya Ilmiah',
  'Robotik & Teknologi',
  'Bahasa & Sastra',
  'Seni & Keagamaan',
  'Olahraga & Kepanduan',
  'Lainnya',
] as const;

export const TINGKAT_LOMBA_OPTIONS = [
  'Kota/Kabupaten',
  'Provinsi',
  'Nasional',
  'Internasional',
] as const;

export const GURU_TINDAK_LANJUT_OPTIONS = [
  'Siap Menyiapkan Peserta',
  'Sedang Koordinasi',
  'Tidak Dapat Mengikuti',
] as const;

export const STATUS_DISPOSISI_LOMBA = 'Didisposisikan - Menunggu Tindak Lanjut Admin';
export const STATUS_MENUNGGU_PENERUSAN_ADMIN = 'Menunggu Penerusan Admin PTSP';
export const STATUS_DITERUSKAN_GURU_WA = 'Diteruskan ke Guru (via WA)';
export const STATUS_DITERUSKAN_LANGSUNG_WA = 'Diteruskan Langsung (via WA)';

export const LEGALISASI_MEKANISME_OPTIONS = [
  'Datang ke MAN 2 Kota Makassar',
  'Dikirimkan ke Alamat (Kurir / Ekspedisi)',
] as const;

export const LEGALISASI_AKREDITASI_LABEL = 'Legalisasi Sertifikat Akreditasi Madrasah';

export const MUTASI_MASUK_KATEGORI = 'Mutasi Masuk';

export const KELAS_TUJUAN_MUTASI_OPTIONS = ['Kelas X', 'Kelas XI', 'Kelas XII'] as const;

export const KELAS_GROUP_OPTIONS = [
  {
    level: 'X',
    label: 'Kelas X',
    classes: [
      'X-A',
      'X-B',
      'X-C',
      'X-D',
      'X-E',
      'X-F',
      'X-G',
      'X-H',
      'X-I',
      'X-J',
      'X-K',
      'X-L',
      'X-SKS',
    ],
  },
  {
    level: 'XI',
    label: 'Kelas XI',
    classes: [
      'XI-A',
      'XI-B',
      'XI-C',
      'XI-D',
      'XI-E',
      'XI-F',
      'XI-G',
      'XI-H',
      'XI-I',
      'XI-J',
      'XI-K',
      'XI-L',
      'XI-SKS',
    ],
  },
  {
    level: 'XII',
    label: 'Kelas XII',
    classes: [
      'XII-A',
      'XII-B',
      'XII-C',
      'XII-D',
      'XII-E',
      'XII-F',
      'XII-G',
      'XII-H',
      'XII-I',
      'XII-J',
      'XII-K',
      'XII-L',
      'XII-SKS',
    ],
  },
] as const;

export const MUTASI_MASUK_REQUIREMENTS = [
  'Surat Permohonan Pindah yang ditandatangani orang tua/wali',
  'Ijazah SMP/MTs/Sederajat yang telah dilegalisasi',
  'Rapor Lengkap dari sekolah/madrasah asal',
  'Kartu Keluarga (KK) terbaru',
  'Sertifikat Akreditasi sekolah/madrasah asal',
  'Bukti Cetak NISN Online dari situs resmi Kemendikbud/Kemenag',
  'Piagam/Sertifikat Prestasi (opsional, jika ada)',
] as const;

export const CUTI_JENIS_LABEL = 'Pengajuan Cuti';
export const DUMAS_JENIS_LABEL = 'Dumas (Aduan Masyarakat)';

export interface DumasMeta {
  tanggalAduan: string;
  nama: string;
  kontak: string;
  hal: string;
  kejadian: string;
  saran: string;
}

export interface PmbmConfig {
  id: string;
  title: string;
  description: string;
  buttonLabel: string;
  registrationUrl: string;
  isOpen: boolean;
  updatedAt?: unknown;
}

export const DEFAULT_PMBM_CONFIG: PmbmConfig = {
  id: 'main',
  title: 'Penerimaan Murid Baru Madrasah (PMBM)',
  description:
    'Informasi resmi dan poster pendaftaran murid baru MAN 2 Kota Makassar. Silakan gulir ke bawah untuk melihat seluruh halaman poster, lalu tekan tombol pendaftaran untuk mengisi formulir resmi.',
  buttonLabel: 'Daftar di Sini',
  registrationUrl: '',
  isOpen: true,
};

export interface PmbmPoster {
  id: string;
  title: string;
  fileName: string;
  fileType: string;
  fileData: string;
  fileDataChunks?: number;
  orderIndex: number;
  uploadedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const CUTI_JENIS_OPTIONS = [
  { id: '1', short: 'Tahunan', label: '1. Cuti Tahunan', full: 'Cuti Tahunan' },
  { id: '2', short: 'Besar', label: '2. Cuti Besar', full: 'Cuti Besar' },
  { id: '3', short: 'Sakit', label: '3. Cuti Sakit', full: 'Cuti Sakit' },
  { id: '4', short: 'Melahirkan', label: '4. Cuti Melahirkan', full: 'Cuti Melahirkan' },
  { id: '5', short: 'Alasan Penting', label: '5. Cuti Karena Alasan Penting', full: 'Cuti Karena Alasan Penting' },
  { id: '6', short: 'CLTN', label: '6. Cuti di Luar Tanggungan Negara', full: 'Cuti di Luar Tanggungan Negara' },
] as const;

export type CutiJenisId = (typeof CUTI_JENIS_OPTIONS)[number]['id'];

export type CutiKeputusan = '' | 'DISETUJUI' | 'PERUBAHAN' | 'DITANGGUHKAN' | 'TIDAK_DISETUJUI';

export const CUTI_KEPUTUSAN_OPTIONS: { value: CutiKeputusan; label: string }[] = [
  { value: '', label: 'Belum Ditentukan' },
  { value: 'DISETUJUI', label: 'DISETUJUI' },
  { value: 'PERUBAHAN', label: 'PERUBAHAN' },
  { value: 'DITANGGUHKAN', label: 'DITANGGUHKAN' },
  { value: 'TIDAK_DISETUJUI', label: 'TIDAK DISETUJUI' },
];

export const DEFAULT_CUTI_PEJABAT = {
  jabatan: 'KEPALA',
  nama: 'Dr. H. Muhammad, S.Ag.,M.Ag',
  nip: '197205061999031005',
} as const;

export interface CutiConfig {
  atasanNama: string;
  atasanNip: string;
  pejabatJabatan: string;
  pejabatNama: string;
  pejabatNip: string;
  updatedAt?: unknown;
}

export const DEFAULT_CUTI_CONFIG: CutiConfig = {
  atasanNama: 'Dr. Hj. Darmawati, S.Ag. M.Pd.',
  atasanNip: '197202021998032001',
  pejabatJabatan: DEFAULT_CUTI_PEJABAT.jabatan,
  pejabatNama: DEFAULT_CUTI_PEJABAT.nama,
  pejabatNip: DEFAULT_CUTI_PEJABAT.nip,
};

export interface CutiMeta {
  nama: string;
  nip: string;
  jabatan: string;
  masaKerja: string;
  unitKerja: string;
  golPangkat: string;
  jenisCutiId: CutiJenisId;
  alasanCuti: string;
  lamaCuti: string;
  tglMulai: string;
  tglSelesai: string;
  tglMulaiIso?: string;
  tglSelesaiIso?: string;
  alamatCuti: string;
  telpon: string;
  tglSurat: string;
  catatanN2Sisa?: string;
  catatanN2Ket?: string;
  catatanN1Sisa?: string;
  catatanN1Ket?: string;
  catatanNSisa?: string;
  catatanNKet?: string;
  catatanBesar?: string;
  catatanSakit?: string;
  catatanMelahirkan?: string;
  catatanAlasanPenting?: string;
  catatanCltn?: string;
  pertimbanganAtasan?: CutiKeputusan;
  catatanAtasan?: string;
  atasanLabel?: string;
  atasanNama?: string;
  atasanNip?: string;
  keputusanPejabat?: CutiKeputusan;
  catatanPejabat?: string;
  pejabatJabatan?: string;
  pejabatNama?: string;
  pejabatNip?: string;
}

export const BULAN_INDO = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export const HARI_INDO = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

export const KODE_SURAT_OPTIONS = [
  'PP.00.6',
  'KP.01.2',
  'TL.01.1',
  'Ku.001',
  'Ka.01',
  'PP.006',
  'HM.01',
] as const;

export const KODE_KATEGORI_DEFAULT: Record<string, string> = {
  PP: 'PP.00.6',
  KP: 'KP.01.2',
  TL: 'TL.01.1',
  Ku: 'Ku.001',
  Ka: 'Ka.01',
  HM: 'HM.01',
};

export const BUILTIN_JENIS_SURAT = [
  'Surat Keterangan Aktif Murid',
  'Surat Keterangan Kelas XII',
  'Surat Keterangan Lulus',
  'Surat Keterangan Berkelakuan Baik',
  'Surat Keterangan Tidak Terbit SKHU',
  'Surat Keterangan Kesalahan Penulisan Ijazah',
  'Surat Keterangan Perbaikan Identitas',
  'Surat Keterangan Telah Melakukan Penelitian',
  'Surat Keterangan Telah Melakukan PPL',
  'Surat Rekomendasi Lomba Murid',
  'Surat Izin Mengikuti Lomba / Kegiatan Murid',
  'Surat Izin Keluar Madrasah Murid',
  'Surat Balasan Kegiatan',
  'Surat Tugas Guru/Pegawai',
  'Surat Tugas Guru/Pegawai (Tanpa Dasar Surat)',
] as const;

export const KESALAHAN_IJAZAH_JENIS_LABEL = 'Surat Keterangan Kesalahan Penulisan Ijazah';

export const KESALAHAN_IJAZAH_FIELD_OPTIONS = [
  'Nama',
  'Tempat Lahir',
  'Tanggal Lahir',
  'Tempat/Tanggal Lahir',
  'Nama Orang Tua',
  'NISN',
  'Lainnya',
] as const;

export interface KesalahanIjazahRow {
  yangSalah: string;
  yangBenar: string;
  keterangan: string;
}

export interface KesalahanIjazahMeta {
  jenisKesalahan: string;
  rows: KesalahanIjazahRow[];
}

export const PERBAIKAN_IDENTITAS_JENIS_LABEL = 'Surat Keterangan Perbaikan Identitas';

export const PERBAIKAN_IDENTITAS_COLUMN_OPTIONS = [
  'NAMA',
  'TEMPAT LAHIR',
  'TANGGAL LAHIR',
  'TEMPAT/TANGGAL LAHIR',
  'NAMA ORANG TUA',
  'NO. INDUK',
  'NISN',
  'LAINNYA',
] as const;

export interface PerbaikanIdentitasRow {
  yangSalah: string;
  yangBenar: string;
}

export interface PerbaikanIdentitasMeta {
  keteranganKesalahan: string;
  kolomHeader: string;
  rows: PerbaikanIdentitasRow[];
}

export const SURAT_TUGAS_JENIS_LABEL = 'Surat Tugas Guru/Pegawai';
export const SURAT_TUGAS_TANPA_DASAR_JENIS_LABEL = 'Surat Tugas Guru/Pegawai (Tanpa Dasar Surat)';

export const IZIN_KELUAR_TRANSPORT_OPTIONS = [
  'Mobil',
  'Motor',
  'Ojek Online',
  'Dijemput Orang Tua',
  'Jalan Kaki',
  'Lainnya',
] as const;

export const IZIN_KELUAR_ATAS_PERMINTAAN_OPTIONS = [
  'Orang Tua',
  'Wali',
  'Murid Sendiri',
  'Wali Kelas / Guru BK',
  'Lainnya',
] as const;

export interface IzinKeluarMeta {
  transport: string;
  atasPermintaan: string;
  tanggalSurat: string;
  waliKelas?: string;
  guruMapel?: string;
  mataPelajaran?: string;
}

export interface SuratTugasPegawaiRow {
  nama: string;
  nip: string;
  pangkatGol: string;
}

export interface SuratTugasMeta {
  menimbang: string;
  dasar: string;
  pegawai: SuratTugasPegawaiRow[];
  hariTanggal: string;
  waktu: string;
  tempat: string;
}

export const DEFAULT_TUJUAN_DISPOSISI = [
  'Kepala Madrasah',
  'Kepala Tata Usaha',
  'Wakamad Humas',
  'Wakamad Kesiswaan',
  'Wakamad Sarpras',
  'Wakamad Bidang Akademik',
] as const;

export const PEMBINA_ORGANISASI_SUGGESTIONS = [
  'Pembina OSIS',
  'Pembina Pramuka',
  'Pembina PMR',
  'Pembina Rohis',
  'Pembina Paskibra',
  'Pembina PIK-R',
  'Pembina Patroli Keamanan Sekolah (PKS)',
] as const;

export const PEMBINA_KLUB_SUGGESTIONS = [
  'Pembina Klub Sains / KSM',
  'Pembina Klub Matematika',
  'Pembina Klub Bahasa Inggris',
  'Pembina Klub Bahasa Arab',
  'Pembina Klub Olahraga',
  'Pembina Klub Seni & Musik',
  'Pembina Klub Jurnalistik',
  'Pembina Klub Riset / KIR',
] as const;

export const GURU_MAPEL_SUGGESTIONS = [
  'Guru Mapel Matematika',
  'Guru Mapel Bahasa Indonesia',
  'Guru Mapel Bahasa Inggris',
  'Guru Mapel Bahasa Arab',
  'Guru Mapel Fisika',
  'Guru Mapel Kimia',
  'Guru Mapel Biologi',
  'Guru Mapel Ekonomi',
  'Guru Mapel Sosiologi',
  'Guru Mapel Geografi',
  'Guru Mapel Sejarah',
  'Guru Mapel Informatika',
  'Guru Mapel Pendidikan Agama Islam',
  'Guru Mapel Penjasorkes',
  'Guru Mapel Seni Budaya',
] as const;

export const DEFAULT_TTD_CONFIG: TtdConfig = {
  kepalaNama: 'Dr. Hj. Darmawati, S.Ag. M.Pd.',
  kepalaNip: '197202021998032001',
  kepalaPangkat: 'Pembina Utama Muda, IV/c',
  kepalaJabatan: 'Kepala MAN 2 Kota Makassar',
  ttdKepala: 'Hj. Darmawati',
  ttdHumas: 'Hasan Basri',
  ttdKesiswaan: 'Muhammad Ilyas',
  ttdKurikulum: 'Nurhayati',
  ttdSarpras: 'Abdul Rahman',
  humasJabatan: 'Wakamad Bidang Humas MAN 2 Kota Makassar',
  kesiswaanJabatan: 'Wakamad Bidang Kesiswaan MAN 2 Kota Makassar',
  kurikulumJabatan: 'Wakamad Bidang Akademik MAN 2 Kota Makassar',
  sarprasJabatan: 'Wakamad Bidang Sarpras MAN 2 Kota Makassar',
};

export const SAMPLE_TEMPLATE_TEXT = `Yang bertanda tangan di bawah ini Kepala Madrasah Aliyah Negeri 2 Kota Makassar menerangkan bahwa:

    Nama Lengkap : {nama}
    NISN : {identitas}
    Kelas : {kelas}
    Tahun Pelajaran : {tahun_ajaran}

Selama menjadi peserta didik pada Madrasah Aliyah Negeri 2 Kota Makassar, yang bersangkutan berkelakuan baik dan tidak pernah terlibat pelanggaran tata tertib madrasah.

Surat keterangan ini diberikan untuk keperluan {keperluan}. Demikian surat keterangan ini dibuat untuk dipergunakan sebagaimana mestinya.`;

export type AkreditasiDocId = 'man2_makassar' | 'man2_model';

export interface AkreditasiDocItem {
  id: AkreditasiDocId;
  title: string;
  subtitle: string;
  fileName: string;
  defaultUrl: string;
  downloadUrl: string;
  isCustom: boolean;
  uploadedBy: string;
  updatedAt: number;
}

export const MAX_AKREDITASI_UPLOAD_BYTES = 3 * 1024 * 1024;

export const DEFAULT_AKREDITASI_DOCS: AkreditasiDocItem[] = [
  {
    id: 'man2_makassar',
    title: 'Sertifikat Akreditasi MAN 2 Kota Makassar',
    subtitle:
      'Terakreditasi A (Unggul) · Nilai 95 · SK 1359/BAN-SM/SK/2022 · Berlaku s.d. 24 November 2027',
    fileName: 'Sertifikat_Akreditasi_MAN_2_Kota_Makassar.pdf',
    defaultUrl: '/assets/aistudio/Agreditasi_sekolah_MAN_2_Kota_Makassar.2_pdf_171175e5.pdf',
    downloadUrl: '/assets/aistudio/Agreditasi_sekolah_MAN_2_Kota_Makassar.2_pdf_171175e5.pdf',
    isCustom: false,
    uploadedBy: 'Bawaan Sistem',
    updatedAt: 0,
  },
  {
    id: 'man2_model',
    title: 'Sertifikat Akreditasi MAN 2 Model Makassar',
    subtitle:
      'Terakreditasi A (Amat Baik) · Nilai 89,30 · 30 Desember 2007 · Berlaku s.d. Tahun Ajaran 2012',
    fileName: 'Sertifikat_Akreditasi_MAN_2_Model_Makassar.pdf',
    defaultUrl: '/assets/aistudio/Sertifikat_Akreditasi_MAN_Model_e7a4b42a.pdf',
    downloadUrl: '/assets/aistudio/Sertifikat_Akreditasi_MAN_Model_e7a4b42a.pdf',
    isCustom: false,
    uploadedBy: 'Bawaan Sistem',
    updatedAt: 0,
  },
];
