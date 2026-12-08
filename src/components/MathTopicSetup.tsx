import React from 'react';
import { sounds } from '../utils/audio';
import {
  AddSubConfig,
  AddSubOpMode,
  MathTrack,
  MulDivOpMode
} from '../utils/mathQuestions';
import { CompactTableSelector } from './CompactTableSelector';
import { CompactAddSubSelector } from './CompactAddSubSelector';

interface MathTopicSetupProps {
  mathTrack: MathTrack;
  onChangeTrack: (track: MathTrack) => void;
  mulDivOp: MulDivOpMode;
  onChangeMulDivOp: (op: MulDivOpMode) => void;
  selectedTables: number[];
  onChangeTables: (tables: number[]) => void;
  addSubConfig: AddSubConfig;
  onChangeAddSubConfig: (cfg: AddSubConfig) => void;
  accentColor?: 'amber' | 'cyan' | 'rose' | 'emerald' | 'lime' | 'orange' | 'violet';
}

export const MathTopicSetup: React.FC<MathTopicSetupProps> = ({
  mathTrack,
  onChangeTrack,
  mulDivOp,
  onChangeMulDivOp,
  selectedTables,
  onChangeTables,
  addSubConfig,
  onChangeAddSubConfig
}) => {
  return (
    <div className="space-y-2.5">
      {/* شريط التبديل السريع بين القسمين + اختيار العملية */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="bg-slate-950/70 px-2.5 py-1.5 rounded-xl border border-slate-800 flex items-center justify-between gap-2">
          <span className="text-[11px] font-black text-slate-300 shrink-0">القسم:</span>
          <div className="grid grid-cols-2 gap-1 flex-1">
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                onChangeTrack('mul_div');
              }}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-black border transition-colors cursor-pointer whitespace-nowrap ${
                mathTrack === 'mul_div'
                  ? 'bg-amber-500 text-slate-950 border-amber-400'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
              }`}
            >
              الضرب والقسمة
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                onChangeTrack('add_sub');
              }}
              className={`py-1.5 px-2 rounded-lg text-[11px] font-black border transition-colors cursor-pointer whitespace-nowrap ${
                mathTrack === 'add_sub'
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
              }`}
            >
              الجمع والطرح
            </button>
          </div>
        </div>

        <div className="bg-slate-950/70 px-2.5 py-1.5 rounded-xl border border-slate-800 flex items-center justify-between gap-2">
          <span className="text-[11px] font-black text-amber-400 shrink-0">النوع:</span>
          {mathTrack === 'mul_div' ? (
            <div className="grid grid-cols-3 gap-1 flex-1">
              {[
                { id: 'multi', label: 'ضرب ×' },
                { id: 'divi', label: 'قسمة ÷' },
                { id: 'mixed', label: 'مختلط' }
              ].map(m => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    sounds.playTap();
                    onChangeMulDivOp(m.id as MulDivOpMode);
                  }}
                  className={`py-1.5 rounded-lg text-[11px] font-black border transition-colors cursor-pointer whitespace-nowrap ${
                    mulDivOp === m.id
                      ? 'bg-indigo-600 text-white border-indigo-400'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1 flex-1">
              {[
                { id: 'add', label: 'جمع +' },
                { id: 'sub', label: 'طرح −' },
                { id: 'add_sub', label: 'مختلط' }
              ].map(m => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    sounds.playTap();
                    onChangeAddSubConfig({
                      ...addSubConfig,
                      opMode: m.id as AddSubOpMode
                    });
                  }}
                  className={`py-1.5 rounded-lg text-[11px] font-black border transition-colors cursor-pointer whitespace-nowrap ${
                    addSubConfig.opMode === m.id
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* محدد الجداول للضرب والقسمة أو محدد الخانات للجمع والطرح */}
      {mathTrack === 'mul_div' ? (
        <CompactTableSelector
          selectedTables={selectedTables}
          onChange={onChangeTables}
          minTable={1}
          label="الجداول"
        />
      ) : (
        <CompactAddSubSelector
          config={addSubConfig}
          onChange={onChangeAddSubConfig}
        />
      )}
    </div>
  );
};
