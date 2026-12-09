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

interface DuckHuntGameProps {
  onBack: () => void;
  backLabel?: string;
  stageNumber?: number;
  initialTrack?: MathTrack;
  onStageComplete?: (stars: number) => void;
  onNextStage?: () => void;
}

type DuckSpeed = 'calm' | 'medium' | 'fast';
type DuckQuestion = GeneratedMathQuestion;

interface DuckTarget {
  id: string;
  value: number;
  isCorrect: boolean;
  lane: number; // 0, 1, 2, 3
  x: number; // 0 to 100
  wavePhase: number;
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

interface HitSplash {
  id: string;
  x: number;
  y: number;
  isHit: boolean;
  label: string;
}

interface ShotFlash {
  id: string;
  x: number;
  y: number;
  isHit: boolean;
}

const CartoonDuck: React.FC<{
  color: DuckTarget['color'];
  value: number;
  dir: 1 | -1;
  hitState: DuckTarget['hitState'];
}> = ({ color, value, dir, hitState }) => {
  const palette = {
    amber: {
      body: '#fbbf24',
      belly: '#fde68a',
      wing: '#d97706',
      badge: 'bg-amber-400 text-slate-950 border-amber-200'
    },
    cyan: {
      body: '#22d3ee',
      belly: '#a5f3fc',
      wing: '#0284c7',
      badge: 'bg-cyan-400 text-slate-950 border-cyan-200'
    },
    emerald: {
      body: '#34d399',
      belly: '#a7f3d0',
      wing: '#059669',
      badge: 'bg-emerald-400 text-slate-950 border-emerald-200'
    },
    rose: {
      body: '#fb7185',
      belly: '#fecdd3',
      wing: '#e11d48',
      badge: 'bg-rose-400 text-slate-950 border-rose-200'
    }
  }[color];

  return (
    <motion.div
      animate={
        hitState === 'correct'
          ? { scale: [1, 1.38, 0], opacity: [1, 1, 0], y: -28, rotate: dir * 18 }
          : hitState === 'wrong'
          ? { x: [0, -8, 8, -5, 5, 0] }
          : { y: [0, -3.5, 0, 2.5, 0] }
      }
      transition={{
        duration: hitState === 'none' ? 1.45 : 0.34,
        repeat: hitState === 'none' ? Infinity : 0
      }}
      className="relative flex flex-col items-center group select-none"
    >
      {/* حلقة التصويب عند التحويم */}
      <div className="absolute -inset-2 rounded-full border-2 border-dashed border-amber-300/80 opacity-0 group-hover:opacity-100 scale-90 group-hover:scale-105 transition-all pointer-events-none" />
      <Crosshair className="w-6 h-6 text-amber-300 opacity-0 group-hover:opacity-100 transition-opacity absolute -top-3 pointer-events-none drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]" />

      {/* لوحة الرقم الواضحة فوق البطة */}
      <div
        className={`px-3.5 py-1 rounded-xl border-2 font-mono font-black text-lg sm:text-xl shadow-xl mb-0.5 transition-transform group-hover:scale-110 ${
          hitState === 'wrong' ? 'bg-rose-600 text-white border-rose-300' : palette.badge
        }`}
      >
        {toHindi(value)}
      </div>

      {/* رسمة البطة الكرتونية الاحترافية مع جناح متحرك وحلقات ماء */}
      <div className="relative">
        <motion.div
          animate={{ scale: [0.85, 1.25], opacity: [0.5, 0] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeOut' }}
          className="absolute bottom-0 left-1/2 -translate-x-1/2 w-16 h-3 rounded-full border border-cyan-200/60 pointer-events-none"
        />
        <svg
          width="78"
          height="56"
          viewBox="0 0 84 58"
          fill="none"
          style={{ transform: dir === -1 ? 'scaleX(-1)' : 'scaleX(1)' }}
          className="drop-shadow-[0_6px_8px_rgba(0,0,0,0.55)]"
        >
          {/* تموّج الماء أسفل البطة */}
          <ellipse cx="40" cy="51" rx="31" ry="4.5" fill="rgba(165,243,252,0.3)" />
          {/* ذيل البطة */}
          <path d="M12 31 L4 23 L17 26 Z" fill={palette.wing} stroke="#0f172a" strokeWidth="1.6" />
          {/* جسم البطة */}
          <path
            d="M14 34 C14 24 27 21 41 22 C54 23 63 30 60 39 C58 46 46 48 33 48 C20 48 13 43 14 34 Z"
            fill={palette.body}
            stroke="#0f172a"
            strokeWidth="2"
          />
          {/* بطن البطة الفاتح */}
          <path d="M24 39 C30 43 44 43 52 38 C45 45 30 46 24 39 Z" fill={palette.belly} opacity="0.7" />
          {/* الجناح المتحرك */}
          <motion.path
            animate={hitState === 'none' ? { rotate: [0, -9, 3, 0] } : { rotate: 0 }}
            transition={{ duration: 0.7, repeat: Infinity }}
            style={{ transformOrigin: '32px 32px' }}
            d="M24 31 C31 26 43 29 46 36 C40 41 28 40 24 31 Z"
            fill={palette.wing}
            stroke="#0f172a"
            strokeWidth="1.5"
          />
          {/* الرأس */}
          <circle cx="56" cy="19" r="11" fill={palette.body} stroke="#0f172a" strokeWidth="2" />
          {/* طوق العنق */}
          <path d="M46 25 Q55 29 63 25" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.75" />
          {/* العين */}
          <circle cx="60" cy="17" r="2.4" fill="#0f172a" />
          <circle cx="60.8" cy="16.2" r="0.8" fill="#ffffff" />
          {/* المنقار */}
          <path d="M65 18 L79 21 L65 25 Z" fill="#f97316" stroke="#0f172a" strokeWidth="1.5" />
        </svg>
      </div>
    </motion.div>
  );
};

export const DuckHuntGame: React.FC<DuckHuntGameProps> = ({
  onBack,
  backLabel = 'خريطة المراحل',
  stageNumber = 2,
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
  const [studentName, setStudentName] = useState<string>('بطل الرماية');
  const [mathTrack, setMathTrack] = useState<MathTrack>(initialTrack);
  const [selectedTables, setSelectedTables] = useState<number[]>([2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const [opMode, setOpMode] = useState<MulDivOpMode>('multi');
  const [addSubConfig, setAddSubConfig] = useState<AddSubConfig>(DEFAULT_ADD_SUB_CONFIG);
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
  const [splashes, setSplashes] = useState<HitSplash[]>([]);
  const [shotFlashes, setShotFlashes] = useState<ShotFlash[]>([]);
  const [reticlePos, setReticlePos] = useState<{ x: number; y: number; visible: boolean }>({
    x: 50,
    y: 50,
    visible: false
  });

  const lockedRef = useRef<boolean>(false);
  const questionHadMistakeRef = useRef<boolean>(false);
  const startTimeRef = useRef<number>(Date.now());
  const pondRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    sounds.enabled = soundOn;
  }, [soundOn]);

  const buildQuestions = useCallback(
    (count: number): DuckQuestion[] => {
      if (mathTrack === 'add_sub') {
        return generateAddSubQuestions(addSubConfig, count, 4);
      }
      return generateMulDivQuestions(selectedTables, opMode, count, 4, 12);
    },
    [mathTrack, addSubConfig, selectedTables, opMode]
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
          wavePhase: Math.random() * Math.PI * 2,
          dir: Math.random() > 0.5 ? 1 : -1,
          speed: baseSpeed + Math.random() * 8,
          color: colors[i % colors.length],
          hitState: 'none'
        }))
      );
      questionHadMistakeRef.current = false;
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
    setShotFlashes([]);
    lockedRef.current = false;
    questionHadMistakeRef.current = false;
    startTimeRef.current = Date.now();
    if (built[0]) spawnDucksForQuestion(built[0], 0);
    setPhase('playing');
  };

