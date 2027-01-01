import React, { useMemo, useState } from 'react';
import { BarChart3, Download, PieChart, TrendingUp } from 'lucide-react';
import {
  CUTI_JENIS_LABEL,
  DUMAS_JENIS_LABEL,
  IncomingLetter,
  LetterRequest,
} from '../types';
import { isIzinKeluarJenis, isRequestDone } from '../lib/letterLogic';

interface AdminActivityChartsProps {
  letters: IncomingLetter[];
  requests: LetterRequest[];
  loading?: boolean;
  onExportCSV?: () => void;
}

type RangeKey = '7d' | '30d' | '6m';

const INDO_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const INDO_DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function toLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function toLocalMonthKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function parseTimestampMs(rawTs?: number, rawDate?: string): number | null {
  if (typeof rawTs === 'number' && Number.isFinite(rawTs) && rawTs > 0) {
    return rawTs;
  }
  if (!rawDate) return null;
  const iso = String(rawDate).trim();
  const parsed = Date.parse(iso);
  if (Number.isFinite(parsed)) return parsed;
  const slash = iso.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (slash) {
    const dt = new Date(Number(slash[3]), Number(slash[2]) - 1, Number(slash[1]));
    if (Number.isFinite(dt.getTime())) return dt.getTime();
  }
  return null;
}

function formatShortDate(d: Date): string {
  return `${d.getDate()} ${INDO_MONTHS_SHORT[d.getMonth()]}`;
}

function isOtherServiceRequest(req: LetterRequest): boolean {
  return (
    isIzinKeluarJenis(req.jenis) ||
    req.jenis === CUTI_JENIS_LABEL ||
    req.jenis === DUMAS_JENIS_LABEL
  );
}

function isIncomingDone(letter: IncomingLetter): boolean {
  return letter.status === 'Selesai';
}

function buildNiceMax(rawMax: number): number {
  if (rawMax <= 4) return 4;
  if (rawMax <= 8) return 8;
  if (rawMax <= 12) return 12;
  if (rawMax <= 20) return 20;
  const step = Math.ceil(rawMax / 4 / 5) * 5;
  return step * 4;
}

function SparklineBars({ values, color = '#cbd5e1' }: { values: number[]; color?: string }) {
  const max = Math.max(1, ...values);
  const w = 160;
  const h = 30;
  const count = Math.max(1, values.length);
  const gap = 2;
  const barW = Math.max(2, (w - gap * (count - 1)) / count);
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="w-full h-8 overflow-visible"
      aria-hidden="true"
    >
      {values.map((v, idx) => {
        const barH = v > 0 ? Math.max(4, (v / max) * (h - 2)) : 3;
        return (
          <rect
            key={idx}
            x={idx * (barW + gap)}
            y={h - barH}
            width={barW}
            height={barH}
            rx={1}
            fill={v > 0 ? color : '#e2e8f0'}
          />
        );
      })}
    </svg>
  );
}

