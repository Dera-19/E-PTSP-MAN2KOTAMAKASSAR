import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTemplatePlaceholders,
  buildAktifSiswaContentData,
  buildLetterBodyContent,
  buildPenelitianContentData,
  buildTrackingKey,
  composeHariTanggalRange,
  computeNextTrackingStages,
  emailToStaffId,
  formatCompactTrackingTime,
  formatNomorSuratLengkap,
  formatTrackingTimestamp,
  formatWhatsAppUrl,
  generatePublicRegCode,
  getDefaultKodeForJenis,
  getKodeKategoriPrefix,
  getNextReqUrut,
  getSignatoryInfo,
  getStatusRekapanSuratMasuk,
  getTanggalJamSekarangIndo,
  getTrackingStageNumber,
  getWaLast4,
  isSuratForPejabat,
  maskApplicantName,
  normalizeTrackingCode,
  parsePPLStudentsList,
  parseRekomendasiStudentsList,
} from './letterLogic';
import { DEFAULT_TTD_CONFIG, IncomingLetter, LetterRequest } from '../types';

const baseLetter: IncomingLetter = {
  id: 'SM-1',
  noSurat: 'REG-261225-AB12',
  noSuratAsli: 'B-10/Kk.21/2026',
  tanggal: '25 Desember 2026',
  timestamp: 1000,
  pengirim: 'Kemenag Kota Makassar',
  kontak: '081234567890',
  perihal: 'Undangan Rapat',
  fileName: 'surat.pdf',
  fileType: 'application/pdf',
  fileData: '',
  tujuan: 'Admin TU',
  status: 'Menunggu Verifikasi',
  keputusanStatus: 'NONE',
  keputusanOleh: '',
  keputusanTanggal: '',
  keputusanCatatan: '',
  balasanAdminOleh: '',
  balasanAdminPesan: '',
  balasanAdminTanggal: '',
  riwayat: [],
};

const baseRequest: LetterRequest = {
  id: 'RQ-1',
  kodeReg: 'REQ-261225-CD34',
  noUrut: '007',
  kodeKlasifikasi: 'PP.00.6',
  bulanTahun: '12/2026',
  jenis: 'Surat Keterangan Aktif Siswa',
  customTemplateId: '',
  nama: 'Ahmad Fauzan',
  identitas: '0081234567',
  namaOrtu: 'H. Abdullah',
  kelas: 'XII IPA 1',
  tahunAjaran: '2025/2026',
  ttl: 'Makassar, 12 Mei 2008',
  instansi: '',
  jenjang: 'S1',
  jenisPpl: 'PPL I',
  prodi: '',
  noKemenag: 'Nomor: B-45/Kanwil/2026',
  tglKemenag: 'Tanggal 10 Desember 2026',
  siswaRekomendasi: '',
  tglPenelitian: 'Senin s.d. Rabu, 12 Desember 2026 s.d. 14 Desember 2026',
  lombaHariTanggal: '',
  lombaJamMulai: '',
  lombaJamSelesai: '',
  izinHariTanggal: '',
  jamKeluar: '',
  jamKembali: '',
  alamat: 'Jl. Sultan Alauddin',
  keperluan: 'Pendaftaran Beasiswa.',
  kontak: '085111032276',
  buktiName: '',
  buktiType: '',
  buktiData: '',
  tanggalPengajuan: '25 Desember 2026',
  tanggalCetak: '25 Desember 2026',
  timestamp: 1000,
  status: 'Menunggu Diproses',
};

test('emailToStaffId sanitizes uppercase and punctuation deterministically', () => {
  assert.equal(emailToStaffId('Satrul@M2M.my.id'), 'satrul_m2m_my_id');
  assert.equal(emailToStaffId('  wakamad.humas@man2.sch.id '), 'wakamad_humas_man2_sch_id');
});

test('composeHariTanggalRange formats single day and multi-day ranges in Indonesian', () => {
  assert.equal(composeHariTanggalRange('2026-12-25', 'AUTO', '', 'AUTO'), 'Jumat, 25 Desember 2026');
  assert.equal(
    composeHariTanggalRange('2026-12-25', 'AUTO', '2026-12-27', 'AUTO'),
    'Jumat s.d. Minggu, 25 Desember 2026 s.d. 27 Desember 2026'
  );
  assert.equal(composeHariTanggalRange('2026-12-25', 'Senin', '', 'AUTO'), 'Senin, 25 Desember 2026');
});

