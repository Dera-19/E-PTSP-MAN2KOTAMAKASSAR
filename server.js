import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import mysql from 'mysql2/promise';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);
const distDir = path.join(__dirname, 'dist');
const indexHtml = path.join(distDir, 'index.html');

const BOOTSTRAPPED_ADMIN_EMAIL = 'deeraa384@gmail.com';
const ADMIN_PERMISSION_IDS = [
  'disposisi_surat',
  'buat_cetak_surat',
  'penomoran_surat',
  'kelola_surat',
  'verifikasi_status',
  'hapus_data',
  'tidak_bisa_edit',
];
const VALID_ROLES = ['admin', 'admin_terbatas', 'pejabat', 'penerima'];
const VALID_REQUEST_STATUSES = [
  'Menunggu Diproses',
  'Sedang Diproses',
  'Sudah Dicetak',
  'Telah di TTD',
  'Selesai / Sudah Dicetak',
  'Menunggu Verifikasi',
  'Sedang Diverifikasi',
  'Menunggu Pengesahan',
  'Telah Dilegalisasi',
];
const VALID_GURU_STATUSES = [
  '',
  'Diterima',
  'Siap Menyiapkan Peserta',
  'Sedang Koordinasi',
  'Tidak Dapat Mengikuti',
];
const MAX_UPLOAD_BYTES = 1024 * 1024;
const MAX_DATA_URL_CHARS = 1480000;
const MAX_AKREDITASI_BYTES = 3 * 1024 * 1024;
const MAX_AKREDITASI_DATA_URL_CHARS = 4250000;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

const DEFAULT_AKREDITASI_DOCS = [
  {
    id: 'man2_makassar',
    title: 'Sertifikat Akreditasi MAN 2 Kota Makassar',
    subtitle: 'Terakreditasi A (Unggul) · Nilai 95 · SK 1359/BAN-SM/SK/2022 · Berlaku s.d. 24 November 2027',
    fileName: 'Sertifikat_Akreditasi_MAN_2_Kota_Makassar.pdf',
    defaultUrl: '/assets/aistudio/Agreditasi_sekolah_MAN_2_Kota_Makassar.2_pdf_171175e5.pdf',
  },
  {
    id: 'man2_model',
    title: 'Sertifikat Akreditasi MAN 2 Model Makassar',
    subtitle: 'Terakreditasi A (Amat Baik) · Nilai 89,30 · 30 Desember 2007 · Berlaku s.d. Tahun Ajaran 2012',
    fileName: 'Sertifikat_Akreditasi_MAN_2_Model_Makassar.pdf',
    defaultUrl: '/assets/aistudio/Sertifikat_Akreditasi_MAN_Model_e7a4b42a.pdf',
  },
];

const SESSION_SECRET =
  (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim()) ||
  crypto.randomBytes(32).toString('hex');

const DEFAULT_TTD_CONFIG = {
  kepalaNama: 'Dr. Hj. Darmawati, S.Ag. M.Pd.',
  kepalaNip: '197202021998032001',
  kepalaPangkat: 'Pembina Utama Muda, IV/c',
  kepalaJabatan: 'Kepala MAN 2 Kota Makassar',
  ttdKepala: 'Hj. Darmawati',
  ttdHumas: 'Hasan Basri',
  ttdKesiswaan: 'Muhammad Ilyas',
  ttdKurikulum: 'Nurhayati',
  ttdSarpras: 'Abdul Rahman',
};

const DEFAULT_PMBM_CONFIG = {
  id: 'main',
  title: 'Penerimaan Murid Baru Madrasah (PMBM)',
  description:
    'Informasi resmi dan poster pendaftaran murid baru MAN 2 Kota Makassar. Silakan gulir ke bawah untuk melihat seluruh halaman poster, lalu tekan tombol pendaftaran untuk mengisi formulir resmi.',
  buttonLabel: 'Daftar di Sini',
  registrationUrl: '',
  isOpen: true,
};

const BULAN_INDO = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

app.disable('x-powered-by');
app.use(express.json({ limit: '5mb' }));

// Security headers (no X-Frame-Options so iframe previews remain functional)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// ==================== MYSQL CONNECTION POOL ====================
let pool = null;
let dbReady = false;
let dbInitError = null;

function createMysqlPool() {
  const databaseUrl = String(process.env.DATABASE_URL || '').trim();
  if (!databaseUrl) return null;
  return mysql.createPool(databaseUrl);
}

pool = createMysqlPool();

