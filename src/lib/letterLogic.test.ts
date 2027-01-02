import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTemplatePlaceholders,
  buildAktifSiswaContentData,
  buildBalasanKegiatanContentData,
  buildBerkelakuanBaikContentData,
  buildGuruWaMessage,
  buildIzinKeluarContentData,
  buildKesalahanIjazahContentData,
  buildLetterBodyContent,
  buildLombaShareUrl,
  buildLulusContentData,
  buildPenelitianContentData,
  buildPerbaikanIdentitasContentData,
  buildPPLContentData,
  buildSuratTugasContentData,
  buildSuratTugasTanpaDasarContentData,
  buildTrackingKey,
  buildUnifiedLetterTimeline,
  canAccessAdminTab,
  canEditSavedLembarDisposisi,
  composeHariTanggalRange,
  composeTanggalRangeNoDay,
  computeCutiDaysIndo,
  computeNextTrackingStages,
  convertCopiedTemplateText,
  detectTemplateFields,
  emailToStaffId,
  encodeCutiDecisionCompact,
  encodeCutiMeta,
  encodeCustomFieldsMeta,
  encodeDumasMeta,
  encodeIzinKeluarMeta,
  encodeKesalahanIjazahMeta,
  encodeMutasiMeta,
  encodePerbaikanIdentitasMeta,
  encodeSuratTugasMeta,
  formatSlashDateIndo,
  formatAdminForwardMessage,
  formatCompactIncomingNoReg,
  formatCompactTrackingTime,
  formatDisplayRoleOrName,
  formatDispositionTarget,
  formatIsoDateIndo,
  formatLembarDisposisiRiwayatMessage,
  formatMonthYearKeyLabel,
  formatNomorLegalisasi,
  formatNomorSuratLengkap,
  formatRiwayatDisposisiLine,
  formatSequentialRegCode,
  formatTrackingTimestamp,
  formatWhatsAppUrl,
  generatePublicRegCode,
  generateShareToken,
  getBidangLombaDisplay,
  getDailyCounterDocId,
  getDeadlineBadgeInfo,
  getDefaultAdminTab,
  getDefaultKodeForJenis,
  getDispositionRoleLabel,
  getEffectiveLombaStatusLabel,
  getKategoriSuratDisplay,
  getKodeKategoriPrefix,
  getLatestLegalisasiRequest,
  getLegalisasiCatatanPublik,
  getLegalisasiStageText,
  getLetterMonthYearKey,
  getNextReqUrut,
  getProfileInitials,
  getRegDateKey,
  getSafeDriveHref,
  getSignatoryInfo,
  getStaffRoleLabel,
  getStatusRekapanSuratMasuk,
  getTanggalJamSekarangIndo,
  getTrackingStageNumber,
  getWaLast4,
  hasAdminPermission,
  isAdminForwardEntry,
  isDispositionAuthorized,
  isCutiJenis,
  isDownloadableKeluarJenis,
  isDumasJenis,
  isIzinKeluarJenis,
  isKepalaMadrasahRole,
  isKurirPengambilan,
  isLegalisasiJenis,
  isLetterReadyForPejabatDisposition,
  isLetterWaitingAdminForward,
  isMutasiMasuk,
  isRequestDone,
  isRequestEffectivelyDone,
  isSuratForPejabat,
  isSuratLomba,
  isWakaOrKtuRole,
  maskApplicantName,
  mergeLetterWithShare,
  normalizeAdminPermissions,
  normalizeTindakLanjutSpelling,
  normalizeTrackingCode,
  normalizeWaTo62,
  parseLegalisasiMeta,
  parseCutiDecisionCompact,
  parseCutiMeta,
  parseCustomFieldsMeta,
  parseDumasMeta,
  parseIzinKeluarMeta,
  parseMutasiMeta,
  parsePPLStudentsList,
  parseRekomendasiStudentsList,
  resolveDefaultWaTarget,
  splitDataUrlForFirestore,
  mergeDataUrlChunks,
  validateGoogleDriveUrl,
} from './letterLogic';
import {
  BUILTIN_JENIS_SURAT,
  DATA_URL_CHUNK_SIZE,
  DEFAULT_TTD_CONFIG,
  IncomingLetter,
  LetterRequest,
  MAX_TOTAL_DATA_URL_CHARS,
  MAX_UPLOAD_BYTES,
  UPLOAD_FORMAT_GUIDE,
} from '../types';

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
  jenis: 'Surat Keterangan Aktif Murid',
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

test('composeTanggalRangeNoDay formats single date and range without weekday name', () => {
  assert.equal(composeTanggalRangeNoDay('2026-12-25', ''), '25 Desember 2026');
  assert.equal(
    composeTanggalRangeNoDay('2026-12-25', '2026-12-27'),
    '25 Desember 2026 s.d. 27 Desember 2026'
  );
  assert.equal(composeTanggalRangeNoDay('2026-12-25', '2026-12-25'), '25 Desember 2026');
  assert.equal(composeTanggalRangeNoDay('', ''), '');
});

test('buildPPLContentData strips weekday names and ranges from date text', () => {
  const resRange = buildPPLContentData({
    id: 'ppl-1',
    jenis: 'Surat Keterangan Telah Melakukan PPL',
    jenisPpl: 'PPL III',
    tglPenelitian: 'Kamis s.d. Selasa, 24 Desember 2026 s.d. 22 Desember 2026',
  } as never);
  assert.equal(
    resRange.isiUtama,
    'Benar telah melaksanakan kegiatan Praktik Pengalaman Lapangan (PPL III) pada tanggal 24 Desember 2026 s.d. 22 Desember 2026 di MAN 2 Kota Makassar.'
  );

  const resSingle = buildPPLContentData({
    id: 'ppl-2',
    jenis: 'Surat Keterangan Telah Melakukan PPL',
    jenisPpl: 'PPL',
    tglPenelitian: 'tanggal Jumat, 25 Desember 2026',
  } as never);
  assert.equal(
    resSingle.isiUtama,
    'Benar telah melaksanakan kegiatan Praktik Pengalaman Lapangan (PPL) pada tanggal 25 Desember 2026 di MAN 2 Kota Makassar.'
  );
});