test('formatWhatsAppUrl normalizes Indonesian local numbers', () => {
  assert.equal(formatWhatsAppUrl('0851-1103-2276'), 'https://wa.me/6285111032276');
  assert.equal(
    formatWhatsAppUrl('08123456789', 'Halo Admin'),
    'https://wa.me/628123456789?text=Halo%20Admin'
  );
  assert.equal(formatWhatsAppUrl(''), '#');
});

test('numbering helpers format official codes accurately', () => {
  assert.equal(generatePublicRegCode('REG', new Date(2026, 11, 25), 'ab12'), 'REG-261225-AB12');
  assert.equal(formatNomorSuratLengkap({ noUrut: '5', kodeKlasifikasi: 'HM.00', bulanTahun: '12/2026' }), 'B-005/Ma.21.12.02/HM.00/12/2026');
  assert.equal(getKodeKategoriPrefix('TL.001'), 'TL');
  assert.equal(getKodeKategoriPrefix('UNKNOWN.1'), 'PP');
  assert.equal(getDefaultKodeForJenis('Surat Keterangan Telah Melakukan PPL'), 'TL.001');
  assert.equal(getNextReqUrut([{ noUrut: '003' }, { noUrut: '012' }, { noUrut: '008' }]), '013');
  assert.equal(generatePublicRegCode('LGL', new Date(2026, 11, 25), 'zz99'), 'LGL-261225-ZZ99');
});

test('tracking helpers derive deterministic lookup keys and mask applicant names', () => {
  assert.equal(getWaLast4('0851-1103-2276'), '2276');
  assert.equal(getWaLast4('123'), '');
  assert.equal(normalizeTrackingCode(' lgl-261225-cd34 '), 'LGL-261225-CD34');
  assert.equal(normalizeTrackingCode('a'), '');
  assert.equal(buildTrackingKey(' req-261225-ab12 ', '0812-3456-7890'), 'REQ-261225-AB12__7890');
  assert.equal(buildTrackingKey('LGL-261225-CD34', '9988'), 'LGL-261225-CD34__9988');
  assert.equal(buildTrackingKey('A', '9988'), '');
  assert.equal(buildTrackingKey('REG-261225-AB12', '88'), '');
  assert.equal(maskApplicantName('Ahmad Fauzan Pratama'), 'A*** F*** P***');
  assert.equal(maskApplicantName('A'), 'A*');
  assert.equal(maskApplicantName('   '), 'P***');
});

test('tracking timestamp helpers attach WITA clock and stay within 40-char rule limit', () => {
  // 2026-12-26T11:18:00Z === 2026-12-26 19.18 WITA (UTC+8)
  const utcDate = new Date('2026-12-26T11:18:00Z');
  const formatted = getTanggalJamSekarangIndo(utcDate, 'Asia/Makassar');
  assert.equal(formatted, '26 Desember 2026, 19.18 WITA');
  assert.ok(formatted.length <= 40);

  // Preserves labels that already include time
  assert.equal(
    formatTrackingTimestamp('26 Desember 2026, 08.45 WITA', utcDate.getTime()),
    '26 Desember 2026, 08.45 WITA'
  );
  // Attaches time from timestamp for legacy date-only labels
  assert.equal(
    formatTrackingTimestamp('26 Desember 2026', utcDate.getTime()),
    '26 Desember 2026, 19.18 WITA'
  );
  // Supports Firestore Timestamp-like objects with toDate()
  assert.equal(
    formatTrackingTimestamp('26 Desember 2026', { toDate: () => utcDate }),
    '26 Desember 2026, 19.18 WITA'
  );
  // Compact formatter for 3-column stage cards
  assert.deepEqual(formatCompactTrackingTime('26 Desember 2026, 19.18 WITA'), {
    datePart: '26 Des 2026',
    timePart: '19.18 WITA',
  });
});

