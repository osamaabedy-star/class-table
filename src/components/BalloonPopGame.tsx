/**
 * المرحلة ٣: لعبة تفجير البالونات السماوية لجدول الضرب والقسمة
 * تطفو البالونات الملونة نحو الأعلى وعلى الطالب اختيار البالون الحامل للناتج الصحيح!
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  CheckCircle2,
  Flame,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Settings,
  Star,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  XCircle
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { sounds } from '../utils/audio';
import { toHindi } from '../utils/format';
import {
  AddSubConfig,
  DEFAULT_ADD_SUB_CONFIG,
  GeneratedMathQuestion,
  MathTrack,
  MulDivOpMode,
  generateAddSubQuestions,
  generateMulDivQuestions
} from '../utils/mathQuestions';
import { MathTopicSetup } from './MathTopicSetup';

interface BalloonPopGameProps {
  onBack: () => void;
  backLabel?: string;
  stageNumber?: number;
  initialTrack?: MathTrack;
  onStageComplete?: (stars: number) => void;
  onNextStage?: () => void;
}

type FloatSpeed = 'slow' | 'medium' | 'fast';
type BalloonQuestion = GeneratedMathQuestion;

interface FloatingBalloon {
  id: string;
  value: number;
  isCorrect: boolean;
  x: number; // % horizontally (14..86)
  y: number; // % vertically (18..82)
  speedY: number;
  swayPhase: number;
  theme: 'amber' | 'rose' | 'emerald' | 'indigo' | 'cyan';
  state: 'floating' | 'popped' | 'wrong';
}

interface MistakeLog {
  question: string;
  correctAnswer: number;
}

const playBalloonPopSound = (enabled: boolean) => {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(680, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(160, ctx.currentTime + 0.11);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.13);
    setTimeout(() => ctx.close().catch(() => {}), 200);
  } catch {
    // ignore audio error
  }
};

interface PopBurst {
  id: string;
  x: number;
  y: number;
  isRight: boolean;
  label: string;
  color: string;
}

const BALLOON_SVG_PALETTE: Record<
  FloatingBalloon['theme'],
  { light: string; main: string; dark: string; text: string; burst: string }
> = {
  amber: { light: '#fde68a', main: '#f59e0b', dark: '#b45309', text: '#0f172a', burst: '#fbbf24' },
  rose: { light: '#fecdd3', main: '#f43f5e', dark: '#be123c', text: '#ffffff', burst: '#fb7185' },
  emerald: { light: '#a7f3d0', main: '#10b981', dark: '#047857', text: '#0f172a', burst: '#34d399' },
  indigo: { light: '#c7d2fe', main: '#6366f1', dark: '#3730a3', text: '#ffffff', burst: '#818cf8' },
  cyan: { light: '#a5f3fc', main: '#06b6d4', dark: '#0e7490', text: '#0f172a', burst: '#22d3ee' }
};

const ProBalloonSvg: React.FC<{
  balloon: FloatingBalloon;
}> = ({ balloon }) => {
  const pal = BALLOON_SVG_PALETTE[balloon.theme];
  const gradId = `bgrad-${balloon.theme}`;
  return (
    <div className="relative flex flex-col items-center group select-none">
      {/* هالة التصويب عند التحويم */}
      <div className="absolute -inset-2 rounded-full border-2 border-dashed border-white/60 opacity-0 group-hover:opacity-100 scale-95 group-hover:scale-105 transition-all pointer-events-none" />
      <svg
        width="84"
        height="116"
        viewBox="0 0 88 122"
        fill="none"
        className="drop-shadow-[0_10px_14px_rgba(0,0,0,0.5)] group-hover:scale-110 transition-transform duration-150"
      >
        <defs>
          <radialGradient id={gradId} cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor={pal.light} />
            <stop offset="48%" stopColor={pal.main} />
            <stop offset="100%" stopColor={pal.dark} />
          </radialGradient>
        </defs>

        {/* جسم البالون البيضاوي الحقيقي */}
        <path
          d="M44 4 C67 4 82 22 82 46 C82 70 62 86 44 92 C26 86 6 70 6 46 C6 22 21 4 44 4 Z"
          fill={`url(#${gradId})`}
          stroke="rgba(255,255,255,0.65)"
          strokeWidth="2"
        />

        {/* لمعة البالون العاكسة */}
        <ellipse
          cx="26"
          cy="28"
          rx="7"
          ry="14"
          transform="rotate(-22 26 28)"
          fill="rgba(255,255,255,0.42)"
        />
        <circle cx="20" cy="45" r="2.6" fill="rgba(255,255,255,0.35)" />

        {/* عقدة البالون */}
        <path
          d="M39 92 L49 92 L46 98 L42 98 Z"
          fill={pal.dark}
          stroke="rgba(255,255,255,0.5)"
          strokeWidth="1"
        />

        {/* خيط متموج انسيابي */}
        <path
          d="M44 98 Q38 106 45 113 Q50 118 42 122"
          stroke="rgba(226,232,240,0.75)"
          strokeWidth="1.6"
          strokeLinecap="round"
          fill="none"
        />

        {/* الرقم الواضح داخل البالون */}
        <text
          x="44"
          y="55"
          textAnchor="middle"
          fill={pal.text}
          fontSize={balloon.value >= 1000 ? 17 : balloon.value >= 100 ? 20 : 24}
          fontWeight="900"
          fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        >
          {toHindi(balloon.value)}
        </text>
      </svg>
    </div>
  );
};

