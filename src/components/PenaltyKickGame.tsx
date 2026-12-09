/**
 * المرحلة ٤: لعبة ركلات الترجيح الاحترافية لجدول الضرب والقسمة
 * تدعم متسابق واحد ضد الحارس أو متسابقين (١ ضد ١)
 * اللاعب يقف مواجهاً للمرمى باسمه على ظهر القميص، الحارس يتحرك ويتصدى باحترافية عند الخطأ،
 * والكرة تدخل الشباك بمسار واقعي مع احتفال اللاعب بعد كل هدف
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Delete,
  Flame,
  Keyboard,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Settings,
  Star,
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

interface PenaltyKickGameProps {
  onBack: () => void;
  backLabel?: string;
  stageNumber?: number;
  initialTrack?: MathTrack;
  onStageComplete?: (stars: number) => void;
  onNextStage?: () => void;
}

type PlayerMode = 'solo' | 'dual';
type InputMode = 'choices' | 'typing';
type ShotCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
type ShotPhase = 'idle' | 'kicking' | 'goal' | 'saving' | 'rebound';
type KickQuestion = GeneratedMathQuestion;

interface MistakeLog {
  player: string;
  question: string;
  correctAnswer: number;
}

const normalizeDigits = (val: string): string =>
  val
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[^\d]/g, '');

// مؤثرات صوتية مخصصة للملعب (صافرة الحكم + ركلة الكرة + هتاف الهدف + تصدي الحارس) عبر Web Audio API
const playKickAndGoalAudio = (
  type: 'kick' | 'goal' | 'save' | 'whistle',
  enabled: boolean
) => {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    if (type === 'whistle') {
      [0, 0.14].forEach((offset, i) => {
        const osc = ctx.createOscillator();
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(i === 0 ? 2750 : 2880, ctx.currentTime + offset);
        lfo.frequency.setValueAtTime(34, ctx.currentTime + offset);
        lfoGain.gain.setValueAtTime(95, ctx.currentTime + offset);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);

        const dur = i === 0 ? 0.1 : 0.22;
        gain.gain.setValueAtTime(0.08, ctx.currentTime + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + offset);
        lfo.start(ctx.currentTime + offset);
        osc.stop(ctx.currentTime + offset + dur + 0.02);
        lfo.stop(ctx.currentTime + offset + dur + 0.02);
      });
    } else if (type === 'kick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(165, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(45, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.24, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.16);
    } else if (type === 'goal') {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.08);
        gain.gain.setValueAtTime(0.11, ctx.currentTime + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.08 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.08);
        osc.stop(ctx.currentTime + idx * 0.08 + 0.26);
      });
    } else {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(95, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.16, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.21);
    }

    setTimeout(() => ctx.close().catch(() => {}), 650);
  } catch {
    // ignore audio failure
  }
};

// كرة قدم احترافية SVG بتظليل ثلاثي الأبعاد ودوران ووهج تسديد
const ProSoccerBall: React.FC<{ isFlying: boolean; isRocket: boolean }> = ({
  isFlying,
  isRocket
}) => (
  <div className="relative flex items-center justify-center select-none">
    {isFlying && (
      <motion.div
        animate={{ opacity: [0.45, 0.95, 0.35], scale: [0.95, 1.3, 1] }}
        transition={{ duration: 0.18, repeat: Infinity }}
        className={`absolute inset-0 -m-2.5 rounded-full blur-md pointer-events-none ${
          isRocket ? 'bg-amber-400/75' : 'bg-emerald-400/50'
        }`}
      />
    )}
    <motion.svg
      width="42"
      height="42"
      viewBox="0 0 64 64"
      animate={isFlying ? { rotate: 900 } : { rotate: 0 }}
      transition={{ duration: 0.55, ease: 'easeOut' }}
      className="drop-shadow-[0_8px_12px_rgba(0,0,0,0.65)]"
    >
      <defs>
        <radialGradient id="proBallGrad" cx="35%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="62%" stopColor="#e2e8f0" />
          <stop offset="100%" stopColor="#475569" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="29" fill="url(#proBallGrad)" stroke="#0f172a" strokeWidth="2.4" />
      <polygon points="32,20 42,27 38,39 26,39 22,27" fill="#0f172a" />
      <polygon points="32,3 39,10 32,14 25,10" fill="#1e293b" />
      <polygon points="58,23 51,28 48,20 55,15" fill="#1e293b" />
      <polygon points="6,23 13,28 16,20 9,15" fill="#1e293b" />
      <polygon points="15,53 20,45 27,48 22,57" fill="#1e293b" />
      <polygon points="49,53 44,45 37,48 42,57" fill="#1e293b" />
      <path
        d="M32 14 V20 M42 27 L49 23 M22 27 L15 23 M26 39 L21 46 M38 39 L43 46"
        stroke="#334155"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <ellipse cx="22" cy="18" rx="6" ry="3.5" transform="rotate(-25 22 18)" fill="rgba(255,255,255,0.7)" />
    </motion.svg>
  </div>
);

// حارس مرمى احترافي يتحرك باستمرار على خط المرمى ويرتمي للتصدي ببراعة
const ProGoalkeeper: React.FC<{
  shotPhase: ShotPhase;
  corner: ShotCorner;
}> = ({ shotPhase, corner }) => {
  const isIdle = shotPhase === 'idle' || shotPhase === 'kicking';
  const isSave = shotPhase === 'saving' || shotPhase === 'rebound';

  const getDiveMotion = () => {
    if (isSave) {
      if (corner === 'top-left') return { x: -112, y: -18, rotate: -52 };
      if (corner === 'bottom-left') return { x: -112, y: 12, rotate: -62 };
      if (corner === 'top-right') return { x: 112, y: -18, rotate: 52 };
      if (corner === 'bottom-right') return { x: 112, y: 12, rotate: 62 };
      return { x: 0, y: -16, rotate: 0 };
    }
    if (shotPhase === 'goal') {
      // يرتمي للجهة المعاكسة أو لا يلحق بالكرة
      if (corner.includes('left')) return { x: 82, y: 10, rotate: 42 };
      if (corner.includes('right')) return { x: -82, y: 10, rotate: -42 };
      return { x: 76, y: 12, rotate: 38 };
    }
    // حركة مستمرة يميناً ويساراً أثناء الترقب
    return {
      x: [-42, 42, -42],
      y: [0, -3, 0, -3, 0],
      rotate: [-3, 3, -3]
    };
  };

  return (
    <motion.div
      animate={getDiveMotion()}
      transition={
        isIdle
          ? { duration: 1.75, repeat: Infinity, ease: 'easeInOut' }
          : { type: 'spring', stiffness: 250, damping: 16 }
      }
      className="relative flex flex-col items-center select-none"
    >
      {/* شرارة التصدي عند تلامس القفازات بالكرة */}
      <AnimatePresence>
        {shotPhase === 'saving' && (
          <motion.div
            initial={{ scale: 0.4, opacity: 1 }}
            animate={{ scale: 1.8, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className={`absolute top-2 ${
              corner.includes('left') ? 'left-0' : corner.includes('right') ? 'right-0' : 'left-1/2 -translate-x-1/2'
            } w-12 h-12 rounded-full border-4 border-amber-300 bg-white/30 pointer-events-none`}
          />
        )}
      </AnimatePresence>

      <svg width="86" height="82" viewBox="0 0 92 88" fill="none" className="drop-shadow-xl">
        {/* الأذرع والقفازات الممتدة */}
        <path
          d={isIdle ? 'M28 36 L10 24' : 'M28 34 L6 16'}
          stroke="#10b981"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <circle
          cx={isIdle ? 9 : 6}
          cy={isIdle ? 22 : 14}
          r="7"
          fill="#fde047"
          stroke="#0f172a"
          strokeWidth="1.8"
        />
        <path
          d={isIdle ? 'M64 36 L82 24' : 'M64 34 L86 16'}
          stroke="#10b981"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <circle
          cx={isIdle ? 83 : 86}
          cy={isIdle ? 22 : 14}
          r="7"
          fill="#fde047"
          stroke="#0f172a"
          strokeWidth="1.8"
        />

        {/* الرأس */}
        <circle cx="46" cy="18" r="10.5" fill="#fed7aa" stroke="#0f172a" strokeWidth="2" />
        <path d="M36 16 C36 8 56 8 56 16 Z" fill="#0f172a" />

        {/* القميص */}
        <rect x="30" y="30" width="32" height="28" rx="7" fill="#10b981" stroke="#0f172a" strokeWidth="2" />
        <text x="46" y="48" textAnchor="middle" fill="#022c22" fontSize="12" fontWeight="900">
          ١
        </text>

        {/* السروال والحذاء */}
        <rect x="32" y="57" width="12" height="17" rx="4" fill="#0f172a" />
        <rect x="48" y="57" width="12" height="17" rx="4" fill="#0f172a" />
        <ellipse cx="37" cy="76" rx="6" ry="3.5" fill="#fde047" />
        <ellipse cx="55" cy="76" rx="6" ry="3.5" fill="#fde047" />
      </svg>
    </motion.div>
  );
};

