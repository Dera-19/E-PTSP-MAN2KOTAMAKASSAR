import React, { useEffect, useState } from 'react';
import {
  Activity,
  FilePlus2,
  PenTool,
  UserPlus,
} from 'lucide-react';
import { IncomingLetter, LetterRequest } from '../types';
import { DailyVisitPoint } from '../lib/dataService';
import { AdminActivityCharts } from './AdminActivityCharts';
import { AdminStaffView } from './AdminStaffView';
import { AdminTemplatesView } from './AdminTemplatesView';
import { AdminTtdView } from './AdminTtdView';

export type PengaturanSection = 'grafik' | 'akun' | 'ttd' | 'template';

interface AdminPengaturanViewProps {
  initialSection?: PengaturanSection;
  onSectionChange?: (section: PengaturanSection) => void;
  letters: IncomingLetter[];
  requests: LetterRequest[];
  visitCount?: number;
  dailyVisits?: DailyVisitPoint[];
  dataLoading: boolean;
  canAccessAkun: boolean;
  canAccessTtd: boolean;
  canAccessTemplate: boolean;
  staffProps: React.ComponentProps<typeof AdminStaffView>;
  ttdProps: React.ComponentProps<typeof AdminTtdView>;
  templateProps: React.ComponentProps<typeof AdminTemplatesView>;
}

export function AdminPengaturanView({
  initialSection = 'grafik',
  onSectionChange,
  letters,
  requests,
  visitCount = 0,
  dailyVisits = [],
  dataLoading,
  canAccessAkun,
  canAccessTtd,
  canAccessTemplate,
  staffProps,
  ttdProps,
  templateProps,
}: AdminPengaturanViewProps) {
  const resolveAllowed = (target: PengaturanSection): PengaturanSection => {
    if (target === 'akun' && canAccessAkun) return 'akun';
    if (target === 'ttd' && canAccessTtd) return 'ttd';
    if (target === 'template' && canAccessTemplate) return 'template';
    return 'grafik';
  };

  const [section, setSection] = useState<PengaturanSection>(() => resolveAllowed(initialSection));

  useEffect(() => {
    setSection(resolveAllowed(initialSection));
  }, [initialSection, canAccessAkun, canAccessTtd, canAccessTemplate]);

  const handleSelect = (next: PengaturanSection) => {
    const allowed = resolveAllowed(next);
    setSection(allowed);
    onSectionChange?.(allowed);
  };

  const tabs: Array<{
    id: PengaturanSection;
    label: string;
    Icon: typeof Activity;
  }> = [
    { id: 'grafik', label: 'GRAFIK AKTIVITAS', Icon: Activity },
    ...(canAccessAkun
      ? [{ id: 'akun' as const, label: 'KELOLA AKUN', Icon: UserPlus }]
      : []),
    ...(canAccessTtd
      ? [{ id: 'ttd' as const, label: 'PENGATURAN TTD', Icon: PenTool }]
      : []),
    ...(canAccessTemplate
      ? [{ id: 'template' as const, label: 'FORMAT SURAT', Icon: FilePlus2 }]
      : []),
  ];

  return (
    <div className="min-h-full bg-[#eef1f4]">
      {/* Horizontal underline tab bar matching reference screenshot */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <nav
            aria-label="Menu Pengaturan"
            className="flex items-center gap-6 sm:gap-8 overflow-x-auto no-scrollbar"
          >
            {tabs.map(({ id, label, Icon }) => {
              const active = section === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelect(id)}
                  className={`relative py-4 inline-flex items-center gap-2 text-[11.5px] font-bold tracking-wider whitespace-nowrap transition-colors border-b-2 cursor-pointer ${
                    active
                      ? 'text-[#2cb1a6] border-[#2cb1a6]'
                      : 'text-slate-500 border-transparent hover:text-slate-800'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Section Content */}
      <div className={section === 'grafik' ? 'max-w-7xl mx-auto px-4 sm:px-6 py-6' : 'py-2'}>
        {section === 'grafik' && (
          <AdminActivityCharts
            letters={letters}
            requests={requests}
            visitCount={visitCount}
            dailyVisits={dailyVisits}
            loading={dataLoading}
          />
        )}

        {section === 'akun' && canAccessAkun && <AdminStaffView {...staffProps} />}

        {section === 'ttd' && canAccessTtd && <AdminTtdView {...ttdProps} />}

        {section === 'template' && canAccessTemplate && <AdminTemplatesView {...templateProps} />}
      </div>
    </div>
  );
}
