import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  CustomTemplate,
  CutiConfig,
  CutiMeta,
  DATA_URL_CHUNK_SIZE,
  DumasMeta,
  IncomingLetter,
  LetterRequest,
  PERBAIKAN_IDENTITAS_JENIS_LABEL,
  MAX_DATA_URL_CHARS,
  MAX_TOTAL_DATA_URL_CHARS,
  MAX_UPLOAD_BYTES,
  SignatoryKey,
  SURAT_TUGAS_JENIS_LABEL,
  SURAT_TUGAS_TANPA_DASAR_JENIS_LABEL,
  TtdConfig,
  UPLOAD_FORMAT_GUIDE,
} from '../types';
import {
  applyTemplatePlaceholders,
  buildAktifSiswaContentData,
  buildBalasanKegiatanContentData,
  buildBerkelakuanBaikContentData,
  buildIzinKeluarContentData,
  buildIzinLombaContentData,
  buildKelasXIIContentData,
  buildKesalahanIjazahContentData,
  buildLetterBodyContent,
  buildLulusContentData,
  buildPenelitianContentData,
  buildPerbaikanIdentitasContentData,
  buildPPLContentData,
  buildRekomendasiContentData,
  buildSuratTugasContentData,
  buildSuratTugasTanpaDasarContentData,
  buildTidakTerbitSKHUContentData,
  escapeHtml,
  formatCompactIncomingNoReg,
  formatIsoDateIndo,
  formatJenisDisplay,
  formatNomorLegalisasi,
  formatNomorSuratLengkap,
  getBidangLombaDisplay,
  getCutiJenisLabel,
  getEffectiveLombaStatusLabel,
  getKodeBulanTahunSekarang,
  getLampiranTitleForJenis,
  getSignatoryInfo,
  getStatusRekapanSuratMasuk,
  getTanggalHariIniIndo,
  hasAdminBalasSelesai,
  hasAtasanAcc,
  isIzinKeluarJenis,
  isKesalahanIjazahJenis,
  isLegalisasiJenis,
  isRequestDone,
  isRequestEffectivelyDone,
  isSuratTugasJenis,
  LAMPIRAN_INTRO_TEXT,
  LAMPIRAN_NAME_THRESHOLD,
  normalizeCutiConfig,
  parseCutiMeta,
  parseDumasMeta,
} from './letterLogic';
import { getKemenagLogoDataUrl } from './logoKemenag';

type DocWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY: number };
};

export function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
  });
}

const COMPRESSIBLE_IMAGE_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

export function normalizePdfDataUrl(rawUrl: string): string {
  const commaIdx = rawUrl.indexOf(',');
  if (commaIdx === -1) return '';
  const body = rawUrl.slice(commaIdx + 1).replace(/\s+/g, '');
  return body ? `data:application/pdf;base64,${body}` : '';
}

export function compressImageFileToDataUrl(
  file: File,
  options?: { maxSide?: number; maxChars?: number }
): Promise<{ dataUrl: string; mime: string }> {
  const maxChars = options?.maxChars ?? DATA_URL_CHUNK_SIZE;
  const primaryMaxSide = options?.maxSide ?? 1400;
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      const normalizedMime = file.type === 'image/jpg' ? 'image/jpeg' : file.type || 'image/jpeg';
      if (
        rawUrl.length <= maxChars &&
        /^data:image\/(jpeg|jpg|png|webp);base64,/.test(rawUrl)
      ) {
        resolve({ dataUrl: rawUrl, mime: normalizedMime });
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak dapat diproses.'));
      img.onload = () => {
        const tryCompress = (maxSide: number): string => {
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const width = Math.max(1, Math.round(img.width * scale));
          const height = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Browser tidak mendukung pemrosesan gambar.');
          }
          ctx.drawImage(img, 0, 0, width, height);
          let quality = 0.82;
          let out = canvas.toDataURL('image/jpeg', quality);
          while (out.length > maxChars && quality > 0.4) {
            quality -= 0.12;
            out = canvas.toDataURL('image/jpeg', quality);
          }
          return out;
        };
        try {
          let out = tryCompress(primaryMaxSide);
          if (out.length > maxChars && primaryMaxSide > 1000) {
            out = tryCompress(1000);
          }
          if (out.length > maxChars) {
            reject(
              new Error(`Ukuran gambar masih terlalu besar setelah dikompresi. ${UPLOAD_FORMAT_GUIDE}`)
            );
            return;
          }
          resolve({ dataUrl: out, mime: 'image/jpeg' });
        } catch (err) {
          reject(err);
        }
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export async function prepareUploadFileData(
  file: File
): Promise<{ fileData: string; fileType: string; fileName: string }> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`Ukuran file melebihi batas maksimal 1 MB. ${UPLOAD_FORMAT_GUIDE}`);
  }
  const lowerType = String(file.type || '').toLowerCase();
  const isPdf = lowerType === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const isImage = COMPRESSIBLE_IMAGE_TYPES.has(lowerType);

  if (isPdf) {
    const rawUrl = await readFileAsDataURL(file);
    const normalized = normalizePdfDataUrl(rawUrl);
    if (!normalized) {
      throw new Error('File PDF tidak dapat dibaca atau kosong.');
    }
    if (normalized.length > MAX_TOTAL_DATA_URL_CHARS) {
      throw new Error(`Ukuran PDF melebihi batas penyimpanan maksimal 1 MB. ${UPLOAD_FORMAT_GUIDE}`);
    }
    return {
      fileData: normalized,
      fileType: 'application/pdf',
      fileName: file.name,
    };
  }

  if (isImage) {
    const { dataUrl, mime } = await compressImageFileToDataUrl(file, {
      maxSide: 1400,
      maxChars: DATA_URL_CHUNK_SIZE,
    });
    return {
      fileData: dataUrl,
      fileType: mime,
      fileName: file.name,
    };
  }

  const rawUrl = await readFileAsDataURL(file);
  if (rawUrl.length > MAX_TOTAL_DATA_URL_CHARS) {
    throw new Error(`Ukuran file melebihi batas penyimpanan maksimal 1 MB. ${UPLOAD_FORMAT_GUIDE}`);
  }
  return {
    fileData: rawUrl,
    fileType: file.type || 'application/octet-stream',
    fileName: file.name,
  };
}

export function dataUrlToBytes(dataUrl: string): { bytes: Uint8Array; mime: string } | null {
  try {
    const raw = String(dataUrl || '');
    const commaIdx = raw.indexOf(',');
    if (commaIdx === -1) return null;
    const header = raw.slice(0, commaIdx);
    const body = raw.slice(commaIdx + 1).replace(/\s+/g, '');
    const mimeMatch = header.match(/:(.*?)(?:;|$)/);
    const mime = mimeMatch ? mimeMatch[1].trim() : 'application/octet-stream';
    const binary = atob(body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return { bytes, mime };
  } catch {
    return null;
  }
}

export function dataUrlToBlob(dataUrl: string, overrideMime?: string): Blob | null {
  const parsed = dataUrlToBytes(dataUrl);
  if (!parsed) return null;
  const copy = new Uint8Array(parsed.bytes.byteLength);
  copy.set(parsed.bytes);
  return new Blob([copy], { type: overrideMime || parsed.mime });
}

export function downloadDataUrl(fileName: string, fileData: string, overrideMime?: string): void {
  if (!fileData) return;
  const blob = dataUrlToBlob(fileData, overrideMime);
  const url = blob ? URL.createObjectURL(blob) : fileData;
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName || 'dokumen';
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (blob) setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadBlobFile(content: string, fileName: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function drawKopSuratPDF(doc: jsPDF): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginLeft = 20;
  const marginRight = 20;
  const contentWidth = pageWidth - marginLeft - marginRight;

  const logoSize = 27.5;
  const logoSidePadRatio = 15.5 / 400;
  const logoVisibleW = logoSize * (369 / 400);
  const logoVisualCenterRatio = 189.5 / 400;

  const kopLines = [
    { text: 'KEMENTERIAN AGAMA REPUBLIK INDONESIA', font: 'bold' as const, size: 14.5, gapAfter: 5.3 },
    { text: 'KANTOR KEMENTERIAN AGAMA KOTA MAKASSAR', font: 'bold' as const, size: 11.2, gapAfter: 5.4 },
    { text: 'MADRASAH ALIYAH NEGERI 2 KOTA MAKASSAR', font: 'bold' as const, size: 13.2, gapAfter: 5.0 },
    { text: 'Jalan Sultan Alauddin No. 105 Makassar 90221', font: 'normal' as const, size: 9.8, gapAfter: 4.6 },
    { text: 'Pos-el: man2kotamakassar@gmail.com   Laman: www.man2kotamakassar.sch.id', font: 'normal' as const, size: 9.5, gapAfter: 0 },
  ];

  let maxTextW = 0;
  kopLines.forEach((line) => {
    doc.setFont('times', line.font);
    doc.setFontSize(line.size);
    const w = doc.getTextWidth(line.text);
    if (w > maxTextW) maxTextW = w;
  });

  const sisaRuang = contentWidth - logoVisibleW - maxTextW;
  const logoTextGap = Math.max(3, Math.min(6, sisaRuang * 0.4));
  const totalGroupW = logoVisibleW + logoTextGap + maxTextW;
  const groupStartX = marginLeft + Math.max(0, (contentWidth - totalGroupW) / 2);

  const logoX = groupStartX - logoSize * logoSidePadRatio;
  const textCenterX = groupStartX + logoVisibleW + logoTextGap + maxTextW / 2;

  const firstLineY = 14.8;
  const totalBaselineSpan = kopLines.reduce((sum, l) => sum + l.gapAfter, 0);
  const textVisualCenterY = (firstLineY - 3.8 + (firstLineY + totalBaselineSpan + 0.9)) / 2;
  const logoY = Math.max(9.5, textVisualCenterY - logoSize * logoVisualCenterRatio);

  const logoData = getKemenagLogoDataUrl();
  if (logoData) {
    try {
      doc.addImage(logoData, 'PNG', logoX, logoY, logoSize, logoSize);
    } catch {
      // Logo optional fallback
    }
  }

  doc.setTextColor(0, 0, 0);
  let y = firstLineY;
  kopLines.forEach((line) => {
    doc.setFont('times', line.font);
    doc.setFontSize(line.size);
    doc.text(line.text, textCenterX, y, { align: 'center' });
    y += line.gapAfter;
  });

  const lineY = Math.max(y + 3.6, logoY + logoSize + 0.8);
  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(0.8);
  doc.line(marginLeft, lineY, pageWidth - marginRight, lineY);
  doc.setLineWidth(0.25);
  doc.line(marginLeft, lineY + 1.1, pageWidth - marginRight, lineY + 1.1);

  return lineY + 10;
}

const LETTER_TABLE_BODY_PADDING = { top: 0.7, right: 2.5, bottom: 0.7, left: 2.5 };
const LETTER_TABLE_HEAD_PADDING = { top: 0.8, right: 2.5, bottom: 0.8, left: 2.5 };
const LETTER_TABLE_BODY_PADDING_SM = { top: 0.65, right: 2.2, bottom: 0.65, left: 2.2 };
const LETTER_TABLE_HEAD_PADDING_SM = { top: 0.75, right: 2.2, bottom: 0.75, left: 2.2 };

interface LampiranPdfSpec {
  title: string;
  nomorSurat: string;
  head: string[][];
  body: string[][];
  columnStyles: Record<number, { halign?: 'left' | 'center' | 'right'; cellWidth?: number }>;
  fontSize?: number;
  cellPadding?: { top: number; right: number; bottom: number; left: number };
  headCellPadding?: { top: number; right: number; bottom: number; left: number };
  headFontStyle?: 'bold' | 'normal';
}

function estimateSignatureHeightPDF(roleKey: SignatoryKey): number {
  return roleKey === 'kepala' ? 38 : 44;
}

function estimateWrappedHeightPDF(
  doc: jsPDF,
  text: string,
  maxWidth: number,
  lineHeight = 5.8
): number {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return 0;
  doc.setFont('times', 'normal');
  doc.setFontSize(11.5);
  const lines = doc.splitTextToSize(cleaned, Math.max(20, maxWidth)) as string[];
  return lines.length * lineHeight;
}

function estimateFieldsHeightPDF(
  doc: jsPDF,
  rows: [string, string][],
  valMaxWidth: number,
  lineHeight = 5.8
): number {
  let total = 0;
  rows.forEach(([, val]) => {
    if (!val) return;
    total += Math.max(lineHeight, estimateWrappedHeightPDF(doc, String(val), valMaxWidth, lineHeight));
  });
  return total;
}

function shouldUseLampiranPDF(
  doc: jsPDF,
  rowCount: number,
  currentY: number,
  estimatedAfterHeight: number,
  roleKey: SignatoryKey,
  rowHeightEstimate = 6.0,
  headerHeightEstimate = 6.5
): boolean {
  if (rowCount > LAMPIRAN_NAME_THRESHOLD) return true;
  const pageHeight = doc.internal.pageSize.getHeight();
  const sigHeight = estimateSignatureHeightPDF(roleKey);
  const tableEstimate = headerHeightEstimate + rowCount * rowHeightEstimate + 6;
  return currentY + tableEstimate + estimatedAfterHeight + sigHeight > pageHeight - 16;
}

function drawSignaturePDF(
  doc: jsPDF,
  yStart: number,
  roleKey: SignatoryKey,
  tglCetak: string,
  ttdConfig: TtdConfig
): number {
  const sig = getSignatoryInfo(roleKey, ttdConfig);
  const pageHeight = doc.internal.pageSize.getHeight();
  const sigX = 118;
  let y = yStart;

  if (y > pageHeight - estimateSignatureHeightPDF(roleKey) - 6) {
    doc.addPage();
    y = 20;
  }

  doc.setFont('times', 'normal');
  doc.setFontSize(11.5);
  doc.text(`Makassar, ${tglCetak}`, sigX, y);
  y += 5.5;

  if (roleKey !== 'kepala' && sig.jabatanAtas) {
    const matchAn = String(sig.jabatanAtas).match(/^(a\.n\.)\s*(.*)$/i);
    if (matchAn) {
      const anText = matchAn[1];
      const restJabatan = matchAn[2];
      const anOffset = doc.getTextWidth(anText) + 2.5;
      doc.text(anText, sigX - anOffset, y);
      if (restJabatan) doc.text(restJabatan, sigX, y);
    } else {
      doc.text(sig.jabatanAtas, sigX, y);
    }
    y += 5.5;
  }

  doc.text(roleKey === 'kepala' ? 'Kepala,' : sig.jabatanBaris1, sigX, y);
  y += 22;

  doc.setFont('times', 'bold');
  doc.text(sig.nama, sigX, y);
  doc.setFont('times', 'normal');
  return y;
}

function drawLampiranPagePDF(
  doc: DocWithAutoTable,
  spec: LampiranPdfSpec,
  roleKey: SignatoryKey,
  tglCetak: string,
  ttdConfig: TtdConfig,
  marginX: number
): void {
  doc.addPage();
  let y = 20;
  doc.setTextColor(0, 0, 0);
  doc.setFont('times', 'bold');
  doc.setFontSize(11.5);
  doc.text(spec.title, marginX, y);
  y += 5.8;

  doc.setFont('times', 'normal');
  doc.setFontSize(11.5);
  doc.text('Nomor', marginX, y);
  doc.text(':', marginX + 16, y);
  doc.text(spec.nomorSurat || '-', marginX + 20, y);
  y += 8;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX },
    showHead: 'everyPage',
    head: spec.head,
    body: spec.body,
    theme: 'grid',
    styles: {
      font: 'times',
      fontSize: spec.fontSize ?? 11,
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.25,
      cellPadding: spec.cellPadding ?? LETTER_TABLE_BODY_PADDING,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: [0, 0, 0],
      fontStyle: spec.headFontStyle ?? 'bold',
      halign: 'center',
      lineColor: [0, 0, 0],
      lineWidth: 0.25,
      cellPadding: spec.headCellPadding ?? LETTER_TABLE_HEAD_PADDING,
    },
    columnStyles: spec.columnStyles,
  });

  const finalY = doc.lastAutoTable ? doc.lastAutoTable.finalY : y + 20;
  drawSignaturePDF(doc, finalY + 10, roleKey, tglCetak, ttdConfig);
}

function drawJustifiedParagraphPDF(
  doc: jsPDF,
  text: string,
  x: number,
  yStart: number,
  maxWidth: number,
  lineHeight = 5.8,
  firstLineIndent = 0
): number {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return yStart;

  const rawWords = cleaned.split(' ');
  const words: string[] = [];
  rawWords.forEach((w) => {
    if (doc.getTextWidth(w) <= maxWidth) {
      words.push(w);
    } else {
      doc.splitTextToSize(w, maxWidth).forEach((ch: string) => words.push(ch));
    }
  });

  const lines: string[][] = [];
  let currentLine: string[] = [];
  let currentLineWidth = 0;
  const spaceWidth = doc.getTextWidth(' ');
  const getLineLimit = (lineIdx: number) => (lineIdx === 0 ? Math.max(10, maxWidth - firstLineIndent) : maxWidth);

  words.forEach((word) => {
    const wWidth = doc.getTextWidth(word);
    const limit = getLineLimit(lines.length);
    if (currentLine.length === 0) {
      currentLine.push(word);
      currentLineWidth = wWidth;
    } else if (currentLineWidth + spaceWidth + wWidth <= limit) {
      currentLine.push(word);
      currentLineWidth += spaceWidth + wWidth;
    } else {
      lines.push(currentLine);
      currentLine = [word];
      currentLineWidth = wWidth;
    }
  });
  if (currentLine.length > 0) lines.push(currentLine);

  const pageHeight = doc.internal.pageSize.getHeight();
  let y = yStart;

  lines.forEach((lineWords, idx) => {
    if (lineWords.length === 0) return;
    if (y > pageHeight - 20) {
      doc.addPage();
      y = 20;
    }

    const lineX = idx === 0 ? x + firstLineIndent : x;
    const lineMaxWidth = getLineLimit(idx);
    const isLastLine = idx === lines.length - 1;

    if (isLastLine || lineWords.length === 1) {
      doc.text(lineWords.join(' '), lineX, y);
    } else {
      const totalWordsWidth = lineWords.reduce((sum, w) => sum + doc.getTextWidth(w), 0);
      const gapWidth = (lineMaxWidth - totalWordsWidth) / (lineWords.length - 1);
      let cursorX = lineX;
      lineWords.forEach((word) => {
        doc.text(word, cursorX, y);
        cursorX += doc.getTextWidth(word) + gapWidth;
      });
    }

    y += lineHeight;
  });

  return y;
}