test('computeNextTrackingStages records and preserves each stage timestamp sequentially', () => {
  assert.equal(getTrackingStageNumber('Menunggu Verifikasi'), 1);
  assert.equal(getTrackingStageNumber('Diteruskan ke Kamad'), 2);
  assert.equal(getTrackingStageNumber('Selesai / Sudah Dicetak'), 3);
  assert.equal(getTrackingStageNumber('Ditolak oleh Kamad'), 3);

  const s1 = {
    tahap1At: '26 Desember 2026, 09.00 WITA',
    tahap2At: '',
    tahap3At: '',
    tahapRiwayat: [{ tahap: 1 as const, label: 'Menunggu Verifikasi', waktu: '26 Desember 2026, 09.00 WITA' }],
  };

  const s2 = computeNextTrackingStages({
    existing: s1,
    status: 'Diteruskan ke Kamad',
    waktu: '26 Desember 2026, 10.15 WITA',
  });
  assert.equal(s2.tahap1At, '26 Desember 2026, 09.00 WITA');
  assert.equal(s2.tahap2At, '26 Desember 2026, 10.15 WITA');
  assert.equal(s2.tahap3At, '');
  assert.equal(s2.tahapRiwayat.length, 2);

  // Subsequent stage 2 disposition preserves stage 2 entry time while logging the new timestamp
  const s2b = computeNextTrackingStages({
    existing: s2,
    status: 'Disetujui & Diteruskan ke Wakamad Humas',
    waktu: '26 Desember 2026, 11.30 WITA',
  });
  assert.equal(s2b.tahap1At, '26 Desember 2026, 09.00 WITA');
  assert.equal(s2b.tahap2At, '26 Desember 2026, 10.15 WITA');
  assert.equal(s2b.tahap3At, '');
  assert.equal(s2b.tahapRiwayat.length, 3);
  assert.equal(s2b.tahapRiwayat[2].waktu, '26 Desember 2026, 11.30 WITA');

  // Stage 3 completion preserves stages 1 & 2 and records stage 3 timestamp
  const s3 = computeNextTrackingStages({
    existing: s2b,
    status: 'Selesai',
    waktu: '26 Desember 2026, 14.05 WITA',
  });
  assert.equal(s3.tahap1At, '26 Desember 2026, 09.00 WITA');
  assert.equal(s3.tahap2At, '26 Desember 2026, 10.15 WITA');
  assert.equal(s3.tahap3At, '26 Desember 2026, 14.05 WITA');
  assert.equal(s3.tahapRiwayat.length, 4);

  // Skipping stage 2 straight to stage 3 must leave tahap2At empty
  const skipped = computeNextTrackingStages({
    existing: s1,
    status: 'Selesai / Sudah Dicetak',
    waktu: '26 Desember 2026, 12.00 WITA',
  });
  assert.equal(skipped.tahap1At, '26 Desember 2026, 09.00 WITA');
  assert.equal(skipped.tahap2At, '');
  assert.equal(skipped.tahap3At, '26 Desember 2026, 12.00 WITA');
  assert.equal(skipped.tahapRiwayat.length, 2);
});

test('rekapan status transitions enforce ACC + Admin Selesai reply rule', () => {
  assert.equal(getStatusRekapanSuratMasuk(baseLetter).code, 'BELUM');

  const accOnly: IncomingLetter = {
    ...baseLetter,
    keputusanStatus: 'DISETUJUI',
    keputusanOleh: 'Kepala Madrasah',
  };
  assert.equal(getStatusRekapanSuratMasuk(accOnly).code, 'PERLU_BALASAN');

  const completed: IncomingLetter = {
    ...accOnly,
    balasanAdminPesan: 'Selesai ditindaklanjuti oleh TU.',
  };
  assert.equal(getStatusRekapanSuratMasuk(completed).code, 'SELESAI');

  const rejected: IncomingLetter = {
    ...baseLetter,
    keputusanStatus: 'DITOLAK',
  };
  assert.equal(getStatusRekapanSuratMasuk(rejected).code, 'DITOLAK');
});

test('isSuratForPejabat checks current tujuan and disposition history', () => {
  const routed: IncomingLetter = {
    ...baseLetter,
    tujuan: 'Wakamad Humas',
    riwayat: [{ oleh: 'Kepala Madrasah', aksi: 'ACC & Disposisi', ke: 'Wakamad Humas', catatan: 'Tindak lanjuti', tanggal: '25 Desember 2026' }],
  };
  assert.equal(isSuratForPejabat(routed, 'Wakamad Humas'), true);
  assert.equal(isSuratForPejabat(routed, 'Kepala Madrasah'), true);
  assert.equal(isSuratForPejabat(routed, 'Wakamad Sarpras'), false);
});