async function initDatabase() {
  if (!pool) {
    console.warn(
      '[MySQL] DATABASE_URL belum diset. Endpoint /api/* akan mengembalikan status 503 sampai DATABASE_URL dikonfigurasi.'
    );
    return;
  }

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS staff (
        id VARCHAR(128) NOT NULL PRIMARY KEY,
        email VARCHAR(120) NOT NULL UNIQUE,
        name VARCHAR(80) NOT NULL,
        role VARCHAR(32) NOT NULL,
        permissions JSON NULL,
        password_hash VARCHAR(255) NULL,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS staff_profiles (
        id VARCHAR(128) NOT NULL PRIMARY KEY,
        email VARCHAR(120) NOT NULL UNIQUE,
        nama_lengkap VARCHAR(120) NOT NULL DEFAULT '',
        nip VARCHAR(40) NOT NULL DEFAULT '',
        jabatan VARCHAR(100) NOT NULL DEFAULT '',
        unit_kerja VARCHAR(100) NOT NULL DEFAULT '',
        pangkat_golongan VARCHAR(80) NOT NULL DEFAULT '',
        jenis_kelamin VARCHAR(20) NOT NULL DEFAULT '',
        tempat_lahir VARCHAR(80) NOT NULL DEFAULT '',
        tanggal_lahir VARCHAR(12) NOT NULL DEFAULT '',
        no_hp VARCHAR(30) NOT NULL DEFAULT '',
        alamat VARCHAR(300) NOT NULL DEFAULT '',
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS incoming_letters (
        id VARCHAR(128) NOT NULL PRIMARY KEY,
        no_surat VARCHAR(64) NOT NULL,
        no_surat_asli VARCHAR(120) NOT NULL DEFAULT '',
        no_urut VARCHAR(12) NOT NULL DEFAULT '',
        kode_klasifikasi VARCHAR(30) NOT NULL DEFAULT '',
        bulan_tahun VARCHAR(12) NOT NULL DEFAULT '',
        nomor_madrasah VARCHAR(64) NOT NULL DEFAULT '',
        tanggal VARCHAR(40) NOT NULL,
        timestamp BIGINT NOT NULL,
        pengirim VARCHAR(120) NOT NULL,
        instansi VARCHAR(160) NOT NULL DEFAULT '',
        kontak VARCHAR(30) NOT NULL,
        perihal VARCHAR(600) NOT NULL,
        file_name VARCHAR(180) NOT NULL DEFAULT '',
        file_type VARCHAR(100) NOT NULL DEFAULT '',
        file_data LONGTEXT NULL,
        drive_link VARCHAR(500) NOT NULL DEFAULT '',
        kelas_tujuan VARCHAR(20) NOT NULL DEFAULT '',
        alamat_pemohon VARCHAR(300) NOT NULL DEFAULT '',
        nama_ortu VARCHAR(120) NOT NULL DEFAULT '',
        kategori_surat VARCHAR(80) NOT NULL DEFAULT '',
        kategori_surat_lainnya VARCHAR(150) NOT NULL DEFAULT '',
        bidang_lomba VARCHAR(80) NOT NULL DEFAULT '',
        bidang_lomba_lainnya VARCHAR(150) NOT NULL DEFAULT '',
        tingkat_lomba VARCHAR(40) NOT NULL DEFAULT '',
        batas_pendaftaran VARCHAR(20) NOT NULL DEFAULT '',
        tujuan VARCHAR(100) NOT NULL DEFAULT 'Admin TU',
        status VARCHAR(140) NOT NULL DEFAULT 'Menunggu Verifikasi',
        keputusan_status VARCHAR(20) NOT NULL DEFAULT 'NONE',
        keputusan_oleh VARCHAR(100) NOT NULL DEFAULT '',
        keputusan_tanggal VARCHAR(40) NOT NULL DEFAULT '',
        keputusan_catatan VARCHAR(500) NOT NULL DEFAULT '',
        balasan_admin_oleh VARCHAR(100) NOT NULL DEFAULT '',
        balasan_admin_pesan VARCHAR(500) NOT NULL DEFAULT '',
        balasan_admin_tanggal VARCHAR(40) NOT NULL DEFAULT '',
        guru_wa VARCHAR(30) NOT NULL DEFAULT '',
        guru_wa_sent_at VARCHAR(40) NOT NULL DEFAULT '',
        share_token VARCHAR(64) NOT NULL DEFAULT '',
        guru_status VARCHAR(40) NOT NULL DEFAULT '',
        guru_alasan VARCHAR(500) NOT NULL DEFAULT '',
        guru_konfirmasi_at VARCHAR(40) NOT NULL DEFAULT '',
        riwayat JSON NULL,
        riwayat_disposisi JSON NULL,
        lembar_disposisi JSON NULL,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL,
        INDEX idx_letters_timestamp (timestamp),
        INDEX idx_letters_share_token (share_token)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS letter_requests (
        id VARCHAR(128) NOT NULL PRIMARY KEY,
        kode_reg VARCHAR(64) NOT NULL,
        no_urut VARCHAR(12) NOT NULL DEFAULT '',
        kode_klasifikasi VARCHAR(30) NOT NULL DEFAULT '',
        bulan_tahun VARCHAR(12) NOT NULL DEFAULT '',
        jenis VARCHAR(120) NOT NULL,
        custom_template_id VARCHAR(128) NOT NULL DEFAULT '',
        nama VARCHAR(120) NOT NULL,
        identitas VARCHAR(60) NOT NULL DEFAULT '',
        nama_ortu VARCHAR(120) NOT NULL DEFAULT '',
        kelas VARCHAR(60) NOT NULL DEFAULT '',
        tahun_ajaran VARCHAR(20) NOT NULL DEFAULT '',
        ttl VARCHAR(100) NOT NULL DEFAULT '',
        instansi VARCHAR(160) NOT NULL DEFAULT '',
        jenjang VARCHAR(20) NOT NULL DEFAULT '',
        jenis_ppl VARCHAR(30) NOT NULL DEFAULT '',
        prodi VARCHAR(100) NOT NULL DEFAULT '',
        no_kemenag VARCHAR(100) NOT NULL DEFAULT '',
        tgl_kemenag VARCHAR(60) NOT NULL DEFAULT '',
        siswa_rekomendasi TEXT NULL,
        tgl_penelitian VARCHAR(160) NOT NULL DEFAULT '',
        lomba_hari_tanggal VARCHAR(160) NOT NULL DEFAULT '',
        lomba_jam_mulai VARCHAR(40) NOT NULL DEFAULT '',
        lomba_jam_selesai VARCHAR(40) NOT NULL DEFAULT '',
        izin_hari_tanggal VARCHAR(100) NOT NULL DEFAULT '',
        jam_keluar VARCHAR(40) NOT NULL DEFAULT '',
        jam_kembali VARCHAR(40) NOT NULL DEFAULT '',
        alamat VARCHAR(300) NOT NULL DEFAULT '',
        keperluan VARCHAR(1000) NOT NULL DEFAULT '',
        kontak VARCHAR(30) NOT NULL,
        bukti_name VARCHAR(180) NOT NULL DEFAULT '',
        bukti_type VARCHAR(100) NOT NULL DEFAULT '',
        bukti_data LONGTEXT NULL,
        jumlah_rangkap VARCHAR(20) NOT NULL DEFAULT '',
        mekanisme_pengambilan VARCHAR(80) NOT NULL DEFAULT '',
        bukti_kirim_name VARCHAR(180) NOT NULL DEFAULT '',
        bukti_kirim_type VARCHAR(100) NOT NULL DEFAULT '',
        bukti_kirim_data LONGTEXT NULL,
        nomor_resi VARCHAR(120) NOT NULL DEFAULT '',
        hasil_surat_name VARCHAR(180) NOT NULL DEFAULT '',
        hasil_surat_type VARCHAR(100) NOT NULL DEFAULT '',
        hasil_surat_data LONGTEXT NULL,
        tanggal_pengajuan VARCHAR(40) NOT NULL,
        tanggal_cetak VARCHAR(40) NOT NULL,
        timestamp BIGINT NOT NULL,
        status VARCHAR(64) NOT NULL DEFAULT 'Menunggu Diproses',
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL,
        INDEX idx_requests_timestamp (timestamp),
        INDEX idx_requests_kode_reg (kode_reg)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS custom_templates (
        id VARCHAR(128) NOT NULL PRIMARY KEY,
        nama VARCHAR(120) NOT NULL,
        judul VARCHAR(140) NOT NULL,
        kode VARCHAR(30) NOT NULL DEFAULT 'PP.00.6',
        lbl_nama VARCHAR(80) NOT NULL DEFAULT 'Nama Lengkap',
        lbl_identitas VARCHAR(80) NOT NULL DEFAULT 'NISN / NIM / NIP',
        lbl_keperluan VARCHAR(80) NOT NULL DEFAULT 'Keperluan / Keterangan',
        lbl_waktu VARCHAR(80) NOT NULL DEFAULT 'Hari / Tanggal Pelaksanaan',
        use_identitas TINYINT(1) NOT NULL DEFAULT 1,
        use_kelas TINYINT(1) NOT NULL DEFAULT 0,
        use_tahun TINYINT(1) NOT NULL DEFAULT 0,
        use_ttl TINYINT(1) NOT NULL DEFAULT 0,
        use_alamat TINYINT(1) NOT NULL DEFAULT 0,
        use_instansi TINYINT(1) NOT NULL DEFAULT 0,
        use_keperluan TINYINT(1) NOT NULL DEFAULT 1,
        use_waktu TINYINT(1) NOT NULL DEFAULT 0,
        isi LONGTEXT NOT NULL,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS settings (
        id VARCHAR(64) NOT NULL PRIMARY KEY,
        payload JSON NOT NULL,
        updated_at BIGINT NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS daily_counters (
        id VARCHAR(32) NOT NULL PRIMARY KEY,
        prefix VARCHAR(8) NOT NULL,
        date_key VARCHAR(16) NOT NULL,
        last_number INT NOT NULL DEFAULT 0,
        updated_at BIGINT NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS tracking_items (
        wa_last4 CHAR(4) NOT NULL,
        kode_reg VARCHAR(64) NOT NULL,
        kategori VARCHAR(20) NOT NULL,
        jenis VARCHAR(120) NOT NULL,
        nama_initial VARCHAR(60) NOT NULL,
        tujuan VARCHAR(100) NOT NULL DEFAULT 'Admin TU',
        status VARCHAR(140) NOT NULL,
        tanggal_pengajuan VARCHAR(40) NOT NULL,
        updated_label VARCHAR(40) NOT NULL,
        catatan_publik VARCHAR(500) NOT NULL DEFAULT '',
        timestamp BIGINT NOT NULL,
        tahap1_at VARCHAR(40) NOT NULL DEFAULT '',
        tahap2_at VARCHAR(40) NOT NULL DEFAULT '',
        tahap3_at VARCHAR(40) NOT NULL DEFAULT '',
        tahap4_at VARCHAR(40) NOT NULL DEFAULT '',
        tahap_riwayat JSON NULL,
        jumlah_rangkap VARCHAR(20) NOT NULL DEFAULT '',
        mekanisme_pengambilan VARCHAR(80) NOT NULL DEFAULT '',
        bukti_kirim_name VARCHAR(180) NOT NULL DEFAULT '',
        bukti_kirim_type VARCHAR(100) NOT NULL DEFAULT '',
        bukti_kirim_data LONGTEXT NULL,
        nomor_resi VARCHAR(120) NOT NULL DEFAULT '',
        hasil_surat_name VARCHAR(180) NOT NULL DEFAULT '',
        hasil_surat_type VARCHAR(100) NOT NULL DEFAULT '',
        hasil_surat_data LONGTEXT NULL,
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL,
        PRIMARY KEY (wa_last4, kode_reg),
        INDEX idx_tracking_wa_ts (wa_last4, timestamp)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS letter_shares (
        token VARCHAR(64) NOT NULL PRIMARY KEY,
        letter_id VARCHAR(128) NOT NULL,
        no_surat VARCHAR(64) NOT NULL DEFAULT '',
        nomor_madrasah VARCHAR(64) NOT NULL DEFAULT '',
        no_surat_asli VARCHAR(120) NOT NULL DEFAULT '',
        tanggal VARCHAR(40) NOT NULL DEFAULT '',
        pengirim VARCHAR(120) NOT NULL DEFAULT '',
        instansi VARCHAR(160) NOT NULL DEFAULT '',
        kontak VARCHAR(30) NOT NULL DEFAULT '',
        perihal VARCHAR(600) NOT NULL DEFAULT '',
        kategori_surat VARCHAR(80) NOT NULL DEFAULT '',
        kategori_surat_lainnya VARCHAR(150) NOT NULL DEFAULT '',
        bidang_lomba VARCHAR(80) NOT NULL DEFAULT '',
        bidang_lomba_lainnya VARCHAR(150) NOT NULL DEFAULT '',
        tingkat_lomba VARCHAR(40) NOT NULL DEFAULT '',
        batas_pendaftaran VARCHAR(20) NOT NULL DEFAULT '',
        tujuan VARCHAR(100) NOT NULL DEFAULT '',
        disposisi_oleh VARCHAR(120) NOT NULL DEFAULT '',
        disposisi_catatan VARCHAR(500) NOT NULL DEFAULT '',
        disposisi_waktu VARCHAR(40) NOT NULL DEFAULT '',
        guru_wa VARCHAR(30) NOT NULL DEFAULT '',
        guru_wa_sent_at VARCHAR(40) NOT NULL DEFAULT '',
        file_name VARCHAR(180) NOT NULL DEFAULT '',
        file_type VARCHAR(100) NOT NULL DEFAULT '',
        file_data LONGTEXT NULL,
        guru_status VARCHAR(40) NOT NULL DEFAULT '',
        guru_alasan VARCHAR(500) NOT NULL DEFAULT '',
        guru_konfirmasi_at VARCHAR(40) NOT NULL DEFAULT '',
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS pmbm_config (
        id VARCHAR(32) NOT NULL PRIMARY KEY,
        title VARCHAR(120) NOT NULL,
        description TEXT NULL,
        button_label VARCHAR(60) NOT NULL,
        registration_url VARCHAR(500) NOT NULL DEFAULT '',
        is_open TINYINT(1) NOT NULL DEFAULT 1,
        updated_at BIGINT NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS pmbm_posters (
        id VARCHAR(128) NOT NULL PRIMARY KEY,
        title VARCHAR(120) NOT NULL DEFAULT '',
        file_name VARCHAR(180) NOT NULL,
        file_type VARCHAR(100) NOT NULL,
        file_data LONGTEXT NOT NULL,
        order_index INT NOT NULL DEFAULT 0,
        uploaded_by VARCHAR(120) NOT NULL DEFAULT 'Admin PTSP',
        created_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL,
        INDEX idx_pmbm_posters_order (order_index)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS visit_stats (
        id VARCHAR(32) NOT NULL PRIMARY KEY,
        count BIGINT NOT NULL DEFAULT 0,
        updated_at BIGINT NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS visit_daily (
        day_key CHAR(10) NOT NULL PRIMARY KEY,
        count BIGINT NOT NULL DEFAULT 0,
        updated_at BIGINT NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await pool.query(`
      CREATE TABLE IF NOT EXISTS akreditasi_files (
        id VARCHAR(32) NOT NULL PRIMARY KEY,
        title VARCHAR(160) NOT NULL,
        subtitle VARCHAR(240) NOT NULL DEFAULT '',
        file_name VARCHAR(200) NOT NULL,
        file_type VARCHAR(100) NOT NULL DEFAULT 'application/pdf',
        file_data LONGTEXT NULL,
        uploaded_by VARCHAR(120) NOT NULL DEFAULT 'Admin PTSP',
        updated_at BIGINT NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    // Ensure Super Admin row exists (without hardcoded password)
    const now = Date.now();
    const adminId = emailToStaffId(BOOTSTRAPPED_ADMIN_EMAIL);
    await pool.query(
      `INSERT IGNORE INTO staff (id, email, name, role, permissions, password_hash, created_at, updated_at)
       VALUES (?, ?, ?, 'admin', ?, NULL, ?, ?)`,
      [adminId, BOOTSTRAPPED_ADMIN_EMAIL, 'Admin TU', JSON.stringify([]), now, now]
    );

    dbReady = true;
    dbInitError = null;
    console.log('[MySQL] Terhubung & seluruh tabel E-PTSP berhasil diinisialisasi.');
  } catch (err) {
    dbReady = false;
    dbInitError = err instanceof Error ? err.message : String(err);
    console.error('[MySQL] Gagal inisialisasi database:', dbInitError);
  }
}

// ==================== HELPERS & VALIDATION ====================
function truncate(val, maxLen) {
  return String(val ?? '').slice(0, maxLen);
}

function isValidId(id) {
  return typeof id === 'string' && id.length >= 2 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function isValidShareToken(token) {
  return typeof token === 'string' && /^[A-Za-z0-9_-]{20,64}$/.test(token);
}

function isValidWaLast4(val) {
  return typeof val === 'string' && /^[0-9]{4}$/.test(val);
}

function isValidTrackingCode(val) {
  return typeof val === 'string' && val.length >= 3 && val.length <= 64 && /^[A-Z0-9-]+$/.test(val);
}

function emailToStaffId(email) {
  return String(email || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_');
}

function getWaLast4(phone) {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 4) return '';
  return digits.slice(-4);
}

function maskApplicantName(name) {
  const clean = String(name || '').trim();
  if (!clean) return 'Pemohon';
  return clean
    .split(/\s+/)
    .slice(0, 4)
    .map((part) => (part.length <= 2 ? `${part[0] || ''}*` : `${part.slice(0, 2)}${'*'.repeat(Math.min(4, part.length - 2))}`))
    .join(' ');
}

function getRegDateKey(date = new Date()) {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yy}${mm}${dd}`;
}

function getTanggalJamSekarangIndo(date = new Date()) {
  const d = date.getDate();
  const m = BULAN_INDO[date.getMonth()] || '';
  const y = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const mi = String(date.getMinutes()).padStart(2, '0');
  return `${d} ${m} ${y}, ${hh}.${mi}`;
}

function normalizePermissions(perms) {
  if (!Array.isArray(perms)) return [];
  const seen = new Set();
  const out = [];
  for (const p of perms) {
    if (ADMIN_PERMISSION_IDS.includes(p) && !seen.has(p)) {
      seen.add(p);
      out.push(p);
    }
  }
  return out;
}

function parseJsonSafe(val, fallback) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(String(val));
  } catch {
    return fallback;
  }
}

function normalizeDriveLink(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  if (/^https:\/\/(drive|docs)\.google\.com\//i.test(clean)) {
    return truncate(clean, 500);
  }
  return '';
}

function normalizeSafeHttpUrl(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  try {
    const parsed = new URL(clean);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return truncate(parsed.toString(), 500);
    }
  } catch {
    // invalid
  }
  return '';
}

function validateDataUrl(raw, { allowPdf = true, allowEmpty = true } = {}) {
  const str = String(raw || '');
  if (!str) return allowEmpty ? { ok: true, value: '' } : { ok: false, error: 'File lampiran wajib diunggah.' };
  if (str.length > MAX_DATA_URL_CHARS) {
    return { ok: false, error: 'Ukuran file melebihi batas maksimal 1 MB.' };
  }
  const pattern = allowPdf
    ? /^data:(application\/pdf|image\/(jpeg|jpg|png|webp));base64,[A-Za-z0-9+/=\s]+$/
    : /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\s]+$/;
  if (!pattern.test(str)) {
    return { ok: false, error: allowPdf ? 'Format file harus PDF, JPG, PNG, atau WebP.' : 'Format file harus gambar (JPG/PNG/WebP).' };
  }
  const base64Part = str.split(',')[1] || '';
  const estimatedBytes = Math.floor((base64Part.replace(/\s/g, '').length * 3) / 4);
  if (estimatedBytes > MAX_UPLOAD_BYTES + 2048) {
    return { ok: false, error: 'Ukuran file melebihi batas maksimal 1 MB.' };
  }
  return { ok: true, value: str };
}

function sanitizeRiwayat(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.slice(-20).map((r) => ({
    oleh: truncate(r?.oleh, 100),
    aksi: truncate(r?.aksi, 180),
    ke: truncate(r?.ke, 100),
    catatan: truncate(r?.catatan, 500),
    tanggal: truncate(r?.tanggal, 40),
  }));
}

function sanitizeRiwayatDisposisi(arr) {
  if (!Array.isArray(arr)) return [];
  return arr.slice(-20).map((d) => ({
    namaLengkap: truncate(d?.namaLengkap, 120) || 'Pimpinan',
    jabatan: truncate(d?.jabatan, 100) || 'Pimpinan',
    tujuan: truncate(d?.tujuan, 100) || 'Admin TU',
    catatan: truncate(d?.catatan, 500),
    waktu: truncate(d?.waktu, 40) || getTanggalJamSekarangIndo(),
    timestamp: typeof d?.timestamp === 'number' && Number.isFinite(d.timestamp) ? d.timestamp : Date.now(),
  }));
}

function sanitizeLembarDisposisi(d) {
  if (!d || typeof d !== 'object') return null;
  return {
    statusSurat: d.statusSurat === 'Asli' || d.statusSurat === 'Tembusan' ? d.statusSurat : '',
    sifatSurat: ['Rahasia', 'Segera', 'Penting', 'Biasa'].includes(d.sifatSurat) ? d.sifatSurat : 'Biasa',
    lampiran: truncate(d.lampiran, 100),
    kepada: (Array.isArray(d.kepada) ? d.kepada : []).slice(0, 20).map((k) => truncate(k, 100)),
    kepadaLainnya: truncate(d.kepadaLainnya, 150),
    petunjuk: (Array.isArray(d.petunjuk) ? d.petunjuk : []).slice(0, 20).map((p) => truncate(p, 100)),
    petunjukLainnya: truncate(d.petunjukLainnya, 150),
    catatan: truncate(d.catatan, 500),
    disimpanOleh: truncate(d.disimpanOleh, 120) || 'Pimpinan',
    disimpanJabatan: truncate(d.disimpanJabatan, 100) || 'Kepala Madrasah',
    disimpanWaktu: truncate(d.disimpanWaktu, 40),
    timestamp: typeof d.timestamp === 'number' && Number.isFinite(d.timestamp) ? d.timestamp : Date.now(),
  };
}

function isDispositionLeaderName(name) {
  const lower = String(name || '').toLowerCase();
  return /(kepala\s+madrasah|wakil\s+kepala|wakamad|\bwaka\b|kepala\s+tata\s+usaha|\bktu\b)/.test(lower);
}

// ==================== PASSWORD & TOKEN HELPERS ====================
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string' || !storedHash.startsWith('scrypt$')) {
    return false;
  }
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [, salt, hexHash] = parts;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const expected = Buffer.from(hexHash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyEnvAdminPassword(password) {
  const envPass = process.env.ADMIN_PASSWORD;
  if (!envPass || typeof envPass !== 'string' || envPass.length === 0) return false;
  const a = crypto.createHash('sha256').update(String(password)).digest();
  const b = crypto.createHash('sha256').update(envPass).digest();
  return crypto.timingSafeEqual(a, b);
}

function signSessionToken(payload) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.email !== 'string' || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function hasAdminPerm(user, perm) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'admin_terbatas') {
    return Array.isArray(user.permissions) && user.permissions.includes(perm);
  }
  return false;
}

function isAdminUser(user) {
  return Boolean(user && (user.role === 'admin' || user.role === 'admin_terbatas'));
}

function isStaffUser(user) {
  return Boolean(
    user && (user.role === 'admin' || user.role === 'admin_terbatas' || user.role === 'pejabat' || user.role === 'penerima')
  );
}

function requireDb(_req, res, next) {
  if (!pool) {
    return res.status(503).json({ error: 'Database MySQL belum dikonfigurasi (DATABASE_URL kosong).' });
  }
  if (!dbReady) {
    return res.status(503).json({ error: 'Database MySQL belum siap. Periksa koneksi DATABASE_URL pada server.' });
  }
  return next();
}

async function resolveLiveUser(email) {
  const emailLower = String(email || '').trim().toLowerCase();
  if (!emailLower) return null;
  const [rows] = await pool.query(
    'SELECT id, email, name, role, permissions FROM staff WHERE email = ? LIMIT 1',
    [emailLower]
  );
  const row = rows[0];
  if (emailLower === BOOTSTRAPPED_ADMIN_EMAIL) {
    return {
      uid: row?.id || emailToStaffId(BOOTSTRAPPED_ADMIN_EMAIL),
      email: BOOTSTRAPPED_ADMIN_EMAIL,
      emailVerified: true,
      displayName: row?.name || 'Admin TU',
      photoURL: null,
      role: 'admin',
      staffName: row?.name || 'Admin TU',
      permissions: [],
    };
  }
  if (!row || !VALID_ROLES.includes(row.role)) return null;
  const perms = row.role === 'admin_terbatas' ? normalizePermissions(parseJsonSafe(row.permissions, [])) : [];
  return {
    uid: row.id,
    email: row.email,
    emailVerified: true,
    displayName: row.name,
    photoURL: null,
    role: row.role,
    staffName: row.name,
    permissions: perms,
  };
}

async function requireAuth(req, res, next) {
  const header = String(req.headers.authorization || '');
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ error: 'Silakan login terlebih dahulu.' });
  }
  const verified = verifySessionToken(match[1].trim());
  if (!verified) {
    return res.status(401).json({ error: 'Sesi login telah berakhir. Silakan login kembali.' });
  }
  try {
    const live = await resolveLiveUser(verified.email);
    if (!live) {
      return res.status(401).json({ error: 'Akun tidak memiliki akses aktif.' });
    }
    req.user = live;
    return next();
  } catch (err) {
    console.error('[Auth] Error resolving user:', err);
    return res.status(500).json({ error: 'Gagal memverifikasi sesi.' });
  }
}

function requireStaff(req, res, next) {
  if (!isStaffUser(req.user)) {
    return res.status(403).json({ error: 'Akses khusus petugas/pimpinan.' });
  }
  return next();
}

function requireAdmin(req, res, next) {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ error: 'Akses khusus Admin.' });
  }
  return next();
}

function requireSuperAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Akses khusus Super Admin.' });
  }
  return next();
}

