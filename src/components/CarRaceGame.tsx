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
  Maximize2,
  Minimize2,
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

interface CarRaceGameProps {
  onBack: () => void;
  backLabel?: string;
  stageNumber?: number;
  initialTrack?: MathTrack;
  onStageComplete?: (stars: number) => void;
  onNextStage?: () => void;
}

type Difficulty = 'easy' | 'medium' | 'hard';
type PlayerMode = 'dual' | 'solo';
type RaceEndMode = 'questions' | 'timer';
type AnswerInputMode = 'choices' | 'typing';
type RaceQuestion = GeneratedMathQuestion;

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


// سيارة سباق فورمولا احترافية بحجم مدمج من منظور علوي (تتجه للأعلى نحو خط النهاية)
const CartoonRaceCar: React.FC<{
  variant: 'amber' | 'cyan';
  isBoosting: boolean;
  isDashing: boolean;
  isStalling?: boolean;
  speed: number;
  labelNumber: string;
}> = ({ variant, isBoosting, isDashing, isStalling = false, speed, labelNumber }) => {
  const isAmber = variant === 'amber';
  const bodyPrimary = isAmber ? '#f59e0b' : '#06b6d4';
  const bodyHighlight = isAmber ? '#fde68a' : '#a5f3fc';
  const bodyDark = isAmber ? '#78350f' : '#164e63';
  const carbon = '#0f172a';
  const stripeColor = isAmber ? '#fffbeb' : '#ecfeff';
  const helmetColor = isAmber ? '#fde047' : '#67e8f9';
  const flameOuter = isAmber ? '#f97316' : '#0ea5e9';
  const wheelPulseDur = Math.max(0.12, 0.68 - (speed / MAX_SPEED) * 0.54);

  return (
    <motion.div
      animate={
        isStalling
          ? { x: [0, -5, 5, -3, 3, 0], scale: 0.96 }
          : isDashing
          ? { scale: 1.07, y: -3 }
          : { scale: 1, y: 0, x: 0 }
      }
      transition={{ duration: isStalling ? 0.32 : 0.16 }}
      className="relative flex flex-col items-center select-none"
    >
      {/* خطوط سرعة جانبية عند اندفاع التيربو */}
      {isDashing && (
        <div className="absolute -inset-x-3 inset-y-1 flex justify-between pointer-events-none">
          <motion.span
            animate={{ y: [0, 18], opacity: [0.9, 0] }}
            transition={{ duration: 0.25, repeat: Infinity }}
            className={`w-[2px] h-7 rounded-full ${isAmber ? 'bg-amber-300' : 'bg-cyan-300'}`}
          />
          <motion.span
            animate={{ y: [0, 18], opacity: [0.9, 0] }}
            transition={{ duration: 0.25, repeat: Infinity, delay: 0.1 }}
            className={`w-[2px] h-7 rounded-full ${isAmber ? 'bg-amber-300' : 'bg-cyan-300'}`}
          />
        </div>
      )}

      {/* سحابة دخان خفيفة عند الخطأ */}
      {isStalling && (
        <motion.div
          initial={{ opacity: 0.9, scale: 0.6, y: 0 }}
          animate={{ opacity: 0, scale: 1.5, y: 12 }}
          transition={{ duration: 0.4 }}
          className="absolute -bottom-3 w-7 h-5 rounded-full bg-slate-400/60 blur-[2px] pointer-events-none"
        />
      )}

      {/* أشعة المصابيح الأمامية المتجهة للأعلى عند التسارع */}
      {(isBoosting || isDashing) && (
        <div
          className="absolute -top-8 left-1/2 -translate-x-1/2 w-8 h-9 pointer-events-none opacity-65"
          style={{
            background: isAmber
              ? 'linear-gradient(0deg, rgba(254,240,138,0.58), transparent)'
              : 'linear-gradient(0deg, rgba(165,243,252,0.58), transparent)',
            clipPath: 'polygon(34% 100%, 0% 0%, 100% 0%, 66% 100%)'
          }}
        />
      )}

      {/* جسم سيارة الفورمولا بحجم أصغر وتفاصيل دقيقة */}
      <motion.svg
        width="30"
        height="82"
        viewBox="0 0 60 172"
        fill="none"
        animate={isBoosting ? { x: [0, -0.7, 0.7, 0] } : { x: [0, -0.2, 0.2, 0] }}
        transition={{ duration: isBoosting ? 0.14 : 0.45, repeat: Infinity }}
        className="drop-shadow-[0_8px_10px_rgba(0,0,0,0.82)]"
      >
        {/* ظل الأرضية الممتد */}
        <ellipse cx="30" cy="92" rx="22" ry="70" fill="rgba(0,0,0,0.48)" />

        {/* أذرع التعليق الأمامية والخلفية (Wishbones) */}
        <g stroke="#475569" strokeWidth="2.1" strokeLinecap="round">
          <line x1="12" y1="36" x2="25" y2="30" />
          <line x1="12" y1="42" x2="24" y2="44" />
          <line x1="48" y1="36" x2="35" y2="30" />
          <line x1="48" y1="42" x2="36" y2="44" />
          <line x1="12" y1="128" x2="23" y2="122" />
          <line x1="12" y1="136" x2="24" y2="138" />
          <line x1="48" y1="128" x2="37" y2="122" />
          <line x1="48" y1="136" x2="36" y2="138" />
        </g>

        {/* العجلات الأربع العريضة الرياضية (إطارات ملساء بحواف لونية) */}
        {[
          { x: 3.5, y: 27, w: 9.5, h: 24 },
          { x: 47, y: 27, w: 9.5, h: 24 },
          { x: 2.5, y: 118, w: 10.5, h: 28 },
          { x: 47, y: 118, w: 10.5, h: 28 }
        ].map((w, idx) => (
          <g key={idx}>
            <rect x={w.x} y={w.y} width={w.w} height={w.h} rx="3.2" fill="#090d16" stroke="#1e293b" strokeWidth="1.2" />
            <rect x={w.x + 1.5} y={w.y + 3} width={w.w - 3} height="2" rx="1" fill={bodyHighlight} opacity="0.55" />
            <motion.line
              x1={w.x + 1.5}
              y1={w.y + 5}
              x2={w.x + w.w - 1.5}
              y2={w.y + 5}
              stroke="#64748b"
              strokeWidth="1.2"
              animate={{ y1: [w.y + 4, w.y + w.h - 4], y2: [w.y + 4, w.y + w.h - 4] }}
              transition={{ duration: wheelPulseDur, repeat: Infinity, ease: 'linear' }}
            />
          </g>
        ))}

        {/* الجناح الأمامي متعدد الطبقات مع الزوائد الجانبية */}
        <path
          d="M5 18 L30 6 L55 18 L53 26 L38 22 L22 22 L7 26 Z"
          fill={bodyDark}
          stroke={carbon}
          strokeWidth="1.4"
        />
        <path d="M9 19 L30 10 L51 19" stroke={bodyHighlight} strokeWidth="1.4" opacity="0.85" fill="none" />
        <rect x="4" y="15" width="3" height="12" rx="1" fill={bodyPrimary} />
        <rect x="53" y="15" width="3" height="12" rx="1" fill={bodyPrimary} />

        {/* أرضية الكربون السفلية (Floor & Bargeboards) */}
        <path
          d="M15 62 L45 62 L47 132 L13 132 Z"
          fill="#0b1120"
          stroke="#334155"
          strokeWidth="1"
        />

        {/* الأنف الطويل المدبب والهيكل الرئيسي لسيارة السباق */}
        <path
          d="M27 5 C28.5 1.5 31.5 1.5 33 5 L36.5 44 C41.5 52 46 62 45.5 84 L43 122 C41 136 37 148 34 154 L26 154 C23 148 19 136 17 122 L14.5 84 C14 62 18.5 52 23.5 44 Z"
          fill={bodyPrimary}
          stroke={carbon}
          strokeWidth="1.6"
        />

        {/* فتحات تبريد Sidepods الجانبية الانسيابية */}
        <path d="M16 64 C18 60 22 61 23 68 L22 112 C19 108 16 94 16 74 Z" fill={bodyDark} opacity="0.82" />
        <path d="M44 64 C42 60 38 61 37 68 L38 112 C41 108 44 94 44 74 Z" fill={bodyDark} opacity="0.82" />

        {/* الخطوط الرياضية الطولية المزدوجة */}
        <rect x="27.2" y="10" width="2" height="140" rx="1" fill={stripeColor} opacity="0.92" />
        <rect x="30.8" y="10" width="2" height="140" rx="1" fill={stripeColor} opacity="0.92" />

        {/* قمرة القيادة المفتوحة */}
        <ellipse cx="30" cy="84" rx="7.5" ry="18" fill={carbon} stroke={bodyHighlight} strokeWidth="1.1" />

        {/* خوذة السائق والواقي الأمامي */}
        <circle cx="30" cy="85" r="5.8" fill={helmetColor} stroke="#020617" strokeWidth="1.2" />
        <path d="M25.5 82.5 Q30 79 34.5 82.5" stroke="#0f172a" strokeWidth="2.1" strokeLinecap="round" fill="none" />

        {/* طوق الحماية (Halo) */}
        <path
          d="M22.5 84 C22.5 72 37.5 72 37.5 84"
          stroke={bodyHighlight}
          strokeWidth="1.8"
          fill="none"
          opacity="0.9"
        />
        <line x1="30" y1="68" x2="30" y2="77" stroke={bodyHighlight} strokeWidth="2" strokeLinecap="round" />

        {/* مدخل الهواء العلوي وزعنفة المحرك الخلفية */}
        <path d="M27.5 102 L32.5 102 L31.2 146 L28.8 146 Z" fill={bodyDark} stroke={bodyHighlight} strokeWidth="0.7" />

        {/* رقم السيارة الواضح على المقدمة */}
        <circle cx="30" cy="40" r="6.8" fill="#090d16" stroke={stripeColor} strokeWidth="1.1" />
        <text x="30" y="43.2" textAnchor="middle" fill="#ffffff" fontSize="9" fontWeight="bold">
          {labelNumber}
        </text>

        {/* لمسات مصابيح LED على المقدمة */}
        <ellipse cx="24" cy="24" rx="1.6" ry="3.2" fill="#fef08a" />
        <ellipse cx="36" cy="24" rx="1.6" ry="3.2" fill="#fef08a" />

        {/* الجناح الخلفي العريض (DRS) */}
        <rect x="8" y="149" width="44" height="11" rx="2.5" fill={bodyDark} stroke={carbon} strokeWidth="1.5" />
        <rect x="10" y="151" width="40" height="3.2" rx="1.2" fill={bodyPrimary} />
        <rect x="10" y="156" width="40" height="2" rx="1" fill={bodyHighlight} opacity="0.8" />
        <rect x="7" y="146" width="3" height="16" rx="1" fill={carbon} />
        <rect x="50" y="146" width="3" height="16" rx="1" fill={carbon} />

        {/* ضوء المكابح الخلفي وأنابيب العادم المزدوجة */}
        <rect x="28.5" y="160.5" width="3" height="3" rx="0.8" fill="#ef4444" />
        <rect x="22" y="160" width="4" height="4.5" rx="1" fill="#475569" />
        <rect x="34" y="160" width="4" height="4.5" rx="1" fill="#475569" />
      </motion.svg>

      {/* لهب النيترو المزدوج المتجه للأسفل */}
      {(isBoosting || isDashing) && !isStalling && (
        <motion.div
          animate={{
            scaleY: isDashing ? [1.2, 1.85, 1.25] : [0.85, 1.3, 0.9],
            opacity: [0.85, 1, 0.8]
          }}
          transition={{ duration: 0.14, repeat: Infinity }}
          className="-mt-2 flex items-start gap-1 pointer-events-none origin-top"
        >
          {[0, 1].map(f => (
            <svg key={f} width="7" height="15" viewBox="0 0 14 28" fill="none">
              <path d="M7 0 C13 9 12 19 7 28 C2 19 1 9 7 0 Z" fill={flameOuter} opacity="0.92" />
              <path d="M7 0 C10 7 10 14 7 20 C4 14 4 7 7 0 Z" fill="#fef08a" />
            </svg>
          ))}
        </motion.div>
      )}
    </motion.div>
  );
};