function drawJustifiedParagraphWithBoldWordPDF(
  doc: jsPDF,
  text: string,
  boldPhrase: string,
  x: number,
  yStart: number,
  maxWidth: number,
  lineHeight = 5.8
): number {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return yStart;

  const words = cleaned.split(' ');
  const phraseWords = boldPhrase.trim().split(/\s+/);
  const boldFlags = new Array<boolean>(words.length).fill(false);

  if (phraseWords.length === 1) {
    const target = phraseWords[0].replace(/[^A-Za-z0-9]/g, '');
    words.forEach((w, idx) => {
      if (w.replace(/[^A-Za-z0-9]/g, '') === target) boldFlags[idx] = true;
    });
  } else {
    const stripTrailPunct = (s: string) => s.replace(/[,.;:]+$/, '');
    for (let i = 0; i <= words.length - phraseWords.length; i++) {
      const match = phraseWords.every((pw, offset) => {
        if (offset === phraseWords.length - 1) {
          return words[i + offset] === pw || stripTrailPunct(words[i + offset]) === stripTrailPunct(pw);
        }
        return words[i + offset] === pw;
      });
      if (match) {
        for (let offset = 0; offset < phraseWords.length; offset++) {
          boldFlags[i + offset] = true;
        }
      }
    }
  }

  const measureWord = (w: string, bold: boolean) => {
    doc.setFont('times', bold ? 'bold' : 'normal');
    return doc.getTextWidth(w);
  };

  doc.setFont('times', 'normal');
  const spaceWidth = doc.getTextWidth(' ');
  const lines: Array<Array<{ word: string; bold: boolean }>> = [];
  let currentLine: Array<{ word: string; bold: boolean }> = [];
  let currentLineWidth = 0;

  words.forEach((word, idx) => {
    const bold = boldFlags[idx];
    const wWidth = measureWord(word, bold);
    if (currentLine.length === 0) {
      currentLine.push({ word, bold });
      currentLineWidth = wWidth;
    } else if (currentLineWidth + spaceWidth + wWidth <= maxWidth) {
      currentLine.push({ word, bold });
      currentLineWidth += spaceWidth + wWidth;
    } else {
      lines.push(currentLine);
      currentLine = [{ word, bold }];
      currentLineWidth = wWidth;
    }
  });
  if (currentLine.length > 0) lines.push(currentLine);

  const pageHeight = doc.internal.pageSize.getHeight();
  let y = yStart;

  lines.forEach((lineWords, idx) => {
    if (lineWords.length === 0) return;
    if (y > pageHeight - 20) {
      doc.addPage();
      y = 20;
    }
    const isLastLine = idx === lines.length - 1;
    const totalWordsWidth = lineWords.reduce((sum, item) => sum + measureWord(item.word, item.bold), 0);
    const gapWidth =
      isLastLine || lineWords.length === 1
        ? spaceWidth
        : (maxWidth - totalWordsWidth) / (lineWords.length - 1);
    let cursorX = x;
    lineWords.forEach(({ word, bold }) => {
      doc.setFont('times', bold ? 'bold' : 'normal');
      doc.text(word, cursorX, y);
      cursorX += doc.getTextWidth(word) + gapWidth;
    });
    y += lineHeight;
  });

  doc.setFont('times', 'normal');
  return y;
}

function drawAlignedFieldsPDF(
  doc: jsPDF,
  rows: [string, string][],
  yStart: number,
  labelX = 28,
  colonX = 76,
  valX = 80,
  lineHeight = 5.8,
  boldRowIndices: number[] = []
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const maxValWidth = pageWidth - 20 - valX;
  let y = yStart;

  doc.setFont('times', 'normal');
  doc.setFontSize(11.5);

  rows.forEach(([label, val], idx) => {
    if (!val) return;
    if (y > pageHeight - 20) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('times', 'normal');
    doc.text(String(label || ''), labelX, y);
    doc.text(':', colonX, y);
    const isBold = boldRowIndices.includes(idx);
    doc.setFont('times', isBold ? 'bold' : 'normal');
    const nextY = drawJustifiedParagraphPDF(doc, String(val), valX, y, maxValWidth, lineHeight, 0);
    doc.setFont('times', 'normal');
    y = nextY >= y ? Math.max(y + lineHeight, nextY) : nextY;
  });

  doc.setFont('times', 'normal');
  return y;
}

function renderCustomPDFDocument(
  doc: jsPDF,
  isiText: string,
  yStart: number,
  marginX: number,
  contentWidth: number
): number {
  let y = yStart;
  const lines = String(isiText || '').split('\n');
  doc.setFont('times', 'normal');
  doc.setFontSize(11.5);

  lines.forEach((rawLine) => {
    if (!rawLine.trim()) {
      y += 4.5;
      return;
    }
    const colonIdx = rawLine.indexOf(':');
    if (rawLine.startsWith('  ') && colonIdx > 0 && colonIdx < 38) {
      const labelPart = rawLine.slice(0, colonIdx).trim();
      const valPart = rawLine.slice(colonIdx + 1).trim();
      doc.text(labelPart, marginX + 8, y);
      doc.text(':', marginX + 56, y);
      const nextY = drawJustifiedParagraphPDF(doc, valPart, marginX + 60, y, contentWidth - 60, 5.6, 0);
      y = nextY >= y ? Math.max(y + 6, nextY) : nextY;
    } else {
      y = drawJustifiedParagraphPDF(doc, rawLine.trim(), marginX, y, contentWidth, 5.8, 0) + 1.5;
    }
  });
  return y;
}