export function AdminActivityCharts({
  letters,
  requests,
  loading = false,
  onExportCSV,
}: AdminActivityChartsProps) {
  const [range, setRange] = useState<RangeKey>('30d');
  const [hoverLineIdx, setHoverLineIdx] = useState<number | null>(null);
  const [hoverBarIdx, setHoverBarIdx] = useState<number | null>(null);
  const [hoverGroupIdx, setHoverGroupIdx] = useState<number | null>(null);

  const analytics = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const letterDates = letters.map((l) => parseTimestampMs(l.timestamp, l.tanggal));
    const reqDates = requests.map((r) => parseTimestampMs(r.timestamp, r.tanggalPengajuan));

    // Sparklines: last 24 days
    const sparkDays = 24;
    const sparkIncoming = Array<number>(sparkDays).fill(0);
    const sparkRequests = Array<number>(sparkDays).fill(0);
    const sparkMap = new Map<string, number>();
    for (let i = 0; i < sparkDays; i++) {
      const d = new Date(todayStart);
      d.setDate(d.getDate() - (sparkDays - 1 - i));
      sparkMap.set(toLocalDateKey(d), i);
    }
    letterDates.forEach((ms) => {
      if (!ms) return;
      const idx = sparkMap.get(toLocalDateKey(new Date(ms)));
      if (idx !== undefined) sparkIncoming[idx] += 1;
    });
    reqDates.forEach((ms) => {
      if (!ms) return;
      const idx = sparkMap.get(toLocalDateKey(new Date(ms)));
      if (idx !== undefined) sparkRequests[idx] += 1;
    });

    // Main dual-line series
    let linePoints: Array<{
      label: string;
      fullLabel: string;
      incoming: number;
      outgoing: number;
    }> = [];

    if (range === '7d') {
      const bucketMap = new Map<string, number>();
      for (let i = 0; i < 7; i++) {
        const d = new Date(todayStart);
        d.setDate(d.getDate() - (6 - i));
        bucketMap.set(toLocalDateKey(d), i);
        linePoints.push({
          label: formatShortDate(d),
          fullLabel: `${INDO_DAYS_SHORT[d.getDay()]}, ${formatShortDate(d)} ${d.getFullYear()}`,
          incoming: 0,
          outgoing: 0,
        });
      }
      letterDates.forEach((ms) => {
        if (!ms) return;
        const idx = bucketMap.get(toLocalDateKey(new Date(ms)));
        if (idx !== undefined) linePoints[idx].incoming += 1;
      });
      reqDates.forEach((ms) => {
        if (!ms) return;
        const idx = bucketMap.get(toLocalDateKey(new Date(ms)));
        if (idx !== undefined) linePoints[idx].outgoing += 1;
      });
    } else if (range === '30d') {
      // 10 buckets of 3 days each across last 30 days
      const buckets = 10;
      for (let i = 0; i < buckets; i++) {
        const end = new Date(todayStart);
        end.setDate(end.getDate() - (buckets - 1 - i) * 3);
        const start = new Date(end);
        start.setDate(start.getDate() - 2);
        linePoints.push({
          label: formatShortDate(end),
          fullLabel: `${formatShortDate(start)} - ${formatShortDate(end)} ${end.getFullYear()}`,
          incoming: 0,
          outgoing: 0,
        });
      }
      const addToBucket = (ms: number | null, field: 'incoming' | 'outgoing') => {
        if (!ms) return;
        const dt = new Date(ms);
        const dtDay = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
        const diffDays = Math.floor((todayStart.getTime() - dtDay.getTime()) / 86400000);
        if (diffDays < 0 || diffDays >= 30) return;
        const bucketIdx = buckets - 1 - Math.floor(diffDays / 3);
        if (bucketIdx >= 0 && bucketIdx < buckets) linePoints[bucketIdx][field] += 1;
      };
      letterDates.forEach((ms) => addToBucket(ms, 'incoming'));
      reqDates.forEach((ms) => addToBucket(ms, 'outgoing'));
    } else {
      // 6 months
      const bucketMap = new Map<string, number>();
      for (let i = 0; i < 6; i++) {
        const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
        bucketMap.set(toLocalMonthKey(d), i);
        linePoints.push({
          label: `${INDO_MONTHS_SHORT[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`,
          fullLabel: `${INDO_MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`,
          incoming: 0,
          outgoing: 0,
        });
      }
      letterDates.forEach((ms) => {
        if (!ms) return;
        const idx = bucketMap.get(toLocalMonthKey(new Date(ms)));
        if (idx !== undefined) linePoints[idx].incoming += 1;
      });
      reqDates.forEach((ms) => {
        if (!ms) return;
        const idx = bucketMap.get(toLocalMonthKey(new Date(ms)));
        if (idx !== undefined) linePoints[idx].outgoing += 1;
      });
    }

    // Daily bar chart (last 7 days combined)
    const dailyBars: Array<{ label: string; fullLabel: string; count: number }> = [];
    const dailyMap = new Map<string, number>();
    for (let i = 0; i < 7; i++) {
      const d = new Date(todayStart);
      d.setDate(d.getDate() - (6 - i));
      dailyMap.set(toLocalDateKey(d), i);
      dailyBars.push({
        label: INDO_DAYS_SHORT[d.getDay()],
        fullLabel: `${INDO_DAYS_SHORT[d.getDay()]}, ${formatShortDate(d)}`,
        count: 0,
      });
    }
    letterDates.forEach((ms) => {
      if (!ms) return;
      const idx = dailyMap.get(toLocalDateKey(new Date(ms)));
      if (idx !== undefined) dailyBars[idx].count += 1;
    });
    reqDates.forEach((ms) => {
      if (!ms) return;
      const idx = dailyMap.get(toLocalDateKey(new Date(ms)));
      if (idx !== undefined) dailyBars[idx].count += 1;
    });
    let peakBarIdx = 0;
    dailyBars.forEach((b, i) => {
      if (b.count >= dailyBars[peakBarIdx].count) peakBarIdx = i;
    });

    // Donut chart: Selesai vs Proses/Menunggu
    const incomingDone = letters.filter(isIncomingDone).length;
    const reqDone = requests.filter((r) => isRequestDone(r.status)).length;
    const totalDone = incomingDone + reqDone;
    const totalAll = letters.length + requests.length;
    const totalPending = Math.max(0, totalAll - totalDone);
    const donePct = totalAll > 0 ? Math.round((totalDone / totalAll) * 100) : 0;
    const pendingPct = totalAll > 0 ? 100 - donePct : 0;

    // Grouped vertical bar chart: last 4 months
    const groupedMonths: Array<{
      label: string;
      masuk: number;
      keluar: number;
      lainnya: number;
    }> = [];
    const groupMap = new Map<string, number>();
    for (let i = 0; i < 4; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - (3 - i), 1);
      groupMap.set(toLocalMonthKey(d), i);
      groupedMonths.push({
        label: INDO_MONTHS_SHORT[d.getMonth()],
        masuk: 0,
        keluar: 0,
        lainnya: 0,
      });
    }
    letters.forEach((l, i) => {
      const ms = letterDates[i];
      if (!ms) return;
      const idx = groupMap.get(toLocalMonthKey(new Date(ms)));
      if (idx !== undefined) groupedMonths[idx].masuk += 1;
    });
    requests.forEach((r, i) => {
      const ms = reqDates[i];
      if (!ms) return;
      const idx = groupMap.get(toLocalMonthKey(new Date(ms)));
      if (idx !== undefined) {
        if (isOtherServiceRequest(r)) groupedMonths[idx].lainnya += 1;
        else groupedMonths[idx].keluar += 1;
      }
    });

    return {
      totalAll,
      totalIncoming: letters.length,
      totalRequests: requests.length,
      totalDone,
      totalPending,
      donePct,
      pendingPct,
      sparkIncoming,
      sparkRequests,
      linePoints,
      dailyBars,
      peakBarIdx,
      groupedMonths,
    };
  }, [letters, requests, range]);

  const handleDownloadCsv = () => {
    if (onExportCSV) {
      onExportCSV();
      return;
    }
    const headers = ['Periode', 'Surat Masuk', 'Surat Keluar & Layanan', 'Total'];
    const rows = analytics.linePoints.map((p) => [
      `"${p.fullLabel}"`,
      p.incoming,
      p.outgoing,
      p.incoming + p.outgoing,
    ].join(','));
    const csv = '\ufeff' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Grafik_Aktivitas_EPTSP_${range}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // Line chart geometry
  const lineW = 640;
  const lineH = 220;
  const padL = 36;
  const padR = 18;
  const padT = 26;
  const padB = 34;
  const plotW = lineW - padL - padR;
  const plotH = lineH - padT - padB;
  const lineMaxVal = buildNiceMax(
    Math.max(1, ...analytics.linePoints.flatMap((p) => [p.incoming, p.outgoing]))
  );
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(lineMaxVal * t));
  const getX = (idx: number) =>
    analytics.linePoints.length <= 1
      ? padL + plotW / 2
      : padL + (idx / (analytics.linePoints.length - 1)) * plotW;
  const getY = (val: number) => padT + plotH - (val / lineMaxVal) * plotH;

  const incomingPolyline = analytics.linePoints
    .map((p, i) => `${getX(i).toFixed(1)},${getY(p.incoming).toFixed(1)}`)
    .join(' ');
  const outgoingPolyline = analytics.linePoints
    .map((p, i) => `${getX(i).toFixed(1)},${getY(p.outgoing).toFixed(1)}`)
    .join(' ');

  // Active tooltip index on hero line chart
  const defaultLineIdx = useMemo(() => {
    let best = Math.max(0, analytics.linePoints.length - 1);
    let bestSum = -1;
    analytics.linePoints.forEach((p, i) => {
      const s = p.incoming + p.outgoing;
      if (s >= bestSum) {
        bestSum = s;
        best = i;
      }
    });
    return best;
  }, [analytics.linePoints]);
  const activeLineIdx = hoverLineIdx !== null ? hoverLineIdx : defaultLineIdx;
  const activePoint = analytics.linePoints[activeLineIdx];

  // Daily bar geometry
  const activeBarIdx = hoverBarIdx !== null ? hoverBarIdx : analytics.peakBarIdx;
  const barMax = buildNiceMax(Math.max(1, ...analytics.dailyBars.map((b) => b.count)));
  const barTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(barMax * t));

  // Donut geometry
  const donutR = 54;
  const donutStroke = 24;
  const donutCirc = 2 * Math.PI * donutR;
  const doneDash =
    analytics.totalAll > 0 ? (analytics.totalDone / analytics.totalAll) * donutCirc : 0;
  const pendingDash = Math.max(0, donutCirc - doneDash);

  // Grouped bar geometry
  const groupMax = buildNiceMax(
    Math.max(
      1,
      ...analytics.groupedMonths.flatMap((m) => [m.masuk, m.keluar, m.lainnya])
    )
  );
  const groupTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(groupMax * t));

  if (loading && analytics.totalAll === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200/80 p-10 text-center text-sm text-slate-500">
        Memuat data grafik aktivitas...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Row 1: Hero Dual-Line Chart + Right Summary Panel */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Dual-Line Chart */}
          <div className="lg:col-span-9 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <h2 className="text-[15px] font-semibold text-slate-500 tracking-tight">
                  Aktivitas Surat &amp; Layanan
                </h2>
                <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
                  {(
                    [
                      ['7d', '7 Hari'],
                      ['30d', '30 Hari'],
                      ['6m', '6 Bulan'],
                    ] as Array<[RangeKey, string]>
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setRange(key);
                        setHoverLineIdx(null);
                      }}
                      className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                        range === key
                          ? 'bg-white text-teal-700 shadow-xs'
                          : 'text-slate-500 hover:text-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-5 text-xs text-slate-500 font-medium">
                <span className="inline-flex items-center gap-2">
                  <span className="w-3.5 h-1.5 rounded-sm bg-[#0f766e]" />
                  <span>Surat Masuk</span>
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="w-3.5 h-1.5 rounded-sm bg-[#2cb1a6]" />
                  <span>Surat Keluar</span>
                </span>
              </div>
            </div>

            <div className="relative w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${lineW} ${lineH}`}
                className="w-full min-w-[460px] h-auto select-none"
                role="img"
                aria-label="Grafik aktivitas surat masuk dan surat keluar"
              >
                {/* Horizontal gridlines & Y ticks */}
                {yTicks.map((t) => {
                  const yPos = getY(t);
                  return (
                    <g key={t}>
                      <line
                        x1={padL}
                        x2={lineW - padR}
                        y1={yPos}
                        y2={yPos}
                        stroke="#e2e8f0"
                        strokeWidth={t === 0 ? 1.2 : 1}
                      />
                      <text
                        x={padL - 8}
                        y={yPos + 4}
                        textAnchor="end"
                        fill="#64748b"
                        fontSize="10.5"
                      >
                        {t}
                      </text>
                    </g>
                  );
                })}

                {/* Active vertical guide line */}
                {activePoint && (
                  <line
                    x1={getX(activeLineIdx)}
                    x2={getX(activeLineIdx)}
                    y1={padT}
                    y2={padT + plotH}
                    stroke="#cbd5e1"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                )}

                {/* Series Lines */}
                <polyline
                  fill="none"
                  stroke="#0f766e"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={incomingPolyline}
                />
                <polyline
                  fill="none"
                  stroke="#2cb1a6"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={outgoingPolyline}
                />

                {/* Hollow circular nodes + invisible hit areas */}
                {analytics.linePoints.map((p, i) => {
                  const cx = getX(i);
                  const cyIn = getY(p.incoming);
                  const cyOut = getY(p.outgoing);
                  const isActive = i === activeLineIdx;
                  return (
                    <g
                      key={`${p.label}-${i}`}
                      className="cursor-pointer"
                      onMouseEnter={() => setHoverLineIdx(i)}
                      onClick={() => setHoverLineIdx(i)}
                    >
                      <rect
                        x={cx - plotW / Math.max(2, analytics.linePoints.length * 2)}
                        y={padT - 8}
                        width={plotW / Math.max(1, analytics.linePoints.length)}
                        height={plotH + 34}
                        fill="transparent"
                      />
                      <circle
                        cx={cx}
                        cy={cyIn}
                        r={isActive ? 5.2 : 4}
                        fill="#ffffff"
                        stroke="#0f766e"
                        strokeWidth={isActive ? 2.6 : 2}
                      />
                      <circle
                        cx={cx}
                        cy={cyOut}
                        r={isActive ? 5.2 : 4}
                        fill="#ffffff"
                        stroke="#2cb1a6"
                        strokeWidth={isActive ? 2.6 : 2}
                      />
                      <text
                        x={cx}
                        y={lineH - 10}
                        textAnchor="middle"
                        fill={isActive ? '#0f172a' : '#64748b'}
                        fontWeight={isActive ? 700 : 400}
                        fontSize="10.5"
                      >
                        {p.label}
                      </text>
                    </g>
                  );
                })}

                {/* Dark floating tooltip bubble matching reference screenshot */}
                {activePoint && (() => {
                  const anchorX = getX(activeLineIdx);
                  const topVal = Math.max(activePoint.incoming, activePoint.outgoing);
                  const anchorY = getY(topVal);
                  const boxW = 148;
                  const boxH = 44;
                  const boxX = Math.max(
                    padL,
                    Math.min(lineW - padR - boxW, anchorX - boxW / 2)
                  );
                  const boxY = Math.max(2, anchorY - boxH - 14);
                  const arrowX = Math.max(boxX + 12, Math.min(boxX + boxW - 12, anchorX));
                  return (
                    <g pointerEvents="none">
                      <rect
                        x={boxX}
                        y={boxY}
                        width={boxW}
                        height={boxH}
                        rx={5}
                        fill="#334155"
                      />
                      <polygon
                        points={`${arrowX - 6},${boxY + boxH} ${arrowX + 6},${boxY + boxH} ${arrowX},${boxY + boxH + 7}`}
                        fill="#334155"
                      />
                      <text
                        x={boxX + 11}
                        y={boxY + 16}
                        fill="#cbd5e1"
                        fontSize="9.5"
                      >
                        {activePoint.fullLabel}
                      </text>
                      <text
                        x={boxX + 11}
                        y={boxY + 33}
                        fill="#ffffff"
                        fontSize="12"
                        fontWeight={700}
                      >
                        {activePoint.incoming} Masuk · {activePoint.outgoing} Keluar
                      </text>
                      <circle cx={boxX + boxW - 14} cy={boxY + 22} r={6} fill="#2cb1a6" opacity={0.95} />
                    </g>
                  );
                })()}
              </svg>
            </div>
          </div>

          {/* Right Summary Panel */}
          <div className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-slate-100 p-5 sm:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-5">
              <div>
                <div className="text-[28px] font-extrabold text-[#2cb1a6] leading-none tabular-nums">
                  {analytics.totalAll.toLocaleString('id-ID')}
                </div>
                <div className="text-xs font-medium text-slate-500 mt-1.5">
                  Total Aktivitas Tercatat
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xl font-bold text-slate-700 tabular-nums leading-none">
                  {analytics.totalIncoming.toLocaleString('id-ID')}
                </div>
                <SparklineBars values={analytics.sparkIncoming} color="#cbd5e1" />
                <div className="text-[11px] font-medium text-slate-400">
                  Total Surat Masuk
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xl font-bold text-slate-700 tabular-nums leading-none">
                  {analytics.totalRequests.toLocaleString('id-ID')}
                </div>
                <SparklineBars values={analytics.sparkRequests} color="#cbd5e1" />
                <div className="text-[11px] font-medium text-slate-400">
                  Surat Keluar &amp; Layanan
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-md bg-slate-400 hover:bg-[#0f766e] text-white text-[11px] font-bold tracking-wider uppercase transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Rekap</span>
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: 3 Equal Cards Matching Reference Screenshot */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Card 1: Vertical Bar Chart (Last 7 Days) */}
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
            <TrendingUp className="w-4 h-4 text-slate-400 shrink-0" />
            <h3 className="text-xs font-semibold text-slate-500 tracking-wide">
              Grafik Batang Harian
            </h3>
            <span className="text-[10px] font-semibold text-slate-400 uppercase">7 Hari</span>
          </div>
          <div className="p-5 flex-1 flex flex-col justify-between">
            <svg
              viewBox="0 0 280 185"
              className="w-full h-auto select-none"
              role="img"
              aria-label="Grafik batang aktivitas 7 hari terakhir"
            >
              {barTicks.map((t) => {
                const yPos = 152 - (t / barMax) * 108;
                return (
                  <g key={t}>
                    <line
                      x1={28}
                      x2={270}
                      y1={yPos}
                      y2={yPos}
                      stroke="#f1f5f9"
                      strokeWidth={1}
                    />
                    <text x={22} y={yPos + 3.5} textAnchor="end" fill="#64748b" fontSize="9.5">
                      {t}
                    </text>
                  </g>
                );
              })}

              {analytics.dailyBars.map((bar, i) => {
                const slot = (270 - 34) / analytics.dailyBars.length;
                const barW = Math.min(22, slot * 0.68);
                const x = 34 + i * slot + (slot - barW) / 2;
                const rawH = (bar.count / barMax) * 108;
                const h = bar.count > 0 ? Math.max(6, rawH) : 3;
                const y = 152 - h;
                const isActive = i === activeBarIdx;
                return (
                  <g
                    key={bar.fullLabel}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoverBarIdx(i)}
                    onClick={() => setHoverBarIdx(i)}
                  >
                    <rect x={x - 3} y={36} width={barW + 6} height={122} fill="transparent" />
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={h}
                      rx={2}
                      fill={isActive ? '#2cb1a6' : bar.count > 0 ? '#b8c2d0' : '#e2e8f0'}
                    />
                    <text
                      x={x + barW / 2}
                      y={169}
                      textAnchor="middle"
                      fill={isActive ? '#0f172a' : '#64748b'}
                      fontWeight={isActive ? 700 : 400}
                      fontSize="9.5"
                    >
                      {bar.label}
                    </text>
                  </g>
                );
              })}

              {/* Tooltip for active bar */}
              {analytics.dailyBars[activeBarIdx] && (() => {
                const bar = analytics.dailyBars[activeBarIdx];
                const slot = (270 - 34) / analytics.dailyBars.length;
                const barCenterX = 34 + activeBarIdx * slot + slot / 2;
                const rawH = (bar.count / barMax) * 108;
                const barTopY = 152 - (bar.count > 0 ? Math.max(6, rawH) : 3);
                const boxW = 92;
                const boxH = 34;
                const boxX = Math.max(28, Math.min(270 - boxW, barCenterX - boxW / 2));
                const boxY = Math.max(2, barTopY - boxH - 10);
                const arrowX = Math.max(boxX + 10, Math.min(boxX + boxW - 10, barCenterX));
                return (
                  <g pointerEvents="none">
                    <rect x={boxX} y={boxY} width={boxW} height={boxH} rx={4} fill="#334155" />
                    <polygon
                      points={`${arrowX - 5},${boxY + boxH} ${arrowX + 5},${boxY + boxH} ${arrowX},${boxY + boxH + 6}`}
                      fill="#334155"
                    />
                    <text x={boxX + boxW / 2} y={boxY + 13} textAnchor="middle" fill="#cbd5e1" fontSize="8.5">
                      {bar.fullLabel}
                    </text>
                    <text x={boxX + boxW / 2} y={boxY + 26} textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight={700}>
                      {bar.count} aktivitas
                    </text>
                  </g>
                );
              })()}
            </svg>
          </div>
        </div>

        {/* Card 2: Donut Chart (Status Penyelesaian) */}
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
            <PieChart className="w-4 h-4 text-slate-400 shrink-0" />
            <h3 className="text-xs font-semibold text-slate-500 tracking-wide">
              Grafik Donat Status
            </h3>
            <span className="text-[10px] font-semibold text-slate-400 uppercase">Semua</span>
          </div>
          <div className="p-5 flex-1 flex flex-col items-center justify-between gap-3">
            <div className="flex items-center justify-center gap-5 text-[11px] text-slate-500 font-medium">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-1.5 rounded-sm bg-[#2cb1a6]" />
                <span>Selesai ({analytics.totalDone})</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-1.5 rounded-sm bg-[#b8c2d0]" />
                <span>Proses ({analytics.totalPending})</span>
              </span>
            </div>

            <div className="relative flex items-center justify-center w-full">
              <svg
                viewBox="0 0 180 156"
                className="w-full max-w-[210px] h-auto select-none"
                role="img"
                aria-label="Grafik donat status penyelesaian layanan"
              >
                <g transform="translate(90,78) rotate(-90)">
                  <circle
                    r={donutR}
                    fill="none"
                    stroke={analytics.totalAll > 0 ? '#b8c2d0' : '#e2e8f0'}
                    strokeWidth={donutStroke}
                  />
                  {analytics.totalAll > 0 && analytics.totalDone > 0 && (
                    <circle
                      r={donutR}
                      fill="none"
                      stroke="#2cb1a6"
                      strokeWidth={donutStroke}
                      strokeDasharray={`${doneDash} ${pendingDash}`}
                    />
                  )}
                </g>
                <text
                  x={90}
                  y={76}
                  textAnchor="middle"
                  fill="#334155"
                  fontSize="22"
                  fontWeight={700}
                >
                  {analytics.totalAll.toLocaleString('id-ID')}
                </text>
                <text
                  x={90}
                  y={92}
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="9.5"
                >
                  Total Layanan
                </text>
                {analytics.totalAll > 0 && (
                  <>
                    <text
                      x={22}
                      y={66}
                      textAnchor="middle"
                      fill="#0f766e"
                      fontSize="10.5"
                      fontWeight={700}
                    >
                      {analytics.donePct}%
                    </text>
                    <text
                      x={158}
                      y={104}
                      textAnchor="middle"
                      fill="#64748b"
                      fontSize="10.5"
                      fontWeight={700}
                    >
                      {analytics.pendingPct}%
                    </text>
                  </>
                )}
              </svg>
            </div>
          </div>
        </div>

        {/* Card 3: Vertical Grouped Bar Chart (Last 4 Months) */}
        <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
            <BarChart3 className="w-4 h-4 text-slate-400 shrink-0" />
            <h3 className="text-xs font-semibold text-slate-500 tracking-wide">
              Grafik Batang Berkelompok
            </h3>
            <span className="text-[10px] font-semibold text-slate-400 uppercase">4 Bln</span>
          </div>
          <div className="p-5 flex-1 flex flex-col justify-between gap-2">
            <div className="flex flex-wrap items-center justify-center gap-3 text-[10.5px] text-slate-500 font-medium">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-1.5 rounded-sm bg-[#0f766e]" />
                <span>Masuk</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-1.5 rounded-sm bg-[#2cb1a6]" />
                <span>Keluar</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-1.5 rounded-sm bg-[#b8c2d0]" />
                <span>Lainnya</span>
              </span>
            </div>

            <svg
              viewBox="0 0 280 162"
              className="w-full h-auto select-none"
              role="img"
              aria-label="Grafik batang berkelompok 4 bulan terakhir"
            >
              {groupTicks.map((t) => {
                const yPos = 132 - (t / groupMax) * 102;
                return (
                  <g key={t}>
                    <line
                      x1={28}
                      x2={270}
                      y1={yPos}
                      y2={yPos}
                      stroke="#f1f5f9"
                      strokeWidth={1}
                    />
                    <text x={22} y={yPos + 3.5} textAnchor="end" fill="#64748b" fontSize="9.5">
                      {t}
                    </text>
                  </g>
                );
              })}

              {analytics.groupedMonths.map((m, i) => {
                const groupSlot = (270 - 34) / analytics.groupedMonths.length;
                const gx = 34 + i * groupSlot;
                const bw = 11;
                const bgap = 3;
                const clusterW = bw * 3 + bgap * 2;
                const startX = gx + (groupSlot - clusterW) / 2;
                const vals = [
                  { v: m.masuk, color: '#0f766e' },
                  { v: m.keluar, color: '#2cb1a6' },
                  { v: m.lainnya, color: '#b8c2d0' },
                ];
                const isHovered = hoverGroupIdx === i;
                return (
                  <g
                    key={m.label}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoverGroupIdx(i)}
                    onMouseLeave={() => setHoverGroupIdx(null)}
                  >
                    <rect
                      x={gx + 2}
                      y={24}
                      width={groupSlot - 4}
                      height={114}
                      rx={4}
                      fill={isHovered ? '#f8fafc' : 'transparent'}
                    />
                    {vals.map((item, j) => {
                      const rawH = (item.v / groupMax) * 102;
                      const h = item.v > 0 ? Math.max(5, rawH) : 2.5;
                      return (
                        <rect
                          key={j}
                          x={startX + j * (bw + bgap)}
                          y={132 - h}
                          width={bw}
                          height={h}
                          rx={1.5}
                          fill={item.v > 0 ? item.color : '#e2e8f0'}
                        />
                      );
                    })}
                    <text
                      x={gx + groupSlot / 2}
                      y={149}
                      textAnchor="middle"
                      fill={isHovered ? '#0f172a' : '#64748b'}
                      fontWeight={isHovered ? 700 : 400}
                      fontSize="10"
                    >
                      {m.label}
                    </text>
                  </g>
                );
              })}

              {hoverGroupIdx !== null && analytics.groupedMonths[hoverGroupIdx] && (() => {
                const m = analytics.groupedMonths[hoverGroupIdx];
                return (
                  <g pointerEvents="none">
                    <rect x={44} y={2} width={192} height={22} rx={4} fill="#334155" />
                    <text x={140} y={16.5} textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight={600}>
                      {m.label}: {m.masuk} Masuk · {m.keluar} Keluar · {m.lainnya} Lainnya
                    </text>
                  </g>
                );
              })()}
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
