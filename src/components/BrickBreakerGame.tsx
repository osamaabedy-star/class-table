/**
 * المرحلة ٧: لعبة تدمير جدار الطوب التفاعلية
 * جدار كامل مرصوص من الطوب، كل طوبة تحمل مسألة، وعند الوقوف عليها تظهر الخيارات:
 * - الإجابة الصحيحة تحطم الطوبة وتفتح أي طوب أحمر مقفل!
 * - الإجابة الخاطئة تحول الطوبة للون الأحمر وتقفلها حتى تُحل طوبة أخرى صحيحة!
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Flame,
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

type BallSpeed = 'normal' | 'fast';
type WallSize = 12 | 16 | 20;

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

interface MistakeLog {
  question: string;
  correctAnswer: number;
}

const playBrickBreakSound = (enabled: boolean) => {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(560, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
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
  backLabel = 'خريطة المراحل',
  stageNumber = 7,
  initialTrack = 'mul_div',
  onStageComplete,
  onNextStage
}) => {
  const [phase, setPhase] = useState<'setup' | 'playing' | 'finished'>('setup');
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const [studentName, setStudentName] = useState<string>('بطل الكرات');
  const [mathTrack, setMathTrack] = useState<MathTrack>(initialTrack);
  const [selectedTables, setSelectedTables] = useState<number[]>([2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const [opMode, setOpMode] = useState<MulDivOpMode>('mixed');
  const [addSubConfig, setAddSubConfig] = useState<AddSubConfig>(DEFAULT_ADD_SUB_CONFIG);
  const [wallSize, setWallSize] = useState<WallSize>(12);
  const [ballSpeed, setBallSpeed] = useState<BallSpeed>('normal');

  const [bricks, setBricks] = useState<WallBrick[]>([]);
  const [activeBrickId, setActiveBrickId] = useState<string | null>(null);
  const [paddleX, setPaddleX] = useState<number>(50);
  const [ballPos, setBallPos] = useState<{ x: number; y: number; scale: number }>({
    x: 50,
    y: 86,
    scale: 1
  });
  const [isBallFlying, setIsBallFlying] = useState<boolean>(false);

  const [score, setScore] = useState<number>(0);
  const [attemptsCount, setAttemptsCount] = useState<number>(0);
  const [wrongCount, setWrongCount] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong' | 'unlock'; text: string } | null>(null);
  const [popups, setPopups] = useState<ShardPopup[]>([]);
  const [mistakes, setMistakes] = useState<MistakeLog[]>([]);

  const bricksRef = useRef<WallBrick[]>([]);
  const lockedRef = useRef<boolean>(false);
  const startTimeRef = useRef<number>(Date.now());
  const unlockTimerRef = useRef<number | null>(null);

  useEffect(() => {
    sounds.enabled = soundOn;
  }, [soundOn]);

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
  const rowsCount = wallSize === 12 ? 3 : 4;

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
      const yPct = 10 + row * 13.5;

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
    setActiveBrickId(null);
    setPaddleX(50);
    setBallPos({ x: 50, y: 86, scale: 1 });
    setIsBallFlying(false);
    setScore(0);
    setAttemptsCount(0);
    setWrongCount(0);
    setStreak(0);
    setElapsedSec(0);
    setFeedback(null);
    setPopups([]);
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
      setFeedback({
        type: 'wrong',
        text: 'هذه الطوبة مقفلة باللون الأحمر 🔒 — أجب عن طوبة أخرى بشكل صحيح لفتحها!'
      });
      return;
    }
    setActiveBrickId(brick.id);
    setPaddleX(brick.xPct);
  };

  const handleAnswerBrick = (brick: WallBrick, selectedVal: number) => {
    if (phase !== 'playing' || lockedRef.current || brick.status !== 'intact') return;
    lockedRef.current = true;
    setActiveBrickId(null);

    const isHit = selectedVal === brick.question.answer;
    setPaddleX(brick.xPct);
    setIsBallFlying(true);
    setBallPos({ x: brick.xPct, y: Math.min(62, brick.yPct + 8), scale: 1.15 });
    setAttemptsCount(prev => prev + 1);

    const flightMs = ballSpeed === 'fast' ? 140 : 190;
    const popId = `${brick.id}-${Date.now()}`;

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

      const remainingIntactAfter = nextBricks.filter(b => b.status === 'intact').length;
      const remainingBrokenAfter = nextBricks.filter(b => b.status === 'broken').length;

      if (isHit) {
        const newStreak = streak + 1;
        const bonus = newStreak >= 3 ? 15 : 10;
        setScore(prev => prev + bonus);
        setStreak(newStreak);
        setPopups(prev => [
          ...prev,
          { id: popId, xPct: brick.xPct, yPct: brick.yPct + 4, isHit: true, label: `+${toHindi(bonus)} 💥` }
        ]);
        setFeedback({
          type: hadRedUnlocked ? 'unlock' : 'correct',
          text: hadRedUnlocked
            ? 'إجابة صحيحة! 💥 انكسرت الطوبة وتم فتح الطوب الأحمر 🔓'
            : newStreak >= 3
            ? `تحطيم متسلسل ×${toHindi(newStreak)}! 🔥`
            : 'أحسنت! انكسرت الطوبة 💥'
        });
        sounds.playCorrect();
        playBrickBreakSound(soundOn);
        setBallPos({ x: brick.xPct, y: Math.max(6, brick.yPct - 4), scale: 0.9 });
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
          { id: popId, xPct: brick.xPct, yPct: brick.yPct + 4, isHit: false, label: '🔒 قُفلت' }
        ]);
        setFeedback({
          type: 'wrong',
          text: `خطأ! تحولت الطوبة للأحمر 🔒 وتُفتح عند حل طوبة أخرى صحيحة`
        });
        sounds.playWrong();
        setBallPos({ x: brick.xPct, y: 74, scale: 1 });
      }

      // فحص بعد التحديث
      setTimeout(() => {
        setPopups(prev => prev.filter(p => p.id !== popId));
      }, 850);

      setTimeout(() => {
        setBallPos({ x: brick.xPct, y: 86, scale: 1 });
        setIsBallFlying(false);

        if (remainingBrokenAfter >= wallSize) {
          finishGame(isHit ? wrongCount : wrongCount + 1, wallSize);
          return;
        }

        // حماية من الانغلاق الكامل إذا أصبحت كل الطوب المتبقي حمراء (لا توجد طوبة سليمة لفتحها)
        if (!isHit && remainingIntactAfter === 0) {
          setFeedback({
            type: 'unlock',
            text: 'لا توجد طوبات سليمة أخرى — جاري إعادة فتح الطوب الأحمر للمحاولة 🔓'
          });
          unlockTimerRef.current = window.setTimeout(() => {
            const reopened = bricksRef.current.map(b =>
              b.status === 'locked_red' ? { ...b, status: 'intact' as const } : b
            );
            bricksRef.current = reopened;
            setBricks(reopened);
            lockedRef.current = false;
          }, 950);
          return;
        }

        lockedRef.current = false;
      }, isHit ? (ballSpeed === 'fast' ? 320 : 420) : 520);
    }, flightMs);
  };

  const brokenCount = bricks.filter(b => b.status === 'broken').length;
  const redLockedCount = bricks.filter(b => b.status === 'locked_red').length;
  const activeBrick = bricks.find(b => b.id === activeBrickId && b.status === 'intact') || null;

  const accuracy = attemptsCount > 0 ? Math.round(((attemptsCount - wrongCount) / attemptsCount) * 100) : 100;
  const earnedStars = accuracy >= 85 ? 3 : accuracy >= 60 ? 2 : 1;

  const brickColors: Record<WallBrick['color'], string> = {
    cyan: 'from-cyan-500 to-sky-700 border-cyan-300/80 text-white shadow-cyan-500/25',
    violet: 'from-violet-500 to-indigo-700 border-violet-300/80 text-white shadow-violet-500/25',
    emerald: 'from-emerald-500 to-teal-700 border-emerald-300/80 text-white shadow-emerald-500/25',
    amber: 'from-amber-500 to-orange-600 border-amber-300/80 text-slate-950 shadow-amber-500/25',
    sky: 'from-blue-500 to-indigo-700 border-sky-300/80 text-white shadow-blue-500/25'
  };

  return (
    <div
      className={`${
        phase === 'playing' ? 'h-dvh max-h-dvh overflow-hidden' : 'min-h-screen'
      } bg-slate-950 text-white font-sans flex flex-col justify-between dir-rtl`}
    >
      <header className="border-b border-slate-800 bg-slate-950/90 backdrop-blur-md py-2 px-4 md:px-6 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              sounds.playTap();
              onBack();
            }}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>{backLabel}</span>
          </button>
          <h2 className="text-sm sm:text-base font-black text-white font-['El_Messiri',serif] whitespace-nowrap">
            المرحلة {toHindi(stageNumber)}: 🧱 تدمير جدار الطوب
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
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Settings className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">الإعدادات</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
            className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4 text-cyan-400" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setSoundOn(!soundOn)}
            className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main
        className={`flex-1 min-h-0 flex flex-col items-center ${
          phase === 'playing' ? 'justify-stretch p-2 sm:p-3 max-w-7xl' : 'justify-center p-3 sm:p-5 max-w-6xl'
        } mx-auto w-full`}
      >
        {phase === 'setup' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-2xl bg-slate-900/95 border border-slate-800 p-4 sm:p-5 rounded-3xl shadow-2xl space-y-3.5 my-auto"
          >
            <div className="text-center space-y-1 pb-2 border-b border-slate-800">
              <span className="text-[11px] font-black text-violet-400 block">
                المرحلة السابعة · جدار الطوب الكريستالي
              </span>
              <h1 className="text-lg sm:text-xl font-black text-white font-['El_Messiri',serif]">
                🧱 إعداد لعبة تدمير جدار الطوب
              </h1>
              <p className="text-[11px] text-slate-400 font-bold">
                قف على أي طوبة لإظهار الخيارات — الصواب يكسرها والخطأ يقفلها بالأحمر حتى تحل أخرى!
              </p>
            </div>

            <div className="bg-slate-950/70 px-3 py-2 rounded-xl border border-slate-800 flex items-center gap-2">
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
                <span className="text-[11px] font-black text-violet-400 block">
                  حجم الجدار ({toHindi(wallSize)} طوبة):
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {[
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

              <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
                <span className="text-[11px] font-black text-amber-400 block">سرعة الكرة:</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: 'normal', label: 'قياسي' },
                    { id: 'fast', label: 'صاروخي ⚡' }
                  ].map(sp => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => {
                        sounds.playTap();
                        setBallSpeed(sp.id as BallSpeed);
                      }}
                      className={`py-1.5 rounded-lg text-xs font-black border cursor-pointer ${
                        ballSpeed === sp.id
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
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-violet-500 via-indigo-500 to-cyan-500 hover:from-violet-400 hover:to-cyan-400 text-white font-black text-sm sm:text-base shadow-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>ابدأ تدمير الجدار 🧱</span>
            </button>
          </motion.div>
        )}

        {phase === 'playing' && (
          <div className="w-full flex-1 min-h-0 flex flex-col gap-2">
            {/* شريط الحالة المدمج */}
            <div className="bg-slate-900/95 border border-slate-800 rounded-2xl px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 shadow-lg shrink-0">
              <div className="flex items-center gap-2.5 text-xs font-black">
                <span className="bg-violet-500/20 text-violet-300 border border-violet-500/35 px-2.5 py-1 rounded-xl font-mono">
                  المُحطّم: {toHindi(brokenCount)} / {toHindi(wallSize)}
                </span>
                <span className="text-amber-400 font-mono flex items-center gap-1">
                  <Trophy className="w-4 h-4" />
                  <span>{toHindi(score)} نقطة</span>
                </span>
                {redLockedCount > 0 && (
                  <span className="bg-rose-500/15 text-rose-300 border border-rose-500/35 px-2 py-0.5 rounded-lg font-mono flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>مقفل: {toHindi(redLockedCount)}</span>
                  </span>
                )}
                {streak > 1 && (
                  <span className="text-orange-400 flex items-center gap-1">
                    <Flame className="w-4 h-4 fill-current" />
                    <span>×{toHindi(streak)}</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3 text-xs font-mono font-bold text-slate-300">
                <span className="hidden md:inline font-sans text-[11px] text-cyan-300">
                  {activeBrick
                    ? `اختر إجابة: ${activeBrick.question.text}`
                    : 'قف بالماوس أو اضغط على أي طوبة لإظهار خياراتها'}
                </span>
                <span className="flex items-center gap-1">
                  <Timer className="w-4 h-4 text-violet-400" />
                  <span>{toHindi(elapsedSec)} ث</span>
                </span>
              </div>
            </div>

            {/* ساحة جدار الطوب الكاملة (تملأ الشاشة بدون تمرير) */}
            <div
              dir="ltr"
              onMouseLeave={() => setActiveBrickId(null)}
              className="relative flex-1 min-h-0 w-full rounded-3xl overflow-hidden border-2 border-violet-500/45 shadow-2xl bg-gradient-to-b from-slate-950 via-indigo-950/90 to-slate-950 select-none flex flex-col justify-between p-3 sm:p-4"
            >
              {/* نجوم وتوهج فضائي */}
              <div
                className="absolute inset-0 opacity-40 pointer-events-none"
                style={{
                  backgroundImage:
                    'radial-gradient(1.5px 1.5px at 20% 25%, #ffffff, transparent), radial-gradient(2px 2px at 55% 15%, #c4b5fd, transparent), radial-gradient(1.5px 1.5px at 82% 35%, #67e8f9, transparent)',
                  backgroundSize: '320px 240px'
                }}
              />

              {/* خط التصويب الليزري من المنصة نحو الطوبة النشطة */}
              {activeBrick && (
                <div
                  style={{
                    left: `${activeBrick.xPct}%`,
                    top: `${Math.min(58, (activeBrick.row + 1) * 14)}%`,
                    bottom: '10%'
                  }}
                  className="absolute -translate-x-1/2 w-[2px] bg-gradient-to-t from-cyan-400 via-amber-300/60 to-transparent pointer-events-none z-10 opacity-75"
                />
              )}

              {/* جدار الطوب المرصوص الكبير (بنقشة البناء المتداخلة) */}
              <div className="relative z-20 w-full max-w-5xl mx-auto space-y-1.5 sm:space-y-2 pt-1">
                {Array.from({ length: rowsCount }).map((_, rIdx) => {
                  const rowBricks = bricks.filter(b => b.row === rIdx);
                  const isStaggered = rIdx % 2 === 1;
                  return (
                    <div
                      key={rIdx}
                      className={`grid ${
                        colsCount === 5 ? 'grid-cols-5' : 'grid-cols-4'
                      } gap-1.5 sm:gap-2.5 transition-all ${
                        isStaggered ? 'pl-3 sm:pl-6' : 'pr-3 sm:pr-6'
                      }`}
                    >
                      {rowBricks.map(brick => {
                        const isSelected = activeBrickId === brick.id && brick.status === 'intact';
                        const isRed = brick.status === 'locked_red';
                        const isBroken = brick.status === 'broken';

                        const alignClass =
                          brick.col === 0
                            ? 'left-0'
                            : brick.col === colsCount - 1
                            ? 'right-0'
                            : 'left-1/2 -translate-x-1/2';

                        return (
                          <div
                            key={brick.id}
                            onMouseEnter={() => {
                              if (brick.status === 'intact' && !lockedRef.current) {
                                setActiveBrickId(brick.id);
                                setPaddleX(brick.xPct);
                              }
                            }}
                            onClick={() => handleBrickSelect(brick)}
                            className={`relative ${isSelected ? 'z-40' : 'z-20'}`}
                          >
                            {/* جسم الطوبة الواحدة */}
                            <motion.div
                              animate={
                                isBroken
                                  ? { scale: 0.5, opacity: 0 }
                                  : isRed
                                  ? { x: [0, -5, 5, -3, 3, 0] }
                                  : isSelected
                                  ? { scale: 1.04 }
                                  : { scale: 1, opacity: 1 }
                              }
                              transition={{ duration: 0.22 }}
                              className={`h-14 sm:h-[66px] lg:h-[72px] rounded-xl border-2 flex flex-col items-center justify-center relative transition-all shadow-lg ${
                                isBroken
                                  ? 'pointer-events-none opacity-0 border-dashed border-slate-800'
                                  : isRed
                                  ? 'bg-gradient-to-b from-rose-600 to-red-800 border-rose-300 text-white cursor-not-allowed shadow-rose-600/35'
                                  : isSelected
                                  ? `bg-gradient-to-b ${brickColors[brick.color]} ring-3 ring-amber-300 border-white cursor-pointer`
                                  : `bg-gradient-to-b ${brickColors[brick.color]} cursor-pointer hover:brightness-110`
                              }`}
                            >
                              {/* لمعة الطوب العلوية + خط المونة */}
                              {!isBroken && (
                                <div className="absolute top-1 inset-x-2 h-1 rounded-full bg-white/30 pointer-events-none" />
                              )}

                              {!isBroken && (
                                <div className="flex items-center justify-center gap-1.5 px-1">
                                  {isRed && <Lock className="w-4 h-4 text-rose-200 shrink-0" />}
                                  <span className="font-mono font-black text-base sm:text-xl lg:text-2xl drop-shadow tracking-wide">
                                    {brick.question.text}
                                  </span>
                                </div>
                              )}

                              {isRed && (
                                <span className="text-[9px] sm:text-[10px] font-sans font-black text-rose-100 mt-0.5">
                                  مقفلة حتى حل أخرى
                                </span>
                              )}
                            </motion.div>

                            {/* نافذة الخيارات المنبثقة عند الوقوف أو الضغط على المسألة */}
                            <AnimatePresence>
                              {isSelected && (
                                <motion.div
                                  initial={{ opacity: 0, y: -6, scale: 0.94 }}
                                  animate={{ opacity: 1, y: 0, scale: 1 }}
                                  exit={{ opacity: 0, y: -4, scale: 0.94 }}
                                  transition={{ duration: 0.14 }}
                                  className={`absolute top-full pt-1.5 ${alignClass} w-44 sm:w-52 z-50`}
                                  onClick={e => e.stopPropagation()}
                                >
                                  <div className="bg-slate-900/98 border-2 border-amber-400 rounded-2xl p-2 shadow-[0_14px_34px_rgba(0,0,0,0.85)] backdrop-blur-md space-y-1.5">
                                    <div
                                      dir="rtl"
                                      className="text-[10px] font-black text-amber-300 text-center border-b border-slate-800 pb-1"
                                    >
                                      اختر ناتج <span dir="ltr" className="font-mono text-white mx-1">{brick.question.text}</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-1.5">
                                      {brick.question.options.map((opt, oIdx) => (
                                        <button
                                          key={oIdx}
                                          type="button"
                                          onClick={e => {
                                            e.stopPropagation();
                                            handleAnswerBrick(brick, opt);
                                          }}
                                          className="py-1.5 px-2 rounded-xl bg-slate-800 hover:bg-amber-400 hover:text-slate-950 text-white border border-slate-600 hover:border-amber-200 font-mono font-black text-sm sm:text-base transition-all active:scale-95 cursor-pointer shadow"
                                        >
                                          {toHindi(opt)}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>

              {/* كرة الطاقة الذهبية المتحركة */}
              <motion.div
                animate={{
                  left: `${ballPos.x}%`,
                  top: `${ballPos.y}%`,
                  scale: ballPos.scale
                }}
                transition={{
                  type: 'spring',
                  stiffness: ballSpeed === 'fast' ? 320 : 230,
                  damping: 20
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none z-30"
              >
                <div
                  className={`w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-gradient-to-br from-yellow-200 via-amber-400 to-orange-500 border-2 border-white shadow-[0_0_22px_rgba(251,191,36,0.95)] ${
                    isBallFlying ? 'ring-4 ring-amber-300/45' : ''
                  }`}
                />
              </motion.div>

              {/* المنصة المعدنية المضيئة أسفل الساحة */}
              <motion.div
                animate={{ left: `${paddleX}%` }}
                transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                style={{ bottom: '6%' }}
                className="absolute -translate-x-1/2 pointer-events-none z-20"
              >
                <div className="w-28 sm:w-36 h-4 rounded-full bg-gradient-to-r from-cyan-400 via-sky-300 to-cyan-400 border-2 border-white shadow-[0_0_20px_rgba(34,211,238,0.8)]" />
              </motion.div>

              {/* شظايا النقاط الطائرة */}
              <AnimatePresence>
                {popups.map(p => (
                  <motion.div
                    key={p.id}
                    initial={{ opacity: 1, scale: 0.6, y: 0 }}
                    animate={{ opacity: 0, scale: 1.35, y: -28 }}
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

              {/* تنبيه سريع أعلى المنصة */}
              <AnimatePresence>
                {feedback && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    dir="rtl"
                    className={`absolute bottom-14 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-xl text-xs font-black border shadow-xl flex items-center gap-1.5 z-40 whitespace-nowrap max-w-[92%] truncate ${
                      feedback.type === 'unlock'
                        ? 'bg-cyan-400 text-slate-950 border-white'
                        : feedback.type === 'correct'
                        ? 'bg-emerald-500 text-slate-950 border-emerald-200'
                        : 'bg-rose-600 text-white border-rose-300'
                    }`}
                  >
                    {feedback.type === 'unlock' ? (
                      <Unlock className="w-4 h-4 shrink-0" />
                    ) : feedback.type === 'correct' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span className="truncate">{feedback.text}</span>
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

      <footer className="py-1.5 text-center border-t border-slate-900 bg-slate-950/60 shrink-0">
        <span className="text-[11px] text-slate-300 font-bold">
          <span className="text-amber-400 font-black">مدارس رياض الإبداع</span>
          <span className="mx-2 text-slate-600">•</span>
          <span>أ/ أسامة إبراهيم</span>
        </span>
      </footer>
    </div>
  );
};