function buildLetterRequestPdfDoc(
  req: LetterRequest,
  roleKey: SignatoryKey,
  ttdConfig: TtdConfig,
  customTemplates: CustomTemplate[]
): { doc: DocWithAutoTable; fileName: string } {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' }) as DocWithAutoTable;
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 20;
  const contentWidth = pageWidth - marginX * 2;

  let y = drawKopSuratPDF(doc);
  const meta = buildLetterBodyContent(req, customTemplates);

  const isIzinKeluar = isIzinKeluarJenis(req.jenis);
  doc.setFont('times', 'bold');
  doc.setFontSize(isIzinKeluar ? 12 : 12.5);
  doc.text(meta.judul, pageWidth / 2, y, { align: 'center' });
  if (!isIzinKeluar) {
    const titleW = doc.getTextWidth(meta.judul);
    doc.setLineWidth(0.4);
    doc.line((pageWidth - titleW) / 2, y + 1.1, (pageWidth + titleW) / 2, y + 1.1);
    y += 5.5;

    doc.setFont('times', 'normal');
    doc.setFontSize(11.5);
    const nomorLabel = req.jenis === 'Surat Balasan Kegiatan' ? `Nomor: ${meta.nomorSurat}` : `Nomor : ${meta.nomorSurat}`;
    doc.text(nomorLabel, pageWidth / 2, y, { align: 'center' });
    y += 10;
  } else {
    y += 10;
  }

  const addParagraph = (text: string, indent = false) => {
    y = drawJustifiedParagraphPDF(doc, text, marginX, y, contentWidth, 5.8, indent ? 10 : 0) + 3;
  };

  let lampiranSpec: LampiranPdfSpec | null = null;

  if (meta.isCustom) {
    y = renderCustomPDFDocument(doc, meta.customIsi, y, marginX, contentWidth);
  } else {
    const jenis = req.jenis;
    if (jenis === 'Surat Keterangan Aktif Murid' || jenis === 'Surat Keterangan Aktif Siswa') {
      const data = buildAktifSiswaContentData(req, ttdConfig, roleKey);
      y = drawJustifiedParagraphPDF(doc, data.pembuka, marginX, y, contentWidth, 5.8, 0) + 2;
      y = drawAlignedFieldsPDF(doc, data.pejabatRows, y, marginX + 8, marginX + 56, marginX + 60, 5.8) + 3.5;
      y = drawJustifiedParagraphPDF(doc, 'Menerangkan bahwa peserta didik:', marginX, y, contentWidth, 5.8, 0) + 2.5;
      y = drawAlignedFieldsPDF(doc, data.siswaRows, y, marginX + 8, marginX + 56, marginX + 60, 5.8) + 4;
      y = drawJustifiedParagraphPDF(doc, data.isiUtama, marginX, y, contentWidth, 5.8, 0) + 4;
      y = drawJustifiedParagraphPDF(doc, data.penutup, marginX, y, contentWidth, 5.8, 0) + 3;
    } else if (jenis === 'Surat Keterangan Lulus') {
      const data = buildLulusContentData(req, ttdConfig, roleKey);
      y = drawJustifiedParagraphPDF(doc, data.pembuka, marginX, y, contentWidth, 5.8, 0) + 2;
      y = drawAlignedFieldsPDF(doc, data.pejabatRows, y, marginX + 8, marginX + 54, marginX + 58, 5.8) + 3.5;
      y = drawJustifiedParagraphPDF(doc, 'Menerangkan bahwa peserta didik:', marginX, y, contentWidth, 5.8, 0) + 2.5;
      y = drawAlignedFieldsPDF(doc, data.siswaRows, y, marginX + 8, marginX + 54, marginX + 58, 5.8) + 4;
      y = drawJustifiedParagraphWithBoldWordPDF(doc, data.isiUtama, 'LULUS', marginX, y, contentWidth, 5.8) + 4;
      y = drawJustifiedParagraphPDF(doc, data.penutup, marginX, y, contentWidth, 5.8, 0) + 3;
    } else if (jenis === 'Surat Keterangan Berkelakuan Baik') {
      const data = buildBerkelakuanBaikContentData(req, ttdConfig, roleKey);
      y = drawJustifiedParagraphPDF(doc, data.pembuka, marginX, y, contentWidth, 5.8, 0) + 2;
      y = drawAlignedFieldsPDF(doc, data.pejabatRows, y, marginX + 8, marginX + 54, marginX + 58, 5.8) + 3.5;
      y = drawJustifiedParagraphPDF(doc, 'Menerangkan bahwa:', marginX, y, contentWidth, 5.8, 0) + 2.5;
      y = drawAlignedFieldsPDF(doc, data.siswaRows, y, marginX + 8, marginX + 54, marginX + 58, 5.8) + 4;
      y = drawJustifiedParagraphWithBoldWordPDF(
        doc,
        data.isiUtama,
        '\u201CBerkelakuan Baik\u201D',
        marginX,
        y,
        contentWidth,
        5.8
      ) + 4;
      y = drawJustifiedParagraphPDF(doc, data.penutup, marginX, y, contentWidth, 5.8, 0) + 3;
    } else if (jenis === 'Surat Keterangan Tidak Terbit SKHU') {
      const data = buildTidakTerbitSKHUContentData(req, ttdConfig, roleKey);
      y = drawJustifiedParagraphPDF(doc, data.pembuka, marginX, y, contentWidth, 5.8, 0) + 2;
      y = drawAlignedFieldsPDF(doc, data.pejabatRows, y, marginX + 8, marginX + 54, marginX + 58, 5.8) + 3.5;
      y = drawJustifiedParagraphPDF(doc, 'Menerangkan bahwa peserta didik:', marginX, y, contentWidth, 5.8, 0) + 2.5;
      y = drawAlignedFieldsPDF(doc, data.siswaRows, y, marginX + 8, marginX + 54, marginX + 58, 5.8) + 4;
      y = drawJustifiedParagraphPDF(doc, data.isiUtama, marginX, y, contentWidth, 5.8, 0) + 4;
      y = drawJustifiedParagraphPDF(doc, data.penutup, marginX, y, contentWidth, 5.8, 0) + 3;
    } else if (isKesalahanIjazahJenis(jenis)) {
      const data = buildKesalahanIjazahContentData(req, ttdConfig, roleKey);
      y = drawJustifiedParagraphPDF(doc, data.pembuka, marginX, y, contentWidth, 5.8, 0) + 2;
      y = drawAlignedFieldsPDF(doc, data.pejabatRows, y, marginX + 8, marginX + 54, marginX + 58, 5.8) + 4;
      y = drawJustifiedParagraphPDF(doc, data.subheadingSiswa, marginX, y, contentWidth, 5.8, 0) + 2.5;
      y = drawAlignedFieldsPDF(doc, data.siswaRows, y, marginX + 8, marginX + 54, marginX + 58, 5.8) + 5;
      y = data.jenisKesalahan
        ? drawJustifiedParagraphWithBoldWordPDF(
            doc,
            data.kalimatKesalahan,
            data.jenisKesalahan,
            marginX,
            y,
            contentWidth,
            5.8
          ) + 3
        : drawJustifiedParagraphPDF(doc, data.kalimatKesalahan, marginX, y, contentWidth, 5.8, 0) + 3;
      autoTable(doc, {
        startY: y,
        margin: { left: marginX, right: marginX },
        tableWidth: contentWidth,
        head: [['YANG SALAH', 'YANG BENAR', 'KETERANGAN']],
        body: data.rows.map((row) => [
          row.yangSalah || '-',
          row.yangBenar || '-',
          row.keterangan || '-',
        ]),
        theme: 'grid',
        styles: {
          font: 'times',
          fontSize: 11,
          textColor: [0, 0, 0],
          lineColor: [0, 0, 0],
          lineWidth: 0.3,
          cellPadding: LETTER_TABLE_BODY_PADDING,
          valign: 'middle',
          halign: 'center',
        },
        headStyles: {
          fillColor: [255, 255, 255],
          textColor: [0, 0, 0],
          fontStyle: 'normal',
          halign: 'center',
          valign: 'middle',
          lineColor: [0, 0, 0],
          lineWidth: 0.3,
          cellPadding: LETTER_TABLE_HEAD_PADDING,
        },
        columnStyles: {
          0: { cellWidth: contentWidth * 0.33 },
          1: { cellWidth: contentWidth * 0.40 },
          2: { cellWidth: contentWidth * 0.27 },
        },
      });
      y = (doc.lastAutoTable ? doc.lastAutoTable.finalY : y + 32) + 6;
      doc.setFont('times', 'normal');
      doc.setFontSize(11.5);
      y = drawJustifiedParagraphPDF(doc, data.penutup, marginX, y, contentWidth, 5.8, 0) + 3;
    } else if (jenis === PERBAIKAN_IDENTITAS_JENIS_LABEL) {
      const data = buildPerbaikanIdentitasContentData(req, ttdConfig, roleKey);
      y = drawJustifiedParagraphPDF(doc, data.pembuka, marginX, y, contentWidth, 5.8, 0) + 2;
      y = drawAlignedFieldsPDF(doc, data.pejabatRows, y, marginX + 8, marginX + 54, marginX + 58, 5.8, [0]) + 4;
      y = drawJustifiedParagraphPDF(doc, data.subheadingSiswa, marginX, y, contentWidth, 5.8, 0) + 2.5;
      y = drawAlignedFieldsPDF(doc, data.siswaRows, y, marginX + 8, marginX + 54, marginX + 58, 5.8, [0]) + 5;
      y = drawJustifiedParagraphWithBoldWordPDF(
        doc,
        data.kalimatKesalahan,
        data.keteranganKesalahan,
        marginX,
        y,
        contentWidth,
        5.8
      ) + 3.5;
      const hasKeteranganCol = data.rows.some((row) => Boolean(row.keterangan?.trim()));
      autoTable(doc, {
        startY: y,
        margin: { left: marginX, right: marginX },
        tableWidth: contentWidth,
        head: [
          hasKeteranganCol
            ? [data.headerSalah, data.headerBenar, 'KETERANGAN']
            : [data.headerSalah, data.headerBenar],
        ],
        body: data.rows.map((row) =>
          hasKeteranganCol
            ? [row.yangSalah || '-', row.yangBenar || '-', row.keterangan || '-']
            : [row.yangSalah || '-', row.yangBenar || '-']
        ),
        theme: 'grid',
        styles: {
          font: 'times',
          fontSize: 10.5,
          fontStyle: 'bold',
          textColor: [0, 0, 0],
          lineColor: [0, 0, 0],
          lineWidth: 0.3,
          cellPadding: { top: 2.2, right: 3, bottom: 2.2, left: 3 },
          valign: 'middle',
          halign: 'center',
        },
        headStyles: {
          fillColor: [241, 245, 249],
          textColor: [0, 0, 0],
          fontStyle: 'bold',
          halign: 'center',
          valign: 'middle',
          lineColor: [0, 0, 0],
          lineWidth: 0.3,
          cellPadding: { top: 2.2, right: 3, bottom: 2.2, left: 3 },
        },
        columnStyles: hasKeteranganCol
          ? {
              0: { cellWidth: contentWidth * 0.33 },
              1: { cellWidth: contentWidth * 0.37 },
              2: { cellWidth: contentWidth * 0.3, fontStyle: 'normal' },
            }
          : {
              0: { cellWidth: contentWidth * 0.5 },
              1: { cellWidth: contentWidth * 0.5 },
            },
      });
      y = (doc.lastAutoTable ? doc.lastAutoTable.finalY : y + 24) + 6;
      doc.setFont('times', 'normal');
      doc.setFontSize(11.5);
      y = drawJustifiedParagraphPDF(doc, data.penutup, marginX, y, contentWidth, 5.8, 0) + 3;
    } else if (jenis === 'Surat Keterangan Kelas XII') {
      const data = buildKelasXIIContentData(req, ttdConfig, roleKey);
      y = drawJustifiedParagraphPDF(doc, data.pembuka, marginX, y, contentWidth, 5.8, 0) + 2;
      y = drawAlignedFieldsPDF(doc, data.pejabatRows, y, marginX + 8, marginX + 52, marginX + 56, 5.8) + 3.5;
      y = drawJustifiedParagraphPDF(doc, 'Menerangkan bahwa peserta didik:', marginX, y, contentWidth, 5.8, 0) + 2.5;
      y = drawAlignedFieldsPDF(doc, data.siswaRows, y, marginX + 8, marginX + 52, marginX + 56, 5.8) + 4;
      y = drawJustifiedParagraphPDF(doc, data.isiUtama, marginX, y, contentWidth, 5.8, 0) + 4;
      y = drawJustifiedParagraphPDF(doc, data.penutup, marginX, y, contentWidth, 5.8, 0) + 3;
    } else if (jenis === 'Surat Keterangan Telah Melakukan Penelitian') {
      const data = buildPenelitianContentData(req, ttdConfig, roleKey);
      y = drawJustifiedParagraphPDF(doc, data.pembuka, marginX, y, contentWidth, 5.8, 0) + 2;
      y = drawAlignedFieldsPDF(doc, data.pejabatRows, y, marginX + 8, marginX + 50, marginX + 54, 5.8) + 2;
      y = drawJustifiedParagraphPDF(doc, 'Menerangkan bahwa:', marginX, y, contentWidth, 5.8, 0) + 2;
      y = drawAlignedFieldsPDF(doc, data.penelitiRows, y, marginX + 8, marginX + 50, marginX + 54, 5.8) + 3;
      y = drawJustifiedParagraphPDF(doc, data.isiUtama, marginX, y, contentWidth, 5.8, 0) + 3.5;
      y = drawJustifiedParagraphPDF(doc, data.penutup, marginX, y, contentWidth, 5.8, 0) + 3;
    } else if (jenis === 'Surat Keterangan Telah Melakukan PPL') {
      const data = buildPPLContentData(req, ttdConfig, roleKey);
      y = drawJustifiedParagraphPDF(doc, data.pembuka, marginX, y, contentWidth, 5.8, 0) + 2;
      y = drawAlignedFieldsPDF(doc, data.pejabatRows, y, marginX + 8, marginX + 48, marginX + 52, 5.8) + 3;
      y = drawJustifiedParagraphPDF(doc, 'Menerangkan bahwa :', marginX, y, contentWidth, 5.8, 0) + 2.5;
      autoTable(doc, {
        startY: y,
        margin: { left: marginX, right: marginX },
        head: [['NO', 'NAMA', 'NIM']],
        body: data.students.map((st, idx) => [String(idx + 1), st.nama, st.nim]),
        theme: 'grid',
        styles: {
          font: 'times',
          fontSize: 11,
          textColor: [0, 0, 0],
          lineColor: [0, 0, 0],
          lineWidth: 0.25,
          cellPadding: LETTER_TABLE_BODY_PADDING,
          valign: 'middle',
        },
        headStyles: {
          fillColor: [255, 255, 255],
          textColor: [0, 0, 0],
          fontStyle: 'bold',
          halign: 'center',
          lineColor: [0, 0, 0],
          lineWidth: 0.25,
          cellPadding: LETTER_TABLE_HEAD_PADDING,
        },
        columnStyles: {
          0: { halign: 'center', cellWidth: 14 },
          1: { halign: 'left' },
          2: { halign: 'center', cellWidth: 46 },
        },
      });
      y = doc.lastAutoTable ? doc.lastAutoTable.finalY + 6 : y + 25;
      doc.setFont('times', 'normal');
      doc.setFontSize(11.5);
      y = drawJustifiedParagraphPDF(doc, data.isiUtama, marginX, y, contentWidth, 5.8, 0) + 3.5;
      y = drawJustifiedParagraphPDF(doc, data.penutup, marginX, y, contentWidth, 5.8, 0) + 3;
    } else if (
      jenis === 'Surat Rekomendasi' ||
      jenis === 'Surat Rekomendasi Lomba Murid' ||
      jenis === 'Surat Rekomendasi Lomba Siswa'
    ) {
      const data = buildRekomendasiContentData(req, ttdConfig, roleKey);
      y = drawJustifiedParagraphPDF(doc, data.pembuka, marginX, y, contentWidth, 5.8, 0) + 2;
      y = drawAlignedFieldsPDF(doc, data.pejabatRows, y, marginX + 8, marginX + 52, marginX + 56, 5.8) + 3;
      const afterEst =
        estimateWrappedHeightPDF(doc, data.kalimatKegiatan, contentWidth, 5.8) +
        2 +
        estimateFieldsHeightPDF(doc, data.eventRows, contentWidth - 42, 5.8) +
        3.5 +
        estimateWrappedHeightPDF(doc, data.penutup, contentWidth, 5.8) +
        10;
      const useLampiran = shouldUseLampiranPDF(doc, data.students.length, y + 8, afterEst, roleKey);

      if (useLampiran) {
        y = drawJustifiedParagraphPDF(
          doc,
          LAMPIRAN_INTRO_TEXT.rekomendasi,
          marginX,
          y,
          contentWidth,
          5.8,
          0
        ) + 3.5;
        lampiranSpec = {
          title: `Lampiran ${getLampiranTitleForJenis(jenis)}`,
          nomorSurat: meta.nomorSurat,
          head: [['No', 'Nama', 'Kelas']],
          body: data.students.map((st, idx) => [String(idx + 1), st.nama, st.kelas]),
          columnStyles: {
            0: { halign: 'center', cellWidth: 14 },
            1: { halign: 'left' },
            2: { halign: 'center', cellWidth: 32 },
          },
        };
      } else {
        y = drawJustifiedParagraphPDF(
          doc,
          'Dengan ini memberikan Rekomendasi pada murid yang namanya tercantum di bawah ini:',
          marginX,
          y,
          contentWidth,
          5.8,
          0
        ) + 2.5;
        autoTable(doc, {
          startY: y,
          margin: { left: marginX, right: marginX },
          head: [['No', 'Nama', 'Kelas']],
          body: data.students.map((st, idx) => [String(idx + 1), st.nama, st.kelas]),
          theme: 'grid',
          styles: {
            font: 'times',
            fontSize: 11,
            textColor: [0, 0, 0],
            lineColor: [0, 0, 0],
            lineWidth: 0.25,
            cellPadding: LETTER_TABLE_BODY_PADDING,
            valign: 'middle',
          },
          headStyles: {
            fillColor: [255, 255, 255],
            textColor: [0, 0, 0],
            fontStyle: 'bold',
            halign: 'center',
            lineColor: [0, 0, 0],
            lineWidth: 0.25,
            cellPadding: LETTER_TABLE_HEAD_PADDING,
          },
          columnStyles: {
            0: { halign: 'center', cellWidth: 14 },
            1: { halign: 'left' },
            2: { halign: 'center', cellWidth: 32 },
          },
        });
        y = doc.lastAutoTable ? doc.lastAutoTable.finalY + 6 : y + 25;
      }
      doc.setFont('times', 'normal');
      doc.setFontSize(11.5);
      y = drawJustifiedParagraphPDF(doc, data.kalimatKegiatan, marginX, y, contentWidth, 5.8, 0) + 2;
      y = drawAlignedFieldsPDF(doc, data.eventRows, y, marginX + 8, marginX + 38, marginX + 42, 5.8) + 3.5;
      y = drawJustifiedParagraphPDF(doc, data.penutup, marginX, y, contentWidth, 5.8, 0) + 3;
    } else if (
      jenis === 'Surat Izin Mengikuti Lomba atau Kegiatan' ||
      jenis === 'Surat Izin Mengikuti Lomba / Kegiatan Murid' ||
      jenis === 'Surat Izin Mengikuti Lomba / Kegiatan Siswa'
    ) {
      const data = buildIzinLombaContentData(req);
      y = drawJustifiedParagraphPDF(doc, data.pembuka, marginX, y, contentWidth, 5.8, 0) + 3;
      const izinLabelX = marginX;
      const izinColonX = marginX + 26;
      const izinValX = marginX + 30;
      if (data.pendampingList.length > 1) {
        if (y > doc.internal.pageSize.getHeight() - 20) {
          doc.addPage();
          y = 20;
        }
        doc.setFont('times', 'normal');
        doc.setFontSize(11.5);
        doc.text('Pendamping', izinLabelX, y);
        doc.text(':', izinColonX, y);
        const maxPendampingW = pageWidth - marginX - izinValX;
        data.pendampingList.forEach((pName) => {
          const lines = doc.splitTextToSize(pName, maxPendampingW) as string[];
          lines.forEach((line) => {
            if (y > doc.internal.pageSize.getHeight() - 20) {
              doc.addPage();
              y = 20;
            }
            doc.text(line, izinValX, y);
            y += 5.8;
          });
        });
      } else {
        y = drawAlignedFieldsPDF(
          doc,
          [['Pendamping', data.pendamping || '-']],
          y,
          izinLabelX,
          izinColonX,
          izinValX,
          5.8
        );
      }

      const afterEst =
        estimateWrappedHeightPDF(doc, data.kalimatKegiatan, contentWidth, 5.8) +
        2 +
        estimateFieldsHeightPDF(doc, data.eventRows, contentWidth - 42, 5.8) +
        3.5 +
        estimateWrappedHeightPDF(doc, data.penutup, contentWidth, 5.8) +
        10;
      const useLampiran = shouldUseLampiranPDF(doc, data.students.length, y + 6, afterEst, roleKey);

      y += 2;
      if (y > doc.internal.pageSize.getHeight() - 20) {
        doc.addPage();
        y = 20;
      }
      doc.setFont('times', 'normal');
      doc.setFontSize(11.5);
      doc.text('Murid', izinLabelX, y);
      doc.text(':', izinColonX, y);

      if (useLampiran) {
        doc.text('TERLAMPIR', izinValX, y);
        y += 8.5;
        lampiranSpec = {
          title: `Lampiran ${getLampiranTitleForJenis(jenis)}`,
          nomorSurat: meta.nomorSurat,
          head: [['NO.', 'NAMA', 'KELAS']],
          body: data.students.map((st, idx) => [`${idx + 1}.`, st.nama, st.kelas]),
          columnStyles: {
            0: { halign: 'center', cellWidth: 14 },
            1: { halign: 'left' },
            2: { halign: 'center', cellWidth: 34 },
          },
        };
      } else {
        y += 4;
        autoTable(doc, {
          startY: y,
          margin: { left: marginX, right: marginX },
          head: [['NO.', 'NAMA', 'KELAS']],
          body: data.students.map((st, idx) => [`${idx + 1}.`, st.nama, st.kelas]),
          theme: 'grid',
          styles: {
            font: 'times',
            fontSize: 11,
            textColor: [0, 0, 0],
            lineColor: [0, 0, 0],
            lineWidth: 0.25,
            cellPadding: LETTER_TABLE_BODY_PADDING,
            valign: 'middle',
          },
          headStyles: {
            fillColor: [255, 255, 255],
            textColor: [0, 0, 0],
            fontStyle: 'bold',
            halign: 'center',
            lineColor: [0, 0, 0],
            lineWidth: 0.25,
            cellPadding: LETTER_TABLE_HEAD_PADDING,
          },
          columnStyles: {
            0: { halign: 'center', cellWidth: 14 },
            1: { halign: 'left' },
            2: { halign: 'center', cellWidth: 34 },
          },
        });
        y = doc.lastAutoTable ? doc.lastAutoTable.finalY + 6 : y + 25;
      }
      doc.setFont('times', 'normal');
      doc.setFontSize(11.5);
      y = drawJustifiedParagraphPDF(doc, data.kalimatKegiatan, marginX, y, contentWidth, 5.8, 0) + 2;
      y = drawAlignedFieldsPDF(doc, data.eventRows, y, marginX + 8, marginX + 38, marginX + 42, 5.8) + 3.5;
      y = drawJustifiedParagraphPDF(doc, data.penutup, marginX, y, contentWidth, 5.8, 0) + 3;
    } else if (isIzinKeluarJenis(jenis)) {
      const data = buildIzinKeluarContentData(req);
      const labelX = marginX + 6;
      const colonX = marginX + 43;
      const valX = marginX + 47;
      const lineEndX = marginX + 138;
      const maxValWidth = lineEndX - valX;

      doc.setFont('times', 'normal');
      doc.setFontSize(11.5);
      doc.text(data.subheading, labelX, y);
      doc.text(':', colonX, y);
      y += 9;

      doc.setLineDashPattern([0.5, 0.8], 0);
      doc.setLineWidth(0.25);

      data.rows.forEach(([label, val]) => {
        doc.setFont('times', 'normal');
        doc.setFontSize(11.5);
        doc.text(label, labelX, y);
        doc.text(':', colonX, y);
        const cleanVal = String(val || '').trim();
        if (cleanVal) {
          const wrapped = doc.splitTextToSize(cleanVal, maxValWidth) as string[];
          wrapped.forEach((line, li) => {
            doc.text(line, valX, y);
            doc.line(valX, y + 1.1, lineEndX, y + 1.1);
            if (li < wrapped.length - 1) y += 6.2;
          });
        } else {
          doc.line(valX, y + 1.1, lineEndX, y + 1.1);
        }
        y += 6.8;
      });

      doc.setLineDashPattern([], 0);
      y += 5;
      doc.setFont('times', 'normal');
      doc.setFontSize(11.5);
      doc.text(data.penutup, labelX, y);
      y += 12;

      const dateTextX = pageWidth - marginX - 66;
      doc.text('Makassar,', dateTextX, y);
      const tglValX = dateTextX + 19;
      const tglEndX = pageWidth - marginX - 4;
      if (data.tanggalSurat) {
        doc.text(data.tanggalSurat, tglValX + 1, y);
      }
      doc.setLineDashPattern([0.5, 0.8], 0);
      doc.line(tglValX, y + 1.1, tglEndX, y + 1.1);
      doc.setLineDashPattern([], 0);
      y += 6.5;

      doc.text('Mengetahui,', labelX, y);
      y += 7;

      const colW = (contentWidth - 8) / 3;
      const colCenters = [
        marginX + 4 + colW * 0.5,
        marginX + 4 + colW * 1.5,
        marginX + 4 + colW * 2.5,
      ];
      const lineHalf = 22;

      doc.setFont('times', 'normal');
      doc.setFontSize(11);
      doc.text('Wali Kelas/Guru BK', colCenters[0], y, { align: 'center' });
      doc.text('Guru Mata Pelajaran', colCenters[1], y, { align: 'center' });
      doc.text('Yang Meminta Izin', colCenters[2], y, { align: 'center' });

      if (data.mataPelajaran) {
        doc.setFont('times', 'italic');
        doc.setFontSize(10.5);
        doc.text(data.mataPelajaran, colCenters[1], y + 5.5, { align: 'center' });
      }

      const sigNameY = y + 26;
      doc.setFont('times', 'normal');
      doc.setFontSize(10.5);
      if (data.waliKelas) {
        doc.text(data.waliKelas, colCenters[0], sigNameY, { align: 'center', maxWidth: colW - 4 });
      }
      if (data.guruMapel) {
        doc.text(data.guruMapel, colCenters[1], sigNameY, { align: 'center', maxWidth: colW - 4 });
      }
      if (data.pemintaIzin) {
        doc.text(data.pemintaIzin, colCenters[2], sigNameY, { align: 'center', maxWidth: colW - 4 });
      }

      doc.setLineDashPattern([0.5, 0.8], 0);
      doc.setLineWidth(0.25);
      colCenters.forEach((cx) => {
        doc.line(cx - lineHalf, sigNameY + 1.2, cx + lineHalf, sigNameY + 1.2);
      });
      doc.setLineDashPattern([], 0);
      y = sigNameY + 6;
    } else if (jenis === 'Surat Balasan Kegiatan') {
      const data = buildBalasanKegiatanContentData(req, ttdConfig, roleKey);
      const labelX = marginX + 6;
      const colonX = marginX + 47;
      const valX = marginX + 51;
      const maxValWidth = pageWidth - marginX - valX;
      const pageHeight = doc.internal.pageSize.getHeight();

      y = drawJustifiedParagraphPDF(doc, data.pembuka, marginX, y, contentWidth, 5.8, 0) + 1.8;
      y = drawAlignedFieldsPDF(doc, data.pejabatRows, y, labelX, colonX, valX, 5.8) + 3.5;

      // "Menyatakan menerima dan mengizinkan kepada:" with bold phrase
      doc.setFontSize(11.5);
      let cursorX = marginX;
      const part1 = 'Menyatakan ';
      const part2 = 'menerima dan mengizinkan';
      const part3 = ' kepada:';
      doc.setFont('times', 'normal');
      doc.text(part1, cursorX, y);
      cursorX += doc.getTextWidth(part1);
      doc.setFont('times', 'bold');
      doc.text(part2, cursorX, y);
      cursorX += doc.getTextWidth(part2);
      doc.setFont('times', 'normal');
      doc.text(part3, cursorX, y);
      y += 7.4;

      y = drawAlignedFieldsPDF(doc, data.pemohonRows, y, labelX, colonX, valX, 5.8) + 3.5;
      y = drawJustifiedParagraphPDF(doc, data.dasarKalimat, marginX, y, contentWidth, 5.8, 0) + 2;

      // Rincian rows preserving explicit newlines in Jenis Kegiatan
      doc.setFont('times', 'normal');
      doc.setFontSize(11.5);
      data.rincianRows.forEach(([label, val]) => {
        if (y > pageHeight - 20) {
          doc.addPage();
          y = 20;
        }
        doc.text(label, labelX, y);
        doc.text(':', colonX, y);
        const paragraphs = String(val || '-').split('\n');
        let fieldY = y;
        paragraphs.forEach((pLine, pIdx) => {
          const trimmed = pLine.trim();
          if (!trimmed) {
            if (pIdx > 0) fieldY += 5.0;
            return;
          }
          const wrapped = doc.splitTextToSize(trimmed, maxValWidth) as string[];
          wrapped.forEach((wl) => {
            if (fieldY > pageHeight - 20) {
              doc.addPage();
              fieldY = 20;
            }
            doc.text(wl, valX, fieldY);
            fieldY += 5.8;
          });
        });
        y = Math.max(y + 5.8, fieldY);
      });

      y += 4;
      y = drawJustifiedParagraphPDF(doc, data.penutup, marginX, y, contentWidth, 5.8, 0) + 3;
    } else if (jenis === SURAT_TUGAS_JENIS_LABEL) {
      const data = buildSuratTugasContentData(req);
      const pageHeight = doc.internal.pageSize.getHeight();
      const labelX = marginX;
      const colonX = marginX + 26;
      const valX = marginX + 30;
      const valWidth = contentWidth - 30;

      const drawLabeledJustified = (label: string, text: string) => {
        if (y > pageHeight - 25) {
          doc.addPage();
          y = 20;
        }
        doc.setFont('times', 'normal');
        doc.setFontSize(11.5);
        doc.text(label, labelX, y);
        doc.text(':', colonX, y);
        y = drawJustifiedParagraphPDF(doc, text, valX, y, valWidth, 5.6, 0) + 1.8;
      };

      drawLabeledJustified('Menimbang', data.menimbang);
      drawLabeledJustified('Dasar', data.dasar);

      y += 2;
      doc.setFont('times', 'bold');
      doc.setFontSize(11.5);
      doc.text('Memberi Tugas', pageWidth / 2, y, { align: 'center' });
      y += 7;

      const afterEst =
        6 +
        estimateFieldsHeightPDF(
          doc,
          [
            ['hari, tanggal', data.hariTanggal],
            ['Waktu', data.waktu],
            ['Tempat', data.tempat],
          ],
          contentWidth - 67,
          5.8
        ) +
        16;
      const useLampiran = shouldUseLampiranPDF(doc, data.pegawai.length, y + 6, afterEst, roleKey);

      doc.setFont('times', 'normal');
      doc.setFontSize(11.5);
      doc.text('Kepada', labelX, y);
      doc.text(':', colonX, y);

      if (useLampiran) {
        y = drawJustifiedParagraphPDF(
          doc,
          LAMPIRAN_INTRO_TEXT.suratTugas,
          valX,
          y,
          valWidth,
          5.8,
          0
        ) + 5;
        lampiranSpec = {
          title: `Lampiran ${getLampiranTitleForJenis(jenis)}`,
          nomorSurat: meta.nomorSurat,
          head: [['NO', 'NAMA', 'NIP', 'PANGKAT/GOL']],
          body: data.pegawai.map((row, idx) => [
            String(idx + 1),
            row.nama || '-',
            row.nip || '-',
            row.pangkatGol || '-',
          ]),
          fontSize: 10.5,
          cellPadding: LETTER_TABLE_BODY_PADDING_SM,
          headCellPadding: LETTER_TABLE_HEAD_PADDING_SM,
          columnStyles: {
            0: { cellWidth: 12, halign: 'center' },
            1: { cellWidth: 66 },
            2: { cellWidth: 50 },
            3: { cellWidth: 42 },
          },
        };
      } else {
        y += 4.5;
        autoTable(doc, {
          startY: y,
          margin: { left: valX, right: marginX },
          tableWidth: valWidth,
          theme: 'grid',
          head: [['NO', 'NAMA', 'NIP', 'PANGKAT/GOL']],
          body: data.pegawai.map((row, idx) => [
            String(idx + 1),
            row.nama || '-',
            row.nip || '-',
            row.pangkatGol || '-',
          ]),
          styles: {
            font: 'times',
            fontSize: 10.5,
            textColor: [0, 0, 0],
            lineColor: [0, 0, 0],
            lineWidth: 0.25,
            cellPadding: LETTER_TABLE_BODY_PADDING_SM,
            valign: 'middle',
          },
          headStyles: {
            fillColor: [255, 255, 255],
            textColor: [0, 0, 0],
            fontStyle: 'bold',
            halign: 'center',
            cellPadding: LETTER_TABLE_HEAD_PADDING_SM,
          },
          columnStyles: {
            0: { cellWidth: 11, halign: 'center' },
            1: { cellWidth: 53 },
            2: { cellWidth: 42 },
            3: { cellWidth: 34 },
          },
        });
        y = ((doc as DocWithAutoTable).lastAutoTable?.finalY ?? y + 14) + 7;
      }

      if (y > pageHeight - 40) {
        doc.addPage();
        y = 20;
      }
      doc.setFont('times', 'normal');
      doc.setFontSize(11.5);
      doc.text('Untuk', labelX, y);
      doc.text(':', colonX, y);
      doc.text('1.', valX, y);
      const utkTextX = valX + 6;
      doc.text('Mengikuti kegiatan tersebut yang akan dilaksanakan pada', utkTextX, y);
      y += 6;

      y = drawAlignedFieldsPDF(
        doc,
        [
          ['hari, tanggal', data.hariTanggal],
          ['Waktu', data.waktu],
          ['Tempat', data.tempat],
        ],
        y,
        utkTextX,
        utkTextX + 27,
        utkTextX + 31,
        5.8
      ) + 1.5;

      if (y > pageHeight - 25) {
        doc.addPage();
        y = 20;
      }
      doc.text('2.', valX, y);
      doc.text('Melaporkan hasil pelaksanaan tugas tersebut.', utkTextX, y);
      y += 8;
    } else if (jenis === SURAT_TUGAS_TANPA_DASAR_JENIS_LABEL) {
      const data = buildSuratTugasTanpaDasarContentData(req);
      const pageHeight = doc.internal.pageSize.getHeight();
      if (y > pageHeight - 40) {
        doc.addPage();
        y = 20;
      }

      const afterEst =
        7 +
        estimateFieldsHeightPDF(
          doc,
          [
            ['Hari/tanggal', data.hariTanggal],
            ['Waktu', data.waktu],
            ['Tempat', data.tempat],
          ],
          contentWidth - 44,
          6
        ) +
        6 +
        estimateWrappedHeightPDF(doc, data.penutup, contentWidth, 5.8) +
        10;
      const useLampiran = shouldUseLampiranPDF(doc, data.pegawai.length, y + 8, afterEst, roleKey);

      doc.setFont('times', 'normal');
      doc.setFontSize(11.5);
      const noWidth = 14;
      const pangkatWidth = 66;
      const namaWidth = contentWidth - noWidth - pangkatWidth;

      if (useLampiran) {
        const kegiatanPembuka = data.pembuka.replace(
          /,\s*Kepala Madrasah memberikan tugas kepada:\s*$/i,
          ','
        );
        y = drawJustifiedParagraphPDF(
          doc,
          `${kegiatanPembuka} ${LAMPIRAN_INTRO_TEXT.suratTugas}`,
          marginX,
          y,
          contentWidth,
          5.8,
          0
        ) + 5;
        lampiranSpec = {
          title: `Lampiran ${getLampiranTitleForJenis(jenis)}`,
          nomorSurat: meta.nomorSurat,
          head: [['NO.', 'NAMA', 'Pangkat Jabatan,Gol']],
          body: data.pegawai.map((row, idx) => [
            String(idx + 1),
            row.nama || '-',
            row.pangkatGol || '-',
          ]),
          headFontStyle: 'normal',
          cellPadding: LETTER_TABLE_BODY_PADDING,
          headCellPadding: LETTER_TABLE_HEAD_PADDING,
          columnStyles: {
            0: { cellWidth: noWidth, halign: 'center' },
            1: { cellWidth: namaWidth, halign: 'left' },
            2: { cellWidth: pangkatWidth, halign: 'center' },
          },
        };
      } else {
        y = drawJustifiedParagraphPDF(doc, data.pembuka, marginX, y, contentWidth, 5.8, 0) + 3;
        autoTable(doc, {
          startY: y,
          margin: { left: marginX, right: marginX },
          tableWidth: contentWidth,
          theme: 'grid',
          head: [['NO.', 'NAMA', 'Pangkat Jabatan,Gol']],
          body: data.pegawai.map((row, idx) => [
            String(idx + 1),
            row.nama || '-',
            row.pangkatGol || '-',
          ]),
          styles: {
            font: 'times',
            fontSize: 11,
            textColor: [0, 0, 0],
            lineColor: [0, 0, 0],
            lineWidth: 0.25,
            cellPadding: LETTER_TABLE_BODY_PADDING,
            valign: 'middle',
          },
          headStyles: {
            fillColor: [255, 255, 255],
            textColor: [0, 0, 0],
            fontStyle: 'normal',
            halign: 'center',
            cellPadding: LETTER_TABLE_HEAD_PADDING,
          },
          columnStyles: {
            0: { cellWidth: noWidth, halign: 'center' },
            1: { cellWidth: namaWidth, halign: 'left' },
            2: { cellWidth: pangkatWidth, halign: 'center' },
          },
        });
        y = ((doc as DocWithAutoTable).lastAutoTable?.finalY ?? y + 14) + 8;
      }

      if (y > pageHeight - 45) {
        doc.addPage();
        y = 20;
      }
      doc.setFont('times', 'normal');
      doc.setFontSize(11.5);
      doc.text(data.kalimatJadwal, marginX + 2.5, y);
      y += 7;

      const fieldStartX = marginX + 12;
      y = drawAlignedFieldsPDF(
        doc,
        [
          ['Hari/tanggal', data.hariTanggal],
          ['Waktu', data.waktu],
          ['Tempat', data.tempat],
        ],
        y,
        fieldStartX,
        fieldStartX + 28,
        fieldStartX + 32,
        6
      ) + 3;

      if (y > pageHeight - 25) {
        doc.addPage();
        y = 20;
      }
      y = drawJustifiedParagraphPDF(doc, data.penutup, marginX, y, contentWidth, 5.8, 0) + 4;
    } else {
      addParagraph(
        'Yang bertanda tangan di bawah ini Kepala Madrasah Aliyah Negeri 2 Kota Makassar menerangkan bahwa:',
        true
      );
      y = drawAlignedFieldsPDF(
        doc,
        [
          ['Nama Lengkap', req.nama],
          ['NISN / NIM / NIP', req.identitas],
          ['Kelas / Keterangan', req.kelas],
          ['Keperluan', req.keperluan],
        ],
        y
      ) + 3;
      addParagraph('Demikian surat ini dibuat untuk dipergunakan sebagaimana mestinya.', true);
    }
  }

  if (!isIzinKeluar) {
    drawSignaturePDF(doc, y + 6, roleKey, meta.tglCetak, ttdConfig);
    if (lampiranSpec) {
      drawLampiranPagePDF(doc, lampiranSpec, roleKey, meta.tglCetak, ttdConfig, marginX);
    }
  }
  const safeName = (req.nama || 'Pemohon').replace(/[^a-zA-Z0-9_-]/g, '_');
  return {
    doc,
    fileName: `${req.jenis.replace(/\s+/g, '_')}_${safeName}.pdf`,
  };
}