function isReadOnlyUser(user) {
  return (
    user?.role === 'admin_terbatas' &&
    normalizePermissions(user.permissions).includes('tidak_bisa_edit')
  );
}

function blockReadOnlyAdmin(req, res, next) {
  if (isReadOnlyUser(req.user)) {
    return res
      .status(403)
      .json({
        error:
          'Akun Anda dibatasi dan tidak dapat mengedit Kelola Informasi & Poster PMBM, Kelola Format Surat Tambahan, maupun mengganti Sertifikat Akreditasi Madrasah.',
      });
  }
  return next();
}

function sendDbError(res, label, err) {
  console.error(`[API ${label}]`, err);
  return res.status(500).json({ error: 'Terjadi kesalahan pada server database. Silakan coba lagi.' });
}

// ==================== ROW MAPPERS ====================
function mapStaffRow(row) {
  const role = VALID_ROLES.includes(row.role) ? row.role : 'pejabat';
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role,
    permissions: role === 'admin_terbatas' ? normalizePermissions(parseJsonSafe(row.permissions, [])) : [],
    hasPassword: Boolean(row.has_password),
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

function mapProfileRow(row) {
  return {
    id: row.id,
    email: row.email,
    namaLengkap: row.nama_lengkap || '',
    nip: row.nip || '',
    jabatan: row.jabatan || '',
    unitKerja: row.unit_kerja || '',
    pangkatGolongan: row.pangkat_golongan || '',
    jenisKelamin: row.jenis_kelamin === 'Laki-laki' || row.jenis_kelamin === 'Perempuan' ? row.jenis_kelamin : '',
    tempatLahir: row.tempat_lahir || '',
    tanggalLahir: row.tanggal_lahir || '',
    noHp: row.no_hp || '',
    alamat: row.alamat || '',
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

function mapLetterRow(row) {
  const item = {
    id: row.id,
    noSurat: row.no_surat || '',
    noSuratAsli: row.no_surat_asli || '',
    noUrut: row.no_urut || '',
    kodeKlasifikasi: row.kode_klasifikasi || '',
    bulanTahun: row.bulan_tahun || '',
    nomorMadrasah: row.nomor_madrasah || '',
    tanggal: row.tanggal || '',
    timestamp: Number(row.timestamp || 0),
    pengirim: row.pengirim || '',
    instansi: row.instansi || '',
    kontak: row.kontak || '',
    perihal: row.perihal || '',
    fileName: row.file_name || '',
    fileType: row.file_type || '',
    fileData: row.file_data || '',
    driveLink: row.drive_link || '',
    kelasTujuan: row.kelas_tujuan || '',
    alamatPemohon: row.alamat_pemohon || '',
    namaOrtu: row.nama_ortu || '',
    kategoriSurat: row.kategori_surat || '',
    kategoriSuratLainnya: row.kategori_surat_lainnya || '',
    bidangLomba: row.bidang_lomba || '',
    bidangLombaLainnya: row.bidang_lomba_lainnya || '',
    tingkatLomba: row.tingkat_lomba || '',
    batasPendaftaran: row.batas_pendaftaran || '',
    tujuan: row.tujuan || 'Admin TU',
    status: row.status || 'Menunggu Verifikasi',
    keputusanStatus: row.keputusan_status || 'NONE',
    keputusanOleh: row.keputusan_oleh || '',
    keputusanTanggal: row.keputusan_tanggal || '',
    keputusanCatatan: row.keputusan_catatan || '',
    balasanAdminOleh: row.balasan_admin_oleh || '',
    balasanAdminPesan: row.balasan_admin_pesan || '',
    balasanAdminTanggal: row.balasan_admin_tanggal || '',
    guruWa: row.guru_wa || '',
    guruWaSentAt: row.guru_wa_sent_at || '',
    shareToken: row.share_token || '',
    guruStatus: row.guru_status || '',
    guruAlasan: row.guru_alasan || '',
    guruKonfirmasiAt: row.guru_konfirmasi_at || '',
    riwayat: parseJsonSafe(row.riwayat, []),
    riwayat_disposisi: parseJsonSafe(row.riwayat_disposisi, []),
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
  };
  const lembar = parseJsonSafe(row.lembar_disposisi, null);
  if (lembar) item.lembarDisposisi = lembar;
  return item;
}

function mapRequestRow(row) {
  return {
    id: row.id,
    kodeReg: row.kode_reg || '',
    noUrut: row.no_urut || '',
    kodeKlasifikasi: row.kode_klasifikasi || '',
    bulanTahun: row.bulan_tahun || '',
    jenis: row.jenis || '',
    customTemplateId: row.custom_template_id || '',
    nama: row.nama || '',
    identitas: row.identitas || '',
    namaOrtu: row.nama_ortu || '',
    kelas: row.kelas || '',
    tahunAjaran: row.tahun_ajaran || '',
    ttl: row.ttl || '',
    instansi: row.instansi || '',
    jenjang: row.jenjang || '',
    jenisPpl: row.jenis_ppl || '',
    prodi: row.prodi || '',
    noKemenag: row.no_kemenag || '',
    tglKemenag: row.tgl_kemenag || '',
    siswaRekomendasi: row.siswa_rekomendasi || '',
    tglPenelitian: row.tgl_penelitian || '',
    lombaHariTanggal: row.lomba_hari_tanggal || '',
    lombaJamMulai: row.lomba_jam_mulai || '',
    lombaJamSelesai: row.lomba_jam_selesai || '',
    izinHariTanggal: row.izin_hari_tanggal || '',
    jamKeluar: row.jam_keluar || '',
    jamKembali: row.jam_kembali || '',
    alamat: row.alamat || '',
    keperluan: row.keperluan || '',
    kontak: row.kontak || '',
    buktiName: row.bukti_name || '',
    buktiType: row.bukti_type || '',
    buktiData: row.bukti_data || '',
    jumlahRangkap: row.jumlah_rangkap || '',
    mekanismePengambilan: row.mekanisme_pengambilan || '',
    buktiKirimName: row.bukti_kirim_name || '',
    buktiKirimType: row.bukti_kirim_type || '',
    buktiKirimData: row.bukti_kirim_data || '',
    nomorResi: row.nomor_resi || '',
    hasilSuratName: row.hasil_surat_name || '',
    hasilSuratType: row.hasil_surat_type || '',
    hasilSuratData: row.hasil_surat_data || '',
    tanggalPengajuan: row.tanggal_pengajuan || '',
    tanggalCetak: row.tanggal_cetak || '',
    timestamp: Number(row.timestamp || 0),
    status: row.status || 'Menunggu Diproses',
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

function mapTemplateRow(row) {
  return {
    id: row.id,
    nama: row.nama || '',
    judul: row.judul || '',
    kode: row.kode || 'PP.00.6',
    lblNama: row.lbl_nama || 'Nama Lengkap',
    lblIdentitas: row.lbl_identitas || 'NISN / NIM / NIP',
    lblKeperluan: row.lbl_keperluan || 'Keperluan / Keterangan',
    lblWaktu: row.lbl_waktu || 'Hari / Tanggal Pelaksanaan',
    useIdentitas: Boolean(row.use_identitas),
    useKelas: Boolean(row.use_kelas),
    useTahun: Boolean(row.use_tahun),
    useTtl: Boolean(row.use_ttl),
    useAlamat: Boolean(row.use_alamat),
    useInstansi: Boolean(row.use_instansi),
    useKeperluan: Boolean(row.use_keperluan),
    useWaktu: Boolean(row.use_waktu),
    isi: row.isi || '',
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

function mapTrackingRow(row) {
  return {
    id: row.kode_reg,
    kodeReg: row.kode_reg,
    waLast4: row.wa_last4,
    kategori: row.kategori,
    jenis: row.jenis,
    namaInitial: row.nama_initial,
    tujuan: row.tujuan || 'Admin TU',
    status: row.status,
    tanggalPengajuan: row.tanggal_pengajuan,
    updatedLabel: row.updated_label,
    catatanPublik: row.catatan_publik || '',
    timestamp: Number(row.timestamp || 0),
    tahap1At: row.tahap1_at || '',
    tahap2At: row.tahap2_at || '',
    tahap3At: row.tahap3_at || '',
    tahap4At: row.tahap4_at || '',
    tahapRiwayat: parseJsonSafe(row.tahap_riwayat, []),
    jumlahRangkap: row.jumlah_rangkap || '',
    mekanismePengambilan: row.mekanisme_pengambilan || '',
    buktiKirimName: row.bukti_kirim_name || '',
    buktiKirimType: row.bukti_kirim_type || '',
    buktiKirimData: row.bukti_kirim_data || '',
    nomorResi: row.nomor_resi || '',
    hasilSuratName: row.hasil_surat_name || '',
    hasilSuratType: row.hasil_surat_type || '',
    hasilSuratData: row.hasil_surat_data || '',
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

function mapShareRow(row) {
  return {
    token: row.token,
    letterId: row.letter_id,
    noSurat: row.no_surat || '',
    nomorMadrasah: row.nomor_madrasah || '',
    noSuratAsli: row.no_surat_asli || '',
    tanggal: row.tanggal || '',
    pengirim: row.pengirim || '',
    instansi: row.instansi || '',
    kontak: row.kontak || '',
    perihal: row.perihal || '',
    kategoriSurat: row.kategori_surat || '',
    kategoriSuratLainnya: row.kategori_surat_lainnya || '',
    bidangLomba: row.bidang_lomba || '',
    bidangLombaLainnya: row.bidang_lomba_lainnya || '',
    tingkatLomba: row.tingkat_lomba || '',
    batasPendaftaran: row.batas_pendaftaran || '',
    tujuan: row.tujuan || '',
    disposisiOleh: row.disposisi_oleh || '',
    disposisiCatatan: row.disposisi_catatan || '',
    disposisiWaktu: row.disposisi_waktu || '',
    guruWa: row.guru_wa || '',
    guruWaSentAt: row.guru_wa_sent_at || '',
    fileName: row.file_name || '',
    fileType: row.file_type || '',
    guruStatus: row.guru_status || '',
    guruAlasan: row.guru_alasan || '',
    guruKonfirmasiAt: row.guru_konfirmasi_at || '',
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

function mapPmbmConfigRow(row) {
  if (!row) return { ...DEFAULT_PMBM_CONFIG };
  return {
    id: 'main',
    title: row.title || DEFAULT_PMBM_CONFIG.title,
    description: row.description ?? DEFAULT_PMBM_CONFIG.description,
    buttonLabel: row.button_label || DEFAULT_PMBM_CONFIG.buttonLabel,
    registrationUrl: row.registration_url || '',
    isOpen: Boolean(row.is_open),
    updatedAt: Number(row.updated_at || 0),
  };
}

function mapPmbmPosterRow(row) {
  return {
    id: row.id,
    title: row.title || '',
    fileName: row.file_name || '',
    fileType: row.file_type || '',
    fileData: row.file_data || '',
    orderIndex: Number(row.order_index || 0),
    uploadedBy: row.uploaded_by || 'Admin PTSP',
    createdAt: Number(row.created_at || 0),
    updatedAt: Number(row.updated_at || 0),
  };
}

async function generateSequentialCode(conn, prefix, dateKey) {
  const counterId = `${prefix}_${dateKey}`;
  const now = Date.now();
  await conn.query(
    `INSERT INTO daily_counters (id, prefix, date_key, last_number, updated_at)
     VALUES (?, ?, ?, LAST_INSERT_ID(1), ?)
     ON DUPLICATE KEY UPDATE last_number = LAST_INSERT_ID(last_number + 1), updated_at = VALUES(updated_at)`,
    [counterId, prefix, dateKey, now]
  );
  const [seqRows] = await conn.query('SELECT LAST_INSERT_ID() AS seq');
  const seq = Math.max(1, Number(seqRows[0]?.seq || 1));
  return `${prefix}-${dateKey}-${String(seq).padStart(3, '0')}`;
}

// ==================== HEALTH & AUTH ROUTES ====================
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    databaseConfigured: Boolean(pool),
    databaseReady: dbReady,
  });
});

app.get('/api/auth/status', requireDb, async (_req, res) => {
  try {
    const hasEnvPass = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length > 0);
    if (hasEnvPass) {
      return res.json({ adminSetupRequired: false });
    }
    const [rows] = await pool.query(
      'SELECT password_hash FROM staff WHERE email = ? LIMIT 1',
      [BOOTSTRAPPED_ADMIN_EMAIL]
    );
    const hasSavedHash = Boolean(rows[0]?.password_hash);
    return res.json({ adminSetupRequired: !hasSavedHash });
  } catch (err) {
    return sendDbError(res, 'auth/status', err);
  }
});

// One-time bootstrap claim for the main Super Admin password when ADMIN_PASSWORD env is unset
app.post('/api/auth/setup-admin', requireDb, async (req, res) => {
  try {
    if (process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length > 0) {
      return res.status(409).json({ error: 'Password Admin utama sudah dikonfigurasi melalui server.' });
    }
    const password = String(req.body?.password || '');
    const displayName = truncate(String(req.body?.name || 'Admin TU').trim() || 'Admin TU', 80);
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password minimal 6 karakter.' });
    }
    const hash = hashPassword(password);
    const now = Date.now();
    const adminId = emailToStaffId(BOOTSTRAPPED_ADMIN_EMAIL);

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(
        `INSERT IGNORE INTO staff (id, email, name, role, permissions, password_hash, created_at, updated_at)
         VALUES (?, ?, ?, 'admin', ?, NULL, ?, ?)`,
        [adminId, BOOTSTRAPPED_ADMIN_EMAIL, displayName, JSON.stringify([]), now, now]
      );
      const [result] = await conn.query(
        `UPDATE staff SET password_hash = ?, name = ?, updated_at = ?
         WHERE email = ? AND (password_hash IS NULL OR password_hash = '')`,
        [hash, displayName, now, BOOTSTRAPPED_ADMIN_EMAIL]
      );
      if (!result.affectedRows) {
        await conn.rollback();
        return res.status(409).json({ error: 'Password Admin utama sudah pernah dibuat. Silakan login.' });
      }
      await conn.commit();
    } catch (txErr) {
      await conn.rollback();
      throw txErr;
    } finally {
      conn.release();
    }

    const user = await resolveLiveUser(BOOTSTRAPPED_ADMIN_EMAIL);
    const token = signSessionToken({ email: user.email, exp: Date.now() + SESSION_TTL_MS });
    return res.status(201).json({ token, session: user });
  } catch (err) {
    return sendDbError(res, 'auth/setup-admin', err);
  }
});

app.post('/api/auth/login', requireDb, async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) {
      return res.status(400).json({ error: 'Email dan password wajib diisi.' });
    }

    const [rows] = await pool.query(
      'SELECT id, email, name, role, permissions, password_hash FROM staff WHERE email = ? LIMIT 1',
      [email]
    );
    const row = rows[0];

    let ok = false;
    if (email === BOOTSTRAPPED_ADMIN_EMAIL) {
      if (process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length > 0) {
        ok = verifyEnvAdminPassword(password);
      } else if (row?.password_hash) {
        ok = verifyPassword(password, row.password_hash);
      }
    } else if (row?.password_hash) {
      ok = verifyPassword(password, row.password_hash);
    }

    if (!ok) {
      return res.status(401).json({ error: 'Email atau password salah.' });
    }

    const user = await resolveLiveUser(email);
    if (!user) {
      return res.status(403).json({ error: 'Akun tidak memiliki hak akses pengelola.' });
    }
    const token = signSessionToken({ email: user.email, exp: Date.now() + SESSION_TTL_MS });
    return res.json({ token, session: user });
  } catch (err) {
    return sendDbError(res, 'auth/login', err);
  }
});

app.get('/api/auth/me', requireDb, requireAuth, (req, res) => {
  return res.json({ session: req.user });
});

app.post('/api/auth/logout', (_req, res) => {
  return res.json({ ok: true });
});

app.post('/api/auth/change-password', requireDb, requireAuth, async (req, res) => {
  try {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
    }
    const [rows] = await pool.query(
      'SELECT password_hash FROM staff WHERE email = ? LIMIT 1',
      [req.user.email]
    );
    const stored = rows[0]?.password_hash;
    const verified =
      (req.user.email === BOOTSTRAPPED_ADMIN_EMAIL &&
        process.env.ADMIN_PASSWORD &&
        verifyEnvAdminPassword(currentPassword)) ||
      verifyPassword(currentPassword, stored);

    if (!verified) {
      return res.status(400).json({ error: 'Password saat ini tidak sesuai.' });
    }
    const newHash = hashPassword(newPassword);
    await pool.query('UPDATE staff SET password_hash = ?, updated_at = ? WHERE email = ?', [
      newHash,
      Date.now(),
      req.user.email,
    ]);
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'auth/change-password', err);
  }
});

