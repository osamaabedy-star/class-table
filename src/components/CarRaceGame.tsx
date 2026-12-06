/**
 * سباق أبطال جدول الضرب — لعبة تفاعلية تنافسية (فردية أو زوجية)
 * يدعم نظام الوقت أو عدد الأسئلة، ونظام الاختيار من متعدد أو الكتابة
 * نظام وقود وتسارع واندفاع حقيقي حتى عبور خط النهاية
 * متوافق تماماً مع هوية منصة مدارس رياض الإبداع
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Award,
  Bot,
  Check,
  CheckCircle2,
  Delete,
  Flag,
  Flame,
  Fuel,
  Gauge,
  Hash,
  Keyboard,
  LayoutGrid,
  Play,
  RotateCcw,
  Settings,
  Sparkles,
  Timer,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  XCircle,
  Zap
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { sounds } from '../utils/audio';
import { toHindi } from '../utils/format';

interface CarRaceGameProps {
  onBack: () => void;
  backLabel?: string;
  stageNumber?: number;
  onStageComplete?: (stars: number) => void;
  onNextStage?: () => void;
}

type Difficulty = 'easy' | 'medium' | 'hard';
type PlayerMode = 'dual' | 'solo';
type RaceEndMode = 'questions' | 'timer';
type AnswerInputMode = 'choices' | 'typing';

interface RaceQuestion {
  a: number;
  b: number;
  answer: number;
  text: string;
  options: number[];
}

interface MistakeItem {
  questionText: string;
  userAnswer: number | null;
  correctAnswer: number;
}

interface PlayerStats {
  name: string;
  isBot?: boolean;
  distance: number; // 0 to 100 (%)
  visualDistance: number; // may glide slightly past 100 across finish flag on celebration
  dashBuffer: number; // smooth turbo lunge distance remaining to animate
  speed: number; // 14 to 120 km/h
  maxSpeed: number;
  fuel: number; // 0 to 100
  totalFuelEarned: number;
  correctCount: number;
  wrongCount: number;
  answeredCount: number;
  streak: number;
  questionIndex: number;
  questionStartedAt: number;
  lastBoostBadge: { text: string; ts: number } | null;
  feedback: {
    type: 'correct' | 'wrong';
    text: string;
    fuelGain?: number;
    ts: number;
  } | null;
  mistakes: MistakeItem[];
}

const BASE_SPEED = 14; // السرعة الأساسية البطيئة المستمرة (لا تتوقف السيارة أبداً)
const MAX_SPEED = 120; // الحد الأعلى العادل للسرعة (كم/س)
const TRACK_DISTANCE_METERS = 1000;

// تحويل الأرقام العربية/الهندية والفارسية إلى إنجليزية للتحقق من الإدخال
const normalizeDigits = (val: string): string => {
  return val
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[^\d]/g, '');
};

// توليد صوت تسارع نيترو خفيف عبر Web Audio API
const playTurboBoostSound = (enabled: boolean) => {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(480, ctx.currentTime + 0.2);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.23);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 280);
  } catch {
    // ignore audio failure
  }
};

// توليد ٤ خيارات ذكية متقاربة لكل مسألة ضرب
const buildSmartOptions = (a: number, b: number, answer: number): number[] => {
  const opts = new Set<number>([answer]);
  const candidates = [
    answer + a,
    answer - a,
    answer + b,
    answer - b,
    (a + 1) * b,
    (a - 1) * b,
    a * (b + 1),
    a * (b - 1),
    answer + 2,
    answer - 2,
    answer + 1,
    answer - 1
  ].filter(v => v > 0 && v !== answer);

  candidates.sort(() => Math.random() - 0.5);
  for (const c of candidates) {
    opts.add(c);
    if (opts.size >= 4) break;
  }

  let fallback = Math.max(1, answer - 3);
  while (opts.size < 4) {
    if (fallback !== answer) opts.add(fallback);
    fallback++;
  }

  return Array.from(opts).sort(() => Math.random() - 0.5);
};

// سيارة سباق كرتونية SVG متكاملة مع دوران العجلات ولهب التيربو وزاوية الاندفاع
const CartoonRaceCar: React.FC<{
  variant: 'amber' | 'cyan';
  isBoosting: boolean;
  isDashing: boolean;
  speed: number;
  labelNumber: string;
}> = ({ variant, isBoosting, isDashing, speed, labelNumber }) => {
  const isAmber = variant === 'amber';
  const bodyPrimary = isAmber ? '#f59e0b' : '#06b6d4';
  const bodyDark = isAmber ? '#b45309' : '#0e7490';
  const stripeColor = isAmber ? '#fef3c7' : '#e0f2fe';
  const helmetColor = isAmber ? '#fde047' : '#a5f3fc';
  const wheelDuration = Math.max(0.14, 1.45 - (speed / MAX_SPEED) * 1.25);

  return (
    <motion.div
      animate={isDashing ? { rotate: -3, scale: 1.05 } : { rotate: 0, scale: 1 }}
      transition={{ duration: 0.18 }}
      className="relative flex items-center select-none"
    >
      {/* لهب النيترو والتسارع عند وجود وقود أو اندفاع */}
      {(isBoosting || isDashing) && (
        <motion.div
          animate={{
            scaleX: isDashing ? [1.1, 1.7, 1.2] : [0.85, 1.35, 0.95],
            opacity: [0.85, 1, 0.8]
          }}
          transition={{ duration: 0.18, repeat: Infinity }}
          className="absolute -left-8 top-1/2 -translate-y-1/2 flex items-center pointer-events-none"
        >
          <svg width="36" height="22" viewBox="0 0 32 20" fill="none">
            <path
              d="M32 10C22 2 11 4 0 10C11 16 22 18 32 10Z"
              fill={isAmber ? '#f97316' : '#38bdf8'}
            />
            <path
              d="M32 10C24 6 16 7 8 10C16 13 24 14 32 10Z"
              fill="#fef08a"
            />
          </svg>
        </motion.div>
      )}

      {/* جسم السيارة الكرتونية (تتجه نحو اليمين نحو خط النهاية) */}
      <motion.svg
        width="88"
        height="44"
        viewBox="0 0 96 48"
        fill="none"
        animate={isBoosting ? { y: [0, -1.3, 0.9, 0] } : { y: [0, -0.4, 0] }}
        transition={{ duration: isBoosting ? 0.16 : 0.45, repeat: Infinity }}
        className="drop-shadow-[0_6px_10px_rgba(0,0,0,0.65)]"
      >
        <ellipse cx="48" cy="43" rx="38" ry="4" fill="rgba(0,0,0,0.45)" />
        <path d="M8 14 L18 14 L15 24 L6 24 Z" fill={bodyDark} stroke="#0f172a" strokeWidth="1.5" />
        <rect x="4" y="11" width="14" height="4" rx="2" fill={bodyPrimary} />
        <circle cx="44" cy="17" r="7.5" fill={helmetColor} stroke="#0f172a" strokeWidth="1.5" />
        <path d="M45 14 H51 A4 4 0 0 1 51 19 H45 Z" fill="#0f172a" />
        <path
          d="M12 24 C14 19 24 18 34 19 L54 19 C67 19 82 22 88 28 C90 31 89 35 84 36 L14 36 C10 36 9 30 12 24 Z"
          fill={bodyPrimary}
          stroke="#0f172a"
          strokeWidth="1.8"
        />
        <path d="M18 26 L82 28 L80 31 L16 30 Z" fill={stripeColor} opacity="0.9" />
        <circle cx="32" cy="27" r="6" fill="#0f172a" opacity="0.85" />
        <text x="32" y="30" textAnchor="middle" fill="#ffffff" fontSize="8" fontWeight="bold">
          {labelNumber}
        </text>
        <ellipse cx="86" cy="29" rx="3" ry="2" fill="#fef08a" />

        {/* العجلة الخلفية */}
        <g style={{ transformOrigin: '24px 36px' }}>
          <motion.g
            animate={{ rotate: 360 }}
            transition={{ duration: wheelDuration, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: '24px 36px' }}
          >
            <circle cx="24" cy="36" r="8.5" fill="#1e293b" stroke="#020617" strokeWidth="2" />
            <circle cx="24" cy="36" r="4" fill="#cbd5e1" />
            <line x1="20" y1="36" x2="28" y2="36" stroke="#475569" strokeWidth="1.5" />
            <line x1="24" y1="32" x2="24" y2="40" stroke="#475569" strokeWidth="1.5" />
          </motion.g>
        </g>

        {/* العجلة الأمامية */}
        <g style={{ transformOrigin: '71px 36px' }}>
          <motion.g
            animate={{ rotate: 360 }}
            transition={{ duration: wheelDuration, repeat: Infinity, ease: 'linear' }}
            style={{ transformOrigin: '71px 36px' }}
          >
            <circle cx="71" cy="36" r="8.5" fill="#1e293b" stroke="#020617" strokeWidth="2" />
            <circle cx="71" cy="36" r="4" fill="#cbd5e1" />
            <line x1="67" y1="36" x2="75" y2="36" stroke="#475569" strokeWidth="1.5" />
            <line x1="71" y1="32" x2="71" y2="40" stroke="#475569" strokeWidth="1.5" />
          </motion.g>
        </g>
      </motion.svg>
    </motion.div>
  );
};