export function exportLetterRequestPDF(
  req: LetterRequest,
  roleKey: SignatoryKey,
  ttdConfig: TtdConfig,
  customTemplates: CustomTemplate[]
): void {
  const { doc, fileName } = buildLetterRequestPdfDoc(req, roleKey, ttdConfig, customTemplates);
  doc.save(fileName);
}

export function buildLetterRequestPdfDataUrl(
  req: LetterRequest,
  roleKey: SignatoryKey,
  ttdConfig: TtdConfig,
  customTemplates: CustomTemplate[]
): { fileName: string; fileType: string; fileData: string; tooLarge: boolean } {
  const { doc, fileName } = buildLetterRequestPdfDoc(req, roleKey, ttdConfig, customTemplates);
  const raw = doc.output('datauristring');
  const commaIdx = raw.indexOf(',');
  const base64Body = commaIdx >= 0 ? raw.slice(commaIdx + 1) : '';
  const normalized = base64Body ? `data:application/pdf;base64,${base64Body}` : '';
  const tooLarge = !normalized || normalized.length > MAX_DATA_URL_CHARS;
  return {
    fileName,
    fileType: 'application/pdf',
    fileData: tooLarge ? '' : normalized,
    tooLarge,
  };
}

function buildKopWord(): string {
  const logoData = getKemenagLogoDataUrl();
  return `
    <table style="width:100%; border-collapse:collapse; table-layout:fixed; margin:0 0 14pt 0;">
      <tr>
        <td style="width:25pt; padding:0 0 6pt 0; border-bottom:3px double #000; font-size:1pt;">&nbsp;</td>
        <td style="width:76pt; vertical-align:middle; text-align:center; padding:2pt 0 4pt 0; border-bottom:3px double #000;">
          ${logoData ? `<img src="${logoData}" width="101" height="101" style="width:76pt; height:76pt; display:block;" />` : ''}
        </td>
        <td style="width:3pt; padding:0 0 6pt 0; border-bottom:3px double #000; font-size:1pt;">&nbsp;</td>
        <td style="width:360pt; vertical-align:middle; text-align:center; padding:0 0 6pt 0; line-height:1.22; border-bottom:3px double #000; font-family:'Times New Roman', Times, serif;">
          <div style="font-size:14.5pt; font-weight:bold; margin:0 0 1pt 0;">KEMENTERIAN AGAMA REPUBLIK INDONESIA</div>
          <div style="font-size:11.2pt; font-weight:bold; margin:0 0 1pt 0;">KANTOR KEMENTERIAN AGAMA KOTA MAKASSAR</div>
          <div style="font-size:13.2pt; font-weight:bold; margin:0 0 2pt 0;">MADRASAH ALIYAH NEGERI 2 KOTA MAKASSAR</div>
          <div style="font-size:9.8pt; margin:0 0 1pt 0;">Jalan Sultan Alauddin No. 105 Makassar 90221</div>
          <div style="font-size:9.5pt; margin:0;">Pos-el: man2kotamakassar@gmail.com &nbsp;&nbsp; Laman: www.man2kotamakassar.sch.id</div>
        </td>
        <td style="width:17pt; padding:0 0 6pt 0; border-bottom:3px double #000; font-size:1pt;">&nbsp;</td>
      </tr>
    </table>
  `;
}

function buildFieldsTableWord(
  rows: [string, string][],
  indentPt = 24,
  labelWidthPt = 155,
  boldRowIndices: number[] = []
): string {
  const validRows = rows.filter(([, val]) => val);
  if (validRows.length === 0) return '';
  const trs = validRows
    .map(
      ([label, val], idx) => `
    <tr>
      <td style="width:${labelWidthPt}pt; padding:2pt 0 2pt ${indentPt}pt; vertical-align:top;">${escapeHtml(label)}</td>
      <td style="width:12pt; padding:2pt 0; vertical-align:top;">:</td>
      <td style="padding:2pt 0; vertical-align:top; text-align:justify;${boldRowIndices.includes(idx) ? ' font-weight:bold;' : ''}">${escapeHtml(val)}</td>
    </tr>`
    )
    .join('');
  return `<table style="width:100%; border-collapse:collapse; margin:6pt 0; font-size:12pt;">${trs}</table>`;
}