test('parsePPLStudentsList handles tab-separated, dash, and trailing NIM lines', () => {
  const parsed = parsePPLStudentsList({
    nama: '',
    identitas: '',
    siswaRekomendasi: [
      'NO\tNAMA\tNIM',
      '1\tSiti Aisyah\t25903849501',
      '2. Ahmad Fauzan - 25903849502',
      'Budi Santoso 25903849503',
    ].join('\n'),
  });
  assert.deepEqual(parsed, [
    { nama: 'Siti Aisyah', nim: '25903849501' },
    { nama: 'Ahmad Fauzan', nim: '25903849502' },
    { nama: 'Budi Santoso', nim: '25903849503' },
  ]);
});

test('parseRekomendasiStudentsList handles Excel tabs, dashes with class hyphens, and trailing class', () => {
  const parsed = parseRekomendasiStudentsList({
    nama: '',
    kelas: '',
    siswaRekomendasi: [
      'No\tNama\tNISN\tKelas',
      '1\tRaditya Ananta\t008111\tXI-C',
      '2. Zahra Amalia - X-A',
      'Dina Putri XII-IPA 1',
    ].join('\n'),
  });
  assert.deepEqual(parsed, [
    { nama: 'Raditya Ananta', kelas: 'XI-C' },
    { nama: 'Zahra Amalia', kelas: 'X-A' },
    { nama: 'Dina Putri', kelas: 'XII-IPA 1' },
  ]);
});

test('principal header identity stays separated from bottom signatory selection', () => {
  const customCfg = {
    ...DEFAULT_TTD_CONFIG,
    kepalaNama: 'Dr. H. Kepala Tetap',
    ttdHumas: 'Nama Waka Humas',
  };
  const aktifData = buildAktifSiswaContentData(baseRequest, customCfg);
  const sig = getSignatoryInfo('humas', customCfg);

  assert.equal(aktifData.pejabatRows[0][1], 'Dr. H. Kepala Tetap');
  assert.equal(sig.jabatanAtas, 'a.n. Kepala');
  assert.equal(sig.nama, 'Nama Waka Humas');
});

test('research letter strips redundant prefixes and weekday labels cleanly', () => {
  const pData = buildPenelitianContentData(baseRequest, DEFAULT_TTD_CONFIG);
  assert.match(pData.pembuka, /Nomor: B-45\/Kanwil\/2026 Tanggal 10 Desember 2026/);
  assert.match(pData.isiUtama, /pada tanggal 12 Desember 2026 s\.d\. 14 Desember 2026/);
});

test('custom template placeholders expand across all occurrences', () => {
  const out = applyTemplatePlaceholders('Nama: {nama}, Kelas: {kelas}, ulang: {nama}', {
    '{nama}': 'Ahmad',
    '{kelas}': 'XII-A',
  });
  assert.equal(out, 'Nama: Ahmad, Kelas: XII-A, ulang: Ahmad');

  const meta = buildLetterBodyContent(
    { ...baseRequest, customTemplateId: 'TPL-1' },
    [
      {
        id: 'TPL-1',
        nama: 'Surat Berkelakuan Baik',
        judul: 'Surat Keterangan Berkelakuan Baik',
        kode: 'PP.00.6',
        lblNama: 'Nama',
        lblIdentitas: 'NISN',
        lblKeperluan: 'Keperluan',
        lblWaktu: 'Tanggal',
        useIdentitas: true,
        useKelas: true,
        useTahun: true,
        useTtl: false,
        useAlamat: false,
        useInstansi: false,
        useKeperluan: true,
        useWaktu: false,
        isi: 'Menerangkan {nama} kelas {kelas}.',
      },
    ]
  );
  assert.equal(meta.isCustom, true);
  assert.equal(meta.judul, 'SURAT KETERANGAN BERKELAKUAN BAIK');
  assert.equal(meta.customIsi, 'Menerangkan Ahmad Fauzan kelas XII IPA 1.');
});
