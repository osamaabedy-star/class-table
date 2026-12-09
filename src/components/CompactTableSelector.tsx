import React, { useState } from 'react';
import { sounds } from '../utils/audio';
import { toHindi } from '../utils/format';

interface CompactTableSelectorProps {
  selectedTables: number[];
  onChange: (tables: number[]) => void;
  minTable?: 1 | 2;
  label?: string;
}

const isSameTables = (a: number[], b: number[]): boolean => {
  if (a.length !== b.length) return false;
  const sortedA = [...a].sort((x, y) => x - y);
  const sortedB = [...b].sort((x, y) => x - y);
  return sortedA.every((val, idx) => val === sortedB[idx]);
};

const isContiguous = (arr: number[]): boolean => {
  if (arr.length < 2) return false;
  const sorted = [...arr].sort((a, b) => a - b);
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] !== sorted[i - 1] + 1) return false;
  }
  return true;
};

export const CompactTableSelector: React.FC<CompactTableSelectorProps> = ({
  selectedTables,
  onChange,
  minTable = 1,
  label = 'الجداول'
}) => {
  const [pickMode, setPickMode] = useState<'single' | 'multi'>(
    selectedTables.length === 1 ? 'single' : 'multi'
  );

  const baseTables = Array.from({ length: 10 - minTable + 1 }, (_, i) => minTable + i);
  const optionalTables = [11, 12];
  const coreTables = [2, 3, 4, 5, 6, 7, 8, 9, 10];
  const easyTables = baseTables.filter(n => n <= 5);
  const hardCoreTables = [6, 7, 8, 9, 10];

  const handleModeSwitch = (mode: 'single' | 'multi') => {
    sounds.playTap();
    setPickMode(mode);
    if (mode === 'single' && selectedTables.length !== 1) {
      const preferred = selectedTables.find(n => n >= 2) ?? selectedTables[0] ?? 2;
      onChange([preferred]);
    }
  };

  const handleTableClick = (n: number) => {
    sounds.playTap();
    if (pickMode === 'single') {
      onChange([n]);
      return;
    }
    if (selectedTables.includes(n)) {
      onChange(selectedTables.filter(x => x !== n));
    } else {
      onChange([...selectedTables, n].sort((a, b) => a - b));
    }
  };

  const applyPreset = (tables: number[]) => {
    sounds.playTap();
    setPickMode('multi');
    onChange(tables);
  };

  const sortedSelected = [...selectedTables].sort((a, b) => a - b);
  const summaryText =
    sortedSelected.length === 0
      ? 'تلقائي (٢–١٠)'
      : sortedSelected.length === 1
      ? `جدول ${toHindi(sortedSelected[0])} فقط`
      : isSameTables(sortedSelected, [...baseTables, ...optionalTables])
      ? `الكل (${toHindi(minTable)}–١٢)`
      : isContiguous(sortedSelected)
      ? `من ${toHindi(sortedSelected[0])} إلى ${toHindi(sortedSelected[sortedSelected.length - 1])}`
      : sortedSelected.length <= 5
      ? sortedSelected.map(toHindi).join('، ')
      : `${toHindi(sortedSelected.length)} جداول`;

  const presets = [
    { id: 'core', label: '٢–١٠', tables: coreTables, tone: 'amber' as const },
    { id: 'easy', label: `${toHindi(minTable)}–٥`, tables: easyTables, tone: 'cyan' as const },
    { id: 'hardCore', label: '٦–١٠', tables: hardCoreTables, tone: 'emerald' as const },
    { id: 'allBase', label: `الكل (${toHindi(minTable)}–١٠)`, tables: baseTables, tone: 'indigo' as const }
  ];

  return (
    <div className="bg-slate-950/75 px-3 py-2 rounded-xl border border-slate-800/90 space-y-2">
      {/* الصف الأول: العنوان + الملخص + تبديل سريع (جدول واحد / متعدد) */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-black text-amber-400">{label}:</span>
          <span className="text-[11px] font-black px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30">
            {summaryText}
          </span>
        </div>

        {/* مفتاح التبديل السهل: جدول واحد بضغطة أو عدة جداول */}
        <div className="inline-flex bg-slate-900 p-0.5 rounded-lg border border-slate-800 text-[10px] font-black">
          <button
            type="button"
            onClick={() => handleModeSwitch('single')}
            className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
              pickMode === 'single'
                ? 'bg-amber-500 text-slate-950'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            جدول واحد
          </button>
          <button
            type="button"
            onClick={() => handleModeSwitch('multi')}
            className={`px-2 py-0.5 rounded-md transition-colors cursor-pointer ${
              pickMode === 'multi'
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            تحديد متعدد
          </button>
        </div>
      </div>

      {/* الصف الثاني: مجموعات جاهزة بضغطة واحدة */}
      <div className="flex flex-wrap items-center gap-1 text-[10px] font-black">
        <span className="text-[10px] font-bold text-slate-400 ml-1">اختصار:</span>
        {presets.map(p => {
          const active = isSameTables(sortedSelected, p.tables);
          const activeClass =
            p.tone === 'amber'
              ? 'bg-amber-500 text-slate-950 border-amber-300'
              : p.tone === 'cyan'
              ? 'bg-cyan-500 text-slate-950 border-cyan-300'
              : p.tone === 'emerald'
              ? 'bg-emerald-500 text-slate-950 border-emerald-300'
              : 'bg-indigo-500 text-white border-indigo-300';

          return (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.tables)}
              className={`px-2 py-1 rounded-lg border transition-all cursor-pointer ${
                active
                  ? activeClass
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-600 hover:text-white'
              }`}
            >
              {p.label}
            </button>
          );
        })}

        {pickMode === 'multi' && sortedSelected.length > 0 && (
          <button
            type="button"
            onClick={() => applyPreset([])}
            className="px-2 py-1 rounded-lg bg-slate-900 text-rose-300 border border-slate-800 hover:border-rose-500/40 transition-colors cursor-pointer mr-auto"
          >
            مسح
          </button>
        )}
      </div>

      {/* الصف الثالث: شبكة الجداول الأساسية حتى ١٠ */}
      <div className="grid grid-cols-5 gap-1.5">
        {baseTables.map(n => {
          const active = selectedTables.includes(n);
          return (
            <button
              key={n}
              type="button"
              onClick={() => handleTableClick(n)}
              className={`h-8 rounded-lg text-xs sm:text-sm font-black font-mono border transition-all flex items-center justify-center cursor-pointer active:scale-95 ${
                active
                  ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-sm'
                  : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:text-white hover:border-amber-400/50'
              }`}
            >
              {toHindi(n)}
            </button>
          );
        })}
      </div>

      {/* الصف الرابع: جداول ١١ و ١٢ اختيارية تماماً */}
      <div className="flex items-center justify-between gap-2 pt-0.5 border-t border-slate-800/70">
        <span className="text-[10px] font-bold text-slate-400 whitespace-nowrap">
          إضافة اختيارية:
        </span>
        <div className="grid grid-cols-2 gap-1.5 flex-1">
          {optionalTables.map(n => {
            const active = selectedTables.includes(n);
            return (
              <button
                key={n}
                type="button"
                onClick={() => handleTableClick(n)}
                className={`h-7 rounded-lg text-[11px] font-black border transition-all flex items-center justify-center gap-1 cursor-pointer active:scale-95 ${
                  active
                    ? 'bg-violet-500 text-white border-violet-300 shadow-sm'
                    : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:text-white hover:border-violet-400/50'
                }`}
              >
                <span>{active ? '✓' : '+'}</span>
                <span className="font-mono">جدول {toHindi(n)}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