  // حركة البطات المستمرة في البحيرة مع تموّج الماء والمؤقت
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
          return { ...duck, x: nextX, dir: nextDir, wavePhase: duck.wavePhase + dt * 3.1 };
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

  const handleShootDuck = (target: DuckTarget, e?: React.MouseEvent<HTMLButtonElement>) => {
    if (phase !== 'playing' || lockedRef.current || target.hitState !== 'none') return;
    const currentQ = questions[currentIndex];
    if (!currentQ) return;

    const isHit = target.isCorrect;
    if (isHit) {
      lockedRef.current = true;
    }

    let tapX = target.x;
    let tapY = 22 + target.lane * 17;
    if (e && pondRef.current) {
      const rect = pondRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && e.clientX > 0) {
        tapX = ((e.clientX - rect.left) / rect.width) * 100;
        tapY = ((e.clientY - rect.top) / rect.height) * 100;
      }
    }

    const flashId = `flash-${Date.now()}`;
    setShotFlashes(prev => [...prev, { id: flashId, x: tapX, y: tapY, isHit }]);
    setTimeout(() => {
      setShotFlashes(prev => prev.filter(f => f.id !== flashId));
    }, 450);

    setDucks(prev =>
      prev.map(d =>
        d.id === target.id ? { ...d, hitState: isHit ? 'correct' : 'wrong' } : d
      )
    );