export const BalloonPopGame: React.FC<BalloonPopGameProps> = ({
  onBack,
  backLabel = 'خريطة المراحل',
  stageNumber = 3,
  initialTrack = 'mul_div',
  onStageComplete,
  onNextStage
}) => {
  const [phase, setPhase] = useState<'setup' | 'playing' | 'finished'>('setup');
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    sounds.playTap();
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // ignore if fullscreen blocked in iframe
    }
  };
  const [studentName, setStudentName] = useState<string>('نجم السماء');
  const [mathTrack, setMathTrack] = useState<MathTrack>(initialTrack);
  const [selectedTables, setSelectedTables] = useState<number[]>([2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const [opMode, setOpMode] = useState<MulDivOpMode>('multi');
  const [addSubConfig, setAddSubConfig] = useState<AddSubConfig>(DEFAULT_ADD_SUB_CONFIG);
  const [questionCount, setQuestionCount] = useState<number>(12);
  const [floatSpeed, setFloatSpeed] = useState<FloatSpeed>('medium');

  const [questions, setQuestions] = useState<BalloonQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [balloons, setBalloons] = useState<FloatingBalloon[]>([]);
  const [score, setScore] = useState<number>(0);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [wrongCount, setWrongCount] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong'; text: string } | null>(null);
  const [mistakes, setMistakes] = useState<MistakeLog[]>([]);
  const [bursts, setBursts] = useState<PopBurst[]>([]);

  const lockedRef = useRef<boolean>(false);
  const startedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    sounds.enabled = soundOn;
  }, [soundOn]);

  const buildQuestions = useCallback(
    (count: number): BalloonQuestion[] => {
      if (mathTrack === 'add_sub') {
        return generateAddSubQuestions(addSubConfig, count, 5);
      }
      return generateMulDivQuestions(selectedTables, opMode, count, 5, 12);
    },
    [mathTrack, addSubConfig, selectedTables, opMode]
  );

  const spawnBalloons = useCallback(
    (q: BalloonQuestion, idx: number) => {
      const themes: FloatingBalloon['theme'][] = ['amber', 'rose', 'emerald', 'indigo', 'cyan'];
      const baseRise = floatSpeed === 'slow' ? 7 : floatSpeed === 'medium' ? 12 : 18;
      const slots = [14, 32, 50, 68, 86];

      setBalloons(
        q.options.map((val, i) => ({
          id: `balloon-${idx}-${i}`,
          value: val,
          isCorrect: val === q.answer,
          x: slots[i] + (Math.random() * 4 - 2),
          y: 42 + Math.random() * 38,
          speedY: baseRise + Math.random() * 6,
          swayPhase: Math.random() * Math.PI * 2,
          theme: themes[i % themes.length],
          state: 'floating'
        }))
      );
    },
    [floatSpeed]
  );

  const startGame = () => {
    sounds.playTap();
    const safeCount = Math.max(5, Math.min(40, questionCount || 12));
    const list = buildQuestions(safeCount);
    setQuestions(list);
    setCurrentIndex(0);
    setScore(0);
    setCorrectCount(0);
    setWrongCount(0);
    setStreak(0);
    setElapsedSec(0);
    setFeedback(null);
    setMistakes([]);
    lockedRef.current = false;
    startedAtRef.current = Date.now();
    if (list[0]) spawnBalloons(list[0], 0);
    setPhase('playing');
  };

  useEffect(() => {
    if (phase !== 'playing') return;
    let last = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.08, Math.max(0.001, (now - last) / 1000));
      last = now;
      setElapsedSec(Math.floor((Date.now() - startedAtRef.current) / 1000));

      setBalloons(prev =>
        prev.map(b => {
          if (b.state === 'popped') return b;
          let nextY = b.y - b.speedY * dt;
          if (nextY < 4) nextY = 92; // خروج تدريجي سلس من الأعلى وعودة ناعمة من الأسفل
          return {
            ...b,
            y: nextY,
            swayPhase: b.swayPhase + dt * 2.2
          };
        })
      );

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const finishGame = useCallback(
    (finalCorrect: number, totalQ: number) => {
      setPhase('finished');
      sounds.playFanfare();
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.55 } });
      if (onStageComplete) {
        const ratio = totalQ > 0 ? finalCorrect / totalQ : 0;
        const stars = ratio >= 0.85 ? 3 : ratio >= 0.6 ? 2 : 1;
        onStageComplete(stars);
      }
    },
    [onStageComplete]
  );

  const handlePopBalloon = (balloon: FloatingBalloon) => {
    if (phase !== 'playing' || lockedRef.current) return;
    const currentQ = questions[currentIndex];
    if (!currentQ) return;

    lockedRef.current = true;
    const isRight = balloon.isCorrect;

    setBalloons(prev =>
      prev.map(b =>
        b.id === balloon.id ? { ...b, state: isRight ? 'popped' : 'wrong' } : b
      )
    );

    const burstId = `${balloon.id}-${Date.now()}`;
    const burstColor = BALLOON_SVG_PALETTE[balloon.theme].burst;
    let nextCorrect = correctCount;

    if (isRight) {
      nextCorrect = correctCount + 1;
      const newStreak = streak + 1;
      const isGolden = newStreak >= 3;
      const bonus = isGolden ? 20 : 10;
      setScore(prev => prev + bonus);
      setCorrectCount(nextCorrect);
      setStreak(newStreak);
      setBursts(prev => [
        ...prev,
        {
          id: burstId,
          x: balloon.x,
          y: balloon.y,
          isRight: true,
          label: isGolden ? `+${toHindi(bonus)} ✨` : `+${toHindi(bonus)} 🎈`,
          color: isGolden ? '#fde047' : burstColor
        }
      ]);
      setFeedback({
        type: 'correct',
        text: isGolden ? `بالون ذهبي مضاعف! تتابع ×${toHindi(newStreak)} ✨` : 'بالون صحيح! 🎉'
      });
      sounds.playCorrect();
      playBalloonPopSound(soundOn);
    } else {
      setWrongCount(prev => prev + 1);
      setStreak(0);
      setMistakes(prev => [...prev, { question: currentQ.text, correctAnswer: currentQ.answer }]);
      setBursts(prev => [
        ...prev,
        {
          id: burstId,
          x: balloon.x,
          y: balloon.y,
          isRight: false,
          label: '✕ خطأ',
          color: '#f43f5e'
        }
      ]);
      setFeedback({
        type: 'wrong',
        text: `بالون خاطئ! الإجابة: ${currentQ.text} = ${toHindi(currentQ.answer)}`
      });
      sounds.playWrong();
    }

    setTimeout(() => {
      setBursts(prev => prev.filter(item => item.id !== burstId));
    }, 620);

    setTimeout(() => {
      const nextIdx = currentIndex + 1;
      if (nextIdx < questions.length) {
        setCurrentIndex(nextIdx);
        setFeedback(null);
        spawnBalloons(questions[nextIdx], nextIdx);
        lockedRef.current = false;
      } else {
        finishGame(nextCorrect, questions.length);
      }
    }, isRight ? 420 : 950);
  };

  const currentQ = questions[currentIndex];
  const accuracy = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
  const earnedStars = accuracy >= 85 ? 3 : accuracy >= 60 ? 2 : 1;

  return (
    <div
      className={`${
        phase === 'playing' ? 'h-dvh max-h-dvh overflow-hidden' : 'min-h-screen'
      } bg-slate-950 text-white font-sans flex flex-col justify-between dir-rtl`}
    >
      <header className="border-b border-slate-800 bg-slate-950/90 backdrop-blur-md py-1 px-3 md:px-5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sounds.playTap();
              onBack();
            }}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>{backLabel}</span>
          </button>
          <h2 className="text-xs sm:text-sm font-black text-white font-['El_Messiri',serif] whitespace-nowrap">
            المرحلة {toHindi(stageNumber)}: 🎈 تفجير البالونات
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {phase === 'playing' && (
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                setPhase('setup');
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Settings className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">الإعدادات</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-cyan-400" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setSoundOn(!soundOn)}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5 text-amber-400" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      <main
        className={`flex-1 min-h-0 flex flex-col items-center mx-auto w-full ${
          phase === 'playing'
            ? 'justify-stretch p-2 sm:p-3 max-w-6xl'
            : 'justify-center p-3 sm:p-5 max-w-5xl my-auto'
        }`}
      >
        {phase === 'setup' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-2xl bg-slate-900/95 border border-slate-800 p-4 sm:p-5 rounded-3xl shadow-2xl space-y-3.5"
          >
            <div className="text-center space-y-1 pb-2 border-b border-slate-800">
              <span className="text-[11px] font-black text-rose-400 block">
                المرحلة الثالثة · البالونات السماوية
              </span>
              <h1 className="text-lg sm:text-xl font-black text-white font-['El_Messiri',serif]">
                🎈 إعداد لعبة تفجير البالونات
              </h1>
            </div>

            <div className="bg-slate-950/70 px-3 py-2 rounded-xl border border-slate-800 flex items-center gap-2">
              <label className="text-[11px] font-black text-amber-400 whitespace-nowrap shrink-0">الاسم:</label>
              <input
                type="text"
                value={studentName}
                onChange={e => setStudentName(e.target.value)}
                placeholder="الاسم..."
                className="flex-1 min-w-0 bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs font-bold text-white outline-none focus:border-amber-400"
              />
            </div>

            <MathTopicSetup
              mathTrack={mathTrack}
              onChangeTrack={setMathTrack}
              mulDivOp={opMode}
              onChangeMulDivOp={setOpMode}
              selectedTables={selectedTables}
              onChangeTables={setSelectedTables}
              addSubConfig={addSubConfig}
              onChangeAddSubConfig={setAddSubConfig}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
                <span className="text-[11px] font-black text-amber-400 block">
                  عدد الأسئلة ({toHindi(questionCount)}):
                </span>
                <div className="grid grid-cols-4 gap-1">
                  {[8, 12, 16, 20].map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        sounds.playTap();
                        setQuestionCount(c);
                      }}
                      className={`py-1.5 rounded-lg text-xs font-black font-mono border cursor-pointer ${
                        questionCount === c
                          ? 'bg-amber-500 text-slate-950 border-amber-400'
                          : 'bg-slate-900 text-slate-400 border-slate-800'
                      }`}
                    >
                      {toHindi(c)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
                <span className="text-[11px] font-black text-amber-400 block">سرعة الصعود:</span>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { id: 'slow', label: 'بطيئة' },
                    { id: 'medium', label: 'متوسطة' },
                    { id: 'fast', label: 'سريعة' }
                  ].map(sp => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => {
                        sounds.playTap();
                        setFloatSpeed(sp.id as FloatSpeed);
                      }}
                      className={`py-1.5 rounded-lg text-xs font-black border cursor-pointer ${
                        floatSpeed === sp.id
                          ? 'bg-indigo-600 text-white border-indigo-400'
                          : 'bg-slate-900 text-slate-400 border-slate-800'
                      }`}
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-rose-500 via-amber-500 to-amber-400 hover:from-rose-400 hover:to-amber-300 text-slate-950 font-black text-sm sm:text-base shadow-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>ابدأ تفجير البالونات 🎈</span>
            </button>
          </motion.div>
        )}

        {phase === 'playing' && currentQ && (
          <div className="w-full flex-1 min-h-0 flex flex-col gap-2">
            {/* شريط المعلومات */}
            <div className="bg-slate-900/95 border border-slate-800 rounded-2xl px-4 py-1.5 flex flex-wrap items-center justify-between gap-3 shadow-lg shrink-0">
              <div className="flex items-center gap-3 text-xs font-black">
                <span className="bg-rose-500/20 text-rose-300 border border-rose-500/30 px-2.5 py-1 rounded-xl font-mono">
                  السؤال {toHindi(currentIndex + 1)} / {toHindi(questions.length)}
                </span>
                <span className="text-amber-400 font-mono flex items-center gap-1">
                  <Trophy className="w-4 h-4" />
                  <span>{toHindi(score)} نقطة</span>
                </span>
                {streak > 1 && (
                  <span className="text-orange-400 flex items-center gap-1">
                    <Flame className="w-4 h-4 fill-current" />
                    <span>تتابع ×{toHindi(streak)}</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs font-mono font-bold text-slate-300">
                <Timer className="w-4 h-4 text-sky-400" />
                <span>{toHindi(elapsedSec)} ث</span>
              </div>
            </div>

            {/* لوحة السؤال المضغوطة الواضحة */}
            <div className="bg-slate-900 border-2 border-amber-500/40 rounded-2xl py-1.5 px-4 text-center shadow-xl flex flex-wrap items-center justify-center gap-2.5 shrink-0">
              <span className="text-xs font-bold text-slate-400">فجّر البالون الذي يحمل ناتج:</span>
              <div dir="ltr" className="text-2xl sm:text-3xl font-black font-mono text-white tracking-wider flex items-center justify-center gap-2">
                <span>{toHindi(currentQ.a)}</span>
                <span className="text-amber-400">{currentQ.op}</span>
                <span>{toHindi(currentQ.b)}</span>
                <span className="text-slate-500">=</span>
                <span className="text-rose-400">؟</span>
              </div>
            </div>

            {/* ساحة السماء الاحترافية مع النجوم والغيوم المتحركة والجبال */}
            <div
              dir="ltr"
              className="relative w-full flex-1 min-h-[260px] rounded-3xl overflow-hidden border-2 border-indigo-500/40 shadow-2xl bg-gradient-to-b from-slate-950 via-indigo-950 to-sky-900 select-none"
            >
              {/* نجوم السماء المتلألئة */}
              <div
                className="absolute inset-0 opacity-45 pointer-events-none"
                style={{
                  backgroundImage:
                    'radial-gradient(1.5px 1.5px at 14% 18%, #ffffff, transparent), radial-gradient(1.5px 1.5px at 38% 12%, #fde68a, transparent), radial-gradient(2px 2px at 64% 22%, #ffffff, transparent), radial-gradient(1.5px 1.5px at 85% 14%, #bae6fd, transparent), radial-gradient(1.5px 1.5px at 26% 36%, #ffffff, transparent)',
                  backgroundSize: '360px 260px'
                }}
              />

              {/* هالة ضوئية دافئة */}
              <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-72 h-32 bg-amber-300/10 blur-3xl rounded-full pointer-events-none" />

              {/* غيوم عائمة متعددة الطبقات */}
              <motion.svg
                animate={{ x: [-15, 25, -15] }}
                transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
                viewBox="0 0 180 60"
                className="absolute top-6 left-8 w-36 text-white/15 pointer-events-none"
              >
                <path d="M20 48 Q12 32 32 28 Q42 8 68 18 Q94 6 112 24 Q138 22 146 42 Q156 50 138 52 L28 52 Z" fill="currentColor" />
              </motion.svg>
              <motion.svg
                animate={{ x: [18, -22, 18] }}
                transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
                viewBox="0 0 180 60"
                className="absolute top-20 right-10 w-44 text-white/10 pointer-events-none"
              >
                <path d="M20 48 Q12 32 32 28 Q42 8 68 18 Q94 6 112 24 Q138 22 146 42 Q156 50 138 52 L28 52 Z" fill="currentColor" />
              </motion.svg>

              {/* أفق الجبال البعيدة في أسفل السماء */}
              <svg
                viewBox="0 0 1200 110"
                preserveAspectRatio="none"
                className="absolute bottom-0 inset-x-0 w-full h-16 text-slate-950/75 pointer-events-none"
              >
                <path
                  d="M0 110 L0 70 L160 32 L340 78 L520 26 L700 72 L890 34 L1060 76 L1200 45 L1200 110 Z"
                  fill="currentColor"
                />
              </svg>

              {/* البالونات SVG الاحترافية مع تلاشي سلس عند الحواف */}
              {balloons.map(b => {
                const swayX = Math.sin(b.swayPhase) * 2.2;
                const edgeOpacity =
                  b.y < 14
                    ? Math.max(0, (b.y - 4) / 10)
                    : b.y > 82
                    ? Math.max(0, (92 - b.y) / 10)
                    : 1;
                return (
                  <motion.button
                    key={b.id}
                    type="button"
                    onClick={() => handlePopBalloon(b)}
                    animate={
                      b.state === 'popped'
                        ? { scale: [1, 1.45, 0], opacity: [1, 1, 0] }
                        : b.state === 'wrong'
                        ? { x: [0, -8, 8, -5, 5, 0] }
                        : {}
                    }
                    transition={{ duration: 0.28 }}
                    style={{
                      left: `${b.x + swayX}%`,
                      top: `${b.y}%`,
                      opacity: b.state === 'popped' ? undefined : edgeOpacity
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer focus:outline-none z-20"
                  >
                    <ProBalloonSvg balloon={b} />
                  </motion.button>
                );
              })}

              {/* انفجار قصاصات البالون الملونة والنقاط الطائرة */}
              <AnimatePresence>
                {bursts.map(burst => (
                  <motion.div
                    key={burst.id}
                    initial={{ opacity: 1, scale: 0.5, y: 0 }}
                    animate={{ opacity: 0, scale: 1.45, y: -36 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.58 }}
                    style={{ left: `${burst.x}%`, top: `${burst.y}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none z-30 flex items-center justify-center"
                  >
                    {burst.isRight && (
                      <>
                        <div
                          className="absolute w-16 h-16 rounded-full border-4 animate-ping opacity-75"
                          style={{ borderColor: burst.color }}
                        />
                        {[0, 60, 120, 180, 240, 300].map(deg => (
                          <motion.span
                            key={deg}
                            initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                            animate={{
                              x: Math.cos((deg * Math.PI) / 180) * 34,
                              y: Math.sin((deg * Math.PI) / 180) * 34,
                              scale: 0.2,
                              opacity: 0
                            }}
                            transition={{ duration: 0.48, ease: 'easeOut' }}
                            style={{ backgroundColor: burst.color }}
                            className="absolute w-2.5 h-2.5 rounded-full"
                          />
                        ))}
                      </>
                    )}
                    <div
                      className={`px-3 py-1 rounded-xl font-mono font-black text-base shadow-xl border ${
                        burst.isRight
                          ? 'bg-emerald-400 text-slate-950 border-white'
                          : 'bg-rose-600 text-white border-rose-200'
                      }`}
                    >
                      {burst.label}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              <AnimatePresence>
                {feedback && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    dir="rtl"
                    className={`absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-xl text-xs font-black border shadow-xl flex items-center gap-1.5 z-40 ${
                      feedback.type === 'correct'
                        ? 'bg-emerald-500 text-slate-950 border-emerald-200'
                        : 'bg-rose-600 text-white border-rose-300'
                    }`}
                  >
                    {feedback.type === 'correct' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{feedback.text}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        )}

        {phase === 'finished' && (
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-2xl bg-slate-900/95 border border-slate-800 p-6 rounded-3xl shadow-2xl space-y-5 text-center"
          >
            <div className="flex justify-center gap-2">
              {[1, 2, 3].map(s => (
                <Star
                  key={s}
                  className={`w-10 h-10 ${
                    s <= earnedStars ? 'text-amber-400 fill-amber-400' : 'text-slate-700'
                  }`}
                />
              ))}
            </div>
            <div>
              <h2 className="text-2xl font-black text-white font-['El_Messiri',serif]">
                رائع يا {studentName}! 🎈
              </h2>
              <p className="text-xs text-slate-400 font-bold mt-1">
                تم اجتياز مرحلة تفجير البالونات بنجاح
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center font-mono">
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3">
                <span className="text-[11px] text-slate-400 font-sans block">النقاط</span>
                <span className="text-xl font-black text-amber-400">{toHindi(score)}</span>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3">
                <span className="text-[11px] text-slate-400 font-sans block">الدقة</span>
                <span className="text-xl font-black text-emerald-400">{toHindi(accuracy)}٪</span>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-3">
                <span className="text-[11px] text-slate-400 font-sans block">الصحيحة / الخطأ</span>
                <span className="text-base font-black text-white">
                  {toHindi(correctCount)} / {toHindi(wrongCount)}
                </span>
              </div>
            </div>

            {mistakes.length > 0 && (
              <div className="bg-slate-950/80 border border-rose-500/30 rounded-2xl p-3 text-right space-y-2">
                <span className="text-xs font-black text-rose-300 block">مسائل للمراجعة:</span>
                <div className="flex flex-wrap gap-1.5">
                  {mistakes.slice(0, 8).map((m, i) => (
                    <span
                      key={i}
                      className="px-2 py-1 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs font-mono font-bold"
                    >
                      {m.question} ← <span className="text-emerald-400">{toHindi(m.correctAnswer)}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={startGame}
                className="flex-1 min-w-[160px] py-3 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>إعادة المرحلة</span>
              </button>
              {onNextStage && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playTap();
                    onNextStage();
                  }}
                  className="px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm cursor-pointer"
                >
                  المرحلة التالية ⏭️
                </button>
              )}
              <button
                type="button"
                onClick={onBack}
                className="px-5 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm cursor-pointer"
              >
                {backLabel}
              </button>
            </div>
          </motion.div>
        )}
      </main>

      <footer className="py-2 text-center border-t border-slate-900 bg-slate-950/60">
        <span className="text-[11px] text-slate-300 font-bold">
          <span className="text-amber-400 font-black">مدارس رياض الإبداع</span>
          <span className="mx-2 text-slate-600">•</span>
          <span>أ/ أسامة إبراهيم</span>
        </span>
      </footer>
    </div>
  );
};