// ==================== STAFF RBAC ROUTES ====================
app.get('/api/staff', requireDb, requireAuth, requireStaff, async (_req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, email, name, role, permissions, (password_hash IS NOT NULL AND password_hash <> '') AS has_password, created_at, updated_at
       FROM staff ORDER BY name ASC LIMIT 200`
    );
    return res.json({ items: rows.map(mapStaffRow) });
  } catch (err) {
    return sendDbError(res, 'GET /staff', err);
  }
});

app.post('/api/staff', requireDb, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const email = truncate(String(req.body?.email || '').trim().toLowerCase(), 120);
    const name = truncate(String(req.body?.name || '').trim(), 80);
    const role = String(req.body?.role || '');
    const password = String(req.body?.password || '');
    if (!email || !email.includes('@') || name.length < 2 || !VALID_ROLES.includes(role)) {
      return res.status(400).json({ error: 'Data akun staff tidak valid.' });
    }
    if (password && password.length < 6) {
      return res.status(400).json({ error: 'Password minimal 6 karakter.' });
    }
    const id = emailToStaffId(email);
    const permissions = role === 'admin_terbatas' ? normalizePermissions(req.body?.permissions) : [];
    const passwordHash = password ? hashPassword(password) : null;
    const now = Date.now();

    const [existing] = await pool.query('SELECT id, password_hash FROM staff WHERE id = ? LIMIT 1', [id]);
    if (existing.length > 0) {
      const nextHash = passwordHash || existing[0].password_hash;
      await pool.query(
        'UPDATE staff SET email = ?, name = ?, role = ?, permissions = ?, password_hash = ?, updated_at = ? WHERE id = ?',
        [email, name, role, JSON.stringify(permissions), nextHash, now, id]
      );
    } else {
      await pool.query(
        `INSERT INTO staff (id, email, name, role, permissions, password_hash, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, email, name, role, JSON.stringify(permissions), passwordHash, now, now]
      );
    }

    return res.status(201).json({
      item: { id, email, name, role, permissions, createdAt: now, updatedAt: now },
    });
  } catch (err) {
    return sendDbError(res, 'POST /staff', err);
  }
});

app.patch('/api/staff/:id', requireDb, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const id = req.params.id;
    if (!isValidId(id)) return res.status(400).json({ error: 'ID akun tidak valid.' });
    const name = truncate(String(req.body?.name || '').trim(), 80);
    const role =
      id === emailToStaffId(BOOTSTRAPPED_ADMIN_EMAIL) ? 'admin' : String(req.body?.role || '');
    if (name.length < 2 || !VALID_ROLES.includes(role)) {
      return res.status(400).json({ error: 'Nama atau peran tidak valid.' });
    }
    const permissions = role === 'admin_terbatas' ? normalizePermissions(req.body?.permissions) : [];
    const newPassword = req.body?.password ? String(req.body.password) : '';
    const now = Date.now();

    if (newPassword) {
      if (newPassword.length < 6) {
        return res.status(400).json({ error: 'Password baru minimal 6 karakter.' });
      }
      await pool.query(
        'UPDATE staff SET name = ?, role = ?, permissions = ?, password_hash = ?, updated_at = ? WHERE id = ?',
        [name, role, JSON.stringify(permissions), hashPassword(newPassword), now, id]
      );
    } else {
      await pool.query(
        'UPDATE staff SET name = ?, role = ?, permissions = ?, updated_at = ? WHERE id = ?',
        [name, role, JSON.stringify(permissions), now, id]
      );
    }
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'PATCH /staff/:id', err);
  }
});

app.delete('/api/staff/:id', requireDb, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const id = req.params.id;
    if (!isValidId(id)) return res.status(400).json({ error: 'ID akun tidak valid.' });
    if (id === emailToStaffId(BOOTSTRAPPED_ADMIN_EMAIL)) {
      return res.status(400).json({ error: 'Akun Super Admin utama tidak dapat dihapus.' });
    }
    await pool.query('DELETE FROM staff WHERE id = ?', [id]);
    await pool.query('DELETE FROM staff_profiles WHERE id = ?', [id]);
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'DELETE /staff/:id', err);
  }
});

// ==================== STAFF PROFILES ROUTES ====================
app.get('/api/profiles', requireDb, requireAuth, requireSuperAdmin, async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM staff_profiles LIMIT 200');
    return res.json({ items: rows.map(mapProfileRow) });
  } catch (err) {
    return sendDbError(res, 'GET /profiles', err);
  }
});

app.get('/api/profiles/:id', requireDb, requireAuth, requireStaff, async (req, res) => {
  try {
    const id = req.params.id;
    if (!isValidId(id)) return res.status(400).json({ error: 'ID profil tidak valid.' });
    if (req.user.role !== 'admin' && id !== emailToStaffId(req.user.email)) {
      return res.status(403).json({ error: 'Anda hanya dapat melihat profil akun sendiri.' });
    }
    const [rows] = await pool.query('SELECT * FROM staff_profiles WHERE id = ? LIMIT 1', [id]);
    return res.json({ item: rows[0] ? mapProfileRow(rows[0]) : null });
  } catch (err) {
    return sendDbError(res, 'GET /profiles/:id', err);
  }
});

app.put('/api/profiles/:id', requireDb, requireAuth, requireStaff, async (req, res) => {
  try {
    const id = req.params.id;
    const myId = emailToStaffId(req.user.email);
    if (!isValidId(id)) return res.status(400).json({ error: 'ID profil tidak valid.' });
    if (id !== myId) {
      return res.status(403).json({ error: 'Anda hanya dapat memperbarui profil akun sendiri.' });
    }
    const b = req.body || {};
    const tanggalLahir = /^\d{4}-\d{2}-\d{2}$/.test(String(b.tanggalLahir || '').trim())
      ? String(b.tanggalLahir).trim()
      : '';
    const jenisKelamin =
      b.jenisKelamin === 'Laki-laki' || b.jenisKelamin === 'Perempuan' ? b.jenisKelamin : '';
    const now = Date.now();
    const fields = {
      namaLengkap: truncate(b.namaLengkap, 120),
      nip: truncate(b.nip, 40),
      jabatan: truncate(b.jabatan, 100),
      unitKerja: truncate(b.unitKerja, 100),
      pangkatGolongan: truncate(b.pangkatGolongan, 80),
      jenisKelamin,
      tempatLahir: truncate(b.tempatLahir, 80),
      tanggalLahir,
      noHp: truncate(b.noHp, 30),
      alamat: truncate(b.alamat, 300),
    };

    await pool.query(
      `INSERT INTO staff_profiles
       (id, email, nama_lengkap, nip, jabatan, unit_kerja, pangkat_golongan, jenis_kelamin, tempat_lahir, tanggal_lahir, no_hp, alamat, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
       nama_lengkap = VALUES(nama_lengkap),
       nip = VALUES(nip),
       jabatan = VALUES(jabatan),
       unit_kerja = VALUES(unit_kerja),
       pangkat_golongan = VALUES(pangkat_golongan),
       jenis_kelamin = VALUES(jenis_kelamin),
       tempat_lahir = VALUES(tempat_lahir),
       tanggal_lahir = VALUES(tanggal_lahir),
       no_hp = VALUES(no_hp),
       alamat = VALUES(alamat),
       updated_at = VALUES(updated_at)`,
      [
        myId,
        req.user.email,
        fields.namaLengkap,
        fields.nip,
        fields.jabatan,
        fields.unitKerja,
        fields.pangkatGolongan,
        fields.jenisKelamin,
        fields.tempatLahir,
        fields.tanggalLahir,
        fields.noHp,
        fields.alamat,
        now,
        now,
      ]
    );

    return res.json({ item: { id: myId, email: req.user.email, ...fields } });
  } catch (err) {
    return sendDbError(res, 'PUT /profiles/:id', err);
  }
});

app.delete('/api/profiles/:id', requireDb, requireAuth, requireSuperAdmin, async (req, res) => {
  try {
    const id = req.params.id;
    if (!isValidId(id)) return res.status(400).json({ error: 'ID profil tidak valid.' });
    await pool.query('DELETE FROM staff_profiles WHERE id = ?', [id]);
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'DELETE /profiles/:id', err);
  }
});

