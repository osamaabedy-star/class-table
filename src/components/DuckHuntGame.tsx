/**
 * المرحلة ٢: لعبة صياد البط التفاعلية لجدول الضرب والقسمة
 * تسبح البطات عبر البحيرة وتحمل النواتج، وعلى الطالب تصويب الهدف الصحيح قبل انتهاء الوقت!
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Crosshair,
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

interface DuckHuntGameProps {
  onBack: () => void;
  backLabel?: string;
  stageNumber?: number;
  onStageComplete?: (stars: number) => void;
  onNextStage?: () => void;
}

type OpMode = 'multi' | 'divi' | 'mixed';
type DuckSpeed = 'calm' | 'medium' | 'fast';

interface DuckQuestion {
  a: number;
  b: number;
  op: '×' | '÷';
  answer: number;
  text: string;
  options: number[];
}

interface DuckTarget {
  id: string;
  value: number;
  isCorrect: boolean;
  lane: number; // 0, 1, 2, 3
  x: number; // 0 to 100
  dir: 1 | -1;
  speed: number;
  color: 'amber' | 'cyan' | 'emerald' | 'rose';
  hitState: 'none' | 'correct' | 'wrong';
}

interface MistakeLog {
  question: string;
  correctAnswer: number;
}

const playSplashSound = (enabled: boolean) => {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(980, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.09, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.19);
    setTimeout(() => ctx.close().catch(() => {}), 250);
  } catch {
    // ignore audio failure
  }
};

const CartoonDuck: React.FC<{
  color: DuckTarget['color'];
  value: number;
  dir: 1 | -1;
  hitState: DuckTarget['hitState'];
}> = ({ color, value, dir, hitState }) => {
  const palette = {
    amber: { body: '#fbbf24', wing: '#d97706', badge: 'bg-amber-400 text-slate-950 border-amber-200' },
    cyan: { body: '#22d3ee', wing: '#0284c7', badge: 'bg-cyan-400 text-slate-950 border-cyan-200' },
    emerald: { body: '#34d399', wing: '#059669', badge: 'bg-emerald-400 text-slate-950 border-emerald-200' },
    rose: { body: '#fb7185', wing: '#e11d48', badge: 'bg-rose-400 text-slate-950 border-rose-200' }
  }[color];

  return (
    <motion.div
      animate={
        hitState === 'correct'
          ? { scale: [1, 1.35, 0], opacity: [1, 1, 0], y: -22 }
          : hitState === 'wrong'
          ? { x: [0, -7, 7, -5, 5, 0] }
          : { y: [0, -3, 0, 2, 0] }
      }
      transition={{
        duration: hitState === 'none' ? 1.5 : 0.35,
        repeat: hitState === 'none' ? Infinity : 0
      }}
      className="relative flex flex-col items-center group select-none"
    >
      {/* هدف التصويب عند التحويم */}
      <Crosshair className="w-6 h-6 text-amber-300 opacity-0 group-hover:opacity-100 transition-opacity absolute -top-2 pointer-events-none drop-shadow" />

      {/* لوحة الرقم الواضحة فوق البطة */}
      <div
        className={`px-3 py-1 rounded-xl border-2 font-mono font-black text-lg sm:text-xl shadow-lg mb-0.5 transition-transform group-hover:scale-110 ${
          hitState === 'wrong' ? 'bg-rose-600 text-white border-rose-300' : palette.badge
        }`}
      >
        {toHindi(value)}
      </div>

      {/* رسمة البطة الكرتونية */}
      <svg
        width="68"
        height="48"
        viewBox="0 0 76 54"
        fill="none"
        style={{ transform: dir === -1 ? 'scaleX(-1)' : 'scaleX(1)' }}
        className="drop-shadow-[0_4px_6px_rgba(0,0,0,0.45)]"
      >
        {/* أمواج الماء */}
        <ellipse cx="36" cy="48" rx="28" ry="4" fill="rgba(224,242,254,0.35)" />
        {/* جسم البطة */}
        <path
          d="M14 32 C14 23 25 21 38 22 C50 23 58 29 56 37 C54 44 43 45 31 45 C19 45 13 40 14 32 Z"
          fill={palette.body}
          stroke="#0f172a"
          strokeWidth="2"
        />
        {/* الجناح */}
        <path
          d="M24 30 C30 27 40 29 42 35 C37 39 27 38 24 30 Z"
          fill={palette.wing}
          stroke="#0f172a"
          strokeWidth="1.4"
        />
        {/* الرأس */}
        <circle cx="52" cy="18" r="10.5" fill={palette.body} stroke="#0f172a" strokeWidth="2" />
        {/* العين */}
        <circle cx="56" cy="16" r="2.2" fill="#0f172a" />
        <circle cx="56.7" cy="15.3" r="0.7" fill="#ffffff" />
        {/* المنقار */}
        <path d="M61 17 L73 20 L61 23 Z" fill="#f97316" stroke="#0f172a" strokeWidth="1.5" />
      </svg>
    </motion.div>
  );
};