export function exportLetterRequestWord(
  req: LetterRequest,
  roleKey: SignatoryKey,
  ttdConfig: TtdConfig,
  customTemplates: CustomTemplate[]
): void {
  const sig = getSignatoryInfo(roleKey, ttdConfig);
  const meta = buildLetterBodyContent(req, customTemplates);
  const jenis = req.jenis;
  let bodyHtml = '';
  let lampiranHtml = '';

  const buildLampiranWordBlock = (title: string, tableHtml: string) =>
    `<div style="page-break-before:always;">
      <table style="border-collapse:collapse; font-size:11.5pt; margin:0 0 12pt 0; line-height:1.35;">
        <tr><td colspan="3" style="font-weight:bold; padding:0 0 2pt 0;">${escapeHtml(title)}</td></tr>
        <tr><td style="width:46pt; padding:0;">Nomor</td><td style="width:10pt; padding:0;">:</td><td style="padding:0;">${escapeHtml(meta.nomorSurat || '-')}</td></tr>
      </table>
      ${tableHtml}
    </div>`;

  if (meta.isCustom) {
    bodyHtml = meta.customIsi
      .split('\n')
      .map((line) =>
        line.trim()
          ? `<p style="margin:0 0 6pt 0; text-align:justify;">${escapeHtml(line)}</p>`
          : '<p style="margin:0 0 6pt 0;">&nbsp;</p>'
      )
      .join('');
  } else if (jenis === 'Surat Keterangan Aktif Murid' || jenis === 'Surat Keterangan Aktif Siswa') {
    const d = buildAktifSiswaContentData(req, ttdConfig, roleKey);
    bodyHtml = `<p style="margin:0 0 6pt 0;">${escapeHtml(d.pembuka)}</p>${buildFieldsTableWord(d.pejabatRows, 24, 166)}<p style="margin:10pt 0 6pt 0;">Menerangkan bahwa peserta didik:</p>${buildFieldsTableWord(d.siswaRows, 24, 166)}<p style="margin:10pt 0; text-align:justify;">${escapeHtml(d.isiUtama)}</p><p>${escapeHtml(d.penutup)}</p>`;
  } else if (jenis === 'Surat Keterangan Lulus') {
    const d = buildLulusContentData(req, ttdConfig, roleKey);
    const isiHtml = escapeHtml(d.isiUtama).replace(/\bLULUS\b/, '<strong>LULUS</strong>');
    bodyHtml = `<p style="margin:0 0 6pt 0;">${escapeHtml(d.pembuka)}</p>${buildFieldsTableWord(d.pejabatRows, 24, 156)}<p style="margin:10pt 0 6pt 0;">Menerangkan bahwa peserta didik:</p>${buildFieldsTableWord(d.siswaRows, 24, 156)}<p style="margin:10pt 0; text-align:justify;">${isiHtml}</p><p>${escapeHtml(d.penutup)}</p>`;
  } else if (jenis === 'Surat Keterangan Berkelakuan Baik') {
    const d = buildBerkelakuanBaikContentData(req, ttdConfig, roleKey);
    const isiHtml = escapeHtml(d.isiUtama).replace(
      '\u201CBerkelakuan Baik\u201D',
      '<strong>\u201CBerkelakuan Baik\u201D</strong>'
    );
    bodyHtml = `<p style="margin:0 0 6pt 0;">${escapeHtml(d.pembuka)}</p>${buildFieldsTableWord(d.pejabatRows, 24, 156)}<p style="margin:10pt 0 6pt 0;">Menerangkan bahwa:</p>${buildFieldsTableWord(d.siswaRows, 24, 156)}<p style="margin:10pt 0; text-align:justify;">${isiHtml}</p><p>${escapeHtml(d.penutup)}</p>`;
  } else if (jenis === 'Surat Keterangan Tidak Terbit SKHU') {
    const d = buildTidakTerbitSKHUContentData(req, ttdConfig, roleKey);
    bodyHtml = `<p style="margin:0 0 6pt 0;">${escapeHtml(d.pembuka)}</p>${buildFieldsTableWord(d.pejabatRows, 24, 156)}<p style="margin:10pt 0 6pt 0;">Menerangkan bahwa peserta didik:</p>${buildFieldsTableWord(d.siswaRows, 24, 156)}<p style="margin:10pt 0; text-align:justify;">${escapeHtml(d.isiUtama)}</p><p>${escapeHtml(d.penutup)}</p>`;
  } else if (isKesalahanIjazahJenis(jenis)) {
    const d = buildKesalahanIjazahContentData(req, ttdConfig, roleKey);
    const rowsHtml = d.rows
      .map(
        (row) => `
      <tr>
        <td style="border:1pt solid #000; padding:0.5pt 5pt; line-height:1.5; text-align:center; vertical-align:middle;">${escapeHtml(row.yangSalah || '-').replace(/\n/g, '<br/>')}</td>
        <td style="border:1pt solid #000; padding:0.5pt 5pt; line-height:1.5; text-align:center; vertical-align:middle;">${escapeHtml(row.yangBenar || '-').replace(/\n/g, '<br/>')}</td>
        <td style="border:1pt solid #000; padding:0.5pt 5pt; line-height:1.5; text-align:center; vertical-align:middle;">${escapeHtml(row.keterangan || '-').replace(/\n/g, '<br/>')}</td>
      </tr>`
      )
      .join('');
    const kalimatHtml = d.jenisKesalahan
      ? `Benar terjadi kesalahan penulisan <strong>${escapeHtml(d.jenisKesalahan)}</strong> pada Ijazah dengan perbaikan sebagai berikut :`
      : escapeHtml(d.kalimatKesalahan);
    bodyHtml = `<p style="margin:0 0 6pt 0;">${escapeHtml(d.pembuka)}</p>${buildFieldsTableWord(d.pejabatRows, 24, 156)}<p style="margin:12pt 0 6pt 0;">${escapeHtml(d.subheadingSiswa)}</p>${buildFieldsTableWord(d.siswaRows, 24, 156)}<p style="margin:12pt 0 8pt 0;">${kalimatHtml}</p><table style="width:100%; border-collapse:collapse; margin:0 0 10pt 0; font-size:11.5pt; line-height:1.5;"><thead><tr><th style="width:33%; border:1pt solid #000; padding:0.5pt 5pt; text-align:center; font-weight:normal;">YANG SALAH</th><th style="width:40%; border:1pt solid #000; padding:0.5pt 5pt; text-align:center; font-weight:normal;">YANG BENAR</th><th style="width:27%; border:1pt solid #000; padding:0.5pt 5pt; text-align:center; font-weight:normal;">KETERANGAN</th></tr></thead><tbody>${rowsHtml}</tbody></table><p style="margin:6pt 0 0 0; text-align:justify;">${escapeHtml(d.penutup)}</p>`;
  } else if (jenis === PERBAIKAN_IDENTITAS_JENIS_LABEL) {
    const d = buildPerbaikanIdentitasContentData(req, ttdConfig, roleKey);
    const hasKeteranganCol = d.rows.some((row) => Boolean(row.keterangan?.trim()));
    const rowsHtml = d.rows
      .map(
        (row) => `
      <tr>
        <td style="border:1pt solid #000; padding:4pt 6pt; line-height:1.5; text-align:center; vertical-align:middle; font-weight:bold;">${escapeHtml(row.yangSalah || '-').replace(/\n/g, '<br/>')}</td>
        <td style="border:1pt solid #000; padding:4pt 6pt; line-height:1.5; text-align:center; vertical-align:middle; font-weight:bold;">${escapeHtml(row.yangBenar || '-').replace(/\n/g, '<br/>')}</td>${
          hasKeteranganCol
            ? `\n        <td style="border:1pt solid #000; padding:4pt 6pt; line-height:1.5; text-align:center; vertical-align:middle; font-weight:normal;">${escapeHtml(row.keterangan || '-').replace(/\n/g, '<br/>')}</td>`
            : ''
        }
      </tr>`
      )
      .join('');
    const theadHtml = hasKeteranganCol
      ? `<tr><th style="width:33%; background:#f1f5f9; border:1pt solid #000; padding:4pt 6pt; text-align:center; font-weight:bold;">${escapeHtml(d.headerSalah)}</th><th style="width:37%; background:#f1f5f9; border:1pt solid #000; padding:4pt 6pt; text-align:center; font-weight:bold;">${escapeHtml(d.headerBenar)}</th><th style="width:30%; background:#f1f5f9; border:1pt solid #000; padding:4pt 6pt; text-align:center; font-weight:bold;">KETERANGAN</th></tr>`
      : `<tr><th style="width:50%; background:#f1f5f9; border:1pt solid #000; padding:4pt 6pt; text-align:center; font-weight:bold;">${escapeHtml(d.headerSalah)}</th><th style="width:50%; background:#f1f5f9; border:1pt solid #000; padding:4pt 6pt; text-align:center; font-weight:bold;">${escapeHtml(d.headerBenar)}</th></tr>`;
    const kalimatHtml = `Benar terjadi kesalahan <strong>${escapeHtml(d.keteranganKesalahan)}</strong>, dengan perbaikan sebagai berikut:`;
    bodyHtml = `<p style="margin:0 0 6pt 0;">${escapeHtml(d.pembuka)}</p>${buildFieldsTableWord(d.pejabatRows, 24, 156, [0])}<p style="margin:12pt 0 6pt 0;">${escapeHtml(d.subheadingSiswa)}</p>${buildFieldsTableWord(d.siswaRows, 24, 156, [0])}<p style="margin:12pt 0 8pt 0; text-align:justify;">${kalimatHtml}</p><table style="width:100%; border-collapse:collapse; margin:0 0 10pt 0; font-size:11pt; line-height:1.5;"><thead>${theadHtml}</thead><tbody>${rowsHtml}</tbody></table><p style="margin:6pt 0 0 0; text-align:justify;">${escapeHtml(d.penutup)}</p>`;
  } else if (jenis === 'Surat Keterangan Kelas XII') {
    const d = buildKelasXIIContentData(req, ttdConfig, roleKey);
    bodyHtml = `<p style="margin:0 0 6pt 0;">${escapeHtml(d.pembuka)}</p>${buildFieldsTableWord(d.pejabatRows, 24, 155)}<p style="margin:10pt 0 6pt 0;">Menerangkan bahwa peserta didik:</p>${buildFieldsTableWord(d.siswaRows, 24, 155)}<p style="margin:10pt 0; text-align:justify;">${escapeHtml(d.isiUtama)}</p><p>${escapeHtml(d.penutup)}</p>`;
  } else if (jenis === 'Surat Keterangan Telah Melakukan Penelitian') {
    const d = buildPenelitianContentData(req, ttdConfig, roleKey);
    bodyHtml = `<p style="text-align:justify;">${escapeHtml(d.pembuka)}</p>${buildFieldsTableWord(d.pejabatRows, 24, 155)}<p style="margin:6pt 0;">Menerangkan bahwa:</p>${buildFieldsTableWord(d.penelitiRows, 24, 155)}<p style="margin:8pt 0; text-align:justify;">${escapeHtml(d.isiUtama)}</p><p>${escapeHtml(d.penutup)}</p>`;
  } else if (jenis === 'Surat Keterangan Telah Melakukan PPL') {
    const d = buildPPLContentData(req, ttdConfig, roleKey);
    const rowsHtml = d.students
      .map(
        (st, idx) =>
          `<tr><td style="border:1px solid #000; padding:0.5pt 5pt; line-height:1.5; text-align:center;">${idx + 1}</td><td style="border:1px solid #000; padding:0.5pt 5pt; line-height:1.5;">${escapeHtml(st.nama)}</td><td style="border:1px solid #000; padding:0.5pt 5pt; line-height:1.5; text-align:center;">${escapeHtml(st.nim)}</td></tr>`
      )
      .join('');
    bodyHtml = `<p>${escapeHtml(d.pembuka)}</p>${buildFieldsTableWord(d.pejabatRows)}<p>Menerangkan bahwa :</p><table style="width:100%; border-collapse:collapse; margin:4pt 0 10pt 0; font-size:11.5pt; line-height:1.5;"><thead><tr><th style="width:40pt; border:1px solid #000; padding:0.5pt 5pt;">NO</th><th style="border:1px solid #000; padding:0.5pt 5pt;">NAMA</th><th style="width:130pt; border:1px solid #000; padding:0.5pt 5pt;">NIM</th></tr></thead><tbody>${rowsHtml}</tbody></table><p style="text-align:justify;">${escapeHtml(d.isiUtama)}</p><p>${escapeHtml(d.penutup)}</p>`;
  } else if (
    jenis === 'Surat Rekomendasi' ||
    jenis === 'Surat Rekomendasi Lomba Murid' ||
    jenis === 'Surat Rekomendasi Lomba Siswa'
  ) {
    const d = buildRekomendasiContentData(req, ttdConfig, roleKey);
    const rowsHtml = d.students
      .map(
        (st, idx) =>
          `<tr><td style="border:1px solid #000; padding:0.5pt 5pt; line-height:1.5; text-align:center;">${idx + 1}</td><td style="border:1px solid #000; padding:0.5pt 5pt; line-height:1.5;">${escapeHtml(st.nama)}</td><td style="border:1px solid #000; padding:0.5pt 5pt; line-height:1.5; text-align:center;">${escapeHtml(st.kelas)}</td></tr>`
      )
      .join('');
    const tableHtml = `<table style="width:100%; border-collapse:collapse; margin:4pt 0 10pt 0; font-size:11.5pt; line-height:1.5;"><thead><tr><th style="width:38pt; border:1px solid #000; padding:0.5pt 5pt;">No</th><th style="border:1px solid #000; padding:0.5pt 5pt;">Nama</th><th style="width:85pt; border:1px solid #000; padding:0.5pt 5pt;">Kelas</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
    if (d.students.length > LAMPIRAN_NAME_THRESHOLD) {
      bodyHtml = `<p>${escapeHtml(d.pembuka)}</p>${buildFieldsTableWord(d.pejabatRows, 24, 155)}<p style="text-align:justify;">${escapeHtml(LAMPIRAN_INTRO_TEXT.rekomendasi)}</p><p style="text-align:justify;">${escapeHtml(d.kalimatKegiatan)}</p>${buildFieldsTableWord(d.eventRows, 24, 110)}<p>${escapeHtml(d.penutup)}</p>`;
      lampiranHtml = buildLampiranWordBlock(`Lampiran ${getLampiranTitleForJenis(jenis)}`, tableHtml);
    } else {
      bodyHtml = `<p>${escapeHtml(d.pembuka)}</p>${buildFieldsTableWord(d.pejabatRows, 24, 155)}<p style="text-align:justify;">Dengan ini memberikan Rekomendasi pada murid yang namanya tercantum di bawah ini:</p>${tableHtml}<p style="text-align:justify;">${escapeHtml(d.kalimatKegiatan)}</p>${buildFieldsTableWord(d.eventRows, 24, 110)}<p>${escapeHtml(d.penutup)}</p>`;
    }
  } else if (
    jenis === 'Surat Izin Mengikuti Lomba atau Kegiatan' ||
    jenis === 'Surat Izin Mengikuti Lomba / Kegiatan Murid' ||
    jenis === 'Surat Izin Mengikuti Lomba / Kegiatan Siswa'
  ) {
    const d = buildIzinLombaContentData(req);
    const rowsHtml = d.students
      .map(
        (st, idx) =>
          `<tr><td style="border:1px solid #000; padding:0.5pt 5pt; line-height:1.5; text-align:center;">${idx + 1}.</td><td style="border:1px solid #000; padding:0.5pt 5pt; line-height:1.5;">${escapeHtml(st.nama)}</td><td style="border:1px solid #000; padding:0.5pt 5pt; line-height:1.5; text-align:center;">${escapeHtml(st.kelas)}</td></tr>`
      )
      .join('');
    const pendampingHtml =
      d.pendampingList.length > 0
        ? d.pendampingList.map((pName) => escapeHtml(pName)).join('<br/>')
        : '-';
    const tableHtml = `<table style="width:100%; border-collapse:collapse; margin:4pt 0 10pt 0; font-size:11.5pt; line-height:1.5;"><thead><tr><th style="width:38pt; border:1px solid #000; padding:0.5pt 5pt;">NO.</th><th style="border:1px solid #000; padding:0.5pt 5pt;">NAMA</th><th style="width:85pt; border:1px solid #000; padding:0.5pt 5pt;">KELAS</th></tr></thead><tbody>${rowsHtml}</tbody></table>`;
    if (d.students.length > LAMPIRAN_NAME_THRESHOLD) {
      const headerTableHtml = `<table style="width:100%; border-collapse:collapse; margin:4pt 0 10pt 0; font-size:11.5pt;"><tr><td style="width:82pt; padding:1.5pt 0; vertical-align:top;">Pendamping</td><td style="width:10pt; padding:1.5pt 0; vertical-align:top;">:</td><td style="padding:1.5pt 0; vertical-align:top;">${pendampingHtml}</td></tr><tr><td style="width:82pt; padding:6pt 0 1.5pt 0; vertical-align:top;">Murid</td><td style="width:10pt; padding:6pt 0 1.5pt 0; vertical-align:top;">:</td><td style="padding:6pt 0 1.5pt 0; vertical-align:top;">TERLAMPIR</td></tr></table>`;
      bodyHtml = `<p style="text-align:justify;">${escapeHtml(d.pembuka)}</p>${headerTableHtml}<p style="text-align:justify;">${escapeHtml(d.kalimatKegiatan)}</p>${buildFieldsTableWord(d.eventRows, 24, 110)}<p>${escapeHtml(d.penutup)}</p>`;
      lampiranHtml = buildLampiranWordBlock(`Lampiran ${getLampiranTitleForJenis(jenis)}`, tableHtml);
    } else {
      const headerTableHtml = `<table style="width:100%; border-collapse:collapse; margin:4pt 0 6pt 0; font-size:11.5pt;"><tr><td style="width:82pt; padding:1.5pt 0; vertical-align:top;">Pendamping</td><td style="width:10pt; padding:1.5pt 0; vertical-align:top;">:</td><td style="padding:1.5pt 0; vertical-align:top;">${pendampingHtml}</td></tr><tr><td style="width:82pt; padding:6pt 0 1.5pt 0; vertical-align:top;">Murid</td><td style="width:10pt; padding:6pt 0 1.5pt 0; vertical-align:top;">:</td><td style="padding:6pt 0 1.5pt 0; vertical-align:top;">&nbsp;</td></tr></table>`;
      bodyHtml = `<p style="text-align:justify;">${escapeHtml(d.pembuka)}</p>${headerTableHtml}${tableHtml}<p style="text-align:justify;">${escapeHtml(d.kalimatKegiatan)}</p>${buildFieldsTableWord(d.eventRows, 24, 110)}<p>${escapeHtml(d.penutup)}</p>`;
    }
  } else if (isIzinKeluarJenis(jenis)) {
    const d = buildIzinKeluarContentData(req);
    const rowsHtml = d.rows
      .map(
        ([label, val]) => `
        <tr>
          <td style="width:108pt; padding:2.5pt 0 2.5pt 16pt; vertical-align:bottom;">${escapeHtml(label)}</td>
          <td style="width:12pt; padding:2.5pt 0; vertical-align:bottom;">:</td>
          <td style="width:270pt; padding:2.5pt 0; border-bottom:1pt dotted #000; vertical-align:bottom;">${val ? escapeHtml(val) : '&nbsp;'}</td>
        </tr>`
      )
      .join('');
    bodyHtml = `
      <table style="border-collapse:collapse; font-size:12pt; margin-bottom:8pt;">
        <tr>
          <td style="width:108pt; padding:2pt 0 2pt 16pt;">${escapeHtml(d.subheading)}</td>
          <td style="width:12pt; padding:2pt 0;">:</td>
          <td></td>
        </tr>
      </table>
      <table style="border-collapse:collapse; font-size:12pt; margin-bottom:14pt;">${rowsHtml}</table>
      <p style="margin:6pt 0 24pt 16pt; font-size:12pt;">${escapeHtml(d.penutup)}</p>
      <div style="text-align:right; font-size:12pt; margin:0 12pt 10pt 0;">
        Makassar, <span style="display:inline-block; min-width:115pt; border-bottom:1pt dotted #000; text-align:left; padding-left:4pt;">${d.tanggalSurat ? escapeHtml(d.tanggalSurat) : '&nbsp;'}</span>
      </div>
      <div style="margin:0 0 12pt 16pt; font-size:12pt;">Mengetahui,</div>
      <table style="width:100%; border-collapse:collapse; font-size:11.5pt; text-align:center;">
        <tr>
          <td style="width:33.3%; vertical-align:top; padding:0 8pt;">
            <div>Wali Kelas/Guru BK</div>
            <div style="height:56pt;"></div>
            <div style="border-bottom:1pt dotted #000; min-height:14pt;">${d.waliKelas ? escapeHtml(d.waliKelas) : '&nbsp;'}</div>
          </td>
          <td style="width:33.3%; vertical-align:top; padding:0 8pt;">
            <div>Guru Mata Pelajaran</div>
            <div style="font-style:italic; font-size:10.5pt; min-height:14pt;">${d.mataPelajaran ? escapeHtml(d.mataPelajaran) : '&nbsp;'}</div>
            <div style="height:42pt;"></div>
            <div style="border-bottom:1pt dotted #000; min-height:14pt;">${d.guruMapel ? escapeHtml(d.guruMapel) : '&nbsp;'}</div>
          </td>
          <td style="width:33.3%; vertical-align:top; padding:0 8pt;">
            <div>Yang Meminta Izin</div>
            <div style="height:56pt;"></div>
            <div style="border-bottom:1pt dotted #000; min-height:14pt;">${d.pemintaIzin ? escapeHtml(d.pemintaIzin) : '&nbsp;'}</div>
          </td>
        </tr>
      </table>`;
  } else if (jenis === 'Surat Balasan Kegiatan') {
    const d = buildBalasanKegiatanContentData(req, ttdConfig, roleKey);
    const rincianTrs = d.rincianRows
      .map(
        ([label, val]) => `
    <tr>
      <td style="width:128pt; padding:2pt 0 2pt 18pt; vertical-align:top;">${escapeHtml(label)}</td>
      <td style="width:12pt; padding:2pt 0; vertical-align:top;">:</td>
      <td style="padding:2pt 0; vertical-align:top; text-align:left; word-break:break-word;">${escapeHtml(val).replace(/\n/g, '<br/>')}</td>
    </tr>`
      )
      .join('');
    bodyHtml = `<p style="margin:0 0 6pt 0;">${escapeHtml(d.pembuka)}</p>${buildFieldsTableWord(d.pejabatRows, 18, 128)}<p style="margin:10pt 0 6pt 0;">Menyatakan <strong>menerima dan mengizinkan</strong> kepada:</p>${buildFieldsTableWord(d.pemohonRows, 18, 128)}<p style="margin:10pt 0 6pt 0; text-align:justify;">${escapeHtml(d.dasarKalimat)}</p><table style="width:100%; border-collapse:collapse; margin:6pt 0; font-size:12pt;">${rincianTrs}</table><p style="margin:10pt 0 0 0; text-align:justify;">${escapeHtml(d.penutup)}</p>`;
  } else if (jenis === SURAT_TUGAS_JENIS_LABEL) {
    const d = buildSuratTugasContentData(req);
    const pegawaiRowsHtml = d.pegawai
      .map(
        (row, idx) => `
      <tr>
        <td style="border:1pt solid #000; padding:0.5pt 4pt; line-height:1.5; text-align:center;">${idx + 1}</td>
        <td style="border:1pt solid #000; padding:0.5pt 4pt; line-height:1.5;">${escapeHtml(row.nama || '-')}</td>
        <td style="border:1pt solid #000; padding:0.5pt 4pt; line-height:1.5;">${escapeHtml(row.nip || '-')}</td>
        <td style="border:1pt solid #000; padding:0.5pt 4pt; line-height:1.5;">${escapeHtml(row.pangkatGol || '-')}</td>
      </tr>`
      )
      .join('');
    const tableHtml = `<table style="width:100%; border-collapse:collapse; font-size:10.5pt; line-height:1.5; margin-top:4pt;">
      <thead>
        <tr>
          <th style="border:1pt solid #000; padding:0.5pt 4pt; width:28pt; text-align:center;">NO</th>
          <th style="border:1pt solid #000; padding:0.5pt 4pt; text-align:center;">NAMA</th>
          <th style="border:1pt solid #000; padding:0.5pt 4pt; width:125pt; text-align:center;">NIP</th>
          <th style="border:1pt solid #000; padding:0.5pt 4pt; width:96pt; text-align:center;">PANGKAT/GOL</th>
        </tr>
      </thead>
      <tbody>${pegawaiRowsHtml}</tbody>
    </table>`;
    const useLampiran = d.pegawai.length > LAMPIRAN_NAME_THRESHOLD;
    if (useLampiran) {
      lampiranHtml = buildLampiranWordBlock(`Lampiran ${getLampiranTitleForJenis(jenis)}`, tableHtml);
    }
    bodyHtml = `
      <table style="width:100%; border-collapse:collapse; font-size:12pt; margin-bottom:8pt;">
        <tr>
          <td style="width:82pt; vertical-align:top; padding:2pt 0;">Menimbang</td>
          <td style="width:12pt; vertical-align:top; padding:2pt 0;">:</td>
          <td style="vertical-align:top; padding:2pt 0; text-align:justify;">${escapeHtml(d.menimbang).replace(/\n/g, '<br/>')}</td>
        </tr>
        <tr>
          <td style="vertical-align:top; padding:4pt 0 2pt 0;">Dasar</td>
          <td style="vertical-align:top; padding:4pt 0 2pt 0;">:</td>
          <td style="vertical-align:top; padding:4pt 0 2pt 0; text-align:justify;">${escapeHtml(d.dasar).replace(/\n/g, '<br/>')}</td>
        </tr>
      </table>
      <p style="text-align:center; font-weight:bold; margin:8pt 0;">Memberi Tugas</p>
      <table style="width:100%; border-collapse:collapse; font-size:12pt;">
        <tr>
          <td style="width:82pt; vertical-align:top; padding:2pt 0;">Kepada</td>
          <td style="width:12pt; vertical-align:top; padding:2pt 0;">:</td>
          <td style="padding:2pt 0; text-align:justify;">
            ${useLampiran ? escapeHtml(LAMPIRAN_INTRO_TEXT.suratTugas) : tableHtml}
          </td>
        </tr>
        <tr>
          <td style="vertical-align:top; padding:10pt 0 2pt 0;">Untuk</td>
          <td style="vertical-align:top; padding:10pt 0 2pt 0;">:</td>
          <td style="vertical-align:top; padding:10pt 0 2pt 0;">
            <table style="width:100%; border-collapse:collapse; font-size:12pt;">
              <tr>
                <td style="width:18pt; vertical-align:top;">1.</td>
                <td style="vertical-align:top;">Mengikuti kegiatan tersebut yang akan dilaksanakan pada
                  <table style="width:100%; border-collapse:collapse; font-size:12pt; margin:2pt 0 4pt 0;">
                    <tr><td style="width:84pt;">hari, tanggal</td><td style="width:12pt;">:</td><td>${escapeHtml(d.hariTanggal)}</td></tr>
                    <tr><td>Waktu</td><td>:</td><td>${escapeHtml(d.waktu)}</td></tr>
                    <tr><td>Tempat</td><td>:</td><td>${escapeHtml(d.tempat)}</td></tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td style="vertical-align:top;">2.</td>
                <td style="vertical-align:top;">Melaporkan hasil pelaksanaan tugas tersebut.</td>
              </tr>
            </table>
          </td>
        </tr>
      </table>`;
  } else if (jenis === SURAT_TUGAS_TANPA_DASAR_JENIS_LABEL) {
    const d = buildSuratTugasTanpaDasarContentData(req);
    const pegawaiRowsHtml = d.pegawai
      .map(
        (row, idx) => `
      <tr>
        <td style="border:1pt solid #000; padding:0.5pt 5pt; line-height:1.5; text-align:center;">${idx + 1}</td>
        <td style="border:1pt solid #000; padding:0.5pt 5pt; line-height:1.5;">${escapeHtml(row.nama || '-')}</td>
        <td style="border:1pt solid #000; padding:0.5pt 5pt; line-height:1.5; text-align:center;">${escapeHtml(row.pangkatGol || '-')}</td>
      </tr>`
      )
      .join('');
    const tableHtml = `<table style="width:100%; border-collapse:collapse; font-size:11.5pt; line-height:1.5; margin:4pt 0 10pt 0;">
        <thead>
          <tr>
            <th style="border:1pt solid #000; padding:0.5pt 5pt; width:36pt; text-align:center; font-weight:normal;">NO.</th>
            <th style="border:1pt solid #000; padding:0.5pt 5pt; text-align:center; font-weight:normal;">NAMA</th>
            <th style="border:1pt solid #000; padding:0.5pt 5pt; width:175pt; text-align:center; font-weight:normal;">Pangkat Jabatan,Gol</th>
          </tr>
        </thead>
        <tbody>${pegawaiRowsHtml}</tbody>
      </table>`;
    const useLampiran = d.pegawai.length > LAMPIRAN_NAME_THRESHOLD;
    if (useLampiran) {
      const kegiatanPembuka = d.pembuka.replace(
        /,\s*Kepala Madrasah memberikan tugas kepada:\s*$/i,
        ','
      );
      bodyHtml = `
        <p style="margin:0 0 10pt 0; text-align:justify; font-size:12pt;">${escapeHtml(`${kegiatanPembuka} ${LAMPIRAN_INTRO_TEXT.suratTugas}`)}</p>
        <p style="margin:8pt 0 6pt 8pt; font-size:12pt;">${escapeHtml(d.kalimatJadwal)}</p>
        <table style="width:100%; border-collapse:collapse; font-size:12pt; margin:0 0 10pt 32pt;">
          <tr><td style="width:82pt; vertical-align:top; padding:1.5pt 0;">Hari/tanggal</td><td style="width:12pt; vertical-align:top; padding:1.5pt 0;">:</td><td style="vertical-align:top; padding:1.5pt 0;">${escapeHtml(d.hariTanggal)}</td></tr>
          <tr><td style="vertical-align:top; padding:1.5pt 0;">Waktu</td><td style="vertical-align:top; padding:1.5pt 0;">:</td><td style="vertical-align:top; padding:1.5pt 0;">${escapeHtml(d.waktu)}</td></tr>
          <tr><td style="vertical-align:top; padding:1.5pt 0;">Tempat</td><td style="vertical-align:top; padding:1.5pt 0;">:</td><td style="vertical-align:top; padding:1.5pt 0;">${escapeHtml(d.tempat)}</td></tr>
        </table>
        <p style="margin:8pt 0 0 0; text-align:justify; font-size:12pt;">${escapeHtml(d.penutup)}</p>`;
      lampiranHtml = buildLampiranWordBlock(`Lampiran ${getLampiranTitleForJenis(jenis)}`, tableHtml);
    } else {
      bodyHtml = `
        <p style="margin:0 0 10pt 0; text-align:justify; font-size:12pt;">${escapeHtml(d.pembuka)}</p>
        ${tableHtml}
        <p style="margin:8pt 0 6pt 8pt; font-size:12pt;">${escapeHtml(d.kalimatJadwal)}</p>
        <table style="width:100%; border-collapse:collapse; font-size:12pt; margin:0 0 10pt 32pt;">
          <tr><td style="width:82pt; vertical-align:top; padding:1.5pt 0;">Hari/tanggal</td><td style="width:12pt; vertical-align:top; padding:1.5pt 0;">:</td><td style="vertical-align:top; padding:1.5pt 0;">${escapeHtml(d.hariTanggal)}</td></tr>
          <tr><td style="vertical-align:top; padding:1.5pt 0;">Waktu</td><td style="vertical-align:top; padding:1.5pt 0;">:</td><td style="vertical-align:top; padding:1.5pt 0;">${escapeHtml(d.waktu)}</td></tr>
          <tr><td style="vertical-align:top; padding:1.5pt 0;">Tempat</td><td style="vertical-align:top; padding:1.5pt 0;">:</td><td style="vertical-align:top; padding:1.5pt 0;">${escapeHtml(d.tempat)}</td></tr>
        </table>
        <p style="margin:8pt 0 0 0; text-align:justify; font-size:12pt;">${escapeHtml(d.penutup)}</p>`;
    }
  } else {
    bodyHtml = `<p style="text-indent:28pt; text-align:justify;">Yang bertanda tangan di bawah ini Kepala Madrasah Aliyah Negeri 2 Kota Makassar menerangkan bahwa:</p>${buildFieldsTableWord([
      ['Nama Lengkap', req.nama],
      ['NISN / NIM / NIP', req.identitas],
      ['Kelas / Keterangan', req.kelas],
      ['Keperluan', req.keperluan],
    ])}<p style="text-indent:28pt; text-align:justify;">Demikian surat ini dibuat untuk dipergunakan sebagaimana mestinya.</p>`;
  }

  const sigJabatanBaris1 = roleKey === 'kepala' ? 'Kepala,' : sig.jabatanBaris1;
  const matchAnWord = roleKey !== 'kepala' ? String(sig.jabatanAtas || '').match(/^(a\.n\.)\s*(.*)$/i) : null;
  const sigBlockHtml = matchAnWord
    ? `<table style="width:100%; border-collapse:collapse; table-layout:fixed; margin-top:22pt; font-size:12pt; line-height:1.3;">
        <tr><td style="width:242pt;"></td><td style="width:28pt;"></td><td style="width:210pt; text-align:left;">Makassar, ${escapeHtml(meta.tglCetak)}</td></tr>
        <tr><td></td><td style="text-align:right; padding-right:6pt; white-space:nowrap;">${escapeHtml(matchAnWord[1])}</td><td style="text-align:left;">${escapeHtml(matchAnWord[2])}</td></tr>
        <tr><td></td><td></td><td style="text-align:left;">${escapeHtml(sigJabatanBaris1)}</td></tr>
        <tr><td colspan="3" style="height:48pt;"></td></tr>
        <tr><td></td><td></td><td style="font-weight:bold; text-align:left;">${escapeHtml(sig.nama)}</td></tr>
      </table>`
    : `<div style="margin-top:22pt; margin-left:56%; font-size:12pt; line-height:1.3; text-align:left;">
        <div>Makassar, ${escapeHtml(meta.tglCetak)}</div>
        <div>${escapeHtml(sigJabatanBaris1)}</div>
        <div style="height:48pt;"></div>
        <div style="font-weight:bold;">${escapeHtml(sig.nama)}</div>
      </div>`;

  const nomorLabelWord = jenis === 'Surat Balasan Kegiatan' ? `Nomor: ${escapeHtml(meta.nomorSurat)}` : `Nomor : ${escapeHtml(meta.nomorSurat)}`;
  const fullHtml = `
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
    <head>
      <meta charset='utf-8'>
      <style>
        @page { size: A4; margin: 0.9cm 2cm 1.8cm 2cm; }
        body { font-family: "Times New Roman", Times, serif; font-size: 12pt; line-height: 1.45; color: #000; }
        p { text-align: justify; }
      </style>
    </head>
    <body>
      ${buildKopWord()}
      <div style="text-align:center; margin-bottom:14pt;">
        ${
          isIzinKeluarJenis(jenis)
            ? `<div style="font-size:12pt; font-weight:bold;">${escapeHtml(meta.judul)}</div>`
            : `<div style="font-size:12.5pt; font-weight:bold; text-decoration:underline;">${escapeHtml(meta.judul)}</div>
        <div style="font-size:12pt;">${nomorLabelWord}</div>`
        }
      </div>
      ${bodyHtml}
      ${isIzinKeluarJenis(jenis) ? '' : sigBlockHtml}
      ${!isIzinKeluarJenis(jenis) && lampiranHtml ? `${lampiranHtml}${sigBlockHtml}` : ''}
    </body>
    </html>
  `;

  const safeName = (req.nama || 'Pemohon').replace(/[^a-zA-Z0-9_-]/g, '_');
  downloadBlobFile('\ufeff' + fullHtml, `${req.jenis.replace(/\s+/g, '_')}_${safeName}.doc`, 'application/msword');
}

export function previewTemplatePDF(
  tpl: Pick<CustomTemplate, 'nama' | 'judul' | 'kode' | 'isi'>,
  ttdConfig: TtdConfig
): void {
  const nama = tpl.nama.trim() || 'Surat Keterangan';
  const judul = (tpl.judul.trim() || nama).toUpperCase();
  const kode = tpl.kode.trim() || 'PP.00.6';
  const isi = applyTemplatePlaceholders(tpl.isi.trim(), {
    '{nama}': 'Ahmad Fauzan',
    '{identitas}': '0081234567',
    '{nisn}': '0081234567',
    '{nip}': '198505122010011005',
    '{pangkat_golongan}': 'Penata Tk. I / III/d',
    '{nama_ortu}': 'H. Abdul Rahman',
    '{kelas}': 'XII IPA 1',
    '{tahun_ajaran}': '2025/2026',
    '{ttl}': 'Makassar, 12 Mei 2008',
    '{alamat}': 'Jl. A. P. Pettarani Makassar',
    '{instansi}': 'Universitas Negeri Makassar',
    '{keperluan}': 'Pendaftaran Beasiswa / Seleksi Nasional',
    '{hari_tanggal}': 'Rabu, 16 Desember 2026',
    '{waktu}': 'Rabu, 16 Desember 2026',
    '{kontak}': '081234567890',
  });

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = drawKopSuratPDF(doc);
  doc.setFont('times', 'bold');
  doc.setFontSize(12.5);
  doc.text(judul, pageWidth / 2, y, { align: 'center' });
  y += 5.5;
  doc.setFont('times', 'normal');
  doc.setFontSize(11.5);
  doc.text(`Nomor : B-001/Ma.21.12.02/${kode}/${getKodeBulanTahunSekarang()}`, pageWidth / 2, y, {
    align: 'center',
  });
  y += 10;

  const endY = renderCustomPDFDocument(doc, isi, y, 20, pageWidth - 40);
  drawSignaturePDF(doc, endY + 6, 'kepala', getTanggalHariIniIndo(), ttdConfig);
  doc.save(`Contoh_${nama.replace(/\s+/g, '_')}.pdf`);
}

export function exportIncomingCSV(letters: IncomingLetter[]): void {
  const headers = [
    'No Reg',
    'Tanggal',
    'No Surat Asli',
    'Pengirim',
    'Kontak',
    'Perihal',
    'Posisi Sekarang',
    'ACC Atasan',
    'Balasan Admin',
    'Keterangan Rekapan',
  ];
  const rows = letters.map((l) => {
    const rek = getStatusRekapanSuratMasuk(l);
    const accInfo = hasAtasanAcc(l)
      ? `Sudah ACC (${l.keputusanOleh})`
      : l.keputusanStatus === 'DITOLAK'
        ? `Ditolak (${l.keputusanOleh})`
        : 'Belum ACC';
    const balasanInfo = hasAdminBalasSelesai(l) ? l.balasanAdminPesan : 'Belum dibalas selesai';
    return [
      l.nomorMadrasah || formatCompactIncomingNoReg(l.noSurat),
      l.tanggal,
      l.noSuratAsli,
      l.pengirim,
      l.kontak,
      l.perihal,
      l.tujuan || 'Admin TU',
      accInfo,
      balasanInfo,
      rek.keterangan,
    ]
      .map((v) => `"${String(v || '').replace(/"/g, '""')}"`)
      .join(',');
  });
  downloadBlobFile('\ufeff' + [headers.join(','), ...rows].join('\n'), 'Rekap_Surat_Masuk_MAN2MKS.csv', 'text/csv;charset=utf-8;');
}