export const CarRaceGame: React.FC<CarRaceGameProps> = ({
  onBack,
  backLabel = 'العودة للرئيسية',
  stageNumber,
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

  // إعدادات المسابقة المرنة (فردي/زوجي + وقت/أسئلة + اختيار من متعدد/كتابة)
  const [playerMode, setPlayerMode] = useState<PlayerMode>('dual');
  const [soloWithBot, setSoloWithBot] = useState<boolean>(true);
  const [raceEndMode, setRaceEndMode] = useState<RaceEndMode>('questions');
  const [answerInputMode, setAnswerInputMode] = useState<AnswerInputMode>('choices');

  const [p1Name, setP1Name] = useState<string>('١');
  const [p2Name, setP2Name] = useState<string>('٢');
  const [mathTrack, setMathTrack] = useState<MathTrack>(initialTrack);
  const [mulDivOp, setMulDivOp] = useState<MulDivOpMode>('multi');
  const [selectedTables, setSelectedTables] = useState<number[]>([2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const [addSubConfig, setAddSubConfig] = useState<AddSubConfig>(DEFAULT_ADD_SUB_CONFIG);
  const [questionCount, setQuestionCount] = useState<number>(12);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [raceDuration, setRaceDuration] = useState<number>(60);

  // قوائم الأسئلة المستقلة
  const [p1Questions, setP1Questions] = useState<RaceQuestion[]>([]);
  const [p2Questions, setP2Questions] = useState<RaceQuestion[]>([]);

  // قيم الإدخال في وضع الكتابة
  const [p1Input, setP1Input] = useState<string>('');
  const [p2Input, setP2Input] = useState<string>('');

  // مؤقت ونتائج ولقطة عبور خط النهاية والعد التنازلي
  const [countdown, setCountdown] = useState<number | null>(null);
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
    p1: createInitialPlayer('١'),
    p2: createInitialPlayer('٢'),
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

  // بناء بنك أسئلة مستقل غير متكرر مع خيارات ذكية
  const buildPlayerQuestions = useCallback(
    (count: number): RaceQuestion[] => {
      const targetLen = Math.max(count + 30, 300);
      if (mathTrack === 'add_sub') {
        return generateAddSubQuestions(addSubConfig, targetLen, 4);
      }
      const maxFactorCap = difficulty === 'easy' ? 6 : difficulty === 'medium' ? 10 : undefined;
      return generateMulDivQuestions(selectedTables, mulDivOp, targetLen, 4, maxFactorCap);
    },
    [mathTrack, addSubConfig, selectedTables, mulDivOp, difficulty]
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
    const initP1 = createInitialPlayer(p1Name.trim() || '١', false);
    const secondLabel =
      playerMode === 'solo'
        ? 'المتسابق الآلي 🤖'
        : p2Name.trim() || '٢';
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
    setCountdown(3);
    sounds.playCountdownBeep(false);
    setPhase('playing');
  };

  // تسلسل العد التنازلي للانطلاق (٣.. ٢.. ١.. انطلق!)
  useEffect(() => {
    if (phase !== 'playing' || countdown === null) return;
    const delay = countdown === 0 ? 520 : 720;
    const t = window.setTimeout(() => {
      if (countdown > 1) {
        sounds.playCountdownBeep(false);
        setCountdown(countdown - 1);
      } else if (countdown === 1) {
        sounds.playCountdownBeep(true);
        setCountdown(0);
      } else {
        const now = Date.now();
        raceRef.current.p1.questionStartedAt = now;
        raceRef.current.p2.questionStartedAt = now;
        raceRef.current.botNextActionAt = now + scheduleNextBotMs();
        setCountdown(null);
      }
    }, delay);
    return () => clearTimeout(t);
  }, [phase, countdown, scheduleNextBotMs]);

  // حلقة حركة السيارات والوقود والاندفاع والمؤقت (requestAnimationFrame)
  useEffect(() => {
    if (phase !== 'playing' || countdown !== null) return;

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
    countdown,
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
      if (phase !== 'playing' || countdown !== null || raceRef.current.ended || raceRef.current.crossing) return;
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
    [phase, countdown, playerMode, p1Questions, p2Questions, applyAnswerOutcome]
  );

  const submitTypedAnswer = (side: 'p1' | 'p2') => {
    const rawInput = side === 'p1' ? p1Input : p2Input;
    const cleaned = normalizeDigits(rawInput.trim());
    if (!cleaned) return;
    submitAnswerValue(side, parseInt(cleaned, 10));
  };

  const appendKeypadDigit = (side: 'p1' | 'p2', digit: string) => {
    if (phase !== 'playing' || countdown !== null || raceRef.current.crossing) return;
    sounds.playTap();
    if (side === 'p1') {
      setP1Input(prev => (prev.length < 4 ? prev + digit : prev));
    } else {
      setP2Input(prev => (prev.length < 4 ? prev + digit : prev));
    }
  };

  const clearOrBackspace = (side: 'p1' | 'p2', all: boolean = false) => {
    if (phase !== 'playing' || countdown !== null || raceRef.current.crossing) return;
    sounds.playTap();
    if (side === 'p1') {
      setP1Input(prev => (all ? '' : prev.slice(0, -1)));
    } else {
      setP2Input(prev => (all ? '' : prev.slice(0, -1)));
    }
  };

  // دعم اختصارات لوحة المفاتيح في الوضع الفردي لخيارات الاختيار من متعدد (١-٤)
  useEffect(() => {
    if (phase !== 'playing' || countdown !== null || playerMode !== 'solo' || answerInputMode !== 'choices') return;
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
  }, [phase, countdown, playerMode, answerInputMode, p1Questions, submitAnswerValue]);

  const renderPlayerCockpit = (side: 'p1' | 'p2', compactDual: boolean = false) => {
    const isP1 = side === 'p1';
    const player = isP1 ? uiSnapshot.p1 : uiSnapshot.p2;
    const questions = isP1 ? p1Questions : p2Questions;
    const currentQ = questions[player.questionIndex % Math.max(1, questions.length)];
    const inputVal = isP1 ? p1Input : p2Input;
    const isBoosting = player.fuel > 8 && player.speed > BASE_SPEED + 10;

    const displayCounter =
      raceEndMode === 'questions'
        ? player.correctCount >= questionCount
          ? `تم الإنجاز! 🏁`
          : `${toHindi(player.correctCount)}/${toHindi(questionCount)}`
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
        className={`bg-slate-900/95 border-2 ${accentBorder} rounded-2xl ${
          compactDual ? 'p-2 space-y-1.5' : 'p-2.5 space-y-2'
        } shadow-2xl flex flex-col justify-between h-full`}
      >
        {/* رأس مضغوط يجمع الاسم والوقود والسرعة والإحصائيات */}
        <div
          className={`flex flex-wrap items-center justify-between gap-1.5 px-2 py-1 rounded-xl bg-gradient-to-l ${headerGradient} border`}
        >
          <div className="flex items-center gap-1 min-w-0">
            <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-black shrink-0 ${badgeColor}`}>
              {isP1 ? '١' : '٢'}
            </span>
            <span className="text-xs font-black text-white truncate max-w-[85px] font-['El_Messiri',serif]">
              {player.name}
            </span>
            <span className="text-[10px] font-mono font-black text-slate-300 bg-slate-950/70 px-1.5 py-0.5 rounded">
              {displayCounter}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[10px] font-mono font-black">
            <span className="flex items-center gap-0.5 text-amber-300">
              <Fuel className="w-3 h-3" />
              <span>{toHindi(Math.round(player.fuel))}٪</span>
            </span>
            <span className={`flex items-center gap-0.5 ${isBoosting ? 'text-emerald-400' : 'text-slate-300'}`}>
              <Gauge className="w-3 h-3" />
              <span>{toHindi(Math.round(player.speed))}</span>
            </span>
            <span className="text-emerald-400">✓{toHindi(player.correctCount)}</span>
            <span className="text-rose-400">✕{toHindi(player.wrongCount)}</span>
          </div>
        </div>

        {/* شريط وقود رفيع سريع القراءة */}
        <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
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

        {/* منطقة السؤال المضغوطة والأزرار الكبيرة السريعة */}
        <div
          className={`bg-slate-950/90 border border-slate-800 rounded-xl ${
            compactDual ? 'p-2 space-y-1.5' : 'p-2.5 space-y-2'
          } text-center relative overflow-hidden flex-1 flex flex-col justify-center`}
        >
          <div className="flex items-center justify-between gap-2 px-1">
            {currentQ && (
              <AnimatePresence mode="wait">
                <motion.div
                  key={player.questionIndex}
                  dir="ltr"
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  transition={{ duration: 0.12 }}
                  className={`${
                    compactDual ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
                  } font-black font-mono text-white tracking-wider flex items-center justify-center gap-1.5 select-none mx-auto`}
                >
                  <span>{toHindi(currentQ.a)}</span>
                  <span className={isP1 ? 'text-amber-400' : 'text-cyan-400'}>{currentQ.op}</span>
                  <span>{toHindi(currentQ.b)}</span>
                  <span className="text-slate-500">=</span>
                  <span className="text-indigo-400">؟</span>
                </motion.div>
              </AnimatePresence>
            )}
          </div>

          {/* شارة التغذية الراجعة المدمجة */}
          <div className="min-h-[18px] flex items-center justify-center">
            <AnimatePresence mode="wait">
              {player.feedback ? (
                <motion.div
                  key={player.feedback.ts}
                  initial={{ opacity: 0, y: 3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={`text-[10px] font-black px-2 py-0.5 rounded-md flex items-center gap-1 ${
                    player.feedback.type === 'correct'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  }`}
                >
                  {player.feedback.type === 'correct' ? (
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                  ) : (
                    <XCircle className="w-3 h-3 shrink-0" />
                  )}
                  <span>{player.feedback.text}</span>
                </motion.div>
              ) : (
                <span className="text-[10px] text-slate-400 font-bold">
                  أجب سريعاً لتشغيل التيربو ⚡
                </span>
              )}
            </AnimatePresence>
          </div>

          {/* وضع الإجابة: اختيار من متعدد مدمج وسريع */}
          {answerInputMode === 'choices' && currentQ && (
            <div className="grid grid-cols-2 gap-1.5">
              {currentQ.options.map((opt, idx) => (
                <button
                  key={`${player.questionIndex}-${idx}`}
                  type="button"
                  disabled={!!crossingBanner || countdown !== null}
                  onClick={() => submitAnswerValue(side, opt)}
                  className={`${
                    compactDual ? 'py-2 sm:py-2.5 text-lg sm:text-xl' : 'py-2.5 sm:py-3 text-xl sm:text-2xl'
                  } rounded-xl border-2 font-mono font-black shadow-md transition-all active:scale-95 cursor-pointer disabled:opacity-50 ${choiceBtnClass}`}
                >
                  {toHindi(opt)}
                </button>
              ))}
            </div>
          )}

          {/* وضع الإجابة: نظام الكتابة المدمج */}
          {answerInputMode === 'typing' && (
            <>
              <form
                onSubmit={e => {
                  e.preventDefault();
                  submitTypedAnswer(side);
                }}
                className="flex items-center gap-1"
              >
                <input
                  type="text"
                  inputMode="none"
                  value={inputVal ? toHindi(inputVal) : ''}
                  onChange={e => {
                    const normalized = normalizeDigits(e.target.value);
                    if (side === 'p1') setP1Input(normalized.slice(0, 4));
                    else setP2Input(normalized.slice(0, 4));
                  }}
                  placeholder="الناتج..."
                  className={`flex-1 min-w-0 bg-slate-900 border-2 ${
                    isP1 ? 'focus:border-amber-400 border-slate-700' : 'focus:border-cyan-400 border-slate-700'
                  } rounded-xl px-2 py-1 text-center font-mono font-black text-base text-white outline-none transition-colors`}
                />
                <button
                  type="submit"
                  disabled={!inputVal || !!crossingBanner || countdown !== null}
                  className={`px-3 py-1.5 rounded-xl font-black text-[11px] shadow-md transition-all active:scale-95 disabled:opacity-40 cursor-pointer shrink-0 ${submitBtnClass}`}
                >
                  تحقق
                </button>
              </form>

              <div className={`grid ${compactDual ? 'grid-cols-6 gap-1' : 'grid-cols-4 gap-1'}`} dir="ltr">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map(d => (
                  <button
                    key={d}
                    type="button"
                    disabled={!!crossingBanner || countdown !== null}
                    onClick={() => appendKeypadDigit(side, d)}
                    className="py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 active:scale-95 text-white font-mono font-black text-xs border border-slate-700/80 transition-all cursor-pointer"
                  >
                    {toHindi(d)}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={!!crossingBanner || countdown !== null}
                  onClick={() => clearOrBackspace(side, false)}
                  onDoubleClick={() => clearOrBackspace(side, true)}
                  className="py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 active:scale-95 text-rose-300 font-black text-[11px] border border-rose-500/30 flex items-center justify-center gap-1 cursor-pointer"
                  title="مسح"
                >
                  <Delete className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!inputVal || !!crossingBanner || countdown !== null}
                  onClick={() => submitTypedAnswer(side)}
                  className={`py-1.5 rounded-lg font-black text-[11px] flex items-center justify-center gap-1 active:scale-95 disabled:opacity-40 cursor-pointer ${submitBtnClass}`}
                >
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  };

  const hasSecondCompetitor = playerMode === 'dual' || soloWithBot;
  const p1Lead = hasSecondCompetitor && uiSnapshot.p1.distance > uiSnapshot.p2.distance + 0.5;
  const p2Lead = hasSecondCompetitor && uiSnapshot.p2.distance > uiSnapshot.p1.distance + 0.5;

  // مضمار السباق العمودي (من أسفل الشاشة إلى الأعلى لمسافة أطول وإثارة أكبر!)
  const renderRaceTrack = (_tallArena: boolean = false) => (
    <div className="bg-slate-900/95 border-2 border-slate-700/80 rounded-3xl p-2 sm:p-2.5 shadow-2xl flex flex-col justify-between gap-1.5 h-full min-h-0 relative overflow-hidden">
      {/* رأس الحلبة المدمج */}
      <div className="flex items-center justify-between text-[11px] font-black shrink-0 px-1">
        <span className="text-amber-400 flex items-center gap-1">
          <Flame className="w-3.5 h-3.5" />
          <span>مضمار الانطلاق</span>
        </span>
        <span className="text-[10px] text-slate-300 font-bold">
          {raceEndMode === 'questions'
            ? `أول من يُكمل ${toHindi(questionCount)} إجابات يفوز 🏁`
            : 'الأكثر مسافة حتى النهاية يفوز 🏁'}
        </span>
      </div>

      {/* الحلبة العمودية الكاملة: خط البداية بالأسفل -> خط النهاية بالأعلى */}
      <div
        dir="ltr"
        className="relative flex-1 min-h-[240px] rounded-2xl bg-gradient-to-t from-slate-950 via-slate-900 to-slate-950 border-2 border-slate-700 overflow-hidden flex justify-between shadow-inner"
      >
        {/* حافة السباق اليسرى الحمراء والبيضاء */}
        <div
          className="w-3 sm:w-3.5 h-full shrink-0 opacity-90"
          style={{
            backgroundImage: 'repeating-linear-gradient(0deg, #ef4444 0 22px, #f8fafc 22px 44px)'
          }}
        />

        {/* قلب المضمار الأسفلتي ذو المسارين المتجاورين (يسار: الطالب ٢، يمين: الطالب ١) */}
        <div className="relative flex-1 bg-gradient-to-b from-slate-900 via-slate-800/95 to-slate-900 flex justify-between overflow-hidden">
          {/* أضواء الملعب العلوية عند خط النهاية */}
          <div className="absolute -top-4 left-1/4 w-32 h-16 bg-amber-300/15 blur-xl rounded-full pointer-events-none" />
          <div className="absolute -top-4 right-1/4 w-32 h-16 bg-sky-300/15 blur-xl rounded-full pointer-events-none" />

          {/* ملمس الأسفلت الخفيف */}
          <div
            className="absolute inset-0 opacity-15 pointer-events-none"
            style={{
              backgroundImage: 'radial-gradient(#cbd5e1 0.8px, transparent 0.8px)',
              backgroundSize: '14px 14px'
            }}
          />

          {/* بوابة خط النهاية في الأعلى */}
          <div className="absolute top-0 inset-x-0 z-10 pointer-events-none">
            <div
              className="h-5 w-full opacity-95 shadow-[0_6px_22px_rgba(251,191,36,0.45)]"
              style={{
                backgroundImage: 'repeating-conic-gradient(#ffffff 0% 25%, #0f172a 0% 50%)',
                backgroundSize: '12px 12px'
              }}
            />
            <div className="mt-1 flex justify-center">
              <span className="px-3 py-0.5 rounded-full bg-slate-950/95 border border-amber-400/75 text-[10px] font-black text-amber-300 shadow-lg">
                🏁 خط النهاية والتتويج
              </span>
            </div>
          </div>

          {/* علامات المسافة الصاعدة من الأسفل للأعلى */}
          {[25, 50, 75].map(mark => (
            <div
              key={mark}
              style={{ bottom: `${mark}%` }}
              className="absolute inset-x-0 border-t-2 border-dashed border-slate-500/30 pointer-events-none z-10"
            >
              <span className="absolute left-2 -translate-y-1/2 text-[10px] font-mono font-black text-slate-400 bg-slate-950/80 px-1.5 rounded">
                {toHindi(mark)}٪
              </span>
            </div>
          ))}

          {/* خط البداية في الأسفل */}
          <div className="absolute bottom-0 inset-x-0 h-2 bg-emerald-400/75 shadow-[0_0_14px_rgba(52,211,153,0.6)] pointer-events-none z-10" />
          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 text-[10px] font-black text-emerald-200 bg-slate-950/90 border border-emerald-500/40 px-2.5 py-0.5 rounded-full z-10 pointer-events-none">
            خط البداية 🚦
          </div>

          {/* المسار الأيسر: المتسابق الثاني أو الآلي (الأزرق السماوي) */}
          {hasSecondCompetitor && (
            <div className="relative flex-1 flex justify-center border-r-2 border-dashed border-slate-400/35">
              {/* خطوط الطريق المتحركة للأسفل لتمنح إحساس الانطلاق القوي للأعلى */}
              <motion.div
                animate={{ backgroundPositionY: ['0px', '48px'] }}
                transition={{
                  duration: Math.max(0.16, 0.85 - (uiSnapshot.p2.speed / MAX_SPEED) * 0.68),
                  repeat: Infinity,
                  ease: 'linear'
                }}
                className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[3px] opacity-30 pointer-events-none"
                style={{
                  backgroundImage:
                    'repeating-linear-gradient(180deg, transparent 0px, transparent 22px, #38bdf8 22px, #38bdf8 42px)',
                  backgroundSize: '3px 48px',
                  backgroundRepeat: 'repeat-y'
                }}
              />

              <div
                className="absolute left-1/2 -translate-x-1/2 will-change-transform flex flex-col items-center z-20 transition-[bottom] duration-300 ease-out"
                style={{
                  bottom: `calc((100% - 108px) * ${Math.min(103, uiSnapshot.p2.visualDistance) / 100} + 8px)`
                }}
              >
                <AnimatePresence>
                  {uiSnapshot.p2.lastBoostBadge && (
                    <motion.div
                      key={uiSnapshot.p2.lastBoostBadge.ts}
                      initial={{ opacity: 0, y: 8, scale: 0.8 }}
                      animate={{ opacity: 1, y: -4, scale: 1 }}
                      exit={{ opacity: 0, y: -12 }}
                      className="mb-1 px-1.5 py-0.5 rounded-md bg-slate-950/95 border border-cyan-400/75 text-[9px] font-black text-cyan-300 whitespace-nowrap shadow-lg"
                    >
                      {uiSnapshot.p2.lastBoostBadge.text}
                    </motion.div>
                  )}
                </AnimatePresence>

                <CartoonRaceCar
                  variant="cyan"
                  isBoosting={uiSnapshot.p2.fuel > 8 && uiSnapshot.p2.speed > BASE_SPEED + 10}
                  isDashing={uiSnapshot.p2.dashBuffer > 0.25}
                  isStalling={uiSnapshot.p2.feedback?.type === 'wrong'}
                  speed={uiSnapshot.p2.speed}
                  labelNumber={uiSnapshot.p2.isBot ? '🤖' : '٢'}
                />

                {/* اسم المتسابق الثاني والسرعة تحت السيارة بوضوح */}
                <div className="mt-0.5 flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-cyan-400 text-slate-950 text-[9px] font-black shadow-md whitespace-nowrap">
                  <span className="max-w-[70px] truncate">{uiSnapshot.p2.name}</span>
                  <span className="opacity-75 font-mono">· {toHindi(Math.round(uiSnapshot.p2.speed))}</span>
                </div>
              </div>
            </div>
          )}

          {/* المسار الأيمن: المتسابق الأول (الذهبية) */}
          <div className="relative flex-1 flex justify-center">
            <motion.div
              animate={{ backgroundPositionY: ['0px', '48px'] }}
              transition={{
                duration: Math.max(0.16, 0.85 - (uiSnapshot.p1.speed / MAX_SPEED) * 0.68),
                repeat: Infinity,
                ease: 'linear'
              }}
              className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[3px] opacity-30 pointer-events-none"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(180deg, transparent 0px, transparent 22px, #fbbf24 22px, #fbbf24 42px)',
                backgroundSize: '3px 48px',
                backgroundRepeat: 'repeat-y'
              }}
            />

            <div
              className="absolute left-1/2 -translate-x-1/2 will-change-transform flex flex-col items-center z-20 transition-[bottom] duration-300 ease-out"
              style={{
                bottom: `calc((100% - 108px) * ${Math.min(103, uiSnapshot.p1.visualDistance) / 100} + 8px)`
              }}
            >
              <AnimatePresence>
                {uiSnapshot.p1.lastBoostBadge && (
                  <motion.div
                    key={uiSnapshot.p1.lastBoostBadge.ts}
                    initial={{ opacity: 0, y: 8, scale: 0.8 }}
                    animate={{ opacity: 1, y: -4, scale: 1 }}
                    exit={{ opacity: 0, y: -12 }}
                    className="mb-1 px-1.5 py-0.5 rounded-md bg-slate-950/95 border border-amber-400/75 text-[9px] font-black text-amber-300 whitespace-nowrap shadow-lg"
                  >
                    {uiSnapshot.p1.lastBoostBadge.text}
                  </motion.div>
                )}
              </AnimatePresence>

              <CartoonRaceCar
                variant="amber"
                isBoosting={uiSnapshot.p1.fuel > 8 && uiSnapshot.p1.speed > BASE_SPEED + 10}
                isDashing={uiSnapshot.p1.dashBuffer > 0.25}
                isStalling={uiSnapshot.p1.feedback?.type === 'wrong'}
                speed={uiSnapshot.p1.speed}
                labelNumber="١"
              />

              {/* اسم المتسابق الأول والسرعة */}
              <div className="mt-0.5 flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[9px] font-black shadow-md whitespace-nowrap">
                <span className="max-w-[70px] truncate">{uiSnapshot.p1.name}</span>
                <span className="opacity-75 font-mono">· {toHindi(Math.round(uiSnapshot.p1.speed))}</span>
              </div>
            </div>
          </div>
        </div>

        {/* حافة السباق اليمنى الحمراء والبيضاء */}
        <div
          className="w-3 sm:w-3.5 h-full shrink-0 opacity-90"
          style={{
            backgroundImage: 'repeating-linear-gradient(0deg, #f8fafc 0 22px, #ef4444 22px 44px)'
          }}
        />

        {/* إشارة الانطلاق الضوئية (٣.. ٢.. ١.. انطلق!) */}
        <AnimatePresence>
          {countdown !== null && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              dir="rtl"
              className="absolute inset-0 z-40 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4"
            >
              <motion.div
                key={countdown}
                initial={{ scale: 0.75, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 1.15, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="bg-slate-900/95 border-2 border-slate-700 rounded-3xl px-7 py-5 shadow-2xl text-center space-y-3"
              >
                <div className="flex items-center justify-center gap-2.5 bg-slate-950 px-4 py-2 rounded-2xl border border-slate-800">
                  {[3, 2, 1].map(light => (
                    <span
                      key={light}
                      className={`w-5 h-5 rounded-full transition-all ${
                        countdown === 0
                          ? 'bg-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.95)]'
                          : countdown <= light
                          ? 'bg-rose-500 shadow-[0_0_16px_rgba(244,63,94,0.95)]'
                          : 'bg-slate-800'
                      }`}
                    />
                  ))}
                </div>
                <div
                  className={`text-4xl sm:text-5xl font-black font-['El_Messiri',serif] ${
                    countdown === 0 ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {countdown === 0 ? 'انطلق! 🏁' : toHindi(countdown)}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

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
              <div className="bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 px-6 py-3.5 rounded-2xl shadow-2xl border-2 border-white text-center space-y-1">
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
      <div className={`grid gap-1.5 text-[11px] font-bold shrink-0 ${hasSecondCompetitor ? 'grid-cols-2' : 'grid-cols-1'}`}>
        <div className="bg-slate-950/90 border border-amber-500/30 rounded-xl px-2 py-1 space-y-0.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-amber-300 truncate max-w-[100px]">{uiSnapshot.p1.name}</span>
            <span className="font-mono text-white">
              {toHindi(Math.round((uiSnapshot.p1.distance / 100) * TRACK_DISTANCE_METERS))} م (
              {toHindi(Math.round(uiSnapshot.p1.distance))}٪)
            </span>
          </div>
          <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-150"
              style={{ width: `${Math.min(100, uiSnapshot.p1.distance)}%` }}
            />
          </div>
        </div>

        {hasSecondCompetitor && (
          <div className="bg-slate-950/90 border border-cyan-500/30 rounded-xl px-2 py-1 space-y-0.5">
            <div className="flex items-center justify-between text-[10px]">
              <span className="text-cyan-300 truncate max-w-[100px]">{uiSnapshot.p2.name}</span>
              <span className="font-mono text-white">
                {toHindi(Math.round((uiSnapshot.p2.distance / 100) * TRACK_DISTANCE_METERS))} م (
                {toHindi(Math.round(uiSnapshot.p2.distance))}٪)
              </span>
            </div>
            <div className="w-full h-1 bg-slate-800 rounded-full overflow-hidden">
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
    <div
      className={`${
        phase === 'playing' ? 'h-dvh max-h-dvh overflow-hidden' : 'min-h-screen'
      } bg-slate-950 text-white font-sans flex flex-col justify-between dir-rtl`}
    >
      {/* الشريط العلوي المتوافق مع المنصة */}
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
            {stageNumber ? `المرحلة ${toHindi(stageNumber)}: ` : ''}🏎️ سباق السيارات
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {phase === 'playing' && (
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                raceRef.current.ended = true;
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

      {/* المحتوى الرئيسي */}
      <main
        className={`flex-1 min-h-0 flex flex-col items-center mx-auto w-full ${
          phase === 'playing'
            ? 'justify-stretch p-2 sm:p-3 max-w-[1440px]'
            : 'justify-center p-3 sm:p-5 max-w-4xl my-auto'
        }`}
      >
        {/* ١. شاشة إعداد السباق */}
        {phase === 'setup' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-2xl mx-auto bg-slate-900/95 border border-slate-800 p-4 sm:p-5 rounded-3xl shadow-2xl space-y-3"
          >
            <div className="text-center space-y-1 pb-2 border-b border-slate-800/80">
              <span className="text-[11px] font-black text-amber-400 block">
                المرحلة الأولى · سباق السرعة والوقود
              </span>
              <h1 className="text-lg sm:text-xl font-black text-white font-['El_Messiri',serif]">
                🏎️ إعداد سباق أبطال السيارات
              </h1>
            </div>

            {/* صف الأنماط المختصرة */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="bg-slate-950/65 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
                <span className="text-[11px] font-black text-amber-400 block">١. المتسابقون:</span>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setPlayerMode('dual');
                    }}
                    className={`py-2 px-1.5 rounded-lg text-[11px] font-black border flex items-center justify-center gap-1 cursor-pointer ${
                      playerMode === 'dual'
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-900 text-slate-300 border-slate-800'
                    }`}
                  >
                    <Users className="w-3 h-3" />
                    <span>١ ضد ١</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setPlayerMode('solo');
                    }}
                    className={`py-2 px-1.5 rounded-lg text-[11px] font-black border flex items-center justify-center gap-1 cursor-pointer ${
                      playerMode === 'solo'
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                        : 'bg-slate-900 text-slate-300 border-slate-800'
                    }`}
                  >
                    <User className="w-3 h-3" />
                    <span>فردي</span>
                  </button>
                </div>
                {playerMode === 'solo' && (
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setSoloWithBot(prev => !prev);
                    }}
                    className={`w-full py-1 px-2 rounded-lg text-[10px] font-black border flex items-center justify-center gap-1 cursor-pointer ${
                      soloWithBot
                        ? 'bg-indigo-600/30 border-indigo-400/60 text-indigo-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    <Bot className="w-3 h-3" />
                    <span>{soloWithBot ? 'مع منافس آلي 🤖' : 'تحدي شخصي 🏎️'}</span>
                  </button>
                )}
              </div>

              <div className="bg-slate-950/65 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
                <span className="text-[11px] font-black text-amber-400 block">٢. نظام السباق:</span>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setRaceEndMode('questions');
                    }}
                    className={`py-2 px-1.5 rounded-lg text-[11px] font-black border flex items-center justify-center gap-1 cursor-pointer ${
                      raceEndMode === 'questions'
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-slate-900 text-slate-300 border-slate-800'
                    }`}
                  >
                    <Hash className="w-3 h-3" />
                    <span>الأسئلة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setRaceEndMode('timer');
                    }}
                    className={`py-2 px-1.5 rounded-lg text-[11px] font-black border flex items-center justify-center gap-1 cursor-pointer ${
                      raceEndMode === 'timer'
                        ? 'bg-indigo-500 text-white border-indigo-400'
                        : 'bg-slate-900 text-slate-300 border-slate-800'
                    }`}
                  >
                    <Timer className="w-3 h-3" />
                    <span>الوقت</span>
                  </button>
                </div>
              </div>

              <div className="bg-slate-950/65 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
                <span className="text-[11px] font-black text-amber-400 block">٣. الإجابة:</span>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setAnswerInputMode('choices');
                    }}
                    className={`py-2 px-1.5 rounded-lg text-[11px] font-black border flex items-center justify-center gap-1 cursor-pointer ${
                      answerInputMode === 'choices'
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-900 text-slate-300 border-slate-800'
                    }`}
                  >
                    <LayoutGrid className="w-3 h-3" />
                    <span>اختيارات</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setAnswerInputMode('typing');
                    }}
                    className={`py-2 px-1.5 rounded-lg text-[11px] font-black border flex items-center justify-center gap-1 cursor-pointer ${
                      answerInputMode === 'typing'
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                        : 'bg-slate-900 text-slate-300 border-slate-800'
                    }`}
                  >
                    <Keyboard className="w-3 h-3" />
                    <span>كتابة</span>
                  </button>
                </div>
              </div>
            </div>

            {/* خانات أسماء صغيرة ومدمجة */}
            <div className={`grid gap-2 ${playerMode === 'dual' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
              <div className="bg-slate-950/70 px-3 py-1.5 rounded-xl border border-amber-500/30 flex items-center gap-2">
                <label className="text-[11px] font-black text-amber-400 whitespace-nowrap shrink-0">
                  {playerMode === 'dual' ? 'الأول (يمين):' : 'الاسم:'}
                </label>
                <input
                  type="text"
                  value={p1Name}
                  onChange={e => setP1Name(e.target.value)}
                  placeholder="الاسم..."
                  className="flex-1 min-w-0 bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs font-bold text-white outline-none focus:border-amber-400"
                />
              </div>

              {playerMode === 'dual' && (
                <div className="bg-slate-950/70 px-3 py-1.5 rounded-xl border border-cyan-500/30 flex items-center gap-2">
                  <label className="text-[11px] font-black text-cyan-400 whitespace-nowrap shrink-0">
                    الثاني (يسار):
                  </label>
                  <input
                    type="text"
                    value={p2Name}
                    onChange={e => setP2Name(e.target.value)}
                    placeholder="الاسم..."
                    className="flex-1 min-w-0 bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs font-bold text-white outline-none focus:border-cyan-400"
                  />
                </div>
              )}
            </div>

            {/* اختيار القسم والعمليات والجداول أو الخانات */}
            <MathTopicSetup
              mathTrack={mathTrack}
              onChangeTrack={setMathTrack}
              mulDivOp={mulDivOp}
              onChangeMulDivOp={setMulDivOp}
              selectedTables={selectedTables}
              onChangeTables={setSelectedTables}
              addSubConfig={addSubConfig}
              onChangeAddSubConfig={setAddSubConfig}
            />

            {/* ضبط الهدف ومستوى الصعوبة بشكل مختصر */}
            <div className={`grid grid-cols-1 ${mathTrack === 'mul_div' ? 'sm:grid-cols-2' : ''} gap-2.5`}>
              {raceEndMode === 'questions' ? (
                <div className="bg-slate-950/60 p-2.5 rounded-xl border border-emerald-500/30 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-black">
                    <span className="text-emerald-400">عدد الأسئلة ({toHindi(questionCount)}):</span>
                    <input
                      type="number"
                      min="5"
                      max="100"
                      value={questionCount}
                      onChange={e => setQuestionCount(Math.max(5, Math.min(100, Number(e.target.value) || 5)))}
                      className="w-14 bg-slate-900 border border-slate-700 rounded-md px-1.5 py-0.5 text-center font-mono text-xs text-emerald-300 outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {[8, 12, 15, 25].map(cnt => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => {
                          sounds.playTap();
                          setQuestionCount(cnt);
                        }}
                        className={`py-1.5 rounded-lg text-xs font-black font-mono border cursor-pointer ${
                          questionCount === cnt
                            ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                            : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                        }`}
                      >
                        {toHindi(cnt)}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="bg-slate-950/60 p-2.5 rounded-xl border border-cyan-500/30 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-black">
                    <span className="text-cyan-400">المدة بالثواني ({toHindi(raceDuration)}ث):</span>
                    <input
                      type="number"
                      min="20"
                      max="300"
                      value={raceDuration}
                      onChange={e => setRaceDuration(Math.max(20, Math.min(300, Number(e.target.value) || 20)))}
                      className="w-14 bg-slate-900 border border-slate-700 rounded-md px-1.5 py-0.5 text-center font-mono text-xs text-cyan-300 outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {[45, 60, 90, 120].map(sec => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => {
                          sounds.playTap();
                          setRaceDuration(sec);
                        }}
                        className={`py-1.5 rounded-lg text-xs font-black font-mono border cursor-pointer ${
                          raceDuration === sec
                            ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                            : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                        }`}
                      >
                        {toHindi(sec)}ث
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {mathTrack === 'mul_div' && (
                <div className="bg-slate-950/60 p-2.5 rounded-xl border border-slate-800/80 space-y-1.5">
                  <span className="text-[11px] font-black text-amber-400 block">الصعوبة:</span>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { id: 'easy', label: 'سهل (١–٦)' },
                      { id: 'medium', label: 'متوسط (١–١٠)' },
                      { id: 'hard', label: 'صعب (١–١٢)' }
                    ].map(lvl => (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => {
                          sounds.playTap();
                          setDifficulty(lvl.id as Difficulty);
                        }}
                        className={`py-1.5 px-1 rounded-lg text-[11px] font-black border transition-all cursor-pointer ${
                          difficulty === lvl.id
                            ? 'bg-indigo-600 text-white border-indigo-400'
                            : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                        }`}
                      >
                        {lvl.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={startRace}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-sm sm:text-base shadow-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>ابدأ السباق الآن 🏁</span>
            </button>
          </motion.div>
        )}

        {/* ٢. شاشة السباق النشطة */}
        {phase === 'playing' && (
          <div className="w-full flex-1 min-h-0 flex flex-col gap-2">
            {/* شريط المعلومات والمؤقت العلوي */}
            <div className="bg-slate-900/95 border border-slate-800 rounded-2xl px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 shadow-lg shrink-0">
              <div className="flex items-center gap-2 text-xs font-black text-slate-300">
                <Flag className="w-4 h-4 text-amber-400" />
                <span>المسافة: {toHindi(TRACK_DISTANCE_METERS)} متر</span>
                <span className="text-slate-600">•</span>
                <span>أعلى سرعة: {toHindi(MAX_SPEED)} كم/س</span>
              </div>

              {raceEndMode === 'timer' ? (
                <div
                  className={`flex items-center gap-2 px-4 py-1 rounded-xl font-mono font-black text-sm sm:text-base border ${
                    timeRemaining <= 10
                      ? 'bg-rose-500/20 text-rose-300 border-rose-500/50 animate-pulse'
                      : 'bg-slate-950 text-amber-400 border-amber-500/30'
                  }`}
                >
                  <Timer className="w-4 h-4" />
                  <span>الوقت المتبقي: {toHindi(timeRemaining)} ثانية</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 px-4 py-1 rounded-xl font-mono font-black text-sm border bg-slate-950 text-emerald-300 border-emerald-500/35">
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
              /* الوضع الزوجي: المضمار العمودي الكبير في المنتصف + لوحتا أسئلة مصغرتان يمين ويسار */
              <div className="grid grid-cols-2 lg:grid-cols-[228px_1fr_228px] xl:grid-cols-[250px_1fr_250px] gap-2 items-stretch flex-1 min-h-0">
                <div className="col-span-1 order-2 lg:order-1 min-h-0">
                  {renderPlayerCockpit('p1', true)}
                </div>

                <div className="col-span-2 lg:col-span-1 order-1 lg:order-2 min-h-0">
                  {renderRaceTrack(true)}
                </div>

                <div className="col-span-1 order-3 min-h-0">
                  {renderPlayerCockpit('p2', true)}
                </div>
              </div>
            ) : (
              /* الوضع الفردي: المضمار العمودي يأخذ المساحة الأكبر + لوحة طالب مدمجة */
              <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-2 items-stretch flex-1 min-h-0">
                <div className="order-1 min-h-0">{renderRaceTrack(true)}</div>
                <div className="order-2 min-h-0">{renderPlayerCockpit('p1', false)}</div>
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
        <span className="text-[11px] text-slate-300 font-bold">
          <span className="text-amber-400 font-black">مدارس رياض الإبداع</span>
          <span className="mx-2 text-slate-600">•</span>
          <span>أ/ أسامة إبراهيم</span>
        </span>
      </footer>
    </div>
  );
};
