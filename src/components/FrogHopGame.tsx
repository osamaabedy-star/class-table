/**
 * المرحلة ٥: لعبة قفز الضفدع الاحترافية عبر النهر
 * يقف الضفدع على صخرة البداية، ويقفز نحو الورقة ذات الناتج الصحيح،
 * فتتقدم الكاميرا وتظهر أوراق جديدة أمامه خطوة بخطوة حتى يصل مع آخر سؤال إلى الشاطئ!
 * وإذا تأخر اللاعب تغطس الورقة مع الضفدع في الماء.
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
type FrogPose = 'idle' | 'jumping' | 'sunk' | 'celebrating';

interface LilyPadTarget {
  id: string;
  value: number;
  isCorrect: boolean;
  x: number; // %
  y: number; // %
  state: 'idle' | 'landed' | 'sunk' | 'receding';
}

interface WaterRipple {
  id: string;
  x: number;
  y: number;
  color: 'cyan' | 'lime' | 'rose';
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

const PACE_LIMIT_MS: Record<RiverPace, number> = {
  calm: 13000,
  medium: 9000,
  fast: 6000
};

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
    osc.frequency.exponentialRampToValueAtTime(680, ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.11, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.19);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
    setTimeout(() => ctx.close().catch(() => {}), 250);
  } catch {
    // ignore audio failure
  }
};

const playWaterSplashSound = (enabled: boolean) => {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const bufferSize = ctx.sampleRate * 0.22;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(190, ctx.currentTime + 0.22);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
    setTimeout(() => ctx.close().catch(() => {}), 260);
  } catch {
    // ignore audio failure
  }
};

// صخرة البداية المغطاة بالطحالب على ضفة النهر
const StartingRockSvg: React.FC = () => (
  <svg width="144" height="106" viewBox="0 0 150 110" fill="none" className="drop-shadow-[0_12px_18px_rgba(0,0,0,0.65)]">
    {/* ظل الصخرة في الماء */}
    <ellipse cx="72" cy="88" rx="64" ry="16" fill="rgba(6, 78, 59, 0.55)" />
    <ellipse cx="72" cy="85" rx="58" ry="13" stroke="rgba(165, 243, 252, 0.35)" strokeWidth="2" strokeDasharray="10 6" />
    {/* جسم الصخرة الرئيسي */}
    <path
      d="M16 78 C12 52 28 24 58 20 C84 16 118 24 134 52 C142 68 134 86 112 90 C84 95 36 94 16 78 Z"
      fill="url(#rockGrad)"
      stroke="#334155"
      strokeWidth="2.5"
    />
    {/* أضواء ونتوءات الصخر */}
    <path d="M36 42 C52 28 84 26 106 36" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" />
    <path d="M28 66 C48 76 92 78 120 66" stroke="#1e293b" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
    {/* بقع الطحالب الخضراء أعلى الصخرة */}
    <path
      d="M36 36 C44 24 68 22 86 28 C96 31 102 38 92 42 C74 46 44 45 36 36 Z"
      fill="#15803d"
      opacity="0.72"
    />
    <circle cx="48" cy="33" r="4" fill="#4ade80" opacity="0.45" />
    <circle cx="72" cy="30" r="3" fill="#4ade80" opacity="0.45" />
    {/* نبتة صغيرة على طرف الصخرة */}
    <path d="M26 52 Q18 36 22 24" stroke="#22c55e" strokeWidth="3" strokeLinecap="round" />
    <path d="M28 52 Q32 38 36 30" stroke="#4ade80" strokeWidth="2.5" strokeLinecap="round" />
    <defs>
      <linearGradient id="rockGrad" x1="30" y1="20" x2="115" y2="92" gradientUnits="userSpaceOnUse">
        <stop stopColor="#94a3b8" />
        <stop offset="0.5" stopColor="#64748b" />
        <stop offset="1" stopColor="#334155" />
      </linearGradient>
    </defs>
  </svg>
);

// ورقة الزنبق الاحترافية بمؤشر الطفو
const LilyPadSvg: React.FC<{
  state: 'idle' | 'landed' | 'sunk' | 'receding';
  isCurrentPerch?: boolean;
  buoyancyRatio?: number;
}> = ({ state, isCurrentPerch = false, buoyancyRatio = 1 }) => {
  const isDanger = isCurrentPerch && buoyancyRatio < 0.35;
  const ringColor = buoyancyRatio > 0.5 ? '#4ade80' : buoyancyRatio > 0.28 ? '#fbbf24' : '#f43f5e';
  const circumference = 2 * Math.PI * 46;

  return (
    <div className="relative flex items-center justify-center">
      {/* حلقة العد التنازلي للطفو حول الورقة التي يقف عليها الضفدع */}
      {isCurrentPerch && state !== 'sunk' && (
        <svg
          width="130"
          height="92"
          viewBox="0 0 130 92"
          className="absolute -inset-2 pointer-events-none"
        >
          <ellipse
            cx="65"
            cy="46"
            rx="58"
            ry="37"
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="4"
          />
          <ellipse
            cx="65"
            cy="46"
            rx="58"
            ry="37"
            fill="none"
            stroke={ringColor}
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - Math.max(0, Math.min(1, buoyancyRatio)))}
            className={isDanger ? 'animate-pulse' : ''}
          />
        </svg>
      )}

      {/* حلقة تحذير الغطس التدريجي على الأوراق الأمامية عند انخفاض الطفو */}
      {!isCurrentPerch && state === 'idle' && buoyancyRatio < 0.45 && (
        <svg
          width="124"
          height="82"
          viewBox="0 0 124 82"
          className="absolute -inset-1 pointer-events-none"
        >
          <ellipse
            cx="62"
            cy="41"
            rx="56"
            ry="33"
            fill="none"
            stroke={buoyancyRatio < 0.25 ? 'rgba(244,63,94,0.6)' : 'rgba(251,191,36,0.45)'}
            strokeWidth="2.5"
            strokeDasharray="6 4"
            className={buoyancyRatio < 0.28 ? 'animate-pulse' : ''}
          />
        </svg>
      )}

      <svg
        width="118"
        height="78"
        viewBox="0 0 120 78"
        style={{
          transform:
            !isCurrentPerch && state === 'idle'
              ? `translateY(${((1 - buoyancyRatio) * 6).toFixed(1)}px) scale(${(0.95 + buoyancyRatio * 0.05).toFixed(3)})`
              : undefined
        }}
        className="drop-shadow-[0_10px_14px_rgba(0,0,0,0.65)] transition-transform group-hover:scale-105"
      >
        {/* تموج الماء حول الورقة */}
        <ellipse
          cx="60"
          cy="43"
          rx="55"
          ry="31"
          fill="none"
          stroke={
            state === 'sunk' || (!isCurrentPerch && buoyancyRatio < 0.28)
              ? 'rgba(244,63,94,0.45)'
              : 'rgba(165,243,252,0.32)'
          }
          strokeWidth="1.8"
        />
        {/* الورقة الخضراء */}
        <ellipse
          cx="60"
          cy="39"
          rx="52"
          ry="29"
          fill={
            state === 'sunk'
              ? '#881337'
              : state === 'landed'
              ? '#16a34a'
              : isDanger || (!isCurrentPerch && state === 'idle' && buoyancyRatio < 0.26)
              ? '#b45309'
              : '#15803d'
          }
          stroke={state === 'sunk' ? '#fda4af' : state === 'landed' ? '#fef08a' : '#86efac'}
          strokeWidth="2.6"
        />
        {/* تدرج إضاءة داخلي للورقة */}
        <ellipse
          cx="56"
          cy="35"
          rx="42"
          ry="21"
          fill={state === 'sunk' ? '#be123c' : '#22c55e'}
          opacity="0.35"
        />
        {/* شق الورقة الجانبي */}
        <path d="M60 39 L106 27 L110 43 Z" fill="#083344" />
        {/* عروق الورقة */}
        <path
          d="M60 39 L20 26 M60 39 L24 52 M60 39 L52 12 M60 39 L66 66"
          stroke="#86efac"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.45"
        />
        {/* زهرة لوتس صغيرة على حافة الورقة */}
        {!isCurrentPerch && state !== 'sunk' && (
          <g transform="translate(18, 22)">
            <circle cx="0" cy="0" r="4.5" fill="#f472b6" />
            <circle cx="0" cy="0" r="2" fill="#fde047" />
          </g>
        )}
      </svg>
    </div>
  );
};