export function exportIncomingPDF(letters: IncomingLetter[]): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFontSize(14);
  doc.text('Rekap Surat Masuk E-PTSP MAN 2 Kota Makassar', 14, 15);
  doc.setFontSize(9);
  doc.text(
    'Catatan: Keterangan "Selesai" tercatat apabila Atasan telah ACC dan Admin telah membalas dengan kalimat "Selesai".',
    14,
    20
  );
  autoTable(doc, {
    startY: 24,
    head: [['No. Reg', 'Tanggal', 'No. Surat Asli', 'Pengirim', 'Perihal', 'ACC Atasan', 'Balasan Admin', 'Keterangan Rekapan']],
    body: letters.map((l) => {
      const rek = getStatusRekapanSuratMasuk(l);
      const accInfo = hasAtasanAcc(l)
        ? `Sudah ACC (${l.keputusanOleh})`
        : l.keputusanStatus === 'DITOLAK'
          ? `Ditolak (${l.keputusanOleh})`
          : 'Belum ACC';
      return [
        l.nomorMadrasah || formatCompactIncomingNoReg(l.noSurat),
        l.tanggal,
        l.noSuratAsli,
        l.pengirim,
        l.perihal,
        accInfo,
        hasAdminBalasSelesai(l) ? l.balasanAdminPesan : '-',
        rek.keterangan,
      ];
    }),
  });
  doc.save('Rekap_Surat_Masuk_MAN2MKS.pdf');
}

export function exportBackupJSON(payload: Record<string, unknown>): void {
  downloadBlobFile(JSON.stringify(payload, null, 2), 'Backup_EPTSP_MAN2MKS.json', 'application/json');
}

