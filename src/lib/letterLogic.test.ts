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
  formatDisplayRoleOrName,
  formatNomorSuratLengkap,
  formatRiwayatDisposisiLine,
  formatTrackingTimestamp,
  formatWhatsAppUrl,
  generatePublicRegCode,
  getDefaultKodeForJenis,
  getDispositionRoleLabel,
  getKodeKategoriPrefix,
  getLegalisasiCatatanPublik,
  getLegalisasiStageText,
  getNextReqUrut,
  getProfileInitials,
  getSignatoryInfo,
  getStatusRekapanSuratMasuk,
  getTanggalJamSekarangIndo,
  getTrackingStageNumber,
  getWaLast4,
  isDispositionAuthorized,
  isKepalaMadrasahRole,
  isKurirPengambilan,
  isLetterReadyForPejabatDisposition,
  isRequestDone,
  isSuratForPejabat,
  maskApplicantName,
  normalizeTrackingCode,
  parseLegalisasiMeta,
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

test('getProfileInitials extracts clean uppercase initials for avatars', () => {
  assert.equal(getProfileInitials('Dr. Hj. Darmawati, S.Ag.'), 'DH');
  assert.equal(getProfileInitials('Admin'), 'AD');
  assert.equal(getProfileInitials('   '), 'U');
  assert.equal(getProfileInitials('Muhammad Ilyas'), 'MI');
});

test('getTrackingStageNumber and computeNextTrackingStages support 4-stage KELUAR flow', () => {
  assert.equal(getTrackingStageNumber('Pemohon telah mengajukan permohonan surat rekomendasi', 'KELUAR'), 1);
  assert.equal(getTrackingStageNumber('Sedang diproses oleh admin PTSP', 'KELUAR'), 2);
  assert.equal(
    getTrackingStageNumber('Surat telah dicetak (menunggu tanda tangan basah atau tanda tangan digital)', 'KELUAR'),
    3
  );
  assert.equal(getTrackingStageNumber('Surat telah ditandatangani', 'KELUAR'), 4);

  const s2 = computeNextTrackingStages({
    existing: {
      tahap1At: '27 Desember 2026, 08.00 WITA',
      tahap2At: '',
      tahap3At: '',
      tahap4At: '',
      tahapRiwayat: [
        {
          tahap: 1,
          label: 'Pemohon telah mengajukan permohonan surat rekomendasi',
          waktu: '27 Desember 2026, 08.00 WITA',
        },
      ],
    },
    status: 'Sedang diproses oleh admin PTSP',
    waktu: '27 Desember 2026, 08.10 WITA',
    kategori: 'KELUAR',
  });
  assert.equal(s2.tahap2At, '27 Desember 2026, 08.10 WITA');
  assert.equal(s2.tahap3At, '');
  assert.equal(s2.tahap4At, '');

  const s3 = computeNextTrackingStages({
    existing: s2,
    status: 'Surat telah dicetak (menunggu tanda tangan basah atau tanda tangan digital)',
    waktu: '27 Desember 2026, 08.20 WITA',
    kategori: 'KELUAR',
  });
  assert.equal(s3.tahap3At, '27 Desember 2026, 08.20 WITA');
  assert.equal(s3.tahap4At, '');

  const s4 = computeNextTrackingStages({
    existing: s3,
    status: 'Surat telah ditandatangani',
    waktu: '27 Desember 2026, 09.00 WITA',
    kategori: 'KELUAR',
  });
  assert.equal(s4.tahap4At, '27 Desember 2026, 09.00 WITA');
  assert.equal(s4.tahapRiwayat.length, 4);
  assert.deepEqual(
    s4.tahapRiwayat.map((h) => h.tahap),
    [1, 2, 3, 4]
  );
});

