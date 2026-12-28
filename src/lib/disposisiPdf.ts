import jsPDF from 'jspdf';
import QRCode from 'qrcode';
import { IncomingLetter } from '../types';
import { hasAdminBalasSelesai, hasAtasanAcc, normalizeTindakLanjutSpelling } from './letterLogic';
import { getKemenagLogoDataUrl } from './logoKemenag';

export type DisposisiStatusSurat = 'Asli' | 'Tembusan' | '';
export type DisposisiSifatSurat = 'Rahasia' | 'Segera' | 'Penting' | 'Biasa';

export const DISPOSISI_KEPADA_LIST = [
  'Kepala Tata Usaha',
  'Waka Kurikulum',
  'Waka Kesiswaan',
  'Waka Sarpras',
  'Waka Humas',
  'P2MM',
  "Ketua Ma'had AL Qalam",
  'Ketua LDC',
] as const;

export const PETUNJUK_LEFT_LIST = [
  'Setuju',
  'Tolak',
  'Teliti & Pendapat',
  'Untuk diketahui',
  'Selesaikan',
  'Sesuai catatan',
  'Untuk perhatian',
  'Edarkan',
] as const;

export const PETUNJUK_RIGHT_LIST = [
  'Jawab',
  'Perbaiki',
  'Bicarakan dengan Saya',
  'Bicarakan bersama',
  'Ingatkan',
  'Simpan',
  'Disiapkan',
  'Harap dihadiri/diwakili',
] as const;

export interface LembarDisposisiOptions {
  statusSurat: DisposisiStatusSurat;
  sifatSurat: DisposisiSifatSurat;
  lampiran: string;
  kepada: string[];
  kepadaLainnya: string;
  petunjuk: string[];
  petunjukLainnya: string;
  catatan: string;
}

function matchKepadaFromText(text: string): string[] {
  const s = String(text || '').toLowerCase();
  const matched: string[] = [];
  if (s.includes('ktu') || s.includes('tata usaha')) matched.push('Kepala Tata Usaha');
  if (s.includes('kurikulum')) matched.push('Waka Kurikulum');
  if (s.includes('kesiswaan')) matched.push('Waka Kesiswaan');
  if (s.includes('sarpras')) matched.push('Waka Sarpras');
  if (s.includes('humas')) matched.push('Waka Humas');
  if (s.includes('p2mm')) matched.push('P2MM');
  if (s.includes("ma'had") || s.includes('mahad') || s.includes('qalam')) matched.push("Ketua Ma'had AL Qalam");
  if (s.includes('ldc')) matched.push('Ketua LDC');
  return matched;
}

