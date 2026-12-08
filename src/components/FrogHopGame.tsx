/**
 * المرحلة ٥: لعبة قفز الضفدع عبر النهر لجدول الضرب والقسمة
 * يقفز الضفدع بين أوراق الزنبق المضيئة نحو الضفة الذهبية باختيار الناتج الصحيح!
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Award,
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

interface FrogHopGameProps {
  onBack: () => void;
  backLabel?: string;
  stageNumber?: number;
  initialTrack?: MathTrack;
  onStageComplete?: (stars: number) => void;
  onNextStage?: () => void;
}

type RiverPace = 'calm' | 'medium' | 'fast';
type FrogQuestion = GeneratedMathQuestion;

interface LilyPadTarget {
  id: string;
  value: number;
  isCorrect: boolean;
  x: number; // 18..82 %
  y: number; // 28..72 %
  state: 'idle' | 'landed' | 'sunk';
}

interface HopPopup {
  id: string;
  x: number;
  y: number;
  isHit: boolean;
  label: string;
}

interface MistakeLog {
  question: string;
  correctAnswer: number;
}

const playFrogJumpSound = (enabled: boolean) => {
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
    osc.frequency.setValueAtTime(240, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(640, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.11, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.19);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
    setTimeout(() => ctx.close().catch(() => {}), 260);
  } catch {
    // ignore audio failure
  }
};

const CartoonFrogSvg: React.FC<{ jumping: boolean; sunk: boolean }> = ({ jumping, sunk }) => (
  <motion.svg
    width="66"
    height="58"
    viewBox="0 0 72 64"
    fill="none"
    animate={
      jumping
        ? { scale: [1, 1.18, 1], rotate: [0, -6, 0] }
        : sunk
        ? { rotate: [-10, 10, 0], y: [0, 4, 0] }
        : { y: [0, -2.5, 0] }
    }
    transition={{
      duration: jumping ? 0.36 : sunk ? 0.32 : 1.3,
      repeat: jumping || sunk ? 0 : Infinity
    }}
    className="drop-shadow-[0_8px_10px_rgba(0,0,0,0.65)]"
  >
    {/* الأرجل الخلفية */}
    <ellipse cx="18" cy="46" rx="10" ry="7" fill="#15803d" stroke="#052e16" strokeWidth="1.8" />
    <ellipse cx="54" cy="46" rx="10" ry="7" fill="#15803d" stroke="#052e16" strokeWidth="1.8" />
    {/* الجسم */}
    <ellipse cx="36" cy="37" rx="20" ry="16" fill="#4ade80" stroke="#052e16" strokeWidth="2" />
    {/* البطن */}
    <ellipse cx="36" cy="41" rx="12.5" ry="10" fill="#fef08a" opacity="0.92" />
    {/* الخدود الوردية */}
    <circle cx="22" cy="31" r="3" fill="#fb7185" opacity="0.6" />
    <circle cx="50" cy="31" r="3" fill="#fb7185" opacity="0.6" />
    {/* العيون البارزة */}
    <circle cx="25" cy="17" r="8" fill="#4ade80" stroke="#052e16" strokeWidth="2" />
    <circle cx="47" cy="17" r="8" fill="#4ade80" stroke="#052e16" strokeWidth="2" />
    <circle cx="25" cy="16.5" r="5" fill="#ffffff" />
    <circle cx="47" cy="16.5" r="5" fill="#ffffff" />
    <circle cx="26" cy="16" r="2.6" fill="#0f172a" />
    <circle cx="48" cy="16" r="2.6" fill="#0f172a" />
    <circle cx="27" cy="15" r="0.9" fill="#ffffff" />
    <circle cx="49" cy="15" r="0.9" fill="#ffffff" />
    {/* الابتسامة */}
    <path d="M27 32 Q36 39 45 32" stroke="#052e16" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    {/* الأرجل الأمامية */}
    <path d="M23 44 L19 54 M23 44 L26 54" stroke="#16a34a" strokeWidth="4" strokeLinecap="round" />
    <path d="M49 44 L46 54 M49 44 L53 54" stroke="#16a34a" strokeWidth="4" strokeLinecap="round" />
  </motion.svg>
);