test('disposition RBAC grants access to Admin, Kepala Madrasah, and Wakil Kepala Madrasah', () => {
  assert.equal(isKepalaMadrasahRole('pejabat', 'Kepala Madrasah'), true);
  assert.equal(isKepalaMadrasahRole('pejabat', 'Wakil Kepala Madrasah Humas'), false);
  assert.equal(isKepalaMadrasahRole('pejabat', 'Kepala Tata Usaha'), false);
  assert.equal(isKepalaMadrasahRole('admin', 'Kepala Madrasah'), false);

  assert.equal(isDispositionAuthorized('pejabat', 'Kepala Madrasah'), true);
  assert.equal(isDispositionAuthorized('pejabat', 'Wakil Kepala Madrasah Kesiswaan'), true);
  assert.equal(isDispositionAuthorized('pejabat', 'Wakamad Humas'), true);
  assert.equal(isDispositionAuthorized('admin', 'Admin PTSP'), true);
  assert.equal(isDispositionAuthorized('admin', 'Admin TU'), true);
  assert.equal(isDispositionAuthorized('pejabat', 'Kepala Tata Usaha'), false);
  assert.equal(isDispositionAuthorized('pejabat', 'Staf Kurikulum'), false);

  assert.equal(getDispositionRoleLabel('Admin TU', 'admin'), 'Admin PTSP');
  assert.equal(getDispositionRoleLabel('Kepala Madrasah'), 'Kepala Madrasah');
  assert.equal(getDispositionRoleLabel('Wakil Kepala Madrasah Humas'), 'Wakil Kepala Madrasah Humas');
  assert.equal(getDispositionRoleLabel('Wakamad Kurikulum'), 'Wakil Kepala Madrasah');

  const formatted = formatRiwayatDisposisiLine({
    namaLengkap: 'Dr. Hj. Darmawati',
    jabatan: 'Kepala Madrasah',
    tujuan: 'Wakil Kepala Madrasah Humas',
    catatan: 'Segera ditindaklanjuti',
    waktu: '27 Desember 2026, 09.15 WITA',
    timestamp: 1000,
  });
  assert.equal(
    formatted,
    'Telah didisposisikan oleh Dr. Hj. Darmawati (Kepala Madrasah) kepada Wakil Kepala Madrasah Humas pada 27 Desember 2026, 09.15 WITA — Catatan: Segera ditindaklanjuti'
  );

  // Kepala Madrasah sees incoming letters even while tujuan is still Admin TU
  assert.equal(isSuratForPejabat({ ...baseLetter, tujuan: 'Admin TU' }, 'Kepala Madrasah'), true);
  // Other units only see letters targeted to them or in riwayat_disposisi
  assert.equal(
    isSuratForPejabat(
      {
        ...baseLetter,
        tujuan: 'Admin TU',
        riwayat_disposisi: [
          {
            namaLengkap: 'Dr. Hj. Darmawati',
            jabatan: 'Kepala Madrasah',
            tujuan: 'Kepala Tata Usaha',
            catatan: 'Arsipkan',
            waktu: '27 Desember 2026, 09.15 WITA',
            timestamp: 1000,
          },
        ],
      },
      'Kepala Tata Usaha'
    ),
    true
  );
  assert.equal(isSuratForPejabat({ ...baseLetter, tujuan: 'Admin TU' }, 'Kepala Tata Usaha'), false);

  // Saved lembarDisposisi.kepada routes letter to matching Wakil Kepala Madrasah account
  const withSavedLembar = {
    ...baseLetter,
    tujuan: 'Admin TU',
    lembarDisposisi: {
      statusSurat: 'Asli' as const,
      sifatSurat: 'Segera' as const,
      lampiran: '1 Berkas',
      kepada: ['Waka Humas'],
      kepadaLainnya: '',
      petunjuk: ['Setuju', 'Selesaikan'],
      petunjukLainnya: '',
      catatan: 'Harap segera ditindaklanjuti',
      disimpanOleh: 'Dr. Hj. Darmawati',
      disimpanJabatan: 'Kepala Madrasah',
      disimpanWaktu: '27 Desember 2026, 10.00 WITA',
      timestamp: 2000,
    },
  };
  assert.equal(isSuratForPejabat(withSavedLembar, 'Wakil Kepala Madrasah Humas'), true);
  assert.equal(isSuratForPejabat(withSavedLembar, 'Wakil Kepala Madrasah Sarpras'), false);

  // Role name capitalization normalizer
  assert.equal(formatDisplayRoleOrName('kepala madrasah'), 'Kepala Madrasah');
  assert.equal(formatDisplayRoleOrName('admin tu'), 'Admin TU');
  assert.equal(formatDisplayRoleOrName('Dr. Hj. Darmawati, M.Pd.'), 'Dr. Hj. Darmawati, M.Pd.');

  // Admin ACC / forward gating for Kepala Madrasah and Wakil Kepala Madrasah
  assert.equal(
    isLetterReadyForPejabatDisposition({ ...baseLetter, tujuan: 'Admin TU', keputusanStatus: 'NONE' }),
    false
  );
  assert.equal(
    isLetterReadyForPejabatDisposition({ ...baseLetter, tujuan: 'Admin TU', keputusanStatus: 'DISETUJUI' }),
    true
  );
  assert.equal(
    isLetterReadyForPejabatDisposition({ ...baseLetter, tujuan: 'Kepala Madrasah', keputusanStatus: 'NONE' }),
    true
  );
  assert.equal(
    isLetterReadyForPejabatDisposition({ ...baseLetter, tujuan: 'Wakil Kepala Madrasah Humas', keputusanStatus: 'NONE' }),
    true
  );
  assert.equal(
    isLetterReadyForPejabatDisposition({ ...baseLetter, status: 'Selesai', keputusanStatus: 'DISETUJUI' }),
    false
  );

  // Status label reflects 'Telah Didisposisikan' clearly while keeping PERLU_BALASAN code
  const rek = getStatusRekapanSuratMasuk({
    ...baseLetter,
    status: 'Telah Didisposisikan',
    keputusanStatus: 'DISETUJUI',
    balasanAdminPesan: '',
  });
  assert.equal(rek.code, 'PERLU_BALASAN');
  assert.equal(rek.keterangan, 'Telah Didisposisikan');
});

