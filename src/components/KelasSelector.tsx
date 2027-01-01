import React, { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronUp, X } from 'lucide-react';
import { KELAS_GROUP_OPTIONS } from '../types';

type KelasLevel = (typeof KELAS_GROUP_OPTIONS)[number]['level'];

interface KelasSelectorProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  compact?: boolean;
}

function detectLevelFromValue(val: string): KelasLevel | null {
  const trimmed = val.trim().toUpperCase();
  if (!trimmed) return null;
  if (trimmed.startsWith('XII-') || trimmed === 'XII') return 'XII';
  if (trimmed.startsWith('XI-') || trimmed === 'XI') return 'XI';
  if (trimmed.startsWith('X-') || trimmed === 'X') return 'X';
  return null;
}

export const KelasSelector: React.FC<KelasSelectorProps> = ({
  id,
  value,
  onChange,
  required = false,
  compact = false,
}) => {
  const [expandedLevel, setExpandedLevel] = useState<KelasLevel | null>(null);

  useEffect(() => {
    if (!value) {
      setExpandedLevel(null);
    }
  }, [value]);

  const selectedLevel = detectLevelFromValue(value);
  const activeGroup = expandedLevel
    ? KELAS_GROUP_OPTIONS.find((g) => g.level === expandedLevel) ?? null
    : null;

  const handleToggleLevel = (level: KelasLevel) => {
    setExpandedLevel((prev) => (prev === level ? null : level));
  };

  const handlePickClass = (cls: string) => {
    onChange(cls);
    setExpandedLevel(null);
  };

  const handleClear = () => {
    onChange('');
    setExpandedLevel(null);
  };

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      <input
        id={id}
        type="text"
        value={value}
        onChange={() => {}}
        data-required={required || undefined}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
      />

      <div className={`grid grid-cols-3 ${compact ? 'gap-1.5' : 'gap-2'}`}>
        {KELAS_GROUP_OPTIONS.map((group) => {
          const isOpen = expandedLevel === group.level;
          const hasSelectedInLevel = !isOpen && selectedLevel === group.level && Boolean(value);
          return (
            <button
              key={group.level}
              type="button"
              onClick={() => handleToggleLevel(group.level)}
              aria-expanded={isOpen}
              className={`inline-flex items-center justify-center gap-1 rounded-xl border font-bold transition-colors cursor-pointer ${
                compact ? 'px-2 py-1.5 text-[11px]' : 'px-3 py-2 text-xs'
              } ${
                isOpen
                  ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                  : hasSelectedInLevel
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-400'
                    : 'bg-white text-slate-700 border-slate-300 hover:border-emerald-400 hover:bg-emerald-50/50'
              }`}
            >
              <span>{group.label}</span>
              {isOpen ? (
                <ChevronUp className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
              ) : (
                <ChevronDown className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
              )}
            </button>
          );
        })}
      </div>

      {activeGroup && (
        <div
          className={`rounded-xl border border-emerald-200 bg-emerald-50/50 ${
            compact ? 'p-2' : 'p-2.5'
          }`}
        >
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className={`${compact ? 'text-[10px]' : 'text-[11px]'} font-semibold text-emerald-900`}>
              Pilih rombel {activeGroup.label}:
            </span>
            <button
              type="button"
              onClick={() => setExpandedLevel(null)}
              className={`${compact ? 'text-[10px]' : 'text-[11px]'} font-semibold text-slate-500 hover:text-slate-700 cursor-pointer`}
            >
              Tutup
            </button>
          </div>
          <div className={`grid ${compact ? 'grid-cols-4 gap-1' : 'grid-cols-4 sm:grid-cols-5 gap-1.5'}`}>
            {activeGroup.classes.map((cls) => {
              const isSelected = value === cls;
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => handlePickClass(cls)}
                  className={`rounded-lg border font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    compact ? 'px-1.5 py-1 text-[11px]' : 'px-2 py-1.5 text-xs'
                  } ${
                    isSelected
                      ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-900'
                  }`}
                >
                  {cls}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {value && !activeGroup && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 ${
            compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-2 text-xs'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 font-bold text-emerald-900">
            <Check className={compact ? 'w-3.5 h-3.5 text-emerald-600' : 'w-4 h-4 text-emerald-600'} />
            Kelas dipilih: <span>{value}</span>
          </span>
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-0.5 font-semibold text-slate-500 hover:text-rose-600 cursor-pointer"
            title="Hapus pilihan kelas"
          >
            <X className="w-3.5 h-3.5" />
            <span>Hapus</span>
          </button>
        </div>
      )}
    </div>
  );
};