// اللاعب المسدّد: يقف مواجهاً للمرمى (من الخلف) مع اسمه واضحاً على ظهر القميص واحتفاله عند الهدف!
const StrikerBackView: React.FC<{
  side: 'p1' | 'p2';
  state: 'ready' | 'kicking' | 'celebrating' | 'disappointed';
  playerName: string;
}> = ({ side, state, playerName }) => {
  const jersey = side === 'p1' ? '#f59e0b' : '#06b6d4';
  const jerseyDark = side === 'p1' ? '#b45309' : '#0e7490';
  const cleanShortName = (playerName || 'اللاعب').trim().slice(0, 12);

  return (
    <motion.div
      animate={
        state === 'celebrating'
          ? { y: [0, -22, 0, -16, 0], x: [0, 14, -8, 10, 0], scale: [1, 1.12, 1.06, 1.12, 1] }
          : state === 'kicking'
          ? { x: [0, 12, 4], y: [0, -6, 0], rotate: [0, -8, 0] }
          : state === 'disappointed'
          ? { y: [0, 5, 0] }
          : { y: [0, -2, 0] }
      }
      transition={{
        duration: state === 'celebrating' ? 0.9 : state === 'kicking' ? 0.25 : 1.5,
        repeat: state === 'celebrating' || state === 'ready' ? Infinity : 0
      }}
      className="relative flex flex-col items-center select-none"
    >
      {/* شارة الاحتفال فوق رأس اللاعب */}
      <AnimatePresence>
        {state === 'celebrating' && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.7 }}
            animate={{ opacity: 1, y: -4, scale: 1 }}
            exit={{ opacity: 0 }}
            className="mb-1 px-2.5 py-0.5 rounded-xl bg-amber-400 text-slate-950 text-[10px] font-black shadow-lg whitespace-nowrap border border-white"
          >
            🎉 هدف يا {cleanShortName}!
          </motion.div>
        )}
      </AnimatePresence>

      <svg width="92" height="106" viewBox="0 0 110 120" fill="none" className="drop-shadow-2xl">
        {/* الأذرع */}
        {state === 'celebrating' ? (
          <>
            {/* يرفع ذراعيه عالياً احتفالاً بالهدف */}
            <path d="M35 46 L14 14" stroke={jersey} strokeWidth="9.5" strokeLinecap="round" />
            <circle cx="12" cy="12" r="5" fill="#fed7aa" />
            <path d="M75 46 L96 14" stroke={jersey} strokeWidth="9.5" strokeLinecap="round" />
            <circle cx="98" cy="12" r="5" fill="#fed7aa" />
          </>
        ) : state === 'disappointed' ? (
          <>
            {/* يضع يديه على رأسه عند التصدي */}
            <path d="M35 46 L34 22" stroke={jersey} strokeWidth="9" strokeLinecap="round" />
            <path d="M75 46 L76 22" stroke={jersey} strokeWidth="9" strokeLinecap="round" />
          </>
        ) : state === 'kicking' ? (
          <>
            <path d="M35 46 L18 58" stroke={jersey} strokeWidth="9" strokeLinecap="round" />
            <path d="M75 46 L92 38" stroke={jersey} strokeWidth="9" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d="M35 46 L20 64" stroke={jersey} strokeWidth="9" strokeLinecap="round" />
            <path d="M75 46 L90 64" stroke={jersey} strokeWidth="9" strokeLinecap="round" />
          </>
        )}

        {/* الرأس من الخلف (شعر داكن ومؤخرة الرأس لأنه مواجه للمرمى!) */}
        <circle cx="55" cy="24" r="12.5" fill="#fed7aa" stroke="#0f172a" strokeWidth="2" />
        {/* تغطية كاملة بالشعر من الخلف ليبدو مواجهاً للمرمى */}
        <path
          d="M42 25 C42 12 68 12 68 25 C68 32 63 36 55 36 C47 36 42 32 42 25 Z"
          fill="#1e293b"
          stroke="#0f172a"
          strokeWidth="1.5"
        />

        {/* القميص من الخلف */}
        <path
          d="M34 40 Q55 36 76 40 L79 76 Q55 79 31 76 Z"
          fill={jersey}
          stroke="#0f172a"
          strokeWidth="2.2"
        />
        {/* ياقة خلفية وخطوط كتف رياضية */}
        <path d="M44 39 Q55 43 66 39" stroke={jerseyDark} strokeWidth="3" fill="none" />
        <path d="M35 42 L75 42" stroke="#ffffff" strokeWidth="1.4" opacity="0.35" />

        {/* اسم المتسابق مكتوباً بوضوح على ظهر القميص */}
        <rect x="33" y="42" width="44" height="13" rx="3" fill="rgba(15,23,42,0.72)" />
        <text
          x="55"
          y="51.5"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="8.5"
          fontWeight="900"
          fontFamily="Tajawal, sans-serif"
        >
          {cleanShortName}
        </text>

        {/* رقم اللاعب أسفل الاسم */}
        <text
          x="55"
          y="70"
          textAnchor="middle"
          fill="#0f172a"
          fontSize="16"
          fontWeight="900"
          fontFamily="monospace"
        >
          {side === 'p1' ? '١٠' : '٩'}
        </text>

        {/* السروال */}
        <rect x="36" y="76" width="38" height="16" rx="4" fill="#0f172a" />

        {/* الساقان والحذاء */}
        {state === 'kicking' ? (
          <>
            <path d="M45 92 L40 109" stroke="#fed7aa" strokeWidth="8" strokeLinecap="round" />
            <path d="M65 92 L82 99" stroke="#fed7aa" strokeWidth="8" strokeLinecap="round" />
            <ellipse cx="39" cy="112" rx="7" ry="4" fill="#ffffff" stroke="#0f172a" strokeWidth="1.8" />
            <ellipse cx="83" cy="100" rx="7" ry="4" fill="#fde047" stroke="#0f172a" strokeWidth="1.8" />
          </>
        ) : state === 'celebrating' ? (
          <>
            <path d="M45 92 L35 108" stroke="#fed7aa" strokeWidth="8" strokeLinecap="round" />
            <path d="M65 92 L75 108" stroke="#fed7aa" strokeWidth="8" strokeLinecap="round" />
            <ellipse cx="34" cy="111" rx="7" ry="4" fill={jersey} stroke="#0f172a" strokeWidth="1.8" />
            <ellipse cx="76" cy="111" rx="7" ry="4" fill={jersey} stroke="#0f172a" strokeWidth="1.8" />
          </>
        ) : (
          <>
            <path d="M46 92 L44 110" stroke="#fed7aa" strokeWidth="8" strokeLinecap="round" />
            <path d="M64 92 L66 110" stroke="#fed7aa" strokeWidth="8" strokeLinecap="round" />
            <ellipse cx="43" cy="113" rx="7" ry="4" fill="#ffffff" stroke="#0f172a" strokeWidth="1.8" />
            <ellipse cx="67" cy="113" rx="7" ry="4" fill="#ffffff" stroke="#0f172a" strokeWidth="1.8" />
          </>
        )}
      </svg>
    </motion.div>
  );
};

