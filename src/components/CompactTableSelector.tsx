import React from 'react';
import { sounds } from '../utils/audio';
import { toHindi } from '../utils/format';

interface CompactTableSelectorProps {
  selectedTables: number[];
  onChange: (tables: number[]) => void;
  minTable?: 1 | 2;
  label?: string;
}

export const CompactTableSelector: React.FC<CompactTableSelectorProps> = ({
  selectedTables,
  onChange,
  minTable = 1,
  label = 'الجداول'
}) => {
  const allTables = Array.from({ length: 12 - minTable + 1 }, (_, i) => minTable + i);
  const basicTables = allTables.filter(n => n <= 5);
  const advancedTables = allTables.filter(n => n >= 6);

  const toggle = (n: number) => {
    sounds.playTap();
    if (selectedTables.includes(n)) {
      onChange(selectedTables.filter(x => x !== n));
    } else {
      onChange([...selectedTables, n].sort((a, b) => a - b));
    }
  };

  const applyPreset = (tables: number[]) => {
    sounds.playTap();
    onChange(tables);
  };

  const summaryText =
    selectedTables.length === 0
      ? 'تلقائي (٢–١٠)'
      : selectedTables.length === allTables.length
      ? 'الكل'
      : selectedTables.length === 1
      ? `جدول ${toHindi(selectedTables[0])}`
      : `${toHindi(selectedTables.length)} جداول`;

  return (
    <div className="bg-slate-950/60 px-3 py-2.5 rounded-xl border border-slate-800/90 space-y-2">
      {/* شريط علوي مختصر جداً: العنوان + أزرار اختصار سريعة */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-black text-amber-400">{label}:</span>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-800/90 text-slate-300 border border-slate-700/70">
            {summaryText}
          </span>
        </div>

        <div className="flex items-center gap-1 text-[10px] font-black">
          <button
            type="button"
            onClick={() => applyPreset(allTables)}
            className={`px-2 py-0.5 rounded-md border transition-colors cursor-pointer ${
              selectedTables.length === allTables.length
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            الكل
          </button>
          <button
            type="button"
            onClick={() => applyPreset(basicTables)}
            className="px-2 py-0.5 rounded-md bg-slate-900 text-cyan-300 border border-slate-800 hover:border-cyan-500/40 transition-colors cursor-pointer"
          >
            {toHindi(minTable)}–٥
          </button>
          <button
            type="button"
            onClick={() => applyPreset(advancedTables)}
            className="px-2 py-0.5 rounded-md bg-slate-900 text-emerald-300 border border-slate-800 hover:border-emerald-500/40 transition-colors cursor-pointer"
          >
            ٦–١٢
          </button>
          <button
            type="button"
            onClick={() => applyPreset([])}
            title="مسح التحديد لاختيار جدول واحد بسهولة"
            className="px-2 py-0.5 rounded-md bg-slate-900 text-rose-300 border border-slate-800 hover:border-rose-500/40 transition-colors cursor-pointer"
          >
            مسح
          </button>
        </div>
      </div>

      {/* أزرار صغيرة مرنة في صف مضغوط */}
      <div className="flex flex-wrap items-center gap-1">
        {allTables.map(n => {
          const active = selectedTables.includes(n);
          return (
            <button
              key={n}
              type="button"
              onClick={() => toggle(n)}
              className={`w-7 h-7 rounded-lg text-[11px] font-black font-mono border transition-all flex items-center justify-center cursor-pointer active:scale-95 ${
                active
                  ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-xs'
                  : 'bg-slate-900/90 text-slate-400 border-slate-800 hover:text-white hover:border-slate-600'
              }`}
            >
              {toHindi(n)}
            </button>
          );
        })}
      </div>
    </div>
  );
};