// الشاطئ الذهبي الختامي مع الأمواج والنخلة وعلم الوصول
const GoldenBeachSvg: React.FC<{ highlighted: boolean }> = ({ highlighted }) => (
  <div className="relative w-full h-full select-none pointer-events-none overflow-hidden">
    <svg viewBox="0 0 220 400" preserveAspectRatio="none" className="w-full h-full">
      <defs>
        <linearGradient id="sandMain" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="45%" stopColor="#fcd34d" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
        <linearGradient id="wetSand" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(186, 230, 253, 0.55)" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>

      {/* زبد البحر والأمواج عند حافة الشاطئ */}
      <path
        d="M52 0 C22 70 68 140 34 210 C10 275 56 340 28 400 L220 400 L220 0 Z"
        fill="rgba(224, 242, 254, 0.32)"
      />
      <path
        d="M66 0 C38 72 80 142 48 212 C26 276 70 340 44 400 L220 400 L220 0 Z"
        fill="url(#wetSand)"
      />
      {/* الرمال الذهبية الرئيسية */}
      <path
        d="M82 0 C54 74 94 144 64 214 C44 278 84 340 60 400 L220 400 L220 0 Z"
        fill="url(#sandMain)"
        stroke={highlighted ? '#fef08a' : '#f59e0b'}
        strokeWidth={highlighted ? '4' : '2'}
      />

      {/* خطوط تموجات الرمل وأصداف */}
      <circle cx="132" cy="110" r="4" fill="#fffbeb" opacity="0.75" />
      <circle cx="158" cy="295" r="5" fill="#fb7185" opacity="0.7" />
      <path d="M115 180 Q135 170 155 182" stroke="#b45309" strokeWidth="1.5" opacity="0.28" fill="none" />
      <path d="M120 240 Q145 230 170 242" stroke="#b45309" strokeWidth="1.5" opacity="0.28" fill="none" />

      {/* نخلة استوائية لطيفة على الشاطئ */}
      <path d="M175 110 Q158 68 142 38" stroke="#78350f" strokeWidth="7" strokeLinecap="round" fill="none" />
      <path d="M142 38 Q112 22 96 42" stroke="#15803d" strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M142 38 Q128 10 152 10" stroke="#16a34a" strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M142 38 Q174 14 192 36" stroke="#22c55e" strokeWidth="6" strokeLinecap="round" fill="none" />
      <path d="M142 38 Q172 48 184 68" stroke="#15803d" strokeWidth="5.5" strokeLinecap="round" fill="none" />

      {/* علم الشاطئ النهائي */}
      <line x1="145" y1="205" x2="145" y2="148" stroke="#1e293b" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M146 149 L188 160 L146 172 Z" fill="#ef4444" stroke="#ffffff" strokeWidth="1.2" />
    </svg>

    <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-xl bg-amber-950/85 border border-amber-300/60 text-[11px] font-black text-amber-200 shadow-lg">
      🏖️ الشاطئ الآمن
    </div>
  </div>
);

