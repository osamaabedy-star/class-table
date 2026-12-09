/**
 * المرحلة ٧: لعبة تدمير جدار الطوب التفاعلية
 * جدار مرصوص بعدد الأسئلة — بدون مضرب أو كرة:
 * - كل طوبة تحمل مسألة واضحة
 * - عند اختيار أي طوبة تظهر خياراتها في شريط الإجابة بالأسفل (لا يغطي أي طوبة أو إجابة)
 * - الإجابة الصحيحة تحطم الطوبة فوراً وتفتح أي طوب أحمر مقفل
 * - الإجابة الخاطئة تحول الطوبة للأحمر وتقفلها حتى تُحل طوبة أخرى صحيحة
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Flame,
  Hammer,
  Lock,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Settings,
  Star,
  Timer,
  Trophy,
  Unlock,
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

interface BrickBreakerGameProps {
  onBack: () => void;
  backLabel?: string;
  stageNumber?: number;
  initialTrack?: MathTrack;
  onStageComplete?: (stars: number) => void;
  onNextStage?: () => void;
}

type WallSize = 8 | 12 | 16 | 20;

interface WallBrick {
  id: string;
  row: number;
  col: number;
  xPct: number;
  yPct: number;
  question: GeneratedMathQuestion;
  color: 'cyan' | 'violet' | 'emerald' | 'amber' | 'sky';
  status: 'intact' | 'locked_red' | 'broken';
}

interface ShardPopup {
  id: string;
  xPct: number;
  yPct: number;
  isHit: boolean;
  label: string;
}

interface BrickDebrisPiece {
  id: string;
  xPct: number;
  yPct: number;
  dx: number;
  dy: number;
  rot: number;
  bgClass: string;
}

interface MistakeLog {
  question: string;
  correctAnswer: number;
}

const playBrickBreakSound = (enabled: boolean, currentStreak = 1) => {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const baseFreq = 580 + Math.min(currentStreak, 6) * 65;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(165, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.16);
    setTimeout(() => ctx.close().catch(() => {}), 220);
  } catch {
    // ignore audio failure
  }
};

export const BrickBreakerGame: React.FC<BrickBreakerGameProps> = ({
  onBack,
  backLabel = 'المراحل',
  stageNumber = 7,
  initialTrack = 'mul_div',
  onStageComplete,
  onNextStage
}) => {
  const [phase, setPhase] = useState<'setup' | 'playing' | 'finished'>('setup');
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const [studentName, setStudentName] = useState<string>('بطل التحطيم');
  const [mathTrack, setMathTrack] = useState<MathTrack>(initialTrack);
  const [selectedTables, setSelectedTables] = useState<number[]>([2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const [opMode, setOpMode] = useState<MulDivOpMode>('multi');
  const [addSubConfig, setAddSubConfig] = useState<AddSubConfig>(DEFAULT_ADD_SUB_CONFIG);
  const [wallSize, setWallSize] = useState<WallSize>(12);

  const [bricks, setBricks] = useState<WallBrick[]>([]);
  const [activeBrickId, setActiveBrickId] = useState<string | null>(null);
  const [shatteringId, setShatteringId] = useState<string | null>(null);

  const [score, setScore] = useState<number>(0);
  const [attemptsCount, setAttemptsCount] = useState<number>(0);
  const [wrongCount, setWrongCount] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong' | 'unlock'; text: string } | null>(null);
  const [popups, setPopups] = useState<ShardPopup[]>([]);
  const [debris, setDebris] = useState<BrickDebrisPiece[]>([]);
  const [mistakes, setMistakes] = useState<MistakeLog[]>([]);

  const bricksRef = useRef<WallBrick[]>([]);
  const lockedRef = useRef<boolean>(false);
  const startTimeRef = useRef<number>(Date.now());
  const unlockTimerRef = useRef<number | null>(null);

  useEffect(() => {
    sounds.enabled = soundOn;
  }, [soundOn]);

  useEffect(() => {
    setMathTrack(initialTrack);
  }, [initialTrack]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    return () => {
      if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);
    };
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
      // ignore if browser/iframe blocks fullscreen
    }
  };

  useEffect(() => {
    if (phase !== 'playing') return;
    const id = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 300);
    return () => clearInterval(id);
  }, [phase]);

  const buildQuestions = useCallback(
    (count: number): GeneratedMathQuestion[] => {
      if (mathTrack === 'add_sub') {
        return generateAddSubQuestions(addSubConfig, count, 4);
      }
      return generateMulDivQuestions(selectedTables, opMode, count, 4, 12);
    },
    [mathTrack, addSubConfig, selectedTables, opMode]
  );

  const colsCount = wallSize === 20 ? 5 : 4;
  const rowsCount = wallSize === 8 ? 2 : wallSize === 12 ? 3 : 4;

  const startGame = () => {
    sounds.playTap();
    if (unlockTimerRef.current) clearTimeout(unlockTimerRef.current);

    const list = buildQuestions(wallSize);
    const palette: WallBrick['color'][] = ['cyan', 'violet', 'emerald', 'amber', 'sky'];

    const builtBricks: WallBrick[] = list.map((q, idx) => {
      const row = Math.floor(idx / colsCount);
      const col = idx % colsCount;
      const xStep = 100 / colsCount;
      const xPct = col * xStep + xStep / 2;
      const yPct = 14 + row * (70 / rowsCount);

      return {
        id: `wall-brick-${idx}`,
        row,
        col,
        xPct,
        yPct,
        question: q,
        color: palette[(row + col) % palette.length],
        status: 'intact'
      };
    });

    bricksRef.current = builtBricks;
    setBricks(builtBricks);
    setActiveBrickId(builtBricks[0]?.id ?? null);
    setShatteringId(null);
    setScore(0);
    setAttemptsCount(0);
    setWrongCount(0);
    setStreak(0);
    setElapsedSec(0);
    setFeedback(null);
    setPopups([]);
    setDebris([]);
    setMistakes([]);
    lockedRef.current = false;
    startTimeRef.current = Date.now();
    setPhase('playing');
  };

  const finishGame = useCallback(
    (totalWrong: number, totalBricks: number) => {
      setPhase('finished');
      sounds.playFanfare();
      confetti({ particleCount: 140, spread: 90, origin: { y: 0.55 } });
      if (onStageComplete) {
        const penaltyRatio = totalBricks > 0 ? totalWrong / totalBricks : 0;
        const stars = penaltyRatio <= 0.15 ? 3 : penaltyRatio <= 0.45 ? 2 : 1;
        onStageComplete(stars);
      }
    },
    [onStageComplete]
  );

  const handleBrickSelect = (brick: WallBrick) => {
    if (phase !== 'playing' || lockedRef.current) return;
    if (brick.status === 'broken') return;
    if (brick.status === 'locked_red') {
      sounds.playWrong();
      setFeedback({
        type: 'wrong',
        text: 'طوبة مقفلة باللون الأحمر 🔒 — حل طوبة أخرى سليمة لفتحها!'
      });
      return;
    }
    sounds.playTap();
    setActiveBrickId(brick.id);
  };

  const handleAnswerBrick = (brick: WallBrick, selectedVal: number) => {
    if (phase !== 'playing' || lockedRef.current || brick.status !== 'intact') return;
    lockedRef.current = true;

    const isHit = selectedVal === brick.question.answer;
    setAttemptsCount(prev => prev + 1);
    const popId = `${brick.id}-${Date.now()}`;

    if (isHit) {
      setShatteringId(brick.id);
      sounds.playCorrect();
      playBrickBreakSound(soundOn, streak + 1);

      const debrisPalette: Record<WallBrick['color'], string> = {
        cyan: 'bg-cyan-400',
        violet: 'bg-violet-400',
        emerald: 'bg-emerald-400',
        amber: 'bg-amber-400',
        sky: 'bg-sky-400'
      };
      const spawned = Array.from({ length: 6 }, (_, i) => {
        const angle = (Math.PI * 2 * i) / 6 + (Math.random() - 0.5) * 0.4;
        const speed = 34 + Math.random() * 28;
        return {
          id: `${popId}-deb-${i}`,
          xPct: brick.xPct,
          yPct: brick.yPct,
          dx: Math.cos(angle) * speed,
          dy: Math.sin(angle) * speed + 24,
          rot: (Math.random() - 0.5) * 320,
          bgClass: debrisPalette[brick.color]
        };
      });
      setDebris(prev => [...prev, ...spawned]);
      setTimeout(() => {
        setDebris(prev => prev.filter(d => !d.id.startsWith(`${popId}-deb-`)));
      }, 650);
    } else {
      sounds.playWrong();
    }

    setTimeout(() => {
      let hadRedUnlocked = false;
      const nextBricks = bricksRef.current.map(b => {
        if (b.id === brick.id) {
          return { ...b, status: isHit ? ('broken' as const) : ('locked_red' as const) };
        }
        if (isHit && b.status === 'locked_red') {
          hadRedUnlocked = true;
          return { ...b, status: 'intact' as const };
        }
        return b;
      });

      bricksRef.current = nextBricks;
      setBricks(nextBricks);
      setShatteringId(null);

      const remainingIntactAfter = nextBricks.filter(b => b.status === 'intact');
      const remainingBrokenAfter = nextBricks.filter(b => b.status === 'broken').length;

      if (isHit) {
        const newStreak = streak + 1;
        const bonus = newStreak >= 3 ? 15 : 10;
        setScore(prev => prev + bonus);
        setStreak(newStreak);
        setPopups(prev => [
          ...prev,
          { id: popId, xPct: brick.xPct, yPct: brick.yPct, isHit: true, label: `+${toHindi(bonus)} 💥` }
        ]);
        setFeedback({
          type: hadRedUnlocked ? 'unlock' : 'correct',
          text: hadRedUnlocked
            ? 'أحسنت! انكسرت الطوبة وفُتح الطوب الأحمر 🔓'
            : newStreak >= 3
            ? `تحطيم متسلسل ×${toHindi(newStreak)}! 🔥`
            : 'أحسنت! انكسرت الطوبة 💥'
        });
      } else {
        const nextWrong = wrongCount + 1;
        setWrongCount(nextWrong);
        setStreak(0);
        setMistakes(prev => [
          ...prev,
          { question: brick.question.text, correctAnswer: brick.question.answer }
        ]);
        setPopups(prev => [
          ...prev,
          { id: popId, xPct: brick.xPct, yPct: brick.yPct, isHit: false, label: '🔒 أُقفلت' }
        ]);
        setFeedback({
          type: 'wrong',
          text: 'خطأ! أُقفلت الطوبة بالأحمر 🔒 — اختر طوبة أخرى وحلها لفتحها'
        });
      }

      setTimeout(() => {
        setPopups(prev => prev.filter(p => p.id !== popId));
      }, 800);

      if (remainingBrokenAfter >= wallSize) {
        setActiveBrickId(null);
        setTimeout(() => {
          finishGame(isHit ? wrongCount : wrongCount + 1, wallSize);
        }, 280);
        return;
      }

      // اختيار تلقائي لأقرب طوبة سليمة لتسهيل الاستمرار السريع مع إمكانية ضغط أي طوبة أخرى بحرية
      if (remainingIntactAfter.length > 0) {
        setActiveBrickId(remainingIntactAfter[0].id);
        lockedRef.current = false;
      } else {
        setActiveBrickId(null);
        setFeedback({
          type: 'unlock',
          text: 'كل الطوب المتبقي مقفل — جاري إعادة فتحه للمحاولة 🔓'
        });
        unlockTimerRef.current = window.setTimeout(() => {
          const reopened = bricksRef.current.map(b =>
            b.status === 'locked_red' ? { ...b, status: 'intact' as const } : b
          );
          bricksRef.current = reopened;
          setBricks(reopened);
          const firstIntact = reopened.find(b => b.status === 'intact');
          setActiveBrickId(firstIntact?.id ?? null);
          lockedRef.current = false;
        }, 850);
      }
    }, isHit ? 180 : 140);
  };

  const brokenCount = bricks.filter(b => b.status === 'broken').length;
  const redLockedCount = bricks.filter(b => b.status === 'locked_red').length;
  const activeBrick = bricks.find(b => b.id === activeBrickId && b.status === 'intact') || null;

  const accuracy = attemptsCount > 0 ? Math.round(((attemptsCount - wrongCount) / attemptsCount) * 100) : 100;
  const earnedStars = accuracy >= 85 ? 3 : accuracy >= 60 ? 2 : 1;

  const brickColors: Record<WallBrick['color'], string> = {
    cyan: 'from-cyan-500 via-sky-600 to-sky-800 border-t-cyan-200/70 border-x-cyan-400/50 border-b-sky-950 text-white shadow-cyan-900/40',
    violet: 'from-violet-500 via-indigo-600 to-indigo-800 border-t-violet-200/70 border-x-violet-400/50 border-b-indigo-950 text-white shadow-indigo-900/40',
    emerald: 'from-emerald-500 via-teal-600 to-teal-800 border-t-emerald-200/70 border-x-emerald-400/50 border-b-teal-950 text-white shadow-teal-900/40',
    amber: 'from-amber-400 via-orange-500 to-orange-700 border-t-amber-100/80 border-x-amber-300/60 border-b-orange-950 text-slate-950 shadow-orange-900/40',
    sky: 'from-blue-500 via-blue-600 to-indigo-800 border-t-sky-200/70 border-x-sky-400/50 border-b-indigo-950 text-white shadow-blue-900/40'
  };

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
            المرحلة {toHindi(stageNumber)}: 🧱 تدمير جدار الطوب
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
        className={`flex-1 min-h-0 flex flex-col items-center ${
          phase === 'playing' ? 'justify-stretch p-1.5 sm:p-2 max-w-7xl' : 'justify-center p-3 sm:p-4 max-w-5xl'
        } mx-auto w-full`}
      >
        {phase === 'setup' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-2xl bg-slate-900/95 border border-slate-800 p-3.5 sm:p-4 rounded-3xl shadow-2xl space-y-2.5 my-auto"
          >
            <div className="text-center space-y-0.5 pb-1.5 border-b border-slate-800">
              <span className="text-[10px] font-black text-violet-400 block">
                المرحلة السابعة · جدار الطوب
              </span>
              <h1 className="text-base sm:text-lg font-black text-white font-['El_Messiri',serif]">
                🧱 إعداد لعبة تدمير جدار الطوب
              </h1>
              <p className="text-[11px] text-slate-400 font-bold">
                اختر أي طوبة من الجدار وأجب من الأسفل: الصواب يحطمها والخطأ يقفلها بالأحمر!
              </p>
            </div>

            <div className="bg-slate-950/70 px-3 py-1.5 rounded-xl border border-slate-800 flex items-center gap-2">
              <label className="text-[11px] font-black text-violet-400 whitespace-nowrap shrink-0">اسم اللاعب:</label>
              <input
                type="text"
                value={studentName}
                onChange={e => setStudentName(e.target.value)}
                placeholder="الاسم..."
                className="flex-1 min-w-0 bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs font-bold text-white outline-none focus:border-violet-400"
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

            <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
              <span className="text-[11px] font-black text-violet-400 block">
                عدد الأسئلة وحجم الجدار ({toHindi(wallSize)} طوبة):
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { size: 8 as WallSize, label: '٨ (٤×٢)' },
                  { size: 12 as WallSize, label: '١٢ (٤×٣)' },
                  { size: 16 as WallSize, label: '١٦ (٤×٤)' },
                  { size: 20 as WallSize, label: '٢٠ (٥×٤)' }
                ].map(item => (
                  <button
                    key={item.size}
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setWallSize(item.size);
                    }}
                    className={`py-1.5 rounded-lg text-xs font-black font-mono border cursor-pointer ${
                      wallSize === item.size
                        ? 'bg-violet-500 text-white border-violet-300'
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-violet-500 via-indigo-500 to-cyan-500 hover:from-violet-400 hover:to-cyan-400 text-white font-black text-sm sm:text-base shadow-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>ابدأ تدمير الجدار 🧱</span>
            </button>
          </motion.div>
        )}

        {phase === 'playing' && (
          <div className="w-full flex-1 min-h-0 flex flex-col gap-1.5">
            {/* شريط الحالة المدمج */}
            <div className="bg-slate-900/95 border border-slate-800 rounded-2xl px-3.5 py-1 flex flex-wrap items-center justify-between gap-2 shadow-lg shrink-0">
              <div className="flex items-center gap-2.5 text-xs font-black">
                <span className="bg-violet-500/20 text-violet-300 border border-violet-500/35 px-2.5 py-0.5 rounded-lg font-mono">
                  المُحطّم: {toHindi(brokenCount)} / {toHindi(wallSize)}
                </span>
                <span className="text-amber-400 font-mono flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>{toHindi(score)} نقطة</span>
                </span>
                {redLockedCount > 0 && (
                  <span className="bg-rose-500/15 text-rose-300 border border-rose-500/35 px-2 py-0.5 rounded-lg font-mono flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>مقفل: {toHindi(redLockedCount)}</span>
                  </span>
                )}
                {streak > 1 && (
                  <span className="text-orange-400 flex items-center gap-0.5">
                    <Flame className="w-3.5 h-3.5 fill-current" />
                    <span>×{toHindi(streak)}</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2.5 text-xs font-bold">
                {feedback && (
                  <span
                    className={`hidden md:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-black ${
                      feedback.type === 'unlock'
                        ? 'bg-cyan-500/20 text-cyan-300'
                        : feedback.type === 'correct'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {feedback.type === 'unlock' ? (
                      <Unlock className="w-3 h-3" />
                    ) : feedback.type === 'correct' ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <XCircle className="w-3 h-3" />
                    )}
                    <span>{feedback.text}</span>
                  </span>
                )}
                <span className="flex items-center gap-1 font-mono text-slate-300">
                  <Timer className="w-3.5 h-3.5 text-violet-400" />
                  <span>{toHindi(elapsedSec)} ث</span>
                </span>
              </div>
            </div>

            {/* ساحة جدار الطوب المعماري الواقعي */}
            <div
              dir="ltr"
              className="relative flex-1 min-h-0 w-full rounded-3xl overflow-hidden border-2 border-stone-700/80 shadow-2xl bg-gradient-to-b from-slate-950 via-indigo-950/60 to-slate-950 select-none flex flex-col justify-center p-2 sm:p-4"
            >
              {/* سماء الليل المضيئة خلف الجدار */}
              <div
                className="absolute inset-0 opacity-45 pointer-events-none"
                style={{
                  backgroundImage:
                    'radial-gradient(1.8px 1.8px at 12% 20%, #ffffff, transparent), radial-gradient(2.2px 2.2px at 45% 12%, #c4b5fd, transparent), radial-gradient(1.8px 1.8px at 78% 28%, #67e8f9, transparent), radial-gradient(1.5px 1.5px at 30% 70%, #fde68a, transparent)',
                  backgroundSize: '260px 180px'
                }}
              />

              {/* الهيكل المعماري للجدار: إفريز علوي + أعمدة حجرية جانبية + مونة الطوب المتداخلة */}
              <div className="relative z-20 w-full max-w-6xl mx-auto flex flex-col items-stretch">
                {/* إفريز الجدار الحجري العلوي */}
                <div className="h-3 sm:h-4 mx-1 rounded-t-xl bg-gradient-to-b from-stone-500 via-stone-600 to-stone-800 border-t border-stone-300/50 border-b-2 border-stone-950 shadow-lg flex items-center justify-around px-6">
                  {[0, 1, 2, 3, 4, 5].map(i => (
                    <span key={i} className="w-8 sm:w-12 h-1 rounded-full bg-stone-900/45" />
                  ))}
                </div>

                {/* جسم الجدار المحصور بين عمودين حجريين */}
                <div className="relative flex items-stretch bg-stone-950/90 border-x-[6px] sm:border-x-[10px] border-stone-700 shadow-[inset_0_0_24px_rgba(0,0,0,0.85)] p-1.5 sm:p-2">
                  {/* ملمس المونة الأسمنتية بين الطوب */}
                  <div className="w-full space-y-1.5 sm:space-y-2">
                    {Array.from({ length: rowsCount }).map((_, rIdx) => {
                      const rowBricks = bricks.filter(b => b.row === rIdx);
                      const isOddRow = rIdx % 2 === 1;
                      const brickHeightClass =
                        rowsCount <= 3
                          ? 'h-16 sm:h-[76px] lg:h-[86px]'
                          : 'h-13 sm:h-[64px] lg:h-[72px]';

                      const halfCap = (
                        <div
                          className={`${brickHeightClass} rounded-lg bg-gradient-to-b from-stone-600 via-stone-700 to-stone-800 border-t-2 border-t-stone-400/40 border-b-[5px] border-b-stone-950 border-x border-stone-600/60 opacity-90 shadow-inner relative overflow-hidden`}
                        >
                          <div className="absolute top-1 inset-x-1.5 h-1 rounded-full bg-white/15" />
                        </div>
                      );

                      return (
                        <div
                          key={rIdx}
                          className="grid gap-1.5 sm:gap-2 items-stretch"
                          style={{
                            gridTemplateColumns: isOddRow
                              ? `24px repeat(${colsCount}, minmax(0, 1fr))`
                              : `repeat(${colsCount}, minmax(0, 1fr)) 24px`
                          }}
                        >
                          {isOddRow && halfCap}

                          {rowBricks.map(brick => {
                            const isSelected = activeBrickId === brick.id && brick.status === 'intact';
                            const isRed = brick.status === 'locked_red';
                            const isBroken = brick.status === 'broken';
                            const isShattering = shatteringId === brick.id;

                            return (
                              <button
                                key={brick.id}
                                type="button"
                                disabled={isBroken}
                                onClick={() => handleBrickSelect(brick)}
                                className={`relative text-center focus:outline-none ${
                                  isBroken ? 'pointer-events-none' : ''
                                }`}
                              >
                                <motion.div
                                  animate={
                                    isShattering
                                      ? { scale: [1, 1.12, 0.35], rotate: [0, -6, 7], opacity: [1, 0.9, 0] }
                                      : isBroken
                                      ? { scale: 1, opacity: 1 }
                                      : isRed
                                      ? { x: [0, -5, 5, -3, 3, 0] }
                                      : isSelected
                                      ? { scale: 1.03 }
                                      : { scale: 1, opacity: 1 }
                                  }
                                  transition={{ duration: 0.2 }}
                                  className={`${brickHeightClass} rounded-lg border-t-2 border-x-2 border-b-[5px] flex flex-col items-center justify-center relative transition-all shadow-lg overflow-hidden ${
                                    isBroken
                                      ? 'bg-slate-950/75 border-stone-800/70 border-b-2 shadow-[inset_0_4px_14px_rgba(0,0,0,0.9)]'
                                      : isRed
                                      ? 'bg-gradient-to-b from-rose-600 via-red-700 to-red-900 border-t-rose-300 border-x-rose-400 border-b-rose-950 text-white cursor-not-allowed shadow-rose-900/50'
                                      : isSelected
                                      ? `bg-gradient-to-b ${brickColors[brick.color]} ring-4 ring-amber-300 border-t-white border-x-amber-200 cursor-pointer shadow-amber-400/30`
                                      : `bg-gradient-to-b ${brickColors[brick.color]} cursor-pointer hover:brightness-110`
                                  }`}
                                >
                                  {/* فتحة في الجدار عند كسر الطوبة تُظهر النجوم خلفها */}
                                  {isBroken && (
                                    <div
                                      className="absolute inset-0 opacity-60 pointer-events-none"
                                      style={{
                                        backgroundImage:
                                          'radial-gradient(1.5px 1.5px at 25% 35%, #ffffff, transparent), radial-gradient(1.5px 1.5px at 70% 60%, #93c5fd, transparent)'
                                      }}
                                    />
                                  )}

                                  {!isBroken && (
                                    <>
                                      {/* لمعة الحافة العلوية ونقش ملمس الطوبة */}
                                      <div className="absolute top-1 inset-x-2 h-1 rounded-full bg-white/30 pointer-events-none" />
                                      <div
                                        className="absolute inset-0 opacity-10 pointer-events-none"
                                        style={{
                                          backgroundImage:
                                            'repeating-linear-gradient(135deg, transparent 0 8px, rgba(0,0,0,0.28) 8px 10px)'
                                        }}
                                      />
                                    </>
                                  )}

                                  {/* شقوق الطوبة المقفلة بالخطأ */}
                                  {isRed && (
                                    <svg
                                      viewBox="0 0 100 50"
                                      preserveAspectRatio="none"
                                      className="absolute inset-0 w-full h-full pointer-events-none opacity-55"
                                    >
                                      <path
                                        d="M18 0 L28 18 L20 30 L32 50 M78 0 L68 20 L76 34 L64 50"
                                        stroke="#fecdd3"
                                        strokeWidth="2.2"
                                        fill="none"
                                      />
                                    </svg>
                                  )}

                                  {!isBroken && (
                                    <div className="relative z-10 flex items-center justify-center gap-1.5 px-1">
                                      {isRed && <Lock className="w-4 h-4 text-rose-200 shrink-0" />}
                                      <span className="font-mono font-black text-lg sm:text-2xl lg:text-3xl drop-shadow tracking-wide">
                                        {brick.question.text}
                                      </span>
                                    </div>
                                  )}

                                  {isRed && (
                                    <span className="relative z-10 text-[9px] sm:text-[10px] font-sans font-black text-rose-100 mt-0.5">
                                      مقفلة حتى حل أخرى
                                    </span>
                                  )}

                                  {isSelected && (
                                    <span className="absolute top-1 right-1.5 bg-amber-300 text-slate-950 text-[9px] font-black px-1.5 py-0.2 rounded-full shadow flex items-center gap-0.5 z-10">
                                      <Hammer className="w-2.5 h-2.5" />
                                      <span>مختارة</span>
                                    </span>
                                  )}
                                </motion.div>
                              </button>
                            );
                          })}

                          {!isOddRow && halfCap}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* قاعدة الجدار الحجرية السفلية */}
                <div className="h-3 sm:h-4 mx-1 rounded-b-xl bg-gradient-to-b from-stone-700 to-stone-900 border-t border-stone-500/40 border-b-2 border-black shadow-xl" />
              </div>

              {/* حطام الطوب المتناثر عند الكسر */}
              <AnimatePresence>
                {debris.map(piece => (
                  <motion.span
                    key={piece.id}
                    initial={{ x: 0, y: 0, rotate: 0, opacity: 1, scale: 1 }}
                    animate={{ x: piece.dx, y: piece.dy, rotate: piece.rot, opacity: 0, scale: 0.45 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.55, ease: 'easeOut' }}
                    style={{ left: `${piece.xPct}%`, top: `${piece.yPct}%` }}
                    className={`absolute w-3.5 h-2.5 rounded-sm pointer-events-none z-35 shadow ${piece.bgClass}`}
                  />
                ))}
              </AnimatePresence>

              {/* شظايا النقاط الطائرة فوق الطوبة عند كسرها */}
              <AnimatePresence>
                {popups.map(p => (
                  <motion.div
                    key={p.id}
                    initial={{ opacity: 1, scale: 0.7, y: 0 }}
                    animate={{ opacity: 0, scale: 1.35, y: -30 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.6 }}
                    style={{ left: `${p.xPct}%`, top: `${p.yPct}%` }}
                    className={`absolute -translate-x-1/2 pointer-events-none z-40 px-2.5 py-1 rounded-xl font-mono font-black text-sm shadow-xl border ${
                      p.isHit
                        ? 'bg-emerald-400 text-slate-950 border-white'
                        : 'bg-rose-600 text-white border-rose-200'
                    }`}
                  >
                    {p.label}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            {/* شريط الإجابة المدمج أسفل الجدار — لا يغطي أي طوبة أو مسألة أبداً */}
            <div className="bg-slate-900 border-2 border-violet-500/40 rounded-2xl p-2 shadow-xl shrink-0">
              {activeBrick ? (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-2">
                  <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-xl border border-slate-800 shrink-0">
                    <span className="text-[11px] font-black text-amber-400">الطوبة المختارة:</span>
                    <span dir="ltr" className="text-xl sm:text-2xl font-black font-mono text-white tracking-wider">
                      {activeBrick.question.text} = ؟
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2 w-full sm:flex-1 max-w-2xl">
                    {activeBrick.question.options.map((opt, oIdx) => (
                      <button
                        key={oIdx}
                        type="button"
                        onClick={() => handleAnswerBrick(activeBrick, opt)}
                        className="py-2 sm:py-2.5 rounded-xl bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-white border-2 border-slate-600 hover:border-amber-200 font-mono font-black text-lg sm:text-2xl transition-all active:scale-95 cursor-pointer shadow"
                      >
                        {toHindi(opt)}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="py-1.5 text-center text-xs sm:text-sm font-black text-slate-300">
                  اضغط على أي طوبة سليمة من الجدار لإظهار خياراتها هنا وتدميرها!
                </div>
              )}
            </div>
          </div>
        )}

        {phase === 'finished' && (
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-2xl bg-slate-900/95 border border-slate-800 p-6 rounded-3xl shadow-2xl space-y-5 text-center my-auto"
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
                بطل تحطيم الجدران يا {studentName}! 🧱
              </h2>
              <p className="text-xs text-slate-400 font-bold mt-1">
                تم تحطيم جدار الطوب الكامل ({toHindi(wallSize)} طوبة) في {toHindi(elapsedSec)} ثانية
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
                <span className="text-[11px] text-slate-400 font-sans block">الطوب / الأخطاء</span>
                <span className="text-base font-black text-white">
                  {toHindi(wallSize)} / {toHindi(wrongCount)}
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
                className="flex-1 min-w-[160px] py-3 rounded-2xl bg-gradient-to-r from-violet-500 to-cyan-500 text-white font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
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

      <footer className="py-1 text-center border-t border-slate-900 bg-slate-950/60 shrink-0">
        <span className="text-[11px] text-slate-300 font-bold">
          <span className="text-amber-400 font-black">مدارس رياض الإبداع</span>
          <span className="mx-2 text-slate-600">•</span>
          <span>أ/ أسامة إبراهيم</span>
        </span>
      </footer>
    </div>
  );
};
