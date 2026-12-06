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

interface BalloonPopGameProps {
  onBack: () => void;
  backLabel?: string;
  stageNumber?: number;
  onStageComplete?: (stars: number) => void;
  onNextStage?: () => void;
}

type OpMode = 'multi' | 'divi' | 'mixed';
type FloatSpeed = 'slow' | 'medium' | 'fast';

interface BalloonQuestion {
  a: number;
  b: number;
  op: '×' | '÷';
  answer: number;
  text: string;
  options: number[];
}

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

export const BalloonPopGame: React.FC<BalloonPopGameProps> = ({
  onBack,
  backLabel = 'خريطة المراحل',
  stageNumber = 3,
  onStageComplete,
  onNextStage
}) => {
  const [phase, setPhase] = useState<'setup' | 'playing' | 'finished'>('setup');
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [studentName, setStudentName] = useState<string>('نجم السماء');
  const [selectedTables, setSelectedTables] = useState<number[]>([2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const [opMode, setOpMode] = useState<OpMode>('mixed');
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

  const lockedRef = useRef<boolean>(false);
  const startedAtRef = useRef<number>(Date.now());

  useEffect(() => {
    sounds.enabled = soundOn;
  }, [soundOn]);

  const toggleTable = (n: number) => {
    sounds.playTap();
    setSelectedTables(prev => {
      if (prev.includes(n)) return prev.length <= 1 ? prev : prev.filter(x => x !== n);
      return [...prev, n].sort((a, b) => a - b);
    });
  };

  const buildQuestions = useCallback(
    (count: number): BalloonQuestion[] => {
      const valid = selectedTables.length > 0 ? selectedTables : [2, 3, 4, 5, 6, 7, 8, 9, 10];
      const pool: Array<{ a: number; b: number; op: '×' | '÷'; answer: number }> = [];

      for (const table of valid) {
        for (let f = 1; f <= 12; f++) {
          if (opMode === 'multi' || opMode === 'mixed') {
            pool.push({ a: table, b: f, op: '×', answer: table * f });
          }
          if (opMode === 'divi' || opMode === 'mixed') {
            pool.push({ a: table * f, b: table, op: '÷', answer: f });
          }
        }
      }

      const shuffle = <T,>(arr: T[]): T[] => {
        const copy = [...arr];
        for (let i = copy.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
      };

      const chosen: Array<{ a: number; b: number; op: '×' | '÷'; answer: number }> = [];
      while (chosen.length < count) {
        for (const item of shuffle(pool)) {
          chosen.push(item);
          if (chosen.length >= count) break;
        }
      }

      return chosen.map(item => {
        const opts = new Set<number>([item.answer]);
        const candidates = [
          item.answer + 1,
          item.answer - 1,
          item.answer + 2,
          item.answer - 2,
          item.op === '×' ? item.answer + item.a : item.b + 1,
          item.op === '×' ? item.answer - item.a : item.b - 1,
          item.answer + 4,
          item.answer + 5
        ].filter(x => x > 0 && x !== item.answer);
        candidates.sort(() => Math.random() - 0.5);
        for (const c of candidates) {
          opts.add(c);
          if (opts.size >= 5) break;
        }
        let fb = 1;
        while (opts.size < 5) {
          if (fb !== item.answer) opts.add(fb);
          fb++;
        }

        return {
          a: item.a,
          b: item.b,
          op: item.op,
          answer: item.answer,
          text: `${toHindi(item.a)} ${item.op} ${toHindi(item.b)}`,
          options: Array.from(opts).sort(() => Math.random() - 0.5)
        };
      });
    },
    [selectedTables, opMode]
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
          if (nextY < 10) nextY = 82; // تعود للارتفاع بسلاسة إذا وصلت الأعلى حتى لا تضيع الفرصة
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

    let nextCorrect = correctCount;
    if (isRight) {
      nextCorrect = correctCount + 1;
      const newStreak = streak + 1;
      setScore(prev => prev + (newStreak >= 3 ? 15 : 10));
      setCorrectCount(nextCorrect);
      setStreak(newStreak);
      setFeedback({
        type: 'correct',
        text: newStreak >= 3 ? `ممتاز! تفجير متسلسل ×${toHindi(newStreak)} 🎈` : 'بالون صحيح! 🎉'
      });
      sounds.playCorrect();
      playBalloonPopSound(soundOn);
    } else {
      setWrongCount(prev => prev + 1);
      setStreak(0);
      setMistakes(prev => [...prev, { question: currentQ.text, correctAnswer: currentQ.answer }]);
      setFeedback({
        type: 'wrong',
        text: `بالون خاطئ! الإجابة: ${currentQ.text} = ${toHindi(currentQ.answer)}`
      });
      sounds.playWrong();
    }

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

  const themeColors: Record<FloatingBalloon['theme'], { grad: string; border: string }> = {
    amber: { grad: 'from-amber-400 to-orange-500 text-slate-950', border: 'border-amber-200' },
    rose: { grad: 'from-rose-400 to-pink-600 text-white', border: 'border-rose-200' },
    emerald: { grad: 'from-emerald-400 to-teal-600 text-slate-950', border: 'border-emerald-200' },
    indigo: { grad: 'from-indigo-400 to-violet-600 text-white', border: 'border-indigo-200' },
    cyan: { grad: 'from-cyan-400 to-sky-600 text-slate-950', border: 'border-cyan-200' }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans flex flex-col justify-between dir-rtl">
      <header className="border-b border-slate-800 bg-slate-950/90 backdrop-blur-md py-2.5 px-4 md:px-8 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              sounds.playTap();
              onBack();
            }}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>{backLabel}</span>
          </button>
          <h2 className="text-sm sm:text-base font-black text-white font-['El_Messiri',serif]">
            المرحلة {toHindi(stageNumber)}: 🎈 تفجير البالونات
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {phase === 'playing' && (
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                setPhase('setup');
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">الإعدادات</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setSoundOn(!soundOn)}
            className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-3 sm:p-5 max-w-5xl mx-auto w-full my-auto">
        {phase === 'setup' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-3xl bg-slate-900/95 border border-slate-800 p-5 sm:p-6 rounded-3xl shadow-2xl space-y-5"
          >
            <div className="text-center space-y-1.5 pb-3 border-b border-slate-800">
              <span className="text-xs font-black text-rose-400 block">
                المرحلة الثالثة · تحدي البالونات الطائرة
              </span>
              <h1 className="text-xl sm:text-2xl font-black text-white font-['El_Messiri',serif]">
                🎈 إعداد لعبة تفجير البالونات
              </h1>
              <p className="text-xs text-slate-400 font-bold">
                فجّر البالون الذي يحمل الناتج الصحيح قبل ارتفاعه إلى السحاب!
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800 space-y-2">
                <label className="text-xs font-black text-amber-400 block">١. اسم اللاعب:</label>
                <input
                  type="text"
                  value={studentName}
                  onChange={e => setStudentName(e.target.value)}
                  placeholder="اكتب اسم الطالب..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm font-bold text-white outline-none focus:border-amber-400"
                />
              </div>

              <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800 space-y-2">
                <span className="text-xs font-black text-amber-400 block">٢. نوع المسائل:</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'multi', label: 'الضرب ×' },
                    { id: 'divi', label: 'القسمة ÷' },
                    { id: 'mixed', label: 'مختلط' }
                  ].map(m => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        sounds.playTap();
                        setOpMode(m.id as OpMode);
                      }}
                      className={`py-2 rounded-xl text-xs font-black border cursor-pointer ${
                        opMode === m.id
                          ? 'bg-rose-500 text-white border-rose-400'
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-black text-amber-400">٣. الجداول المختارة:</span>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playTap();
                    setSelectedTables([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
                  }}
                  className="text-amber-400 font-bold cursor-pointer"
                >
                  تحديد الكل (١-١٢)
                </button>
              </div>
              <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => toggleTable(n)}
                    className={`h-9 rounded-xl font-black text-xs font-mono border cursor-pointer ${
                      selectedTables.includes(n)
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-900 text-slate-400 border-slate-800'
                    }`}
                  >
                    {toHindi(n)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800 space-y-2">
                <span className="text-xs font-black text-amber-400 block">
                  ٤. عدد الأسئلة ({toHindi(questionCount)}):
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {[8, 12, 16, 20].map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        sounds.playTap();
                        setQuestionCount(c);
                      }}
                      className={`py-2 rounded-xl text-xs font-black font-mono border cursor-pointer ${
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

              <div className="bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800 space-y-2">
                <span className="text-xs font-black text-amber-400 block">٥. سرعة الصعود:</span>
                <div className="grid grid-cols-3 gap-1.5">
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
                      className={`py-2 rounded-xl text-xs font-black border cursor-pointer ${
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
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-rose-500 via-amber-500 to-amber-400 hover:from-rose-400 hover:to-amber-300 text-slate-950 font-black text-base shadow-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>ابدأ تفجير البالونات 🎈</span>
            </button>
          </motion.div>
        )}

        {phase === 'playing' && currentQ && (
          <div className="w-full space-y-3">
            {/* شريط المعلومات */}
            <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3">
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
                    <span>{toHindi(streak)}</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs font-mono font-bold text-slate-300">
                <Timer className="w-4 h-4 text-sky-400" />
                <span>{toHindi(elapsedSec)} ث</span>
              </div>
            </div>

            {/* السؤال الرئيسي في أعلى السماء */}
            <div className="bg-slate-900 border-2 border-amber-500/40 rounded-3xl py-3 px-6 text-center shadow-xl">
              <div className="text-4xl sm:text-5xl font-black font-mono text-white tracking-wider flex items-center justify-center gap-3">
                <span>{toHindi(currentQ.a)}</span>
                <span className="text-amber-400">{currentQ.op}</span>
                <span>{toHindi(currentQ.b)}</span>
                <span className="text-slate-500">=</span>
                <span className="text-rose-400">؟</span>
              </div>
            </div>

            {/* ساحة السماء والبالونات */}
            <div
              dir="ltr"
              className="relative w-full h-[360px] sm:h-[420px] rounded-3xl overflow-hidden border-2 border-indigo-500/35 shadow-2xl bg-gradient-to-b from-slate-900 via-sky-950 to-indigo-950 select-none"
            >
              {/* سحب خلفية ناعمة */}
              <div className="absolute top-8 left-10 w-28 h-8 bg-white/10 rounded-full blur-sm pointer-events-none" />
              <div className="absolute top-24 right-14 w-36 h-10 bg-white/10 rounded-full blur-sm pointer-events-none" />

              {balloons.map(b => {
                const style = themeColors[b.theme];
                const swayX = Math.sin(b.swayPhase) * 2.2;
                return (
                  <motion.button
                    key={b.id}
                    type="button"
                    onClick={() => handlePopBalloon(b)}
                    animate={
                      b.state === 'popped'
                        ? { scale: [1, 1.4, 0], opacity: [1, 1, 0] }
                        : b.state === 'wrong'
                        ? { x: [0, -8, 8, -5, 5, 0] }
                        : {}
                    }
                    transition={{ duration: 0.3 }}
                    style={{
                      left: `${b.x + swayX}%`,
                      top: `${b.y}%`
                    }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer group focus:outline-none"
                  >
                    {/* جسم البالون */}
                    <div
                      className={`w-16 h-20 sm:w-20 sm:h-24 rounded-full bg-gradient-to-b ${style.grad} border-2 ${style.border} shadow-2xl flex items-center justify-center relative group-hover:scale-110 transition-transform`}
                    >
                      {/* لمعة البالون */}
                      <div className="absolute top-2.5 left-3 w-3 h-5 rounded-full bg-white/35 rotate-[-20deg]" />
                      <span className="font-mono font-black text-2xl sm:text-3xl drop-shadow">
                        {toHindi(b.value)}
                      </span>
                    </div>
                    {/* عقدة وخيط البالون */}
                    <div className="w-2.5 h-2 bg-amber-300/80 -mt-0.5 rounded-b-sm" />
                    <div className="w-0.5 h-8 bg-slate-300/50" />
                  </motion.button>
                );
              })}

              <AnimatePresence>
                {feedback && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    dir="rtl"
                    className={`absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-xl text-xs font-black border shadow-lg flex items-center gap-1.5 z-20 ${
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
    </div>
  );
};
