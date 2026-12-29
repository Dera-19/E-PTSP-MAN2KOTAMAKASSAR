import jsPDF from 'jspdf';
import {
  CUTI_JENIS_OPTIONS,
  CutiConfig,
  CutiKeputusan,
  CutiMeta,
  LetterRequest,
  MAX_DATA_URL_CHARS,
  TtdConfig,
} from '../types';
import { parseCutiMeta } from './letterLogic';

function drawCheckmark(doc: jsPDF, cx: number, cy: number, size = 2.6) {
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.45);
  doc.line(cx - size * 0.45, cy, cx - size * 0.1, cy + size * 0.38);
  doc.line(cx - size * 0.1, cy + size * 0.38, cx + size * 0.5, cy - size * 0.38);
  doc.setLineWidth(0.25);
}

function drawCheckbox(doc: jsPDF, x: number, y: number, checked: boolean, size = 3.0) {
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.25);
  doc.rect(x, y, size, size);
  if (checked) {
    drawCheckmark(doc, x + size / 2, y + size / 2, size * 0.9);
  }
}

function drawOuterCell(doc: jsPDF, x: number, y: number, w: number, h: number) {
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.25);
  doc.rect(x, y, w, h);
}

export function buildCutiPdfDoc(
  req: Partial<LetterRequest>,
  ttdConfig: TtdConfig,
  overrideMeta?: Partial<CutiMeta>,
  cutiConfig?: Partial<CutiConfig> | null
): { doc: jsPDF; fileName: string } {
  const base = parseCutiMeta(req, ttdConfig, cutiConfig);
  const meta: CutiMeta = { ...base, ...(overrideMeta || {}) };

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth(); // 210
  const left = 13;
  const tableW = pageWidth - left * 2; // 184

  doc.setTextColor(0, 0, 0);
  doc.setDrawColor(0, 0, 0);

  // ==================== HEADER KANAN ATAS (ANAK LAMPIRAN 1.b) ====================
  const hdrX = 96;
  let y = 13;
  doc.setFont('times', 'normal');
  doc.setFontSize(8.2);
  doc.text('ANAK LAMPIRAN 1.b', hdrX, y);
  y += 3.5;
  doc.text('PERATURAN BADAN KEPEGAWAIAN NEGARA REPUBLIK INDONESIA', hdrX, y);
  y += 3.5;
  doc.text('NOMOR 24 TAHUN 2017', hdrX, y);
  y += 3.5;
  doc.text('TENTANG TATA CARA PEMBERIAN CUTI PEGAWAI NEGERI SIPIL', hdrX, y);
  y += 5.5;

  doc.setFontSize(9.2);
  doc.text(`Makassar, ${meta.tglSurat || '-'}`, hdrX, y);
  y += 5.5;
  doc.text('Kepada', hdrX, y);
  y += 4.0;
  doc.text('Yth. Kepala Kantor Kementerian Agama Kota Makassar', hdrX, y);
  y += 4.0;
  doc.text('di,', hdrX, y);
  y += 4.0;
  const tempatTxt = 'Tempat';
  const tempatX = hdrX + 12;
  doc.text(tempatTxt, tempatX, y);
  const tempatW = doc.getTextWidth(tempatTxt);
  doc.setLineWidth(0.25);
  doc.line(tempatX, y + 0.7, tempatX + tempatW, y + 0.7);
  y += 8.0;

  // ==================== JUDUL ====================
  doc.setFont('times', 'bold');
  doc.setFontSize(11);
  doc.text('FORMULIR PERMINTAAN DAN PEMBERIAN CUTI', pageWidth / 2, y, { align: 'center' });
  y += 4.5;

  // ==================== I. DATA PEGAWAI ====================
  const sec1H = 4.6;
  const rowH = 4.4;
  drawOuterCell(doc, left, y, tableW, sec1H);
  doc.setFont('times', 'bold');
  doc.setFontSize(8.8);
  doc.text('I.     DATA PEGAWAI', left + 1.5, y + 3.2);
  y += sec1H;

  const c1 = 30;
  const c2 = 82;
  const c3 = 23;
  const c4 = tableW - c1 - c2 - c3; // 49
  const dataPegawaiRows: [string, string, string, string][] = [
    ['Nama', meta.nama || '-', 'NIP', meta.nip || '-'],
    ['Jabatan', meta.jabatan || '-', 'Masa Kerja', meta.masaKerja || '-'],
    ['Unit Kerja', meta.unitKerja || 'MAN 2 Kota Makassar', 'Gol/Pangkat', meta.golPangkat || '-'],
  ];

  doc.setFont('times', 'normal');
  doc.setFontSize(8.5);
  dataPegawaiRows.forEach(([l1, v1, l2, v2]) => {
    drawOuterCell(doc, left, y, c1, rowH);
    drawOuterCell(doc, left + c1, y, c2, rowH);
    drawOuterCell(doc, left + c1 + c2, y, c3, rowH);
    drawOuterCell(doc, left + c1 + c2 + c3, y, c4, rowH);
    doc.text(l1, left + 1.5, y + 3.1);
    doc.text(doc.splitTextToSize(v1, c2 - 3)[0] || '-', left + c1 + 1.5, y + 3.1);
    doc.text(l2, left + c1 + c2 + 1.5, y + 3.1);
    doc.text(doc.splitTextToSize(v2, c4 - 3)[0] || '-', left + c1 + c2 + c3 + 1.5, y + 3.1);
    y += rowH;
  });

  y += 3.0;

  // ==================== II. JENIS CUTI YANG DIAMBIL ** ====================
  drawOuterCell(doc, left, y, tableW, sec1H);
  doc.setFont('times', 'bold');
  doc.setFontSize(8.8);
  doc.text('II.    JENIS CUTI YANG DIAMBIL **', left + 1.5, y + 3.2);
  y += sec1H;

  const halfW = tableW / 2;
  const chkColW = 20;
  const lblColW = halfW - chkColW;
  const jenisPairs: [typeof CUTI_JENIS_OPTIONS[number], typeof CUTI_JENIS_OPTIONS[number]][] = [
    [CUTI_JENIS_OPTIONS[0], CUTI_JENIS_OPTIONS[1]],
    [CUTI_JENIS_OPTIONS[2], CUTI_JENIS_OPTIONS[3]],
    [CUTI_JENIS_OPTIONS[4], CUTI_JENIS_OPTIONS[5]],
  ];

  doc.setFont('times', 'normal');
  doc.setFontSize(8.5);
  jenisPairs.forEach(([leftOpt, rightOpt]) => {
    drawOuterCell(doc, left, y, lblColW, rowH);
    drawOuterCell(doc, left + lblColW, y, chkColW, rowH);
    drawOuterCell(doc, left + halfW, y, lblColW, rowH);
    drawOuterCell(doc, left + halfW + lblColW, y, chkColW, rowH);

    doc.text(leftOpt.label, left + 1.5, y + 3.1);
    drawCheckbox(doc, left + lblColW + (chkColW - 3.0) / 2, y + 0.7, meta.jenisCutiId === leftOpt.id, 3.0);

    doc.text(rightOpt.label, left + halfW + 1.5, y + 3.1);
    drawCheckbox(
      doc,
      left + halfW + lblColW + (chkColW - 3.0) / 2,
      y + 0.7,
      meta.jenisCutiId === rightOpt.id,
      3.0
    );
    y += rowH;
  });

  y += 3.0;

  // ==================== III. ALASAN CUTI ====================
  drawOuterCell(doc, left, y, tableW, sec1H);
  doc.setFont('times', 'bold');
  doc.setFontSize(8.8);
  doc.text('III.   ALASAN CUTI', left + 1.5, y + 3.2);
  y += sec1H;

  doc.setFont('times', 'normal');
  doc.setFontSize(8.5);
  const alasanLines = doc.splitTextToSize(meta.alasanCuti || '-', tableW - 4) as string[];
  const alasanH = Math.max(8.5, alasanLines.length * 3.8 + 2.5);
  drawOuterCell(doc, left, y, tableW, alasanH);
  alasanLines.forEach((ln, idx) => {
    doc.text(ln, left + 1.5, y + 3.4 + idx * 3.8);
  });
  y += alasanH + 3.0;

  // ==================== IV. LAMANYA CUTI ====================
  drawOuterCell(doc, left, y, tableW, sec1H);
  doc.setFont('times', 'bold');
  doc.setFontSize(8.8);
  doc.text('IV.    LAMANYA CUTI', left + 1.5, y + 3.2);
  y += sec1H;

  const lv = [16, 48, 28, 42, 10, tableW - 144]; // 40
  const lamaRowH = 5.4;
  let lx = left;
  const lamaCells = [
    'Selama',
    meta.lamaCuti || '-',
    'Mulai Tanggal',
    meta.tglMulai || '-',
    's/d',
    meta.tglSelesai || '-',
  ];
  doc.setFont('times', 'normal');
  doc.setFontSize(8.5);
  lamaCells.forEach((txt, idx) => {
    drawOuterCell(doc, lx, y, lv[idx], lamaRowH);
    const alignCenter = idx === 4;
    if (alignCenter) {
      doc.text(txt, lx + lv[idx] / 2, y + 3.6, { align: 'center' });
    } else {
      doc.text(doc.splitTextToSize(txt, lv[idx] - 3)[0] || '-', lx + 1.5, y + 3.6);
    }
    lx += lv[idx];
  });
  y += lamaRowH + 3.0;

  // ==================== V. CATATAN CUTI *** ====================
  drawOuterCell(doc, left, y, tableW, sec1H);
  doc.setFont('times', 'bold');
  doc.setFontSize(8.8);
  doc.text('V.     CATATAN CUTI ***', left + 1.5, y + 3.2);
  y += sec1H;

  const ctLeftW = 68;
  const ctRightW = tableW - ctLeftW; // 116
  const ctYearW = 19;
  const ctSisaW = 22;
  const ctKetW = ctLeftW - ctYearW - ctSisaW; // 27
  const ctRightLblW = 72;
  const ctRightValW = ctRightW - ctRightLblW;
  const cRowH = 4.2;

  doc.setFont('times', 'normal');
  doc.setFontSize(8.3);

  // Row 1: 1. CUTI TAHUNAN | 2. CUTI BESAR
  drawOuterCell(doc, left, y, ctLeftW, cRowH);
  doc.text('1. CUTI TAHUNAN', left + 1.5, y + 3.0);
  drawOuterCell(doc, left + ctLeftW, y, ctRightLblW, cRowH);
  doc.text('2. CUTI BESAR', left + ctLeftW + 1.5, y + 3.0);
  drawOuterCell(doc, left + ctLeftW + ctRightLblW, y, ctRightValW, cRowH);
  if (meta.catatanBesar) doc.text(meta.catatanBesar, left + ctLeftW + ctRightLblW + 1.5, y + 3.0);
  y += cRowH;

  // Row 2: Tahun | Sisa | Keterangan | 3. CUTI SAKIT
  drawOuterCell(doc, left, y, ctYearW, cRowH);
  doc.text('Tahun', left + ctYearW / 2, y + 3.0, { align: 'center' });
  drawOuterCell(doc, left + ctYearW, y, ctSisaW, cRowH);
  doc.text('Sisa', left + ctYearW + ctSisaW / 2, y + 3.0, { align: 'center' });
  drawOuterCell(doc, left + ctYearW + ctSisaW, y, ctKetW, cRowH);
  doc.text('Keterangan', left + ctYearW + ctSisaW + ctKetW / 2, y + 3.0, { align: 'center' });
  drawOuterCell(doc, left + ctLeftW, y, ctRightLblW, cRowH);
  doc.text('3. CUTI SAKIT', left + ctLeftW + 1.5, y + 3.0);
  drawOuterCell(doc, left + ctLeftW + ctRightLblW, y, ctRightValW, cRowH);
  if (meta.catatanSakit) doc.text(meta.catatanSakit, left + ctLeftW + ctRightLblW + 1.5, y + 3.0);
  y += cRowH;

  // Rows 3-5
  const catatanLeftRows: [string, string, string, string, string][] = [
    ['N-2', meta.catatanN2Sisa || '', meta.catatanN2Ket || '', '4. CUTI MELAHIRKAN', meta.catatanMelahirkan || ''],
    ['N-1', meta.catatanN1Sisa || '', meta.catatanN1Ket || '', '5. CUTI KARENA ALASAN PENTING', meta.catatanAlasanPenting || ''],
    ['N', meta.catatanNSisa || '', meta.catatanNKet || '', '6. CUTI DI LUAR TANGGUNGAN NEGARA', meta.catatanCltn || ''],
  ];
  catatanLeftRows.forEach(([thn, sisa, ket, rLbl, rVal]) => {
    drawOuterCell(doc, left, y, ctYearW, cRowH);
    doc.text(thn, left + 1.5, y + 3.0);
    drawOuterCell(doc, left + ctYearW, y, ctSisaW, cRowH);
    if (sisa) doc.text(sisa, left + ctYearW + ctSisaW / 2, y + 3.0, { align: 'center' });
    drawOuterCell(doc, left + ctYearW + ctSisaW, y, ctKetW, cRowH);
    if (ket) doc.text(doc.splitTextToSize(ket, ctKetW - 2)[0] || '', left + ctYearW + ctSisaW + 1.2, y + 3.0);

    drawOuterCell(doc, left + ctLeftW, y, ctRightLblW, cRowH);
    doc.text(rLbl, left + ctLeftW + 1.5, y + 3.0);
    drawOuterCell(doc, left + ctLeftW + ctRightLblW, y, ctRightValW, cRowH);
    if (rVal) doc.text(doc.splitTextToSize(rVal, ctRightValW - 2)[0] || '', left + ctLeftW + ctRightLblW + 1.5, y + 3.0);
    y += cRowH;
  });

  y += 3.0;

  // ==================== VI. ALAMAT SELAMA MENJALANKAN CUTI ====================
  drawOuterCell(doc, left, y, tableW, sec1H);
  doc.setFont('times', 'bold');
  doc.setFontSize(8.8);
  doc.text('VI.    ALAMAT SELAMA MENJALANKAN CUTI', left + 1.5, y + 3.2);
  y += sec1H;

  const addrW = 68;
  const telpW = 36;
  const sigColW = tableW - addrW - telpW; // 80
  const addrSubH = 4.2;
  const addrBodyH = 22.0;

  doc.setFont('times', 'normal');
  doc.setFontSize(8.5);
  drawOuterCell(doc, left, y, addrW, addrSubH);
  doc.text('Alamat Lengkap', left + addrW / 2, y + 3.0, { align: 'center' });
  drawOuterCell(doc, left + addrW, y, telpW, addrSubH);
  doc.text('Telpon', left + addrW + telpW / 2, y + 3.0, { align: 'center' });
  drawOuterCell(doc, left + addrW + telpW, y, sigColW, addrSubH + addrBodyH);

  // Body left & middle
  drawOuterCell(doc, left, y + addrSubH, addrW, addrBodyH);
  const addrLines = doc.splitTextToSize(meta.alamatCuti || '-', addrW - 3.5) as string[];
  addrLines.slice(0, 5).forEach((ln, idx) => {
    doc.text(ln, left + 1.5, y + addrSubH + 4.0 + idx * 3.8);
  });

  drawOuterCell(doc, left + addrW, y + addrSubH, telpW, addrBodyH);
  doc.text(meta.telpon || '-', left + addrW + 1.8, y + addrSubH + 4.0);

  // Right column signature: Hormat Saya
  const sigCenterX = left + addrW + telpW + sigColW / 2;
  doc.text('Hormat Saya,', sigCenterX, y + 3.8, { align: 'center' });
  doc.text(meta.nama || '-', sigCenterX, y + addrSubH + addrBodyH - 4.8, { align: 'center' });
  doc.text(`NIP. ${meta.nip || '-'}`, sigCenterX, y + addrSubH + addrBodyH - 1.3, { align: 'center' });

  y += addrSubH + addrBodyH + 3.5;

  // ==================== VII. PERTIMBANGAN ATASAN LANGSUNG ** ====================
  const drawDecisionSection = (
    title: string,
    selected: CutiKeputusan | undefined,
    catatan: string | undefined,
    signerTitle: string,
    signerNama: string,
    signerNip: string
  ) => {
    drawOuterCell(doc, left, y, tableW, sec1H);
    doc.setFont('times', 'bold');
    doc.setFontSize(8.8);
    doc.text(title, left + 1.5, y + 3.2);
    y += sec1H;

    const cols = [26, 36, 42, tableW - 104]; // 80
    const labels: { label: string; key: CutiKeputusan }[] = [
      { label: 'DISETUJUI', key: 'DISETUJUI' },
      { label: 'PERUBAHAN ****', key: 'PERUBAHAN' },
      { label: 'DITANGGUHKAN ****', key: 'DITANGGUHKAN' },
      { label: 'TIDAK DISETUJUI ****', key: 'TIDAK_DISETUJUI' },
    ];
    const lblH = 4.4;
    const markH = 4.8;
    doc.setFont('times', 'normal');
    doc.setFontSize(8.3);
    let dx = left;
    labels.forEach((col, i) => {
      drawOuterCell(doc, dx, y, cols[i], lblH);
      doc.text(col.label, dx + cols[i] / 2, y + 3.1, { align: 'center' });
      drawOuterCell(doc, dx, y + lblH, cols[i], markH);
      if (selected === col.key) {
        drawCheckmark(doc, dx + cols[i] / 2, y + lblH + markH / 2, 3.1);
      }
      dx += cols[i];
    });
    y += lblH + markH;

    const bodyH = 22.0;
    const leftNoteW = cols[0] + cols[1] + cols[2]; // 104
    const rightSigW = cols[3]; // 80
    drawOuterCell(doc, left, y, leftNoteW, bodyH);
    if (catatan && catatan.trim()) {
      const noteLines = doc.splitTextToSize(catatan.trim(), leftNoteW - 4) as string[];
      noteLines.slice(0, 5).forEach((ln, idx) => {
        doc.text(ln, left + 2, y + 4.2 + idx * 3.8);
      });
    }
    drawOuterCell(doc, left + leftNoteW, y, rightSigW, bodyH);
    const sCenterX = left + leftNoteW + rightSigW / 2;
    doc.setFontSize(8.7);
    doc.text(signerTitle, sCenterX, y + 4.2, { align: 'center' });
    doc.text(signerNama || '-', sCenterX, y + bodyH - 5.0, { align: 'center' });
    doc.text(signerNip ? `NIP. ${signerNip}` : '', sCenterX, y + bodyH - 1.4, { align: 'center' });
    y += bodyH + 3.5;
  };

  drawDecisionSection(
    'VII.   PERTIMBANGAN ATASAN LANGSUNG **',
    meta.pertimbanganAtasan,
    meta.catatanAtasan,
    meta.atasanLabel || 'Atasan Langsung',
    meta.atasanNama || '-',
    meta.atasanNip ?? ''
  );

  // ==================== VIII. KEPUTUSAN PEJABAT YANG BERWENANG ====================
  drawDecisionSection(
    'VIII.  KEPUTUSAN PEJABAT YANG BERWENANG MEMBERIKAN CUTI **',
    meta.keputusanPejabat,
    meta.catatanPejabat,
    meta.pejabatJabatan || 'KEPALA',
    meta.pejabatNama || '-',
    meta.pejabatNip ?? ''
  );

  // ==================== CATATAN KAKI ====================
  y += 1.0;
  doc.setFont('times', 'bolditalic');
  doc.setFontSize(8.2);
  const catatanHdr = 'Catatan :';
  doc.text(catatanHdr, left, y);
  doc.setLineWidth(0.25);
  doc.line(left, y + 0.6, left + doc.getTextWidth(catatanHdr), y + 0.6);
  y += 3.6;

  const footnotes: [string, string][] = [
    ['*', 'Coret yang tidak perlu'],
    ['**', 'Pilih salah satu dengan memberi tanda centang (v)'],
    ['***', 'diisi oleh pejabat yang menangani bidang kepegawaian sebelum PNS mengajukan Cuti'],
    ['****', 'diberi tanda centang dan alasannya,.'],
    ['N', '= Cuti tahun berjalan'],
    ['N-1', '= Sisa cuti 1 tahun sebelumnya'],
    ['N-2', '= Sisa cuti 2 tahun sebelumnya'],
  ];

  doc.setFont('times', 'italic');
  doc.setFontSize(7.9);
  footnotes.forEach(([mark, desc]) => {
    doc.text(mark, left + 1.5, y);
    if (mark === '**') {
      doc.text('Pilih salah satu dengan memberi tanda centang (', left + 13, y);
      const prefW = doc.getTextWidth('Pilih salah satu dengan memberi tanda centang (');
      drawCheckmark(doc, left + 13 + prefW + 1.6, y - 0.9, 2.2);
      doc.text(')', left + 13 + prefW + 3.4, y);
    } else {
      doc.text(desc, left + 13, y);
    }
    y += 3.3;
  });

  const safeName = (meta.nama || 'Pegawai').replace(/[^a-zA-Z0-9_-]/g, '_');
  return {
    doc,
    fileName: `Formulir_Cuti_${safeName}.pdf`,
  };
}

export function exportCutiPDF(
  req: Partial<LetterRequest>,
  ttdConfig: TtdConfig,
  overrideMeta?: Partial<CutiMeta>,
  cutiConfig?: Partial<CutiConfig> | null
): void {
  const { doc, fileName } = buildCutiPdfDoc(req, ttdConfig, overrideMeta, cutiConfig);
  doc.save(fileName);
}

export function buildCutiPdfDataUrl(
  req: Partial<LetterRequest>,
  ttdConfig: TtdConfig,
  overrideMeta?: Partial<CutiMeta>,
  cutiConfig?: Partial<CutiConfig> | null
): { fileName: string; fileType: string; fileData: string; tooLarge: boolean } {
  const { doc, fileName } = buildCutiPdfDoc(req, ttdConfig, overrideMeta, cutiConfig);
  const dataUrl = doc.output('datauristring');
  const normalized = dataUrl.startsWith('data:application/pdf;')
    ? dataUrl
    : `data:application/pdf;base64,${dataUrl.split(',')[1] || ''}`;
  return {
    fileName,
    fileType: 'application/pdf',
    fileData: normalized.length <= MAX_DATA_URL_CHARS ? normalized : '',
    tooLarge: normalized.length > MAX_DATA_URL_CHARS,
  };
}
