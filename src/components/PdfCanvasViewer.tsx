import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { dataUrlToBytes } from '../lib/documentExport';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface Props {
  fileData: string;
}

export function PdfCanvasViewer({ fileData }: Props) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const canvasRefs = useRef<Array<HTMLCanvasElement | null>>([]);
  const pageWrapRefs = useRef<Array<HTMLDivElement | null>>([]);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [pageNum, setPageNum] = useState(1);
  const [scale, setScale] = useState(1.2);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg('');
    setPageNum(1);
    setPageCount(0);
    canvasRefs.current = [];
    pageWrapRefs.current = [];

    const parsed = dataUrlToBytes(fileData);
    if (!parsed || parsed.bytes.byteLength === 0) {
      setErrorMsg('Data file PDF tidak valid atau rusak.');
      setLoading(false);
      return;
    }

    const loadingTask = pdfjsLib.getDocument({ data: parsed.bytes });
    loadingTask.promise
      .then((pdf) => {
        if (cancelled) {
          void pdf.cleanup();
          return;
        }
        pdfDocRef.current = pdf;
        setPageCount(pdf.numPages);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error(err);
        setErrorMsg('Gagal memuat pratinjau PDF di peramban. Silakan gunakan tombol Unduh PDF.');
        setLoading(false);
      });

    return () => {
      cancelled = true;
      pdfDocRef.current = null;
      void loadingTask.destroy().catch(() => {});
    };
  }, [fileData]);

  useEffect(() => {
    const pdf = pdfDocRef.current;
    if (!pdf || loading || errorMsg || pageCount === 0) return;

    let cancelled = false;
    const renderTasks: pdfjsLib.RenderTask[] = [];
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const renderAllPages = async () => {
      for (let i = 1; i <= pageCount; i++) {
        if (cancelled) return;
        const canvas = canvasRefs.current[i - 1];
        if (!canvas) continue;
        try {
          const page = await pdf.getPage(i);
          if (cancelled) return;
          const viewport = page.getViewport({ scale });
          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;

          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          const task = page.render({ canvas, canvasContext: ctx, viewport });
          renderTasks.push(task);
          await task.promise;
        } catch (err: unknown) {
          const name = (err as { name?: string })?.name;
          if (!cancelled && name !== 'RenderingCancelledException') {
            console.error(err);
            setErrorMsg('Gagal merender halaman PDF.');
          }
          return;
        }
      }
    };

    void renderAllPages();

    return () => {
      cancelled = true;
      for (const task of renderTasks) {
        task.cancel();
      }
    };
  }, [scale, pageCount, loading, errorMsg, fileData]);

  const jumpToPage = (target: number) => {
    const clamped = Math.max(1, Math.min(pageCount, target));
    setPageNum(clamped);
    const container = scrollContainerRef.current;
    const el = pageWrapRefs.current[clamped - 1];
    if (!container || !el) return;
    const top =
      el.getBoundingClientRect().top -
      container.getBoundingClientRect().top +
      container.scrollTop -
      12;
    container.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  };

  const handleScroll = () => {
    const container = scrollContainerRef.current;
    if (!container || pageCount <= 1) return;
    const containerTop = container.getBoundingClientRect().top + 48;
    let activePage = 1;
    for (let i = 0; i < pageCount; i++) {
      const el = pageWrapRefs.current[i];
      if (!el) continue;
      if (el.getBoundingClientRect().top <= containerTop) {
        activePage = i + 1;
      }
    }
    setPageNum(activePage);
  };

  if (loading) {
    return (
      <div className="w-full h-[55vh] flex flex-col items-center justify-center gap-2 text-slate-600 bg-white rounded-xl border border-slate-200">
        <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
        <span className="text-xs font-medium">Membuka dokumen PDF...</span>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="w-full py-12 px-6 text-center bg-amber-50 border border-amber-200 rounded-xl text-amber-950 text-xs leading-relaxed">
        {errorMsg}
      </div>
    );
  }

  const pages = Array.from({ length: pageCount }, (_, i) => i + 1);

  return (
    <div className="w-full flex flex-col items-center gap-2.5">
      <div className="flex flex-wrap items-center justify-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1.5 shadow-2xs text-xs">
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => jumpToPage(pageNum - 1)}
            disabled={pageNum <= 1}
            aria-label="Halaman sebelumnya"
            className="p-1 rounded-lg hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-semibold text-slate-700 px-1.5 tabular-nums">
            Hal. {pageNum} / {pageCount}
          </span>
          <button
            type="button"
            onClick={() => jumpToPage(pageNum + 1)}
            disabled={pageNum >= pageCount}
            aria-label="Halaman berikutnya"
            className="p-1 rounded-lg hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <span className="h-4 w-px bg-slate-200" aria-hidden="true" />

        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.6, Number((s - 0.2).toFixed(1))))}
            disabled={scale <= 0.6}
            aria-label="Perkecil"
            className="p-1 rounded-lg hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="font-mono text-[11px] font-semibold text-slate-600 w-10 text-center tabular-nums">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setScale((s) => Math.min(2.4, Number((s + 0.2).toFixed(1))))}
            disabled={scale >= 2.4}
            aria-label="Perbesar"
            className="p-1 rounded-lg hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="w-full max-h-[60vh] overflow-auto rounded-xl border border-slate-300 bg-slate-200/70 p-4 flex flex-col gap-4"
      >
        {pages.map((num) => (
          <div
            key={num}
            ref={(el) => {
              pageWrapRefs.current[num - 1] = el;
            }}
            data-page-number={num}
            className="flex flex-col items-center gap-1.5 shrink-0 mx-auto"
          >
            {pageCount > 1 && (
              <span className="text-[11px] font-semibold text-slate-600 tabular-nums select-none">
                Halaman {num} dari {pageCount}
              </span>
            )}
            <canvas
              ref={(el) => {
                canvasRefs.current[num - 1] = el;
              }}
              className="shadow-md bg-white max-w-none block"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