export function buildDefaultDisposisiOptions(letter: IncomingLetter): LembarDisposisiOptions {
  if (letter.lembarDisposisi) {
    const saved = letter.lembarDisposisi;
    return {
      statusSurat: saved.statusSurat ?? 'Asli',
      sifatSurat: saved.sifatSurat ?? 'Biasa',
      lampiran: saved.lampiran ?? '',
      kepada: Array.isArray(saved.kepada) ? [...saved.kepada] : [],
      kepadaLainnya: saved.kepadaLainnya ?? '',
      petunjuk: Array.isArray(saved.petunjuk) ? [...saved.petunjuk] : [],
      petunjukLainnya: saved.petunjukLainnya ?? '',
      catatan: saved.catatan ?? '',
    };
  }
  const kepadaSet = new Set<string>();
  const rawTargets = [
    letter.tujuan,
    ...(letter.riwayat || []).map((r) => r.ke),
  ].filter(Boolean);

  let kepadaLainnya = '';
  rawTargets.forEach((t) => {
    const clean = String(t || '').trim();
    if (!clean || clean === 'Admin TU' || clean === 'Pemohon' || clean === 'Kamad' || clean === 'Kepala Madrasah') return;
    const hits = matchKepadaFromText(clean);
    if (hits.length > 0) {
      hits.forEach((h) => kepadaSet.add(h));
    } else if (!kepadaLainnya) {
      kepadaLainnya = clean;
    }
  });

  const petunjukSet = new Set<string>();
  if (hasAtasanAcc(letter)) petunjukSet.add('Setuju');
  if (letter.keputusanStatus === 'DITOLAK') petunjukSet.add('Tolak');
  if (hasAdminBalasSelesai(letter)) petunjukSet.add('Selesaikan');
  if (letter.keputusanCatatan?.trim()) petunjukSet.add('Sesuai catatan');
  if (letter.balasanAdminPesan?.trim()) petunjukSet.add('Jawab');

  const noteParts: string[] = [];
  if (letter.keputusanCatatan?.trim()) {
    const cleanKeputusan = normalizeTindakLanjutSpelling(letter.keputusanCatatan.trim());
    noteParts.push(
      letter.keputusanOleh
        ? `${letter.keputusanOleh}: ${cleanKeputusan}`
        : cleanKeputusan
    );
  }
  if (letter.balasanAdminPesan?.trim()) {
    const cleanBalasan = normalizeTindakLanjutSpelling(letter.balasanAdminPesan.trim());
    noteParts.push(
      letter.balasanAdminOleh
        ? `Balasan (${letter.balasanAdminOleh}): ${cleanBalasan}`
        : `Balasan: ${cleanBalasan}`
    );
  }

  return {
    statusSurat: 'Asli',
    sifatSurat: 'Biasa',
    lampiran: letter.fileName ? '1 Berkas' : '-',
    kepada: Array.from(kepadaSet),
    kepadaLainnya,
    petunjuk: Array.from(petunjukSet),
    petunjukLainnya: '',
    catatan: noteParts.join('\n'),
  };
}

function drawCheckbox(
  doc: jsPDF,
  x: number,
  yBaseline: number,
  checked: boolean,
  size = 3.2
): void {
  const topY = yBaseline - size + 0.45;
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.32);
  if (checked) {
    doc.setFillColor(0, 0, 0);
    doc.rect(x, topY, size, size, 'FD');
  } else {
    doc.rect(x, topY, size, size, 'S');
  }
}

function drawCompactKopPDF(doc: jsPDF, marginX: number, contentW: number): number {
  const logoSize = 23;
  const logoSidePadRatio = 15.5 / 400;
  const logoVisibleW = logoSize * (369 / 400);

  const lines = [
    { text: 'KEMENTERIAN AGAMA REPUBLIK INDONESIA', bold: true, size: 12.2, gap: 4.5 },
    { text: 'KANTOR KEMENTERIAN AGAMA KOTA MAKASSAR', bold: true, size: 10.2, gap: 4.4 },
    { text: 'MADRASAH ALIYAH NEGERI 2 KOTA MAKASSAR', bold: true, size: 11.4, gap: 4.2 },
    { text: 'Jalan Sultan Alauddin No. 105 Makassar 90221', bold: false, size: 8.8, gap: 3.8 },
    { text: 'Pos-el: man2kotamakassar@gmail.com   Laman: www.man2kotamakassar.sch.id', bold: false, size: 8.2, gap: 0 },
  ];

  let maxW = 0;
  lines.forEach((l) => {
    doc.setFont('times', l.bold ? 'bold' : 'normal');
    doc.setFontSize(l.size);
    const w = doc.getTextWidth(l.text);
    if (w > maxW) maxW = w;
  });

  const gapLogo = 5;
  const totalW = logoVisibleW + gapLogo + maxW;
  const startX = marginX + Math.max(0, (contentW - totalW) / 2);
  const logoX = startX - logoSize * logoSidePadRatio;
  const textCenterX = startX + logoVisibleW + gapLogo + maxW / 2;

  const firstY = 14;
  const logoData = getKemenagLogoDataUrl();
  if (logoData) {
    try {
      doc.addImage(logoData, 'PNG', logoX, 9.5, logoSize, logoSize);
    } catch {
      // Optional logo fallback
    }
  }

  doc.setTextColor(0, 0, 0);
  let y = firstY;
  lines.forEach((l) => {
    doc.setFont('times', l.bold ? 'bold' : 'normal');
    doc.setFontSize(l.size);
    doc.text(l.text, textCenterX, y, { align: 'center' });
    y += l.gap;
  });

  const lineY = Math.max(y + 3.2, 33.5);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.75);
  doc.line(marginX, lineY, marginX + contentW, lineY);
  doc.setLineWidth(0.25);
  doc.line(marginX, lineY + 1.0, marginX + contentW, lineY + 1.0);
  return lineY + 3.5;
}

