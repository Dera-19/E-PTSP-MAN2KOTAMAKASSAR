import jsPDF from 'jspdf';
import { DumasMeta, LetterRequest, MAX_DATA_URL_CHARS } from '../types';
import { parseDumasMeta } from './letterLogic';

const EMERALD = [6, 95, 70] as const; // #065f46
const LABEL_BG = [241, 245, 249] as const; // #f1f5f9
const BORDER = [203, 213, 225] as const; // #cbd5e1
const TEXT_DARK = [30, 41, 59] as const; // #1e293b
const TEXT_MUTED = [100, 116, 139] as const; // #64748b

function sanitizeFileSlug(text: string): string {
  return (
    String(text || '')
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 40) || 'Pengaduan'
  );
}

function drawFooter(doc: jsPDF, pageNum: number, totalPages: number) {
  const pageW = doc.internal.pageSize.getWidth(); // 210
  const pageH = doc.internal.pageSize.getHeight(); // 297
  const left = 18;
  const right = pageW - 18;

  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.3);
  doc.line(left, pageH - 18, right, pageH - 18);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...TEXT_MUTED);
  doc.text('Formulir Pengaduan Masyarakat', left, pageH - 12.5);
  doc.text(`Page ${pageNum} of ${totalPages}`, right, pageH - 12.5, { align: 'right' });
}