// ==================== INCOMING LETTERS ROUTES ====================
// Public: submit incoming letter or mutasi masuk + optional/required 1 MB Base64 PDF attachment
app.post('/api/letters', requireDb, async (req, res) => {
  const b = req.body || {};
  const id = isValidId(b.id) ? b.id : `let_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const pengirim = truncate(String(b.pengirim || '').trim(), 120);
  const kontak = truncate(String(b.kontak || '').trim(), 30);
  const perihal = truncate(String(b.perihal || '').trim(), 600);
  if (pengirim.length < 2 || kontak.length < 6 || perihal.length < 2) {
    return res.status(400).json({ error: 'Nama pengirim, kontak WhatsApp, dan perihal wajib diisi.' });
  }

  const fileCheck = validateDataUrl(b.fileData, { allowPdf: true, allowEmpty: true });
  if (!fileCheck.ok) {
    return res.status(400).json({ error: fileCheck.error });
  }

  const isMutasi =
    String(b.kategoriSurat || '').trim() === 'Mutasi Masuk' ||
    Boolean(String(b.driveLink || '').trim());
  const serviceCode = b.serviceCode === 'MTS' || isMutasi ? 'MTS' : 'MSK';
  const ts = typeof b.timestamp === 'number' && Number.isFinite(b.timestamp) ? b.timestamp : Date.now();
  const dateKey = getRegDateKey(new Date(ts));
  const now = Date.now();
  const tanggal = truncate(b.tanggal || getTanggalJamSekarangIndo(new Date(ts)), 40);
  const riwayat = sanitizeRiwayat(
    Array.isArray(b.riwayat) && b.riwayat.length > 0
      ? [{ ...b.riwayat[0], oleh: 'Pemohon', aksi: 'Surat Masuk Dikirim', ke: 'Admin TU' }]
      : [{ oleh: 'Pemohon', aksi: 'Surat Masuk Dikirim', ke: 'Admin TU', catatan: '', tanggal }]
  );

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const kodeReg = await generateSequentialCode(conn, serviceCode, dateKey);

    await conn.query(
      `INSERT INTO incoming_letters (
        id, no_surat, no_surat_asli, no_urut, kode_klasifikasi, bulan_tahun, nomor_madrasah,
        tanggal, timestamp, pengirim, instansi, kontak, perihal,
        file_name, file_type, file_data, drive_link, kelas_tujuan, alamat_pemohon, nama_ortu,
        kategori_surat, kategori_surat_lainnya, bidang_lomba, bidang_lomba_lainnya,
        tingkat_lomba, batas_pendaftaran, tujuan, status,
        keputusan_status, keputusan_oleh, keputusan_tanggal, keputusan_catatan,
        balasan_admin_oleh, balasan_admin_pesan, balasan_admin_tanggal,
        riwayat, riwayat_disposisi, created_at, updated_at
      ) VALUES (?, ?, ?, '', '', '', '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Admin TU', 'Menunggu Verifikasi', 'NONE', '', '', '', '', '', '', ?, ?, ?, ?)`,
      [
        id,
        kodeReg,
        truncate(b.noSuratAsli || '-', 120),
        tanggal,
        ts,
        pengirim,
        truncate(b.instansi, 160),
        kontak,
        perihal,
        truncate(b.fileName, 180),
        truncate(b.fileType, 100),
        fileCheck.value,
        normalizeDriveLink(b.driveLink),
        truncate(b.kelasTujuan, 20),
        truncate(b.alamatPemohon, 300),
        truncate(b.namaOrtu, 120),
        truncate(b.kategoriSurat, 80),
        truncate(b.kategoriSuratLainnya, 150),
        truncate(b.bidangLomba, 80),
        truncate(b.bidangLombaLainnya, 150),
        truncate(b.tingkatLomba, 40),
        truncate(b.batasPendaftaran, 20),
        JSON.stringify(riwayat),
        JSON.stringify([]),
        now,
        now,
      ]
    );

    const waLast4 = getWaLast4(kontak);
    if (waLast4) {
      const updatedLabel = getTanggalJamSekarangIndo(new Date(ts));
      const tahap1Label = isMutasi
        ? 'Pemohon telah mengirim pengajuan mutasi masuk'
        : 'Menunggu Verifikasi';
      await conn.query(
        `INSERT INTO tracking_items (
          wa_last4, kode_reg, kategori, jenis, nama_initial, tujuan, status,
          tanggal_pengajuan, updated_label, catatan_publik, timestamp,
          tahap1_at, tahap2_at, tahap3_at, tahap4_at, tahap_riwayat, created_at, updated_at
        ) VALUES (?, ?, 'MASUK', ?, ?, 'Admin TU', 'Menunggu Verifikasi', ?, ?, '', ?, ?, '', '', '', ?, ?, ?)
        ON DUPLICATE KEY UPDATE updated_at = VALUES(updated_at)`,
        [
          waLast4,
          kodeReg,
          isMutasi ? 'Pengajuan Mutasi Masuk' : 'Surat Masuk',
          maskApplicantName(pengirim),
          tanggal,
          updatedLabel,
          ts,
          updatedLabel,
          JSON.stringify([{ tahap: 1, label: tahap1Label, waktu: updatedLabel }]),
          now,
          now,
        ]
      );
    }

    await conn.commit();
    return res.status(201).json({ kodeReg, id });
  } catch (err) {
    await conn.rollback();
    return sendDbError(res, 'POST /letters', err);
  } finally {
    conn.release();
  }
});

app.get('/api/letters', requireDb, requireAuth, requireStaff, async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM incoming_letters ORDER BY timestamp DESC LIMIT 300');
    return res.json({ items: rows.map(mapLetterRow) });
  } catch (err) {
    return sendDbError(res, 'GET /letters', err);
  }
});

app.patch('/api/letters/:id/nomor', requireDb, requireAuth, async (req, res) => {
  if (!isAdminUser(req.user) && !hasAdminPerm(req.user, 'penomoran_surat')) {
    return res.status(403).json({ error: 'Anda tidak memiliki hak akses penomoran surat.' });
  }
  const id = req.params.id;
  if (!isValidId(id)) return res.status(400).json({ error: 'ID surat tidak valid.' });
  const rawDigits = String(req.body?.nomorAngka || '').replace(/\D/g, '');
  if (!rawDigits) {
    return res.status(400).json({ error: 'Nomor surat masuk harus berupa angka.' });
  }
  const cleanAngka = truncate(rawDigits.padStart(3, '0'), 12);
  try {
    await pool.query(
      'UPDATE incoming_letters SET no_urut = ?, kode_klasifikasi = ?, bulan_tahun = ?, nomor_madrasah = ?, updated_at = ? WHERE id = ?',
      [cleanAngka, '', '', cleanAngka, Date.now(), id]
    );
    return res.json({ nomorMadrasah: cleanAngka });
  } catch (err) {
    return sendDbError(res, 'PATCH /letters/:id/nomor', err);
  }
});

app.patch('/api/letters/:id/tindak-lanjut', requireDb, requireAuth, requireStaff, async (req, res) => {
  const id = req.params.id;
  if (!isValidId(id)) return res.status(400).json({ error: 'ID surat tidak valid.' });
  if (req.user.role === 'penerima') {
    return res.status(403).json({ error: 'Akun Penerima hanya memiliki akses lihat.' });
  }
  const b = req.body || {};
  const sets = ['status = ?', 'riwayat = ?', 'updated_at = ?'];
  const vals = [truncate(b.status, 140), JSON.stringify(sanitizeRiwayat(b.riwayat)), Date.now()];

  if (b.riwayat_disposisi !== undefined) {
    sets.push('riwayat_disposisi = ?');
    vals.push(JSON.stringify(sanitizeRiwayatDisposisi(b.riwayat_disposisi)));
  }
  if (b.tujuan !== undefined) {
    const cleanTujuan = truncate(b.tujuan, 100);
    sets.push('tujuan = ?');
    vals.push(cleanTujuan.length >= 2 ? cleanTujuan : 'Admin TU');
  }
  if (b.instansi !== undefined) {
    sets.push('instansi = ?');
    vals.push(truncate(b.instansi, 160));
  }
  if (b.bidangLomba !== undefined) {
    sets.push('bidang_lomba = ?');
    vals.push(truncate(b.bidangLomba, 80));
  }
  if (b.bidangLombaLainnya !== undefined) {
    sets.push('bidang_lomba_lainnya = ?');
    vals.push(truncate(b.bidangLombaLainnya, 150));
  }
  if (b.tingkatLomba !== undefined) {
    sets.push('tingkat_lomba = ?');
    vals.push(truncate(b.tingkatLomba, 40));
  }
  if (b.batasPendaftaran !== undefined) {
    sets.push('batas_pendaftaran = ?');
    vals.push(truncate(b.batasPendaftaran, 20));
  }
  if (b.keputusanStatus !== undefined && ['NONE', 'DISETUJUI', 'DITOLAK'].includes(b.keputusanStatus)) {
    if (
      req.user.role === 'admin_terbatas' &&
      b.keputusanStatus === 'DITOLAK' &&
      !hasAdminPerm(req.user, 'disposisi_surat')
    ) {
      return res.status(403).json({ error: 'Anda tidak memiliki hak akses untuk menolak surat.' });
    }
    sets.push('keputusan_status = ?', 'keputusan_oleh = ?', 'keputusan_tanggal = ?', 'keputusan_catatan = ?');
    vals.push(
      b.keputusanStatus,
      truncate(b.keputusanOleh, 100),
      truncate(b.keputusanTanggal, 40),
      truncate(b.keputusanCatatan, 500)
    );
  }

  const allowDirect =
    isAdminUser(req.user) || (req.user.role === 'pejabat' && isDispositionLeaderName(req.user.staffName));
  if (allowDirect && b.balasanAdminPesan !== undefined) {
    if (
      req.user.role === 'admin_terbatas' &&
      !hasAdminPerm(req.user, 'verifikasi_status') &&
      !hasAdminPerm(req.user, 'disposisi_surat')
    ) {
      return res
        .status(403)
        .json({ error: 'Anda tidak memiliki hak akses untuk membalas atau menyelesaikan surat.' });
    }
    sets.push('balasan_admin_oleh = ?', 'balasan_admin_pesan = ?', 'balasan_admin_tanggal = ?');
    vals.push(
      truncate(b.balasanAdminOleh, 100),
      truncate(b.balasanAdminPesan, 500),
      truncate(b.balasanAdminTanggal, 40)
    );
  }
  if (allowDirect && b.guruWa !== undefined) {
    sets.push('guru_wa = ?');
    vals.push(truncate(b.guruWa, 30));
  }
  if (allowDirect && b.guruWaSentAt !== undefined) {
    sets.push('guru_wa_sent_at = ?');
    vals.push(truncate(b.guruWaSentAt, 40));
  }
  if (allowDirect && b.shareToken !== undefined) {
    sets.push('share_token = ?');
    vals.push(truncate(b.shareToken, 64));
  }
  if (allowDirect && b.guruStatus !== undefined && VALID_GURU_STATUSES.includes(b.guruStatus)) {
    sets.push('guru_status = ?', 'guru_alasan = ?', 'guru_konfirmasi_at = ?');
    vals.push(b.guruStatus, truncate(b.guruAlasan, 500), truncate(b.guruKonfirmasiAt, 40));
  }
  if (b.lembarDisposisi !== undefined) {
    const clean = sanitizeLembarDisposisi(b.lembarDisposisi);
    if (clean) {
      sets.push('lembar_disposisi = ?');
      vals.push(JSON.stringify(clean));
    }
  }

  vals.push(id);
  try {
    await pool.query(`UPDATE incoming_letters SET ${sets.join(', ')} WHERE id = ?`, vals);
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'PATCH /letters/:id/tindak-lanjut', err);
  }
});

app.patch('/api/letters/:id/disposisi', requireDb, requireAuth, requireStaff, async (req, res) => {
  const id = req.params.id;
  if (!isValidId(id)) return res.status(400).json({ error: 'ID surat tidak valid.' });
  const canSave =
    hasAdminPerm(req.user, 'disposisi_surat') ||
    (req.user.role === 'pejabat' && isDispositionLeaderName(req.user.staffName));
  if (!canSave) {
    return res.status(403).json({ error: 'Anda tidak memiliki izin mengisi Lembar Disposisi.' });
  }
  const clean = sanitizeLembarDisposisi(req.body?.data);
  if (!clean) return res.status(400).json({ error: 'Data lembar disposisi tidak valid.' });

  try {
    if (Array.isArray(req.body?.riwayat)) {
      await pool.query(
        'UPDATE incoming_letters SET lembar_disposisi = ?, riwayat = ?, updated_at = ? WHERE id = ?',
        [JSON.stringify(clean), JSON.stringify(sanitizeRiwayat(req.body.riwayat)), Date.now(), id]
      );
    } else {
      await pool.query(
        'UPDATE incoming_letters SET lembar_disposisi = ?, updated_at = ? WHERE id = ?',
        [JSON.stringify(clean), Date.now(), id]
      );
    }
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'PATCH /letters/:id/disposisi', err);
  }
});

app.delete('/api/letters/:id', requireDb, requireAuth, async (req, res) => {
  if (!hasAdminPerm(req.user, 'hapus_data')) {
    return res.status(403).json({ error: 'Anda tidak memiliki hak akses hapus data.' });
  }
  const id = req.params.id;
  if (!isValidId(id)) return res.status(400).json({ error: 'ID surat tidak valid.' });
  try {
    await pool.query('DELETE FROM incoming_letters WHERE id = ?', [id]);
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'DELETE /letters/:id', err);
  }
});

// ==================== OUTGOING LETTER REQUESTS & LEGALISASI ====================
app.post('/api/requests', requireDb, async (req, res) => {
  const b = req.body || {};
  const id = isValidId(b.id) ? b.id : `req_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const jenis = truncate(String(b.jenis || '').trim(), 120);
  const nama = truncate(String(b.nama || '').trim(), 120);
  const kontak = truncate(String(b.kontak || '').trim(), 30);
  if (jenis.length < 2 || nama.length < 2 || kontak.length < 6) {
    return res.status(400).json({ error: 'Jenis layanan, nama pemohon, dan nomor kontak wajib diisi.' });
  }
  const buktiCheck = validateDataUrl(b.buktiData, { allowPdf: true, allowEmpty: true });
  if (!buktiCheck.ok) {
    return res.status(400).json({ error: buktiCheck.error });
  }

  const isLegalisasi = /legalisasi|legalisir/i.test(jenis);
  const serviceCode = b.serviceCode === 'LGL' || isLegalisasi ? 'LGL' : 'SRT';
  const initialStatus = isLegalisasi ? 'Menunggu Verifikasi' : 'Menunggu Diproses';
  const ts = typeof b.timestamp === 'number' && Number.isFinite(b.timestamp) ? b.timestamp : Date.now();
  const dateKey = getRegDateKey(new Date(ts));
  const now = Date.now();
  const tanggalPengajuan = truncate(b.tanggalPengajuan || getTanggalJamSekarangIndo(new Date(ts)), 40);
  const tanggalCetak = truncate(b.tanggalCetak || tanggalPengajuan, 40);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const kodeReg = await generateSequentialCode(conn, serviceCode, dateKey);

    await conn.query(
      `INSERT INTO letter_requests (
        id, kode_reg, no_urut, kode_klasifikasi, bulan_tahun, jenis, custom_template_id,
        nama, identitas, nama_ortu, kelas, tahun_ajaran, ttl, instansi, jenjang, jenis_ppl, prodi,
        no_kemenag, tgl_kemenag, siswa_rekomendasi, tgl_penelitian, lomba_hari_tanggal,
        lomba_jam_mulai, lomba_jam_selesai, izin_hari_tanggal, jam_keluar, jam_kembali,
        alamat, keperluan, kontak, bukti_name, bukti_type, bukti_data,
        jumlah_rangkap, mekanisme_pengambilan, tanggal_pengajuan, tanggal_cetak,
        timestamp, status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        kodeReg,
        truncate(b.noUrut, 12),
        truncate(b.kodeKlasifikasi, 30),
        truncate(b.bulanTahun, 12),
        jenis,
        truncate(b.customTemplateId, 128),
        nama,
        truncate(b.identitas, 60),
        truncate(b.namaOrtu, 120),
        truncate(b.kelas, 60),
        truncate(b.tahunAjaran, 20),
        truncate(b.ttl, 100),
        truncate(b.instansi, 160),
        truncate(b.jenjang, 20),
        truncate(b.jenisPpl, 30),
        truncate(b.prodi, 100),
        truncate(b.noKemenag, 100),
        truncate(b.tglKemenag, 60),
        truncate(b.siswaRekomendasi, 4000),
        truncate(b.tglPenelitian, 160),
        truncate(b.lombaHariTanggal, 160),
        truncate(b.lombaJamMulai, 40),
        truncate(b.lombaJamSelesai, 40),
        truncate(b.izinHariTanggal, 100),
        truncate(b.jamKeluar, 40),
        truncate(b.jamKembali, 40),
        truncate(b.alamat, 300),
        truncate(b.keperluan, 1000),
        kontak,
        truncate(b.buktiName, 180),
        truncate(b.buktiType, 100),
        buktiCheck.value,
        truncate(b.jumlahRangkap, 20),
        truncate(b.mekanismePengambilan, 80),
        tanggalPengajuan,
        tanggalCetak,
        ts,
        initialStatus,
        now,
        now,
      ]
    );

    const waLast4 = getWaLast4(kontak);
    if (waLast4) {
      const updatedLabel = getTanggalJamSekarangIndo(new Date(ts));
      const kategori = isLegalisasi ? 'LEGALISIR' : 'KELUAR';
      const tahap1Label = truncate(
        b.tahap1Label || `Pemohon telah mengajukan permohonan ${jenis.toLowerCase()}`,
        140
      );
      await conn.query(
        `INSERT INTO tracking_items (
          wa_last4, kode_reg, kategori, jenis, nama_initial, tujuan, status,
          tanggal_pengajuan, updated_label, catatan_publik, timestamp,
          tahap1_at, tahap2_at, tahap3_at, tahap4_at, tahap_riwayat,
          jumlah_rangkap, mekanisme_pengambilan, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 'Admin TU', ?, ?, ?, '', ?, ?, '', '', '', ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE updated_at = VALUES(updated_at)`,
        [
          waLast4,
          kodeReg,
          kategori,
          jenis,
          maskApplicantName(nama),
          initialStatus,
          tanggalPengajuan,
          updatedLabel,
          ts,
          updatedLabel,
          JSON.stringify([{ tahap: 1, label: tahap1Label, waktu: updatedLabel }]),
          truncate(b.jumlahRangkap, 20),
          truncate(b.mekanismePengambilan, 80),
          now,
          now,
        ]
      );
    }

    await conn.commit();
    return res.status(201).json({ kodeReg, id });
  } catch (err) {
    await conn.rollback();
    return sendDbError(res, 'POST /requests', err);
  } finally {
    conn.release();
  }
});

app.get('/api/requests', requireDb, requireAuth, async (req, res) => {
  const allowed =
    req.user.role === 'admin' ||
    hasAdminPerm(req.user, 'kelola_surat') ||
    hasAdminPerm(req.user, 'buat_cetak_surat') ||
    hasAdminPerm(req.user, 'penomoran_surat') ||
    hasAdminPerm(req.user, 'verifikasi_status') ||
    hasAdminPerm(req.user, 'hapus_data');
  if (!allowed) {
    return res.status(403).json({ error: 'Anda tidak memiliki akses ke daftar permohonan.' });
  }
  try {
    const [rows] = await pool.query('SELECT * FROM letter_requests ORDER BY timestamp DESC LIMIT 300');
    return res.json({ items: rows.map(mapRequestRow) });
  } catch (err) {
    return sendDbError(res, 'GET /requests', err);
  }
});

app.patch('/api/requests/:id/nomor', requireDb, requireAuth, async (req, res) => {
  if (!isAdminUser(req.user) && !hasAdminPerm(req.user, 'penomoran_surat')) {
    return res.status(403).json({ error: 'Anda tidak memiliki hak akses penomoran surat.' });
  }
  const id = req.params.id;
  if (!isValidId(id)) return res.status(400).json({ error: 'ID permohonan tidak valid.' });
  try {
    await pool.query(
      'UPDATE letter_requests SET no_urut = ?, kode_klasifikasi = ?, bulan_tahun = ?, updated_at = ? WHERE id = ?',
      [
        truncate(req.body?.noUrut, 12),
        truncate(req.body?.kodeKlasifikasi, 30),
        truncate(req.body?.bulanTahun, 12),
        Date.now(),
        id,
      ]
    );
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'PATCH /requests/:id/nomor', err);
  }
});

app.patch('/api/requests/:id/status', requireDb, requireAuth, async (req, res) => {
  if (!hasAdminPerm(req.user, 'verifikasi_status') && !hasAdminPerm(req.user, 'buat_cetak_surat')) {
    return res.status(403).json({ error: 'Anda tidak memiliki hak akses mengubah status.' });
  }
  const id = req.params.id;
  if (!isValidId(id)) return res.status(400).json({ error: 'ID permohonan tidak valid.' });
  const status = String(req.body?.status || '');
  if (!VALID_REQUEST_STATUSES.includes(status)) {
    return res.status(400).json({ error: 'Status layanan tidak valid.' });
  }

  const sets = ['status = ?', 'updated_at = ?'];
  const vals = [status, Date.now()];
  const proof = req.body?.proof;
  if (proof && typeof proof === 'object') {
    if (proof.buktiKirimData !== undefined) {
      const check = validateDataUrl(proof.buktiKirimData, { allowPdf: false, allowEmpty: true });
      if (!check.ok) return res.status(400).json({ error: check.error });
      sets.push('bukti_kirim_data = ?', 'bukti_kirim_name = ?', 'bukti_kirim_type = ?');
      vals.push(check.value, truncate(proof.buktiKirimName, 180), truncate(proof.buktiKirimType, 100));
    }
    if (proof.nomorResi !== undefined) {
      sets.push('nomor_resi = ?');
      vals.push(truncate(proof.nomorResi, 120));
    }
    if (proof.hasilSuratData !== undefined) {
      const check = validateDataUrl(proof.hasilSuratData, { allowPdf: true, allowEmpty: true });
      if (!check.ok) return res.status(400).json({ error: check.error });
      sets.push('hasil_surat_data = ?', 'hasil_surat_name = ?', 'hasil_surat_type = ?');
      vals.push(check.value, truncate(proof.hasilSuratName, 180), truncate(proof.hasilSuratType, 100));
    }
  }
  vals.push(id);
  try {
    await pool.query(`UPDATE letter_requests SET ${sets.join(', ')} WHERE id = ?`, vals);
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'PATCH /requests/:id/status', err);
  }
});

app.patch('/api/requests/:id/hasil', requireDb, requireAuth, async (req, res) => {
  if (!hasAdminPerm(req.user, 'verifikasi_status') && !hasAdminPerm(req.user, 'buat_cetak_surat')) {
    return res.status(403).json({ error: 'Anda tidak memiliki izin mengunggah hasil surat.' });
  }
  const id = req.params.id;
  if (!isValidId(id)) return res.status(400).json({ error: 'ID permohonan tidak valid.' });
  const check = validateDataUrl(req.body?.hasilSuratData, { allowPdf: true, allowEmpty: true });
  if (!check.ok) return res.status(400).json({ error: check.error });
  try {
    await pool.query(
      'UPDATE letter_requests SET hasil_surat_name = ?, hasil_surat_type = ?, hasil_surat_data = ?, updated_at = ? WHERE id = ?',
      [
        truncate(req.body?.hasilSuratName, 180),
        truncate(req.body?.hasilSuratType, 100),
        check.value,
        Date.now(),
        id,
      ]
    );
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'PATCH /requests/:id/hasil', err);
  }
});

app.delete('/api/requests/:id', requireDb, requireAuth, async (req, res) => {
  if (!hasAdminPerm(req.user, 'hapus_data')) {
    return res.status(403).json({ error: 'Anda tidak memiliki hak akses hapus data.' });
  }
  const id = req.params.id;
  if (!isValidId(id)) return res.status(400).json({ error: 'ID permohonan tidak valid.' });
  try {
    await pool.query('DELETE FROM letter_requests WHERE id = ?', [id]);
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'DELETE /requests/:id', err);
  }
});

// ==================== PUBLIC NON-PII TRACKING (BY 4-DIGIT WA) ====================
app.get('/api/tracking/:waLast4', requireDb, async (req, res) => {
  const waLast4 = String(req.params.waLast4 || '').replace(/\D/g, '');
  if (!isValidWaLast4(waLast4)) {
    return res.status(400).json({ error: 'Masukkan tepat 4 digit terakhir nomor WhatsApp.' });
  }
  try {
    const [rows] = await pool.query(
      'SELECT * FROM tracking_items WHERE wa_last4 = ? ORDER BY timestamp DESC LIMIT 20',
      [waLast4]
    );
    return res.json({ items: rows.map(mapTrackingRow) });
  } catch (err) {
    return sendDbError(res, 'GET /tracking/:waLast4', err);
  }
});

app.post('/api/tracking/sync', requireDb, requireAuth, requireStaff, async (req, res) => {
  const b = req.body || {};
  const waLast4 = getWaLast4(b.waPhone);
  const kodeReg = String(b.kodeReg || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (!isValidWaLast4(waLast4) || !isValidTrackingCode(kodeReg)) {
    return res.status(400).json({ error: 'Data pelacakan tidak valid.' });
  }
  const kategori = ['MASUK', 'KELUAR', 'LEGALISIR'].includes(b.kategori) ? b.kategori : 'KELUAR';
  const now = Date.now();
  const ts = typeof b.timestamp === 'number' && Number.isFinite(b.timestamp) ? b.timestamp : now;

  let buktiKirimData = undefined;
  if (b.buktiKirimData !== undefined) {
    const check = validateDataUrl(b.buktiKirimData, { allowPdf: false, allowEmpty: true });
    if (!check.ok) return res.status(400).json({ error: check.error });
    buktiKirimData = check.value;
  }
  let hasilSuratData = undefined;
  if (b.hasilSuratData !== undefined) {
    const check = validateDataUrl(b.hasilSuratData, { allowPdf: true, allowEmpty: true });
    if (!check.ok) return res.status(400).json({ error: check.error });
    hasilSuratData = check.value;
  }

  try {
    const [existingRows] = await pool.query(
      'SELECT * FROM tracking_items WHERE wa_last4 = ? AND kode_reg = ? LIMIT 1',
      [waLast4, kodeReg]
    );
    const existing = existingRows[0];
    const tahapRiwayat = Array.isArray(b.tahapRiwayat) ? b.tahapRiwayat.slice(-20) : (existing ? parseJsonSafe(existing.tahap_riwayat, []) : []);

    if (existing) {
      const sets = [
        'tujuan = ?', 'status = ?', 'updated_label = ?', 'catatan_publik = ?', 'timestamp = ?',
        'tahap1_at = ?', 'tahap2_at = ?', 'tahap3_at = ?', 'tahap4_at = ?', 'tahap_riwayat = ?', 'updated_at = ?',
      ];
      const vals = [
        truncate(b.tujuan, 100),
        truncate(b.status, 140),
        truncate(b.updatedLabel, 40),
        truncate(b.catatanPublik, 500),
        ts,
        truncate(b.tahap1At ?? existing.tahap1_at, 40),
        truncate(b.tahap2At ?? existing.tahap2_at, 40),
        truncate(b.tahap3At ?? existing.tahap3_at, 40),
        truncate(b.tahap4At ?? existing.tahap4_at, 40),
        JSON.stringify(tahapRiwayat),
        now,
      ];
      if (b.jumlahRangkap !== undefined) {
        sets.push('jumlah_rangkap = ?');
        vals.push(truncate(b.jumlahRangkap, 20));
      }
      if (b.mekanismePengambilan !== undefined) {
        sets.push('mekanisme_pengambilan = ?');
        vals.push(truncate(b.mekanismePengambilan, 80));
      }
      if (buktiKirimData !== undefined) {
        sets.push('bukti_kirim_data = ?', 'bukti_kirim_name = ?', 'bukti_kirim_type = ?');
        vals.push(buktiKirimData, truncate(b.buktiKirimName, 180), truncate(b.buktiKirimType, 100));
      }
      if (b.nomorResi !== undefined) {
        sets.push('nomor_resi = ?');
        vals.push(truncate(b.nomorResi, 120));
      }
      if (hasilSuratData !== undefined) {
        sets.push('hasil_surat_data = ?', 'hasil_surat_name = ?', 'hasil_surat_type = ?');
        vals.push(hasilSuratData, truncate(b.hasilSuratName, 180), truncate(b.hasilSuratType, 100));
      }
      vals.push(waLast4, kodeReg);
      await pool.query(`UPDATE tracking_items SET ${sets.join(', ')} WHERE wa_last4 = ? AND kode_reg = ?`, vals);
    } else {
      await pool.query(
        `INSERT INTO tracking_items (
          wa_last4, kode_reg, kategori, jenis, nama_initial, tujuan, status,
          tanggal_pengajuan, updated_label, catatan_publik, timestamp,
          tahap1_at, tahap2_at, tahap3_at, tahap4_at, tahap_riwayat,
          jumlah_rangkap, mekanisme_pengambilan,
          bukti_kirim_name, bukti_kirim_type, bukti_kirim_data, nomor_resi,
          hasil_surat_name, hasil_surat_type, hasil_surat_data, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          waLast4,
          kodeReg,
          kategori,
          truncate(b.jenis, 120),
          maskApplicantName(b.nama),
          truncate(b.tujuan, 100),
          truncate(b.status, 140),
          truncate(b.tanggalPengajuan, 40),
          truncate(b.updatedLabel, 40),
          truncate(b.catatanPublik, 500),
          ts,
          truncate(b.tahap1At, 40),
          truncate(b.tahap2At, 40),
          truncate(b.tahap3At, 40),
          truncate(b.tahap4At, 40),
          JSON.stringify(tahapRiwayat),
          truncate(b.jumlahRangkap, 20),
          truncate(b.mekanismePengambilan, 80),
          truncate(b.buktiKirimName, 180),
          truncate(b.buktiKirimType, 100),
          buktiKirimData ?? '',
          truncate(b.nomorResi, 120),
          truncate(b.hasilSuratName, 180),
          truncate(b.hasilSuratType, 100),
          hasilSuratData ?? '',
          now,
          now,
        ]
      );
    }
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'POST /tracking/sync', err);
  }
});

