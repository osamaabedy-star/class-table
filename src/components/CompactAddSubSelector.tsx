import React from 'react';
import { sounds } from '../utils/audio';
import { toHindi } from '../utils/format';
import { AddSubConfig, RegroupMode } from '../utils/mathQuestions';

interface CompactAddSubSelectorProps {
  config: AddSubConfig;
  onChange: (next: AddSubConfig) => void;
}

const PRESETS: Array<{
  label: string;
  d1: 1 | 2 | 3;
  d2: 1 | 2 | 3;
}> = [
  { label: 'رقم من رقم', d1: 1, d2: 1 },
  { label: 'رقمين من رقم', d1: 2, d2: 1 },
  { label: 'رقمين من رقمين', d1: 2, d2: 2 },
  { label: '٣ أرقام من رقمين', d1: 3, d2: 2 },
  { label: '٣ أرقام من ٣ أرقام', d1: 3, d2: 3 }
];

function getSampleText(config: AddSubConfig): string {
  const op = config.opMode === 'sub' ? '−' : '+';
  const samplesAdd: Record<string, string> = {
    '1-1': `${toHindi(5)} ${op} ${toHindi(3)}`,
    '2-1': `${toHindi(24)} ${op} ${toHindi(5)}`,
    '1-2': `${toHindi(5)} + ${toHindi(24)}`,
    '2-2': `${toHindi(46)} ${op} ${toHindi(23)}`,
    '3-1': `${toHindi(135)} ${op} ${toHindi(4)}`,
    '1-3': `${toHindi(4)} + ${toHindi(135)}`,
    '3-2': `${toHindi(245)} ${op} ${toHindi(32)}`,
    '2-3': `${toHindi(32)} + ${toHindi(245)}`,
    '3-3': `${toHindi(345)} ${op} ${toHindi(123)}`
  };
  return samplesAdd[`${config.firstDigits}-${config.secondDigits}`] || `${toHindi(34)} ${op} ${toHindi(21)}`;
}

export const CompactAddSubSelector: React.FC<CompactAddSubSelectorProps> = ({
  config,
  onChange
}) => {
  const setDigits = (d1: 1 | 2 | 3, d2: 1 | 2 | 3) => {
    sounds.playTap();
    onChange({ ...config, firstDigits: d1, secondDigits: d2 });
  };

  const setRegroup = (regroup: RegroupMode) => {
    sounds.playTap();
    onChange({ ...config, regroup });
  };

  const digitOptions: Array<{ value: 1 | 2 | 3; label: string }> = [
    { value: 1, label: 'رقم' },
    { value: 2, label: 'رقمين' },
    { value: 3, label: '٣ أرقام' }
  ];

  return (
    <div className="bg-slate-950/65 px-2.5 py-1.5 rounded-xl border border-emerald-500/30 space-y-1.5">
      {/* صف علوي: العنوان + معاينة سريعة لشكل المسألة */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-[11px] font-black text-emerald-400">
          عدد الخانات (الأرقام):
        </span>
        <span
          dir="ltr"
          className="text-[11px] font-black font-mono px-2 py-0.5 rounded-lg bg-slate-900 text-amber-300 border border-slate-700/80"
        >
          {getSampleText(config)}
        </span>
      </div>

      {/* أزرار جاهزة بضغطة واحدة */}
      <div className="flex flex-wrap gap-1">
        {PRESETS.map(p => {
          const active = config.firstDigits === p.d1 && config.secondDigits === p.d2;
          return (
            <button
              key={p.label}
              type="button"
              onClick={() => setDigits(p.d1, p.d2)}
              className={`px-2 py-1 rounded-lg text-[10px] font-black border transition-all cursor-pointer whitespace-nowrap active:scale-95 ${
                active
                  ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow-sm'
                  : 'bg-slate-900/90 text-slate-300 border-slate-800 hover:text-white hover:border-slate-600'
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* تخصيص مرن لكل عدد + التحكم بالحمل والاستلاف */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 pt-1 border-t border-slate-800/80">
        <div className="bg-slate-900/70 px-2.5 py-1.5 rounded-lg border border-slate-800/80 flex items-center justify-between gap-1.5">
          <span className="text-[10px] font-black text-slate-400 whitespace-nowrap">الأول:</span>
          <div className="grid grid-cols-3 gap-1 flex-1">
            {digitOptions.map(opt => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDigits(opt.value, config.secondDigits)}
                className={`py-1 rounded-md text-[10px] font-black cursor-pointer transition-colors ${
                  config.firstDigits === opt.value
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-slate-900/70 px-2.5 py-1.5 rounded-lg border border-slate-800/80 flex items-center justify-between gap-1.5">
          <span className="text-[10px] font-black text-slate-400 whitespace-nowrap">الثاني:</span>
          <div className="grid grid-cols-3 gap-1 flex-1">
            {digitOptions.map(opt => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setDigits(config.firstDigits, opt.value)}
                className={`py-1 rounded-md text-[10px] font-black cursor-pointer transition-colors ${
                  config.secondDigits === opt.value
                    ? 'bg-cyan-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-slate-900/70 px-2.5 py-1.5 rounded-lg border border-slate-800/80 flex items-center justify-between gap-1.5">
          <span className="text-[10px] font-black text-slate-400 whitespace-nowrap">المستوى:</span>
          <div className="grid grid-cols-3 gap-1 flex-1">
            {[
              { id: 'all', label: 'متنوع' },
              { id: 'no_regroup', label: 'سهل' },
              { id: 'with_regroup', label: 'بالحمل' }
            ].map(r => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRegroup(r.id as RegroupMode)}
                className={`py-1 rounded-md text-[10px] font-black cursor-pointer transition-colors whitespace-nowrap ${
                  config.regroup === r.id
                    ? 'bg-violet-500 text-white'
                    : 'bg-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