// خلفية الملعب الواقعي ثلاثي الأبعاد مع المدرجات والكشافات والخطوط المنظورية واحتفال الهدف
const RealisticStadiumPitch: React.FC<{
  shotPhase: ShotPhase;
  isRocket: boolean;
}> = ({ shotPhase, isRocket }) => {
  const isGoal = shotPhase === 'goal';

  return (
    <>
      {/* سماء الليل والمدرجات العلوية */}
      <div className="absolute inset-x-0 top-0 h-[44%] bg-gradient-to-b from-slate-950 via-slate-900 to-emerald-950/90 pointer-events-none" />

      {/* أبراج الإضاءة والكشافات المنبعثة */}
      <div
        className={`absolute -top-8 left-[6%] w-44 h-48 rotate-12 blur-2xl pointer-events-none transition-opacity duration-300 ${
          isGoal ? 'bg-amber-300/35 opacity-100' : 'bg-sky-200/18 opacity-80'
        }`}
      />
      <div
        className={`absolute -top-8 right-[6%] w-44 h-48 -rotate-12 blur-2xl pointer-events-none transition-opacity duration-300 ${
          isGoal ? 'bg-emerald-300/35 opacity-100' : 'bg-amber-200/18 opacity-80'
        }`}
      />

      {/* SVG للمدرجات والجماهير وخطوط الملعب المنظورية الحقيقية */}
      <svg
        viewBox="0 0 800 440"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        <defs>
          <linearGradient id="turfGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#065f46" />
            <stop offset="45%" stopColor="#059669" />
            <stop offset="100%" stopColor="#047857" />
          </linearGradient>
          <linearGradient id="standGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#1e293b" />
          </linearGradient>
        </defs>

        {/* مدرجات المشجعين */}
        <path d="M0 0 H800 V155 L745 178 H55 L0 155 Z" fill="url(#standGrad)" />
        {/* صفوف المقاعد المتدرجة */}
        <line x1="0" y1="44" x2="800" y2="44" stroke="rgba(148,163,184,0.16)" strokeWidth="2" />
        <line x1="0" y1="84" x2="800" y2="84" stroke="rgba(148,163,184,0.18)" strokeWidth="2" />
        <line x1="0" y1="124" x2="800" y2="124" stroke="rgba(148,163,184,0.22)" strokeWidth="2" />

        {/* لوحات الملعب المضيئة على خط التماس */}
        <rect
          x="35"
          y="156"
          width="730"
          height="20"
          rx="3"
          fill={isGoal ? '#f59e0b' : '#0f172a'}
          stroke={isGoal ? '#fef08a' : '#334155'}
          strokeWidth="2"
        />
        <text
          x="400"
          y="170"
          textAnchor="middle"
          fill={isGoal ? '#0f172a' : '#34d399'}
          fontSize="11"
          fontWeight="900"
          fontFamily="Tajawal, sans-serif"
        >
          {isGoal
            ? '★ GOOOAAAL! قووووول رائع! ★'
            : '★ بطولة الحساب الذهني · ركلات الترجيح ★'}
        </text>

        {/* أرضية العشب المنظورية */}
        <rect x="0" y="176" width="800" height="264" fill="url(#turfGrad)" />

        {/* شرائح العشب المخططة بالمنظور */}
        <polygon points="80,176 200,176 110,440 -40,440" fill="rgba(16,185,129,0.22)" />
        <polygon points="320,176 480,176 505,440 295,440" fill="rgba(16,185,129,0.22)" />
        <polygon points="600,176 720,176 840,440 690,440" fill="rgba(16,185,129,0.22)" />

        {/* خطوط منطقة الجزاء المنظورية الحقيقية */}
        <line x1="0" y1="178" x2="800" y2="178" stroke="rgba(255,255,255,0.68)" strokeWidth="3" />
        {/* منطقة الـ 18 ياردة */}
        <polygon
          points="155,178 645,178 730,360 70,360"
          fill="none"
          stroke="rgba(255,255,255,0.62)"
          strokeWidth="3"
        />
        {/* منطقة الـ 6 ياردات */}
        <polygon
          points="265,178 535,178 565,244 235,244"
          fill="none"
          stroke="rgba(255,255,255,0.52)"
          strokeWidth="2.5"
        />
        {/* قوس منطقة الجزاء */}
        <path
          d="M 325 360 Q 400 412 475 360"
          fill="none"
          stroke="rgba(255,255,255,0.55)"
          strokeWidth="2.5"
        />
      </svg>

      {/* جماهير تتحرك وتومض في المدرجات عند تسجيل الهدف */}
      <motion.div
        animate={isGoal ? { opacity: [0.45, 0.95, 0.55], y: [0, -3, 0] } : { opacity: 0.4, y: 0 }}
        transition={{ duration: 0.35, repeat: isGoal ? Infinity : 0 }}
        className="absolute inset-x-0 top-1 h-[32%] pointer-events-none"
        style={{
          backgroundImage: isGoal
            ? 'radial-gradient(2.5px 2.5px at 14px 10px, #fde047, transparent), radial-gradient(2.5px 2.5px at 34px 20px, #34d399, transparent), radial-gradient(2px 2px at 52px 12px, #ffffff, transparent)'
            : 'radial-gradient(2px 2px at 16px 12px, rgba(255,255,255,0.5), transparent), radial-gradient(2px 2px at 38px 22px, rgba(251,191,36,0.42), transparent)',
          backgroundSize: '58px 30px'
        }}
      />

      {/* وهج احتفالي ذهبي عند تسجيل هدف أو تسديدة صاروخية */}
      <AnimatePresence>
        {isGoal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.15, 0.45, 0.2] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, repeat: Infinity }}
            className={`absolute inset-0 pointer-events-none ${
              isRocket
                ? 'bg-[radial-gradient(circle_at_center,_rgba(251,191,36,0.34),transparent_68%)]'
                : 'bg-[radial-gradient(circle_at_center,_rgba(16,185,129,0.28),transparent_68%)]'
            }`}
          />
        )}
      </AnimatePresence>
    </>
  );
};