function drawSectionBanner(doc: jsPDF, x: number, y: number, w: number, h: number, title: string) {
  doc.setFillColor(...EMERALD);
  doc.rect(x, y, w, h, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(255, 255, 255);
  doc.text(title, x + 3.2, y + h / 2 + 1.1);
}

interface RowSpec {
  label: string;
  value: string;
  minHeight: number;
  valignTop?: boolean;
}

export function buildDumasPdfDoc(
  req: Partial<LetterRequest>,
  overrideMeta?: Partial<DumasMeta>
): { doc: jsPDF; fileName: string } {
  const base = parseDumasMeta(req);
  const meta: DumasMeta = { ...base, ...(overrideMeta || {}) };

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth(); // 210
  const pageH = doc.internal.pageSize.getHeight(); // 297
  const left = 18;
  const tableW = pageW - left * 2; // 174
  const labelW = 49;
  const valueW = tableW - labelW; // 125
  const padX = 3.2;
  const lineH = 4.6;
  const bottomLimit = pageH - 24;

  // Title
  let y = 20;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15.5);
  doc.setTextColor(...EMERALD);
  doc.text('FORMULIR PENGADUAN MASYARAKAT', left, y);

  // Dark emerald divider line under title
  y += 3.5;
  doc.setDrawColor(...EMERALD);
  doc.setLineWidth(0.95);
  doc.line(left, y, left + tableW, y);
  y += 4.5;

  const drawTableRow = (spec: RowSpec) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    const labelLines = doc.splitTextToSize(spec.label, labelW - padX * 2) as string[];

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    const safeVal = spec.value.trim();
    const valLines = safeVal ? (doc.splitTextToSize(safeVal, valueW - padX * 2) as string[]) : [];

    const neededLabelH = labelLines.length * lineH + 6.5;
    const neededValH = valLines.length * lineH + 7.5;
    let remainingLines = [...valLines];
    let firstChunk = true;

    const totalNeeded = Math.max(spec.minHeight, neededLabelH, neededValH);
    const fitsSinglePage = y + totalNeeded <= bottomLimit;

    if (fitsSinglePage) {
      const h = totalNeeded;
      // Label cell background
      doc.setFillColor(...LABEL_BG);
      doc.rect(left, y, labelW, h, 'F');
      // Value cell background
      doc.setFillColor(255, 255, 255);
      doc.rect(left + labelW, y, valueW, h, 'F');
      // Borders
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.28);
      doc.rect(left, y, labelW, h);
      doc.rect(left + labelW, y, valueW, h);

      // Label text
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.2);
      doc.setTextColor(...TEXT_DARK);
      if (spec.valignTop) {
        doc.text(labelLines, left + padX, y + 6.2);
      } else {
        const blockH = (labelLines.length - 1) * lineH;
        doc.text(labelLines, left + padX, y + h / 2 - blockH / 2 + 1.1);
      }

      // Value text
      if (valLines.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(...TEXT_DARK);
        if (spec.valignTop) {
          doc.text(valLines, left + labelW + padX, y + 6.2);
        } else {
          const blockH = (valLines.length - 1) * lineH;
          doc.text(valLines, left + labelW + padX, y + h / 2 - blockH / 2 + 1.1);
        }
      }
      y += h;
      return;
    }

    // Overflow pagination for very long narratives
    while (remainingLines.length > 0 || firstChunk) {
      let availH = bottomLimit - y;
      if (availH < 24) {
        doc.addPage();
        y = 18;
        availH = bottomLimit - y;
      }
      const maxLines = Math.max(1, Math.floor((availH - 8) / lineH));
      const chunk = remainingLines.slice(0, maxLines);
      remainingLines = remainingLines.slice(maxLines);

      const h = Math.max(
        firstChunk ? neededLabelH : 12,
        chunk.length * lineH + 8,
        remainingLines.length === 0 ? Math.min(availH, 24) : availH
      );

      doc.setFillColor(...LABEL_BG);
      doc.rect(left, y, labelW, h, 'F');
      doc.setFillColor(255, 255, 255);
      doc.rect(left + labelW, y, valueW, h, 'F');
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.28);
      doc.rect(left, y, labelW, h);
      doc.rect(left + labelW, y, valueW, h);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.2);
      doc.setTextColor(...TEXT_DARK);
      if (firstChunk) {
        doc.text(labelLines, left + padX, y + 6.2);
      } else {
        doc.setTextColor(...TEXT_MUTED);
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8.2);
        doc.text(`${spec.label} (lanjutan)`, left + padX, y + 6.2);
      }

      if (chunk.length > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(...TEXT_DARK);
        doc.text(chunk, left + labelW + padX, y + 6.2);
      }

      y += h;
      firstChunk = false;
      if (remainingLines.length > 0) {
        doc.addPage();
        y = 18;
      }
    }
  };

  // ==================== 1. DATA PELAPOR ====================
  drawSectionBanner(doc, left, y, tableW, 8.5, '1. DATA PELAPOR');
  y += 8.5;

  drawTableRow({ label: 'Tanggal Aduan', value: meta.tanggalAduan, minHeight: 10.5 });
  drawTableRow({ label: 'Nama Lengkap', value: meta.nama, minHeight: 10.5 });
  drawTableRow({ label: 'No. HP / WhatsApp', value: meta.kontak, minHeight: 10.5 });

  y += 5;

  // ==================== 2. ISI PENGADUAN / KELUHAN ====================
  drawSectionBanner(doc, left, y, tableW, 8.5, '2. ISI PENGADUAN / KELUHAN');
  y += 8.5;

  drawTableRow({
    label: 'Ceritakan Kejadian / Keluhan Anda',
    value: meta.kejadian,
    minHeight: 98,
    valignTop: true,
  });
  drawTableRow({
    label: 'Saran / Harapan Perbaikan',
    value: meta.saran,
    minHeight: 38,
    valignTop: true,
  });

  // Footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    drawFooter(doc, i, totalPages);
  }

  const slug = sanitizeFileSlug(meta.nama || req.kodeReg || 'Pelapor');
  const fileName = `Formulir_Pengaduan_Masyarakat_${slug}.pdf`;
  return { doc, fileName };
}

export function exportDumasPDF(req: Partial<LetterRequest>, overrideMeta?: Partial<DumasMeta>) {
  const { doc, fileName } = buildDumasPdfDoc(req, overrideMeta);
  doc.save(fileName);
}

export function buildDumasPdfDataUrl(
  req: Partial<LetterRequest>,
  overrideMeta?: Partial<DumasMeta>
): {
  fileName: string;
  fileType: string;
  fileData: string;
  tooLarge: boolean;
} {
  const { doc, fileName } = buildDumasPdfDoc(req, overrideMeta);
  const dataUri = doc.output('datauristring');
  const tooLarge = dataUri.length > MAX_DATA_URL_CHARS;
  return {
    fileName,
    fileType: 'application/pdf',
    fileData: tooLarge ? '' : dataUri,
    tooLarge,
  };
}