export const CarRaceGame: React.FC<CarRaceGameProps> = ({
  onBack,
  backLabel = 'العودة للرئيسية',
  stageNumber,
  onStageComplete,
  onNextStage
}) => {
  const [phase, setPhase] = useState<'setup' | 'playing' | 'finished'>('setup');
  const [soundOn, setSoundOn] = useState<boolean>(true);

  // إعدادات المسابقة المرنة (فردي/زوجي + وقت/أسئلة + اختيار من متعدد/كتابة)
  const [playerMode, setPlayerMode] = useState<PlayerMode>('dual');
  const [soloWithBot, setSoloWithBot] = useState<boolean>(true);
  const [raceEndMode, setRaceEndMode] = useState<RaceEndMode>('questions');
  const [answerInputMode, setAnswerInputMode] = useState<AnswerInputMode>('choices');

  const [p1Name, setP1Name] = useState<string>('المتسابق الأول');
  const [p2Name, setP2Name] = useState<string>('المتسابق الثاني');
  const [selectedTables, setSelectedTables] = useState<number[]>([2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const [questionCount, setQuestionCount] = useState<number>(12);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [raceDuration, setRaceDuration] = useState<number>(60);

  // قوائم الأسئلة المستقلة
  const [p1Questions, setP1Questions] = useState<RaceQuestion[]>([]);
  const [p2Questions, setP2Questions] = useState<RaceQuestion[]>([]);

  // قيم الإدخال في وضع الكتابة
  const [p1Input, setP1Input] = useState<string>('');
  const [p2Input, setP2Input] = useState<string>('');

  // مؤقت ونتائج ولقطة عبور خط النهاية
  const [timeRemaining, setTimeRemaining] = useState<number>(60);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);
  const [winnerSide, setWinnerSide] = useState<'p1' | 'p2' | 'tie' | null>(null);
  const [finishReason, setFinishReason] = useState<'finish_line' | 'timeout'>('finish_line');
  const [crossingBanner, setCrossingBanner] = useState<{
    winnerName: string;
    reason: 'finish_line' | 'timeout';
  } | null>(null);

  const createInitialPlayer = (name: string, isBot: boolean = false): PlayerStats => ({
    name,
    isBot,
    distance: 0,
    visualDistance: 0,
    dashBuffer: 0,
    speed: BASE_SPEED,
    maxSpeed: BASE_SPEED,
    fuel: 0,
    totalFuelEarned: 0,
    correctCount: 0,
    wrongCount: 0,
    answeredCount: 0,
    streak: 0,
    questionIndex: 0,
    questionStartedAt: Date.now(),
    lastBoostBadge: null,
    feedback: null,
    mistakes: []
  });

  const raceRef = useRef<{
    p1: PlayerStats;
    p2: PlayerStats;
    timeLeft: number;
    elapsed: number;
    ended: boolean;
    crossing: boolean;
    botNextActionAt: number;
  }>({
    p1: createInitialPlayer('المتسابق الأول'),
    p2: createInitialPlayer('المتسابق الثاني'),
    timeLeft: 60,
    elapsed: 0,
    ended: false,
    crossing: false,
    botNextActionAt: 0
  });

  const [uiSnapshot, setUiSnapshot] = useState<{
    p1: PlayerStats;
    p2: PlayerStats;
  }>({
    p1: raceRef.current.p1,
    p2: raceRef.current.p2
  });

  useEffect(() => {
    sounds.enabled = soundOn;
  }, [soundOn]);

  const toggleTable = (num: number) => {
    sounds.playTap();
    setSelectedTables(prev => {
      if (prev.includes(num)) {
        if (prev.length <= 1) return prev;
        return prev.filter(n => n !== num);
      }
      return [...prev, num].sort((a, b) => a - b);
    });
  };

  // بناء بنك أسئلة مستقل غير متكرر مع خيارات ذكية
  const buildPlayerQuestions = useCallback(
    (count: number): RaceQuestion[] => {
      const validTables = selectedTables.length > 0 ? selectedTables : [2, 3, 4, 5, 6, 7, 8, 9, 10];
      const maxFactor = difficulty === 'easy' ? 6 : difficulty === 'medium' ? 10 : 12;

      const basePool: Array<{ a: number; b: number; answer: number; text: string }> = [];
      for (const table of validTables) {
        for (let factor = 1; factor <= maxFactor; factor++) {
          basePool.push({
            a: table,
            b: factor,
            answer: table * factor,
            text: `${toHindi(table)} × ${toHindi(factor)}`
          });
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

      const targetLen = Math.max(count + 20, 60);
      const list: RaceQuestion[] = [];
      while (list.length < targetLen) {
        const batch = shuffle(basePool);
        for (const q of batch) {
          list.push({
            ...q,
            options: buildSmartOptions(q.a, q.b, q.answer)
          });
          if (list.length >= targetLen) break;
        }
      }
      return list;
    },
    [selectedTables, difficulty]
  );

  // تطبيق دفعة الإجابة (يستخدمها اللاعب البشري والمنافس الآلي بشكل موحد وعادل)
  const applyAnswerOutcome = useCallback(
    (player: PlayerStats, currentQ: RaceQuestion, numericAns: number | null, nowMs: number, playAudio: boolean) => {
      const responseSec = Math.max(0.25, (nowMs - player.questionStartedAt) / 1000);
      const isCorrect = numericAns === currentQ.answer;
      player.answeredCount += 1;

      if (isCorrect) {
        player.correctCount += 1;
        player.streak += 1;

        // حساب قوة التسارع والوقود حسب سرعة الإجابة + التتابع
        let speedTierBonus = 1.0;
        let fuelGain = 22;
        let instantBurstSpeed = 24;
        let badgeLabel = 'تقدم! +⛽';

        if (responseSec <= 2.1) {
          speedTierBonus = 1.38;
          fuelGain = 45;
          instantBurstSpeed = 48;
          badgeLabel = 'انطلاقة خارقة ⚡';
        } else if (responseSec <= 3.8) {
          speedTierBonus = 1.2;
          fuelGain = 34;
          instantBurstSpeed = 36;
          badgeLabel = 'تسارع قوي 🔥';
        } else if (responseSec <= 6.2) {
          speedTierBonus = 1.05;
          fuelGain = 25;
          instantBurstSpeed = 26;
          badgeLabel = 'إجابة موفقة ⛽';
        } else {
          speedTierBonus = 0.92;
          fuelGain = 18;
          instantBurstSpeed = 18;
          badgeLabel = 'وقود إضافي ⛽';
        }

        if (player.streak >= 3) {
          speedTierBonus += 0.14;
          fuelGain = Math.min(50, fuelGain + 6);
        }

        // حساب مقدار الاندفاع نحو خط النهاية ليظهر الفارق فوراً بين الأسرع والأكثر إجابة
        const safeQCount = Math.max(5, Math.min(100, questionCount || 12));
        const baseStep =
          raceEndMode === 'questions'
            ? 100 / safeQCount
            : 5.8; // في نظام الوقت كل إجابة صحيحة تعطي اندفاعة واضحة (5-8.5% لكل إجابة!)

        const dashGain = Number((baseStep * speedTierBonus).toFixed(2));
        player.dashBuffer += dashGain;
        if (raceEndMode === 'questions' && player.correctCount >= safeQCount) {
          const projected = player.distance + player.dashBuffer;
          if (projected < 100) {
            player.dashBuffer += 100 - projected;
          }
        }
        player.fuel = Math.min(100, player.fuel + fuelGain);
        player.totalFuelEarned += fuelGain;
        player.speed = Math.min(MAX_SPEED, Math.max(player.speed, BASE_SPEED + 22) + instantBurstSpeed);
        if (player.speed > player.maxSpeed) player.maxSpeed = player.speed;

        player.lastBoostBadge = {
          text: `${badgeLabel} (+${toHindi(Math.round(dashGain))}٪)`,
          ts: nowMs
        };

        player.feedback = {
          type: 'correct',
          text: `${badgeLabel} • +${toHindi(fuelGain)} وقود`,
          fuelGain,
          ts: nowMs
        };

        if (playAudio) {
          sounds.playCorrect();
          playTurboBoostSound(soundOn);
        }
      } else {
        player.wrongCount += 1;
        player.streak = 0;
        // خطأ: لا وقود ولا اندفاع، وتنخفض السرعة تدريجياً
        player.speed = Math.max(BASE_SPEED, player.speed - 14);
        player.mistakes.push({
          questionText: currentQ.text,
          userAnswer: numericAns,
          correctAnswer: currentQ.answer
        });
        player.lastBoostBadge = {
          text: 'تباطؤ! ✕',
          ts: nowMs
        };
        player.feedback = {
          type: 'wrong',
          text: `خطأ (${currentQ.text} = ${toHindi(currentQ.answer)}) — لا وقود!`,
          ts: nowMs
        };
        if (playAudio) sounds.playWrong();
      }

      player.questionIndex += 1;
      player.questionStartedAt = nowMs;
    },
    [questionCount, raceEndMode, soundOn]
  );

  // تسلسل إنهاء السباق: إبقاء المضمار مرئياً 1.5 ثانية مع عبور السيارة الفائزة لخط النهاية فعلاً ثم عرض النتائج
  const triggerFinishSequence = useCallback(
    (reason: 'finish_line' | 'timeout') => {
      if (raceRef.current.ended || raceRef.current.crossing) return;
      raceRef.current.crossing = true;

      const { p1, p2 } = raceRef.current;
      const hasSecondCar = playerMode === 'dual' || soloWithBot;

      let winner: 'p1' | 'p2' | 'tie' = 'p1';
      if (!hasSecondCar) {
        winner = 'p1';
      } else if (Math.abs(p1.distance - p2.distance) < 0.1) {
        winner =
          p1.correctCount > p2.correctCount
            ? 'p1'
            : p2.correctCount > p1.correctCount
            ? 'p2'
            : 'tie';
      } else {
        winner = p1.distance > p2.distance ? 'p1' : 'p2';
      }

      // تثبيت المسافات الحقيقية للإحصائيات، وتحريك السيارة الفائزة بصرياً لتعبر خط النهاية فعلاً!
      if (winner === 'p1') {
        if (reason === 'finish_line') p1.distance = 100;
        p1.visualDistance = 102;
        p1.speed = MAX_SPEED;
      } else if (winner === 'p2') {
        if (reason === 'finish_line') p2.distance = 100;
        p2.visualDistance = 102;
        p2.speed = MAX_SPEED;
      } else {
        p1.visualDistance = Math.max(p1.distance, 100);
        p2.visualDistance = Math.max(p2.distance, 100);
      }

      const winnerLabel =
        winner === 'tie'
          ? 'تعادل بطولي عند خط النهاية!'
          : `${winner === 'p1' ? p1.name : p2.name} يعبر خط النهاية أولاً! 🏁`;

      setCrossingBanner({ winnerName: winnerLabel, reason });
      setUiSnapshot({
        p1: { ...p1 },
        p2: { ...p2 }
      });

      sounds.playFanfare();
      confetti({
        particleCount: 140,
        spread: 90,
        origin: { y: 0.55 },
        colors: ['#f59e0b', '#06b6d4', '#10b981', '#fde047']
      });

      setTimeout(() => {
        raceRef.current.ended = true;
        setCrossingBanner(null);
        setWinnerSide(winner);
        setFinishReason(reason);
        setPhase('finished');

        if (onStageComplete) {
          const p1Acc = p1.answeredCount > 0 ? p1.correctCount / p1.answeredCount : 0;
          const stars = winner === 'p1' || p1Acc >= 0.85 ? 3 : p1Acc >= 0.6 ? 2 : 1;
          onStageComplete(stars);
        }
      }, 1500);
    },
    [playerMode, soloWithBot, onStageComplete]
  );

  // حساب زمن إجابة المتسابق الآلي التالي حسب مستوى الصعوبة
  const scheduleNextBotMs = useCallback((): number => {
    if (difficulty === 'easy') return 3600 + Math.random() * 2000;
    if (difficulty === 'medium') return 2600 + Math.random() * 1600;
    return 1850 + Math.random() * 1300;
  }, [difficulty]);

  // بدء السباق أو إعادته
  const startRace = () => {
    sounds.playTap();
    const safeCount = Math.max(5, Math.min(100, questionCount || 12));
    const safeTime = Math.max(20, Math.min(300, raceDuration || 60));

    const q1 = buildPlayerQuestions(safeCount);
    const q2 = buildPlayerQuestions(safeCount);
    setP1Questions(q1);
    setP2Questions(q2);
    setP1Input('');
    setP2Input('');

    const now = Date.now();
    const initP1 = createInitialPlayer(p1Name.trim() || 'المتسابق الأول', false);
    const secondLabel =
      playerMode === 'solo'
        ? 'المتسابق الآلي 🤖'
        : p2Name.trim() || 'المتسابق الثاني';
    const initP2 = createInitialPlayer(secondLabel, playerMode === 'solo' && soloWithBot);
    initP1.questionStartedAt = now;
    initP2.questionStartedAt = now;

    raceRef.current = {
      p1: initP1,
      p2: initP2,
      timeLeft: safeTime,
      elapsed: 0,
      ended: false,
      crossing: false,
      botNextActionAt: now + scheduleNextBotMs()
    };

    setCrossingBanner(null);
    setUiSnapshot({
      p1: { ...initP1 },
      p2: { ...initP2 }
    });
    setTimeRemaining(safeTime);
    setElapsedSeconds(0);
    setWinnerSide(null);
    setPhase('playing');
  };

  // حلقة حركة السيارات والوقود والاندفاع والمؤقت (requestAnimationFrame)
  useEffect(() => {
    if (phase !== 'playing') return;

    let rafId = 0;
    let lastTime = performance.now();
    let lastUiSync = 0;

    const fuelBurnPerSec = difficulty === 'easy' ? 7.5 : difficulty === 'medium' ? 9.5 : 11.5;
    const isTimerMode = raceEndMode === 'timer';
    const hasBot = playerMode === 'solo' && soloWithBot;
    const hasP2 = playerMode === 'dual' || hasBot;

    // سرعة التقدم المستمرة: في نظام الوقت أسرع للوقود، وفي نظام الأسئلة حركة مستمرة هادئة حتى لا يسرق الوقت أثر الإجابات
    const passiveSpeedScale = isTimerMode
      ? Math.max(0.014, Math.min(0.028, 1.35 / Math.max(35, raceDuration)))
      : 0.0045;

    const stepPlayer = (player: PlayerStats, dt: number, nowMs: number) => {
      if (player.feedback && nowMs - player.feedback.ts > 1100) {
        player.feedback = null;
      }
      if (player.lastBoostBadge && nowMs - player.lastBoostBadge.ts > 950) {
        player.lastBoostBadge = null;
      }

      const targetSpeed =
        player.fuel > 1
          ? Math.min(MAX_SPEED, BASE_SPEED + (player.fuel / 100) * (MAX_SPEED - BASE_SPEED) + 18)
          : BASE_SPEED;

      const accelFactor = targetSpeed > player.speed ? 5.2 : 2.3;
      player.speed = Math.min(
        MAX_SPEED,
        Math.max(BASE_SPEED, player.speed + (targetSpeed - player.speed) * Math.min(1, dt * accelFactor))
      );

      if (player.speed > player.maxSpeed) {
        player.maxSpeed = player.speed;
      }

      if (player.fuel > 0) {
        player.fuel = Math.max(0, player.fuel - fuelBurnPerSec * dt);
      }

      // استهلاك دفعة الاندفاع الفوري بسلاسة على المضمار خلال ~0.35 ثانية
      let dashStep = 0;
      if (player.dashBuffer > 0.01) {
        dashStep = Math.min(player.dashBuffer, Math.max(player.dashBuffer * dt * 6.5, dt * 14));
        player.dashBuffer = Math.max(0, player.dashBuffer - dashStep);
      }

      // تقدم المسافة = حركة مستمرة (تزداد بقوة مع الوقود والسرعة) + الاندفاع الفوري من الإجابة
      player.distance = Math.min(
        100,
        player.distance + player.speed * passiveSpeedScale * dt + dashStep
      );
      player.visualDistance = player.distance;
    };

    const tick = (now: number) => {
      const state = raceRef.current;
      if (state.ended) return;

      const dt = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const nowMs = Date.now();

      // إذا كنا في مشهد عبور خط النهاية الاحتفالي نُكمل تحريك السيارة بسلاسة للخط فقط
      if (state.crossing) {
        setUiSnapshot({
          p1: { ...state.p1 },
          p2: { ...state.p2 }
        });
        rafId = requestAnimationFrame(tick);
        return;
      }

      state.elapsed += dt;
      if (isTimerMode) {
        state.timeLeft = Math.max(0, state.timeLeft - dt);
      }

      // تشغيل المتسابق الآلي في الوضع الفردي عند تفعيله
      if (hasBot && nowMs >= state.botNextActionAt && p2Questions.length > 0) {
        const botQ = p2Questions[state.p2.questionIndex % p2Questions.length];
        if (botQ) {
          const accuracyChance = difficulty === 'easy' ? 0.8 : difficulty === 'medium' ? 0.88 : 0.93;
          const willCorrect = Math.random() < accuracyChance;
          const botAns = willCorrect
            ? botQ.answer
            : botQ.options.find(o => o !== botQ.answer) ?? botQ.answer + 1;
          applyAnswerOutcome(state.p2, botQ, botAns, nowMs, false);
        }
        state.botNextActionAt = nowMs + scheduleNextBotMs();
      }

      stepPlayer(state.p1, dt, nowMs);
      if (hasP2) {
        stepPlayer(state.p2, dt, nowMs);
      }

      // التحقق الفعلي من الوصول لخط النهاية (100%)
      if (state.p1.distance >= 100 || (hasP2 && state.p2.distance >= 100)) {
        triggerFinishSequence('finish_line');
        return;
      }

      // التحقق من انتهاء المؤقت في نظام الوقت
      if (isTimerMode && state.timeLeft <= 0) {
        setTimeRemaining(0);
        triggerFinishSequence('timeout');
        return;
      }

      // مزامنة الواجهة (~30fps)
      if (now - lastUiSync >= 32) {
        lastUiSync = now;
        if (isTimerMode) setTimeRemaining(Math.ceil(state.timeLeft));
        setElapsedSeconds(Math.floor(state.elapsed));
        setUiSnapshot({
          p1: { ...state.p1 },
          p2: { ...state.p2 }
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    phase,
    difficulty,
    raceDuration,
    raceEndMode,
    playerMode,
    soloWithBot,
    p2Questions,
    applyAnswerOutcome,
    scheduleNextBotMs,
    triggerFinishSequence
  ]);

  // إرسال إجابة عبر الكتابة أو الضغط على خيار متعدد
  const submitAnswerValue = useCallback(
    (side: 'p1' | 'p2', numericAns: number) => {
      if (phase !== 'playing' || raceRef.current.ended || raceRef.current.crossing) return;
      if (side === 'p2' && playerMode === 'solo') return;

      const questions = side === 'p1' ? p1Questions : p2Questions;
      const player = side === 'p1' ? raceRef.current.p1 : raceRef.current.p2;
      const currentQ = questions[player.questionIndex % Math.max(1, questions.length)];
      if (!currentQ) return;

      applyAnswerOutcome(player, currentQ, numericAns, Date.now(), true);

      if (side === 'p1') setP1Input('');
      else setP2Input('');

      // فحص فوري إذا وصل اللاعب لـ 100% بالاندفاع
      if (player.distance + player.dashBuffer >= 100 && player.distance >= 99.5) {
        player.distance = 100;
      }

      setUiSnapshot({
        p1: { ...raceRef.current.p1 },
        p2: { ...raceRef.current.p2 }
      });
    },
    [phase, playerMode, p1Questions, p2Questions, applyAnswerOutcome]
  );

  const submitTypedAnswer = (side: 'p1' | 'p2') => {
    const rawInput = side === 'p1' ? p1Input : p2Input;
    const cleaned = normalizeDigits(rawInput.trim());
    if (!cleaned) return;
    submitAnswerValue(side, parseInt(cleaned, 10));
  };

  const appendKeypadDigit = (side: 'p1' | 'p2', digit: string) => {
    if (phase !== 'playing' || raceRef.current.crossing) return;
    sounds.playTap();
    if (side === 'p1') {
      setP1Input(prev => (prev.length < 4 ? prev + digit : prev));
    } else {
      setP2Input(prev => (prev.length < 4 ? prev + digit : prev));
    }
  };

  const clearOrBackspace = (side: 'p1' | 'p2', all: boolean = false) => {
    if (phase !== 'playing' || raceRef.current.crossing) return;
    sounds.playTap();
    if (side === 'p1') {
      setP1Input(prev => (all ? '' : prev.slice(0, -1)));
    } else {
      setP2Input(prev => (all ? '' : prev.slice(0, -1)));
    }
  };

  // دعم اختصارات لوحة المفاتيح في الوضع الفردي لخيارات الاختيار من متعدد (١-٤)
  useEffect(() => {
    if (phase !== 'playing' || playerMode !== 'solo' || answerInputMode !== 'choices') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (raceRef.current.crossing || raceRef.current.ended) return;
      const idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx !== -1) {
        const player = raceRef.current.p1;
        const currentQ = p1Questions[player.questionIndex % Math.max(1, p1Questions.length)];
        if (currentQ && currentQ.options[idx] !== undefined) {
          submitAnswerValue('p1', currentQ.options[idx]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, playerMode, answerInputMode, p1Questions, submitAnswerValue]);

  const renderPlayerCockpit = (side: 'p1' | 'p2') => {
    const isP1 = side === 'p1';
    const player = isP1 ? uiSnapshot.p1 : uiSnapshot.p2;
    const questions = isP1 ? p1Questions : p2Questions;
    const currentQ = questions[player.questionIndex % Math.max(1, questions.length)];
    const inputVal = isP1 ? p1Input : p2Input;
    const isBoosting = player.fuel > 8 && player.speed > BASE_SPEED + 10;

    const displayCounter =
      raceEndMode === 'questions'
        ? player.correctCount >= questionCount
          ? `تم إنجاز الهدف! 🏁`
          : `صحيحة: ${toHindi(player.correctCount)} / ${toHindi(questionCount)}`
        : `سؤال ${toHindi(player.questionIndex + 1)}`;

    const accentBorder = isP1 ? 'border-amber-500/45' : 'border-cyan-500/45';
    const headerGradient = isP1
      ? 'from-amber-500/20 via-amber-500/10 to-transparent border-amber-500/30'
      : 'from-cyan-500/20 via-cyan-500/10 to-transparent border-cyan-500/30';
    const badgeColor = isP1 ? 'bg-amber-400 text-slate-950' : 'bg-cyan-400 text-slate-950';
    const submitBtnClass = isP1
      ? 'bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950'
      : 'bg-gradient-to-r from-cyan-500 to-sky-400 hover:from-cyan-400 hover:to-sky-300 text-slate-950';
    const choiceBtnClass = isP1
      ? 'bg-slate-800 hover:bg-amber-500 hover:text-slate-950 hover:border-amber-300 border-slate-700 text-white'
      : 'bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 hover:border-cyan-300 border-slate-700 text-white';

    return (
      <div
        className={`bg-slate-900/95 border-2 ${accentBorder} rounded-3xl p-3.5 sm:p-4 shadow-2xl flex flex-col justify-between space-y-3 h-full`}
      >
        {/* رأس لوحة المتسابق */}
        <div
          className={`flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-gradient-to-l ${headerGradient} border`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className={`px-2 py-0.5 rounded-lg text-[11px] font-black shrink-0 ${badgeColor}`}>
              {isP1 ? 'الطالب ١' : 'الطالب ٢'}
            </span>
            <span className="text-sm sm:text-base font-black text-white truncate font-['El_Messiri',serif]">
              {player.name}
            </span>
          </div>
          <span className="text-[11px] font-mono font-bold text-slate-200 shrink-0">
            {displayCounter}
          </span>
        </div>

        {/* مؤشر الوقود والسرعة الحالية */}
        <div className="grid grid-cols-2 gap-2">
          <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-2.5 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-black">
              <span className="text-slate-300 flex items-center gap-1">
                <Fuel className="w-3.5 h-3.5 text-amber-400" />
                <span>خزان الوقود</span>
              </span>
              <span className="font-mono text-amber-300">{toHindi(Math.round(player.fuel))}٪</span>
            </div>
            <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  player.fuel > 50
                    ? 'bg-gradient-to-r from-emerald-500 to-lime-400'
                    : player.fuel > 15
                    ? 'bg-gradient-to-r from-amber-500 to-yellow-400'
                    : 'bg-gradient-to-r from-rose-600 to-orange-500'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, player.fuel))}%` }}
              />
            </div>
          </div>

          <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-between text-[11px] font-black">
              <span className="text-slate-300 flex items-center gap-1">
                <Gauge className={`w-3.5 h-3.5 ${isBoosting ? 'text-emerald-400 animate-spin' : 'text-slate-400'}`} />
                <span>السرعة</span>
              </span>
              {isBoosting && (
                <span className="text-[10px] font-black text-emerald-400 flex items-center gap-0.5">
                  <Zap className="w-3 h-3 fill-current" />
                  <span>تيربو</span>
                </span>
              )}
            </div>
            <div className="font-mono font-black text-base sm:text-lg text-white">
              {toHindi(Math.round(player.speed))}{' '}
              <span className="text-[10px] text-slate-400 font-bold">كم/س</span>
            </div>
          </div>
        </div>

        {/* بطاقة السؤال ومنطقة الإجابة (اختيار من متعدد أو كتابة) */}
        <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-3 sm:p-4 text-center space-y-3 relative overflow-hidden flex-1 flex flex-col justify-center">
          {currentQ && (
            <AnimatePresence mode="wait">
              <motion.div
                key={player.questionIndex}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.14 }}
                className="text-4xl sm:text-5xl font-black font-mono text-white tracking-wider flex items-center justify-center gap-2.5 select-none py-1"
              >
                <span>{toHindi(currentQ.a)}</span>
                <span className={isP1 ? 'text-amber-400' : 'text-cyan-400'}>×</span>
                <span>{toHindi(currentQ.b)}</span>
                <span className="text-slate-500">=</span>
                <span className="text-indigo-400">؟</span>
              </motion.div>
            </AnimatePresence>
          )}

          {/* التغذية الراجعة السريعة */}
          <div className="min-h-[26px] flex items-center justify-center">
            <AnimatePresence mode="wait">
              {player.feedback ? (
                <motion.div
                  key={player.feedback.ts}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={`text-[11px] font-black px-2.5 py-1 rounded-lg flex items-center gap-1 ${
                    player.feedback.type === 'correct'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  }`}
                >
                  {player.feedback.type === 'correct' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{player.feedback.text}</span>
                </motion.div>
              ) : (
                <span className="text-[11px] text-slate-400 font-bold">
                  الإجابة الأسرع تعطي وقوداً واندفاعاً أكبر نحو خط النهاية ⚡
                </span>
              )}
            </AnimatePresence>
          </div>

          {/* وضع الإجابة: اختيار من متعدد */}
          {answerInputMode === 'choices' && currentQ && (
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              {currentQ.options.map((opt, idx) => (
                <button
                  key={`${player.questionIndex}-${idx}`}
                  type="button"
                  disabled={!!crossingBanner}
                  onClick={() => submitAnswerValue(side, opt)}
                  className={`py-4 sm:py-5 rounded-2xl border-2 font-mono font-black text-2xl sm:text-3xl shadow-md transition-all active:scale-95 cursor-pointer disabled:opacity-50 ${choiceBtnClass}`}
                >
                  {toHindi(opt)}
                </button>
              ))}
            </div>
          )}

          {/* وضع الإجابة: نظام الكتابة مع لوحة الأرقام اللمسية */}
          {answerInputMode === 'typing' && (
            <>
              <form
                onSubmit={e => {
                  e.preventDefault();
                  submitTypedAnswer(side);
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  inputMode="numeric"
                  autoFocus={playerMode === 'solo'}
                  value={inputVal ? toHindi(inputVal) : ''}
                  onChange={e => {
                    const normalized = normalizeDigits(e.target.value);
                    if (side === 'p1') setP1Input(normalized.slice(0, 4));
                    else setP2Input(normalized.slice(0, 4));
                  }}
                  placeholder="اكتب الناتج..."
                  className={`flex-1 min-w-0 bg-slate-900 border-2 ${
                    isP1 ? 'focus:border-amber-400 border-slate-700' : 'focus:border-cyan-400 border-slate-700'
                  } rounded-xl px-3 py-2 text-center font-mono font-black text-xl text-white outline-none transition-colors`}
                />
                <button
                  type="submit"
                  disabled={!inputVal || !!crossingBanner}
                  className={`px-4 py-2.5 rounded-xl font-black text-sm shadow-md transition-all active:scale-95 disabled:opacity-40 cursor-pointer shrink-0 ${submitBtnClass}`}
                >
                  تحقق
                </button>
              </form>

              <div className="grid grid-cols-3 gap-1.5 pt-1" dir="ltr">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(d => (
                  <button
                    key={d}
                    type="button"
                    disabled={!!crossingBanner}
                    onClick={() => appendKeypadDigit(side, d)}
                    className="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-white font-mono font-black text-base border border-slate-700/80 transition-all cursor-pointer"
                  >
                    {toHindi(d)}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={!!crossingBanner}
                  onClick={() => clearOrBackspace(side, false)}
                  onDoubleClick={() => clearOrBackspace(side, true)}
                  className="py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 active:scale-95 text-rose-300 font-black text-xs border border-rose-500/30 flex items-center justify-center gap-1 cursor-pointer"
                  title="مسح"
                >
                  <Delete className="w-4 h-4" />
                  <span>مسح</span>
                </button>
                <button
                  type="button"
                  disabled={!!crossingBanner}
                  onClick={() => appendKeypadDigit(side, '0')}
                  className="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-white font-mono font-black text-base border border-slate-700/80 transition-all cursor-pointer"
                >
                  {toHindi('0')}
                </button>
                <button
                  type="button"
                  disabled={!inputVal || !!crossingBanner}
                  onClick={() => submitTypedAnswer(side)}
                  className={`py-2 rounded-xl font-black text-xs flex items-center justify-center gap-1 active:scale-95 disabled:opacity-40 cursor-pointer ${submitBtnClass}`}
                >
                  <Check className="w-4 h-4 stroke-[3]" />
                  <span>تحقق</span>
                </button>
              </div>
            </>
          )}
        </div>

        {/* إحصائيات الإجابات والمكتسبات */}
        <div className="grid grid-cols-3 gap-1.5 text-center text-[11px] font-bold">
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl py-1.5 px-1">
            <span className="text-emerald-400 font-mono font-black block text-sm">
              {toHindi(player.correctCount)}
            </span>
            <span className="text-slate-400">صحيحة</span>
          </div>
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl py-1.5 px-1">
            <span className="text-rose-400 font-mono font-black block text-sm">
              {toHindi(player.wrongCount)}
            </span>
            <span className="text-slate-400">خاطئة</span>
          </div>
          <div className="bg-slate-950/70 border border-slate-800 rounded-xl py-1.5 px-1">
            <span className="text-amber-300 font-mono font-black block text-sm">
              {toHindi(player.totalFuelEarned)}
            </span>
            <span className="text-slate-400">وقود مكتسب</span>
          </div>
        </div>
      </div>
    );
  };

  const hasSecondCompetitor = playerMode === 'dual' || soloWithBot;
  const p1Lead = hasSecondCompetitor && uiSnapshot.p1.distance > uiSnapshot.p2.distance + 0.5;
  const p2Lead = hasSecondCompetitor && uiSnapshot.p2.distance > uiSnapshot.p1.distance + 0.5;

  // عنصر مضمار السباق مشترك بين الفردي والزوجي
  const renderRaceTrack = () => (
    <div className="bg-slate-900/95 border-2 border-slate-800 rounded-3xl p-3.5 sm:p-4 shadow-2xl flex flex-col justify-between space-y-3 h-full relative overflow-hidden">
      <div className="flex items-center justify-between text-xs font-black">
        <span className="text-amber-400 flex items-center gap-1.5">
          <Flame className="w-4 h-4" />
          <span>مضمار السباق التفاعلي</span>
        </span>
        <span className="text-[11px] text-slate-300 font-bold">
          {raceEndMode === 'questions'
            ? `أول الواصلين للخط (${toHindi(questionCount)} إجابات) يفوز 🏁`
            : 'أول الواصلين للخط أو الأكثر مسافة يفوز 🏁'}
        </span>
      </div>

      {/* المضمار (يسار -> يمين حتى خط النهاية) */}
      <div
        dir="ltr"
        className={`relative flex-1 ${
          hasSecondCompetitor ? 'min-h-[250px] sm:min-h-[300px]' : 'min-h-[175px] sm:min-h-[210px]'
        } rounded-2xl bg-gradient-to-b from-slate-800 via-slate-900 to-slate-800 border-2 border-slate-700 overflow-hidden flex flex-col justify-between py-4 px-3 shadow-inner`}
      >
        {/* خط البداية */}
        <div className="absolute top-0 bottom-0 left-4 w-1 bg-emerald-400/60 pointer-events-none" />
        <div className="absolute top-1 left-2 text-[10px] font-black text-emerald-300 bg-slate-950/85 px-1.5 py-0.5 rounded z-10">
          البداية
        </div>

        {/* علامات المسافة على الأسفلت */}
        {[25, 50, 75].map(mark => (
          <div
            key={mark}
            style={{ left: `${mark}%` }}
            className="absolute top-0 bottom-0 border-l border-dashed border-slate-600/40 pointer-events-none"
          >
            <span className="absolute bottom-1 -translate-x-1/2 text-[9px] font-mono font-bold text-slate-400">
              {toHindi(mark)}٪
            </span>
          </div>
        ))}

        {/* خط النهاية المربع الحقيقي */}
        <div
          className="absolute top-0 bottom-0 right-5 w-5 opacity-95 pointer-events-none shadow-[0_0_16px_rgba(251,191,36,0.45)]"
          style={{
            backgroundImage: 'repeating-conic-gradient(#ffffff 0% 25%, #0f172a 0% 50%)',
            backgroundSize: '10px 10px'
          }}
        />
        <div className="absolute top-1 right-2 text-[10px] font-black text-amber-300 bg-slate-950/95 px-2 py-0.5 rounded border border-amber-400/60 z-10 shadow">
          خط النهاية 🏁
        </div>

        {/* المسار الأول: سيارة المتسابق الأول (الذهبية) */}
        <div
          className={`relative flex-1 flex items-center ${
            hasSecondCompetitor ? 'border-b-2 border-dashed border-slate-500/45 my-1' : 'my-2'
          }`}
        >
          {(uiSnapshot.p1.fuel > 8 || uiSnapshot.p1.dashBuffer > 0.2) && (
            <motion.div
              animate={{ backgroundPositionX: ['0px', '-40px'] }}
              transition={{ duration: 0.25, repeat: Infinity, ease: 'linear' }}
              className="absolute inset-0 opacity-25 pointer-events-none"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(90deg, transparent 0px, transparent 20px, #fbbf24 20px, #fbbf24 34px)',
                backgroundSize: '40px 2px',
                backgroundRepeat: 'repeat-x',
                backgroundPositionY: 'center'
              }}
            />
          )}

          <div
            className="absolute top-1/2 -translate-y-1/2 will-change-transform flex flex-col items-center z-20 transition-[left] duration-300 ease-out"
            style={{
              left: `calc((100% - 102px) * ${Math.min(104, uiSnapshot.p1.visualDistance) / 100} + 10px)`
            }}
          >
            {/* شارة تسارع لحظية فوق السيارة */}
            <AnimatePresence>
              {uiSnapshot.p1.lastBoostBadge && (
                <motion.div
                  key={uiSnapshot.p1.lastBoostBadge.ts}
                  initial={{ opacity: 0, y: 6, scale: 0.8 }}
                  animate={{ opacity: 1, y: -2, scale: 1 }}
                  exit={{ opacity: 0, y: -10 }}
                  className="mb-0.5 px-1.5 py-0.5 rounded-md bg-slate-950/95 border border-amber-400/60 text-[9px] font-black text-amber-300 whitespace-nowrap shadow"
                >
                  {uiSnapshot.p1.lastBoostBadge.text}
                </motion.div>
              )}
            </AnimatePresence>

            {/* اسم الطالب الأول فوق سيارته */}
            <div className="mb-1 px-2 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-[10px] font-black shadow-md whitespace-nowrap max-w-[115px] truncate">
              {uiSnapshot.p1.name}
            </div>
            <CartoonRaceCar
              variant="amber"
              isBoosting={uiSnapshot.p1.fuel > 8 && uiSnapshot.p1.speed > BASE_SPEED + 10}
              isDashing={uiSnapshot.p1.dashBuffer > 0.25}
              speed={uiSnapshot.p1.speed}
              labelNumber="1"
            />
          </div>
        </div>

        {/* المسار الثاني: الطالب الثاني أو المتسابق الآلي */}
        {hasSecondCompetitor && (
          <div className="relative flex-1 flex items-center my-1">
            {(uiSnapshot.p2.fuel > 8 || uiSnapshot.p2.dashBuffer > 0.2) && (
              <motion.div
                animate={{ backgroundPositionX: ['0px', '-40px'] }}
                transition={{ duration: 0.25, repeat: Infinity, ease: 'linear' }}
                className="absolute inset-0 opacity-25 pointer-events-none"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(90deg, transparent 0px, transparent 20px, #38bdf8 20px, #38bdf8 34px)',
                  backgroundSize: '40px 2px',
                  backgroundRepeat: 'repeat-x',
                  backgroundPositionY: 'center'
                }}
              />
            )}

            <div
              className="absolute top-1/2 -translate-y-1/2 will-change-transform flex flex-col items-center z-20 transition-[left] duration-300 ease-out"
              style={{
                left: `calc((100% - 102px) * ${Math.min(104, uiSnapshot.p2.visualDistance) / 100} + 10px)`
              }}
            >
              <AnimatePresence>
                {uiSnapshot.p2.lastBoostBadge && (
                  <motion.div
                    key={uiSnapshot.p2.lastBoostBadge.ts}
                    initial={{ opacity: 0, y: 6, scale: 0.8 }}
                    animate={{ opacity: 1, y: -2, scale: 1 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="mb-0.5 px-1.5 py-0.5 rounded-md bg-slate-950/95 border border-cyan-400/60 text-[9px] font-black text-cyan-300 whitespace-nowrap shadow"
                  >
                    {uiSnapshot.p2.lastBoostBadge.text}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* اسم المتسابق الثاني فوق سيارته */}
              <div className="mb-1 px-2 py-0.5 rounded-lg bg-cyan-400 text-slate-950 text-[10px] font-black shadow-md whitespace-nowrap max-w-[115px] truncate">
                {uiSnapshot.p2.name}
              </div>
              <CartoonRaceCar
                variant="cyan"
                isBoosting={uiSnapshot.p2.fuel > 8 && uiSnapshot.p2.speed > BASE_SPEED + 10}
                isDashing={uiSnapshot.p2.dashBuffer > 0.25}
                speed={uiSnapshot.p2.speed}
                labelNumber={uiSnapshot.p2.isBot ? '🤖' : '2'}
              />
            </div>
          </div>
        )}

        {/* لافتة عبور خط النهاية الاحتفالية مباشرة فوق المضمار */}
        <AnimatePresence>
          {crossingBanner && (
            <motion.div
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              dir="rtl"
              className="absolute inset-0 z-30 bg-slate-950/55 backdrop-blur-[2px] flex items-center justify-center p-4"
            >
              <div className="bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 px-5 py-3 rounded-2xl shadow-2xl border-2 border-white text-center space-y-1">
                <div className="text-xs font-black">
                  {crossingBanner.reason === 'finish_line'
                    ? '🏁 الوصول إلى خط النهاية!'
                    : '⏱️ انتهى الوقت — انطلاقة التتويج!'}
                </div>
                <div className="text-base sm:text-xl font-black font-['El_Messiri',serif]">
                  {crossingBanner.winnerName}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* مقارنة المسافة المقطوعة أسفل المضمار */}
      <div className={`grid gap-2 text-xs font-bold ${hasSecondCompetitor ? 'grid-cols-2' : 'grid-cols-1'}`}>
        <div className="bg-slate-950/90 border border-amber-500/30 rounded-xl p-2 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-amber-300 truncate max-w-[110px]">{uiSnapshot.p1.name}</span>
            <span className="font-mono text-white">
              {toHindi(Math.round((uiSnapshot.p1.distance / 100) * TRACK_DISTANCE_METERS))} م (
              {toHindi(Math.round(uiSnapshot.p1.distance))}٪)
            </span>
          </div>
          <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-150"
              style={{ width: `${Math.min(100, uiSnapshot.p1.distance)}%` }}
            />
          </div>
        </div>

        {hasSecondCompetitor && (
          <div className="bg-slate-950/90 border border-cyan-500/30 rounded-xl p-2 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-cyan-300 truncate max-w-[110px]">{uiSnapshot.p2.name}</span>
              <span className="font-mono text-white">
                {toHindi(Math.round((uiSnapshot.p2.distance / 100) * TRACK_DISTANCE_METERS))} م (
                {toHindi(Math.round(uiSnapshot.p2.distance))}٪)
              </span>
            </div>
            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-sky-400 transition-all duration-150"
                style={{ width: `${Math.min(100, uiSnapshot.p2.distance)}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans flex flex-col justify-between dir-rtl">
      {/* الشريط العلوي المتوافق مع المنصة */}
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
            {stageNumber ? `المرحلة ${toHindi(stageNumber)}: ` : ''}🏎️ سباق أبطال جدول الضرب
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {phase === 'playing' && (
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                raceRef.current.ended = true;
                setPhase('setup');
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">إعدادات السباق</span>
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

      {/* المحتوى الرئيسي */}
      <main
        className={`flex-1 flex flex-col items-center justify-center p-3 sm:p-5 mx-auto w-full my-auto ${
          phase === 'playing' ? 'max-w-[1440px]' : 'max-w-4xl'
        }`}
      >
        {/* ١. شاشة إعداد السباق */}
        {phase === 'setup' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full bg-slate-900/95 border border-slate-800 p-5 sm:p-6 rounded-3xl shadow-2xl space-y-5"
          >
            <div className="text-center space-y-1.5 pb-3 border-b border-slate-800/80">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-black">
                <Flag className="w-3.5 h-3.5" />
                <span>تحدي السرعة والوقود حتى خط النهاية</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-white font-['El_Messiri',serif]">
                إعداد سباق أبطال جدول الضرب
              </h1>
              <p className="text-xs text-slate-400 font-bold">
                كل إجابة صحيحة أسرع تمنح سيارتك وقوداً واندفاعاً فورياً لتسبق خصمك وتعبر خط النهاية!
              </p>
            </div>

            {/* صف الأنماط الرئيسية الثلاثة: (فردي/زوجي • نظام الوقت/الأسئلة • اختيار/كتابة) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* نمط المسابقة: فردية أم زوجية */}
              <div className="bg-slate-950/65 p-3.5 rounded-2xl border border-slate-800 space-y-2.5">
                <span className="text-xs font-black text-amber-400 block">١. نمط المشاركة:</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setPlayerMode('dual');
                    }}
                    className={`py-2.5 px-2 rounded-xl text-xs font-black border flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      playerMode === 'dual'
                        ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-sm'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>زوجية (١ ضد ١)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setPlayerMode('solo');
                    }}
                    className={`py-2.5 px-2 rounded-xl text-xs font-black border flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      playerMode === 'solo'
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400 shadow-sm'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>فردية (طالب ١)</span>
                  </button>
                </div>
                {playerMode === 'solo' && (
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setSoloWithBot(prev => !prev);
                    }}
                    className={`w-full py-1.5 px-2.5 rounded-xl text-[11px] font-black border flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      soloWithBot
                        ? 'bg-indigo-600/30 border-indigo-400/60 text-indigo-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    <Bot className="w-3.5 h-3.5" />
                    <span>{soloWithBot ? 'مع منافس آلي على المضمار 🤖' : 'سيارة واحدة (تحدي شخصي) 🏎️'}</span>
                  </button>
                )}
              </div>

              {/* نظام السباق: عدد الأسئلة أم الوقت */}
              <div className="bg-slate-950/65 p-3.5 rounded-2xl border border-slate-800 space-y-2.5">
                <span className="text-xs font-black text-amber-400 block">٢. نظام السباق:</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setRaceEndMode('questions');
                    }}
                    className={`py-2.5 px-2 rounded-xl text-xs font-black border flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      raceEndMode === 'questions'
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-sm'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                    }`}
                  >
                    <Hash className="w-3.5 h-3.5" />
                    <span>عدد الأسئلة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setRaceEndMode('timer');
                    }}
                    className={`py-2.5 px-2 rounded-xl text-xs font-black border flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      raceEndMode === 'timer'
                        ? 'bg-indigo-500 text-white border-indigo-400 shadow-sm'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                    }`}
                  >
                    <Timer className="w-3.5 h-3.5" />
                    <span>نظام الوقت</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 font-medium leading-snug">
                  {raceEndMode === 'questions'
                    ? 'الأسرع في إكمال الهدف يعبر خط النهاية أولاً ويفوز!'
                    : 'سباق مع مؤقت تنازلي — الأسرع والأدق يصل للخط أولاً.'}
                </p>
              </div>

              {/* طريقة الإجابة: اختيار من متعدد أم كتابة */}
              <div className="bg-slate-950/65 p-3.5 rounded-2xl border border-slate-800 space-y-2.5">
                <span className="text-xs font-black text-amber-400 block">٣. طريقة الإجابة:</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setAnswerInputMode('choices');
                    }}
                    className={`py-2.5 px-2 rounded-xl text-xs font-black border flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      answerInputMode === 'choices'
                        ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-sm'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>اختيار من متعدد</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setAnswerInputMode('typing');
                    }}
                    className={`py-2.5 px-2 rounded-xl text-xs font-black border flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      answerInputMode === 'typing'
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400 shadow-sm'
                        : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
                    }`}
                  >
                    <Keyboard className="w-3.5 h-3.5" />
                    <span>نظام الكتابة</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 font-medium leading-snug">
                  {answerInputMode === 'choices'
                    ? '٤ خيارات كبيرة سريعة اللمس ومثالية للسبورة والجوال.'
                    : 'كتابة الناتج مباشرة عبر لوحة الأرقام أو المفاتيح.'}
                </p>
              </div>
            </div>

            {/* أسماء المتسابقين */}
            <div className={`grid gap-3 ${playerMode === 'dual' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
              <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-amber-500/30 space-y-2">
                <label className="text-xs font-black text-amber-400 block">
                  {playerMode === 'dual'
                    ? '٤. اسم الطالب الأول (السيارة الذهبية - اليمين):'
                    : '٤. اسم المتسابق (السيارة الذهبية):'}
                </label>
                <input
                  type="text"
                  value={p1Name}
                  onChange={e => setP1Name(e.target.value)}
                  placeholder="اكتب اسم الطالب..."
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none focus:border-amber-400"
                />
              </div>

              {playerMode === 'dual' && (
                <div className="bg-slate-950/70 p-3.5 rounded-2xl border border-cyan-500/30 space-y-2">
                  <label className="text-xs font-black text-cyan-400 block">
                    ٥. اسم الطالب الثاني (السيارة السماوية - اليسار):
                  </label>
                  <input
                    type="text"
                    value={p2Name}
                    onChange={e => setP2Name(e.target.value)}
                    placeholder="اكتب اسم المتسابق الثاني..."
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm font-bold text-white outline-none focus:border-cyan-400"
                  />
                </div>
              )}
            </div>

            {/* اختيار الجداول من ١ إلى ١٢ */}
            <div className="bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800/80 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black text-amber-400">
                  اختيار الجداول (من ١ إلى ١٢):
                </span>
                <div className="flex items-center gap-2 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setSelectedTables([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
                    }}
                    className="text-amber-400 hover:text-amber-300 cursor-pointer"
                  >
                    الكل (١-١٢)
                  </button>
                  <span className="text-slate-700">•</span>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setSelectedTables([1, 2, 3, 4, 5]);
                    }}
                    className="text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    الأساسية (١-٥)
                  </button>
                  <span className="text-slate-700">•</span>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setSelectedTables([6, 7, 8, 9, 10, 11, 12]);
                    }}
                    className="text-emerald-400 hover:text-emerald-300 cursor-pointer"
                  >
                    المتقدمة (٦-١٢)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(n => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => toggleTable(n)}
                    className={`h-9 rounded-xl font-black text-xs sm:text-sm border transition-all font-mono cursor-pointer ${
                      selectedTables.includes(n)
                        ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-sm'
                        : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                    }`}
                  >
                    {toHindi(n)}
                  </button>
                ))}
              </div>
            </div>

            {/* ضبط القيمة (عدد الأسئلة أو الثواني) ومستوى الصعوبة */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {raceEndMode === 'questions' ? (
                <div className="bg-slate-950/60 p-3.5 rounded-2xl border border-emerald-500/30 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-black">
                    <span className="text-emerald-400 flex items-center gap-1">
                      <Hash className="w-3.5 h-3.5" />
                      <span>هدف الأسئلة للوصول إلى خط النهاية:</span>
                    </span>
                    <span className="font-mono text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-lg border border-emerald-500/30">
                      {toHindi(questionCount)} سؤالاً
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[8, 12, 15, 25].map(cnt => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => {
                          sounds.playTap();
                          setQuestionCount(cnt);
                        }}
                        className={`py-2 rounded-xl text-xs font-black font-mono border cursor-pointer ${
                          questionCount === cnt
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                            : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                        }`}
                      >
                        {toHindi(cnt)}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min="5"
                    max="100"
                    value={questionCount}
                    onChange={e => setQuestionCount(Math.max(5, Math.min(100, Number(e.target.value) || 5)))}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-center font-mono font-black text-sm text-white outline-none focus:border-emerald-400"
                  />
                </div>
              ) : (
                <div className="bg-slate-950/60 p-3.5 rounded-2xl border border-cyan-500/30 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-black">
                    <span className="text-cyan-400 flex items-center gap-1">
                      <Timer className="w-3.5 h-3.5" />
                      <span>مدة السباق بالثواني:</span>
                    </span>
                    <span className="font-mono text-cyan-300 bg-cyan-500/10 px-2 py-0.5 rounded-lg border border-cyan-500/30">
                      {toHindi(raceDuration)} ثانية
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[45, 60, 90, 120].map(sec => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => {
                          sounds.playTap();
                          setRaceDuration(sec);
                        }}
                        className={`py-2 rounded-xl text-xs font-black font-mono border cursor-pointer ${
                          raceDuration === sec
                            ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                            : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                        }`}
                      >
                        {toHindi(sec)}ث
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min="20"
                    max="300"
                    value={raceDuration}
                    onChange={e => setRaceDuration(Math.max(20, Math.min(300, Number(e.target.value) || 20)))}
                    className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-center font-mono font-black text-sm text-white outline-none focus:border-cyan-400"
                  />
                </div>
              )}

              {/* مستوى الصعوبة */}
              <div className="bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800/80 space-y-2.5">
                <span className="text-xs font-black text-amber-400 block">مستوى الصعوبة:</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'easy', label: 'سهل', hint: '١-٦' },
                    { id: 'medium', label: 'متوسط', hint: '١-١٠' },
                    { id: 'hard', label: 'صعب', hint: '١-١٢' }
                  ].map(lvl => (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => {
                        sounds.playTap();
                        setDifficulty(lvl.id as Difficulty);
                      }}
                      className={`py-2.5 px-1 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                        difficulty === lvl.id
                          ? 'bg-indigo-600 text-white border-indigo-400 shadow-sm'
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      <span className="block">{lvl.label}</span>
                      <span className="text-[10px] opacity-80 font-mono">({lvl.hint})</span>
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-400 font-medium">
                  يحدد نطاق عوامل الضرب وسرعة استهلاك الوقود وسرعة المنافس الآلي.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={startRace}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-base shadow-xl shadow-amber-500/25 flex items-center justify-center gap-2 transition-all hover:scale-[1.01] cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>ابدأ سباق أبطال جدول الضرب 🏁</span>
            </button>
          </motion.div>
        )}

        {/* ٢. شاشة السباق النشطة */}
        {phase === 'playing' && (
          <div className="w-full space-y-3">
            {/* شريط المعلومات والمؤقت العلوي */}
            <div className="bg-slate-900/95 border border-slate-800 rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-lg">
              <div className="flex items-center gap-2 text-xs font-black text-slate-300">
                <Flag className="w-4 h-4 text-amber-400" />
                <span>المسافة: {toHindi(TRACK_DISTANCE_METERS)} متر</span>
                <span className="text-slate-600">•</span>
                <span>أعلى سرعة: {toHindi(MAX_SPEED)} كم/س</span>
              </div>

              {raceEndMode === 'timer' ? (
                <div
                  className={`flex items-center gap-2 px-4 py-1.5 rounded-xl font-mono font-black text-base sm:text-lg border ${
                    timeRemaining <= 10
                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/50 animate-pulse'
                      : 'bg-slate-950 text-amber-400 border-amber-500/30'
                  }`}
                >
                  <Timer className="w-4 h-4" />
                  <span>الوقت المتبقي: {toHindi(timeRemaining)} ثانية</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 px-4 py-1.5 rounded-xl font-mono font-black text-sm sm:text-base border bg-slate-950 text-emerald-300 border-emerald-500/35">
                  <Hash className="w-4 h-4" />
                  <span>هدف الفوز: {toHindi(questionCount)} إجابات (⏱ {toHindi(elapsedSeconds)}ث)</span>
                </div>
              )}

              <div className="text-xs font-black">
                {!hasSecondCompetitor ? (
                  <span className="text-amber-300">
                    🏎️ التقدم: {toHindi(Math.round(uiSnapshot.p1.distance))}٪
                  </span>
                ) : p1Lead ? (
                  <span className="text-amber-300">👑 المتصدر: {uiSnapshot.p1.name}</span>
                ) : p2Lead ? (
                  <span className="text-cyan-300">👑 المتصدر: {uiSnapshot.p2.name}</span>
                ) : (
                  <span className="text-emerald-300">⚡ السباق متقارب!</span>
                )}
              </div>
            </div>

            {playerMode === 'dual' ? (
              /* التخطيط الثلاثي للوضع الزوجي: يمين (طالب ١) + وسط (المضمار) + يسار (طالب ٢) */
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
                <div className="lg:col-span-4 order-2 lg:order-1">
                  {renderPlayerCockpit('p1')}
                </div>

                <div className="lg:col-span-4 order-1 lg:order-2">
                  {renderRaceTrack()}
                </div>

                <div className="lg:col-span-4 order-3">
                  {renderPlayerCockpit('p2')}
                </div>
              </div>
            ) : (
              /* التخطيط الثنائي المريح للوضع الفردي: المضمار الواسع + لوحة الطالب */
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch max-w-6xl mx-auto">
                <div className="lg:col-span-7 order-1">
                  {renderRaceTrack()}
                </div>
                <div className="lg:col-span-5 order-2">
                  {renderPlayerCockpit('p1')}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ٣. شاشة النتائج الختامية للسباق */}
        {phase === 'finished' && (
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full bg-slate-900/95 border border-slate-800 p-5 sm:p-7 rounded-3xl shadow-2xl space-y-6"
          >
            {/* تتويج الفائز */}
            <div className="text-center space-y-2 pb-4 border-b border-slate-800">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 text-slate-950 flex items-center justify-center shadow-xl shadow-amber-500/25">
                <Trophy className="w-9 h-9" />
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-black">
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {finishReason === 'finish_line'
                    ? `حُسِم السباق بعبور خط النهاية في ${toHindi(elapsedSeconds)} ثانية 🏁`
                    : 'انتهى وقت السباق — الفوز للأقرب إلى خط النهاية ⏱️'}
                </span>
              </div>

              <h2 className="text-2xl sm:text-3xl font-black text-white font-['El_Messiri',serif]">
                {!hasSecondCompetitor
                  ? `بطل التحدي الفردي: ${uiSnapshot.p1.name} 🏆`
                  : winnerSide === 'tie'
                  ? 'تعادل بطولي رائع بين المتسابقين! 🤝'
                  : `بطل السباق: ${winnerSide === 'p1' ? uiSnapshot.p1.name : uiSnapshot.p2.name} 🏆`}
              </h2>
            </div>

            {/* بطاقات مقارنة النتائج */}
            <div
              className={`grid gap-4 ${
                hasSecondCompetitor ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 max-w-xl mx-auto w-full'
              }`}
            >
              {(hasSecondCompetitor ? (['p1', 'p2'] as const) : (['p1'] as const)).map(side => {
                const player = side === 'p1' ? uiSnapshot.p1 : uiSnapshot.p2;
                const isWinner = winnerSide === side || !hasSecondCompetitor;
                const accuracy =
                  player.answeredCount > 0
                    ? Math.round((player.correctCount / player.answeredCount) * 100)
                    : 0;
                const meters = Math.round((player.distance / 100) * TRACK_DISTANCE_METERS);

                return (
                  <div
                    key={side}
                    className={`rounded-2xl p-4 sm:p-5 border-2 space-y-4 ${
                      isWinner
                        ? 'bg-gradient-to-b from-amber-500/15 to-slate-950 border-amber-400 shadow-lg shadow-amber-500/15'
                        : 'bg-slate-950/80 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
                      <div className="flex items-center gap-2">
                        <span className="text-2xl">{isWinner ? '🥇' : '🥈'}</span>
                        <div>
                          <h3 className="text-lg font-black text-white font-['El_Messiri',serif]">
                            {player.name}
                          </h3>
                          <span className="text-[11px] font-bold text-slate-400">
                            {side === 'p1'
                              ? 'السيارة الذهبية'
                              : player.isBot
                              ? 'المتسابق الآلي'
                              : 'السيارة السماوية'}
                          </span>
                        </div>
                      </div>
                      {isWinner && (
                        <span className="px-2.5 py-1 rounded-xl bg-amber-400 text-slate-950 text-xs font-black flex items-center gap-1">
                          <Award className="w-3.5 h-3.5 fill-current" />
                          <span>الفائز</span>
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 text-center">
                      <div className="bg-slate-900 border border-slate-800 rounded-xl p-2.5">
                        <span className="text-[10px] text-slate-400 font-bold block">المسافة المقطوعة</span>
                        <span className="text-lg font-black font-mono text-amber-400">
                          {toHindi(meters)} م ({toHindi(Math.round(player.distance))}٪)
                        </span>
                      </div>
                      <div className="bg-slate-900 border border-slate-800 rounded-xl p-2.5">
                        <span className="text-[10px] text-slate-400 font-bold block">أقصى سرعة</span>
                        <span className="text-lg font-black font-mono text-cyan-400">
                          {toHindi(Math.round(player.maxSpeed))} كم/س
                        </span>
                      </div>
                      <div className="bg-slate-900 border border-slate-800 rounded-xl p-2.5">
                        <span className="text-[10px] text-slate-400 font-bold block">الإجابات (صحيح / خطأ)</span>
                        <span className="text-base font-black font-mono">
                          <span className="text-emerald-400">{toHindi(player.correctCount)}</span>
                          <span className="text-slate-500 mx-1">/</span>
                          <span className="text-rose-400">{toHindi(player.wrongCount)}</span>
                          <span className="text-[11px] text-slate-300 mr-1">({toHindi(accuracy)}٪)</span>
                        </span>
                      </div>
                      <div className="bg-slate-900 border border-slate-800 rounded-xl p-2.5">
                        <span className="text-[10px] text-slate-400 font-bold block">الوقود المكتسب</span>
                        <span className="text-lg font-black font-mono text-emerald-400">
                          {toHindi(player.totalFuelEarned)} ⛽
                        </span>
                      </div>
                    </div>

                    {/* عرض المسائل الخاطئة إن وجدت للمراجعة السريعة */}
                    {player.mistakes.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <span className="text-[11px] font-black text-rose-300 block">
                          مسائل تحتاج مراجعة ({toHindi(player.mistakes.length)}):
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {player.mistakes.slice(0, 8).map((m, i) => (
                            <span
                              key={i}
                              className="px-2 py-1 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] font-mono font-bold text-white"
                            >
                              {m.questionText} ← <span className="text-emerald-400">{toHindi(m.correctAnswer)}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* أزرار التحكم بعد نهاية السباق */}
            <div className="flex flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                onClick={startRace}
                className="flex-1 min-w-[180px] py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>إعادة السباق فوراً 🏎️</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sounds.playTap();
                  setPhase('setup');
                }}
                className="px-5 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-xs sm:text-sm cursor-pointer"
              >
                تعديل الإعدادات
              </button>
              {onNextStage && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playTap();
                    onNextStage();
                  }}
                  className="px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg cursor-pointer"
                >
                  المرحلة التالية ⏭️
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  sounds.playTap();
                  onBack();
                }}
                className="px-5 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs sm:text-sm cursor-pointer"
              >
                {backLabel}
              </button>
            </div>
          </motion.div>
        )}
      </main>

      {/* التذييل */}
      <footer className="py-2 text-center border-t border-slate-900 bg-slate-950/60">
        <span className="text-[10px] text-slate-500 font-bold">
          مدارس رياض الإبداع • سباق أبطال جدول الضرب التفاعلي
        </span>
      </footer>
    </div>
  );
};