function formatExportRequestStatus(
  req: Pick<LetterRequest, 'jenis' | 'status' | 'hasilSuratData'>,
  isLegalisasi: boolean
): string {
  const status = req.status;
  if (isLegalisasi) {
    if (status === 'Selesai / Sudah Dicetak' || status === 'Telah di TTD' || status === 'Telah Dilegalisasi') {
      return 'Telah Dilegalisasi (Selesai)';
    }
    if (status === 'Menunggu Pengesahan') return 'Menunggu Pengesahan';
    if (status === 'Sedang Diverifikasi' || status === 'Sedang Diproses') return 'Sedang Diverifikasi';
    return 'Menunggu Verifikasi';
  }
  if (isRequestEffectivelyDone(req)) return 'Telah Ditandatangani';
  if (status === 'Sudah Dicetak') return 'Telah Dicetak';
  return status;
}

export function exportRequestsCSV(requests: LetterRequest[]): void {
  const headers = ['Nomor Surat / Kode', 'Tanggal Ajuan', 'Pemohon', 'Identitas', 'Jenis Layanan', 'Kontak', 'Status'];
  const rows = requests.map((r) => {
    const isLegalisasi = isLegalisasiJenis(r.jenis);
    const refNo = isLegalisasi
      ? formatNomorLegalisasi(r)
      : formatNomorSuratLengkap(r);
    const statusLabel = formatExportRequestStatus(r, isLegalisasi);
    return [refNo, r.tanggalPengajuan, r.nama, r.identitas, formatJenisDisplay(r.jenis), r.kontak, statusLabel]
      .map((v) => `"${String(v || '').replace(/"/g, '""')}"`)
      .join(',');
  });
  downloadBlobFile(
    '\ufeff' + [headers.join(','), ...rows].join('\n'),
    'Rekap_Permintaan_Surat_MAN2MKS.csv',
    'text/csv;charset=utf-8;'
  );
}

export function exportRequestsPDF(requests: LetterRequest[]): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFontSize(14);
  doc.text('Rekap Permintaan Surat Keluar & Legalisasi E-PTSP MAN 2 Kota Makassar', 14, 15);
  autoTable(doc, {
    startY: 22,
    head: [['Nomor Surat / Kode', 'Tgl Ajuan', 'Pemohon', 'Jenis Layanan', 'Kontak', 'Status']],
    body: requests.map((r) => {
      const isLegalisasi = isLegalisasiJenis(r.jenis);
      const statusLabel = formatExportRequestStatus(r, isLegalisasi);
      return [
        isLegalisasi ? formatNomorLegalisasi(r) : formatNomorSuratLengkap(r),
        r.tanggalPengajuan,
        r.nama,
        formatJenisDisplay(r.jenis),
        r.kontak,
        statusLabel,
      ];
    }),
  });
  doc.save('Rekap_Permintaan_Surat_MAN2MKS.pdf');
}

export function exportRekapLombaCSV(letters: IncomingLetter[]): void {
  const headers = [
    'No. Agenda / Registrasi',
    'Tanggal Masuk',
    'No. Surat Asli',
    'Instansi Penyelenggara',
    'Nama Pengirim',
    'Kontak Pengirim',
    'Judul Lomba / Perihal',
    'Bidang Lomba',
    'Tingkat Lomba',
    'Batas Pendaftaran',
    'Guru Tujuan Disposisi',
    'WA Guru Tujuan',
    'Status Tindak Lanjut',
    'Alasan / Catatan Guru',
  ];
  const rows = letters.map((l) =>
    [
      l.nomorMadrasah || l.noSurat,
      l.tanggal,
      l.noSuratAsli,
      l.instansi || '-',
      l.pengirim,
      l.kontak,
      l.perihal,
      getBidangLombaDisplay(l) || '-',
      l.tingkatLomba || '-',
      l.batasPendaftaran ? formatIsoDateIndo(l.batasPendaftaran) : '-',
      l.tujuan || '-',
      l.guruWa || '-',
      getEffectiveLombaStatusLabel(l),
      l.guruAlasan || '-',
    ]
      .map((v) => `"${String(v || '').replace(/"/g, '""')}"`)
      .join(',')
  );
  downloadBlobFile(
    '\ufeff' + [headers.join(','), ...rows].join('\n'),
    'Rekap_Surat_Lomba_MAN2MKS.csv',
    'text/csv;charset=utf-8;'
  );
}

export function exportRekapLombaPDF(letters: IncomingLetter[]): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFontSize(14);
  doc.text('Rekap Surat Undangan / Proposal Lomba — MAN 2 Kota Makassar', 14, 14);
  doc.setFontSize(9);
  doc.setTextColor(90);
  doc.text(`Dicetak pada: ${getTanggalHariIniIndo()} · Total: ${letters.length} surat`, 14, 20);
  doc.setTextColor(0);
  autoTable(doc, {
    startY: 25,
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [6, 78, 59] },
    head: [[
      'No. Agenda & Tgl',
      'Instansi & Judul Lomba',
      'Bidang & Tingkat',
      'Batas Pendaftaran',
      'Guru Tujuan',
      'Status Tindak Lanjut',
    ]],
    body: letters.map((l) => [
      `${l.nomorMadrasah || 'Belum Bernomor'}\n${l.tanggal}`,
      `${l.instansi || l.pengirim}\n${l.perihal}`,
      `${getBidangLombaDisplay(l) || '-'}\n${l.tingkatLomba || '-'}`,
      l.batasPendaftaran ? formatIsoDateIndo(l.batasPendaftaran) : '-',
      `${l.tujuan || '-'}${l.guruWa ? `\nWA: ${l.guruWa}` : ''}`,
      `${getEffectiveLombaStatusLabel(l)}${l.guruAlasan ? `\nAlasan: ${l.guruAlasan}` : ''}`,
    ]),
  });
  doc.save('Rekap_Surat_Lomba_MAN2MKS.pdf');
}

function buildReportWordDocument(title: string, innerHtml: string, landscape = true): string {
  const pageSize = landscape ? '841.9pt 595.3pt' : '595.3pt 841.9pt';
  const orientation = landscape ? 'landscape' : 'portrait';
  return `
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
    <head>
      <meta charset='utf-8'>
      <title>${escapeHtml(title)}</title>
      <style>
        @page WordSection1 {
          size: ${pageSize};
          mso-page-orientation: ${orientation};
          margin: 1.4cm 1.4cm 1.4cm 1.4cm;
        }
        div.WordSection1 { page: WordSection1; }
        body { font-family: 'Times New Roman', Times, serif; font-size: 10pt; color: #111827; line-height: 1.35; }
        table.rekap { width: 100%; border-collapse: collapse; margin-top: 8pt; font-size: 9pt; }
        table.rekap th { background-color: #064e3b; color: #ffffff; border: 1px solid #064e3b; padding: 5pt 6pt; text-align: left; font-weight: bold; }
        table.rekap td { border: 1px solid #cbd5e1; padding: 4.5pt 6pt; vertical-align: top; }
        table.rekap tr:nth-child(even) td { background-color: #f8fafc; }
        table.form-box { width: 100%; border-collapse: collapse; margin-bottom: 8pt; font-size: 10pt; }
        table.form-box th { background-color: #064e3b; color: #ffffff; border: 1px solid #064e3b; padding: 4pt 6pt; text-align: left; font-weight: bold; }
        table.form-box td { border: 1px solid #475569; padding: 4pt 6pt; vertical-align: top; }
      </style>
    </head>
    <body>
      <div class="WordSection1">
        ${buildKopWord()}
        ${innerHtml}
      </div>
    </body>
    </html>
  `;
}

function getCutiStatusLabel(status: string): string {
  if (isRequestDone(status)) return 'Selesai / Telah di TTD';
  if (status === 'Menunggu Pengesahan') return 'Menunggu Pengesahan';
  if (status === 'Sedang Diverifikasi' || status === 'Sedang Diproses') return 'Sedang Diverifikasi';
  return 'Menunggu Verifikasi';
}

function getDumasStatusLabelReport(status: string): string {
  if (isRequestDone(status)) return 'Selesai Ditindaklanjuti';
  if (status === 'Sedang Diproses' || status === 'Sedang Diverifikasi') return 'Sedang Ditindaklanjuti';
  return 'Menunggu Ditinjau';
}

export function exportCutiReportPDF(
  requests: LetterRequest[],
  ttdConfig: TtdConfig,
  cutiConfig?: CutiConfig | null,
  filterSubtitle = 'Semua Data Arsip'
): void {
  const cfg = normalizeCutiConfig(cutiConfig, ttdConfig);
  const menunggu = requests.filter(
    (r) => r.status === 'Menunggu Verifikasi' || r.status === 'Menunggu Diproses'
  ).length;
  const selesai = requests.filter((r) => isRequestDone(r.status)).length;
  const proses = requests.length - menunggu - selesai;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('LAPORAN REKAPITULASI PENGAJUAN CUTI PEGAWAI', 14, 14);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text('MAN 2 Kota Makassar · E-PTSP', 14, 19.5);
  doc.setFontSize(8.5);
  doc.setTextColor(75);
  doc.text(
    `Cakupan: ${filterSubtitle}  ·  Dicetak: ${getTanggalHariIniIndo()}  ·  Total: ${requests.length} (Menunggu: ${menunggu}, Diproses: ${proses}, Selesai: ${selesai})`,
    14,
    24.5
  );
  doc.setTextColor(0);

  autoTable(doc, {
    startY: 29,
    styles: { fontSize: 7.5, cellPadding: 2.2, overflow: 'linebreak' },
    headStyles: { fillColor: [6, 78, 59], textColor: 255, fontStyle: 'bold' },
    head: [[
      'No',
      'Kode Reg & Tgl',
      'Nama Pegawai & NIP',
      'Jabatan & Unit Kerja',
      'Jenis Cuti',
      'Lama & Periode',
      'Alasan Cuti',
      'Keputusan Pejabat',
      'Status',
    ]],
    body: requests.map((r, idx) => {
      const m = parseCutiMeta(r, ttdConfig, cfg);
      return [
        String(idx + 1),
        `${r.kodeReg}\n${m.tglSurat || r.tanggalPengajuan}`,
        `${m.nama}\nNIP. ${m.nip || '-'}${m.telpon ? `\nWA: ${m.telpon}` : ''}`,
        `${m.jabatan || '-'}\n${m.golPangkat || '-'} · ${m.unitKerja || '-'}`,
        getCutiJenisLabel(m.jenisCutiId),
        `${m.lamaCuti || '-'}\n${m.tglMulai || '-'} s/d ${m.tglSelesai || '-'}`,
        m.alasanCuti || '-',
        m.keputusanPejabat ? m.keputusanPejabat.replace(/_/g, ' ') : '-',
        getCutiStatusLabel(r.status),
      ];
    }),
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 28 },
      2: { cellWidth: 38 },
      3: { cellWidth: 34 },
      4: { cellWidth: 27 },
      5: { cellWidth: 34 },
      6: { cellWidth: 46 },
      7: { cellWidth: 26 },
      8: { cellWidth: 26 },
    },
  });
  doc.save('Laporan_Cuti_Pegawai_MAN2MKS.pdf');
}

export function exportCutiReportWord(
  requests: LetterRequest[],
  ttdConfig: TtdConfig,
  cutiConfig?: CutiConfig | null,
  filterSubtitle = 'Semua Data Arsip'
): void {
  const cfg = normalizeCutiConfig(cutiConfig, ttdConfig);
  const menunggu = requests.filter(
    (r) => r.status === 'Menunggu Verifikasi' || r.status === 'Menunggu Diproses'
  ).length;
  const selesai = requests.filter((r) => isRequestDone(r.status)).length;
  const proses = requests.length - menunggu - selesai;

  const rowsHtml = requests.length === 0
    ? `<tr><td colspan="9" style="text-align:center; padding:12pt;">Belum ada data pengajuan cuti.</td></tr>`
    : requests
        .map((r, idx) => {
          const m = parseCutiMeta(r, ttdConfig, cfg);
          return `
            <tr>
              <td style="text-align:center;">${idx + 1}</td>
              <td><b>${escapeHtml(r.kodeReg)}</b><br/>${escapeHtml(m.tglSurat || r.tanggalPengajuan)}</td>
              <td><b>${escapeHtml(m.nama)}</b><br/>NIP. ${escapeHtml(m.nip || '-')}${m.telpon ? `<br/>WA: ${escapeHtml(m.telpon)}` : ''}</td>
              <td>${escapeHtml(m.jabatan || '-')}<br/>${escapeHtml(m.golPangkat || '-')} · ${escapeHtml(m.unitKerja || '-')}</td>
              <td>${escapeHtml(getCutiJenisLabel(m.jenisCutiId))}</td>
              <td>${escapeHtml(m.lamaCuti || '-')}<br/>${escapeHtml(m.tglMulai || '-')} s/d ${escapeHtml(m.tglSelesai || '-')}</td>
              <td>${escapeHtml(m.alasanCuti || '-')}</td>
              <td>${escapeHtml(m.keputusanPejabat ? m.keputusanPejabat.replace(/_/g, ' ') : '-')}</td>
              <td>${escapeHtml(getCutiStatusLabel(r.status))}</td>
            </tr>
          `;
        })
        .join('');

  const innerHtml = `
    <div style="text-align:center; margin-bottom:10pt;">
      <div style="font-size:13pt; font-weight:bold; text-decoration:underline;">LAPORAN REKAPITULASI PENGAJUAN CUTI PEGAWAI</div>
      <div style="font-size:9.5pt; color:#334155; margin-top:3pt;">
        Cakupan: ${escapeHtml(filterSubtitle)} &nbsp;|&nbsp; Dicetak: ${escapeHtml(getTanggalHariIniIndo())}
      </div>
      <div style="font-size:9.5pt; margin-top:2pt;">
        Total: <b>${requests.length}</b> &nbsp;·&nbsp; Menunggu: <b>${menunggu}</b> &nbsp;·&nbsp; Diproses: <b>${proses}</b> &nbsp;·&nbsp; Selesai: <b>${selesai}</b>
      </div>
    </div>
    <table class="rekap">
      <thead>
        <tr>
          <th style="width:24pt; text-align:center;">No</th>
          <th>Kode Reg &amp; Tgl</th>
          <th>Nama Pegawai &amp; NIP</th>
          <th>Jabatan &amp; Unit Kerja</th>
          <th>Jenis Cuti</th>
          <th>Lama &amp; Periode</th>
          <th>Alasan Cuti</th>
          <th>Keputusan Pejabat</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <table style="width:100%; margin-top:20pt; border-collapse:collapse;">
      <tr>
        <td style="width:65%;"></td>
        <td style="text-align:left; font-size:10pt;">
          Makassar, ${escapeHtml(getTanggalHariIniIndo())}<br/>
          ${escapeHtml(cfg.pejabatJabatan || 'KEPALA')},<br/><br/><br/><br/>
          <b><u>${escapeHtml(cfg.pejabatNama || '-')}</u></b><br/>
          ${cfg.pejabatNip ? `NIP. ${escapeHtml(cfg.pejabatNip)}` : ''}
        </td>
      </tr>
    </table>
  `;

  downloadBlobFile(
    '\ufeff' + buildReportWordDocument('Laporan Pengajuan Cuti Pegawai', innerHtml, true),
    'Laporan_Cuti_Pegawai_MAN2MKS.doc',
    'application/msword'
  );
}

export function exportCutiItemWord(
  req: LetterRequest,
  ttdConfig: TtdConfig,
  overrideMeta?: Partial<CutiMeta>,
  cutiConfig?: CutiConfig | null
): void {
  const cfg = normalizeCutiConfig(cutiConfig, ttdConfig);
  const parsed = parseCutiMeta(req, ttdConfig, cfg);
  const m: CutiMeta = overrideMeta ? { ...parsed, ...overrideMeta } : parsed;
  const safeName = String(m.nama || req.nama || 'Pegawai').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);

  const innerHtml = `
    <div style="text-align:center; margin-bottom:10pt;">
      <div style="font-size:12pt; font-weight:bold; text-decoration:underline;">FORMULIR PERMINTAAN DAN PEMBERIAN CUTI</div>
      <div style="font-size:9.5pt; color:#334155; margin-top:2pt;">Kode Registrasi: ${escapeHtml(req.kodeReg)} &nbsp;|&nbsp; Tanggal: ${escapeHtml(m.tglSurat || req.tanggalPengajuan)}</div>
    </div>
    <table class="form-box">
      <thead><tr><th colspan="4">I. DATA PEGAWAI</th></tr></thead>
      <tbody>
        <tr><td style="width:18%;">Nama</td><td style="width:32%;"><b>${escapeHtml(m.nama)}</b></td><td style="width:18%;">NIP</td><td style="width:32%;">${escapeHtml(m.nip || '-')}</td></tr>
        <tr><td>Jabatan</td><td>${escapeHtml(m.jabatan || '-')}</td><td>Masa Kerja</td><td>${escapeHtml(m.masaKerja || '-')}</td></tr>
        <tr><td>Unit Kerja</td><td>${escapeHtml(m.unitKerja || '-')}</td><td>Pangkat/Gol</td><td>${escapeHtml(m.golPangkat || '-')}</td></tr>
      </tbody>
    </table>
    <table class="form-box">
      <thead><tr><th>II. JENIS CUTI YANG DIAMBIL</th></tr></thead>
      <tbody><tr><td><b>${escapeHtml(getCutiJenisLabel(m.jenisCutiId))}</b></td></tr></tbody>
    </table>
    <table class="form-box">
      <thead><tr><th>III. ALASAN CUTI</th></tr></thead>
      <tbody><tr><td>${escapeHtml(m.alasanCuti || '-').replace(/\n/g, '<br/>')}</td></tr></tbody>
    </table>
    <table class="form-box">
      <thead><tr><th colspan="4">IV. LAMANYA CUTI</th></tr></thead>
      <tbody>
        <tr><td style="width:18%;">Selama</td><td style="width:32%;"><b>${escapeHtml(m.lamaCuti || '-')}</b></td><td style="width:18%;">Mulai s.d. Selesai</td><td style="width:32%;">${escapeHtml(m.tglMulai || '-')} s/d ${escapeHtml(m.tglSelesai || '-')}</td></tr>
      </tbody>
    </table>
    <table class="form-box">
      <thead><tr><th colspan="3">V. CATATAN CUTI (N-2 / N-1 / N)</th></tr></thead>
      <tbody>
        <tr><td>N-2: Sisa ${escapeHtml(m.catatanN2Sisa || '-')} ${m.catatanN2Ket ? `(${escapeHtml(m.catatanN2Ket)})` : ''}</td><td>N-1: Sisa ${escapeHtml(m.catatanN1Sisa || '-')} ${m.catatanN1Ket ? `(${escapeHtml(m.catatanN1Ket)})` : ''}</td><td>N: Sisa ${escapeHtml(m.catatanNSisa || '-')} ${m.catatanNKet ? `(${escapeHtml(m.catatanNKet)})` : ''}</td></tr>
      </tbody>
    </table>
    <table class="form-box">
      <thead><tr><th colspan="2">VI. ALAMAT SELAMA MENJALANKAN CUTI</th></tr></thead>
      <tbody>
        <tr><td style="width:65%;">${escapeHtml(m.alamatCuti || '-').replace(/\n/g, '<br/>')}</td><td style="width:35%;">Telp/WA: ${escapeHtml(m.telpon || '-')}</td></tr>
      </tbody>
    </table>
    <table class="form-box">
      <thead><tr><th>VII. PERTIMBANGAN ATASAN LANGSUNG</th><th>VIII. KEPUTUSAN PEJABAT YANG BERWENANG</th></tr></thead>
      <tbody>
        <tr>
          <td style="width:50%;">
            Keputusan: <b>${escapeHtml(m.pertimbanganAtasan ? m.pertimbanganAtasan.replace(/_/g, ' ') : '-')}</b><br/>
            ${m.catatanAtasan ? `Catatan: ${escapeHtml(m.catatanAtasan)}<br/>` : ''}
            <br/><br/>
            <b><u>${escapeHtml(m.atasanNama || cfg.atasanNama || '-')}</u></b><br/>
            ${(m.atasanNip || cfg.atasanNip) ? `NIP. ${escapeHtml(m.atasanNip || cfg.atasanNip)}` : ''}
          </td>
          <td style="width:50%;">
            Keputusan: <b>${escapeHtml(m.keputusanPejabat ? m.keputusanPejabat.replace(/_/g, ' ') : '-')}</b><br/>
            ${m.catatanPejabat ? `Catatan: ${escapeHtml(m.catatanPejabat)}<br/>` : ''}
            <br/><br/>
            <b><u>${escapeHtml(m.pejabatNama || cfg.pejabatNama || '-')}</u></b><br/>
            ${(m.pejabatNip || cfg.pejabatNip) ? `NIP. ${escapeHtml(m.pejabatNip || cfg.pejabatNip)}` : ''}
          </td>
        </tr>
      </tbody>
    </table>
  `;

  downloadBlobFile(
    '\ufeff' + buildReportWordDocument(`Formulir Cuti - ${m.nama}`, innerHtml, false),
    `Formulir_Cuti_${safeName}.doc`,
    'application/msword'
  );
}