export const FrogHopGame: React.FC<FrogHopGameProps> = ({
  onBack,
  backLabel = 'خريطة المراحل',
  stageNumber = 5,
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
  const [studentName, setStudentName] = useState<string>('بطل القفز');
  const [mathTrack, setMathTrack] = useState<MathTrack>(initialTrack);
  const [selectedTables, setSelectedTables] = useState<number[]>([2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const [opMode, setOpMode] = useState<MulDivOpMode>('mixed');
  const [addSubConfig, setAddSubConfig] = useState<AddSubConfig>(DEFAULT_ADD_SUB_CONFIG);
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [riverPace, setRiverPace] = useState<RiverPace>('medium');

  const [questions, setQuestions] = useState<FrogQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [pads, setPads] = useState<LilyPadTarget[]>([]);
  const [frogPos, setFrogPos] = useState<{ x: number; y: number }>({ x: 50, y: 84 });
  const [frogJumping, setFrogJumping] = useState<boolean>(false);
  const [frogSunk, setFrogSunk] = useState<boolean>(false);

  const [score, setScore] = useState<number>(0);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [wrongCount, setWrongCount] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong'; text: string } | null>(null);
  const [popups, setPopups] = useState<HopPopup[]>([]);
  const [mistakes, setMistakes] = useState<MistakeLog[]>([]);

  const lockedRef = useRef<boolean>(false);
  const startTimeRef = useRef<number>(Date.now());

  useEffect(() => {
    sounds.enabled = soundOn;
  }, [soundOn]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const id = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 300);
    return () => clearInterval(id);
  }, [phase]);

  const buildQuestions = useCallback(
    (count: number): FrogQuestion[] => {
      if (mathTrack === 'add_sub') {
        return generateAddSubQuestions(addSubConfig, count, 4);
      }
      return generateMulDivQuestions(selectedTables, opMode, count, 4, 12);
    },
    [mathTrack, addSubConfig, selectedTables, opMode]
  );

  const spawnPadsForQuestion = useCallback((q: FrogQuestion, qIdx: number) => {
    const spots = [
      { x: 18, y: 54 },
      { x: 39, y: 39 },
      { x: 61, y: 40 },
      { x: 82, y: 54 }
    ].sort(() => Math.random() - 0.5);

    setPads(
      q.options.map((val, i) => ({
        id: `pad-${qIdx}-${i}`,
        value: val,
        isCorrect: val === q.answer,
        x: spots[i].x,
        y: spots[i].y,
        state: 'idle'
      }))
    );
    setFrogPos({ x: 50, y: 81 });
    setFrogJumping(false);
    setFrogSunk(false);
  }, []);

  const startGame = () => {
    sounds.playTap();
    const safeCount = Math.max(5, Math.min(30, questionCount || 10));
    const list = buildQuestions(safeCount);
    setQuestions(list);
    setCurrentIndex(0);
    setScore(0);
    setCorrectCount(0);
    setWrongCount(0);
    setStreak(0);
    setElapsedSec(0);
    setFeedback(null);
    setPopups([]);
    setMistakes([]);
    lockedRef.current = false;
    startTimeRef.current = Date.now();
    if (list[0]) spawnPadsForQuestion(list[0], 0);
    setPhase('playing');
  };

  const finishGame = useCallback(
    (finalCorrect: number, totalQ: number) => {
      setPhase('finished');
      sounds.playFanfare();
      confetti({ particleCount: 130, spread: 85, origin: { y: 0.55 } });
      if (onStageComplete) {
        const ratio = totalQ > 0 ? finalCorrect / totalQ : 0;
        const stars = ratio >= 0.85 ? 3 : ratio >= 0.6 ? 2 : 1;
        onStageComplete(stars);
      }
    },
    [onStageComplete]
  );

  const handleHopToPad = (pad: LilyPadTarget) => {
    if (phase !== 'playing' || lockedRef.current) return;
    const currentQ = questions[currentIndex];
    if (!currentQ) return;

    lockedRef.current = true;
    const isRight = pad.isCorrect;

    setFrogJumping(true);
    setFrogPos({ x: pad.x, y: pad.y - 6 });
    playFrogJumpSound(soundOn);

    setPads(prev =>
      prev.map(p => (p.id === pad.id ? { ...p, state: isRight ? 'landed' : 'sunk' } : p))
    );

    const popId = `${pad.id}-${Date.now()}`;
    let nextCorrect = correctCount;

    setTimeout(() => {
      setFrogJumping(false);
      if (isRight) {
        nextCorrect = correctCount + 1;
        const newStreak = streak + 1;
        const bonus = newStreak >= 3 ? 15 : 10;
        setScore(prev => prev + bonus);
        setCorrectCount(nextCorrect);
        setStreak(newStreak);
        setPopups(prev => [
          ...prev,
          { id: popId, x: pad.x, y: pad.y - 14, isHit: true, label: `+${toHindi(bonus)} 🐸` }
        ]);
        setFeedback({
          type: 'correct',
          text: newStreak >= 3 ? `قفزة بطولية! تتابع ×${toHindi(newStreak)} 🔥` : 'قفزة موفقة! 🌿'
        });
        sounds.playCorrect();
      } else {
        setFrogSunk(true);
        setWrongCount(prev => prev + 1);
        setStreak(0);
        setMistakes(prev => [...prev, { question: currentQ.text, correctAnswer: currentQ.answer }]);
        setPopups(prev => [
          ...prev,
          { id: popId, x: pad.x, y: pad.y - 12, isHit: false, label: '💦 خطأ' }
        ]);
        setFeedback({
          type: 'wrong',
          text: `غاصت الورقة! الصحيح: ${currentQ.text} = ${toHindi(currentQ.answer)}`
        });
        sounds.playWrong();
      }
    }, 180);

    setTimeout(() => {
      setPopups(prev => prev.filter(p => p.id !== popId));
    }, 820);

    const delayMs = riverPace === 'fast' ? (isRight ? 540 : 880) : isRight ? 680 : 1050;
    setTimeout(() => {
      const nextIdx = currentIndex + 1;
      if (nextIdx < questions.length) {
        setCurrentIndex(nextIdx);
        setFeedback(null);
        spawnPadsForQuestion(questions[nextIdx], nextIdx);
        lockedRef.current = false;
      } else {
        finishGame(nextCorrect, questions.length);
      }
    }, delayMs);
  };

  const currentQ = questions[currentIndex];
  const accuracy = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
  const earnedStars = accuracy >= 85 ? 3 : accuracy >= 60 ? 2 : 1;
  const riverProgressPct =
    questions.length > 0 ? Math.round(((currentIndex + (lockedRef.current ? 1 : 0)) / questions.length) * 100) : 0;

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
            المرحلة {toHindi(stageNumber)}: 🐸 قفز الضفدع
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
        className={`flex-1 min-h-0 flex flex-col items-center mx-auto w-full ${
          phase === 'playing'
            ? 'justify-stretch p-2 sm:p-3 max-w-6xl'
            : 'justify-center p-3 sm:p-5 max-w-6xl my-auto'
        }`}
      >
        {phase === 'setup' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-2xl bg-slate-900/95 border border-slate-800 p-4 sm:p-5 rounded-3xl shadow-2xl space-y-3.5"
          >
            <div className="text-center space-y-1 pb-2 border-b border-slate-800">
              <span className="text-[11px] font-black text-lime-400 block">
                المرحلة الخامسة · عبور النهر المضيء
              </span>
              <h1 className="text-lg sm:text-xl font-black text-white font-['El_Messiri',serif]">
                🐸 إعداد لعبة قفز الضفدع
              </h1>
            </div>

            <div className="bg-slate-950/70 px-3 py-2 rounded-xl border border-slate-800 flex items-center gap-2">
              <label className="text-[11px] font-black text-lime-400 whitespace-nowrap shrink-0">اسم اللاعب:</label>
              <input
                type="text"
                value={studentName}
                onChange={e => setStudentName(e.target.value)}
                placeholder="الاسم..."
                className="flex-1 min-w-0 bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs font-bold text-white outline-none focus:border-lime-400"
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
                <span className="text-[11px] font-black text-lime-400 block">
                  عدد القفزات ({toHindi(questionCount)}):
                </span>
                <div className="grid grid-cols-4 gap-1">
                  {[8, 10, 12, 15].map(cnt => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => {
                        sounds.playTap();
                        setQuestionCount(cnt);
                      }}
                      className={`py-1.5 rounded-lg text-xs font-black font-mono border cursor-pointer ${
                        questionCount === cnt
                          ? 'bg-lime-400 text-slate-950 border-lime-300'
                          : 'bg-slate-900 text-slate-400 border-slate-800'
                      }`}
                    >
                      {toHindi(cnt)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
                <span className="text-[11px] font-black text-amber-400 block">إيقاع القفز:</span>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { id: 'calm', label: 'هادئ' },
                    { id: 'medium', label: 'متوسط' },
                    { id: 'fast', label: 'سريع' }
                  ].map(sp => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => {
                        sounds.playTap();
                        setRiverPace(sp.id as RiverPace);
                      }}
                      className={`py-1.5 rounded-lg text-xs font-black border cursor-pointer ${
                        riverPace === sp.id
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
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-lime-500 via-emerald-400 to-teal-400 hover:from-lime-400 hover:to-teal-300 text-slate-950 font-black text-sm sm:text-base shadow-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>ابدأ عبور النهر 🐸</span>
            </button>
          </motion.div>
        )}

        {phase === 'playing' && currentQ && (
          <div className="w-full flex-1 min-h-0 flex flex-col gap-2">
            {/* شريط التقدم والإحصاءات */}
            <div className="bg-slate-900/95 border border-slate-800 rounded-2xl px-4 py-1.5 flex flex-wrap items-center justify-between gap-3 shadow-lg shrink-0">
              <div className="flex items-center gap-3 text-xs font-black">
                <span className="bg-lime-500/15 text-lime-300 border border-lime-500/30 px-2.5 py-1 rounded-xl font-mono">
                  القفزة {toHindi(currentIndex + 1)} / {toHindi(questions.length)}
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

              <div className="flex items-center gap-3">
                <div className="w-28 sm:w-40 h-2 bg-slate-800 rounded-full overflow-hidden hidden sm:block">
                  <div
                    className="h-full bg-gradient-to-r from-lime-400 to-emerald-400 transition-all duration-300"
                    style={{ width: `${riverProgressPct}%` }}
                  />
                </div>
                <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-slate-300">
                  <Timer className="w-4 h-4 text-lime-400" />
                  <span>{toHindi(elapsedSec)} ث</span>
                </div>
              </div>
            </div>

            {/* ساحة النهر الليلي وأوراق الزنبق */}
            <div
              dir="ltr"
              className="relative w-full flex-1 min-h-[240px] rounded-3xl overflow-hidden border-2 border-lime-500/40 shadow-2xl bg-gradient-to-b from-indigo-950 via-cyan-950 to-slate-950 select-none"
            >
              {/* سماء الليل والهلال */}
              <div className="absolute inset-x-0 top-0 h-[24%] bg-gradient-to-b from-slate-950 via-indigo-950/90 to-transparent pointer-events-none">
                <div className="absolute top-4 left-12 w-10 h-10 rounded-full bg-amber-100/90 shadow-[0_0_24px_rgba(254,243,199,0.5)]" />
                <div className="absolute top-4 right-10 text-xs font-black text-lime-200 bg-emerald-950/85 border border-lime-400/40 px-3 py-1 rounded-full">
                  🏁 الضفة الذهبية
                </div>
              </div>

              {/* أمواج النهر المتحركة */}
              {[26, 46, 66, 84].map((topPct, i) => (
                <motion.div
                  key={topPct}
                  animate={{ backgroundPositionX: i % 2 === 0 ? ['0px', '90px'] : ['90px', '0px'] }}
                  transition={{ duration: 7 + i * 1.5, repeat: Infinity, ease: 'linear' }}
                  style={{
                    top: `${topPct}%`,
                    backgroundImage:
                      'repeating-linear-gradient(90deg, transparent 0 36px, rgba(167,243,208,0.16) 36px 72px)'
                  }}
                  className="absolute inset-x-0 h-[2px] pointer-events-none"
                />
              ))}

              {/* حافة الانطلاق السفلية (ورقة الضفدع الأساسية) */}
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 w-36 h-10 rounded-[100%] bg-gradient-to-b from-emerald-600 to-emerald-900 border-2 border-lime-400/50 shadow-xl pointer-events-none" />

              {/* أوراق الزنبق العائمة التي تحمل الإجابات */}
              {pads.map((pad, i) => (
                <motion.button
                  key={pad.id}
                  type="button"
                  onClick={() => handleHopToPad(pad)}
                  animate={
                    pad.state === 'sunk'
                      ? { scale: 0.72, opacity: 0.35, y: 12 }
                      : pad.state === 'landed'
                      ? { scale: [1, 1.14, 1.05] }
                      : { y: [0, -4, 0] }
                  }
                  transition={{
                    duration: pad.state === 'idle' ? 2 + i * 0.25 : 0.25,
                    repeat: pad.state === 'idle' ? Infinity : 0
                  }}
                  style={{ left: `${pad.x}%`, top: `${pad.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer group focus:outline-none z-20"
                >
                  <div className="relative flex items-center justify-center">
                    {/* موجة الماء حول ورقة الزنبق */}
                    <div className="absolute -inset-2 rounded-full border border-cyan-200/30 group-hover:border-lime-300/80 transition-colors pointer-events-none" />
                    <svg width="112" height="72" viewBox="0 0 116 74" className="drop-shadow-[0_8px_12px_rgba(0,0,0,0.6)] group-hover:scale-105 transition-transform">
                      <ellipse
                        cx="58"
                        cy="38"
                        rx="52"
                        ry="29"
                        fill={
                          pad.state === 'sunk'
                            ? '#881337'
                            : pad.state === 'landed'
                            ? '#22c55e'
                            : '#16a34a'
                        }
                        stroke={pad.state === 'landed' ? '#fef08a' : '#86efac'}
                        strokeWidth="2.5"
                      />
                      {/* شق ورقة الزنبق الكلاسيكي */}
                      <path d="M58 38 L104 26 L108 42 Z" fill="#083344" />
                      <path d="M58 38 L22 25 M58 38 L26 52 M58 38 L68 13" stroke="#4ade80" strokeWidth="1.4" opacity="0.45" />
                    </svg>
                    <span
                      className={`absolute font-mono font-black text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] ${
                        pad.value >= 1000
                          ? 'text-lg sm:text-xl'
                          : pad.value >= 100
                          ? 'text-xl sm:text-2xl'
                          : 'text-2xl sm:text-3xl'
                      }`}
                    >
                      {toHindi(pad.value)}
                    </span>
                  </div>
                </motion.button>
              ))}

              {/* الضفدع القافز المتحرك */}
              <motion.div
                animate={{ left: `${frogPos.x}%`, top: `${frogPos.y}%` }}
                transition={{ type: 'spring', stiffness: 220, damping: 18 }}
                className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none z-30"
              >
                <CartoonFrogSvg jumping={frogJumping} sunk={frogSunk} />
              </motion.div>

              {/* نقاط طائرة عند القفز */}
              <AnimatePresence>
                {popups.map(p => (
                  <motion.div
                    key={p.id}
                    initial={{ opacity: 1, scale: 0.6, y: 0 }}
                    animate={{ opacity: 0, scale: 1.3, y: -34 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.6 }}
                    style={{ left: `${p.x}%`, top: `${p.y}%` }}
                    className={`absolute -translate-x-1/2 pointer-events-none z-40 px-2.5 py-1 rounded-xl font-mono font-black text-base shadow-xl border ${
                      p.isHit
                        ? 'bg-lime-400 text-slate-950 border-white'
                        : 'bg-rose-600 text-white border-rose-200'
                    }`}
                  >
                    {p.label}
                  </motion.div>
                ))}
              </AnimatePresence>

              {/* تنبيه سريع */}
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

            {/* شريط السؤال المستهدف أسفل النهر */}
            <div className="bg-slate-900 border-2 border-lime-500/40 rounded-2xl py-2 px-5 text-center shadow-xl flex flex-wrap items-center justify-center gap-3 shrink-0">
              <span className="text-xs font-bold text-slate-400">اقفز نحو الورقة التي تحمل ناتج:</span>
              <div className="text-3xl sm:text-4xl font-black font-mono text-white tracking-wider flex items-center justify-center gap-2.5">
                <span>{toHindi(currentQ.a)}</span>
                <span className="text-lime-400">{currentQ.op}</span>
                <span>{toHindi(currentQ.b)}</span>
                <span className="text-slate-500">=</span>
                <span className="text-amber-400">؟</span>
              </div>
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
                عبور رائع يا {studentName}! 🐸
              </h2>
              <p className="text-xs text-slate-400 font-bold mt-1">
                وصل الضفدع إلى الضفة الذهبية بنجاح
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
                className="flex-1 min-w-[160px] py-3 rounded-2xl bg-gradient-to-r from-lime-500 to-emerald-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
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
                  className="px-5 py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm cursor-pointer"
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