app.delete('/api/tracking/:waLast4/:kodeReg', requireDb, requireAuth, async (req, res) => {
  if (!hasAdminPerm(req.user, 'hapus_data')) {
    return res.status(403).json({ error: 'Anda tidak memiliki hak akses hapus data.' });
  }
  const waLast4 = String(req.params.waLast4 || '').replace(/\D/g, '');
  const kodeReg = String(req.params.kodeReg || '').toUpperCase();
  if (!isValidWaLast4(waLast4) || !isValidTrackingCode(kodeReg)) {
    return res.status(400).json({ error: 'Kode pelacakan tidak valid.' });
  }
  try {
    await pool.query('DELETE FROM tracking_items WHERE wa_last4 = ? AND kode_reg = ?', [waLast4, kodeReg]);
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'DELETE /tracking', err);
  }
});

// ==================== CUSTOM TEMPLATES ROUTES ====================
app.get('/api/templates', requireDb, async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM custom_templates ORDER BY nama ASC LIMIT 100');
    return res.json({ items: rows.map(mapTemplateRow) });
  } catch (err) {
    return sendDbError(res, 'GET /templates', err);
  }
});

app.put('/api/templates/:id', requireDb, requireAuth, blockReadOnlyAdmin, async (req, res) => {
  if (!hasAdminPerm(req.user, 'buat_cetak_surat')) {
    return res.status(403).json({ error: 'Anda tidak memiliki izin mengelola format surat.' });
  }
  const id = req.params.id;
  if (!isValidId(id)) return res.status(400).json({ error: 'ID template tidak valid.' });
  const b = req.body || {};
  const nama = truncate(b.nama, 120);
  const isi = truncate(b.isi, 8000);
  if (nama.length < 2 || isi.length < 10) {
    return res.status(400).json({ error: 'Nama format dan isi surat wajib diisi.' });
  }
  const now = Date.now();
  try {
    await pool.query(
      `INSERT INTO custom_templates (
        id, nama, judul, kode, lbl_nama, lbl_identitas, lbl_keperluan, lbl_waktu,
        use_identitas, use_kelas, use_tahun, use_ttl, use_alamat, use_instansi, use_keperluan, use_waktu,
        isi, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        nama = VALUES(nama), judul = VALUES(judul), kode = VALUES(kode),
        lbl_nama = VALUES(lbl_nama), lbl_identitas = VALUES(lbl_identitas),
        lbl_keperluan = VALUES(lbl_keperluan), lbl_waktu = VALUES(lbl_waktu),
        use_identitas = VALUES(use_identitas), use_kelas = VALUES(use_kelas),
        use_tahun = VALUES(use_tahun), use_ttl = VALUES(use_ttl),
        use_alamat = VALUES(use_alamat), use_instansi = VALUES(use_instansi),
        use_keperluan = VALUES(use_keperluan), use_waktu = VALUES(use_waktu),
        isi = VALUES(isi), updated_at = VALUES(updated_at)`,
      [
        id,
        nama,
        truncate(b.judul || nama.toUpperCase(), 140),
        truncate(b.kode || 'PP.00.6', 30),
        truncate(b.lblNama || 'Nama Lengkap', 80),
        truncate(b.lblIdentitas || 'NISN / NIM / NIP', 80),
        truncate(b.lblKeperluan || 'Keperluan / Keterangan', 80),
        truncate(b.lblWaktu || 'Hari / Tanggal Pelaksanaan', 80),
        b.useIdentitas ? 1 : 0,
        b.useKelas ? 1 : 0,
        b.useTahun ? 1 : 0,
        b.useTtl ? 1 : 0,
        b.useAlamat ? 1 : 0,
        b.useInstansi ? 1 : 0,
        b.useKeperluan ? 1 : 0,
        b.useWaktu ? 1 : 0,
        isi,
        now,
        now,
      ]
    );
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'PUT /templates/:id', err);
  }
});