test('formatNomorLegalisasi and getLatestLegalisasiRequest handle custom numbering for all legalisasi types', () => {
  assert.equal(formatNomorLegalisasi({ noUrut: '145', bulanTahun: '12/2026' }), 'LEG.145/MA/12/2026');
  assert.equal(formatNomorLegalisasi({ noUrut: '5', bulanTahun: '12/2026' }), 'LEG.005/MA/12/2026');
  assert.equal(formatNomorLegalisasi({ noUrut: 'LEG.009', bulanTahun: '01/2027' }), 'LEG.009/MA/01/2027');

  const list = [
    { jenis: 'Legalisasi Ijazah', noUrut: '001', kodeKlasifikasi: 'LEGALISASI', bulanTahun: '12/2026' },
    { jenis: 'Legalisasi Rapor', noUrut: '145', kodeKlasifikasi: 'LEGALISASI', bulanTahun: '12/2026' },
    { jenis: 'Legalisasi Sertifikat Akreditasi Madrasah', noUrut: '089', kodeKlasifikasi: 'LEGALISASI', bulanTahun: '12/2026' },
    { jenis: 'Surat Keterangan Aktif Murid', noUrut: '999', kodeKlasifikasi: 'PP.00.6', bulanTahun: '12/2026' },
  ];
  const latest = getLatestLegalisasiRequest(list);
  assert.ok(latest);
  assert.equal(formatNomorLegalisasi(latest), 'LEG.145/MA/12/2026');
  assert.equal(getLatestLegalisasiRequest([]), null);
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
  // 2026-12-28 10:00 WITA (UTC+8) = 2026-12-28T02:00:00Z
  const day1 = new Date('2026-12-28T02:00:00Z');
  // 2026-12-29 00:05 WITA (UTC+8) = 2026-12-28T16:05:00Z (rollover test)
  const day2 = new Date('2026-12-28T16:05:00Z');

  assert.equal(getRegDateKey(day1, 'Asia/Makassar'), '261228');
  assert.equal(getRegDateKey(day2, 'Asia/Makassar'), '261229');
  assert.equal(getDailyCounterDocId('MTS', '261228'), 'MTS_261228');
  assert.equal(getDailyCounterDocId('MSK', '261228'), 'MSK_261228');
  assert.equal(getDailyCounterDocId('SRT', '261228'), 'SRT_261228');
  assert.equal(getDailyCounterDocId('LGL', '261228'), 'LGL_261228');

  assert.equal(formatSequentialRegCode('SRT', '261228', 1), 'SRT-261228-001');
  assert.equal(formatSequentialRegCode('MSK', '261228', 2), 'MSK-261228-002');
  assert.equal(formatSequentialRegCode('LGL', '261228', 12), 'LGL-261228-012');
  assert.equal(formatSequentialRegCode('MTS', '261228', 1), 'MTS-261228-001');
  assert.equal(formatSequentialRegCode('MTS', '261228', 2), 'MTS-261228-002');
  assert.equal(formatSequentialRegCode('MTS', '261228', 1000), 'MTS-261228-1000');
  assert.equal(generatePublicRegCode('MTS', day2, 1, 'Asia/Makassar'), 'MTS-261229-001');
  assert.equal(generatePublicRegCode('MSK', day1, 3, 'Asia/Makassar'), 'MSK-261228-003');
  assert.equal(generatePublicRegCode('SRT', day1, 1, 'Asia/Makassar'), 'SRT-261228-001');
  assert.equal(generatePublicRegCode('LGL', day1, 1, 'Asia/Makassar'), 'LGL-261228-001');

  assert.equal(formatNomorSuratLengkap({ noUrut: '5', kodeKlasifikasi: 'HM.00', bulanTahun: '12/2026' }), 'B-005/Ma.21.12.02/HM.00/12/2026');
  assert.equal(getKodeKategoriPrefix('TL.001'), 'TL');
  assert.equal(getKodeKategoriPrefix('UNKNOWN.1'), 'PP');
  assert.equal(getDefaultKodeForJenis('Surat Keterangan Telah Melakukan PPL'), 'TL.01.1');
  assert.equal(getNextReqUrut([{ noUrut: '003' }, { noUrut: '012' }, { noUrut: '008' }]), '013');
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
    kepalaNip: '197202021998032001',
    kepalaPangkat: 'Pembina Utama Muda, IV/c',
    kepalaJabatan: 'Kepala MAN 2 Kota Makassar',
    ttdHumas: 'Nama Waka Humas',
    humasNama: 'Nama Waka Humas',
    humasNip: '198001012005011001',
    humasPangkat: 'Pembina, IV/a',
    humasJabatan: 'Wakamad Bidang Humas MAN 2 Kota Makassar',
  };
  const aktifData = buildAktifSiswaContentData(baseRequest, customCfg, 'humas');
  const perbaikanData = buildPerbaikanIdentitasContentData(baseRequest, customCfg, 'humas');
  const sig = getSignatoryInfo('humas', customCfg);

  for (const data of [aktifData, perbaikanData]) {
    assert.equal(data.pejabatRows[0][1], 'Dr. H. Kepala Tetap');
    assert.equal(data.pejabatRows[1][1], '197202021998032001');
    assert.equal(data.pejabatRows[2][1], 'Pembina Utama Muda, IV/c');
    assert.equal(data.pejabatRows[3][1], 'Kepala MAN 2 Kota Makassar');
  }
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

test('disposition RBAC restricts Admin to forwarding and routes letters only to selected leaders', () => {
  assert.equal(isKepalaMadrasahRole('pejabat', 'Kepala Madrasah'), true);
  assert.equal(isKepalaMadrasahRole('pejabat', 'Wakil Kepala Madrasah Humas'), false);
  assert.equal(isKepalaMadrasahRole('pejabat', 'Waka Humas'), false);
  assert.equal(isKepalaMadrasahRole('pejabat', 'Kepala Tata Usaha'), false);
  assert.equal(isKepalaMadrasahRole('pejabat', 'KTU'), false);
  assert.equal(isKepalaMadrasahRole('admin', 'Kepala Madrasah'), false);

  assert.equal(isDispositionAuthorized('pejabat', 'Kepala Madrasah'), true);
  assert.equal(isDispositionAuthorized('pejabat', 'Kepala Tata Usaha'), true);
  assert.equal(isDispositionAuthorized('pejabat', 'KTU'), true);
  assert.equal(isDispositionAuthorized('pejabat', 'Wakil Kepala Madrasah Kesiswaan'), true);
  assert.equal(isDispositionAuthorized('pejabat', 'Wakamad Humas'), true);
  assert.equal(isDispositionAuthorized('pejabat', 'Waka Humas'), true);
  assert.equal(isDispositionAuthorized('admin', 'Admin PTSP'), false);
  assert.equal(isDispositionAuthorized('admin', 'Admin TU'), false);
  assert.equal(isDispositionAuthorized('pejabat', 'Staf Kurikulum'), false);
  assert.equal(isDispositionAuthorized('pejabat', 'Staf Tata Usaha'), false);

  assert.equal(
    formatAdminForwardMessage('Kepala Madrasah'),
    'Admin PTSP meneruskan surat kepada Kepala Madrasah untuk didisposisikan.'
  );
  assert.equal(
    isAdminForwardEntry({ aksi: formatAdminForwardMessage('Kepala Tata Usaha') }),
    true
  );
  assert.equal(isAdminForwardEntry({ aksi: 'Surat Masuk Dikirim' }), false);

  assert.equal(getDispositionRoleLabel('Admin TU', 'admin'), 'Admin PTSP');
  assert.equal(getDispositionRoleLabel('Kepala Madrasah'), 'Kepala Madrasah');
  assert.equal(getDispositionRoleLabel('Wakil Kepala Madrasah Humas'), 'Wakamad Humas');
  assert.equal(getDispositionRoleLabel('Wakamad Kurikulum'), 'Wakamad Kurikulum');
  assert.equal(getDispositionRoleLabel('Waka Humas'), 'Wakamad');
  assert.equal(getDispositionRoleLabel('KTU'), 'Kepala Tata Usaha');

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

  // Pembina Organisasi, Pembina Klub, Guru Mapel formatting & matching
  assert.equal(formatDispositionTarget('organisasi', 'OSIS'), 'Pembina Organisasi: OSIS');
  assert.equal(formatDispositionTarget('organisasi', 'Pembina PMR'), 'Pembina PMR');
  assert.equal(formatDispositionTarget('klub', 'Klub Sains'), 'Pembina Klub: Klub Sains');
  assert.equal(formatDispositionTarget('guru', 'Matematika'), 'Guru Mapel: Matematika');
  assert.equal(formatDispositionTarget('guru', 'Guru Mapel Biologi'), 'Guru Mapel Biologi');
  assert.equal(
    isSuratForPejabat({ ...baseLetter, tujuan: 'Pembina Organisasi: Pembina OSIS' }, 'Pembina PMR'),
    false
  );
  assert.equal(
    isSuratForPejabat({ ...baseLetter, tujuan: 'Pembina Organisasi: Pembina OSIS' }, 'Pembina OSIS'),
    true
  );
  assert.equal(
    isSuratForPejabat({ ...baseLetter, tujuan: 'Pembina Organisasi: OSIS' }, 'OSIS'),
    true
  );
  assert.equal(
    isSuratForPejabat({ ...baseLetter, tujuan: 'Guru Mapel: Matematika' }, 'Guru Mapel Matematika'),
    true
  );
  assert.equal(
    isSuratForPejabat({ ...baseLetter, tujuan: 'Pembina Organisasi: Pembina OSIS' }, 'Kepala Madrasah'),
    false
  );

  // Strict recipient-only visibility: even Kepala Madrasah does NOT see letters still at Admin TU or routed elsewhere
  assert.equal(isSuratForPejabat({ ...baseLetter, tujuan: 'Admin TU' }, 'Kepala Madrasah'), false);
  assert.equal(isSuratForPejabat({ ...baseLetter, tujuan: 'Kepala Tata Usaha' }, 'Kepala Madrasah'), false);
  assert.equal(isSuratForPejabat({ ...baseLetter, tujuan: 'Wakil Kepala Madrasah Humas' }, 'Kepala Madrasah'), false);
  assert.equal(isSuratForPejabat({ ...baseLetter, tujuan: 'Kepala Madrasah' }, 'Kepala Madrasah'), true);
  assert.equal(isSuratForPejabat({ ...baseLetter, tujuan: 'Kepala Tata Usaha' }, 'Kepala Tata Usaha'), true);
  // Other units only see letters targeted to them or in riwayat / riwayat_disposisi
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

test('surat lomba helpers normalize WA, display custom Lainnya labels, compute H-3 deadlines, format WA template, and merge shares', () => {
  // WA normalization
  assert.equal(normalizeWaTo62('0812-3456-7890'), '6281234567890');
  assert.equal(normalizeWaTo62('+62 852 1111 2222'), '6285211112222');
  assert.equal(normalizeWaTo62('81300009999'), '6281300009999');

  // Category & Bidang Lomba display with custom Lainnya text
  assert.equal(isSuratLomba({ kategoriSurat: 'Undangan/Proposal Lomba' }), true);
  assert.equal(isSuratLomba({ kategoriSurat: 'Surat Kedinasan' }), false);
  assert.equal(
    getKategoriSuratDisplay({ kategoriSurat: 'Lainnya', kategoriSuratLainnya: 'Undangan Narasumber' }),
    'Undangan Narasumber'
  );
  assert.equal(
    getKategoriSuratDisplay({ kategoriSurat: 'Lainnya', kategoriSuratLainnya: '' }),
    'Lainnya'
  );
  assert.equal(
    getBidangLombaDisplay({ bidangLomba: 'Lainnya', bidangLombaLainnya: 'Desain Grafis & UI/UX' }),
    'Desain Grafis & UI/UX'
  );
  assert.equal(
    getBidangLombaDisplay({ bidangLomba: 'Robotik & Teknologi', bidangLombaLainnya: '' }),
    'Robotik & Teknologi'
  );

  // Deadline badge logic (H-3, Hari ini, Terlewat, Aman)
  const refDate = new Date(2026, 11, 20); // 20 Des 2026
  assert.equal(formatIsoDateIndo('2026-12-23'), '23 Desember 2026');
  assert.deepEqual(getDeadlineBadgeInfo('2026-12-18', refDate), {
    label: 'Terlewat 2 hari',
    isUrgent: true,
    isPast: true,
    days: -2,
  });
  assert.deepEqual(getDeadlineBadgeInfo('2026-12-20', refDate), {
    label: 'Hari ini!',
    isUrgent: true,
    isPast: false,
    days: 0,
  });
  assert.deepEqual(getDeadlineBadgeInfo('2026-12-23', refDate), {
    label: 'H-3 (Segera)',
    isUrgent: true,
    isPast: false,
    days: 3,
  });
  assert.deepEqual(getDeadlineBadgeInfo('2026-12-30', refDate), {
    label: '10 hari lagi',
    isUrgent: false,
    isPast: false,
    days: 10,
  });

  // Share token regex matches Firestore security rules
  const token = generateShareToken(28);
  assert.match(token, /^[A-Za-z0-9_-]{20,64}$/);
  assert.equal(
    buildLombaShareUrl(token, 'https://eptsp.example.com/'),
    `https://eptsp.example.com/?share=${token}`
  );

  // Exact WA message template
  const waMsg = buildGuruWaMessage({
    guruTujuan: 'Guru Mapel: Fisika (Budi)',
    instansi: 'BEM UNHAS',
    pengirim: 'Ahmad Fauzi',
    perihal: 'Olimpiade Fisika Nasional 2027',
    bidangLomba: 'Sains & Akademik',
    tingkatLomba: 'Nasional',
    batasPendaftaran: '2026-12-25',
    instruksi: 'Siapkan 2 tim terbaik',
    shareUrl: `https://eptsp.example.com/?share=${token}`,
  });
  assert.match(waMsg, /\*PEMBERITAHUAN DISPOSISI SURAT LOMBA - MAN 2 KOTA MAKASSAR\*/);
  assert.match(waMsg, /Kepada Yth\.: Guru Mapel: Fisika \(Budi\)/);
  assert.match(waMsg, /Instansi Penyelenggara: BEM UNHAS \(Kontak: Ahmad Fauzi\)/);
  assert.match(waMsg, /Perihal\/Judul Lomba: Olimpiade Fisika Nasional 2027/);
  assert.match(waMsg, /Bidang & Tingkat: Sains & Akademik \(Nasional\)/);
  assert.match(waMsg, /Batas Pendaftaran: 25 Desember 2026/);
  assert.match(waMsg, /Instruksi Waka Humas: Siapkan 2 tim terbaik/);
  assert.match(waMsg, /Tautan Akses Surat & Lampiran: https:\/\/eptsp\.example\.com\/\?share=/);

  // Merge live teacher confirmation into letter & effective status label
  const merged = mergeLetterWithShare(
    {
      ...baseLetter,
      kategoriSurat: 'Undangan/Proposal Lomba',
      status: 'Diteruskan ke Guru (via WA)',
      keputusanStatus: 'DISETUJUI',
      shareToken: token,
    },
    {
      token,
      letterId: baseLetter.id,
      noSurat: baseLetter.noSurat,
      nomorMadrasah: '',
      noSuratAsli: baseLetter.noSuratAsli,
      tanggal: baseLetter.tanggal,
      pengirim: baseLetter.pengirim,
      instansi: 'BEM UNHAS',
      kontak: baseLetter.kontak,
      perihal: baseLetter.perihal,
      kategoriSurat: 'Undangan/Proposal Lomba',
      kategoriSuratLainnya: '',
      bidangLomba: 'Sains & Akademik',
      bidangLombaLainnya: '',
      tingkatLomba: 'Nasional',
      batasPendaftaran: '2026-12-25',
      tujuan: 'Guru Mapel: Fisika',
      disposisiOleh: 'Waka Humas',
      disposisiCatatan: 'Siapkan tim',
      disposisiWaktu: '27 Desember 2026, 09.00 WITA',
      guruWa: '6281234567890',
      guruWaSentAt: '27 Desember 2026, 09.10 WITA',
      fileName: 'surat.pdf',
      fileType: 'application/pdf',
      guruStatus: 'Siap Menyiapkan Peserta',
      guruAlasan: '',
      guruKonfirmasiAt: '27 Desember 2026, 09.30 WITA',
    }
  );
  assert.equal(merged.guruStatus, 'Siap Menyiapkan Peserta');
  assert.equal(getEffectiveLombaStatusLabel(merged), 'Siap Menyiapkan Peserta');
  assert.equal(getStatusRekapanSuratMasuk(merged).code, 'SELESAI');
  assert.equal(getStatusRekapanSuratMasuk(merged).keterangan, 'Siap Menyiapkan Peserta');

  // Status label for STATUS_DISPOSISI_LOMBA before WA is sent
  const awaitingWa: IncomingLetter = {
    ...baseLetter,
    kategoriSurat: 'Undangan/Proposal Lomba',
    status: 'Didisposisikan - Menunggu Tindak Lanjut Admin',
    keputusanStatus: 'DISETUJUI',
  };
  assert.equal(
    getStatusRekapanSuratMasuk(awaitingWa).keterangan,
    'Didisposisikan - Menunggu Tindak Lanjut Admin'
  );

  // Month/year grouping helper
  const key = getLetterMonthYearKey({ timestamp: new Date(2026, 11, 27).getTime(), tanggal: '27 Desember 2026' });
  assert.equal(key, '2026-12');
  assert.equal(formatMonthYearKeyLabel(key), 'Desember 2026');
});

test('Stage 2 Waka/KTU follow-up helpers classify roles, waiting queue, and direct completion', () => {
  assert.equal(isWakaOrKtuRole('pejabat', 'Wakil Kepala Madrasah Humas'), true);
  assert.equal(isWakaOrKtuRole('pejabat', 'Wakamad Kesiswaan'), true);
  assert.equal(isWakaOrKtuRole('pejabat', 'Kepala Tata Usaha'), true);
  assert.equal(isWakaOrKtuRole('pejabat', 'Kepala Madrasah'), false);
  assert.equal(isWakaOrKtuRole('admin', 'Admin PTSP'), false);
  assert.equal(isWakaOrKtuRole('pejabat', 'Staf Tata Usaha'), false);

  assert.equal(isLetterWaitingAdminForward({ status: 'Menunggu Penerusan Admin PTSP' }), true);
  assert.equal(
    isLetterWaitingAdminForward({ status: 'Didisposisikan - Menunggu Tindak Lanjut Admin' }),
    true
  );
  assert.equal(isLetterWaitingAdminForward({ status: 'Diteruskan Langsung (via WA)' }), false);
  assert.equal(isLetterWaitingAdminForward({ status: 'Selesai' }), false);

  const waitingAdmin: IncomingLetter = {
    ...baseLetter,
    status: 'Menunggu Penerusan Admin PTSP',
    keputusanStatus: 'DISETUJUI',
  };
  assert.equal(getStatusRekapanSuratMasuk(waitingAdmin).code, 'PERLU_BALASAN');
  assert.equal(getStatusRekapanSuratMasuk(waitingAdmin).keterangan, 'Menunggu Penerusan Admin PTSP');

  const adminWa: IncomingLetter = {
    ...baseLetter,
    status: 'Diteruskan ke Guru (via WA)',
    keputusanStatus: 'DISETUJUI',
  };
  assert.equal(getStatusRekapanSuratMasuk(adminWa).code, 'SELESAI');
  assert.equal(getStatusRekapanSuratMasuk(adminWa).keterangan, 'Diteruskan via WA · Selesai');
  assert.equal(getEffectiveLombaStatusLabel(adminWa), 'Sudah Diinfokan / Selesai');

  const directWa: IncomingLetter = {
    ...baseLetter,
    status: 'Diteruskan Langsung (via WA)',
    keputusanStatus: 'DISETUJUI',
  };
  assert.equal(getStatusRekapanSuratMasuk(directWa).code, 'SELESAI');
  assert.equal(getStatusRekapanSuratMasuk(directWa).keterangan, 'Sudah Diinfokan / Selesai');
  assert.equal(getEffectiveLombaStatusLabel(directWa), 'Sudah Diinfokan / Selesai');

  const directDone: IncomingLetter = {
    ...baseLetter,
    status: 'Selesai',
    keputusanStatus: 'DISETUJUI',
    balasanAdminPesan: 'Sudah diinfokan langsung kepada Guru Mapel Matematika — Selesai.',
  };
  assert.equal(getStatusRekapanSuratMasuk(directDone).code, 'SELESAI');
  assert.equal(getStatusRekapanSuratMasuk(directDone).keterangan, 'Sudah Diinfokan / Selesai');
  assert.equal(getEffectiveLombaStatusLabel(directDone), 'Sudah Diinfokan / Selesai');
});

test('resolveDefaultWaTarget only auto-fills saved guruWa or matching non-leadership guru profile (never sender kontak or leaders)', () => {
  const staff = [
    { id: 'waka_humas', name: 'Wakil Kepala Madrasah Humas', role: 'pejabat' },
    { id: 'guru_bio', name: 'Guru Mapel Biologi', role: 'pejabat' },
  ];
  const profiles = {
    waka_humas: { noHp: '085211112222', namaLengkap: 'Ibu Humas' },
    guru_bio: { noHp: '081344445555', namaLengkap: 'Pak Budi' },
  };

  // 1. Saved guruWa wins
  assert.deepEqual(
    resolveDefaultWaTarget(
      { ...baseLetter, guruWa: '089988887777', tujuan: 'Wakil Kepala Madrasah Humas', kontak: '085240249539' },
      staff,
      profiles
    ),
    {
      phone: '6289988887777',
      raw: '089988887777',
      source: 'guru',
      label: 'Nomor WA pembina/guru tersimpan',
    }
  );

  // 2. Matching non-leadership guru/pembina profile phone is allowed
  assert.deepEqual(
    resolveDefaultWaTarget(
      { ...baseLetter, guruWa: '', tujuan: 'Guru Mapel: Biologi', kontak: '085240249539' },
      staff,
      profiles
    ),
    {
      phone: '6281344445555',
      raw: '081344445555',
      source: 'profile',
      label: 'Pak Budi',
    }
  );

  // 3. Leadership target (Waka/KTU/Kamad) does NOT auto-fill own profile or sender kontak
  assert.deepEqual(
    resolveDefaultWaTarget(
      { ...baseLetter, guruWa: '', tujuan: 'Wakil Kepala Madrasah Humas', kontak: '085240249539' },
      staff,
      profiles
    ),
    {
      phone: '',
      raw: '',
      source: 'none',
      label: '',
    }
  );

  // 4. Empty when no saved guruWa and no matching guru profile (does NOT fall back to sender kontak)
  assert.deepEqual(
    resolveDefaultWaTarget(
      { ...baseLetter, guruWa: '', tujuan: 'Pembina Klub Robotik', kontak: '085240249539' },
      staff,
      profiles
    ),
    {
      phone: '',
      raw: '',
      source: 'none',
      label: '',
    }
  );
});

test('buildUnifiedLetterTimeline includes every progress event without duplicating structured dispositions', () => {
  const items = buildUnifiedLetterTimeline({
    riwayat: [
      {
        oleh: 'Admin PTSP',
        aksi: 'Admin PTSP meneruskan surat kepada Wakil Kepala Madrasah Humas untuk didisposisikan.',
        ke: 'Wakil Kepala Madrasah Humas',
        catatan: '',
        tanggal: '27 Desember 2026, 21.34 WITA',
      },
      {
        oleh: 'DEWI RAHMAH',
        aksi: 'Teruskan ke Admin PTSP (Menunggu WA)',
        ke: 'Guru Mapel: Fisika',
        catatan: 'Mohon segera infokan',
        tanggal: '27 Desember 2026, 21.40 WITA',
      },
      {
        oleh: 'Admin PTSP',
        aksi: 'Diteruskan ke Guru (via WA)',
        ke: 'Guru Mapel: Fisika',
        catatan: 'WA: 6281234567890 — Otomatis Selesai',
        tanggal: '27 Desember 2026, 21.45 WITA',
      },
      {
        oleh: 'DEWI RAHMAH',
        aksi: 'Diteruskan Langsung (via WA)',
        ke: 'Wakil Kepala Madrasah Humas',
        catatan: 'WA: 6285240249539 — Otomatis Selesai',
        tanggal: '27 Desember 2026, 21.50 WITA',
      },
    ],
    entries: [
      {
        namaLengkap: 'DEWI RAHMAH',
        jabatan: 'Wakil Kepala Madrasah Humas',
        tujuan: 'Guru Mapel: Fisika',
        catatan: 'Mohon segera infokan',
        waktu: '27 Desember 2026, 21.40 WITA',
        timestamp: 1000,
      },
    ],
    guruStatus: 'Siap Menyiapkan Peserta',
    guruAlasan: 'Tim siap',
    guruKonfirmasiAt: '27 Desember 2026, 22.00 WITA',
  });

  assert.equal(items.length, 5);
  assert.deepEqual(
    items.map((i) => i.kind),
    ['forward', 'teruskan_admin', 'wa_admin', 'wa_direct', 'guru_confirm']
  );
  assert.match(items[1].body, /Wakil Kepala Madrasah Humas meneruskan kepada Guru Mapel: Fisika melalui Admin PTSP untuk diinfokan via WA/);
  assert.match(items[2].body, /6281234567890/);
  assert.match(items[3].body, /Wakil Kepala Madrasah Humas meneruskan surat langsung via WA ke 6285240249539/);
  assert.doesNotMatch(items[3].body, /DEWI RAHMAH/);
  assert.match(items[4].badge, /Siap Menyiapkan Peserta/);
});

test('isDownloadableKeluarJenis allows all outgoing letters except Penelitian, PPL, and Legalisasi', () => {
  for (const jenis of BUILTIN_JENIS_SURAT) {
    if (
      jenis === 'Surat Keterangan Telah Melakukan Penelitian' ||
      jenis === 'Surat Keterangan Telah Melakukan PPL'
    ) {
      assert.equal(isDownloadableKeluarJenis(jenis), false, `${jenis} must not be downloadable`);
    } else {
      assert.equal(isDownloadableKeluarJenis(jenis), true, `${jenis} must be downloadable`);
    }
  }
  assert.equal(isDownloadableKeluarJenis('Surat Keterangan Berkelakuan Baik'), true);
  assert.equal(isDownloadableKeluarJenis('Legalisasi Ijazah / Rapor'), false);
  assert.equal(isDownloadableKeluarJenis('Legalisir Ijazah'), false);
  assert.equal(isDownloadableKeluarJenis(''), false);

  assert.equal(
    isRequestEffectivelyDone({
      jenis: 'Surat Keterangan Aktif Murid',
      status: 'Sudah Dicetak',
      hasilSuratData: 'data:application/pdf;base64,abc',
    }),
    true
  );
  assert.equal(
    isRequestEffectivelyDone({
      jenis: 'Surat Keterangan Aktif Murid',
      status: 'Sudah Dicetak',
      hasilSuratData: '',
    }),
    false
  );
  assert.equal(
    isRequestEffectivelyDone({
      jenis: 'Surat Keterangan Telah Melakukan Penelitian',
      status: 'Sudah Dicetak',
      hasilSuratData: 'data:application/pdf;base64,abc',
    }),
    false
  );
});

test('normalizeTindakLanjutSpelling corrects missing j typo to Tindaklanjuti', () => {
  assert.equal(normalizeTindakLanjutSpelling('Tindak lanuti'), 'Tindaklanjuti');
  assert.equal(normalizeTindakLanjutSpelling('tindak lanuti'), 'tindaklanjuti');
  assert.equal(normalizeTindakLanjutSpelling('tindaklanuti'), 'tindaklanjuti');
  assert.equal(normalizeTindakLanjutSpelling('ditindaklanuti'), 'ditindaklanjuti');
  assert.equal(
    normalizeTindakLanjutSpelling('Selesai diproses dan ditindaklanjuti.'),
    'Selesai diproses dan ditindaklanjuti.'
  );
});

test('isMutasiMasuk and validateGoogleDriveUrl enforce safe Google Drive links', () => {
  assert.equal(isMutasiMasuk({ kategoriSurat: 'Mutasi Masuk' }), true);
  assert.equal(isMutasiMasuk({ kategoriSurat: 'Surat Kedinasan' }), false);

  const validFolder = validateGoogleDriveUrl('https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp?usp=sharing');
  assert.equal(validFolder.valid, true);
  assert.equal(validFolder.normalized, 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp?usp=sharing');

  const upgraded = validateGoogleDriveUrl('drive.google.com/file/d/12345/view');
  assert.equal(upgraded.valid, true);
  assert.equal(upgraded.normalized, 'https://drive.google.com/file/d/12345/view');

  const validDocs = validateGoogleDriveUrl('http://docs.google.com/document/d/abc/edit');
  assert.equal(validDocs.valid, true);
  assert.equal(validDocs.normalized, 'https://docs.google.com/document/d/abc/edit');

  assert.equal(validateGoogleDriveUrl('').valid, false);
  assert.equal(validateGoogleDriveUrl('https://example.com/folder').valid, false);
  assert.equal(validateGoogleDriveUrl('https://drive.google.com/').valid, false);
  assert.equal(validateGoogleDriveUrl('javascript:alert(1)').valid, false);
  assert.equal(getSafeDriveHref('javascript:alert(1)'), '');
  assert.equal(
    getSafeDriveHref('https://drive.google.com/drive/folders/xyz123'),
    'https://drive.google.com/drive/folders/xyz123'
  );
});

test('encodeMutasiMeta and parseMutasiMeta round-trip safely and prioritize top-level fields', () => {
  const encoded = encodeMutasiMeta({
    driveLink: 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp?usp=sharing',
    kelasTujuan: 'Kelas X',
    namaOrtu: 'Ahmad Rahman',
    alamatPemohon: 'Jl. Pettarani No. 12, Makassar',
  });
  assert.ok(encoded.startsWith('MUTASI_META:'));
  assert.deepEqual(parseMutasiMeta({ fileData: encoded }), {
    driveLink: 'https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp?usp=sharing',
    kelasTujuan: 'Kelas X',
    namaOrtu: 'Ahmad Rahman',
    alamatPemohon: 'Jl. Pettarani No. 12, Makassar',
  });

  // Top-level fields take precedence over encoded fileData
  assert.deepEqual(
    parseMutasiMeta({
      fileData: encoded,
      driveLink: 'https://docs.google.com/document/d/override/edit',
      kelasTujuan: 'Kelas XI',
      namaOrtu: 'Siti Aminah',
      alamatPemohon: 'Jl. Alauddin No. 5',
    }),
    {
      driveLink: 'https://docs.google.com/document/d/override/edit',
      kelasTujuan: 'Kelas XI',
      namaOrtu: 'Siti Aminah',
      alamatPemohon: 'Jl. Alauddin No. 5',
    }
  );

  // Plain Google Drive URL fallback works
  assert.equal(
    parseMutasiMeta({ fileData: 'https://drive.google.com/file/d/abc999/view' }).driveLink,
    'https://drive.google.com/file/d/abc999/view'
  );

  // Malformed JSON and unsafe URLs safely yield empty driveLink
  assert.deepEqual(parseMutasiMeta({ fileData: 'MUTASI_META:{not-json' }), {
    driveLink: '',
    kelasTujuan: '',
    namaOrtu: '',
    alamatPemohon: '',
  });
  assert.equal(
    parseMutasiMeta({
      fileData: encodeMutasiMeta({
        driveLink: 'javascript:alert(1)',
        kelasTujuan: 'Kelas XII',
        namaOrtu: 'Budi',
        alamatPemohon: 'Makassar',
      }),
    }).driveLink,
    ''
  );
  assert.equal(
    parseMutasiMeta({
      fileData: encodeMutasiMeta({
        driveLink: 'https://example.com/drive/folders/123',
        kelasTujuan: 'Kelas XII',
        namaOrtu: 'Budi',
        alamatPemohon: 'Makassar',
      }),
    }).driveLink,
    ''
  );
});

test('Lembar Disposisi helpers format exact riwayat sentence, enforce edit ownership, and appear in timeline', () => {
  const msg = formatLembarDisposisiRiwayatMessage(
    'Dr. Hj. Darmawati',
    'Kepala Madrasah',
    '28 Desember 2026, 11.45 WITA'
  );
  assert.equal(
    msg,
    'Lembar disposisi telah diisi oleh Dr. Hj. Darmawati (Kepala Madrasah) pada 28 Desember 2026, 11.45 WITA.'
  );

  const saved = {
    disimpanOleh: 'Dr. Hj. Darmawati',
    disimpanJabatan: 'Kepala Madrasah',
  };
  assert.equal(canEditSavedLembarDisposisi(saved, true, 'Dr. Hj. Darmawati', 'Kepala Madrasah'), true);
  assert.equal(canEditSavedLembarDisposisi(saved, true, 'Ahmad', 'Kepala Madrasah'), true);
  assert.equal(canEditSavedLembarDisposisi(saved, true, 'Dewi Rahmah', 'Wakil Kepala Madrasah Humas'), false);
  assert.equal(canEditSavedLembarDisposisi(saved, false, 'Dr. Hj. Darmawati', 'Kepala Madrasah'), false);
  assert.equal(canEditSavedLembarDisposisi(null, true, 'Dewi Rahmah', 'Wakil Kepala Madrasah Humas'), true);

  const timeline = buildUnifiedLetterTimeline({
    riwayat: [
      {
        oleh: 'Dr. Hj. Darmawati (Kepala Madrasah)',
        aksi: msg,
        ke: 'Waka Humas',
        catatan: 'Tujuan: Waka Humas | Sifat: Segera | Catatan: Mohon ditindaklanjuti',
        tanggal: '28 Desember 2026, 11.45 WITA',
      },
    ],
  });
  assert.equal(timeline.length, 1);
  assert.equal(timeline[0].kind, 'lembar_disposisi');
  assert.equal(timeline[0].body, msg);
});

test('buildBalasanKegiatanContentData formats Surat Izin / Persetujuan Kegiatan accurately', () => {
  assert.equal(getDefaultKodeForJenis('Surat Balasan Kegiatan'), 'HM.01');
  const req = {
    ...baseRequest,
    jenis: 'Surat Balasan Kegiatan',
    noUrut: '002',
    kodeKlasifikasi: 'HM.01',
    bulanTahun: '12/2026',
    nama: 'Budi Santoso',
    instansi: 'UIN Alauddin Makassar',
    noKemenag: '012/PAN/XII/2026',
    tglKemenag: '29 Desember 2026',
    keperluan: 'Sosialisasi Kampus\ndan Try Out Akbar',
    tglPenelitian: '',
    lombaJamMulai: '',
    lombaJamSelesai: '',
    alamat: '',
  } as LetterRequest;

  const meta = buildLetterBodyContent(req, []);
  assert.equal(meta.judul, 'SURAT IZIN / PERSETUJUAN KEGIATAN');
  assert.equal(meta.nomorSurat, 'B-002/Ma.21.12.02/HM.01/12/2026');

  const data = buildBalasanKegiatanContentData(req, DEFAULT_TTD_CONFIG);
  assert.equal(data.pejabatRows[0][1], DEFAULT_TTD_CONFIG.kepalaNama);
  assert.equal(data.pejabatRows[1][1], DEFAULT_TTD_CONFIG.kepalaNip);
  assert.equal(data.pejabatRows[2][1], DEFAULT_TTD_CONFIG.kepalaJabatan);
  assert.deepEqual(data.pemohonRows, [
    ['Nama', 'Budi Santoso'],
    ['Instansi / Lembaga', 'UIN Alauddin Makassar'],
  ]);
  assert.equal(
    data.dasarKalimat,
    'Berdasarkan surat permohonan Nomor: 012/PAN/XII/2026 tanggal 29 Desember 2026, dengan rincian sebagai berikut:'
  );
  assert.doesNotMatch(data.dasarKalimat, /kegiatan di MAN 2 Kota Makassar/i);
  assert.deepEqual(data.rincianRows, [
    ['Jenis Kegiatan', 'Sosialisasi Kampus\ndan Try Out Akbar'],
    ['Hari / Tanggal', '-'],
    ['Waktu', '-'],
    ['Tempat', 'MAN 2 Kota Makassar'],
  ]);
  assert.equal(
    data.rincianRows.some(([lbl]) => /judul\s*\/\s*tema\s*\/\s*tujuan/i.test(lbl)),
    false
  );
});

test('Cuti helpers round-trip metadata, compact decisions, durations, and filter rules', () => {
  assert.equal(isCutiJenis('Pengajuan Cuti'), true);
  assert.equal(isCutiJenis('Surat Rekomendasi'), false);
  assert.equal(isDownloadableKeluarJenis('Pengajuan Cuti'), false);

  assert.equal(computeCutiDaysIndo('2026-08-31', '2026-08-31'), '1 Hari');
  assert.equal(computeCutiDaysIndo('2026-08-31', '2026-09-02'), '3 Hari');
  assert.equal(computeCutiDaysIndo('2026-09-02', '2026-08-31'), '');

  const encoded = encodeCutiMeta({
    nama: 'Hasnawati Mahmuri',
    nip: '197609162005012004',
    jabatan: 'Guru Matematika',
    masaKerja: '21 thn',
    unitKerja: 'MAN 2 Kota Makassar',
    golPangkat: 'IVb/Pembina Tk.I',
    jenisCutiId: '5',
    alasanCuti: 'Berduka',
    lamaCuti: '1 Hari',
    tglMulai: '31 Agustus 2026',
    tglSelesai: '31 Agustus 2026',
    alamatCuti: 'Makassar',
    telpon: '087841029030',
    tglSurat: '29 Agustus 2026',
  });
  const compactResi = encodeCutiDecisionCompact({
    pertimbanganAtasan: 'DISETUJUI',
    keputusanPejabat: 'DITANGGUHKAN',
    catatanN2Sisa: '0',
    catatanN1Sisa: '2',
    catatanNSisa: '12',
  });
  assert.ok(compactResi.length <= 120);
  assert.deepEqual(parseCutiDecisionCompact(compactResi), {
    pertimbanganAtasan: 'DISETUJUI',
    keputusanPejabat: 'DITANGGUHKAN',
    catatanN2Sisa: '0',
    catatanN1Sisa: '2',
    catatanNSisa: '12',
  });

  const parsed = parseCutiMeta(
    { siswaRekomendasi: encoded, nomorResi: compactResi },
    DEFAULT_TTD_CONFIG
  );
  assert.equal(parsed.nama, 'Hasnawati Mahmuri');
  assert.equal(parsed.jenisCutiId, '5');
  assert.equal(parsed.pertimbanganAtasan, 'DISETUJUI');
  assert.equal(parsed.keputusanPejabat, 'DITANGGUHKAN');
  assert.equal(parsed.catatanNSisa, '12');
  assert.equal(parsed.atasanNama, DEFAULT_TTD_CONFIG.kepalaNama);
  assert.equal(parsed.pejabatNama, 'Dr. H. Muhammad, S.Ag.,M.Ag');
});

test('convertCopiedTemplateText converts blank identity lines and detects exact required form fields', () => {
  const raw = [
    'SURAT KETERANGAN BERKELAKUAN BAIK',
    'Yang bertanda tangan di bawah ini menerangkan bahwa:',
    'Nama Lengkap : ..........',
    'NISN : ____',
    'NIP : ____',
    'Pangkat / Golongan : ...',
    'Nama Orang Tua / Wali : ____',
    'Tempat, Tanggal Lahir : [isi]',
    'Kelas : ',
    'Instansi : MAN 2 Kota Makassar',
    'Untuk keperluan [keperluan].',
  ].join('\n');

  const res = convertCopiedTemplateText(raw);
  assert.equal(res.suggestedJudul, 'SURAT KETERANGAN BERKELAKUAN BAIK');
  assert.ok(res.text.includes('Nama Lengkap : {nama}'));
  assert.ok(res.text.includes('NISN : {nisn}'));
  assert.ok(res.text.includes('NIP : {nip}'));
  assert.ok(res.text.includes('Pangkat / Golongan : {pangkat_golongan}'));
  assert.ok(res.text.includes('Nama Orang Tua / Wali : {nama_ortu}'));
  assert.ok(res.text.includes('Tempat, Tanggal Lahir : {ttl}'));
  assert.ok(res.text.includes('Kelas : {kelas}'));
  // Fixed template line must stay untouched
  assert.ok(res.text.includes('Instansi : MAN 2 Kota Makassar'));
  assert.ok(res.text.includes('Untuk keperluan {keperluan}.'));

  const d = detectTemplateFields(res.text);
  assert.equal(d.hasNama, true);
  assert.equal(d.useIdentitas, false);
  assert.equal(d.useNisn, true);
  assert.equal(d.useNip, true);
  assert.equal(d.usePangkatGolongan, true);
  assert.equal(d.useNamaOrtu, true);
  assert.equal(d.useTtl, true);
  assert.equal(d.useKelas, true);
  assert.equal(d.useKeperluan, true);
  assert.equal(d.useInstansi, false);
  assert.equal(d.useAlamat, false);
  assert.equal(d.useTahun, false);
  assert.equal(d.useWaktu, false);
});

test('encodeCustomFieldsMeta / parseCustomFieldsMeta round-trip and buildLetterBodyContent expands new identity tokens', () => {
  const encoded = encodeCustomFieldsMeta({
    nisn: '0081234567',
    nip: '198505122010011005',
    pangkatGolongan: 'Penata Tk. I / III/d',
  });
  assert.deepEqual(parseCustomFieldsMeta(encoded), {
    nisn: '0081234567',
    nip: '198505122010011005',
    pangkatGolongan: 'Penata Tk. I / III/d',
  });
  assert.deepEqual(parseCustomFieldsMeta('bukan metadata custom'), {
    nisn: '',
    nip: '',
    pangkatGolongan: '',
  });

  const req: LetterRequest = {
    ...baseRequest,
    id: 'SR-CUSTOM-1',
    jenis: 'Surat Keterangan Khusus',
    customTemplateId: 'tpl-1',
    nama: 'Ahmad Fauzi',
    identitas: '0081234567',
    namaOrtu: 'H. Abdul Rahman',
    siswaRekomendasi: encoded,
  };
  const meta = buildLetterBodyContent(req, [
    {
      id: 'tpl-1',
      nama: 'Surat Keterangan Khusus',
      judul: 'SURAT KETERANGAN KHUSUS',
      kode: 'PP.00.6',
      lblNama: 'Nama',
      lblIdentitas: 'NISN',
      lblKeperluan: 'Keperluan',
      lblWaktu: 'Tanggal',
      useIdentitas: false,
      useKelas: false,
      useTahun: false,
      useTtl: false,
      useAlamat: false,
      useInstansi: false,
      useKeperluan: false,
      useWaktu: false,
      isi: 'Nama : {nama}\nNISN : {nisn}\nNIP : {nip}\nPangkat / Golongan : {pangkat_golongan}\nNama Orang Tua / Wali : {nama_ortu}',
    },
  ]);
  assert.equal(meta.isCustom, true);
  assert.ok(meta.customIsi.includes('NISN : 0081234567'));
  assert.ok(meta.customIsi.includes('NIP : 198505122010011005'));
  assert.ok(meta.customIsi.includes('Pangkat / Golongan : Penata Tk. I / III/d'));
  assert.ok(meta.customIsi.includes('Nama Orang Tua / Wali : H. Abdul Rahman'));
});

test('Dumas helpers detect jenis, exclude from outgoing PDF, and round-trip metadata safely', () => {
  assert.equal(isDumasJenis('Dumas (Aduan Masyarakat)'), true);
  assert.equal(isDumasJenis('Formulir Pengaduan Masyarakat'), true);
  assert.equal(isDumasJenis('Surat Rekomendasi'), false);
  assert.equal(isDownloadableKeluarJenis('Dumas (Aduan Masyarakat)'), false);

  const encoded = encodeDumasMeta({
    tanggalAduan: '29 Desember 2026',
    kejadian: 'Pelayanan loket cukup lama saat jam istirahat.',
    saran: 'Mohon disediakan informasi jam layanan yang lebih jelas.',
  });
  assert.ok(encoded.length <= 4000);

  const parsed = parseDumasMeta({
    nama: 'Siti Aminah',
    kontak: '081234567890',
    keperluan: 'Informasi jam pelayanan loket',
    tanggalPengajuan: '29 Desember 2026',
    siswaRekomendasi: encoded,
  });
  assert.deepEqual(parsed, {
    tanggalAduan: '29 Desember 2026',
    nama: 'Siti Aminah',
    kontak: '081234567890',
    hal: 'Informasi jam pelayanan loket',
    kejadian: 'Pelayanan loket cukup lama saat jam istirahat.',
    saran: 'Mohon disediakan informasi jam layanan yang lebih jelas.',
  });
});

test('Surat Tugas Guru/Pegawai helpers encode, parse, and format content accurately', () => {
  assert.equal(getDefaultKodeForJenis('Surat Tugas Guru/Pegawai'), 'KP.01.2');
  assert.equal(isDownloadableKeluarJenis('Surat Tugas Guru/Pegawai'), true);

  const encoded = encodeSuratTugasMeta({
    dasar: 'Surat Kemenag Kota Makassar Nomor B-33169/Kk.21.12/1/OT.00/12/2026',
    pegawai: [
      { nama: 'Hj. Kamariah Rahman, S.Pd., M.Pd.', nip: '197401012007012047', pangkatGol: 'Pembina/IV/a' },
      { nama: 'Hj. Syamsiah, S.Pd., M.M.', nip: '197406052007102002', pangkatGol: 'Pembina/IV/a' },
    ],
    hariTanggal: 'Selasa, 29 Desember 2026',
    waktu: 'Pukul 08.00 WITA s.d. Selesai',
    tempat: 'Pondok Pesantren Puteri Ummul Mukminin',
  });
  assert.ok(encoded.length <= 4000);

  const req = {
    ...baseRequest,
    jenis: 'Surat Tugas Guru/Pegawai',
    nama: 'Hj. Kamariah Rahman, S.Pd., M.Pd.',
    identitas: '197401012007012047',
    keperluan: 'Menindaklanjuti SK Wali Kota Makassar Nomor 400/586 Tahun 2026',
    siswaRekomendasi: encoded,
    tglPenelitian: 'Selasa, 29 Desember 2026',
    lombaJamMulai: 'Pukul 08.00 WITA s.d. Selesai',
    alamat: 'Pondok Pesantren Puteri Ummul Mukminin',
  };

  const data = buildSuratTugasContentData(req);
  assert.equal(data.pegawai.length, 2);
  assert.ok(data.menimbang.endsWith(':'));
  assert.ok(data.dasar.endsWith(', maka dengan ini :'));
  assert.equal(data.hariTanggal, 'Selasa, 29 Desember 2026');
  assert.equal(data.waktu, 'Pukul 08.00 WITA s.d. Selesai');
  assert.equal(data.tempat, 'Pondok Pesantren Puteri Ummul Mukminin');

  const meta = buildLetterBodyContent(req, []);
  assert.equal(meta.judul, 'SURAT TUGAS');
});

test('Surat Tugas Guru/Pegawai (Tanpa Dasar Surat) formats 3-column template accurately', () => {
  const jenis = 'Surat Tugas Guru/Pegawai (Tanpa Dasar Surat)';
  assert.equal(getDefaultKodeForJenis(jenis), 'KP.01.2');
  assert.equal(isDownloadableKeluarJenis(jenis), true);

  const encoded = encodeSuratTugasMeta({
    dasar: '',
    pegawai: [
      { nama: 'Nursakinah, S.Pd., M.Pd.', nip: '', pangkatGol: 'Pembina Tk I/IV/b' },
      { nama: 'Dewi Rahma, S.Pd.', nip: '', pangkatGol: '' },
    ],
    hariTanggal: 'Kamis s.d. Jumat, 3 – 4 September 2026',
    waktu: 'Pukul 13:00 s.d. selesai',
    tempat: 'Bumi Perkemahan Caddika Gowa',
  });

  const req = {
    ...baseRequest,
    jenis,
    nama: 'Nursakinah, S.Pd., M.Pd.',
    identitas: '',
    keperluan: 'Dalam rangka kegiatan Perkemahan Pramuka Madrasah Se-Sulawesi Selatan',
    siswaRekomendasi: encoded,
    tglPenelitian: 'Kamis s.d. Jumat, 3 – 4 September 2026',
    lombaJamMulai: 'Pukul 13:00 s.d. selesai',
    alamat: 'Bumi Perkemahan Caddika Gowa',
  };

  const data = buildSuratTugasTanpaDasarContentData(req);
  assert.equal(
    data.pembuka,
    'Dalam rangka kegiatan Perkemahan Pramuka Madrasah Se-Sulawesi Selatan, Kepala Madrasah memberikan tugas kepada:'
  );
  assert.equal(data.pegawai.length, 2);
  assert.equal(data.pegawai[0].pangkatGol, 'Pembina Tk I/IV/b');
  assert.equal(data.pegawai[1].pangkatGol, '-');
  assert.equal(data.kalimatJadwal, 'Yang kegiatan tersebut akan dilaksanakan pada:');
  assert.equal(data.hariTanggal, 'Kamis s.d. Jumat, 3 – 4 September 2026');
  assert.equal(data.waktu, 'Pukul 13:00 s.d. selesai');
  assert.equal(data.tempat, 'Bumi Perkemahan Caddika Gowa');
  assert.equal(
    data.penutup,
    'Demikian surat tugas ini diberikan, untuk dilaksanakan dengan penuh tanggung jawab.'
  );

  const meta = buildLetterBodyContent(req, []);
  assert.equal(meta.judul, 'SURAT TUGAS');
});

test('Legalisasi Sertifikat Akreditasi Madrasah uses legalisasi workflow with tailored stage texts', () => {
  const jenis = 'Legalisasi Sertifikat Akreditasi Madrasah';
  assert.equal(isLegalisasiJenis(jenis), true);
  assert.equal(isDownloadableKeluarJenis(jenis), false);

  const pickup = parseLegalisasiMeta({
    jenis,
    jumlahRangkap: '3',
    mekanismePengambilan: 'Datang ke MAN 2 Kota Makassar',
  });
  const kurir = parseLegalisasiMeta({
    jenis,
    jumlahRangkap: '10',
    mekanismePengambilan: 'Dikirimkan ke Alamat (Kurir / Ekspedisi)',
  });
  assert.equal(pickup.isAkreditasi, true);
  assert.equal(kurir.isAkreditasi, true);

  for (const meta of [pickup, kurir]) {
    for (const stage of [1, 2, 3, 4] as const) {
      const txt = getLegalisasiStageText(stage, meta);
      assert.ok(txt.length <= 140, `Akreditasi stage ${stage} exceeds 140 chars (${txt.length}): ${txt}`);
      assert.equal(getTrackingStageNumber(txt, 'LEGALISIR'), stage);
    }
  }
  assert.match(getLegalisasiStageText(1, pickup), /sertifikat akreditasi/i);
  assert.match(getLegalisasiCatatanPublik(2, pickup), /sertifikat akreditasi/i);
  assert.equal(getLegalisasiCatatanPublik(2, kurir), '');
});

test('buildLulusContentData matches official Surat Keterangan Lulus PDF format', () => {
  const data = buildLulusContentData(
    {
      ...baseRequest,
      jenis: 'Surat Keterangan Lulus',
      nama: 'Nailul Izzah',
      namaOrtu: 'Suaib Habsyi',
      ttl: 'Makassar, 31 Juli 2008',
      identitas: '0081777109',
      tahunAjaran: '2025/2026',
    },
    DEFAULT_TTD_CONFIG
  );
  assert.deepEqual(data.siswaRows, [
    ['Nama', 'Nailul Izzah'],
    ['Nama Orang Tua', 'Suaib Habsyi'],
    ['Tempat,tanggal lahir', 'Makassar, 31 Juli 2008'],
    ['NISN', '0081777109'],
    ['NPSN', '40320484'],
  ]);
  assert.equal(
    data.isiUtama,
    'Berdasarkan hasil rapat kelulusan, yang bersangkutan di atas dinyatakan LULUS dari MAN 2 Kota Makassar pada tahun pelajaran 2025/2026.'
  );
  assert.equal(
    data.penutup,
    'Demikian surat keterangan ini diberikan untuk dipergunakan seperlunya.'
  );
});

test('buildBerkelakuanBaikContentData matches official Surat Keterangan Berkelakuan Baik PDF format', () => {
  const req = {
    ...baseRequest,
    jenis: 'Surat Keterangan Berkelakuan Baik',
    nama: 'Muhammad Rizky',
    ttl: 'Makassar, 10 Mei 2008',
    identitas: '0081234567',
    alamat: 'Jl. Sultan Alauddin No. 105 Makassar',
    tahunAjaran: '2025/2026',
  };
  assert.equal(getDefaultKodeForJenis(req.jenis), 'PP.00.6');
  assert.equal(isDownloadableKeluarJenis(req.jenis), true);
  assert.equal(buildLetterBodyContent(req, []).judul, 'SURAT KETERANGAN BERKELAKUAN BAIK');

  const data = buildBerkelakuanBaikContentData(req, DEFAULT_TTD_CONFIG);
  assert.equal(
    data.pembuka,
    'Yang bertanda tangan di bawah ini Kepala Madrasah Aliyah Negeri 2 Kota Makassar :'
  );
  assert.deepEqual(data.siswaRows, [
    ['Nama', 'Muhammad Rizky'],
    ['Tempat/tanggal lahir', 'Makassar, 10 Mei 2008'],
    ['NISN', '0081234567'],
    ['Alamat', 'Jl. Sultan Alauddin No. 105 Makassar'],
  ]);
  assert.equal(
    data.isiUtama,
    'Benar adalah murid Madrasah Aliyah Negeri 2 Kota Makassar Tahun Pelajaran 2025/2026 dengan berdasarkan keterangan dan laporan, sepanjang pengetahuan kami, yang bersangkutan \u201CBerkelakuan Baik\u201D dan tidak terlibat suatu kegiatan yang dilarang pemerintah.'
  );
  assert.equal(
    data.penutup,
    'Demikian surat keterangan ini diberikan untuk dipergunakan seperlunya.'
  );
});

test('buildKesalahanIjazahContentData matches official Surat Keterangan Kesalahan Penulisan Ijazah PDF format', () => {
  const jenis = 'Surat Keterangan Kesalahan Penulisan Ijazah';
  assert.equal(getDefaultKodeForJenis(jenis), 'PP.006');
  assert.equal(isDownloadableKeluarJenis(jenis), true);

  const encoded = encodeKesalahanIjazahMeta({
    jenisKesalahan: 'Nama',
    rows: [
      {
        yangSalah: 'MUH AKRAM ZAKI IRFAN',
        yangBenar: 'MUHAMMAD AKRAM ZAKI IRFAN',
        keterangan: 'Sesuai Bukti Akta Kelahiran, KTP, Kartu Keluarga',
      },
    ],
  });
  assert.ok(encoded.length <= 4000);

  const req = {
    ...baseRequest,
    jenis,
    nama: 'Muhammad Akram Zaki Irfan',
    ttl: 'Makassar, 28 Mei 2004',
    namaOrtu: 'Muh. Dirman',
    identitas: '0041444806',
    keperluan: 'Nama',
    siswaRekomendasi: encoded,
  };
  assert.equal(buildLetterBodyContent(req, []).judul, 'SURAT KETERANGAN');

  const data = buildKesalahanIjazahContentData(req, DEFAULT_TTD_CONFIG);
  assert.equal(data.pembuka, 'Yang bertanda tangan di bawah ini :');
  assert.equal(data.subheadingSiswa, 'Menerangkan Bahwa :');
  assert.equal(data.pejabatRows[2][0], 'Pangkat/Gol.Ruang');
  assert.deepEqual(data.siswaRows, [
    ['Nama', 'Muhammad Akram Zaki Irfan'],
    ['Tempat /tanggal lahir', 'Makassar, 28 Mei 2004'],
    ['Nama Orang Tua', 'Muh. Dirman'],
    ['NISN', '0041444806'],
  ]);
  assert.equal(data.jenisKesalahan, 'Nama');
  assert.equal(
    data.kalimatKesalahan,
    'Benar terjadi kesalahan penulisan Nama pada Ijazah dengan perbaikan sebagai berikut :'
  );
  assert.deepEqual(data.rows, [
    {
      yangSalah: 'MUH AKRAM ZAKI IRFAN',
      yangBenar: 'MUHAMMAD AKRAM ZAKI IRFAN',
      keterangan: 'Sesuai Bukti Akta Kelahiran, KTP, Kartu Keluarga',
    },
  ]);
  assert.equal(
    data.penutup,
    'Demikian surat keterangan ini diberikan untuk digunakan sebagaimana mestinya.'
  );

  const newJenis = 'Surat Keterangan Kesalahan Penulisan Ijazah / Identitas Lainnya';
  assert.equal(getDefaultKodeForJenis(newJenis), 'PP.006');
  assert.equal(isDownloadableKeluarJenis(newJenis), true);
  const newEncoded = encodeKesalahanIjazahMeta({
    jenisKesalahan: '',
    rows: [
      {
        yangSalah: 'MUH AKRAM',
        yangBenar: 'MUHAMMAD AKRAM',
        keterangan: 'Sesuai Akta Kelahiran',
      },
    ],
  });
  const newReq = {
    ...baseRequest,
    jenis: newJenis,
    keperluan: '',
    siswaRekomendasi: newEncoded,
  };
  assert.equal(buildLetterBodyContent(newReq, []).judul, 'SURAT KETERANGAN');
  const newData = buildKesalahanIjazahContentData(newReq, DEFAULT_TTD_CONFIG);
  assert.equal(newData.jenisKesalahan, '');
  assert.equal(
    newData.kalimatKesalahan,
    'Benar terjadi kesalahan penulisan pada Ijazah / Identitas Lainnya dengan perbaikan sebagai berikut :'
  );
});

test('buildPerbaikanIdentitasContentData matches official Surat Keterangan Perbaikan Identitas format', () => {
  const jenis = 'Surat Keterangan Perbaikan Identitas';
  const encoded = encodePerbaikanIdentitasMeta({
    keteranganKesalahan: 'penulisan nama, tidak menggunakan tanda titik (.) di belakang nama pada ijazah',
    kolomHeader: 'NAMA',
    rows: [
      {
        yangSalah: 'MUHAMMAD TAUFIQURRAHMAN RESPATI.',
        yangBenar: 'MUHAMMAD TAUFIQURRAHMAN RESPATI',
      },
    ],
  });
  const req = {
    ...baseRequest,
    jenis,
    nama: 'Muhammad Taufiqurrahman Respati',
    ttl: 'Makassar, 28 April 2008',
    namaOrtu: 'Yusri Respati, SH.',
    identitas: '0086722808',
    keperluan: 'penulisan nama, tidak menggunakan tanda titik (.) di belakang nama pada ijazah',
    siswaRekomendasi: encoded,
  };
  assert.equal(buildLetterBodyContent(req, []).judul, 'SURAT KETERANGAN');

  const data = buildPerbaikanIdentitasContentData(req, DEFAULT_TTD_CONFIG);
  assert.equal(data.pembuka, 'Yang bertanda tangan di bawah ini:');
  assert.equal(data.subheadingSiswa, 'Menerangkan bahwa:');
  assert.equal(data.pejabatRows[2][0], 'Pangkat, Gol. Ruang');
  assert.deepEqual(data.siswaRows, [
    ['Nama', 'MUHAMMAD TAUFIQURRAHMAN RESPATI'],
    ['Tempat/Tanggal Lahir', 'Makassar, 28 April 2008'],
    ['Nama Orang Tua', 'Yusri Respati, SH.'],
    ['No. Induk', '0086722808'],
  ]);
  assert.equal(data.headerSalah, 'NAMA YANG SALAH');
  assert.equal(data.headerBenar, 'NAMA YANG BENAR');
  assert.equal(
    data.kalimatKesalahan,
    'Benar terjadi kesalahan penulisan nama, tidak menggunakan tanda titik (.) di belakang nama pada ijazah, dengan perbaikan sebagai berikut:'
  );
  assert.deepEqual(data.rows, [
    {
      yangSalah: 'MUHAMMAD TAUFIQURRAHMAN RESPATI.',
      yangBenar: 'MUHAMMAD TAUFIQURRAHMAN RESPATI',
    },
  ]);
  assert.equal(
    data.penutup,
    'Demikian surat keterangan ini diberikan untuk dipergunakan sebagaimana mestinya.'
  );

  const encoded3 = encodePerbaikanIdentitasMeta({
    keteranganKesalahan: 'penulisan nama pada ijazah',
    kolomHeader: 'NAMA',
    rows: [
      {
        yangSalah: 'MUH AKRAM',
        yangBenar: 'MUHAMMAD AKRAM',
        keterangan: 'Sesuai Bukti Akta Kelahiran, KTP, Kartu Keluarga',
      },
    ],
  });
  const data3 = buildPerbaikanIdentitasContentData(
    { ...baseRequest, jenis, siswaRekomendasi: encoded3 },
    DEFAULT_TTD_CONFIG
  );
  assert.deepEqual(data3.rows, [
    {
      yangSalah: 'MUH AKRAM',
      yangBenar: 'MUHAMMAD AKRAM',
      keterangan: 'Sesuai Bukti Akta Kelahiran, KTP, Kartu Keluarga',
    },
  ]);
});

test('1 MB upload constants and Firestore data URL chunk split/merge helpers', () => {
  assert.equal(MAX_UPLOAD_BYTES, 1024 * 1024);
  assert.equal(
    UPLOAD_FORMAT_GUIDE,
    'Agar tidak gagal unggah, gunakan PDF hasil simpan atau scan (bukan foto kamera langsung).'
  );

  // Small file fits in single document without chunking
  const smallPdf = `data:application/pdf;base64,${'A'.repeat(1000)}`;
  const smallSplit = splitDataUrlForFirestore(smallPdf);
  assert.equal(smallSplit.chunks, 0);
  assert.equal(smallSplit.head, smallPdf);
  assert.equal(smallSplit.tail, '');

  // Full 1 MB binary PDF base64 (~1,398,132 chars) splits safely into 2 parts
  const oneMbBase64Len = Math.ceil(MAX_UPLOAD_BYTES / 3) * 4;
  const oneMbPdf = `data:application/pdf;base64,${'B'.repeat(oneMbBase64Len)}`;
  assert.ok(oneMbPdf.length <= MAX_TOTAL_DATA_URL_CHARS);
  const split = splitDataUrlForFirestore(oneMbPdf);
  assert.equal(split.chunks, 1);
  assert.equal(split.head.length, DATA_URL_CHUNK_SIZE);
  assert.ok(split.head.startsWith('data:application/pdf;base64,'));
  assert.ok(split.tail.length > 0 && split.tail.length <= 750000);
  assert.equal(mergeDataUrlChunks(split.head, split.tail), oneMbPdf);

  // Over-limit payload rejects cleanly
  const tooLarge = `data:application/pdf;base64,${'C'.repeat(MAX_TOTAL_DATA_URL_CHARS)}`;
  assert.throws(() => splitDataUrlForFirestore(tooLarge), /1 MB/);
});

test('tab-delimited student row entries parse losslessly for Rekomendasi and Izin Lomba', () => {
  const serialized = [
    '1\tRaditya Ananta, Jr.\tXI-C',
    '2\tZahra Amalia - Putri\tXII - IPA 1',
  ].join('\n');
  const parsed = parseRekomendasiStudentsList({
    siswaRekomendasi: serialized,
    nama: '',
    kelas: '',
  });
  assert.deepEqual(parsed, [
    { nama: 'Raditya Ananta, Jr.', kelas: 'XI-C' },
    { nama: 'Zahra Amalia - Putri', kelas: 'XII - IPA 1' },
  ]);
});

test('tab-delimited PPL row entries parse losslessly with names and NIMs', () => {
  const serialized = [
    '1\tAhmad Fauzan, S.Pd.\t25903849501',
    '2\tSiti Aisyah - Putri\t25903849502',
  ].join('\n');
  const parsed = parsePPLStudentsList({
    siswaRekomendasi: serialized,
    nama: '',
    identitas: '',
  });
  assert.deepEqual(parsed, [
    { nama: 'Ahmad Fauzan, S.Pd.', nim: '25903849501' },
    { nama: 'Siti Aisyah - Putri', nim: '25903849502' },
  ]);
});

test('buildPenelitianContentData formats Skripsi (S1), Tesis (S2), Disertasi (S3), Tugas Akhir (D3), and Tugas Kuliah with custom pekerjaan', () => {
  const cases: Array<[string, string]> = [
    ['S1', 'Skripsi (S1)'],
    ['S2', 'Tesis (S2)'],
    ['S3', 'Disertasi (S3)'],
    ['D3', 'Tugas Akhir (D3)'],
    ['Tugas Kuliah', 'Tugas Kuliah'],
  ];
  for (const [jenjang, expected] of cases) {
    const data = buildPenelitianContentData(
      {
        ...baseRequest,
        jenis: 'Surat Keterangan Telah Melakukan Penelitian',
        jenjang,
        namaOrtu: '',
        keperluan: 'Sistem Informasi Arsip Madrasah',
      },
      DEFAULT_TTD_CONFIG
    );
    assert.ok(data.pembuka.endsWith('yang bertanda tangan di bawah ini:'));
    assert.deepEqual(
      data.pejabatRows.map(([k]) => k),
      ['Nama', 'NIP', 'Pangkat/Golongan', 'Jabatan']
    );
    assert.deepEqual(
      data.penelitiRows.map(([k]) => k),
      ['Nama', 'Tempat, Tanggal Lahir', 'NIM', 'Pekerjaan', 'Alamat']
    );
    assert.deepEqual(data.penelitiRows[3], ['Pekerjaan', 'Mahasiswa']);
    assert.ok(data.isiUtama.startsWith('Benar telah melaksanakan penelitian'));
    assert.ok(data.isiUtama.includes(`penyusunan ${expected} dengan judul`));
  }

  const customJob = buildPenelitianContentData(
    {
      ...baseRequest,
      jenis: 'Surat Keterangan Telah Melakukan Penelitian',
      jenjang: 'S2',
      namaOrtu: 'Dosen / Peneliti',
      keperluan: 'Evaluasi Kurikulum Madrasah',
    },
    DEFAULT_TTD_CONFIG
  );
  assert.deepEqual(customJob.penelitiRows[3], ['Pekerjaan', 'Dosen / Peneliti']);
});

test('formatCompactIncomingNoReg strips 6-digit date segments cleanly', () => {
  assert.equal(formatCompactIncomingNoReg('MSK-261230-001'), 'MSK-001');
  assert.equal(formatCompactIncomingNoReg('MTS-261230-012'), 'MTS-012');
  assert.equal(formatCompactIncomingNoReg('MSK-001'), 'MSK-001');
  assert.equal(formatCompactIncomingNoReg('001'), '001');
  assert.equal(formatCompactIncomingNoReg(''), '');
});

test('Super Admin and Admin Terbatas RBAC helpers enforce permission scoping and hide system menus', () => {
  // normalizeAdminPermissions dedupes, drops unknown values, preserves canonical order
  assert.deepEqual(
    normalizeAdminPermissions(['hapus_data', 'invalid_perm', 'disposisi_surat', 'hapus_data']),
    ['disposisi_surat', 'hapus_data']
  );
  assert.deepEqual(normalizeAdminPermissions(undefined), []);

  const superAdminSession = {
    uid: 'u1',
    email: 'super@man2.sch.id',
    emailVerified: true,
    displayName: 'Super Admin',
    photoURL: null,
    role: 'admin' as const,
    staffName: 'Super Admin',
  };
  const bootstrappedSession = {
    ...superAdminSession,
    email: 'deeraa384@gmail.com',
    role: 'admin_terbatas' as const,
    permissions: [],
  };
  const limitedPrintOnly = {
    ...superAdminSession,
    email: 'terbatas@man2.sch.id',
    role: 'admin_terbatas' as const,
    permissions: ['buat_cetak_surat' as const],
  };
  const limitedDisposeOnly = {
    ...superAdminSession,
    email: 'disposisi@man2.sch.id',
    role: 'admin_terbatas' as const,
    permissions: ['disposisi_surat' as const],
  };
  const limitedEmpty = {
    ...superAdminSession,
    email: 'kosong@man2.sch.id',
    role: 'admin_terbatas' as const,
    permissions: [],
  };
  const pejabatSession = {
    ...superAdminSession,
    email: 'pejabat@man2.sch.id',
    role: 'pejabat' as const,
    staffName: 'Wakamad Humas',
  };
  const penerimaSession = {
    ...superAdminSession,
    email: 'pembina@man2.sch.id',
    role: 'penerima' as const,
    staffName: 'Pembina OSIS',
  };

  // hasAdminPermission
  assert.equal(hasAdminPermission(superAdminSession, 'hapus_data'), true);
  assert.equal(hasAdminPermission(bootstrappedSession, 'hapus_data'), true);
  assert.equal(hasAdminPermission(limitedPrintOnly, 'buat_cetak_surat'), true);
  assert.equal(hasAdminPermission(limitedPrintOnly, 'hapus_data'), false);
  assert.equal(hasAdminPermission(limitedPrintOnly, 'disposisi_surat'), false);
  assert.equal(hasAdminPermission(pejabatSession, 'disposisi_surat'), false);
  assert.equal(hasAdminPermission(penerimaSession, 'disposisi_surat'), false);
  assert.equal(hasAdminPermission(penerimaSession, 'kelola_surat'), false);
  assert.equal(hasAdminPermission(penerimaSession, 'hapus_data'), false);
  assert.equal(hasAdminPermission(null, 'kelola_surat'), false);

  // canAccessAdminTab: Admin Terbatas NEVER sees akun or ttd
  assert.equal(canAccessAdminTab(superAdminSession, 'akun'), true);
  assert.equal(canAccessAdminTab(superAdminSession, 'ttd'), true);
  assert.equal(canAccessAdminTab(limitedPrintOnly, 'akun'), false);
  assert.equal(canAccessAdminTab(limitedPrintOnly, 'ttd'), false);
  assert.equal(canAccessAdminTab(limitedPrintOnly, 'admin'), false);
  assert.equal(canAccessAdminTab(limitedPrintOnly, 'req-admin'), true);
  assert.equal(canAccessAdminTab(limitedPrintOnly, 'balasan-admin'), true);
  assert.equal(canAccessAdminTab(limitedPrintOnly, 'template'), true);
  assert.equal(canAccessAdminTab(limitedPrintOnly, 'cuti-admin'), true);
  assert.equal(canAccessAdminTab(limitedPrintOnly, 'dumas-admin'), false);
  assert.equal(canAccessAdminTab(limitedPrintOnly, 'profil'), true);

  assert.equal(canAccessAdminTab(limitedDisposeOnly, 'admin'), true);
  assert.equal(canAccessAdminTab(limitedDisposeOnly, 'req-admin'), false);
  assert.equal(canAccessAdminTab(limitedDisposeOnly, 'template'), false);
  assert.equal(canAccessAdminTab(limitedDisposeOnly, 'akun'), false);
  assert.equal(canAccessAdminTab(limitedDisposeOnly, 'ttd'), false);

  // canAccessAdminTab for penerima
  assert.equal(canAccessAdminTab(penerimaSession, 'admin'), false);
  assert.equal(canAccessAdminTab(penerimaSession, 'req-admin'), false);
  assert.equal(canAccessAdminTab(penerimaSession, 'akun'), false);
  assert.equal(canAccessAdminTab(penerimaSession, 'ttd'), false);

  // getDefaultAdminTab
  assert.equal(getDefaultAdminTab(superAdminSession), 'admin');
  assert.equal(getDefaultAdminTab(limitedDisposeOnly), 'admin');
  assert.equal(getDefaultAdminTab(limitedPrintOnly), 'req-admin');
  assert.equal(getDefaultAdminTab(limitedEmpty), 'profil');
  assert.equal(getDefaultAdminTab(pejabatSession), 'pejabat');
  assert.equal(getDefaultAdminTab(penerimaSession), 'penerima');

  // getStaffRoleLabel
  assert.equal(getStaffRoleLabel('admin'), 'Super Admin');
  assert.equal(getStaffRoleLabel('admin_terbatas'), 'Admin Terbatas');
  assert.equal(getStaffRoleLabel('pejabat'), 'Pejabat');
  assert.equal(getStaffRoleLabel('penerima'), 'Penerima');
});

test('Izin Keluar Meninggalkan Kelas/Madrasah helpers format exact letter fields and admin tab RBAC', () => {
  assert.equal(isIzinKeluarJenis('Surat Izin Keluar Madrasah Murid'), true);
  assert.equal(isIzinKeluarJenis('Surat Izin Keluar Madrasah Siswa'), true);
  assert.equal(isIzinKeluarJenis('Surat Keterangan Aktif Murid'), false);

  assert.equal(formatSlashDateIndo('2025-07-21'), '21/07/2025');
  assert.equal(formatSlashDateIndo('21/07/2025'), '21/07/2025');

  const encoded = encodeIzinKeluarMeta({
    transport: 'Mobil',
    atasPermintaan: 'Orang Tua',
    tanggalSurat: '2025-07-21',
    waliKelas: 'Dewi Rahmah',
    guruMapel: 'Muhammad Iqbal',
    mataPelajaran: 'Bhs Arab',
  });
  const parsed = parseIzinKeluarMeta({ siswaRekomendasi: encoded });
  assert.equal(parsed.transport, 'Mobil');
  assert.equal(parsed.atasPermintaan, 'Orang Tua');
  assert.equal(parsed.tanggalSurat, '21/07/2025');
  assert.equal(parsed.waliKelas, 'Dewi Rahmah');
  assert.equal(parsed.guruMapel, 'Muhammad Iqbal');
  assert.equal(parsed.mataPelajaran, 'Bhs Arab');

  const req = {
    id: 'RQ-IZIN-1',
    jenis: 'Surat Izin Keluar Madrasah Murid',
    nama: 'Muh. Al-Fadil Muhaimin',
    identitas: '',
    kelas: 'X.D Informatika',
    keperluan: 'Keperluan Keluarga',
    jamKeluar: '13.00',
    izinHariTanggal: '21/07/2025',
    siswaRekomendasi: encoded,
  } as LetterRequest;
  const content = buildIzinKeluarContentData(req);
  assert.equal(content.judul, 'SURAT KETERANGAN IZIN MENINGGALKAN KELAS/MADRASAH');
  assert.equal(content.subheading, 'Bahwa siswa');
  assert.equal(content.penutup, 'Benar telah diizinkan pulang/ keluar.');
  assert.equal(content.tanggalSurat, '21/07/2025');
  assert.equal(content.rows.length, 7);
  assert.deepEqual(content.rows[0], ['Nama', 'Muh. Al-Fadil Muhaimin']);
  assert.deepEqual(content.rows[1], ['NIS', '']);
  assert.deepEqual(content.rows[2], ['Kelas/ Jurusan', 'X.D Informatika']);
  assert.deepEqual(content.rows[3], ['Keperluan', 'Keperluan Keluarga']);
  assert.deepEqual(content.rows[4], ['Transport', 'Mobil']);
  assert.deepEqual(content.rows[5], ['Jam Keluar', '13.00']);
  assert.deepEqual(content.rows[6], ['Atas Permintaan', 'Orang Tua']);
  assert.equal(content.waliKelas, 'Dewi Rahmah');
  assert.equal(content.guruMapel, 'Muhammad Iqbal');
  assert.equal(content.mataPelajaran, 'Bhs Arab');
  assert.equal(content.pemintaIzin, 'Muh. Al-Fadil Muhaimin');

  const body = buildLetterBodyContent(req, []);
  assert.equal(body.judul, 'SURAT KETERANGAN IZIN MENINGGALKAN KELAS/MADRASAH');

  const superAdmin = {
    uid: 'u1',
    email: 'super@man2.sch.id',
    emailVerified: true,
    displayName: 'Super Admin',
    photoURL: null,
    role: 'admin' as const,
    staffName: 'Super Admin',
  };
  const limitedPrintOnly = {
    ...superAdmin,
    email: 'terbatas@man2.sch.id',
    role: 'admin_terbatas' as const,
    permissions: ['buat_cetak_surat' as const],
  };
  const limitedDisposeOnly = {
    ...superAdmin,
    email: 'disposisi@man2.sch.id',
    role: 'admin_terbatas' as const,
    permissions: ['disposisi_surat' as const],
  };
  assert.equal(canAccessAdminTab(superAdmin, 'izin-keluar-admin'), true);
  assert.equal(canAccessAdminTab(limitedPrintOnly, 'izin-keluar-admin'), true);
  assert.equal(canAccessAdminTab(limitedDisposeOnly, 'izin-keluar-admin'), false);
});
