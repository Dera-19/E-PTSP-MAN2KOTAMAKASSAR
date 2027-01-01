import React, { useMemo, useState } from 'react';
import { BarChart3, Download, PieChart, TrendingUp } from 'lucide-react';
import { IncomingLetter, LetterRequest } from '../types';
import { DailyVisitPoint } from '../lib/dataService';
import { isRequestDone } from '../lib/letterLogic';

interface AdminActivityChartsProps {
  letters: IncomingLetter[];
  requests: LetterRequest[];
  visitCount?: number;
  dailyVisits?: DailyVisitPoint[];
  loading?: boolean;
  onExportCSV?: () => void;
}

type RangeKey = '7d' | '30d' | '6m';
type DailyBarMode = 'semua' | 'kunjungan' | 'surat';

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

const MAKASSAR_DAY_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Makassar',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function getMakassarDateKey(ms: number): string {
  const parts = MAKASSAR_DAY_FORMATTER.formatToParts(new Date(ms));
  const y = parts.find((p) => p.type === 'year')?.value || '1970';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

function getMakassarTodayStart(): Date {
  const key = getMakassarDateKey(Date.now());
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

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

function parseDateKeyToLocalStart(dayKey: string): Date | null {
  const m = String(dayKey || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isFinite(dt.getTime()) ? dt : null;
}

function formatShortDate(d: Date): string {
  return `${d.getDate()} ${INDO_MONTHS_SHORT[d.getMonth()]}`;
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

const COLOR_INCOMING = '#0f766e';
const COLOR_OUTGOING = '#2cb1a6';
const COLOR_VISITS = '#7c8fa6';

export function AdminActivityCharts({
  letters,
  requests,
  visitCount = 0,
  dailyVisits = [],
  loading = false,
  onExportCSV,
}: AdminActivityChartsProps) {
  const [range, setRange] = useState<RangeKey>('30d');
  const [barMode, setBarMode] = useState<DailyBarMode>('semua');
  const [showIncoming, setShowIncoming] = useState(true);
  const [showOutgoing, setShowOutgoing] = useState(true);
  const [showVisits, setShowVisits] = useState(true);
  const [hoverLineIdx, setHoverLineIdx] = useState<number | null>(null);
  const [hoverBarIdx, setHoverBarIdx] = useState<number | null>(null);
  const [hoverGroupIdx, setHoverGroupIdx] = useState<number | null>(null);

  const toggleSeries = (target: 'incoming' | 'outgoing' | 'visits') => {
    const activeCount =
      (showIncoming ? 1 : 0) + (showOutgoing ? 1 : 0) + (showVisits ? 1 : 0);
    if (target === 'incoming') {
      if (showIncoming && activeCount === 1) return;
      setShowIncoming((v) => !v);
    } else if (target === 'outgoing') {
      if (showOutgoing && activeCount === 1) return;
      setShowOutgoing((v) => !v);
    } else {
      if (showVisits && activeCount === 1) return;
      setShowVisits((v) => !v);
    }
  };

  const analytics = useMemo(() => {
    const todayStart = getMakassarTodayStart();

    const letterDayKeys = letters
      .map((l) => parseTimestampMs(l.timestamp, l.tanggal))
      .filter((ms): ms is number => ms !== null)
      .map((ms) => getMakassarDateKey(ms));
    const reqDayKeys = requests
      .map((r) => parseTimestampMs(r.timestamp, r.tanggalPengajuan))
      .filter((ms): ms is number => ms !== null)
      .map((ms) => getMakassarDateKey(ms));

    const visitByDay = new Map<string, number>();
    let dailyVisitsTotal = 0;
    dailyVisits.forEach((v) => {
      if (!v || !v.date) return;
      const key = String(v.date).slice(0, 10);
      const cnt = typeof v.count === 'number' && Number.isFinite(v.count) ? Math.max(0, v.count) : 0;
      visitByDay.set(key, (visitByDay.get(key) || 0) + cnt);
      dailyVisitsTotal += cnt;
    });
    const totalVisits = Math.max(
      typeof visitCount === 'number' && Number.isFinite(visitCount) ? visitCount : 0,
      dailyVisitsTotal
    );

    // Sparklines: last 24 days
    const sparkDays = 24;
    const sparkIncoming = Array<number>(sparkDays).fill(0);
    const sparkRequests = Array<number>(sparkDays).fill(0);
    const sparkVisits = Array<number>(sparkDays).fill(0);
    const sparkMap = new Map<string, number>();
    for (let i = 0; i < sparkDays; i++) {
      const d = new Date(todayStart);
      d.setDate(d.getDate() - (sparkDays - 1 - i));
      sparkMap.set(toLocalDateKey(d), i);
    }
    letterDayKeys.forEach((key) => {
      const idx = sparkMap.get(key);
      if (idx !== undefined) sparkIncoming[idx] += 1;
    });
    reqDayKeys.forEach((key) => {
      const idx = sparkMap.get(key);
      if (idx !== undefined) sparkRequests[idx] += 1;
    });
    visitByDay.forEach((cnt, key) => {
      const idx = sparkMap.get(key);
      if (idx !== undefined) sparkVisits[idx] += cnt;
    });
    const recentVisits24d = sparkVisits.reduce((acc, n) => acc + n, 0);

    // Main multi-line series
    const linePoints: Array<{
      label: string;
      fullLabel: string;
      incoming: number;
      outgoing: number;
      visits: number;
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
          visits: 0,
        });
      }
      letterDayKeys.forEach((key) => {
        const idx = bucketMap.get(key);
        if (idx !== undefined) linePoints[idx].incoming += 1;
      });
      reqDayKeys.forEach((key) => {
        const idx = bucketMap.get(key);
        if (idx !== undefined) linePoints[idx].outgoing += 1;
      });
      visitByDay.forEach((cnt, key) => {
        const idx = bucketMap.get(key);
        if (idx !== undefined) linePoints[idx].visits += cnt;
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
          visits: 0,
        });
      }
      const addDayKeyToBucket = (
        key: string,
        field: 'incoming' | 'outgoing' | 'visits',
        amount = 1
      ) => {
        const dtDay = parseDateKeyToLocalStart(key);
        if (!dtDay) return;
        const diffDays = Math.floor((todayStart.getTime() - dtDay.getTime()) / 86400000);
        if (diffDays < 0 || diffDays >= 30) return;
        const bucketIdx = buckets - 1 - Math.floor(diffDays / 3);
        if (bucketIdx >= 0 && bucketIdx < buckets) linePoints[bucketIdx][field] += amount;
      };
      letterDayKeys.forEach((key) => addDayKeyToBucket(key, 'incoming', 1));
      reqDayKeys.forEach((key) => addDayKeyToBucket(key, 'outgoing', 1));
      visitByDay.forEach((cnt, key) => addDayKeyToBucket(key, 'visits', cnt));
    } else {
      // 6 months
      const bucketMap = new Map<string, number>();
      for (let i = 0; i < 6; i++) {
        const d = new Date(todayStart.getFullYear(), todayStart.getMonth() - (5 - i), 1);
        bucketMap.set(toLocalMonthKey(d), i);
        linePoints.push({
          label: `${INDO_MONTHS_SHORT[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}`,
          fullLabel: `${INDO_MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`,
          incoming: 0,
          outgoing: 0,
          visits: 0,
        });
      }
      letterDayKeys.forEach((key) => {
        const idx = bucketMap.get(key.slice(0, 7));
        if (idx !== undefined) linePoints[idx].incoming += 1;
      });
      reqDayKeys.forEach((key) => {
        const idx = bucketMap.get(key.slice(0, 7));
        if (idx !== undefined) linePoints[idx].outgoing += 1;
      });
      visitByDay.forEach((cnt, key) => {
        const idx = bucketMap.get(key.slice(0, 7));
        if (idx !== undefined) linePoints[idx].visits += cnt;
      });
    }

    // Daily bar chart (last 7 days with letter + visit breakdown)
    const dailyBars: Array<{
      label: string;
      fullLabel: string;
      incoming: number;
      outgoing: number;
      visits: number;
      suratCount: number;
      totalCount: number;
    }> = [];
    const dailyMap = new Map<string, number>();
    for (let i = 0; i < 7; i++) {
      const d = new Date(todayStart);
      d.setDate(d.getDate() - (6 - i));
      dailyMap.set(toLocalDateKey(d), i);
      dailyBars.push({
        label: INDO_DAYS_SHORT[d.getDay()],
        fullLabel: `${INDO_DAYS_SHORT[d.getDay()]}, ${formatShortDate(d)}`,
        incoming: 0,
        outgoing: 0,
        visits: 0,
        suratCount: 0,
        totalCount: 0,
      });
    }
    letterDayKeys.forEach((key) => {
      const idx = dailyMap.get(key);
      if (idx !== undefined) {
        dailyBars[idx].incoming += 1;
        dailyBars[idx].suratCount += 1;
        dailyBars[idx].totalCount += 1;
      }
    });
    reqDayKeys.forEach((key) => {
      const idx = dailyMap.get(key);
      if (idx !== undefined) {
        dailyBars[idx].outgoing += 1;
        dailyBars[idx].suratCount += 1;
        dailyBars[idx].totalCount += 1;
      }
    });
    visitByDay.forEach((cnt, key) => {
      const idx = dailyMap.get(key);
      if (idx !== undefined) {
        dailyBars[idx].visits += cnt;
        dailyBars[idx].totalCount += cnt;
      }
    });

    // Donut chart: Selesai vs Proses/Menunggu (letters & requests only)
    const incomingDone = letters.filter(isIncomingDone).length;
    const reqDone = requests.filter((r) => isRequestDone(r.status)).length;
    const totalDone = incomingDone + reqDone;
    const totalAll = letters.length + requests.length;
    const totalPending = Math.max(0, totalAll - totalDone);
    const donePct = totalAll > 0 ? Math.round((totalDone / totalAll) * 100) : 0;
    const pendingPct = totalAll > 0 ? 100 - donePct : 0;

    // Grouped vertical bar chart: last 4 months (Masuk, Keluar, Kunjungan)
    const groupedMonths: Array<{
      label: string;
      masuk: number;
      keluar: number;
      kunjungan: number;
    }> = [];
    const groupMap = new Map<string, number>();
    for (let i = 0; i < 4; i++) {
      const d = new Date(todayStart.getFullYear(), todayStart.getMonth() - (3 - i), 1);
      groupMap.set(toLocalMonthKey(d), i);
      groupedMonths.push({
        label: INDO_MONTHS_SHORT[d.getMonth()],
        masuk: 0,
        keluar: 0,
        kunjungan: 0,
      });
    }
    letterDayKeys.forEach((key) => {
      const idx = groupMap.get(key.slice(0, 7));
      if (idx !== undefined) groupedMonths[idx].masuk += 1;
    });
    reqDayKeys.forEach((key) => {
      const idx = groupMap.get(key.slice(0, 7));
      if (idx !== undefined) groupedMonths[idx].keluar += 1;
    });
    visitByDay.forEach((cnt, key) => {
      const idx = groupMap.get(key.slice(0, 7));
      if (idx !== undefined) groupedMonths[idx].kunjungan += cnt;
    });

    return {
      totalAll,
      totalIncoming: letters.length,
      totalRequests: requests.length,
      totalVisits,
      recentVisits24d,
      totalDone,
      totalPending,
      donePct,
      pendingPct,
      sparkIncoming,
      sparkRequests,
      sparkVisits,
      linePoints,
      dailyBars,
      groupedMonths,
    };
  }, [letters, requests, visitCount, dailyVisits, range]);

  const handleDownloadCsv = () => {
    if (onExportCSV) {
      onExportCSV();
      return;
    }
    const headers = [
      'Periode',
      'Surat Masuk',
      'Surat Keluar & Layanan',
      'Kunjungan Portal',
      'Total Surat',
    ];
    const rows = analytics.linePoints.map((p) =>
      [
        `"${p.fullLabel}"`,
        p.incoming,
        p.outgoing,
        p.visits,
        p.incoming + p.outgoing,
      ].join(',')
    );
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
  const lineH = 228;
  const padL = 38;
  const padR = 18;
  const padT = 32;
  const padB = 34;
  const plotW = lineW - padL - padR;
  const plotH = lineH - padT - padB;
  const lineValues = analytics.linePoints.flatMap((p) => [
    ...(showIncoming ? [p.incoming] : []),
    ...(showOutgoing ? [p.outgoing] : []),
    ...(showVisits ? [p.visits] : []),
  ]);
  const lineMaxVal = buildNiceMax(Math.max(1, ...lineValues));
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
  const visitsPolyline = analytics.linePoints
    .map((p, i) => `${getX(i).toFixed(1)},${getY(p.visits).toFixed(1)}`)
    .join(' ');

  // Active tooltip index on hero line chart
  const defaultLineIdx = useMemo(() => {
    let best = Math.max(0, analytics.linePoints.length - 1);
    let bestSum = -1;
    analytics.linePoints.forEach((p, i) => {
      const s =
        (showIncoming ? p.incoming : 0) +
        (showOutgoing ? p.outgoing : 0) +
        (showVisits ? p.visits : 0);
      if (s >= bestSum) {
        bestSum = s;
        best = i;
      }
    });
    return best;
  }, [analytics.linePoints, showIncoming, showOutgoing, showVisits]);
  const activeLineIdx = hoverLineIdx !== null ? hoverLineIdx : defaultLineIdx;
  const activePoint = analytics.linePoints[activeLineIdx];

  // Daily bar geometry based on mode
  const getBarValue = (bar: (typeof analytics.dailyBars)[number]) => {
    if (barMode === 'kunjungan') return bar.visits;
    if (barMode === 'surat') return bar.suratCount;
    return bar.totalCount;
  };
  const peakBarIdx = useMemo(() => {
    let best = 0;
    let bestVal = -1;
    analytics.dailyBars.forEach((b, i) => {
      const val = getBarValue(b);
      if (val >= bestVal) {
        bestVal = val;
        best = i;
      }
    });
    return best;
  }, [analytics.dailyBars, barMode]);
  const activeBarIdx = hoverBarIdx !== null ? hoverBarIdx : peakBarIdx;
  const barMax = buildNiceMax(
    Math.max(1, ...analytics.dailyBars.map((b) => getBarValue(b)))
  );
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
      ...analytics.groupedMonths.flatMap((m) => [m.masuk, m.keluar, m.kunjungan])
    )
  );
  const groupTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(groupMax * t));

  if (loading && analytics.totalAll === 0 && analytics.totalVisits === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200/80 p-10 text-center text-sm text-slate-500">
        Memuat data grafik aktivitas...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Row 1: Hero Multi-Line Chart + Right Summary Panel */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Multi-Line Chart */}
          <div className="lg:col-span-9 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-[15px] font-semibold text-slate-500 tracking-tight">
                  Aktivitas Surat &amp; Kunjungan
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
              <div className="flex flex-wrap items-center gap-3.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => toggleSeries('incoming')}
                  title="Tampilkan/sembunyikan garis Surat Masuk"
                  className={`inline-flex items-center gap-1.5 transition-opacity cursor-pointer ${
                    showIncoming ? 'text-slate-600 opacity-100' : 'text-slate-400 opacity-45 line-through'
                  }`}
                >
                  <span className="w-3.5 h-1.5 rounded-sm bg-[#0f766e]" />
                  <span>Surat Masuk</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleSeries('outgoing')}
                  title="Tampilkan/sembunyikan garis Surat Keluar"
                  className={`inline-flex items-center gap-1.5 transition-opacity cursor-pointer ${
                    showOutgoing ? 'text-slate-600 opacity-100' : 'text-slate-400 opacity-45 line-through'
                  }`}
                >
                  <span className="w-3.5 h-1.5 rounded-sm bg-[#2cb1a6]" />
                  <span>Surat Keluar</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleSeries('visits')}
                  title="Tampilkan/sembunyikan garis Kunjungan Portal"
                  className={`inline-flex items-center gap-1.5 transition-opacity cursor-pointer ${
                    showVisits ? 'text-slate-600 opacity-100' : 'text-slate-400 opacity-45 line-through'
                  }`}
                >
                  <span className="w-3.5 h-1.5 rounded-sm bg-[#7c8fa6]" />
                  <span>Kunjungan</span>
                </button>
              </div>
            </div>

            <div className="relative w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${lineW} ${lineH}`}
                className="w-full min-w-[460px] h-auto select-none"
                role="img"
                aria-label="Grafik aktivitas surat masuk, surat keluar, dan kunjungan portal"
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
                {showVisits && (
                  <polyline
                    fill="none"
                    stroke={COLOR_VISITS}
                    strokeWidth={2}
                    strokeDasharray="4 3"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={visitsPolyline}
                  />
                )}
                {showIncoming && (
                  <polyline
                    fill="none"
                    stroke={COLOR_INCOMING}
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={incomingPolyline}
                  />
                )}
                {showOutgoing && (
                  <polyline
                    fill="none"
                    stroke={COLOR_OUTGOING}
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={outgoingPolyline}
                  />
                )}

                {/* Hollow circular nodes + invisible hit areas */}
                {analytics.linePoints.map((p, i) => {
                  const cx = getX(i);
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
                      {showVisits && (
                        <circle
                          cx={cx}
                          cy={getY(p.visits)}
                          r={isActive ? 5 : 3.8}
                          fill="#ffffff"
                          stroke={COLOR_VISITS}
                          strokeWidth={isActive ? 2.4 : 1.9}
                        />
                      )}
                      {showIncoming && (
                        <circle
                          cx={cx}
                          cy={getY(p.incoming)}
                          r={isActive ? 5.2 : 4}
                          fill="#ffffff"
                          stroke={COLOR_INCOMING}
                          strokeWidth={isActive ? 2.6 : 2}
                        />
                      )}
                      {showOutgoing && (
                        <circle
                          cx={cx}
                          cy={getY(p.outgoing)}
                          r={isActive ? 5.2 : 4}
                          fill="#ffffff"
                          stroke={COLOR_OUTGOING}
                          strokeWidth={isActive ? 2.6 : 2}
                        />
                      )}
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

                {/* Dark floating tooltip bubble */}
                {activePoint && (() => {
                  const anchorX = getX(activeLineIdx);
                  const visibleVals = [
                    ...(showIncoming ? [activePoint.incoming] : []),
                    ...(showOutgoing ? [activePoint.outgoing] : []),
                    ...(showVisits ? [activePoint.visits] : []),
                  ];
                  const topVal = Math.max(0, ...visibleVals);
                  const anchorY = getY(topVal);
                  const boxW = 184;
                  const boxH = 54;
                  const boxX = Math.max(
                    padL,
                    Math.min(lineW - padR - boxW, anchorX - boxW / 2)
                  );
                  const boxY = Math.max(2, anchorY - boxH - 12);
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
                        y={boxY + 15}
                        fill="#cbd5e1"
                        fontSize="9.5"
                      >
                        {activePoint.fullLabel}
                      </text>
                      <text
                        x={boxX + 11}
                        y={boxY + 31}
                        fill="#ffffff"
                        fontSize="11"
                        fontWeight={700}
                      >
                        {activePoint.incoming} Masuk · {activePoint.outgoing} Keluar
                      </text>
                      <text
                        x={boxX + 11}
                        y={boxY + 45}
                        fill="#e2e8f0"
                        fontSize="10"
                        fontWeight={600}
                      >
                        {activePoint.visits} Kunjungan Portal
                      </text>
                      <circle cx={boxX + boxW - 15} cy={boxY + 27} r={6} fill="#2cb1a6" opacity={0.95} />
                    </g>
                  );
                })()}
              </svg>
            </div>
          </div>

          {/* Right Summary Panel */}
          <div className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-slate-100 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div>
                <div className="text-[28px] font-extrabold text-[#2cb1a6] leading-none tabular-nums">
                  {analytics.totalVisits.toLocaleString('id-ID')}
                </div>
                <div className="text-xs font-medium text-slate-500 mt-1.5">
                  Total Kunjungan Portal
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-lg font-bold text-slate-700 tabular-nums leading-none">
                  {analytics.totalIncoming.toLocaleString('id-ID')}
                </div>
                <SparklineBars values={analytics.sparkIncoming} color="#cbd5e1" />
                <div className="text-[11px] font-medium text-slate-400">
                  Total Surat Masuk
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-lg font-bold text-slate-700 tabular-nums leading-none">
                  {analytics.totalRequests.toLocaleString('id-ID')}
                </div>
                <SparklineBars values={analytics.sparkRequests} color="#cbd5e1" />
                <div className="text-[11px] font-medium text-slate-400">
                  Surat Keluar &amp; Layanan
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-lg font-bold text-slate-700 tabular-nums leading-none">
                  {analytics.recentVisits24d.toLocaleString('id-ID')}
                </div>
                <SparklineBars values={analytics.sparkVisits} color="#94a3b8" />
                <div className="text-[11px] font-medium text-slate-400">
                  Kunjungan 24 Hari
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
          <div className="px-5 pt-3 flex items-center justify-center">
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[10.5px] font-semibold">
              {(
                [
                  ['semua', 'Semua'],
                  ['kunjungan', 'Kunjungan'],
                  ['surat', 'Surat'],
                ] as Array<[DailyBarMode, string]>
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setBarMode(key);
                    setHoverBarIdx(null);
                  }}
                  className={`px-2.5 py-0.5 rounded-md transition-colors cursor-pointer ${
                    barMode === key
                      ? 'bg-white text-teal-700 shadow-xs'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="px-5 pb-5 pt-2 flex-1 flex flex-col justify-between">
            <svg
              viewBox="0 0 280 185"
              className="w-full h-auto select-none"
              role="img"
              aria-label="Grafik batang aktivitas dan kunjungan 7 hari terakhir"
            >
              {barTicks.map((t) => {
                const yPos = 152 - (t / barMax) * 100;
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
                const val = getBarValue(bar);
                const slot = (270 - 34) / analytics.dailyBars.length;
                const barW = Math.min(22, slot * 0.68);
                const x = 34 + i * slot + (slot - barW) / 2;
                const rawH = (val / barMax) * 100;
                const h = val > 0 ? Math.max(6, rawH) : 3;
                const y = 152 - h;
                const isActive = i === activeBarIdx;
                return (
                  <g
                    key={bar.fullLabel}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoverBarIdx(i)}
                    onClick={() => setHoverBarIdx(i)}
                  >
                    <rect x={x - 3} y={42} width={barW + 6} height={116} fill="transparent" />
                    <rect
                      x={x}
                      y={y}
                      width={barW}
                      height={h}
                      rx={2}
                      fill={
                        isActive
                          ? barMode === 'kunjungan'
                            ? COLOR_VISITS
                            : '#2cb1a6'
                          : val > 0
                            ? '#b8c2d0'
                            : '#e2e8f0'
                      }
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
                const val = getBarValue(bar);
                const slot = (270 - 34) / analytics.dailyBars.length;
                const barCenterX = 34 + activeBarIdx * slot + slot / 2;
                const rawH = (val / barMax) * 100;
                const barTopY = 152 - (val > 0 ? Math.max(6, rawH) : 3);
                const showDetail = barMode === 'semua';
                const boxW = showDetail ? 124 : 98;
                const boxH = showDetail ? 44 : 34;
                const boxX = Math.max(28, Math.min(270 - boxW, barCenterX - boxW / 2));
                const boxY = Math.max(2, barTopY - boxH - 10);
                const arrowX = Math.max(boxX + 10, Math.min(boxX + boxW - 10, barCenterX));
                const primaryLabel =
                  barMode === 'kunjungan'
                    ? `${val} kunjungan`
                    : barMode === 'surat'
                      ? `${val} surat`
                      : `${val} aktivitas`;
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
                    <text x={boxX + boxW / 2} y={boxY + 26} textAnchor="middle" fill="#ffffff" fontSize="10.5" fontWeight={700}>
                      {primaryLabel}
                    </text>
                    {showDetail && (
                      <text x={boxX + boxW / 2} y={boxY + 38} textAnchor="middle" fill="#cbd5e1" fontSize="8.2">
                        {bar.visits} kunj · {bar.suratCount} surat
                      </text>
                    )}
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
            <span className="text-[10px] font-semibold text-slate-400 uppercase">Surat</span>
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
                <span className="w-2.5 h-1.5 rounded-sm bg-[#94a3b8]" />
                <span>Kunjungan</span>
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
                  { v: m.masuk, color: COLOR_INCOMING },
                  { v: m.keluar, color: COLOR_OUTGOING },
                  { v: m.kunjungan, color: '#94a3b8' },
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
                    <rect x={34} y={2} width={212} height={22} rx={4} fill="#334155" />
                    <text x={140} y={16.5} textAnchor="middle" fill="#ffffff" fontSize="9.3" fontWeight={600}>
                      {m.label}: {m.masuk} Masuk · {m.keluar} Keluar · {m.kunjungan} Kunj.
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