app.delete('/api/templates/:id', requireDb, requireAuth, blockReadOnlyAdmin, async (req, res) => {
  if (!hasAdminPerm(req.user, 'hapus_data')) {
    return res.status(403).json({ error: 'Anda tidak memiliki hak akses hapus data.' });
  }
  const id = req.params.id;
  if (!isValidId(id)) return res.status(400).json({ error: 'ID template tidak valid.' });
  try {
    await pool.query('DELETE FROM custom_templates WHERE id = ?', [id]);
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'DELETE /templates/:id', err);
  }
});

// ==================== SETTINGS ROUTES (TTD & CUTI) ====================
app.get('/api/settings/ttd', requireDb, requireAuth, requireStaff, async (_req, res) => {
  try {
    const [rows] = await pool.query("SELECT payload FROM settings WHERE id = 'ttd_config' LIMIT 1");
    return res.json({ item: rows[0] ? parseJsonSafe(rows[0].payload, DEFAULT_TTD_CONFIG) : DEFAULT_TTD_CONFIG });
  } catch (err) {
    return sendDbError(res, 'GET /settings/ttd', err);
  }
});

app.put('/api/settings/ttd', requireDb, requireAuth, requireSuperAdmin, async (req, res) => {
  const b = req.body || {};
  const payload = {
    kepalaNama: truncate(b.kepalaNama, 120),
    kepalaNip: truncate(b.kepalaNip, 40),
    kepalaPangkat: truncate(b.kepalaPangkat, 80),
    kepalaJabatan: truncate(b.kepalaJabatan, 120),
    ttdKepala: truncate(b.ttdKepala, 100),
    ttdHumas: truncate(b.ttdHumas, 100),
    ttdKesiswaan: truncate(b.ttdKesiswaan, 100),
    ttdKurikulum: truncate(b.ttdKurikulum, 100),
    ttdSarpras: truncate(b.ttdSarpras, 100),
    humasNama: truncate(b.humasNama, 120),
    humasNip: truncate(b.humasNip, 40),
    humasPangkat: truncate(b.humasPangkat, 80),
    humasJabatan: truncate(b.humasJabatan, 120),
    kesiswaanNama: truncate(b.kesiswaanNama, 120),
    kesiswaanNip: truncate(b.kesiswaanNip, 40),
    kesiswaanPangkat: truncate(b.kesiswaanPangkat, 80),
    kesiswaanJabatan: truncate(b.kesiswaanJabatan, 120),
    kurikulumNama: truncate(b.kurikulumNama, 120),
    kurikulumNip: truncate(b.kurikulumNip, 40),
    kurikulumPangkat: truncate(b.kurikulumPangkat, 80),
    kurikulumJabatan: truncate(b.kurikulumJabatan, 120),
    sarprasNama: truncate(b.sarprasNama, 120),
    sarprasNip: truncate(b.sarprasNip, 40),
    sarprasPangkat: truncate(b.sarprasPangkat, 80),
    sarprasJabatan: truncate(b.sarprasJabatan, 120),
  };
  try {
    await pool.query(
      `INSERT INTO settings (id, payload, updated_at) VALUES ('ttd_config', ?, ?)
       ON DUPLICATE KEY UPDATE payload = VALUES(payload), updated_at = VALUES(updated_at)`,
      [JSON.stringify(payload), Date.now()]
    );
    return res.json({ item: payload });
  } catch (err) {
    return sendDbError(res, 'PUT /settings/ttd', err);
  }
});

app.get('/api/settings/cuti', requireDb, requireAuth, requireAdmin, async (_req, res) => {
  try {
    const [rows] = await pool.query("SELECT payload FROM settings WHERE id = 'cuti_config' LIMIT 1");
    return res.json({ item: rows[0] ? parseJsonSafe(rows[0].payload, null) : null });
  } catch (err) {
    return sendDbError(res, 'GET /settings/cuti', err);
  }
});

app.put('/api/settings/cuti', requireDb, requireAuth, requireSuperAdmin, async (req, res) => {
  const b = req.body || {};
  const payload = {
    atasanNama: truncate(b.atasanNama, 120),
    atasanNip: truncate(b.atasanNip, 40),
    pejabatJabatan: truncate(b.pejabatJabatan || 'KEPALA', 100),
    pejabatNama: truncate(b.pejabatNama, 120),
    pejabatNip: truncate(b.pejabatNip, 40),
  };
  try {
    await pool.query(
      `INSERT INTO settings (id, payload, updated_at) VALUES ('cuti_config', ?, ?)
       ON DUPLICATE KEY UPDATE payload = VALUES(payload), updated_at = VALUES(updated_at)`,
      [JSON.stringify(payload), Date.now()]
    );
    return res.json({ item: payload });
  } catch (err) {
    return sendDbError(res, 'PUT /settings/cuti', err);
  }
});

// ==================== LETTER SHARES (WHATSAPP GURU) ====================
app.get('/api/shares', requireDb, requireAuth, requireStaff, async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM letter_shares ORDER BY updated_at DESC LIMIT 200');
    const items = {};
    for (const row of rows) {
      items[row.token] = mapShareRow(row);
    }
    return res.json({ items });
  } catch (err) {
    return sendDbError(res, 'GET /shares', err);
  }
});

app.post('/api/shares/publish', requireDb, requireAuth, requireStaff, async (req, res) => {
  const canShare =
    hasAdminPerm(req.user, 'disposisi_surat') ||
    (req.user.role === 'pejabat' && isDispositionLeaderName(req.user.staffName));
  if (!canShare) {
    return res.status(403).json({ error: 'Anda tidak memiliki izin meneruskan tautan surat.' });
  }
  const b = req.body || {};
  const token = truncate(String(b.token || '').trim(), 64);
  if (!isValidShareToken(token)) {
    return res.status(400).json({ error: 'Token tautan tidak valid.' });
  }
  const letterId = truncate(String(b.letterId || '').trim(), 128);
  if (!isValidId(letterId)) {
    return res.status(400).json({ error: 'ID surat tidak valid.' });
  }
  const now = Date.now();
  try {
    const [letterRows] = await pool.query('SELECT file_data, file_name, file_type FROM incoming_letters WHERE id = ? LIMIT 1', [letterId]);
    const fileData = letterRows[0]?.file_data || '';
    const fileName = truncate(b.fileName || letterRows[0]?.file_name || '', 180);
    const fileType = truncate(b.fileType || letterRows[0]?.file_type || '', 100);

    await pool.query(
      `INSERT INTO letter_shares (
        token, letter_id, no_surat, nomor_madrasah, no_surat_asli, tanggal,
        pengirim, instansi, kontak, perihal, kategori_surat, kategori_surat_lainnya,
        bidang_lomba, bidang_lomba_lainnya, tingkat_lomba, batas_pendaftaran,
        tujuan, disposisi_oleh, disposisi_catatan, disposisi_waktu,
        guru_wa, guru_wa_sent_at, file_name, file_type, file_data,
        guru_status, guru_alasan, guru_konfirmasi_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', '', ?, ?)
      ON DUPLICATE KEY UPDATE
        no_surat = VALUES(no_surat), nomor_madrasah = VALUES(nomor_madrasah),
        no_surat_asli = VALUES(no_surat_asli), tanggal = VALUES(tanggal),
        pengirim = VALUES(pengirim), instansi = VALUES(instansi), kontak = VALUES(kontak),
        perihal = VALUES(perihal), tujuan = VALUES(tujuan),
        disposisi_oleh = VALUES(disposisi_oleh), disposisi_catatan = VALUES(disposisi_catatan),
        disposisi_waktu = VALUES(disposisi_waktu), guru_wa = VALUES(guru_wa),
        guru_wa_sent_at = VALUES(guru_wa_sent_at), file_name = VALUES(file_name),
        file_type = VALUES(file_type), file_data = VALUES(file_data), updated_at = VALUES(updated_at)`,
      [
        token, letterId,
        truncate(b.noSurat, 64), truncate(b.nomorMadrasah, 64), truncate(b.noSuratAsli, 120),
        truncate(b.tanggal, 40), truncate(b.pengirim, 120), truncate(b.instansi, 160),
        truncate(b.kontak, 30), truncate(b.perihal, 600),
        truncate(b.kategoriSurat, 80), truncate(b.kategoriSuratLainnya, 150),
        truncate(b.bidangLomba, 80), truncate(b.bidangLombaLainnya, 150),
        truncate(b.tingkatLomba, 40), truncate(b.batasPendaftaran, 20),
        truncate(b.tujuan, 100), truncate(b.disposisiOleh, 120),
        truncate(b.disposisiCatatan, 500), truncate(b.disposisiWaktu, 40),
        truncate(b.guruWa, 30), truncate(b.guruWaSentAt, 40),
        fileName, fileType, fileData, now, now,
      ]
    );
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'POST /shares/publish', err);
  }
});

app.get('/api/shares/:token', requireDb, async (req, res) => {
  const token = String(req.params.token || '').trim();
  if (!isValidShareToken(token)) return res.status(404).json({ error: 'Tautan tidak ditemukan.' });
  try {
    const [rows] = await pool.query('SELECT * FROM letter_shares WHERE token = ? LIMIT 1', [token]);
    return res.json({ item: rows[0] ? mapShareRow(rows[0]) : null });
  } catch (err) {
    return sendDbError(res, 'GET /shares/:token', err);
  }
});

app.get('/api/shares/:token/file', requireDb, async (req, res) => {
  const token = String(req.params.token || '').trim();
  if (!isValidShareToken(token)) return res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
  try {
    const [rows] = await pool.query(
      'SELECT token, letter_id, file_name, file_type, file_data, created_at, updated_at FROM letter_shares WHERE token = ? LIMIT 1',
      [token]
    );
    if (!rows[0]) return res.json({ item: null });
    const r = rows[0];
    return res.json({
      item: {
        token: r.token,
        letterId: r.letter_id,
        fileName: r.file_name || '',
        fileType: r.file_type || '',
        fileData: r.file_data || '',
        createdAt: Number(r.created_at || 0),
        updatedAt: Number(r.updated_at || 0),
      },
    });
  } catch (err) {
    return sendDbError(res, 'GET /shares/:token/file', err);
  }
});

app.patch('/api/shares/:token/confirm', requireDb, async (req, res) => {
  const token = String(req.params.token || '').trim();
  if (!isValidShareToken(token)) return res.status(404).json({ error: 'Tautan tidak ditemukan.' });
  const guruStatus = String(req.body?.guruStatus || '');
  const guruAlasan = truncate(req.body?.guruAlasan, 500);
  const guruKonfirmasiAt = truncate(req.body?.guruKonfirmasiAt || getTanggalJamSekarangIndo(), 40);
  if (!VALID_GURU_STATUSES.includes(guruStatus) || !guruStatus) {
    return res.status(400).json({ error: 'Status konfirmasi tidak valid.' });
  }
  if (guruStatus === 'Tidak Dapat Mengikuti' && guruAlasan.trim().length < 2) {
    return res.status(400).json({ error: 'Mohon isi alasan apabila tidak dapat mengikuti.' });
  }
  try {
    await pool.query(
      'UPDATE letter_shares SET guru_status = ?, guru_alasan = ?, guru_konfirmasi_at = ?, updated_at = ? WHERE token = ?',
      [guruStatus, guruAlasan, guruKonfirmasiAt, Date.now(), token]
    );
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'PATCH /shares/:token/confirm', err);
  }
});

// ==================== PMBM / PPDB ROUTES ====================
app.get('/api/pmbm/config', requireDb, async (_req, res) => {
  try {
    const [rows] = await pool.query("SELECT * FROM pmbm_config WHERE id = 'main' LIMIT 1");
    return res.json({ item: mapPmbmConfigRow(rows[0]) });
  } catch (err) {
    return sendDbError(res, 'GET /pmbm/config', err);
  }
});

app.put('/api/pmbm/config', requireDb, requireAuth, blockReadOnlyAdmin, async (req, res) => {
  if (req.user.role !== 'admin' && !hasAdminPerm(req.user, 'kelola_surat')) {
    return res.status(403).json({ error: 'Anda tidak memiliki izin mengelola PMBM.' });
  }
  const title = truncate(String(req.body?.title || '').trim(), 120);
  const buttonLabel = truncate(String(req.body?.buttonLabel || '').trim(), 60);
  const description = truncate(String(req.body?.description || '').trim(), 1500);
  const registrationUrl = normalizeSafeHttpUrl(req.body?.registrationUrl);
  const isOpen = Boolean(req.body?.isOpen);
  if (title.length < 2 || buttonLabel.length < 2) {
    return res.status(400).json({ error: 'Judul dan label tombol PMBM minimal 2 karakter.' });
  }
  const now = Date.now();
  try {
    await pool.query(
      `INSERT INTO pmbm_config (id, title, description, button_label, registration_url, is_open, updated_at)
       VALUES ('main', ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
       title = VALUES(title), description = VALUES(description), button_label = VALUES(button_label),
       registration_url = VALUES(registration_url), is_open = VALUES(is_open), updated_at = VALUES(updated_at)`,
      [title, description, buttonLabel, registrationUrl, isOpen ? 1 : 0, now]
    );
    return res.json({
      item: { id: 'main', title, description, buttonLabel, registrationUrl, isOpen, updatedAt: now },
    });
  } catch (err) {
    return sendDbError(res, 'PUT /pmbm/config', err);
  }
});

