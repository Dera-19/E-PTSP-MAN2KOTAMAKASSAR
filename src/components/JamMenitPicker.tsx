import React from 'react';
import { X } from 'lucide-react';

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

interface JamMenitPickerProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  format?: 'dot' | 'colon';
  suffix?: string;
  required?: boolean;
  emptyHint?: string;
  compact?: boolean;
}

function parseHourMinute(raw: string): { hour: string; minute: string } {
  const match = String(raw || '').trim().match(/^(\d{1,2})[:.](\d{2})/);
  if (!match) return { hour: '', minute: '' };
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return { hour: '', minute: '' };
  }
  return {
    hour: String(h).padStart(2, '0'),
    minute: String(m).padStart(2, '0'),
  };
}

export const JamMenitPicker: React.FC<JamMenitPickerProps> = ({
  id,
  value,
  onChange,
  format = 'dot',
  suffix = '',
  required = false,
  emptyHint,
  compact = false,
}) => {
  const { hour, minute } = parseHourMinute(value);
  const sep = format === 'colon' ? ':' : '.';

  const emit = (nextHour: string, nextMinute: string) => {
    if (!nextHour) {
      onChange('');
      return;
    }
    const mm = nextMinute || '00';
    onChange(`${nextHour}${sep}${mm}${suffix}`);
  };

  const selectCls = compact
    ? 'px-2 py-2 border border-slate-300 rounded-lg text-xs bg-white font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 cursor-pointer'
    : 'px-3 py-2.5 field-input rounded-xl text-sm bg-white font-mono text-slate-800 cursor-pointer';

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5">
        <select
          id={id}
          aria-label="Pilih jam"
          required={required}
          value={hour}
          onChange={(e) => emit(e.target.value, minute || '00')}
          className={`flex-1 min-w-0 ${selectCls}`}
        >
          <option value="">Jam</option>
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
        <span className="font-bold text-slate-500 select-none">:</span>
        <select
          aria-label="Pilih menit"
          disabled={!hour}
          value={hour ? minute : ''}
          onChange={(e) => emit(hour, e.target.value)}
          className={`flex-1 min-w-0 disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed ${selectCls}`}
        >
          <option value="">Mnt</option>
          {MINUTES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        {hour && !required && (
          <button
            type="button"
            onClick={() => onChange('')}
            title="Kosongkan jam"
            className="shrink-0 p-1.5 rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:border-rose-200 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      {emptyHint && !hour && (
        <p className="text-[11px] text-slate-500">{emptyHint}</p>
      )}
    </div>
  );
};