export const PenaltyKickGame: React.FC<PenaltyKickGameProps> = ({
  onBack,
  backLabel = 'خريطة المراحل',
  stageNumber = 4,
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
  const [playerMode, setPlayerMode] = useState<PlayerMode>('dual');
  const [inputMode, setInputMode] = useState<InputMode>('choices');
  const [mathTrack, setMathTrack] = useState<MathTrack>(initialTrack);
  const [opMode, setOpMode] = useState<MulDivOpMode>('multi');
  const [selectedTables, setSelectedTables] = useState<number[]>([2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const [addSubConfig, setAddSubConfig] = useState<AddSubConfig>(DEFAULT_ADD_SUB_CONFIG);
  const [shotsPerPlayer, setShotsPerPlayer] = useState<number>(5);
  const [shotLimitSec, setShotLimitSec] = useState<number>(10);
  const [shotTimeLeftMs, setShotTimeLeftMs] = useState<number>(10000);
  const [p1Name, setP1Name] = useState<string>('١');
  const [p2Name, setP2Name] = useState<string>('٢');

  const [questions, setQuestions] = useState<KickQuestion[]>([]);
  const [turnIndex, setTurnIndex] = useState<number>(0);
  const [p1Goals, setP1Goals] = useState<number>(0);
  const [p2Goals, setP2Goals] = useState<number>(0);
  const [p1History, setP1History] = useState<Array<'goal' | 'miss'>>([]);
  const [p2History, setP2History] = useState<Array<'goal' | 'miss'>>([]);
  const [mistakes, setMistakes] = useState<MistakeLog[]>([]);
  const [typedInput, setTypedInput] = useState<string>('');

  const [shotPhase, setShotPhase] = useState<ShotPhase>('idle');
  const [shotCorner, setShotCorner] = useState<ShotCorner>('top-right');
  const [isRocketShot, setIsRocketShot] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ title: string; subtitle: string; isGoal: boolean } | null>(null);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [isTiebreaker, setIsTiebreaker] = useState<boolean>(false);

  const questionStartRef = useRef<number>(Date.now());
  const kickDeadlineRef = useRef<number>(Date.now() + 10000);
  const questionsRef = useRef<KickQuestion[]>([]);
  const p1GoalsRef = useRef<number>(0);
  const p2GoalsRef = useRef<number>(0);
  const timeoutsRef = useRef<number[]>([]);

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
    return () => clearAllTimeouts();
  }, [clearAllTimeouts]);

  useEffect(() => {
    sounds.enabled = soundOn;
  }, [soundOn]);

  const buildQuestions = useCallback(
    (total: number, excludeKeys?: string[]): KickQuestion[] => {
      if (mathTrack === 'add_sub') {
        return generateAddSubQuestions(addSubConfig, total, 4, excludeKeys);
      }
      return generateMulDivQuestions(selectedTables, opMode, total, 4, undefined, excludeKeys);
    },
    [mathTrack, addSubConfig, selectedTables, opMode]
  );

  const startGame = (tiebreakerMode: boolean = false) => {
    clearAllTimeouts();
    sounds.playTap();
    playKickAndGoalAudio('whistle', soundOn);
    const roundsCount = tiebreakerMode ? 2 : playerMode === 'dual' ? shotsPerPlayer * 2 : shotsPerPlayer;
    const initialList = buildQuestions(roundsCount);
    questionsRef.current = initialList;
    setQuestions(initialList);
    setTurnIndex(0);
    if (!tiebreakerMode) {
      p1GoalsRef.current = 0;
      p2GoalsRef.current = 0;
      setP1Goals(0);
      setP2Goals(0);
      setP1History([]);
      setP2History([]);
      setMistakes([]);
    }
    setIsTiebreaker(tiebreakerMode);
    setTypedInput('');
    setShotPhase('idle');
    setFeedback(null);
    setIsLocked(false);
    const now = Date.now();
    questionStartRef.current = now;
    kickDeadlineRef.current = now + shotLimitSec * 1000;
    setShotTimeLeftMs(shotLimitSec * 1000);
    setPhase('playing');
  };

  const currentSide: 'p1' | 'p2' =
    playerMode === 'dual' && turnIndex % 2 === 1 ? 'p2' : 'p1';
  const activePlayerName =
    (currentSide === 'p1' ? p1Name : p2Name).trim() || (currentSide === 'p1' ? '١' : '٢');
  const currentQ = questions[turnIndex];

  const handleShoot = useCallback(
    (numericAns: number | null, isTimeout = false) => {
      if (phase !== 'playing' || isLocked || !currentQ) return;
      setIsLocked(true);

      const responseSec = (Date.now() - questionStartRef.current) / 1000;
      const isGoal = !isTimeout && numericAns !== null && numericAns === currentQ.answer;
      const isRocket = isGoal && responseSec <= 2.8;

      const goalCorners: ShotCorner[] = isRocket
        ? ['top-left', 'top-right']
        : ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
      const saveCorners: ShotCorner[] = ['top-left', 'top-right', 'bottom-left', 'bottom-right', 'center'];

      const chosenCorner = isGoal
        ? goalCorners[Math.floor(Math.random() * goalCorners.length)]
        : saveCorners[Math.floor(Math.random() * saveCorners.length)];

      setShotCorner(chosenCorner);
      setIsRocketShot(isRocket);
      setShotPhase('kicking');
      playKickAndGoalAudio('kick', soundOn);

      if (currentSide === 'p1') {
        setP1History(prev => [...prev, isGoal ? 'goal' : 'miss']);
        if (isGoal) {
          p1GoalsRef.current += 1;
          setP1Goals(p1GoalsRef.current);
        }
      } else {
        setP2History(prev => [...prev, isGoal ? 'goal' : 'miss']);
        if (isGoal) {
          p2GoalsRef.current += 1;
          setP2Goals(p2GoalsRef.current);
        }
      }

      if (!isGoal) {
        setMistakes(prev => [
          ...prev,
          {
            player: activePlayerName,
            question: currentQ.text,
            correctAnswer: currentQ.answer
          }
        ]);
      }

      setTypedInput('');

      // المرحلة ١: تنفيذ الركلة -> دخول الكرة داخل المرمى أو ارتماء الحارس لصدها
      scheduleTimeout(() => {
        if (isGoal) {
          setShotPhase('goal');
          sounds.playCorrect();
          playKickAndGoalAudio('goal', soundOn);
          setFeedback({
            isGoal: true,
            title: isRocket ? 'قووول صاروخي في الزاوية! ⚡⚽' : 'هدف رائع داخل الشباك! ⚽🎉',
            subtitle: `${activePlayerName} يحتفل بالهدف (${currentQ.text} = ${toHindi(currentQ.answer)})`
          });
          confetti({
            particleCount: isRocket ? 115 : 80,
            spread: 80,
            origin: { y: 0.4 },
            colors: ['#fbbf24', '#10b981', '#38bdf8', '#ffffff']
          });
        } else {
          setShotPhase('saving');
          sounds.playWrong();
          playKickAndGoalAudio('save', soundOn);
          setFeedback({
            isGoal: false,
            title: isTimeout ? 'انتهى الوقت! سدد وتصدى الحارس 🧤⏱️' : 'تصدى لها الحارس ببراعة! 🧤',
            subtitle: `الصحيح: ${currentQ.text} = ${toHindi(currentQ.answer)}`
          });
          scheduleTimeout(() => {
            setShotPhase('rebound');
          }, 260);
        }
      }, 200);

      // الانتظار المختصر ثم الركلة التالية — وإذا انتهى الدور بتعادل زوجي يدخل كورة لكورة مباشرة!
      scheduleTimeout(() => {
        const nextTurn = turnIndex + 1;
        if (nextTurn < questionsRef.current.length) {
          setTurnIndex(nextTurn);
          setShotPhase('idle');
          setFeedback(null);
          setIsLocked(false);
          const now = Date.now();
          questionStartRef.current = now;
          kickDeadlineRef.current = now + shotLimitSec * 1000;
          setShotTimeLeftMs(shotLimitSec * 1000);
        } else if (playerMode === 'dual' && p1GoalsRef.current === p2GoalsRef.current) {
          // تعادل! دخول تلقائي في "كورة لكورة" بدون رسالة مقاطعة مع منع تكرار الأسئلة السابقة
          const usedKeys = questionsRef.current.map(q => `${q.a}${q.op}${q.b}`);
          const extraPair = buildQuestions(2, usedKeys);
          const merged = [...questionsRef.current, ...extraPair];
          questionsRef.current = merged;
          setQuestions(merged);
          setIsTiebreaker(true);
          setTurnIndex(nextTurn);
          setShotPhase('idle');
          setFeedback(null);
          setIsLocked(false);
          const now = Date.now();
          questionStartRef.current = now;
          kickDeadlineRef.current = now + shotLimitSec * 1000;
          setShotTimeLeftMs(shotLimitSec * 1000);
        } else {
          setPhase('finished');
          sounds.playFanfare();
          confetti({ particleCount: 150, spread: 90, origin: { y: 0.55 } });
          if (onStageComplete) {
            const denom = Math.max(1, p1History.length + (currentSide === 'p1' ? 1 : 0));
            const topRatio =
              playerMode === 'dual'
                ? Math.max(p1GoalsRef.current, p2GoalsRef.current) / denom
                : p1GoalsRef.current / denom;
            const stars = topRatio >= 0.85 ? 3 : topRatio >= 0.6 ? 2 : 1;
            onStageComplete(stars);
          }
        }
      }, isGoal ? 1550 : 1120);
    },
    [
      phase,
      isLocked,
      currentQ,
      soundOn,
      currentSide,
      activePlayerName,
      scheduleTimeout,
      turnIndex,
      shotLimitSec,
      playerMode,
      buildQuestions,
      onStageComplete,
      p1History.length
    ]
  );

  // عداد وقت الركلة بالثواني: عند الانتهاء يشوط تلقائياً وتُصد الكرة
  useEffect(() => {
    if (phase !== 'playing' || isLocked || shotPhase !== 'idle') return;
    const id = window.setInterval(() => {
      const rem = Math.max(0, kickDeadlineRef.current - Date.now());
      setShotTimeLeftMs(rem);
      if (rem <= 0) {
        handleShoot(null, true);
      }
    }, 60);
    return () => clearInterval(id);
  }, [phase, isLocked, shotPhase, handleShoot]);

  // إحداثيات دقيقة داخل منطقة الملعب المركزية (540px max-width) لتدخل الكرة المرمى أو تصطدم بقفازات الحارس تماماً
  const getBallFlightPosition = () => {
    if (shotPhase === 'idle' || shotPhase === 'kicking') {
      return { left: '50%', top: '72%', scale: 1 };
    }
    if (shotPhase === 'goal') {
      // الكرة تدخل فعلياً في عمق المرمى (المرمى من top 12% إلى 54%, وleft 15% إلى 85%)
      switch (shotCorner) {
        case 'top-left':
          return { left: '24%', top: '19%', scale: 0.55 };
        case 'top-right':
          return { left: '76%', top: '19%', scale: 0.55 };
        case 'bottom-left':
          return { left: '25%', top: '38%', scale: 0.6 };
        case 'bottom-right':
          return { left: '75%', top: '38%', scale: 0.6 };
        default:
          return { left: '50%', top: '26%', scale: 0.58 };
      }
    }
    if (shotPhase === 'saving') {
      // الكرة تلتقي بقفاز الحارس بالضبط لحظة الارتماء!
      switch (shotCorner) {
        case 'top-left':
          return { left: '25%', top: '24%', scale: 0.66 };
        case 'bottom-left':
          return { left: '25%', top: '37%', scale: 0.68 };
        case 'top-right':
          return { left: '75%', top: '24%', scale: 0.66 };
        case 'bottom-right':
          return { left: '75%', top: '37%', scale: 0.68 };
        default:
          return { left: '50%', top: '25%', scale: 0.68 };
      }
    }
    // ارتداد الكرة بعيداً عن المرمى بعد التصدي
    if (shotCorner.includes('left')) return { left: '16%', top: '58%', scale: 0.8 };
    if (shotCorner.includes('right')) return { left: '84%', top: '58%', scale: 0.8 };
    return { left: '58%', top: '57%', scale: 0.8 };
  };

  const ballPos = getBallFlightPosition();
  const strikerState: 'ready' | 'kicking' | 'celebrating' | 'disappointed' =
    shotPhase === 'goal'
      ? 'celebrating'
      : shotPhase === 'kicking'
      ? 'kicking'
      : shotPhase === 'saving' || shotPhase === 'rebound'
      ? 'disappointed'
      : 'ready';

  const totalShotsTaken = p1History.length;
  const dualWinner = p1Goals > p2Goals ? p1Name : p2Goals > p1Goals ? p2Name : null;
  const finalRatio =
    totalShotsTaken > 0
      ? (playerMode === 'dual' ? Math.max(p1Goals, p2Goals) : p1Goals) / totalShotsTaken
      : 0;
  const finalStars = finalRatio >= 0.85 ? 3 : finalRatio >= 0.6 ? 2 : 1;

  const appendDigit = (d: string) => {
    if (isLocked) return;
    sounds.playTap();
    setTypedInput(prev => (prev.length < 4 ? prev + d : prev));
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
            المرحلة {toHindi(stageNumber)}: ⚽ ركلات الترجيح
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
            ? 'justify-stretch p-1.5 sm:p-2 max-w-7xl'
            : 'justify-center p-3 sm:p-4 max-w-5xl my-auto'
        }`}
      >
        {phase === 'setup' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-2xl bg-slate-900/95 border border-slate-800 p-3.5 sm:p-4 rounded-3xl shadow-2xl space-y-2.5"
          >
            <div className="text-center space-y-0.5 pb-1.5 border-b border-slate-800">
              <span className="text-[10px] font-black text-emerald-400 block">
                المرحلة الرابعة · تحدي الملعب
              </span>
              <h1 className="text-base sm:text-lg font-black text-white font-['El_Messiri',serif]">
                ⚽ إعداد ركلات الترجيح
              </h1>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
                <span className="text-[11px] font-black text-amber-400 block">١. عدد المتسابقين:</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setPlayerMode('dual');
                    }}
                    className={`py-2 rounded-lg text-xs font-black border flex items-center justify-center gap-1 cursor-pointer ${
                      playerMode === 'dual'
                        ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                        : 'bg-slate-900 text-slate-400 border-slate-800'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>١ ضد ١</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setPlayerMode('solo');
                    }}
                    className={`py-2 rounded-lg text-xs font-black border flex items-center justify-center gap-1 cursor-pointer ${
                      playerMode === 'solo'
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
                        : 'bg-slate-900 text-slate-400 border-slate-800'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>فردي</span>
                  </button>
                </div>
              </div>

              <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
                <span className="text-[11px] font-black text-amber-400 block">٢. طريقة التسديد:</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setInputMode('choices');
                    }}
                    className={`py-2 rounded-lg text-xs font-black border flex items-center justify-center gap-1 cursor-pointer ${
                      inputMode === 'choices'
                        ? 'bg-indigo-600 text-white border-indigo-400'
                        : 'bg-slate-900 text-slate-400 border-slate-800'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>اختيارات</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setInputMode('typing');
                    }}
                    className={`py-2 rounded-lg text-xs font-black border flex items-center justify-center gap-1 cursor-pointer ${
                      inputMode === 'typing'
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                        : 'bg-slate-900 text-slate-400 border-slate-800'
                    }`}
                  >
                    <Keyboard className="w-3.5 h-3.5" />
                    <span>كتابة</span>
                  </button>
                </div>
              </div>
            </div>

            {/* خانات أسماء صغيرة ومدمجة */}
            <div className={`grid gap-2 ${playerMode === 'dual' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
              <div className="bg-slate-950/70 px-3 py-1.5 rounded-xl border border-amber-500/30 flex items-center gap-2">
                <label className="text-[11px] font-black text-amber-400 whitespace-nowrap shrink-0">
                  {playerMode === 'dual' ? 'الأول:' : 'الاسم:'}
                </label>
                <input
                  type="text"
                  value={p1Name}
                  onChange={e => setP1Name(e.target.value)}
                  className="flex-1 min-w-0 bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs font-bold text-white outline-none focus:border-amber-400"
                />
              </div>
              {playerMode === 'dual' && (
                <div className="bg-slate-950/70 px-3 py-1.5 rounded-xl border border-cyan-500/30 flex items-center gap-2">
                  <label className="text-[11px] font-black text-cyan-400 whitespace-nowrap shrink-0">الثاني:</label>
                  <input
                    type="text"
                    value={p2Name}
                    onChange={e => setP2Name(e.target.value)}
                    className="flex-1 min-w-0 bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs font-bold text-white outline-none focus:border-cyan-400"
                  />
                </div>
              )}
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div className="bg-slate-950/60 px-3 py-2 rounded-xl border border-slate-800 flex items-center justify-between gap-2">
                <span className="text-[11px] font-black text-amber-400">
                  الركلات ({toHindi(shotsPerPlayer)}):
                </span>
                <div className="flex gap-1">
                  {[5, 6, 8, 10].map(cnt => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => {
                        sounds.playTap();
                        setShotsPerPlayer(cnt);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs font-black font-mono border cursor-pointer ${
                        shotsPerPlayer === cnt
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : 'bg-slate-900 text-slate-400 border-slate-800'
                      }`}
                    >
                      {toHindi(cnt)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-slate-950/60 px-3 py-2 rounded-xl border border-slate-800 flex items-center justify-between gap-2">
                <span className="text-[11px] font-black text-cyan-400">
                  مهلة الركلة ({toHindi(shotLimitSec)}ث):
                </span>
                <div className="flex gap-1">
                  {[6, 8, 10, 12, 15].map(sec => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        sounds.playTap();
                        setShotLimitSec(sec);
                      }}
                      className={`px-2 py-1 rounded-lg text-xs font-black font-mono border cursor-pointer ${
                        shotLimitSec === sec
                          ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                          : 'bg-slate-900 text-slate-400 border-slate-800'
                      }`}
                    >
                      {toHindi(sec)}ث
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => startGame(false)}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-lime-400 hover:from-emerald-400 hover:to-lime-300 text-slate-950 font-black text-sm sm:text-base shadow-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>ابدأ ركلات الترجيح ⚽</span>
            </button>
          </motion.div>
        )}

        {/* ٢. شاشة المباراة الاحترافية */}
        {phase === 'playing' && currentQ && (
          playerMode === 'dual' ? (
            /* وضع الزوجي: مكانان مدمجان يميناً ويساراً والملعب الواسع في المنتصف */
            <div className="w-full flex-1 min-h-0 grid grid-cols-2 lg:grid-cols-[224px_1fr_224px] xl:grid-cols-[246px_1fr_246px] gap-2">
              {/* مكان الطالب الأول (اليمين في RTL) */}
              <div
                className={`order-2 lg:order-1 rounded-2xl border-2 p-2 flex flex-col justify-between gap-1.5 transition-all min-h-0 ${
                  currentSide === 'p1'
                    ? 'bg-slate-900 border-amber-400 shadow-[0_0_25px_rgba(251,191,36,0.18)]'
                    : 'bg-slate-900/60 border-slate-800 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 border-b border-slate-800 pb-1.5 shrink-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-amber-500 text-slate-950 font-black text-xs flex items-center justify-center shrink-0">
                      {p1Name}
                    </span>
                    <div className="min-w-0">
                      <span className="text-[11px] font-black text-amber-300 block truncate">المتسابق {p1Name}</span>
                      <div className="flex flex-wrap gap-0.5 mt-0.5">
                        {Array.from({ length: Math.max(shotsPerPlayer, p1History.length) }).map((_, i) => {
                          const res = p1History[i];
                          return (
                            <span
                              key={i}
                              className={`w-2.5 h-2.5 rounded-full border flex items-center justify-center text-[7px] font-black ${
                                res === 'goal'
                                  ? 'bg-emerald-500 border-emerald-200 text-slate-950'
                                  : res === 'miss'
                                  ? 'bg-rose-600 border-rose-300 text-white'
                                  : 'bg-slate-950 border-slate-700'
                              }`}
                            >
                              {res === 'goal' ? '✓' : res === 'miss' ? '✕' : ''}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  <span className="text-xl font-black font-mono text-amber-400 tabular-nums">
                    {toHindi(p1Goals)}
                  </span>
                </div>

                {currentSide === 'p1' ? (
                  <div className="flex-1 flex flex-col justify-center gap-1.5 min-h-0">
                    <div className="text-center">
                      <span className="inline-block text-[10px] font-black bg-amber-500 text-slate-950 px-2 py-0.5 rounded-full mb-1">
                        ⚡ دورك للتسديد الآن
                      </span>
                      <div dir="ltr" className="text-xl sm:text-2xl font-black font-mono text-white tracking-wider py-1 bg-slate-950 rounded-xl border border-amber-500/30">
                        {toHindi(currentQ.a)} <span className="text-amber-400">{currentQ.op}</span> {toHindi(currentQ.b)} = <span className="text-emerald-400">؟</span>
                      </div>
                    </div>

                    {inputMode === 'choices' ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        {currentQ.options.map((opt, idx) => (
                          <button
                            key={idx}
                            type="button"
                            disabled={isLocked}
                            onClick={() => handleShoot(opt)}
                            className="py-2 sm:py-2.5 rounded-xl bg-slate-800 hover:bg-amber-400 hover:text-slate-950 border-2 border-slate-700 hover:border-amber-200 font-mono font-black text-lg sm:text-xl transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                          >
                            {toHindi(opt)}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <form
                          onSubmit={e => {
                            e.preventDefault();
                            const cleaned = normalizeDigits(typedInput);
                            if (cleaned) handleShoot(parseInt(cleaned, 10));
                          }}
                          className="flex items-center gap-1"
                        >
                          <input
                            type="text"
                            inputMode="none"
                            value={typedInput ? toHindi(typedInput) : ''}
                            onChange={e => setTypedInput(normalizeDigits(e.target.value).slice(0, 4))}
                            placeholder="الناتج..."
                            className="flex-1 min-w-0 bg-slate-950 border-2 border-slate-700 focus:border-amber-400 rounded-xl px-2 py-1 text-center font-mono font-black text-lg text-white outline-none"
                          />
                          <button
                            type="submit"
                            disabled={!typedInput || isLocked}
                            className="px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-40"
                          >
                            سدد ⚽
                          </button>
                        </form>
                        <div className="grid grid-cols-4 gap-1" dir="ltr">
                          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map(d => (
                            <button
                              key={d}
                              type="button"
                              disabled={isLocked}
                              onClick={() => appendDigit(d)}
                              className="py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-mono font-black text-xs text-white border border-slate-700 cursor-pointer"
                            >
                              {toHindi(d)}
                            </button>
                          ))}
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => setTypedInput(prev => prev.slice(0, -1))}
                            className="col-span-2 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 font-black text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Delete className="w-3 h-3" />
                            <span>مسح</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-2 bg-slate-950/60 rounded-xl border border-slate-800/80 gap-1">
                    <span className="text-xl">⏳</span>
                    <span className="text-xs font-black text-slate-300">انتظر دورك...</span>
                    <span className="text-[11px] font-bold text-cyan-300">
                      يسدد الآن: {p2Name}
                    </span>
                  </div>
                )}
              </div>

              {/* ملعب المرمى الاحترافي الواسع في المنتصف */}
              <div className="order-1 lg:order-2 col-span-2 lg:col-span-1 flex flex-col gap-1.5 min-h-0">
                <div className="bg-slate-900 border border-slate-800 rounded-xl px-3 py-1 flex items-center justify-between gap-2 text-[11px] font-black shrink-0">
                  <span className="text-amber-300">{p1Name}: {toHindi(p1Goals)}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-200 flex items-center gap-1">
                      {isTiebreaker && <Zap className="w-3.5 h-3.5 text-amber-400 animate-pulse" />}
                      <span className={isTiebreaker ? 'text-amber-300' : ''}>
                        {isTiebreaker ? 'كورة لكورة · ' : ''}دور: {activePlayerName}
                      </span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md font-mono border flex items-center gap-1 ${
                        shotTimeLeftMs / 1000 <= 3
                          ? 'bg-rose-500/20 text-rose-300 border-rose-400/50 animate-pulse'
                          : 'bg-slate-950 text-cyan-300 border-slate-700'
                      }`}
                    >
                      <Timer className="w-3 h-3" />
                      <span>{toHindi(Math.ceil(shotTimeLeftMs / 1000))}ث</span>
                    </span>
                  </div>
                  <span className="text-cyan-300">{p2Name}: {toHindi(p2Goals)}</span>
                </div>

                {/* شريط تقدم المهلة */}
                <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden shrink-0">
                  <div
                    className={`h-full transition-all duration-75 ${
                      shotTimeLeftMs / (shotLimitSec * 1000) > 0.5
                        ? 'bg-emerald-400'
                        : shotTimeLeftMs / (shotLimitSec * 1000) > 0.25
                        ? 'bg-amber-400'
                        : 'bg-rose-500'
                    }`}
                    style={{ width: `${Math.max(0, Math.min(100, (shotTimeLeftMs / (shotLimitSec * 1000)) * 100))}%` }}
                  />
                </div>

                <div
                  dir="ltr"
                  className="relative w-full flex-1 min-h-[245px] rounded-3xl overflow-hidden border-2 border-emerald-500/45 bg-slate-950 shadow-2xl select-none"
                >
                  <RealisticStadiumPitch shotPhase={shotPhase} isRocket={isRocketShot} />

                  <div className="relative w-full max-w-[560px] h-full mx-auto">
                    <div className="absolute top-[79%] left-1/2 -translate-x-1/2 w-3.5 h-1.5 rounded-full bg-white shadow pointer-events-none" />

                    {/* شبكة المرمى ثلاثية الأبعاد */}
                    <motion.div
                      animate={
                        shotPhase === 'goal'
                          ? { scale: [1, 1.03, 0.99, 1], x: [0, -4, 4, 0] }
                          : { scale: 1, x: 0 }
                      }
                      transition={{ duration: 0.42 }}
                      className={`absolute top-[11%] left-[12%] w-[76%] h-[42%] rounded-t-md pointer-events-none ${
                        shotPhase === 'goal' ? 'bg-emerald-400/20' : 'bg-white/5'
                      }`}
                      style={{
                        boxShadow: 'inset 0 12px 24px rgba(0,0,0,0.45)',
                        backgroundImage:
                          'repeating-linear-gradient(0deg, transparent 0 10px, rgba(255,255,255,0.22) 10px 11px), repeating-linear-gradient(90deg, transparent 0 10px, rgba(255,255,255,0.22) 10px 11px)'
                      }}
                    />

                    <motion.div
                      animate={{
                        left: ballPos.left,
                        top: ballPos.top,
                        scale: ballPos.scale
                      }}
                      transition={{
                        type: 'spring',
                        stiffness: shotPhase === 'goal' ? 155 : 195,
                        damping: shotPhase === 'goal' ? 16 : 18
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                        shotPhase === 'goal' ? 'z-15' : 'z-30'
                      }`}
                    >
                      <ProSoccerBall
                        isFlying={shotPhase === 'kicking' || shotPhase === 'goal' || shotPhase === 'saving'}
                        isRocket={isRocketShot}
                      />
                    </motion.div>

                    <motion.div
                      animate={{
                        left: ballPos.left,
                        top: shotPhase === 'goal' ? '51%' : shotPhase === 'saving' ? '52%' : '82%',
                        opacity: shotPhase === 'goal' ? 0.25 : 0.55,
                        scale: shotPhase === 'goal' ? 0.55 : 1
                      }}
                      transition={{ duration: 0.42, ease: 'easeOut' }}
                      className="absolute -translate-x-1/2 w-10 h-2.5 bg-black rounded-full blur-[2px] z-10 pointer-events-none"
                    />

                    {/* القائمان والعارضة بعمق حقيقي */}
                    <motion.div
                      animate={
                        shotPhase === 'goal'
                          ? { scale: [1, 1.02, 0.99, 1], x: [0, -2, 2, 0] }
                          : { scale: 1, x: 0 }
                      }
                      transition={{ duration: 0.35 }}
                      className="absolute top-[11%] left-[12%] w-[76%] h-[42%] border-t-[7px] border-x-[7px] border-white rounded-t-md shadow-[0_0_28px_rgba(255,255,255,0.3)] pointer-events-none z-20"
                    />

                    <div className="absolute top-[25%] left-1/2 -translate-x-1/2 z-25">
                      <ProGoalkeeper shotPhase={shotPhase} corner={shotCorner} />
                    </div>

                    <div className="absolute bottom-1 left-[36%] -translate-x-1/2 z-35">
                      <StrikerBackView
                        side={currentSide}
                        state={strikerState}
                        playerName={activePlayerName}
                      />
                    </div>
                  </div>

                  <AnimatePresence>
                    {feedback && (
                      <motion.div
                        initial={{ opacity: 0, y: -12, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0 }}
                        dir="rtl"
                        className={`absolute top-2.5 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-2xl border-2 shadow-2xl z-40 text-center min-w-[230px] ${
                          feedback.isGoal
                            ? 'bg-gradient-to-r from-emerald-500 via-lime-400 to-emerald-500 text-slate-950 border-white'
                            : 'bg-rose-600/95 text-white border-rose-300'
                        }`}
                      >
                        <div className="text-sm font-black flex items-center justify-center gap-1.5">
                          {feedback.isGoal ? (
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                          ) : (
                            <XCircle className="w-4 h-4 shrink-0" />
                          )}
                          <span>{feedback.title}</span>
                        </div>
                        <div className="text-[11px] font-bold opacity-90">{feedback.subtitle}</div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>

              {/* مكان الطالب الثاني (اليسار في RTL) */}
              <div
                className={`order-3 lg:order-3 rounded-2xl border-2 p-2 flex flex-col justify-between gap-1.5 transition-all min-h-0 ${
                  currentSide === 'p2'
                    ? 'bg-slate-900 border-cyan-400 shadow-[0_0_25px_rgba(34,211,238,0.18)]'
                    : 'bg-slate-900/60 border-slate-800 opacity-75'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 border-b border-slate-800 pb-1.5 shrink-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="w-6 h-6 rounded-lg bg-cyan-500 text-slate-950 font-black text-xs flex items-center justify-center shrink-0">
                      {p2Name}
                    </span>
                    <div className="min-w-0">
                      <span className="text-[11px] font-black text-cyan-300 block truncate">المتسابق {p2Name}</span>
                      <div className="flex flex-wrap gap-0.5 mt-0.5">
                        {Array.from({ length: Math.max(shotsPerPlayer, p2History.length) }).map((_, i) => {
                          const res = p2History[i];
                          return (
                            <span
                              key={i}
                              className={`w-2.5 h-2.5 rounded-full border flex items-center justify-center text-[7px] font-black ${
                                res === 'goal'
                                  ? 'bg-emerald-500 border-emerald-200 text-slate-950'
                                  : res === 'miss'
                                  ? 'bg-rose-600 border-rose-300 text-white'
                                  : 'bg-slate-950 border-slate-700'
                              }`}
                            >
                              {res === 'goal' ? '✓' : res === 'miss' ? '✕' : ''}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  <span className="text-xl font-black font-mono text-cyan-400 tabular-nums">
                    {toHindi(p2Goals)}
                  </span>
                </div>

                {currentSide === 'p2' ? (
                  <div className="flex-1 flex flex-col justify-center gap-1.5 min-h-0">
                    <div className="text-center">
                      <span className="inline-block text-[10px] font-black bg-cyan-400 text-slate-950 px-2 py-0.5 rounded-full mb-1">
                        ⚡ دورك للتسديد الآن
                      </span>
                      <div dir="ltr" className="text-xl sm:text-2xl font-black font-mono text-white tracking-wider py-1 bg-slate-950 rounded-xl border border-cyan-500/30">
                        {toHindi(currentQ.a)} <span className="text-cyan-400">{currentQ.op}</span> {toHindi(currentQ.b)} = <span className="text-emerald-400">؟</span>
                      </div>
                    </div>

                    {inputMode === 'choices' ? (
                      <div className="grid grid-cols-2 gap-1.5">
                        {currentQ.options.map((opt, idx) => (
                          <button
                            key={idx}
                            type="button"
                            disabled={isLocked}
                            onClick={() => handleShoot(opt)}
                            className="py-2 sm:py-2.5 rounded-xl bg-slate-800 hover:bg-cyan-400 hover:text-slate-950 border-2 border-slate-700 hover:border-cyan-200 font-mono font-black text-lg sm:text-xl transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                          >
                            {toHindi(opt)}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <form
                          onSubmit={e => {
                            e.preventDefault();
                            const cleaned = normalizeDigits(typedInput);
                            if (cleaned) handleShoot(parseInt(cleaned, 10));
                          }}
                          className="flex items-center gap-1"
                        >
                          <input
                            type="text"
                            inputMode="none"
                            value={typedInput ? toHindi(typedInput) : ''}
                            onChange={e => setTypedInput(normalizeDigits(e.target.value).slice(0, 4))}
                            placeholder="الناتج..."
                            className="flex-1 min-w-0 bg-slate-950 border-2 border-slate-700 focus:border-cyan-400 rounded-xl px-2 py-1 text-center font-mono font-black text-lg text-white outline-none"
                          />
                          <button
                            type="submit"
                            disabled={!typedInput || isLocked}
                            className="px-2.5 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-xs cursor-pointer disabled:opacity-40"
                          >
                            سدد ⚽
                          </button>
                        </form>
                        <div className="grid grid-cols-4 gap-1" dir="ltr">
                          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map(d => (
                            <button
                              key={d}
                              type="button"
                              disabled={isLocked}
                              onClick={() => appendDigit(d)}
                              className="py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-mono font-black text-xs text-white border border-slate-700 cursor-pointer"
                            >
                              {toHindi(d)}
                            </button>
                          ))}
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => setTypedInput(prev => prev.slice(0, -1))}
                            className="col-span-2 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 font-black text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Delete className="w-3 h-3" />
                            <span>مسح</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-2 bg-slate-950/60 rounded-xl border border-slate-800/80 gap-1">
                    <span className="text-xl">⏳</span>
                    <span className="text-xs font-black text-slate-300">انتظر دورك...</span>
                    <span className="text-[11px] font-bold text-amber-300">
                      يسدد الآن: {p1Name}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* الوضع الفردي: الملعب الواسع وفي الأسفل منطقة السؤال المدمجة */
            <div className="w-full flex-1 min-h-0 flex flex-col gap-1.5">
              {/* شريط النتائج الفردي */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl px-3 py-1 flex items-center justify-between gap-2 shadow-lg shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="px-2.5 py-1 rounded-xl text-xs font-black border bg-amber-400 text-slate-950 border-amber-200 shadow-md">
                    {p1Name}
                  </div>
                  <span className="text-2xl font-black font-mono text-amber-400 tabular-nums">
                    {toHindi(p1Goals)}
                  </span>
                  <div className="flex gap-1">
                    {Array.from({ length: Math.max(shotsPerPlayer, p1History.length) }).map((_, i) => {
                      const res = p1History[i];
                      return (
                        <span
                          key={i}
                          className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center text-[8px] font-black ${
                            res === 'goal'
                              ? 'bg-emerald-500 border-emerald-200 text-slate-950'
                              : res === 'miss'
                              ? 'bg-rose-600 border-rose-300 text-white'
                              : 'bg-slate-950 border-slate-700'
                          }`}
                        >
                          {res === 'goal' ? '✓' : res === 'miss' ? '✕' : ''}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`px-2.5 py-0.5 rounded-lg text-xs font-mono font-black border flex items-center gap-1 ${
                      shotTimeLeftMs / 1000 <= 3
                        ? 'bg-rose-500/20 text-rose-300 border-rose-400/50 animate-pulse'
                        : 'bg-slate-950 text-cyan-300 border-slate-700'
                    }`}
                  >
                    <Timer className="w-3.5 h-3.5" />
                    <span>{toHindi(Math.ceil(shotTimeLeftMs / 1000))} ث</span>
                  </span>
                  <div className="text-xs font-black text-slate-200 bg-slate-950 px-3 py-1 rounded-xl border border-slate-800 flex items-center gap-1.5">
                    <span>الركلة {toHindi(turnIndex + 1)} من {toHindi(questions.length)}</span>
                  </div>
                </div>
              </div>

              {/* شريط تقدم المهلة */}
              <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden shrink-0">
                <div
                  className={`h-full transition-all duration-75 ${
                    shotTimeLeftMs / (shotLimitSec * 1000) > 0.5
                      ? 'bg-emerald-400'
                      : shotTimeLeftMs / (shotLimitSec * 1000) > 0.25
                      ? 'bg-amber-400'
                      : 'bg-rose-500'
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, (shotTimeLeftMs / (shotLimitSec * 1000)) * 100))}%` }}
                />
              </div>

              {/* ملعب المرمى الاحترافي */}
              <div
                dir="ltr"
                className="relative w-full flex-1 min-h-[245px] rounded-3xl overflow-hidden border-2 border-emerald-500/45 bg-slate-950 shadow-2xl select-none"
              >
                <RealisticStadiumPitch shotPhase={shotPhase} isRocket={isRocketShot} />

                <div className="relative w-full max-w-[560px] h-full mx-auto">
                  <div className="absolute top-[79%] left-1/2 -translate-x-1/2 w-3.5 h-1.5 rounded-full bg-white shadow pointer-events-none" />

                  <motion.div
                    animate={
                      shotPhase === 'goal'
                        ? { scale: [1, 1.03, 0.99, 1], x: [0, -4, 4, 0] }
                        : { scale: 1, x: 0 }
                    }
                    transition={{ duration: 0.42 }}
                    className={`absolute top-[11%] left-[12%] w-[76%] h-[42%] rounded-t-md pointer-events-none ${
                      shotPhase === 'goal' ? 'bg-emerald-400/20' : 'bg-white/5'
                    }`}
                    style={{
                      boxShadow: 'inset 0 12px 24px rgba(0,0,0,0.45)',
                      backgroundImage:
                        'repeating-linear-gradient(0deg, transparent 0 10px, rgba(255,255,255,0.22) 10px 11px), repeating-linear-gradient(90deg, transparent 0 10px, rgba(255,255,255,0.22) 10px 11px)'
                    }}
                  />

                  <motion.div
                    animate={{
                      left: ballPos.left,
                      top: ballPos.top,
                      scale: ballPos.scale
                    }}
                    transition={{
                      type: 'spring',
                      stiffness: shotPhase === 'goal' ? 155 : 195,
                      damping: shotPhase === 'goal' ? 16 : 18
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 ${
                      shotPhase === 'goal' ? 'z-15' : 'z-30'
                    }`}
                  >
                    <ProSoccerBall
                      isFlying={shotPhase === 'kicking' || shotPhase === 'goal' || shotPhase === 'saving'}
                      isRocket={isRocketShot}
                    />
                  </motion.div>

                  <motion.div
                    animate={{
                      left: ballPos.left,
                      top: shotPhase === 'goal' ? '51%' : shotPhase === 'saving' ? '52%' : '82%',
                      opacity: shotPhase === 'goal' ? 0.25 : 0.55,
                      scale: shotPhase === 'goal' ? 0.55 : 1
                    }}
                    transition={{ duration: 0.42, ease: 'easeOut' }}
                    className="absolute -translate-x-1/2 w-10 h-2.5 bg-black rounded-full blur-[2px] z-10 pointer-events-none"
                  />

                  <motion.div
                    animate={
                      shotPhase === 'goal'
                        ? { scale: [1, 1.02, 0.99, 1], x: [0, -2, 2, 0] }
                        : { scale: 1, x: 0 }
                    }
                    transition={{ duration: 0.35 }}
                    className="absolute top-[11%] left-[12%] w-[76%] h-[42%] border-t-[7px] border-x-[7px] border-white rounded-t-md shadow-[0_0_28px_rgba(255,255,255,0.3)] pointer-events-none z-20"
                  />

                  <div className="absolute top-[25%] left-1/2 -translate-x-1/2 z-25">
                    <ProGoalkeeper shotPhase={shotPhase} corner={shotCorner} />
                  </div>

                  <div className="absolute bottom-1 left-[36%] -translate-x-1/2 z-35">
                    <StrikerBackView
                      side={currentSide}
                      state={strikerState}
                      playerName={activePlayerName}
                    />
                  </div>
                </div>

                <AnimatePresence>
                  {feedback && (
                    <motion.div
                      initial={{ opacity: 0, y: -12, scale: 0.9 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0 }}
                      dir="rtl"
                      className={`absolute top-2.5 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-2xl border-2 shadow-2xl z-40 text-center min-w-[230px] ${
                        feedback.isGoal
                          ? 'bg-gradient-to-r from-emerald-500 via-lime-400 to-emerald-500 text-slate-950 border-white'
                          : 'bg-rose-600/95 text-white border-rose-300'
                      }`}
                    >
                      <div className="text-sm font-black flex items-center justify-center gap-1.5">
                        {feedback.isGoal ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 shrink-0" />
                        )}
                        <span>{feedback.title}</span>
                      </div>
                      <div className="text-[11px] font-bold opacity-90">{feedback.subtitle}</div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* منطقة السؤال والإجابة الفردية المدمجة */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-2 text-center space-y-1.5 shrink-0">
                <div dir="ltr" className="text-2xl sm:text-3xl font-black font-mono text-white tracking-wider flex items-center justify-center gap-2.5">
                  <span>{toHindi(currentQ.a)}</span>
                  <span className="text-amber-400">{currentQ.op}</span>
                  <span>{toHindi(currentQ.b)}</span>
                  <span className="text-slate-500">=</span>
                  <span className="text-emerald-400">؟</span>
                </div>

                {inputMode === 'choices' ? (
                  <div className="grid grid-cols-4 gap-2 max-w-2xl mx-auto">
                    {currentQ.options.map((opt, idx) => (
                      <button
                        key={idx}
                        type="button"
                        disabled={isLocked}
                        onClick={() => handleShoot(opt)}
                        className="py-2 sm:py-2.5 rounded-xl bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 border-2 border-slate-700 hover:border-emerald-300 font-mono font-black text-xl sm:text-2xl transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                      >
                        {toHindi(opt)}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="max-w-sm mx-auto space-y-1.5">
                    <form
                      onSubmit={e => {
                        e.preventDefault();
                        const cleaned = normalizeDigits(typedInput);
                        if (cleaned) handleShoot(parseInt(cleaned, 10));
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        inputMode="none"
                        value={typedInput ? toHindi(typedInput) : ''}
                        onChange={e => setTypedInput(normalizeDigits(e.target.value).slice(0, 4))}
                        placeholder="اكتب الناتج للتسديد..."
                        className="flex-1 bg-slate-950 border-2 border-slate-700 focus:border-emerald-400 rounded-xl px-3 py-1.5 text-center font-mono font-black text-xl text-white outline-none"
                      />
                      <button
                        type="submit"
                        disabled={!typedInput || isLocked}
                        className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm flex items-center gap-1 cursor-pointer disabled:opacity-40"
                      >
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>سدد ⚽</span>
                      </button>
                    </form>

                    <div className="grid grid-cols-6 gap-1" dir="ltr">
                      {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map(d => (
                        <button
                          key={d}
                          type="button"
                          disabled={isLocked}
                          onClick={() => appendDigit(d)}
                          className="py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 font-mono font-black text-sm text-white border border-slate-700 cursor-pointer"
                        >
                          {toHindi(d)}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => setTypedInput(prev => prev.slice(0, -1))}
                        className="col-span-2 py-1.5 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/30 font-black text-xs flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Delete className="w-3.5 h-3.5" />
                        <span>مسح</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )
        )}

        {/* ٣. شاشة التتويج النهائية */}
        {phase === 'finished' && (
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-xl bg-slate-900/95 border border-slate-800 p-6 rounded-3xl shadow-2xl space-y-5 text-center"
          >
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 text-slate-950 flex items-center justify-center shadow-xl">
              <Trophy className="w-9 h-9" />
            </div>

            <div className="flex justify-center gap-2">
              {[1, 2, 3].map(s => (
                <Star
                  key={s}
                  className={`w-8 h-8 ${
                    s <= finalStars ? 'text-amber-400 fill-amber-400' : 'text-slate-700'
                  }`}
                />
              ))}
            </div>

            <div>
              <h2 className="text-2xl font-black text-white font-['El_Messiri',serif]">
                {playerMode === 'solo'
                  ? `أحسنت يا ${p1Name}! سجلت ${toHindi(p1Goals)} من ${toHindi(totalShotsTaken)} أهداف ⚽`
                  : dualWinner
                  ? `بطل ركلات الترجيح: ${dualWinner} 🏆`
                  : 'تعادل مثير في ركلات الترجيح! 🤝'}
              </h2>
              <p className="text-xs text-emerald-400 font-bold mt-1 flex items-center justify-center gap-1">
                <Award className="w-4 h-4" />
                <span>انتهت البطولة الختامية لركلات الترجيح</span>
              </p>
            </div>

            {playerMode === 'dual' && (
              <div className="grid grid-cols-2 gap-3 font-mono">
                <div
                  className={`bg-slate-950 border rounded-2xl p-3 ${
                    p1Goals >= p2Goals ? 'border-amber-400' : 'border-slate-800'
                  }`}
                >
                  <span className="text-xs font-sans font-bold text-amber-300 block">{p1Name}</span>
                  <span className="text-2xl font-black text-white">{toHindi(p1Goals)} أهداف</span>
                </div>
                <div
                  className={`bg-slate-950 border rounded-2xl p-3 ${
                    p2Goals >= p1Goals ? 'border-cyan-400' : 'border-slate-800'
                  }`}
                >
                  <span className="text-xs font-sans font-bold text-cyan-300 block">{p2Name}</span>
                  <span className="text-2xl font-black text-white">{toHindi(p2Goals)} أهداف</span>
                </div>
              </div>
            )}

            {mistakes.length > 0 && (
              <div className="bg-slate-950/80 border border-rose-500/30 rounded-2xl p-3 text-right space-y-2">
                <span className="text-xs font-black text-rose-300 flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5" />
                  <span>مسائل تحتاج مراجعة ({toHindi(mistakes.length)}):</span>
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

            <div className="flex flex-wrap gap-2.5 pt-2">
              {playerMode === 'dual' && !dualWinner && (
                <button
                  type="button"
                  onClick={() => startGame(true)}
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 shadow-lg cursor-pointer"
                >
                  <Zap className="w-4 h-4 fill-current" />
                  <span>جولة كسر التعادل (الهدف الذهبي) ⚽</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => startGame(false)}
                className="flex-1 min-w-[140px] py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-lime-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>إعادة البطولة</span>
              </button>
              {onNextStage && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playTap();
                    onNextStage();
                  }}
                  className="flex-1 min-w-[150px] py-3 rounded-2xl bg-gradient-to-r from-teal-500 to-cyan-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>المرحلة التالية ({toHindi(stageNumber + 1)})</span>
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