app.get('/api/pmbm/posters', requireDb, async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM pmbm_posters ORDER BY order_index ASC LIMIT 30');
    return res.json({ items: rows.map(mapPmbmPosterRow) });
  } catch (err) {
    return sendDbError(res, 'GET /pmbm/posters', err);
  }
});

app.post('/api/pmbm/posters', requireDb, requireAuth, blockReadOnlyAdmin, async (req, res) => {
  if (req.user.role !== 'admin' && !hasAdminPerm(req.user, 'kelola_surat')) {
    return res.status(403).json({ error: 'Anda tidak memiliki izin mengelola poster PMBM.' });
  }
  const b = req.body || {};
  const id = isValidId(b.id) ? b.id : `pmbm_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const fileCheck = validateDataUrl(b.fileData, { allowPdf: true, allowEmpty: false });
  if (!fileCheck.ok) return res.status(400).json({ error: fileCheck.error });
  const now = Date.now();
  try {
    await pool.query(
      `INSERT INTO pmbm_posters (id, title, file_name, file_type, file_data, order_index, uploaded_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        truncate(b.title, 120),
        truncate(b.fileName || 'poster-pmbm', 180),
        truncate(b.fileType || 'image/jpeg', 100),
        fileCheck.value,
        Math.max(0, Math.min(10000, Math.floor(Number(b.orderIndex || 0)))),
        truncate(b.uploadedBy || req.user.staffName || 'Admin PTSP', 120),
        now,
        now,
      ]
    );
    return res.status(201).json({ id });
  } catch (err) {
    return sendDbError(res, 'POST /pmbm/posters', err);
  }
});

app.patch('/api/pmbm/posters/:id', requireDb, requireAuth, blockReadOnlyAdmin, async (req, res) => {
  if (req.user.role !== 'admin' && !hasAdminPerm(req.user, 'kelola_surat')) {
    return res.status(403).json({ error: 'Anda tidak memiliki izin mengelola poster PMBM.' });
  }
  const id = req.params.id;
  if (!isValidId(id)) return res.status(400).json({ error: 'ID poster tidak valid.' });
  const sets = ['updated_at = ?'];
  const vals = [Date.now()];
  if (req.body?.title !== undefined) {
    sets.push('title = ?');
    vals.push(truncate(req.body.title, 120));
  }
  if (req.body?.orderIndex !== undefined) {
    sets.push('order_index = ?');
    vals.push(Math.max(0, Math.min(10000, Math.floor(Number(req.body.orderIndex || 0)))));
  }
  vals.push(id);
  try {
    await pool.query(`UPDATE pmbm_posters SET ${sets.join(', ')} WHERE id = ?`, vals);
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'PATCH /pmbm/posters/:id', err);
  }
});

app.post('/api/pmbm/posters/swap', requireDb, requireAuth, blockReadOnlyAdmin, async (req, res) => {
  if (req.user.role !== 'admin' && !hasAdminPerm(req.user, 'kelola_surat')) {
    return res.status(403).json({ error: 'Anda tidak memiliki izin mengelola poster PMBM.' });
  }
  const a = req.body?.a;
  const b = req.body?.b;
  if (!a || !b || !isValidId(a.id) || !isValidId(b.id)) {
    return res.status(400).json({ error: 'Data urutan poster tidak valid.' });
  }
  const idxA = Math.max(0, Math.min(10000, Math.floor(Number(b.orderIndex || 0))));
  const idxB = Math.max(0, Math.min(10000, Math.floor(Number(a.orderIndex || 0))));
  const now = Date.now();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('UPDATE pmbm_posters SET order_index = ?, updated_at = ? WHERE id = ?', [
      idxA === idxB ? idxA + 1 : idxA, now, a.id,
    ]);
    await conn.query('UPDATE pmbm_posters SET order_index = ?, updated_at = ? WHERE id = ?', [
      idxB, now, b.id,
    ]);
    await conn.commit();
    return res.json({ ok: true });
  } catch (err) {
    await conn.rollback();
    return sendDbError(res, 'POST /pmbm/posters/swap', err);
  } finally {
    conn.release();
  }
});

app.delete('/api/pmbm/posters/:id', requireDb, requireAuth, blockReadOnlyAdmin, async (req, res) => {
  if (req.user.role !== 'admin' && !hasAdminPerm(req.user, 'kelola_surat') && !hasAdminPerm(req.user, 'hapus_data')) {
    return res.status(403).json({ error: 'Anda tidak memiliki izin menghapus poster PMBM.' });
  }
  const id = req.params.id;
  if (!isValidId(id)) return res.status(400).json({ error: 'ID poster tidak valid.' });
  try {
    await pool.query('DELETE FROM pmbm_posters WHERE id = ?', [id]);
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'DELETE /pmbm/posters/:id', err);
  }
});

// ==================== PORTAL VISIT COUNTER (ADMIN-ONLY READ) ====================
function getMakassarDayKey(ms = Date.now()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Makassar',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ms));
}

app.post('/api/visits', requireDb, async (_req, res) => {
  try {
    const now = Date.now();
    const dayKey = getMakassarDayKey(now);
    await pool.query(
      `INSERT INTO visit_stats (id, count, updated_at)
       VALUES ('main', 1, ?)
       ON DUPLICATE KEY UPDATE count = count + 1, updated_at = VALUES(updated_at)`,
      [now]
    );
    await pool.query(
      `INSERT INTO visit_daily (day_key, count, updated_at)
       VALUES (?, 1, ?)
       ON DUPLICATE KEY UPDATE count = count + 1, updated_at = VALUES(updated_at)`,
      [dayKey, now]
    );
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'POST /visits', err);
  }
});

app.get('/api/visits', requireDb, requireAuth, requireAdmin, async (_req, res) => {
  try {
    const cutoffKey = getMakassarDayKey(Date.now() - 185 * 86400000);
    const [totalRows] = await pool.query("SELECT count FROM visit_stats WHERE id = 'main' LIMIT 1");
    const [dailyRows] = await pool.query(
      'SELECT day_key, count FROM visit_daily WHERE day_key >= ? ORDER BY day_key ASC',
      [cutoffKey]
    );
    const daily = Array.isArray(dailyRows)
      ? dailyRows.map((r) => ({
          date: String(r.day_key || ''),
          count: Number(r.count || 0),
        }))
      : [];
    return res.json({ count: Number(totalRows[0]?.count || 0), daily });
  } catch (err) {
    return sendDbError(res, 'GET /visits', err);
  }
});

// ==================== SERTIFIKAT AKREDITASI MADRASAH ====================
function sanitizePdfDownloadName(raw, fallback) {
  const base = path.basename(String(raw || fallback || 'Sertifikat_Akreditasi.pdf'))
    .replace(/[\r\n"\\/:*?<>|]/g, '_')
    .trim();
  if (!base) return fallback;
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
}

function getDefaultAkreditasiDoc(id) {
  return DEFAULT_AKREDITASI_DOCS.find((d) => d.id === id) || null;
}

function validateAkreditasiPdf(raw) {
  const str = String(raw || '');
  if (!str) return { ok: false, error: 'File PDF sertifikat wajib dipilih.' };
  if (str.length > MAX_AKREDITASI_DATA_URL_CHARS) {
    return { ok: false, error: 'Ukuran file PDF melebihi batas maksimal 3 MB.' };
  }
  if (!/^data:application\/pdf;base64,[A-Za-z0-9+/=\s]+$/.test(str)) {
    return { ok: false, error: 'Format file sertifikat akreditasi harus PDF.' };
  }
  const base64Part = str.split(',')[1] || '';
  const estimatedBytes = Math.floor((base64Part.replace(/\s/g, '').length * 3) / 4);
  if (estimatedBytes > MAX_AKREDITASI_BYTES + 4096) {
    return { ok: false, error: 'Ukuran file PDF melebihi batas maksimal 3 MB.' };
  }
  return { ok: true, value: str };
}

app.get('/api/akreditasi', requireDb, async (_req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, title, subtitle, file_name, uploaded_by, updated_at,
              (file_data IS NOT NULL AND file_data <> '') AS has_custom_file
       FROM akreditasi_files`
    );
    const byId = new Map(rows.map((r) => [r.id, r]));
    const items = DEFAULT_AKREDITASI_DOCS.map((def) => {
      const row = byId.get(def.id);
      const isCustom = Boolean(row && row.has_custom_file);
      return {
        id: def.id,
        title: (row && row.title) || def.title,
        subtitle: row && row.subtitle !== undefined && row.subtitle !== '' ? row.subtitle : def.subtitle,
        fileName: sanitizePdfDownloadName((row && row.file_name) || def.fileName, def.fileName),
        defaultUrl: def.defaultUrl,
        downloadUrl: isCustom ? `/api/akreditasi/${def.id}/download` : def.defaultUrl,
        isCustom,
        uploadedBy: isCustom ? String(row.uploaded_by || 'Admin PTSP') : 'Bawaan Sistem',
        updatedAt: row ? Number(row.updated_at || 0) : 0,
      };
    });
    return res.json({ items });
  } catch (err) {
    return sendDbError(res, 'GET /akreditasi', err);
  }
});

app.get('/api/akreditasi/:id/download', requireDb, async (req, res) => {
  try {
    const def = getDefaultAkreditasiDoc(req.params.id);
    if (!def) return res.status(404).json({ error: 'Dokumen akreditasi tidak ditemukan.' });

    const [rows] = await pool.query(
      'SELECT file_name, file_data FROM akreditasi_files WHERE id = ? LIMIT 1',
      [def.id]
    );
    const row = rows[0];
    const safeName = sanitizePdfDownloadName((row && row.file_name) || def.fileName, def.fileName);
    const inline = req.query.inline === '1';

    if (row && row.file_data && String(row.file_data).startsWith('data:application/pdf;base64,')) {
      const base64Body = String(row.file_data).split(',')[1] || '';
      const buffer = Buffer.from(base64Body, 'base64');
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader(
        'Content-Disposition',
        `${inline ? 'inline' : 'attachment'}; filename="${safeName}"`
      );
      res.setHeader('Cache-Control', 'no-store');
      return res.send(buffer);
    }

    const relAsset = def.defaultUrl.replace(/^\/+/, '');
    const candidates = [path.join(distDir, relAsset), path.join(__dirname, 'public', relAsset)];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader(
          'Content-Disposition',
          `${inline ? 'inline' : 'attachment'}; filename="${safeName}"`
        );
        return res.sendFile(candidate);
      }
    }
    return res.status(404).json({ error: 'File sertifikat akreditasi bawaan tidak ditemukan.' });
  } catch (err) {
    return sendDbError(res, 'GET /akreditasi/:id/download', err);
  }
});

app.put('/api/akreditasi/:id', requireDb, requireAuth, requireAdmin, blockReadOnlyAdmin, async (req, res) => {
  try {
    const def = getDefaultAkreditasiDoc(req.params.id);
    if (!def) return res.status(404).json({ error: 'Slot sertifikat akreditasi tidak valid.' });

    const title = truncate(String(req.body?.title || def.title).trim(), 160) || def.title;
    const subtitle = truncate(String(req.body?.subtitle ?? def.subtitle).trim(), 240);
    const fileName = sanitizePdfDownloadName(req.body?.fileName || def.fileName, def.fileName);
    const rawFileData = String(req.body?.fileData || '');
    const now = Date.now();
    const uploadedBy = truncate(req.user?.name || req.user?.email || 'Admin PTSP', 120);

    if (rawFileData) {
      const check = validateAkreditasiPdf(rawFileData);
      if (!check.ok) return res.status(400).json({ error: check.error });
      await pool.query(
        `INSERT INTO akreditasi_files (id, title, subtitle, file_name, file_type, file_data, uploaded_by, updated_at)
         VALUES (?, ?, ?, ?, 'application/pdf', ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           title = VALUES(title),
           subtitle = VALUES(subtitle),
           file_name = VALUES(file_name),
           file_type = 'application/pdf',
           file_data = VALUES(file_data),
           uploaded_by = VALUES(uploaded_by),
           updated_at = VALUES(updated_at)`,
        [def.id, title, subtitle, fileName, check.value, uploadedBy, now]
      );
    } else {
      const [existing] = await pool.query(
        'SELECT file_data FROM akreditasi_files WHERE id = ? LIMIT 1',
        [def.id]
      );
      if (!existing.length) {
        return res.status(400).json({ error: 'Pilih file PDF baru untuk mengganti sertifikat.' });
      }
      await pool.query(
        'UPDATE akreditasi_files SET title = ?, subtitle = ?, uploaded_by = ?, updated_at = ? WHERE id = ?',
        [title, subtitle, uploadedBy, now, def.id]
      );
    }

    return res.json({
      ok: true,
      item: {
        id: def.id,
        title,
        subtitle,
        fileName,
        defaultUrl: def.defaultUrl,
        downloadUrl: `/api/akreditasi/${def.id}/download`,
        isCustom: true,
        uploadedBy,
        updatedAt: now,
      },
    });
  } catch (err) {
    return sendDbError(res, 'PUT /akreditasi/:id', err);
  }
});

app.delete('/api/akreditasi/:id', requireDb, requireAuth, requireAdmin, blockReadOnlyAdmin, async (req, res) => {
  try {
    const def = getDefaultAkreditasiDoc(req.params.id);
    if (!def) return res.status(404).json({ error: 'Slot sertifikat akreditasi tidak valid.' });
    await pool.query('DELETE FROM akreditasi_files WHERE id = ?', [def.id]);
    return res.json({ ok: true });
  } catch (err) {
    return sendDbError(res, 'DELETE /akreditasi/:id', err);
  }
});

// Catch unknown /api/* routes with clean JSON 404
app.use('/api', (_req, res) => {
  return res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
});

// ==================== STATIC VITE DIST SERVING ====================
app.use(express.static(distDir));

app.get('*', (_req, res) => {
  if (!fs.existsSync(indexHtml)) {
    return res
      .status(503)
      .type('text/plain')
      .send('Build belum tersedia. Jalankan "npm run build" terlebih dahulu.');
  }
  return res.sendFile(indexHtml);
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`E-PTSP MAN 2 Kota Makassar berjalan di port ${PORT}`);
  void initDatabase();
});