async function generateDisposisiQrDataUrl(letter: IncomingLetter): Promise<string | null> {
  const payload = [
    'E-PTSP MAN 2 KOTA MAKASSAR',
    `Agenda: ${letter.nomorMadrasah || letter.noSurat}`,
    `No Surat: ${letter.noSuratAsli}`,
    `Tgl: ${letter.tanggal}`,
    `Status: ${letter.status}`,
  ].join('\n');
  try {
    return await QRCode.toDataURL(payload, {
      width: 240,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#000000', light: '#ffffff' },
    });
  } catch {
    return null;
  }
}

async function renderLembarDisposisiPage(
  doc: jsPDF,
  letter: IncomingLetter,
  opts: LembarDisposisiOptions
): Promise<void> {
  const pageW = doc.internal.pageSize.getWidth(); // 210
  const marginX = 14;
  const contentW = pageW - marginX * 2; // 182
  const topY = drawCompactKopPDF(doc, marginX, contentW);

  doc.setDrawColor(0, 0, 0);
  doc.setTextColor(0, 0, 0);
  doc.setLineWidth(0.35);

  let y = topY;

  // 1. Title Row: LEMBAR DISPOSISI
  const titleH = 7.5;
  doc.rect(marginX, y, contentW, titleH);
  doc.setFont('times', 'bold');
  doc.setFontSize(11);
  doc.text('LEMBAR DISPOSISI', marginX + contentW / 2, y + 5.2, { align: 'center' });
  y += titleH;

  // 2. Notice Row
  const noticeH = 6.5;
  doc.rect(marginX, y, contentW, noticeH);
  doc.setFont('times', 'normal');
  doc.setFontSize(9.2);
  doc.text(
    'PERHATIAN : Dilarang memisahkan sehelai surat pun yang digabung dalam berkas ini',
    marginX + contentW / 2,
    y + 4.5,
    { align: 'center' }
  );
  y += noticeH;

  // 3. Top Metadata Grid (Nomor Surat / Status / Tanggal Surat / Lampiran / Sifat)
  const leftW = 68;
  const rightW = contentW - leftW;
  const rightX = marginX + leftW;
  const metaRow1H = 16;
  const metaRow2H = 17;
  const metaRow3H = 8.5;
  const totalMetaH = metaRow1H + metaRow2H + metaRow3H;

  // Outer borders
  doc.rect(marginX, y, leftW, metaRow1H);
  doc.rect(rightX, y, rightW, metaRow1H);
  doc.rect(marginX, y + metaRow1H, leftW, metaRow2H);
  doc.rect(marginX, y + metaRow1H + metaRow2H, leftW, metaRow3H);
  doc.rect(rightX, y + metaRow1H, rightW, metaRow2H + metaRow3H);

  // Left top: Nomor Surat
  doc.setFont('times', 'normal');
  doc.setFontSize(9.8);
  doc.text('Nomor Surat :', marginX + 2.5, y + 5);
  doc.setFont('times', 'bold');
  const noSuratLines = doc.splitTextToSize(letter.noSuratAsli || '-', leftW - 5);
  doc.text(noSuratLines.slice(0, 2), marginX + 2.5, y + 10);

  // Right top: Status (Asli / Tembusan)
  doc.setFont('times', 'normal');
  doc.text('Status :', rightX + 3, y + 5);
  const statusCbX = rightX + 34;
  drawCheckbox(doc, statusCbX, y + 5.2, opts.statusSurat === 'Asli');
  doc.text('Asli', statusCbX + 5, y + 5.2);
  drawCheckbox(doc, statusCbX, y + 10.6, opts.statusSurat === 'Tembusan');
  doc.text('Tembusan', statusCbX + 5, y + 10.6);

  // Left middle: Tanggal Surat
  doc.text('Tanggal Surat :', marginX + 2.5, y + metaRow1H + 5);
  doc.setFont('times', 'bold');
  doc.text(letter.tanggal || '-', marginX + 2.5, y + metaRow1H + 10.5);

  // Left bottom: Lampiran
  doc.setFont('times', 'normal');
  const lampiranText = `Lampiran : ${opts.lampiran || '-'}`;
  doc.text(doc.splitTextToSize(lampiranText, leftW - 5).slice(0, 1), marginX + 2.5, y + metaRow1H + metaRow2H + 5.5);

  // Right middle/bottom: Sifat
  const sifatTopY = y + metaRow1H;
  doc.text('Sifat :', rightX + 3, sifatTopY + 5);
  const sifatList: DisposisiSifatSurat[] = ['Rahasia', 'Segera', 'Penting', 'Biasa'];
  sifatList.forEach((sifat, idx) => {
    const lineY = sifatTopY + 5.2 + idx * 5.2;
    drawCheckbox(doc, statusCbX, lineY, opts.sifatSurat === sifat);
    doc.text(sifat, statusCbX + 5, lineY);
  });

  y += totalMetaH;

  // 4. Centered No. Agenda row
  const agendaH = 7.5;
  doc.rect(marginX, y, contentW, agendaH);
  doc.setFont('times', 'bold');
  doc.setFontSize(10);
  doc.text(`No. Agenda : ${letter.nomorMadrasah || letter.noSurat || '-'}`, marginX + contentW / 2, y + 5.1, {
    align: 'center',
  });
  y += agendaH;

  // 5. Dari & Perihal Box
  doc.setFont('times', 'normal');
  doc.setFontSize(9.8);
  const dariLines = doc.splitTextToSize(`Dari : ${letter.pengirim || '-'}`, contentW - 5);
  const perihalLines = doc.splitTextToSize(`Perihal : ${letter.perihal || '-'}`, contentW - 5);
  const infoLinesCount = Math.min(2, dariLines.length) + Math.min(3, perihalLines.length);
  const infoH = Math.max(20, 6 + infoLinesCount * 5.1);
  doc.rect(marginX, y, contentW, infoH);
  let infoY = y + 5.5;
  doc.text(dariLines.slice(0, 2), marginX + 2.5, infoY);
  infoY += Math.min(2, dariLines.length) * 5.1 + 1.5;
  doc.text(perihalLines.slice(0, 3), marginX + 2.5, infoY);
  y += infoH;

  // 6. Disposisi Kepala Kepada & Petunjuk Grid
  const dispColW = 66;
  const petunjukColW = contentW - dispColW;
  const petunjukX = marginX + dispColW;
  const checkBoxH = 65;
  doc.rect(marginX, y, dispColW, checkBoxH);
  doc.rect(petunjukX, y, petunjukColW, checkBoxH);

  // Heading: Disposisi Kepala Kepada :
  doc.setFont('times', 'bold');
  doc.setFontSize(9.6);
  const dHead = 'Disposisi Kepala Kepada :';
  doc.text(dHead, marginX + 3, y + 6);
  doc.setLineWidth(0.22);
  doc.line(marginX + 3, y + 6.7, marginX + 3 + doc.getTextWidth(dHead), y + 6.7);

  doc.setFont('times', 'normal');
  doc.setFontSize(9.3);
  let cy = y + 12.2;
  DISPOSISI_KEPADA_LIST.forEach((item) => {
    const checked = opts.kepada.includes(item);
    drawCheckbox(doc, marginX + 3.5, cy, checked);
    if (item === "Ketua Ma'had AL Qalam") {
      doc.text("Ketua Ma'had AL", marginX + 8.5, cy);
      cy += 4.3;
      doc.text('Qalam', marginX + 8.5, cy);
      cy += 5.4;
    } else {
      doc.text(item, marginX + 8.5, cy);
      cy += 5.7;
    }
  });
  // Custom lainnya line for kepada
  drawCheckbox(doc, marginX + 3.5, cy, Boolean(opts.kepadaLainnya.trim()));
  if (opts.kepadaLainnya.trim()) {
    doc.text(doc.splitTextToSize(opts.kepadaLainnya.trim(), dispColW - 12)[0], marginX + 8.5, cy);
  } else {
    doc.text('..................................................', marginX + 8.5, cy);
  }

  // Heading: Petunjuk :
  doc.setFont('times', 'bold');
  doc.setFontSize(9.6);
  const pHead = 'Petunjuk :';
  doc.text(pHead, petunjukX + 3, y + 6);
  doc.line(petunjukX + 3, y + 6.7, petunjukX + 3 + doc.getTextWidth(pHead), y + 6.7);

  doc.setFont('times', 'normal');
  doc.setFontSize(9.2);
  const pSubColW = petunjukColW / 2;
  let py = y + 12.2;
  PETUNJUK_LEFT_LIST.forEach((item) => {
    drawCheckbox(doc, petunjukX + 3.5, py, opts.petunjuk.includes(item));
    doc.text(item, petunjukX + 8.5, py);
    py += 5.7;
  });
  drawCheckbox(doc, petunjukX + 3.5, py, Boolean(opts.petunjukLainnya.trim()));
  if (opts.petunjukLainnya.trim()) {
    doc.text(
      doc.splitTextToSize(opts.petunjukLainnya.trim(), pSubColW - 11)[0],
      petunjukX + 8.5,
      py
    );
  } else {
    doc.text('....................................', petunjukX + 8.5, py);
  }

  let py2 = y + 12.2;
  const pRightX = petunjukX + pSubColW;
  PETUNJUK_RIGHT_LIST.forEach((item) => {
    drawCheckbox(doc, pRightX + 1.5, py2, opts.petunjuk.includes(item));
    doc.text(item, pRightX + 6.5, py2);
    py2 += 5.7;
  });
  drawCheckbox(doc, pRightX + 1.5, py2, false);
  doc.text('....................................', pRightX + 6.5, py2);

  y += checkBoxH;

  // 7. CATATAN Box
  const catatanH = 24;
  doc.setLineWidth(0.35);
  doc.rect(marginX, y, contentW, catatanH);
  doc.setFont('times', 'bold');
  doc.setFontSize(9.6);
  doc.text('CATATAN :', marginX + 3, y + 5.8);
  if (opts.catatan.trim()) {
    doc.setFont('times', 'normal');
    doc.setFontSize(9.2);
    const noteLines = doc.splitTextToSize(opts.catatan.trim(), contentW - 6);
    doc.text(noteLines.slice(0, 3), marginX + 3, y + 10.8);
  }
  y += catatanH;

  // 8. Bottom 3-Column Row: DISPOSISI 1 | DISPOSISI 2 | DISPOSISI QRCODE
  const botH = 58;
  const col1W = 63;
  const col2W = 63;
  const col3W = contentW - col1W - col2W; // 56
  const col2X = marginX + col1W;
  const col3X = col2X + col2W;
  const subRowH = 10.5;
  const dispBodyH = botH - subRowH * 2;

  const staffRiwayat = (letter.riwayat || []).filter(
    (r) => r && r.oleh !== 'Pemohon'
  );
  const d1 = staffRiwayat[0] || null;
  const d2 = staffRiwayat[1] || null;

  // Boxes
  doc.rect(marginX, y, col1W, dispBodyH);
  doc.rect(marginX, y + dispBodyH, col1W, subRowH);
  doc.rect(marginX, y + dispBodyH + subRowH, col1W, subRowH);

  doc.rect(col2X, y, col2W, dispBodyH);
  doc.rect(col2X, y + dispBodyH, col2W, subRowH);
  doc.rect(col2X, y + dispBodyH + subRowH, col2W, subRowH);

  doc.rect(col3X, y, col3W, botH);

  const renderDispBox = (
    bx: number,
    bw: number,
    heading: string,
    entry: typeof d1
  ) => {
    doc.setFont('times', 'bold');
    doc.setFontSize(9.6);
    doc.text(heading, bx + 2.8, y + 5.8);
    doc.setLineWidth(0.22);
    doc.line(bx + 2.8, y + 6.5, bx + 2.8 + doc.getTextWidth(heading), y + 6.5);

    doc.setFont('times', 'normal');
    doc.setFontSize(8.8);
    if (entry) {
      const displayAksi = String(entry.aksi || '').replace(
        /(Lembar disposisi telah diisi oleh)\s+[^()]+\s*\(([^()]+)\)\s+(pada\s+)/i,
        '$1 $2 $3'
      );
      const content = [displayAksi, entry.catatan ? `"${entry.catatan}"` : '']
        .filter(Boolean)
        .join('\n');
      const lines = doc.splitTextToSize(content, bw - 5.5);
      doc.text(lines.slice(0, 7), bx + 2.8, y + 11.8);
    }

    doc.setFontSize(8.6);
    doc.text('Tanggal Penyelesaian :', bx + 2.8, y + dispBodyH + 4.3);
    if (entry?.tanggal) {
      doc.setFont('times', 'bold');
      doc.text(doc.splitTextToSize(entry.tanggal, bw - 5.5)[0], bx + 2.8, y + dispBodyH + 8.6);
      doc.setFont('times', 'normal');
    }

    doc.text('Penerima :', bx + 2.8, y + dispBodyH + subRowH + 4.3);
    if (entry?.ke) {
      doc.setFont('times', 'bold');
      doc.text(doc.splitTextToSize(entry.ke, bw - 5.5)[0], bx + 2.8, y + dispBodyH + subRowH + 8.6);
      doc.setFont('times', 'normal');
    }
  };

  renderDispBox(marginX, col1W, 'DISPOSISI 1', d1);
  renderDispBox(col2X, col2W, 'DISPOSISI 2', d2);

  // QR Code Column
  doc.setFont('times', 'bold');
  doc.setFontSize(9.2);
  doc.text('DISPOSISI QRCODE', col3X + col3W / 2, y + 8.5, { align: 'center' });

  const qrDataUrl = await generateDisposisiQrDataUrl(letter);
  if (qrDataUrl) {
    const qrSize = 33;
    const qrX = col3X + (col3W - qrSize) / 2;
    const qrY = y + 12;
    doc.addImage(qrDataUrl, 'PNG', qrX, qrY, qrSize, qrSize);
  }
  doc.setFont('times', 'normal');
  doc.setFontSize(7.2);
  doc.text('Scan untuk info status', col3X + col3W / 2, y + 49, { align: 'center' });
  doc.text('E-PTSP MAN 2 Kota Makassar', col3X + col3W / 2, y + 52.5, { align: 'center' });
}

export async function generateLembarDisposisiPdfDataUrl(
  letter: IncomingLetter,
  customOptions?: LembarDisposisiOptions
): Promise<string> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const opts = customOptions || buildDefaultDisposisiOptions(letter);
  await renderLembarDisposisiPage(doc, letter, opts);
  return doc.output('datauristring');
}

export async function exportLembarDisposisiPDF(
  letter: IncomingLetter,
  customOptions?: LembarDisposisiOptions
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const opts = customOptions || buildDefaultDisposisiOptions(letter);
  await renderLembarDisposisiPage(doc, letter, opts);
  const safeAgenda = String(letter.noSurat || letter.id || 'surat').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`Lembar_Disposisi_${safeAgenda}.pdf`);
}

export async function exportBatchLembarDisposisiPDF(
  letters: IncomingLetter[]
): Promise<void> {
  if (letters.length === 0) return;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  for (let i = 0; i < letters.length; i++) {
    if (i > 0) doc.addPage();
    await renderLembarDisposisiPage(doc, letters[i], buildDefaultDisposisiOptions(letters[i]));
  }
  doc.save('Rekap_Lembar_Disposisi_MAN2MKS.pdf');
}