test('4-stage LEGALISIR flow validates courier detection, parsing, exact wording, and 140-char limit', () => {
  assert.equal(isKurirPengambilan('Datang ke MAN 2 Kota Makassar'), false);
  assert.equal(isKurirPengambilan('Dikirimkan ke Alamat (Kurir / Ekspedisi)'), true);
  assert.equal(isRequestDone('Menunggu Verifikasi'), false);
  assert.equal(isRequestDone('Sedang Diverifikasi'), false);
  assert.equal(isRequestDone('Menunggu Pengesahan'), false);
  assert.equal(isRequestDone('Telah Dilegalisasi'), true);

  // Legacy keperluan parsing fallback
  const legacyKurir = parseLegalisasiMeta({
    keperluan: 'Jumlah: 10 lembar | Pengambilan: Dikirimkan ke Alamat (Kurir / Ekspedisi) — Daftar kuliah',
  });
  assert.equal(legacyKurir.jumlahRangkap, '10');
  assert.equal(legacyKurir.isKurir, true);
  assert.equal(legacyKurir.mekanismePengambilan, 'Dikirimkan ke Alamat (Kurir / Ekspedisi)');

  // Exact field parsing priority
  const pickup = parseLegalisasiMeta({
    jumlahRangkap: '3',
    mekanismePengambilan: 'Datang ke MAN 2 Kota Makassar',
  });
  assert.equal(pickup.jumlahRangkap, '3');
  assert.equal(pickup.isKurir, false);

  // All generated stage descriptions stay within Firestore's 140-char limit
  for (const meta of [legacyKurir, pickup]) {
    for (const stage of [1, 2, 3, 4] as const) {
      const txt = getLegalisasiStageText(stage, meta);
      assert.ok(txt.length <= 140, `Stage ${stage} text exceeds 140 chars (${txt.length}): ${txt}`);
      assert.equal(getTrackingStageNumber(txt, 'LEGALISIR'), stage);
    }
  }

  assert.equal(
    getLegalisasiStageText(4, pickup),
    'Dokumen telah ditandatangani, resmi dilegalisasi, dan siap diambil di loket PTSP'
  );
  assert.equal(
    getLegalisasiStageText(4, legacyKurir),
    'Dokumen telah ditandatangani, resmi dilegalisasi, dan diserahkan ke pihak kurir/ekspedisi'
  );

  // Conditional Catatan Tata Usaha / Pimpinan
  assert.equal(
    getLegalisasiCatatanPublik(2, pickup),
    'Silakan membawa ijazah/rapor asli beserta fotokopi ke loket PTSP MAN 2 Kota Makassar untuk verifikasi fisik.'
  );
  assert.equal(getLegalisasiCatatanPublik(2, legacyKurir), '');
  assert.equal(
    getLegalisasiCatatanPublik(4, pickup),
    'Dokumen legalisasi (3 rangkap) telah selesai disahkan dan dapat diambil di loket PTSP MAN 2 Kota Makassar pada jam pelayanan.'
  );
  assert.equal(
    getLegalisasiCatatanPublik(4, legacyKurir),
    'Dokumen legalisasi (10 rangkap) telah selesai disahkan dan dikirimkan ke alamat tujuan melalui kurir/ekspedisi. Bukti pengiriman dapat dilihat pada Tahap 4 linimasa.'
  );

  // Sequential 4-stage transition check
  assert.equal(getTrackingStageNumber('Menunggu Verifikasi', 'LEGALISIR'), 1);
  assert.equal(getTrackingStageNumber('Sedang Diverifikasi', 'LEGALISIR'), 2);
  assert.equal(getTrackingStageNumber('Menunggu Pengesahan', 'LEGALISIR'), 3);
  assert.equal(getTrackingStageNumber('Telah Dilegalisasi', 'LEGALISIR'), 4);

  const s1 = {
    tahap1At: '27 Desember 2026, 08.00 WITA',
    tahap2At: '',
    tahap3At: '',
    tahap4At: '',
    tahapRiwayat: [
      { tahap: 1 as const, label: getLegalisasiStageText(1, pickup), waktu: '27 Desember 2026, 08.00 WITA' },
    ],
  };
  const s2 = computeNextTrackingStages({
    existing: s1,
    status: getLegalisasiStageText(2, pickup),
    waktu: '27 Desember 2026, 08.30 WITA',
    kategori: 'LEGALISIR',
  });
  const s3 = computeNextTrackingStages({
    existing: s2,
    status: getLegalisasiStageText(3, pickup),
    waktu: '27 Desember 2026, 09.15 WITA',
    kategori: 'LEGALISIR',
  });
  const s4 = computeNextTrackingStages({
    existing: s3,
    status: getLegalisasiStageText(4, pickup),
    waktu: '27 Desember 2026, 10.00 WITA',
    kategori: 'LEGALISIR',
  });
  assert.equal(s4.tahap1At, '27 Desember 2026, 08.00 WITA');
  assert.equal(s4.tahap2At, '27 Desember 2026, 08.30 WITA');
  assert.equal(s4.tahap3At, '27 Desember 2026, 09.15 WITA');
  assert.equal(s4.tahap4At, '27 Desember 2026, 10.00 WITA');
  assert.deepEqual(
    s4.tahapRiwayat.map((h) => h.tahap),
    [1, 2, 3, 4]
  );
});