export const DuckHuntGame: React.FC<DuckHuntGameProps> = ({
  onBack,
  backLabel = 'خريطة المراحل',
  stageNumber = 2,
  onStageComplete,
  onNextStage
}) => {
  const [phase, setPhase] = useState<'setup' | 'playing' | 'finished'>('setup');
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [studentName, setStudentName] = useState<string>('بطل الرماية');
  const [selectedTables, setSelectedTables] = useState<number[]>([2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const [opMode, setOpMode] = useState<OpMode>('mixed');
  const [questionCount, setQuestionCount] = useState<number>(12);
  const [duckSpeed, setDuckSpeed] = useState<DuckSpeed>('medium');

  const [questions, setQuestions] = useState<DuckQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [ducks, setDucks] = useState<DuckTarget[]>([]);
  const [score, setScore] = useState<number>(0);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [wrongCount, setWrongCount] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong'; text: string } | null>(null);
  const [mistakes, setMistakes] = useState<MistakeLog[]>([]);

  const lockedRef = useRef<boolean>(false);
  const startTimeRef = useRef<number>(Date.now());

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
    (count: number): DuckQuestion[] => {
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
        const distractors = [
          item.answer + 1,
          item.answer - 1,
          item.answer + 2,
          item.answer - 2,
          item.op === '×' ? item.answer + item.a : item.b + 1,
          item.op === '×' ? item.answer - item.a : item.b - 1,
          item.answer + 3,
          item.answer + 4
        ].filter(x => x > 0 && x !== item.answer);
        distractors.sort(() => Math.random() - 0.5);
        for (const d of distractors) {
          opts.add(d);
          if (opts.size >= 4) break;
        }
        let fb = 1;
        while (opts.size < 4) {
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

  const spawnDucksForQuestion = useCallback(
    (q: DuckQuestion, qIdx: number) => {
      const colors: DuckTarget['color'][] = ['amber', 'cyan', 'emerald', 'rose'];
      const baseSpeed = duckSpeed === 'calm' ? 11 : duckSpeed === 'medium' ? 18 : 26;
      const lanes = [0, 1, 2, 3].sort(() => Math.random() - 0.5);

      setDucks(
        q.options.map((val, i) => ({
          id: `duck-${qIdx}-${i}`,
          value: val,
          isCorrect: val === q.answer,
          lane: lanes[i],
          x: 12 + Math.random() * 72,
          dir: Math.random() > 0.5 ? 1 : -1,
          speed: baseSpeed + Math.random() * 8,
          color: colors[i % colors.length],
          hitState: 'none'
        }))
      );
    },
    [duckSpeed]
  );

  const startGame = () => {
    sounds.playTap();
    const safeCount = Math.max(5, Math.min(40, questionCount || 12));
    const built = buildQuestions(safeCount);
    setQuestions(built);
    setCurrentIndex(0);
    setScore(0);
    setCorrectCount(0);
    setWrongCount(0);
    setStreak(0);
    setElapsedSec(0);
    setFeedback(null);
    setMistakes([]);
    lockedRef.current = false;
    startTimeRef.current = Date.now();
    if (built[0]) spawnDucksForQuestion(built[0], 0);
    setPhase('playing');
  };

  // حركة البطات المستمرة في البحيرة والمؤقت
  useEffect(() => {
    if (phase !== 'playing') return;
    let last = performance.now();
    let raf = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.08, Math.max(0.001, (now - last) / 1000));
      last = now;
      setElapsedSec(Math.floor((Date.now() - startTimeRef.current) / 1000));

      setDucks(prev =>
        prev.map(duck => {
          if (duck.hitState === 'correct') return duck;
          let nextX = duck.x + duck.dir * duck.speed * dt;
          let nextDir = duck.dir;
          if (nextX >= 84) {
            nextX = 84;
            nextDir = -1;
          } else if (nextX <= 8) {
            nextX = 8;
            nextDir = 1;
          }
          return { ...duck, x: nextX, dir: nextDir };
        })
      );

      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const finishDuckHunt = useCallback(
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

  const handleShootDuck = (target: DuckTarget) => {
    if (phase !== 'playing' || lockedRef.current) return;
    const currentQ = questions[currentIndex];
    if (!currentQ) return;

    lockedRef.current = true;
    const isHit = target.isCorrect;

    setDucks(prev =>
      prev.map(d =>
        d.id === target.id ? { ...d, hitState: isHit ? 'correct' : 'wrong' } : d
      )
    );

    let nextCorrect = correctCount;
    if (isHit) {
      nextCorrect = correctCount + 1;
      const newStreak = streak + 1;
      const bonus = newStreak >= 3 ? 15 : 10;
      setScore(prev => prev + bonus);
      setCorrectCount(nextCorrect);
      setStreak(newStreak);
      setFeedback({
        type: 'correct',
        text: newStreak >= 3 ? `إصابة متقنة! تتابع ${toHindi(newStreak)} 🔥` : 'أصبت الهدف! 🎯'
      });
      sounds.playCorrect();
      playSplashSound(soundOn);
    } else {
      setWrongCount(prev => prev + 1);
      setStreak(0);
      setMistakes(prev => [...prev, { question: currentQ.text, correctAnswer: currentQ.answer }]);
      setFeedback({
        type: 'wrong',
        text: `بطة خاطئة! الصحيح: ${currentQ.text} = ${toHindi(currentQ.answer)}`
      });
      sounds.playWrong();
    }

    setTimeout(() => {
      const nextIdx = currentIndex + 1;
      if (nextIdx < questions.length) {
        setCurrentIndex(nextIdx);
        setFeedback(null);
        spawnDucksForQuestion(questions[nextIdx], nextIdx);
        lockedRef.current = false;
      } else {
        finishDuckHunt(nextCorrect, questions.length);
      }
    }, isHit ? 480 : 1000);
  };

  const currentQ = questions[currentIndex];
  const accuracy = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
  const earnedStars = accuracy >= 85 ? 3 : accuracy >= 60 ? 2 : 1;

  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans flex flex-col justify-between dir-rtl">
      {/* الشريط العلوي */}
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
            المرحلة {toHindi(stageNumber)}: 🦆 صياد البط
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
            title={soundOn ? 'كتم الصوت' : 'تفعيل الصوت'}
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-3 sm:p-5 max-w-5xl mx-auto w-full my-auto">
        {/* ١. إعداد لعبة صياد البط */}
        {phase === 'setup' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-3xl bg-slate-900/95 border border-slate-800 p-5 sm:p-6 rounded-3xl shadow-2xl space-y-5"
          >
            <div className="text-center space-y-1.5 pb-3 border-b border-slate-800">
              <span className="text-xs font-black text-cyan-400 block">
                المرحلة الثانية · تحدي التصويب والتركيز
              </span>
              <h1 className="text-xl sm:text-2xl font-black text-white font-['El_Messiri',serif]">
                🦆 إعداد لعبة صياد البط
              </h1>
              <p className="text-xs text-slate-400 font-bold">
                صوّب واضغط على البطة التي تحمل الناتج الصحيح للمسألة الظاهرة!
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800 space-y-2">
                <label className="text-xs font-black text-amber-400 block">١. اسم الصياد:</label>
                <input
                  type="text"
                  value={studentName}
                  onChange={e => setStudentName(e.target.value)}
                  placeholder="اكتب اسم الطالب..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm font-bold text-white outline-none focus:border-cyan-400"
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
                          ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* الجداول */}
            <div className="bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-black text-amber-400">٣. الجداول المختارة:</span>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playTap();
                    setSelectedTables([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
                  }}
                  className="text-cyan-400 font-bold cursor-pointer"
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
                <span className="text-xs font-black text-amber-400 block">٥. سرعة البطات:</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'calm', label: 'هادئة' },
                    { id: 'medium', label: 'متوسطة' },
                    { id: 'fast', label: 'سريعة' }
                  ].map(sp => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => {
                        sounds.playTap();
                        setDuckSpeed(sp.id as DuckSpeed);
                      }}
                      className={`py-2 rounded-xl text-xs font-black border cursor-pointer ${
                        duckSpeed === sp.id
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
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 via-sky-400 to-cyan-400 hover:from-cyan-400 hover:to-sky-300 text-slate-950 font-black text-base shadow-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>ابدأ صيد البط 🦆</span>
            </button>
          </motion.div>
        )}

        {/* ٢. ساحة البحيرة النشطة */}
        {phase === 'playing' && currentQ && (
          <div className="w-full space-y-3">
            {/* شريط الحالة والمسألة */}
            <div className="bg-slate-900/95 border border-slate-800 rounded-2xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-lg">
              <div className="flex items-center gap-3 text-xs font-black">
                <span className="bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 px-2.5 py-1 rounded-xl font-mono">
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
                <Timer className="w-4 h-4 text-cyan-400" />
                <span>{toHindi(elapsedSec)} ث</span>
              </div>
            </div>

            {/* بحيرة البط التفاعلية */}
            <div
              dir="ltr"
              className="relative w-full h-[360px] sm:h-[420px] rounded-3xl overflow-hidden border-2 border-cyan-500/40 shadow-2xl bg-gradient-to-b from-sky-900 via-cyan-900 to-slate-950 select-none"
            >
              {/* سماء مصغرة وأشعة فوق البحيرة */}
              <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-sky-400/20 to-transparent pointer-events-none" />
              {/* مسارات مائية */}
              {[0, 1, 2, 3].map(lane => (
                <div
                  key={lane}
                  style={{ top: `${14 + lane * 21}%` }}
                  className="absolute inset-x-0 h-[1px] bg-cyan-300/15 pointer-events-none"
                />
              ))}

              {/* البطات المتحركة */}
              {ducks.map(duck => (
                <button
                  key={duck.id}
                  type="button"
                  onClick={() => handleShootDuck(duck)}
                  style={{
                    left: `${duck.x}%`,
                    top: `${10 + duck.lane * 20}%`
                  }}
                  className="absolute -translate-x-1/2 cursor-crosshair focus:outline-none p-1"
                >
                  <CartoonDuck
                    color={duck.color}
                    value={duck.value}
                    dir={duck.dir}
                    hitState={duck.hitState}
                  />
                </button>
              ))}

              {/* تنبيه الإصابة */}
              <AnimatePresence>
                {feedback && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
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

            {/* لوحة السؤال المستهدف أسفل البحيرة بوضوح عالٍ */}
            <div className="bg-slate-900 border-2 border-amber-500/40 rounded-3xl py-3.5 px-6 text-center shadow-xl">
              <span className="text-[11px] font-bold text-slate-400 block mb-1">
                اضغط على البطة التي تحمل ناتج:
              </span>
              <div className="text-4xl sm:text-5xl font-black font-mono text-white tracking-wider flex items-center justify-center gap-3">
                <span>{toHindi(currentQ.a)}</span>
                <span className="text-amber-400">{currentQ.op}</span>
                <span>{toHindi(currentQ.b)}</span>
                <span className="text-slate-500">=</span>
                <span className="text-cyan-400">؟</span>
              </div>
            </div>
          </div>
        )}

        {/* ٣. شاشة النتائج */}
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
                أحسنت يا {studentName}! 🦆
              </h2>
              <p className="text-xs text-slate-400 font-bold mt-1">
                تم اجتياز مرحلة صياد البط بنجاح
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
                <span className="text-xs font-black text-rose-300 flex items-center gap-1">
                  <Award className="w-3.5 h-3.5" />
                  <span>مسائل للمراجعة:</span>
                </span>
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
                className="flex-1 min-w-[160px] py-3 rounded-2xl bg-gradient-to-r from-cyan-500 to-sky-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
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