// الضفدع التعبيري المرن المتجه لليمين (يتنفس ويتحرك بمرونة فوق الورقة ويمتد في القفزة)
const CartoonFrogSvg: React.FC<{ pose: FrogPose; tiltDeg?: number }> = ({ pose, tiltDeg = 0 }) => {
  const isJumping = pose === 'jumping';
  const isSunk = pose === 'sunk';
  const isCelebrating = pose === 'celebrating';

  return (
    <motion.svg
      width="74"
      height="66"
      viewBox="0 0 80 70"
      fill="none"
      animate={
        isJumping
          ? {
              scaleX: [0.92, 1.22, 1.06],
              scaleY: [1.08, 0.88, 1.04],
              rotate: [tiltDeg - 12, tiltDeg, 6]
            }
          : isSunk
          ? { y: [0, 14], scale: [1, 0.82], opacity: [1, 0.35], rotate: [0, -18] }
          : isCelebrating
          ? { y: [0, -14, 0, -10, 0], rotate: [0, -8, 8, 0], scale: [1, 1.08, 1] }
          : {
              scaleX: [1, 1.05, 0.98, 1.03, 1],
              scaleY: [1, 0.94, 1.03, 0.96, 1],
              y: [0, 2, -1, 1, 0],
              rotate: [-2.5, 2.5, -1.5, 2, -2.5]
            }
      }
      transition={{
        duration: isJumping ? 0.34 : isSunk ? 0.45 : isCelebrating ? 0.72 : 1.7,
        repeat: pose === 'idle' || isCelebrating ? Infinity : 0,
        ease: 'easeInOut'
      }}
      className="drop-shadow-[0_10px_12px_rgba(0,0,0,0.68)] origin-bottom"
    >
      {/* الأرجل الخلفية الممدودة عند القفز */}
      {isJumping ? (
        <>
          <path d="M24 44 L8 58 L4 53" stroke="#15803d" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M30 48 L16 63 L11 59" stroke="#16a34a" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <>
          <ellipse cx="22" cy="48" rx="11" ry="8" fill="#15803d" stroke="#052e16" strokeWidth="2" />
          <ellipse cx="52" cy="50" rx="10" ry="7" fill="#15803d" stroke="#052e16" strokeWidth="2" />
        </>
      )}

      {/* جسم الضفدع المائل قليلاً لليمين */}
      <ellipse cx="40" cy="40" rx="22" ry="17" fill="#4ade80" stroke="#052e16" strokeWidth="2.2" />
      {/* البطن الدافئ */}
      <ellipse cx="44" cy="44" rx="13" ry="10" fill="#fef08a" opacity="0.92" />
      {/* بقع ظهر خضراء */}
      <circle cx="28" cy="34" r="3" fill="#16a34a" opacity="0.55" />
      <circle cx="34" cy="28" r="2.2" fill="#16a34a" opacity="0.55" />

      {/* الخدود الوردية */}
      <circle cx="53" cy="35" r="3.2" fill="#fb7185" opacity="0.65" />

      {/* العيون البارزة تنظر للأمام (لليمين) */}
      <circle cx="38" cy="20" r="8.5" fill="#4ade80" stroke="#052e16" strokeWidth="2" />
      <circle cx="54" cy="20" r="8.5" fill="#4ade80" stroke="#052e16" strokeWidth="2" />
      <circle cx="39.5" cy="20" r="5" fill="#ffffff" />
      <circle cx="55.5" cy="20" r="5" fill="#ffffff" />

      {isSunk ? (
        <>
          {/* عيون × عند الغطس */}
          <path d="M37 17 L42 22 M42 17 L37 22" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
          <path d="M53 17 L58 22 M58 17 L53 22" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="41.2" cy="20" r="2.6" fill="#0f172a" />
          <circle cx="57.2" cy="20" r="2.6" fill="#0f172a" />
          <circle cx="42" cy="19" r="1" fill="#ffffff" />
          <circle cx="58" cy="19" r="1" fill="#ffffff" />
        </>
      )}

      {/* الفم */}
      {isSunk ? (
        <circle cx="56" cy="37" r="3.2" fill="#052e16" />
      ) : isCelebrating ? (
        <path d="M47 34 Q54 42 61 33 Z" fill="#f43f5e" stroke="#052e16" strokeWidth="1.6" />
      ) : (
        <path d="M47 35 Q54 40 61 34" stroke="#052e16" strokeWidth="2.2" strokeLinecap="round" fill="none" />
      )}

      {/* الأذرع الأمامية */}
      {isCelebrating ? (
        <>
          <path d="M50 40 L64 25" stroke="#16a34a" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M34 40 L22 24" stroke="#16a34a" strokeWidth="4.5" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M48 45 L55 56" stroke="#16a34a" strokeWidth="4.2" strokeLinecap="round" />
          <path d="M34 46 L38 57" stroke="#16a34a" strokeWidth="4.2" strokeLinecap="round" />
        </>
      )}
    </motion.svg>
  );
};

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

  const [studentName, setStudentName] = useState<string>('بطل القفز');
  const [mathTrack, setMathTrack] = useState<MathTrack>(initialTrack);
  const [selectedTables, setSelectedTables] = useState<number[]>([2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const [opMode, setOpMode] = useState<MulDivOpMode>('multi');
  const [addSubConfig, setAddSubConfig] = useState<AddSubConfig>(DEFAULT_ADD_SUB_CONFIG);
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [riverPace, setRiverPace] = useState<RiverPace>('medium');

  const [questions, setQuestions] = useState<FrogQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [pads, setPads] = useState<LilyPadTarget[]>([]);

  // موضع القاعدة الحالية (صخرة البداية أو الورقة الحالية) وموضع الضفدع وقوس القفز المرن
  const [perchType, setPerchType] = useState<'rock' | 'pad' | 'beach'>('rock');
  const [perchState, setPerchState] = useState<'idle' | 'sunk'>('idle');
  const [perchPos, setPerchPos] = useState<{ x: number; y: number }>({ x: 16, y: 52 });
  const [frogPos, setFrogPos] = useState<{ x: number; y: number }>({ x: 16, y: 46 });
  const [frogPose, setFrogPose] = useState<FrogPose>('idle');
  const [jumpArc, setJumpArc] = useState<{
    fromX: number;
    fromY: number;
    toX: number;
    toY: number;
    tiltDeg: number;
  } | null>(null);

  const [padTimeLeftMs, setPadTimeLeftMs] = useState<number>(PACE_LIMIT_MS.medium);
  const [score, setScore] = useState<number>(0);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [wrongCount, setWrongCount] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [feedback, setFeedback] = useState<{ type: 'correct' | 'wrong'; text: string } | null>(null);
  const [popups, setPopups] = useState<HopPopup[]>([]);
  const [ripples, setRipples] = useState<WaterRipple[]>([]);
  const [mistakes, setMistakes] = useState<MistakeLog[]>([]);

  const lockedRef = useRef<boolean>(false);
  const timerPausedRef = useRef<boolean>(false);
  const startTimeRef = useRef<number>(Date.now());
  const stepDeadlineRef = useRef<number>(Date.now() + PACE_LIMIT_MS.medium);
  const timeoutsRef = useRef<number[]>([]);
  const currentIndexRef = useRef<number>(0);
  const questionsRef = useRef<FrogQuestion[]>([]);
  const correctCountRef = useRef<number>(0);
  const wrongCountRef = useRef<number>(0);
  const streakRef = useRef<number>(0);

  const scheduleTimeout = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timeoutsRef.current.push(id);
    return id;
  }, []);

  const clearAllTimeouts = useCallback(() => {
    timeoutsRef.current.forEach(id => clearTimeout(id));
    timeoutsRef.current = [];
  }, []);

  useEffect(() => {
    sounds.enabled = soundOn;
  }, [soundOn]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      clearAllTimeouts();
    };
  }, [clearAllTimeouts]);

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

  const addRipple = useCallback(
    (x: number, y: number, color: WaterRipple['color'] = 'cyan') => {
      const id = `rip-${Date.now()}-${Math.random()}`;
      setRipples(prev => [...prev, { id, x, y, color }]);
      scheduleTimeout(() => {
        setRipples(prev => prev.filter(r => r.id !== id));
      }, 780);
    },
    [scheduleTimeout]
  );

  const buildQuestions = useCallback(
    (count: number): FrogQuestion[] => {
      if (mathTrack === 'add_sub') {
        return generateAddSubQuestions(addSubConfig, count, 4);
      }
      return generateMulDivQuestions(selectedTables, opMode, count, 4, 12);
    },
    [mathTrack, addSubConfig, selectedTables, opMode]
  );

  const spawnPadsAhead = useCallback(
    (q: FrogQuestion, qIdx: number, totalQ: number, anchorY: number) => {
      const isFinalStep = qIdx === totalQ - 1;
      // في السؤال الأخير يكون الشاطئ ظاهراً على اليمين، فتقترب الأوراق قليلاً للمنتصف نحو الشاطئ
      const spots = (
        isFinalStep
          ? [
              { x: 52, y: 20 },
              { x: 60, y: 41 },
              { x: 60, y: 61 },
              { x: 52, y: 81 }
            ]
          : [
              { x: 56, y: 20 },
              { x: 66, y: 41 },
              { x: 66, y: 61 },
              { x: 56, y: 81 }
            ]
      ).sort(() => Math.random() - 0.5);

      setPerchType(qIdx === 0 ? 'rock' : 'pad');
      setPerchState('idle');
      setPerchPos({ x: 16, y: anchorY });
      setFrogPos({ x: 16, y: anchorY - 6 });
      setFrogPose('idle');
      setJumpArc(null);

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

      spots.forEach(sp => addRipple(sp.x, sp.y, 'cyan'));

      const limit = PACE_LIMIT_MS[riverPace];
      stepDeadlineRef.current = Date.now() + limit;
      setPadTimeLeftMs(limit);
      timerPausedRef.current = false;
      lockedRef.current = false;
    },
    [riverPace, addRipple]
  );

  const finishGame = useCallback(
    (finalCorrect: number, totalQ: number) => {
      clearAllTimeouts();
      timerPausedRef.current = true;
      lockedRef.current = true;
      setPhase('finished');
      sounds.playFanfare();
      confetti({ particleCount: 145, spread: 90, origin: { y: 0.55 } });
      if (onStageComplete) {
        const ratio = totalQ > 0 ? finalCorrect / totalQ : 0;
        const stars = ratio >= 0.85 ? 3 : ratio >= 0.6 ? 2 : 1;
        onStageComplete(stars);
      }
    },
    [clearAllTimeouts, onStageComplete]
  );

  // معالجة انتهاء المهلة (تغطس الورقة مع الضفدع إذا تأخر!)
  const handleStepTimeout = useCallback(() => {
    if (lockedRef.current) return;
    const idx = currentIndexRef.current;
    const list = questionsRef.current;
    const q = list[idx];
    if (!q) return;

    lockedRef.current = true;
    timerPausedRef.current = true;

    const onPad = idx >= 1;
    setPerchState(onPad ? 'sunk' : 'idle');
    setFrogPose('sunk');
    setPads(prev => prev.map(p => ({ ...p, state: 'sunk' })));
    addRipple(16, perchPos.y, 'rose');
    playWaterSplashSound(soundOn);
    sounds.playWrong();

    wrongCountRef.current += 1;
    streakRef.current = 0;
    setWrongCount(wrongCountRef.current);
    setStreak(0);
    setMistakes(prev => [...prev, { question: q.text, correctAnswer: q.answer }]);

    const popId = `timeout-${idx}-${Date.now()}`;
    setPopups(prev => [
      ...prev,
      { id: popId, x: 16, y: perchPos.y - 14, isHit: false, label: '💦 غاصت!' }
    ]);
    setFeedback({
      type: 'wrong',
      text: onPad
        ? `تأخرت! غاصت الورقة مع الضفدع 💦 — الصحيح: ${q.text} = ${toHindi(q.answer)}`
        : `تأخرت! جرفت الموجة الأوراق 💦 — الصحيح: ${q.text} = ${toHindi(q.answer)}`
    });

    scheduleTimeout(() => {
      setPopups(prev => prev.filter(p => p.id !== popId));
    }, 900);

    scheduleTimeout(() => {
      const nextIdx = idx + 1;
      if (nextIdx < list.length) {
        currentIndexRef.current = nextIdx;
        setCurrentIndex(nextIdx);
        setFeedback(null);
        spawnPadsAhead(list[nextIdx], nextIdx, list.length, 52);
      } else {
        setPerchType('beach');
        setFrogPos({ x: 87, y: 50 });
        setFrogPose('celebrating');
        scheduleTimeout(() => finishGame(correctCountRef.current, list.length), 850);
      }
    }, 1150);
  }, [addRipple, finishGame, perchPos.y, scheduleTimeout, soundOn, spawnPadsAhead]);

  // عداد الزمن الكلي + عداد غطس الورقة عند التأخر
  useEffect(() => {
    if (phase !== 'playing') return;
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startTimeRef.current) / 1000));
      if (!timerPausedRef.current && !lockedRef.current) {
        const rem = Math.max(0, stepDeadlineRef.current - Date.now());
        setPadTimeLeftMs(rem);
        if (rem <= 0) {
          handleStepTimeout();
        }
      }
    }, 60);
    return () => clearInterval(id);
  }, [phase, handleStepTimeout]);

  const startGame = () => {
    sounds.playTap();
    clearAllTimeouts();
    const safeCount = Math.max(5, Math.min(25, questionCount || 10));
    const list = buildQuestions(safeCount);
    questionsRef.current = list;
    currentIndexRef.current = 0;
    correctCountRef.current = 0;
    wrongCountRef.current = 0;
    streakRef.current = 0;

    setQuestions(list);
    setCurrentIndex(0);
    setScore(0);
    setCorrectCount(0);
    setWrongCount(0);
    setStreak(0);
    setElapsedSec(0);
    setFeedback(null);
    setPopups([]);
    setRipples([]);
    setMistakes([]);
    startTimeRef.current = Date.now();

    if (list[0]) {
      spawnPadsAhead(list[0], 0, list.length, 52);
    }
    setPhase('playing');
  };

  const handleHopToPad = (pad: LilyPadTarget) => {
    if (phase !== 'playing' || lockedRef.current) return;
    const idx = currentIndexRef.current;
    const list = questionsRef.current;
    const currentQ = list[idx];
    if (!currentQ) return;

    lockedRef.current = true;
    timerPausedRef.current = true;
    const isRight = pad.isCorrect;
    const isLastQuestion = idx === list.length - 1;

    // حساب قوس القفزة المرن وزاوية اتجاه الضفدع نحو الورقة المختارة
    const startX = perchPos.x;
    const startY = perchPos.y - 6;
    const targetX = pad.x;
    const targetY = pad.y - 6;
    const tiltDeg = Math.max(-22, Math.min(22, (targetY - startY) * 0.42));
    setJumpArc({ fromX: startX, fromY: startY, toX: targetX, toY: targetY, tiltDeg });

    setFrogPose('jumping');
    setFrogPos({ x: targetX, y: targetY });
    addRipple(perchPos.x, perchPos.y, 'cyan');
    playFrogJumpSound(soundOn);

    setPads(prev =>
      prev.map(p =>
        p.id === pad.id
          ? { ...p, state: isRight ? 'landed' : 'sunk' }
          : { ...p, state: 'receding' }
      )
    );

    const popId = `${pad.id}-${Date.now()}`;

    if (isRight) {
      scheduleTimeout(() => {
        addRipple(pad.x, pad.y, 'lime');
        setFrogPose('idle');
        setJumpArc(null);

        correctCountRef.current += 1;
        streakRef.current += 1;
        const bonus = streakRef.current >= 3 ? 15 : 10;
        setScore(prev => prev + bonus);
        setCorrectCount(correctCountRef.current);
        setStreak(streakRef.current);

        setPopups(prev => [
          ...prev,
          { id: popId, x: pad.x, y: pad.y - 14, isHit: true, label: `+${toHindi(bonus)} 🐸` }
        ]);
        setFeedback({
          type: 'correct',
          text: isLastQuestion
            ? 'رائع! قفزة أخيرة نحو الشاطئ الذهبي 🏖️'
            : streakRef.current >= 3
            ? `قفزة بطولية! تتابع ×${toHindi(streakRef.current)} 🔥`
            : 'قفزة متقنة! تظهر أوراق جديدة للأمام 🌿'
        });
        sounds.playCorrect();
      }, 280);

      scheduleTimeout(() => {
        setPopups(prev => prev.filter(p => p.id !== popId));
      }, 850);

      if (isLastQuestion) {
        // مع آخر سؤال: يقفز الضفدع من الورقة الأخيرة إلى الشاطئ الذهبي مباشرة!
        scheduleTimeout(() => {
          setJumpArc({ fromX: pad.x, fromY: pad.y - 6, toX: 87, toY: 49, tiltDeg: -10 });
          setFrogPose('jumping');
          setFrogPos({ x: 87, y: 49 });
          playFrogJumpSound(soundOn);
        }, 560);

        scheduleTimeout(() => {
          setJumpArc(null);
          setPerchType('beach');
          setFrogPose('celebrating');
          setFeedback({
            type: 'correct',
            text: `🎉 وصل ${studentName} مع الضفدع إلى الشاطئ بأمان!`
          });
          confetti({ particleCount: 90, spread: 75, origin: { x: 0.78, y: 0.55 } });
        }, 880);

        scheduleTimeout(() => {
          finishGame(correctCountRef.current, list.length);
        }, 1750);
      } else {
        // تحريك الكاميرا للأمام بسلاسة لتصبح الورقة الحالية نقطة ارتكاز، وتظهر أوراق جديدة أمامه
        scheduleTimeout(() => {
          const nextIdx = idx + 1;
          currentIndexRef.current = nextIdx;
          setCurrentIndex(nextIdx);
          setFeedback(null);
          spawnPadsAhead(list[nextIdx], nextIdx, list.length, pad.y);
        }, 640);
      }
    } else {
      // إجابة خاطئة: تغطس الورقة المختارة مع الضفدع
      scheduleTimeout(() => {
        setFrogPose('sunk');
        addRipple(pad.x, pad.y, 'rose');
        playWaterSplashSound(soundOn);
        sounds.playWrong();

        wrongCountRef.current += 1;
        streakRef.current = 0;
        setWrongCount(wrongCountRef.current);
        setStreak(0);
        setMistakes(prev => [...prev, { question: currentQ.text, correctAnswer: currentQ.answer }]);

        setPopups(prev => [
          ...prev,
          { id: popId, x: pad.x, y: pad.y - 12, isHit: false, label: '💦 غاصت' }
        ]);
        setFeedback({
          type: 'wrong',
          text: `ورقة خاطئة وغاصت! الصحيح: ${currentQ.text} = ${toHindi(currentQ.answer)}`
        });
      }, 240);

      scheduleTimeout(() => {
        setPopups(prev => prev.filter(p => p.id !== popId));
      }, 880);

      scheduleTimeout(() => {
        const nextIdx = idx + 1;
        if (nextIdx < list.length) {
          currentIndexRef.current = nextIdx;
          setCurrentIndex(nextIdx);
          setFeedback(null);
          spawnPadsAhead(list[nextIdx], nextIdx, list.length, 52);
        } else {
          setPerchType('beach');
          setFrogPos({ x: 87, y: 50 });
          setFrogPose('celebrating');
          scheduleTimeout(() => finishGame(correctCountRef.current, list.length), 900);
        }
      }, 1150);
    }
  };

  const currentQ = questions[currentIndex];
  const accuracy = questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
  const earnedStars = accuracy >= 85 ? 3 : accuracy >= 60 ? 2 : 1;
  const totalQCount = Math.max(1, questions.length);
  const limitMs = PACE_LIMIT_MS[riverPace];
  const buoyancyRatio = Math.max(0, Math.min(1, padTimeLeftMs / limitMs));
  const isFinalQuestion = currentIndex === questions.length - 1;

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
              clearAllTimeouts();
              onBack();
            }}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>{backLabel}</span>
          </button>
          <h2 className="text-xs sm:text-sm font-black text-white font-['El_Messiri',serif] whitespace-nowrap">
            المرحلة {toHindi(stageNumber)}: 🐸 قفز الضفدع
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {phase === 'playing' && (
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                clearAllTimeouts();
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
            ? 'justify-stretch p-1.5 sm:p-2 max-w-7xl'
            : 'justify-center p-3 sm:p-4 max-w-6xl my-auto'
        }`}
      >
        {phase === 'setup' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-2xl bg-slate-900/95 border border-slate-800 p-3.5 sm:p-4 rounded-3xl shadow-2xl space-y-2.5"
          >
            <div className="text-center space-y-0.5 pb-1.5 border-b border-slate-800">
              <span className="text-[10px] font-black text-lime-400 block">
                المرحلة الخامسة · رحلة عبور النهر إلى الشاطئ
              </span>
              <h1 className="text-base sm:text-lg font-black text-white font-['El_Messiri',serif]">
                🐸 إعداد لعبة قفز الضفدع
              </h1>
              <p className="text-[11px] text-slate-400 font-bold">
                ينطلق الضفدع من الصخرة عبر أوراق الزنبق حتى الشاطئ — أجب سريعاً قبل أن تغطس الورقة!
              </p>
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
                  عدد الخطوات ({toHindi(questionCount)}):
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
                <span className="text-[11px] font-black text-amber-400 block">مهلة طفو الورقة:</span>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { id: 'calm', label: 'هادئ (١٣ث)' },
                    { id: 'medium', label: 'متوسط (٩ث)' },
                    { id: 'fast', label: 'سريع (٦ث)' }
                  ].map(sp => (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => {
                        sounds.playTap();
                        setRiverPace(sp.id as RiverPace);
                      }}
                      className={`py-1.5 rounded-lg text-[11px] font-black border cursor-pointer ${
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
              <span>ابدأ عبور النهر نحو الشاطئ 🏖️</span>
            </button>
          </motion.div>
        )}

        {phase === 'playing' && currentQ && (
          <div className="w-full flex-1 min-h-0 flex flex-col gap-1.5">
            {/* شريط الخريطة والنتائج المدمج */}
            <div className="bg-slate-900/95 border border-slate-800 rounded-2xl px-3.5 py-1 flex flex-wrap items-center justify-between gap-2 shadow-lg shrink-0">
              <div className="flex items-center gap-3 text-xs font-black">
                <span className="text-lime-300 font-mono">
                  الخطوة {toHindi(currentIndex + 1)} / {toHindi(totalQCount)}
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-amber-400 font-mono flex items-center gap-1">
                  <Trophy className="w-4 h-4" />
                  <span>{toHindi(score)} نقطة</span>
                </span>
                {streak > 1 && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className="text-orange-400 flex items-center gap-1">
                      <Flame className="w-4 h-4 fill-current" />
                      <span>×{toHindi(streak)}</span>
                    </span>
                  </>
                )}
              </div>

              {/* مسار العبور من الصخرة إلى الشاطئ */}
              <div dir="ltr" className="hidden md:flex items-center gap-1.5">
                <span className="text-xs" title="صخرة البداية">🪨</span>
                {questions.map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      idx < currentIndex
                        ? 'w-3 bg-lime-400'
                        : idx === currentIndex
                        ? 'w-5 bg-amber-400 animate-pulse'
                        : 'w-2 bg-slate-700'
                    }`}
                  />
                ))}
                <span className="text-xs" title="الشاطئ">🏖️</span>
              </div>

              <div className="flex items-center gap-3 text-xs font-mono font-bold">
                <span
                  className={`${
                    buoyancyRatio < 0.35 ? 'text-rose-400 animate-pulse' : 'text-cyan-300'
                  }`}
                >
                  ⏳ {toHindi(Math.ceil(padTimeLeftMs / 1000))} ث
                </span>
                <span className="text-slate-600">·</span>
                <span className="flex items-center gap-1 text-slate-300">
                  <Timer className="w-3.5 h-3.5 text-lime-400" />
                  <span>{toHindi(elapsedSec)} ث</span>
                </span>
              </div>
            </div>

            {/* مسرح النهر التفاعلي الكامل (الصخرة يساراً -> أوراق متتابعة -> الشاطئ يميناً) */}
            <div
              dir="ltr"
              className="relative w-full flex-1 min-h-[260px] rounded-3xl overflow-hidden border-2 border-teal-500/45 shadow-2xl bg-gradient-to-br from-sky-950 via-teal-900 to-emerald-950 select-none"
            >
              {/* انعكاسات الشمس والمياه الصافية */}
              <div className="absolute -top-16 left-1/3 w-72 h-40 bg-cyan-300/10 blur-3xl rounded-full pointer-events-none" />
              <div className="absolute inset-0 opacity-25 pointer-events-none bg-[radial-gradient(ellipse_at_top,_rgba(165,243,252,0.22),transparent_65%)]" />

              {/* تيارات المياه النهرية المتحركة عمودياً */}
              {[18, 36, 54, 72, 88].map((leftPct, i) => (
                <motion.div
                  key={leftPct}
                  animate={{ backgroundPositionY: i % 2 === 0 ? ['0px', '84px'] : ['84px', '0px'] }}
                  transition={{ duration: 6 + i * 1.4, repeat: Infinity, ease: 'linear' }}
                  style={{
                    left: `${leftPct}%`,
                    backgroundImage:
                      'repeating-linear-gradient(180deg, transparent 0 28px, rgba(165,243,252,0.16) 28px 56px)'
                  }}
                  className="absolute inset-y-0 w-[2px] pointer-events-none"
                />
              ))}

              {/* مؤشر طفو الورقة العلوي داخل الساحة */}
              <div className="absolute top-3 left-4 z-30 bg-slate-950/80 backdrop-blur-sm border border-slate-700/80 rounded-xl px-3 py-1.5 flex items-center gap-2 pointer-events-none">
                <span dir="rtl" className="text-[11px] font-black text-slate-200">
                  {currentIndex === 0 ? 'ثبات الأوراق:' : 'طفو الورقة:'}
                </span>
                <div className="w-24 sm:w-32 h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-75 ${
                      buoyancyRatio > 0.5
                        ? 'bg-lime-400'
                        : buoyancyRatio > 0.28
                        ? 'bg-amber-400'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${buoyancyRatio * 100}%` }}
                  />
                </div>
              </div>

              {/* الشاطئ الذهبي: يقترب من الحافة اليمنى ويظهر كاملاً في السؤال الأخير */}
              <motion.div
                animate={{
                  right: isFinalQuestion || perchType === 'beach' ? '0%' : '-22%',
                  opacity: isFinalQuestion || perchType === 'beach' ? 1 : 0.45
                }}
                transition={{ duration: 0.55, ease: 'easeOut' }}
                className="absolute inset-y-0 w-[26%] sm:w-[23%] z-10 pointer-events-none"
              >
                <GoldenBeachSvg highlighted={isFinalQuestion} />
              </motion.div>

              {/* نقطة ارتكاز الضفدع الحالية على اليسار: صخرة البداية أو الورقة المتحركة (والضفدع راكب فوقها ويتحرك معها تماماً!) */}
              {perchType === 'rock' && (
                <motion.div
                  key="start-rock"
                  initial={{ x: -30, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  style={{ left: `${perchPos.x}%`, top: `${perchPos.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-15 pointer-events-none flex flex-col items-center"
                >
                  <StartingRockSvg />
                  <span className="-mt-3 px-2 py-0.5 rounded-lg bg-slate-950/85 border border-slate-700 text-[10px] font-black text-slate-200">
                    صخرة البداية
                  </span>
                  {frogPose !== 'jumping' && frogPose !== 'celebrating' && !pads.some(p => p.state === 'landed' || p.state === 'sunk') && (
                    <div className="absolute -top-4 left-1/2 -translate-x-1/2 z-30">
                      <CartoonFrogSvg pose={frogPose} />
                    </div>
                  )}
                </motion.div>
              )}

              {perchType === 'pad' && (
                <motion.div
                  key={`perch-pad-${currentIndex}`}
                  initial={{ scale: 0.92, x: 90, opacity: 0.85 }}
                  animate={
                    perchState === 'sunk'
                      ? { scale: 0.68, y: 24, rotate: -10, opacity: 0.25 }
                      : buoyancyRatio < 0.35
                      ? { x: [-3, 3, -3], y: [0, 5, 0], rotate: [-2.5, 2.5, -2.5], opacity: 1 }
                      : { x: 0, y: [0, -5, 0], rotate: [-1.5, 1.5, -1.5], opacity: 1 }
                  }
                  transition={{
                    duration: perchState === 'sunk' ? 0.4 : buoyancyRatio < 0.35 ? 0.24 : 2.1,
                    repeat: perchState === 'sunk' ? 0 : Infinity,
                    ease: 'easeInOut'
                  }}
                  style={{ left: `${perchPos.x}%`, top: `${perchPos.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none"
                >
                  <div className="relative flex items-center justify-center">
                    <LilyPadSvg
                      state={perchState === 'sunk' ? 'sunk' : 'landed'}
                      isCurrentPerch
                      buoyancyRatio={buoyancyRatio}
                    />
                    {/* الضفدع جالس فوق الورقة ويتحرك ويغطس معها بانسيابية تامة! */}
                    {frogPose !== 'jumping' && frogPose !== 'celebrating' && !pads.some(p => p.state === 'landed' || p.state === 'sunk') && (
                      <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-30">
                        <CartoonFrogSvg pose={frogPose} />
                        {frogPose === 'sunk' && (
                          <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 flex gap-1 pointer-events-none">
                            {[-10, 0, 10].map((dx, i) => (
                              <motion.span
                                key={i}
                                initial={{ y: 0, x: dx, opacity: 0.9, scale: 0.8 }}
                                animate={{ y: -14, x: dx * 1.6, opacity: 0, scale: 1.2 }}
                                transition={{ duration: 0.45 }}
                                className="w-2 h-2 rounded-full bg-cyan-300"
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </motion.div>
              )}

              {/* خط إرشادي منقط خفيف من الضفدع نحو الأوراق القادمة */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none z-10 opacity-25">
                {pads
                  .filter(p => p.state === 'idle')
                  .map(p => (
                    <line
                      key={p.id}
                      x1={`${perchPos.x + 5}%`}
                      y1={`${perchPos.y}%`}
                      x2={`${p.x - 5}%`}
                      y2={`${p.y}%`}
                      stroke="#a7f3d0"
                      strokeWidth="1.5"
                      strokeDasharray="5 6"
                    />
                  ))}
              </svg>

              {/* تموجات المياه التفاعلية */}
              <AnimatePresence>
                {ripples.map(r => (
                  <motion.div
                    key={r.id}
                    initial={{ scale: 0.4, opacity: 0.9 }}
                    animate={{ scale: 2.1, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.72, ease: 'easeOut' }}
                    style={{ left: `${r.x}%`, top: `${r.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-24 h-14 rounded-[100%] border-2 pointer-events-none z-15 ${
                      r.color === 'lime'
                        ? 'border-lime-300'
                        : r.color === 'rose'
                        ? 'border-rose-400'
                        : 'border-cyan-200'
                    }`}
                  />
                ))}
              </AnimatePresence>

              {/* أوراق الزنبق الأربع الظاهرة أمام الضفدع (تتحرك مع الموج والهبوط، والضفدع يركب فوق الورقة عند الهبوط!) */}
              {pads.map((pad, i) => {
                const frogLandedHere =
                  frogPose !== 'jumping' &&
                  frogPose !== 'celebrating' &&
                  (pad.state === 'landed' || pad.state === 'sunk');

                return (
                  <motion.button
                    key={pad.id}
                    type="button"
                    onClick={() => handleHopToPad(pad)}
                    initial={{ scale: 0.25, opacity: 0 }}
                    animate={
                      pad.state === 'sunk'
                        ? { scale: 0.65, opacity: 0.25, y: 20, rotate: -10 }
                        : pad.state === 'receding'
                        ? { scale: 0.75, opacity: 0 }
                        : pad.state === 'landed'
                        ? { scale: [1.08, 0.95, 1.04], y: [0, 10, -2, 0], opacity: 1 }
                        : { scale: 1, opacity: 1, y: [0, -5, 0], rotate: [-1.5, 1.5, -1.5] }
                    }
                    transition={{
                      duration: pad.state === 'idle' ? 2.1 + i * 0.22 : 0.34,
                      repeat: pad.state === 'idle' ? Infinity : 0,
                      ease: 'easeInOut'
                    }}
                    style={{ left: `${pad.x}%`, top: `${pad.y}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer group focus:outline-none z-20"
                  >
                    <div className="relative flex items-center justify-center">
                      <LilyPadSvg state={pad.state} buoyancyRatio={buoyancyRatio} />
                      <span
                        className={`absolute font-mono font-black text-white drop-shadow-[0_2px_5px_rgba(0,0,0,0.95)] ${
                          pad.value >= 1000
                            ? 'text-lg sm:text-xl'
                            : pad.value >= 100
                            ? 'text-xl sm:text-2xl'
                            : 'text-2xl sm:text-3xl'
                        }`}
                      >
                        {toHindi(pad.value)}
                      </span>
                      {frogLandedHere && (
                        <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
                          <CartoonFrogSvg pose={frogPose} />
                        </div>
                      )}
                    </div>
                  </motion.button>
                );
              })}

              {/* الضفدع أثناء القفز المقوّس في الهواء أو الاحتفال على الشاطئ */}
              {(frogPose === 'jumping' || frogPose === 'celebrating') && (
                <motion.div
                  initial={
                    jumpArc
                      ? { left: `${jumpArc.fromX}%`, top: `${jumpArc.fromY}%` }
                      : { left: `${frogPos.x}%`, top: `${frogPos.y}%` }
                  }
                  animate={
                    jumpArc && frogPose === 'jumping'
                      ? {
                          left: [
                            `${jumpArc.fromX}%`,
                            `${(jumpArc.fromX + jumpArc.toX) / 2}%`,
                            `${jumpArc.toX}%`
                          ],
                          top: [
                            `${jumpArc.fromY}%`,
                            `${Math.min(jumpArc.fromY, jumpArc.toY) - 18}%`,
                            `${jumpArc.toY}%`
                          ]
                        }
                      : { left: `${frogPos.x}%`, top: `${frogPos.y}%` }
                  }
                  transition={{
                    duration: frogPose === 'jumping' ? 0.34 : 0.4,
                    ease: 'easeInOut'
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none z-30"
                >
                  <CartoonFrogSvg pose={frogPose} tiltDeg={jumpArc?.tiltDeg ?? 0} />
                  {frogPose === 'jumping' && (
                    <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 flex gap-1 pointer-events-none">
                      {[-10, 0, 10].map((dx, i) => (
                        <motion.span
                          key={i}
                          initial={{ y: 0, x: dx, opacity: 0.9, scale: 0.8 }}
                          animate={{ y: 10, x: dx * 1.6, opacity: 0, scale: 1.2 }}
                          transition={{ duration: 0.42 }}
                          className="w-2 h-2 rounded-full bg-cyan-300"
                        />
                      ))}
                    </div>
                  )}
                </motion.div>
              )}

              {/* نقاط طائرة عند القفز أو الغطس */}
              <AnimatePresence>
                {popups.map(p => (
                  <motion.div
                    key={p.id}
                    initial={{ opacity: 1, scale: 0.6, y: 0 }}
                    animate={{ opacity: 0, scale: 1.3, y: -36 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.65 }}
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

              {/* إشعار التغذية الراجعة */}
              <AnimatePresence>
                {feedback && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    dir="rtl"
                    className={`absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-xl text-xs font-black border shadow-xl flex items-center gap-1.5 z-40 whitespace-nowrap ${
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

            {/* شريط السؤال المستهدف المدمج أسفل النهر */}
            <div className="bg-slate-900 border-2 border-lime-500/40 rounded-2xl py-1.5 px-4 text-center shadow-xl flex flex-wrap items-center justify-center gap-3 shrink-0">
              <span className="text-xs font-bold text-slate-300">
                {isFinalQuestion
                  ? 'السؤال الأخير للوصول للشاطئ 🏖️ — اقفز على:'
                  : 'اقفز نحو الورقة التي تحمل ناتج:'}
              </span>
              <div dir="ltr" className="text-2xl sm:text-3xl font-black font-mono text-white tracking-wider flex items-center justify-center gap-2.5">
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
                {accuracy >= 85
                  ? `عبور أسطوري للشاطئ يا ${studentName}! 🏖️🐸`
                  : accuracy >= 60
                  ? `وصل الضفدع للشاطئ بنجاح يا ${studentName}! 🏖️🐸`
                  : `وصلت للشاطئ بعد تحدٍّ صعب يا ${studentName}! 🌊🐸`}
              </h2>
              <p className="text-xs text-slate-400 font-bold mt-1">
                {accuracy >= 60
                  ? 'عبور بطولي متقن عبر النهر إلى الضفة الرملية الآمنة'
                  : 'وصلت إلى الشاطئ — أعد المحاولة بسرعة أكبر لتفادي غطس الأوراق'}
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
                onClick={() => {
                  clearAllTimeouts();
                  onBack();
                }}
                className="px-5 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm cursor-pointer"
              >
                {backLabel}
              </button>
            </div>
          </motion.div>
        )}
      </main>

      <footer className="py-2 text-center border-t border-slate-900 bg-slate-950/60 shrink-0">
        <span className="text-[11px] text-slate-300 font-bold">
          <span className="text-amber-400 font-black">مدارس رياض الإبداع</span>
          <span className="mx-2 text-slate-600">•</span>
          <span>أ/ أسامة إبراهيم</span>
        </span>
      </footer>
    </div>
  );
};