    const splashId = `${target.id}-${Date.now()}`;
    const targetY = 18 + target.lane * 17;

    if (isHit) {
      const cleanFirstTry = !questionHadMistakeRef.current;
      const nextCorrect = cleanFirstTry ? correctCount + 1 : correctCount;
      const newStreak = cleanFirstTry ? streak + 1 : 0;
      const bonus = newStreak >= 3 ? 15 : cleanFirstTry ? 10 : 5;
      setScore(prev => prev + bonus);
      if (cleanFirstTry) setCorrectCount(nextCorrect);
      setStreak(newStreak);
      setSplashes(prev => [
        ...prev,
        {
          id: splashId,
          x: target.x,
          y: targetY,
          isHit: true,
          label: `+${toHindi(bonus)} 🎯`
        }
      ]);
      setFeedback({
        type: 'correct',
        text: newStreak >= 3 ? `إصابة متقنة! تتابع ${toHindi(newStreak)} 🔥` : 'أصبت الهدف! 🎯'
      });
      sounds.playCorrect();
      playSplashSound(soundOn);

      setTimeout(() => {
        setSplashes(prev => prev.filter(s => s.id !== splashId));
      }, 650);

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
      }, 450);
    } else {
      if (!questionHadMistakeRef.current) {
        questionHadMistakeRef.current = true;
        setWrongCount(prev => prev + 1);
        setMistakes(prev => [...prev, { question: currentQ.text, correctAnswer: currentQ.answer }]);
      }
      setStreak(0);
      setSplashes(prev => [
        ...prev,
        {
          id: splashId,
          x: target.x,
          y: targetY,
          isHit: false,
          label: '✕ خطأ'
        }
      ]);
      setFeedback({
        type: 'wrong',
        text: 'بطة خاطئة! حاول مجدداً وصوّب على الناتج الصحيح 🎯'
      });
      sounds.playWrong();

      setTimeout(() => {
        setSplashes(prev => prev.filter(s => s.id !== splashId));
      }, 650);
    }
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
      {/* الشريط العلوي */}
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
            المرحلة {toHindi(stageNumber)}: 🦆 صياد البط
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
            title={soundOn ? 'كتم الصوت' : 'تفعيل الصوت'}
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
        {/* ١. إعداد لعبة صياد البط */}
        {phase === 'setup' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-2xl bg-slate-900/95 border border-slate-800 p-4 sm:p-5 rounded-3xl shadow-2xl space-y-3.5"
          >
            <div className="text-center space-y-1 pb-2 border-b border-slate-800">
              <span className="text-[11px] font-black text-cyan-400 block">
                المرحلة الثانية · تحدي التصويب
              </span>
              <h1 className="text-lg sm:text-xl font-black text-white font-['El_Messiri',serif]">
                🦆 إعداد لعبة صياد البط
              </h1>
            </div>

            <div className="bg-slate-950/70 px-3 py-2 rounded-xl border border-slate-800 flex items-center gap-2">
              <label className="text-[11px] font-black text-amber-400 whitespace-nowrap shrink-0">اسم الصياد:</label>
              <input
                type="text"
                value={studentName}
                onChange={e => setStudentName(e.target.value)}
                placeholder="الاسم..."
                className="flex-1 min-w-0 bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs font-bold text-white outline-none focus:border-cyan-400"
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
                <span className="text-[11px] font-black text-amber-400 block">سرعة البطات:</span>
                <div className="grid grid-cols-3 gap-1">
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
                      className={`py-1.5 rounded-lg text-xs font-black border cursor-pointer ${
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
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-cyan-500 via-sky-400 to-cyan-400 hover:from-cyan-400 hover:to-sky-300 text-slate-950 font-black text-sm sm:text-base shadow-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>ابدأ صيد البط 🦆</span>
            </button>
          </motion.div>
        )}

        {/* ٢. ساحة البحيرة الاحترافية */}
        {phase === 'playing' && currentQ && (
          <div className="w-full flex-1 min-h-0 flex flex-col gap-2">
            {/* شريط الحالة المدمج */}
            <div className="bg-slate-900/95 border border-slate-800 rounded-2xl px-4 py-1.5 flex flex-wrap items-center justify-between gap-3 shadow-lg shrink-0">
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
                    <span>تتابع ×{toHindi(streak)}</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs font-mono font-bold text-slate-300">
                <Timer className="w-4 h-4 text-cyan-400" />
                <span>{toHindi(elapsedSec)} ث</span>
              </div>
            </div>

            {/* بحيرة البط التفاعلية بطبقات السماء والجبال والقصب والمياه */}
            <div
              ref={pondRef}
              dir="ltr"
              onMouseMove={e => {
                if (!pondRef.current) return;
                const rect = pondRef.current.getBoundingClientRect();
                const xPct = ((e.clientX - rect.left) / rect.width) * 100;
                const yPct = ((e.clientY - rect.top) / rect.height) * 100;
                setReticlePos({ x: xPct, y: yPct, visible: true });
              }}
              onMouseLeave={() => setReticlePos(prev => ({ ...prev, visible: false }))}
              className="relative w-full flex-1 min-h-[240px] rounded-3xl overflow-hidden border-2 border-cyan-500/45 shadow-2xl bg-slate-950 select-none cursor-crosshair"
            >
              {/* طبقة السماء المتدرجة والقمر */}
              <div className="absolute inset-x-0 top-0 h-[34%] bg-gradient-to-b from-indigo-950 via-sky-900 to-cyan-800/70 pointer-events-none">
                <div className="absolute top-4 right-12 w-12 h-12 rounded-full bg-amber-100/90 shadow-[0_0_32px_rgba(254,243,199,0.55)]" />
                {/* غيوم عائمة */}
                <motion.div
                  animate={{ x: [0, 30, 0] }}
                  transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute top-5 left-12 w-28 h-7 rounded-full bg-white/10 blur-[1px]"
                />
                <motion.div
                  animate={{ x: [0, -24, 0] }}
                  transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
                  className="absolute top-11 left-[42%] w-36 h-8 rounded-full bg-white/10 blur-[1px]"
                />
                {/* سلسلة جبال وغابة صنوبر عند خط الأفق */}
                <svg
                  viewBox="0 0 1200 120"
                  preserveAspectRatio="none"
                  className="absolute bottom-0 inset-x-0 w-full h-14 text-slate-900/80"
                >
                  <path
                    d="M0 120 L0 85 L120 40 L250 90 L410 30 L570 85 L720 45 L890 88 L1040 35 L1200 78 L1200 120 Z"
                    fill="currentColor"
                  />
                  <path
                    d="M0 120 L0 95 L180 68 L360 98 L540 62 L760 96 L960 66 L1200 92 L1200 120 Z"
                    fill="#083344"
                    opacity="0.75"
                  />
                </svg>
              </div>

              {/* طبقة المياه المتموجة */}
              <div className="absolute inset-x-0 bottom-0 h-[66%] bg-gradient-to-b from-cyan-800/80 via-cyan-950 to-slate-950 pointer-events-none">
                {/* انعكاس ضوء القمر على الماء */}
                <div className="absolute top-2 right-12 w-16 h-full bg-gradient-to-b from-amber-100/10 to-transparent blur-md" />
                {/* مسارات مائية متحركة */}
                {[0, 1, 2, 3].map(lane => (
                  <motion.div
                    key={lane}
                    animate={{ backgroundPositionX: lane % 2 === 0 ? ['0px', '80px'] : ['80px', '0px'] }}
                    transition={{ duration: 8 + lane * 2, repeat: Infinity, ease: 'linear' }}
                    style={{
                      top: `${16 + lane * 22}%`,
                      backgroundImage:
                        'repeating-linear-gradient(90deg, transparent 0 32px, rgba(165,243,252,0.18) 32px 64px)'
                    }}
                    className="absolute inset-x-0 h-[2px] opacity-65"
                  />
                ))}
              </div>

              {/* أعشاب وقصب الشاطئ في الزوايا السفلية */}
              <svg
                viewBox="0 0 120 80"
                className="absolute bottom-0 left-0 w-24 h-16 text-emerald-950/90 pointer-events-none z-10"
              >
                <path d="M5 80 Q15 30 8 10 Q22 40 24 80 Z" fill="currentColor" />
                <path d="M26 80 Q38 22 44 8 Q44 45 48 80 Z" fill="#064e3b" />
                <path d="M48 80 Q62 35 66 20 Q65 55 68 80 Z" fill="currentColor" />
              </svg>
              <svg
                viewBox="0 0 120 80"
                className="absolute bottom-0 right-0 w-24 h-16 text-emerald-950/90 pointer-events-none z-10 scale-x-[-1]"
              >
                <path d="M5 80 Q15 30 8 10 Q22 40 24 80 Z" fill="currentColor" />
                <path d="M26 80 Q38 22 44 8 Q44 45 48 80 Z" fill="#064e3b" />
                <path d="M48 80 Q62 35 66 20 Q65 55 68 80 Z" fill="currentColor" />
              </svg>

              {/* البطات المتحركة بتموج طبيعي على سطح الماء */}
              {ducks.map(duck => {
                const waveOffset = Math.sin(duck.wavePhase) * 1.6;
                return (
                  <button
                    key={duck.id}
                    type="button"
                    disabled={duck.hitState !== 'none'}
                    onClick={e => handleShootDuck(duck, e)}
                    style={{
                      left: `${duck.x}%`,
                      top: `${21 + duck.lane * 17 + waveOffset}%`
                    }}
                    className={`absolute -translate-x-1/2 cursor-crosshair focus:outline-none p-1 z-20 ${
                      duck.hitState === 'wrong' ? 'opacity-45 pointer-events-none' : ''
                    }`}
                  >
                    <CartoonDuck
                      color={duck.color}
                      value={duck.value}
                      dir={duck.dir}
                      hitState={duck.hitState}
                    />
                  </button>
                );
              })}

              {/* وميض الطلقة ورذاذ التصويب عند النقرة أو اللمس */}
              <AnimatePresence>
                {shotFlashes.map(fl => (
                  <motion.div
                    key={fl.id}
                    initial={{ scale: 0.35, opacity: 1 }}
                    animate={{ scale: 1.9, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.38, ease: 'easeOut' }}
                    style={{ left: `${fl.x}%`, top: `${fl.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full border-4 pointer-events-none z-30 flex items-center justify-center ${
                      fl.isHit
                        ? 'border-amber-300 bg-amber-300/25 shadow-[0_0_16px_rgba(251,191,36,0.7)]'
                        : 'border-rose-400 bg-rose-500/20'
                    }`}
                  >
                    <div className="w-2 h-2 rounded-full bg-white" />
                  </motion.div>
                ))}
              </AnimatePresence>

              {/* مؤثرات تناثر المياه والنقاط الطائرة عند الإصابة */}
              <AnimatePresence>
                {splashes.map(sp => (
                  <motion.div
                    key={sp.id}
                    initial={{ opacity: 1, scale: 0.6, y: 0 }}
                    animate={{ opacity: 0, scale: 1.35, y: -38 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.6 }}
                    style={{ left: `${sp.x}%`, top: `${sp.y + 12}%` }}
                    className="absolute -translate-x-1/2 pointer-events-none z-30 flex flex-col items-center"
                  >
                    <div
                      className={`px-2.5 py-1 rounded-xl font-mono font-black text-base shadow-xl border ${
                        sp.isHit
                          ? 'bg-emerald-400 text-slate-950 border-white'
                          : 'bg-rose-600 text-white border-rose-200'
                      }`}
                    >
                      {sp.label}
                    </div>
                    {sp.isHit && (
                      <div className="w-12 h-4 mt-1 rounded-full border-2 border-cyan-200/80 animate-ping" />
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>

              {/* منظار التصويب التفاعلي التابع للمؤشر */}
              {reticlePos.visible && (
                <div
                  style={{ left: `${reticlePos.x}%`, top: `${reticlePos.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none z-30 hidden sm:flex items-center justify-center"
                >
                  <div className="w-11 h-11 rounded-full border-2 border-amber-300/75 shadow-[0_0_12px_rgba(251,191,36,0.45)] flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                  </div>
                </div>
              )}

              {/* تنبيه الإصابة */}
              <AnimatePresence>
                {feedback && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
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

            {/* لوحة السؤال المستهدف أسفل البحيرة بحجم مدمج لتوسيع مساحة البحيرة */}
            <div className="bg-slate-900 border-2 border-amber-500/40 rounded-2xl py-1.5 px-4 text-center shadow-xl flex flex-wrap items-center justify-center gap-2.5 shrink-0">
              <span className="text-xs font-bold text-slate-400">صوّب على البطة ذات الناتج:</span>
              <div dir="ltr" className="text-2xl sm:text-3xl font-black font-mono text-white tracking-wider flex items-center justify-center gap-2">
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