export function exportDumasReportPDF(
  requests: LetterRequest[],
  filterSubtitle = 'Semua Data Arsip'
): void {
  const menunggu = requests.filter(
    (r) => r.status === 'Menunggu Diproses' || r.status === 'Menunggu Verifikasi'
  ).length;
  const selesai = requests.filter((r) => isRequestDone(r.status)).length;
  const proses = requests.length - menunggu - selesai;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('LAPORAN REKAPITULASI ADUAN MASYARAKAT (DUMAS)', 14, 14);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text('MAN 2 Kota Makassar · E-PTSP', 14, 19.5);
  doc.setFontSize(8.5);
  doc.setTextColor(75);
  doc.text(
    `Cakupan: ${filterSubtitle}  ·  Dicetak: ${getTanggalHariIniIndo()}  ·  Total: ${requests.length} (Menunggu: ${menunggu}, Diproses: ${proses}, Selesai: ${selesai})`,
    14,
    24.5
  );
  doc.setTextColor(0);

  autoTable(doc, {
    startY: 29,
    styles: { fontSize: 7.5, cellPadding: 2.3, overflow: 'linebreak' },
    headStyles: { fillColor: [6, 78, 59], textColor: 255, fontStyle: 'bold' },
    head: [[
      'No',
      'Kode Reg & Tgl',
      'Nama Pelapor',
      'No. HP / WA',
      'Cerita Kejadian / Keluhan',
      'Saran / Harapan Perbaikan',
      'Status Tindak Lanjut',
    ]],
    body: requests.map((r, idx) => {
      const m = parseDumasMeta(r);
      return [
        String(idx + 1),
        `${r.kodeReg}\n${m.tanggalAduan || r.tanggalPengajuan}`,
        m.nama || '-',
        m.kontak || '-',
        m.kejadian || '-',
        m.saran || '-',
        getDumasStatusLabelReport(r.status),
      ];
    }),
    columnStyles: {
      0: { cellWidth: 9, halign: 'center' },
      1: { cellWidth: 30 },
      2: { cellWidth: 36 },
      3: { cellWidth: 28 },
      4: { cellWidth: 74 },
      5: { cellWidth: 60 },
      6: { cellWidth: 31 },
    },
  });
  doc.save('Laporan_Aduan_Masyarakat_MAN2MKS.pdf');
}

export function exportDumasReportWord(
  requests: LetterRequest[],
  filterSubtitle = 'Semua Data Arsip'
): void {
  const menunggu = requests.filter(
    (r) => r.status === 'Menunggu Diproses' || r.status === 'Menunggu Verifikasi'
  ).length;
  const selesai = requests.filter((r) => isRequestDone(r.status)).length;
  const proses = requests.length - menunggu - selesai;

  const rowsHtml = requests.length === 0
    ? `<tr><td colspan="7" style="text-align:center; padding:12pt;">Belum ada data aduan masyarakat.</td></tr>`
    : requests
        .map((r, idx) => {
          const m = parseDumasMeta(r);
          return `
            <tr>
              <td style="text-align:center;">${idx + 1}</td>
              <td><b>${escapeHtml(r.kodeReg)}</b><br/>${escapeHtml(m.tanggalAduan || r.tanggalPengajuan)}</td>
              <td><b>${escapeHtml(m.nama || '-')}</b></td>
              <td>${escapeHtml(m.kontak || '-')}</td>
              <td>${escapeHtml(m.kejadian || '-').replace(/\n/g, '<br/>')}</td>
              <td>${escapeHtml(m.saran || '-').replace(/\n/g, '<br/>')}</td>
              <td>${escapeHtml(getDumasStatusLabelReport(r.status))}</td>
            </tr>
          `;
        })
        .join('');

  const innerHtml = `
    <div style="text-align:center; margin-bottom:10pt;">
      <div style="font-size:13pt; font-weight:bold; text-decoration:underline;">LAPORAN REKAPITULASI ADUAN MASYARAKAT (DUMAS)</div>
      <div style="font-size:9.5pt; color:#334155; margin-top:3pt;">
        Cakupan: ${escapeHtml(filterSubtitle)} &nbsp;|&nbsp; Dicetak: ${escapeHtml(getTanggalHariIniIndo())}
      </div>
      <div style="font-size:9.5pt; margin-top:2pt;">
        Total: <b>${requests.length}</b> &nbsp;·&nbsp; Menunggu: <b>${menunggu}</b> &nbsp;·&nbsp; Diproses: <b>${proses}</b> &nbsp;·&nbsp; Selesai: <b>${selesai}</b>
      </div>
    </div>
    <table class="rekap">
      <thead>
        <tr>
          <th style="width:24pt; text-align:center;">No</th>
          <th>Kode Reg &amp; Tgl</th>
          <th>Nama Pelapor</th>
          <th>No. HP / WA</th>
          <th>Cerita Kejadian / Keluhan</th>
          <th>Saran / Harapan Perbaikan</th>
          <th>Status Tindak Lanjut</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <table style="width:100%; margin-top:20pt; border-collapse:collapse;">
      <tr>
        <td style="width:68%;"></td>
        <td style="text-align:left; font-size:10pt;">
          Makassar, ${escapeHtml(getTanggalHariIniIndo())}<br/>
          Admin E-PTSP MAN 2 Kota Makassar<br/><br/><br/><br/>
          ( ______________________________ )
        </td>
      </tr>
    </table>
  `;

  downloadBlobFile(
    '\ufeff' + buildReportWordDocument('Laporan Aduan Masyarakat', innerHtml, true),
    'Laporan_Aduan_Masyarakat_MAN2MKS.doc',
    'application/msword'
  );
}

export function exportDumasItemWord(
  req: Partial<LetterRequest>,
  overrideMeta?: Partial<DumasMeta>
): void {
  const parsed = parseDumasMeta(req);
  const m: DumasMeta = overrideMeta ? { ...parsed, ...overrideMeta } : parsed;
  const safeName = String(m.nama || req.nama || 'Pelapor').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);

  const innerHtml = `
    <div style="text-align:center; margin-bottom:12pt;">
      <div style="font-size:12.5pt; font-weight:bold; text-decoration:underline;">FORMULIR PENGADUAN MASYARAKAT</div>
      <div style="font-size:9.5pt; color:#334155; margin-top:2pt;">Kode Registrasi: ${escapeHtml(req.kodeReg || '-')} &nbsp;|&nbsp; Status: ${escapeHtml(getDumasStatusLabelReport(req.status || ''))}</div>
    </div>
    <table class="form-box">
      <thead><tr><th colspan="2">1. DATA PELAPOR</th></tr></thead>
      <tbody>
        <tr><td style="width:30%;">Tanggal Pengaduan</td><td>${escapeHtml(m.tanggalAduan || '-')}</td></tr>
        <tr><td>Nama Pelapor</td><td><b>${escapeHtml(m.nama || '-')}</b></td></tr>
        <tr><td>Nomor HP / WhatsApp</td><td>${escapeHtml(m.kontak || '-')}</td></tr>
      </tbody>
    </table>
    <table class="form-box">
      <thead><tr><th>2. ISI PENGADUAN / KELUHAN</th></tr></thead>
      <tbody>
        <tr>
          <td>
            <b>Ceritakan Kejadian / Keluhan Anda:</b><br/>
            <div style="margin-top:4pt; margin-bottom:10pt; min-height:48pt;">${escapeHtml(m.kejadian || '-').replace(/\n/g, '<br/>')}</div>
            <b>Saran / Harapan Perbaikan:</b><br/>
            <div style="margin-top:4pt; min-height:36pt;">${escapeHtml(m.saran || '-').replace(/\n/g, '<br/>')}</div>
          </td>
        </tr>
      </tbody>
    </table>
    <table style="width:100%; margin-top:20pt; border-collapse:collapse;">
      <tr>
        <td style="width:55%; font-size:9.5pt; color:#475569;">Dicetak pada: ${escapeHtml(getTanggalHariIniIndo())}</td>
        <td style="text-align:left; font-size:10pt;">
          Makassar, ${escapeHtml(m.tanggalAduan || getTanggalHariIniIndo())}<br/>
          Pelapor,<br/><br/><br/><br/>
          <b><u>${escapeHtml(m.nama || '-')}</u></b>
        </td>
      </tr>
    </table>
  `;

  downloadBlobFile(
    '\ufeff' + buildReportWordDocument(`Pengaduan Masyarakat - ${m.nama}`, innerHtml, false),
    `Pengaduan_Masyarakat_${safeName}.doc`,
    'application/msword'
  );
}

function getIzinKeluarStatusLabelReport(status: string): string {
  if (isRequestDone(status)) return 'Selesai / Dicetak';
  if (status === 'Sedang Diproses' || status === 'Sedang Diverifikasi') {
    return 'Sedang Diproses';
  }
  return 'Menunggu Diproses';
}

export function exportIzinKeluarReportPDF(
  requests: LetterRequest[],
  filterSubtitle = 'Semua Data Izin Keluar'
): void {
  const ordered = [...requests].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
  const menunggu = ordered.filter(
    (r) => r.status === 'Menunggu Diproses' || r.status === 'Menunggu Verifikasi'
  ).length;
  const selesai = ordered.filter((r) => isRequestDone(r.status)).length;
  const proses = ordered.length - menunggu - selesai;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text('LAPORAN REKAPITULASI SURAT IZIN KELUAR MADRASAH', 14, 14);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.text('MAN 2 Kota Makassar · E-PTSP', 14, 19.5);
  doc.setFontSize(8.5);
  doc.setTextColor(75);
  doc.text(
    `Cakupan: ${filterSubtitle}  ·  Dicetak: ${getTanggalHariIniIndo()}  ·  Total: ${ordered.length} (Menunggu: ${menunggu}, Diproses: ${proses}, Selesai: ${selesai})`,
    14,
    24.5
  );
  doc.setTextColor(0);

  autoTable(doc, {
    startY: 29,
    styles: { fontSize: 7.8, cellPadding: 2.4, overflow: 'linebreak' },
    headStyles: { fillColor: [6, 78, 59], textColor: 255, fontStyle: 'bold' },
    head: [[
      'No',
      'Tanggal & Jam',
      'Nama Murid & NIS',
      'Kelas / Jurusan',
      'Keperluan',
      'Transport',
      'Atas Permintaan',
      'Wali/BK & Guru Mapel',
      'Status',
    ]],
    body: ordered.map((r, idx) => {
      const d = buildIzinKeluarContentData(r);
      const transport = d.rows.find(([l]) => l === 'Transport')?.[1] || '-';
      const atasPermintaan = d.rows.find(([l]) => l === 'Atas Permintaan')?.[1] || '-';
      const pengetahui = [
        d.waliKelas ? `Wali/BK: ${d.waliKelas}` : '',
        d.guruMapel || d.mataPelajaran
          ? `Mapel: ${d.guruMapel || '-'}${d.mataPelajaran ? ` (${d.mataPelajaran})` : ''}`
          : '',
      ]
        .filter(Boolean)
        .join('\n') || '-';
      return [
        String(idx + 1),
        `${d.tanggalSurat || r.tanggalPengajuan || '-'}${r.jamKeluar ? `\nJam ${r.jamKeluar}` : ''}`,
        `${r.nama || '-'}\nNIS: ${r.identitas || '-'}`,
        r.kelas || '-',
        r.keperluan || '-',
        transport,
        atasPermintaan,
        pengetahui,
        getIzinKeluarStatusLabelReport(r.status),
      ];
    }),
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 25 },
      2: { cellWidth: 42 },
      3: { cellWidth: 28 },
      4: { cellWidth: 44 },
      5: { cellWidth: 24 },
      6: { cellWidth: 27 },
      7: { cellWidth: 42 },
      8: { cellWidth: 26 },
    },
  });
  doc.save('Laporan_Izin_Keluar_Madrasah_MAN2MKS.pdf');
}

export function exportIzinKeluarReportWord(
  requests: LetterRequest[],
  filterSubtitle = 'Semua Data Izin Keluar'
): void {
  const ordered = [...requests].sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
  const menunggu = ordered.filter(
    (r) => r.status === 'Menunggu Diproses' || r.status === 'Menunggu Verifikasi'
  ).length;
  const selesai = ordered.filter((r) => isRequestDone(r.status)).length;
  const proses = ordered.length - menunggu - selesai;

  const rowsHtml =
    ordered.length === 0
      ? `<tr><td colspan="9" style="text-align:center; padding:12pt;">Belum ada data surat izin keluar madrasah.</td></tr>`
      : ordered
          .map((r, idx) => {
            const d = buildIzinKeluarContentData(r);
            const transport = d.rows.find(([l]) => l === 'Transport')?.[1] || '-';
            const atasPermintaan = d.rows.find(([l]) => l === 'Atas Permintaan')?.[1] || '-';
            const pengetahuiParts = [
              d.waliKelas ? `Wali/BK: ${escapeHtml(d.waliKelas)}` : '',
              d.guruMapel || d.mataPelajaran
                ? `Mapel: ${escapeHtml(d.guruMapel || '-')}${d.mataPelajaran ? ` (${escapeHtml(d.mataPelajaran)})` : ''}`
                : '',
            ].filter(Boolean);
            return `
              <tr>
                <td style="text-align:center;">${idx + 1}</td>
                <td>${escapeHtml(d.tanggalSurat || r.tanggalPengajuan || '-')}${r.jamKeluar ? `<br/>Jam ${escapeHtml(r.jamKeluar)}` : ''}</td>
                <td><b>${escapeHtml(r.nama || '-')}</b><br/>NIS: ${escapeHtml(r.identitas || '-')}</td>
                <td>${escapeHtml(r.kelas || '-')}</td>
                <td>${escapeHtml(r.keperluan || '-')}</td>
                <td>${escapeHtml(transport)}</td>
                <td>${escapeHtml(atasPermintaan)}</td>
                <td>${pengetahuiParts.length ? pengetahuiParts.join('<br/>') : '-'}</td>
                <td>${escapeHtml(getIzinKeluarStatusLabelReport(r.status))}</td>
              </tr>
            `;
          })
          .join('');

  const innerHtml = `
    <div style="text-align:center; margin-bottom:10pt;">
      <div style="font-size:13pt; font-weight:bold; text-decoration:underline;">LAPORAN REKAPITULASI SURAT IZIN KELUAR MADRASAH</div>
      <div style="font-size:9.5pt; color:#334155; margin-top:3pt;">
        Cakupan: ${escapeHtml(filterSubtitle)} &nbsp;|&nbsp; Dicetak: ${escapeHtml(getTanggalHariIniIndo())}
      </div>
      <div style="font-size:9.5pt; margin-top:2pt;">
        Total: <b>${ordered.length}</b> &nbsp;·&nbsp; Menunggu: <b>${menunggu}</b> &nbsp;·&nbsp; Diproses: <b>${proses}</b> &nbsp;·&nbsp; Selesai: <b>${selesai}</b>
      </div>
    </div>
    <table class="rekap">
      <thead>
        <tr>
          <th style="width:26pt; text-align:center;">No</th>
          <th>Tanggal &amp; Jam</th>
          <th>Nama Murid &amp; NIS</th>
          <th>Kelas / Jurusan</th>
          <th>Keperluan</th>
          <th>Transport</th>
          <th>Atas Permintaan</th>
          <th>Wali/BK &amp; Guru Mapel</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <table style="width:100%; margin-top:20pt; border-collapse:collapse;">
      <tr>
        <td style="width:65%;"></td>
        <td style="text-align:left; font-size:10pt;">
          Makassar, ${escapeHtml(getTanggalHariIniIndo())}<br/>
          Admin PTSP,<br/><br/><br/><br/>
          <b><u>MAN 2 Kota Makassar</u></b>
        </td>
      </tr>
    </table>
  `;

  downloadBlobFile(
    '\ufeff' + buildReportWordDocument('Laporan Surat Izin Keluar Madrasah', innerHtml, true),
    'Laporan_Izin_Keluar_Madrasah_MAN2MKS.doc',
    'application/msword'
  );
}
