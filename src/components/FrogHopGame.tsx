/**
 * المرحلة ٥: لعبة قفز الضفدع الاحترافية عبر النهر المسحور
 * عالم نهري مرسوم بأسلوب الألعاب القصصية مع أسماك كوي وذرات ضوء وتموجات واقعية،
 * وبطلنا الضفدع ذو التاج الذهبي والعباءة الخضراء يقفز فوق أوراق زنبق مزهرة نحو الشاطئ الذهبي!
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
import frogRiverBg from '../assets/images/frog_river_bg_1798568700704.jpg';
import frogSetupHero from '../assets/images/frog_setup_hero_1798568702082.jpg';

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

interface WaterSplashBurst {
  id: string;
  x: number;
  y: number;
  tone: 'water' | 'gold' | 'rose';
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
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(640, ctx.currentTime + 0.14);
    osc.frequency.exponentialRampToValueAtTime(480, ctx.currentTime + 0.2);
    gain.gain.setValueAtTime(0.11, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.23);
    setTimeout(() => ctx.close().catch(() => {}), 280);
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
    const bufferSize = ctx.sampleRate * 0.26;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.34));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + 0.26);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.17, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.26);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
    setTimeout(() => ctx.close().catch(() => {}), 310);
  } catch {
    // ignore audio failure
  }
};

// صخرة البداية الفنية المغطاة بالطحالب وزهور البرية وطوق رغوة الماء
const StartingRockSvg: React.FC = () => (
  <svg
    width="172"
    height="122"
    viewBox="0 0 180 128"
    fill="none"
    className="drop-shadow-[0_14px_20px_rgba(4,47,46,0.65)]"
  >
    <defs>
      <radialGradient id="rockBodyGrad" cx="42%" cy="32%" r="68%">
        <stop offset="0%" stopColor="#94a3b8" />
        <stop offset="48%" stopColor="#475569" />
        <stop offset="100%" stopColor="#1e293b" />
      </radialGradient>
      <linearGradient id="mossCapGrad" x1="20" y1="22" x2="148" y2="70" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#bef264" />
        <stop offset="45%" stopColor="#4ade80" />
        <stop offset="100%" stopColor="#15803d" />
      </linearGradient>
    </defs>

    {/* ظل عميق في قاع الماء */}
    <ellipse cx="90" cy="100" rx="79" ry="20" fill="rgba(4, 47, 46, 0.58)" />
    {/* طوق رغوة المياه المحيط بالصخرة */}
    <ellipse
      cx="90"
      cy="96"
      rx="74"
      ry="17"
      stroke="rgba(224,242,254,0.62)"
      strokeWidth="2.8"
      strokeDasharray="14 8 6 7"
    />
    <ellipse
      cx="90"
      cy="96"
      rx="68"
      ry="14"
      stroke="rgba(255,255,255,0.38)"
      strokeWidth="1.4"
      strokeDasharray="8 12"
    />

    {/* جسم الصخرة المجسمة متعددة الأوجه */}
    <path
      d="M18 86 C14 54 34 26 72 20 C106 14 146 28 162 60 C170 78 160 98 134 102 C96 108 38 106 18 86 Z"
      fill="url(#rockBodyGrad)"
      stroke="#0f172a"
      strokeWidth="2.5"
    />
    {/* حواف وظلال صخرية منحوتة */}
    <path d="M26 72 L62 62 L114 68 L156 80" stroke="#0f172a" strokeWidth="2" opacity="0.35" strokeLinecap="round" />
    <path d="M40 84 C68 92 114 92 142 84" stroke="#94a3b8" strokeWidth="1.8" opacity="0.28" strokeLinecap="round" />

    {/* غطاء الطحالب الخضراء الغني */}
    <path
      d="M32 50 C40 24 72 16 102 22 C126 26 146 40 144 54 C132 62 118 54 102 60 C86 66 64 56 46 62 C36 65 29 58 32 50 Z"
      fill="url(#mossCapGrad)"
      stroke="#14532d"
      strokeWidth="2"
    />
    {/* خصلات عشب وتفاصيل مضيئة */}
    <circle cx="58" cy="36" r="6" fill="#d9f99d" opacity="0.45" />
    <circle cx="96" cy="31" r="7" fill="#d9f99d" opacity="0.38" />
    <circle cx="122" cy="41" r="4.5" fill="#bef264" opacity="0.42" />
    <path d="M28 62 Q18 42 22 28" stroke="#16a34a" strokeWidth="3.5" strokeLinecap="round" />
    <path d="M31 62 Q28 40 36 26" stroke="#4ade80" strokeWidth="2.8" strokeLinecap="round" />
    <path d="M148 64 Q156 44 152 30" stroke="#15803d" strokeWidth="3.2" strokeLinecap="round" />
    {/* زهرات برية صغيرة */}
    <g transform="translate(42, 48)">
      <circle cx="0" cy="0" r="4.2" fill="#fce7f3" />
      <circle cx="0" cy="0" r="1.8" fill="#fbbf24" />
    </g>
    <g transform="translate(132, 52)">
      <circle cx="0" cy="0" r="3.6" fill="#fbcfe8" />
      <circle cx="0" cy="0" r="1.5" fill="#facc15" />
    </g>
  </svg>
);

// ورقة زنبق مائية نباتية واقعية تغطس تدريجياً في عمق الماء تحت وزن الضفدع فقط (بحركة سلسة بدون تقطّع)
const LilyPadSvg: React.FC<{
  state: 'idle' | 'landed' | 'sunk' | 'receding';
  isCurrentPerch?: boolean;
  buoyancyRatio?: number;
  variant?: number;
}> = ({ state, isCurrentPerch = false, buoyancyRatio = 1, variant = 0 }) => {
  const safeRatio = Math.max(0, Math.min(1, buoyancyRatio));
  // الورقة التي يقف عليها الضفدع هي التي تغطس تدريجياً تحت وزنه؛ الأوراق المقابلة تطفو بهدوء حتى يختارها اللاعب
  const sink =
    state === 'sunk'
      ? 1
      : isCurrentPerch
      ? Math.max(0, Math.min(1, 1 - safeRatio))
      : 0;
  const isDanger = isCurrentPerch && sink > 0.65;
  const isFlooding = isCurrentPerch && sink > 0.18;
  const ringColor = safeRatio > 0.5 ? '#bef264' : safeRatio > 0.28 ? '#fbbf24' : '#fb7185';
  const circumference = 2 * Math.PI * 56;
  const uid = `${isCurrentPerch ? 'p' : 't'}-${variant}`;
  const padGradId = `botanicalGrad-${uid}`;
  const rimGradId = `botanicalRim-${uid}`;
  const floodGradId = `waterFlood-${uid}`;
  const clipId = `leafClip-${uid}`;
  const shadowGradId = `leafShadow-${uid}`;

  // تدوير طبيعي خفيف حتى تبدو كل ورقة طبيعية ومختلفة
  const notchAngle = [-14, 16, 164, -158][variant % 4];
  const lotusColorOuter = variant % 2 === 0 ? '#ec4899' : '#fef3c7';
  const lotusColorMid = variant % 2 === 0 ? '#f9a8d4' : '#fde68a';
  const lotusColorTip = variant % 2 === 0 ? '#fdf2f8' : '#ffffff';

  // غوص واقعي داخل مستوى سطح الماء (تصغير وإمالة ثلاثية الأبعاد + شفافية نحو لون النهر)
  const sinkScale = state === 'sunk' ? 0.72 : 1 - sink * 0.14;
  const sinkTiltX = state === 'sunk' ? 28 : sink * 18;
  const leafOpacity = state === 'sunk' ? 0.28 : 1 - sink * 0.32;

  // زحف الماء من الحواف الخارجية نحو المركز بسلاسة
  const dryCenterPct = Math.max(0, (1 - sink * 1.1) * 58);
  const waterOverlayOpacity =
    state === 'sunk' ? 0.85 : Math.min(0.74, Math.max(0, (sink - 0.08) * 0.88));

  const leafPath =
    'M135 42 C131 28 122 18 106 12 C92 7 74 6 58 8 C40 10 23 17 14 29 C7 38 7 50 13 60 C21 73 40 82 62 84 C84 86 108 81 122 70 C131 63 135 55 135 50 C128 49 112 48 92 46 C84 45 81 44 82 42 C83 40 88 39 98 39 C116 39 129 40 135 42 Z';

  return (
    <div className="relative flex items-center justify-center">
      {/* ظل الورقة الناعم تحت سطح الماء */}
      <svg
        width="156"
        height="104"
        viewBox="0 0 156 104"
        className="absolute pointer-events-none"
        style={{ transform: 'translateY(8px)' }}
      >
        <defs>
          <radialGradient id={shadowGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(2,44,34,0.58)" />
            <stop offset="68%" stopColor="rgba(4,47,46,0.28)" />
            <stop offset="100%" stopColor="rgba(4,47,46,0)" />
          </radialGradient>
        </defs>
        <ellipse cx="78" cy="54" rx="68" ry="38" fill={`url(#${shadowGradId})`} />
      </svg>

      {/* تموجات مائية سلسة تتسع حول الورقة التي يغمرها الماء (CSS GPU خالصة بدون تقطّع) */}
      {isFlooding && state !== 'sunk' && (
        <>
          <div
            className="absolute w-[144px] h-[94px] rounded-[100%] border-2 pointer-events-none animate-water-ripple"
            style={{
              borderColor: isDanger
                ? 'rgba(251,113,133,0.68)'
                : 'rgba(186,230,253,0.62)',
              animationDuration: isDanger ? '1.2s' : '2.2s'
            }}
          />
          {isDanger && (
            <div
              className="absolute w-[144px] h-[94px] rounded-[100%] border-2 pointer-events-none animate-water-ripple"
              style={{
                borderColor: 'rgba(251,113,133,0.48)',
                animationDuration: '1.2s',
                animationDelay: '0.6s'
              }}
            />
          )}
        </>
      )}

      {/* حلقة مؤشر الطفو الهادئ حول الورقة التي يقف عليها الضفدع */}
      {isCurrentPerch && state !== 'sunk' && (
        <svg
          width="172"
          height="118"
          viewBox="0 0 172 118"
          className="absolute pointer-events-none"
        >
          <ellipse
            cx="86"
            cy="59"
            rx="75"
            ry="47"
            fill="none"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="4"
          />
          <ellipse
            cx="86"
            cy="59"
            rx="75"
            ry="47"
            fill="none"
            stroke={ringColor}
            strokeWidth="4.8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - safeRatio)}
            style={{ transition: 'stroke-dashoffset 80ms linear, stroke 220ms ease' }}
          />
        </svg>
      )}

      {/* فقاعات هواء صغيرة تصعد حول الورقة عندما تبدأ بالانغمار */}
      {isCurrentPerch && state !== 'sunk' && sink > 0.35 && (
        <div className="absolute inset-0 pointer-events-none">
          {[
            { left: '12%', top: '34%', s: 6, d: '0s' },
            { left: '84%', top: '58%', s: 5, d: '0.5s' },
            { left: '68%', top: '14%', s: 4.5, d: '0.9s' },
            { left: '26%', top: '76%', s: 5.5, d: '1.2s' }
          ].map((b, idx) => (
            <span
              key={idx}
              style={{
                left: b.left,
                top: b.top,
                width: b.s,
                height: b.s,
                animationDelay: b.d
              }}
              className="absolute rounded-full bg-cyan-100/80 border border-white/75 animate-frog-bubble"
            />
          ))}
        </div>
      )}

      {/* جسم الورقة النباتية بغطس ثلاثي الأبعاد ناعم داخل الماء */}
      <svg
        width="148"
        height="98"
        viewBox="0 0 148 96"
        style={{
          transform: `perspective(420px) rotateX(${sinkTiltX.toFixed(1)}deg) scale(${sinkScale.toFixed(3)})`,
          opacity: leafOpacity,
          transition:
            state === 'sunk'
              ? 'transform 320ms ease-in, opacity 320ms ease-in'
              : isCurrentPerch
              ? 'transform 90ms linear, opacity 90ms linear'
              : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)'
        }}
        className="overflow-visible"
      >
        <defs>
          <radialGradient id={padGradId} cx="42%" cy="32%" r="70%">
            {state === 'sunk' ? (
              <>
                <stop offset="0%" stopColor="#0f766e" />
                <stop offset="55%" stopColor="#115e59" />
                <stop offset="100%" stopColor="#042f2e" />
              </>
            ) : state === 'landed' ? (
              <>
                <stop offset="0%" stopColor="#d9f99d" />
                <stop offset="38%" stopColor="#4ade80" />
                <stop offset="76%" stopColor="#15803d" />
                <stop offset="100%" stopColor="#064e3b" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#bef264" />
                <stop offset="32%" stopColor="#22c55e" />
                <stop offset="72%" stopColor="#15803d" />
                <stop offset="100%" stopColor="#064e3b" />
              </>
            )}
          </radialGradient>

          <linearGradient id={rimGradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ecfccb" stopOpacity="0.72" />
            <stop offset="52%" stopColor="#16a34a" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#022c22" stopOpacity="0.88" />
          </linearGradient>

          <radialGradient id={floodGradId} cx="48%" cy="46%" r="58%">
            <stop offset="0%" stopColor="rgba(14,116,144,0)" />
            <stop offset={`${dryCenterPct.toFixed(0)}%`} stopColor="rgba(14,116,144,0.08)" />
            <stop offset={`${Math.min(100, dryCenterPct + 24).toFixed(0)}%`} stopColor="rgba(13,148,136,0.58)" />
            <stop offset="100%" stopColor="rgba(6,78,59,0.88)" />
          </radialGradient>

          <clipPath id={clipId}>
            <path d={leafPath} />
          </clipPath>
        </defs>

        <g transform={`translate(74,47) rotate(${notchAngle}) translate(-74,-47)`}>
          {/* سُمك الحافة السفلية لإحساس الورقة المجسمة */}
          <path
            d={leafPath}
            fill="#022c22"
            opacity="0.76"
            transform="translate(0, 4.5)"
          />

          {/* سطح الورقة الرئيسي */}
          <path
            d={leafPath}
            fill={`url(#${padGradId})`}
            stroke={`url(#${rimGradId})`}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />

          <g clipPath={`url(#${clipId})`}>
            {/* بقع ضوء طبيعية ناعمة */}
            <ellipse cx="42" cy="24" rx="22" ry="11" fill="#d9f99d" opacity="0.2" />
            <ellipse cx="96" cy="64" rx="24" ry="12" fill="#064e3b" opacity="0.26" />
            <ellipse cx="32" cy="58" rx="18" ry="10" fill="#047857" opacity="0.2" />

            {/* عروق نباتية متفرعة */}
            <g stroke="#dcfce7" strokeLinecap="round" opacity="0.44" fill="none">
              <circle cx="72" cy="44" r="3.6" fill="#ecfccb" opacity="0.52" stroke="none" />
              <path d="M72 44 Q46 32 16 27" strokeWidth="1.5" />
              <path d="M72 44 Q44 50 13 56" strokeWidth="1.5" />
              <path d="M72 44 Q56 64 42 82" strokeWidth="1.5" />
              <path d="M72 44 Q64 24 58 8" strokeWidth="1.4" />
              <path d="M72 44 Q88 26 106 13" strokeWidth="1.4" />
              <path d="M72 44 Q92 60 112 75" strokeWidth="1.4" />
              <path d="M72 44 Q74 68 74 84" strokeWidth="1.3" />
              <path d="M48 33 L40 19 M48 33 L36 39" strokeWidth="0.85" opacity="0.65" />
              <path d="M44 50 L32 45 M44 50 L31 64" strokeWidth="0.85" opacity="0.65" />
              <path d="M88 28 L86 15 M88 28 L104 28" strokeWidth="0.85" opacity="0.65" />
              <path d="M90 58 L84 74 M90 58 L106 60" strokeWidth="0.85" opacity="0.65" />
            </g>

            {/* قطرات ندى تلمع على السطح الجاف */}
            {sink < 0.5 && (
              <g opacity={(1 - sink * 1.8).toFixed(2)}>
                <ellipse cx="32" cy="54" rx="4" ry="2.6" fill="rgba(224,242,254,0.68)" />
                <circle cx="30.8" cy="53" r="1" fill="#ffffff" />
                <ellipse cx="102" cy="24" rx="2.8" ry="2" fill="rgba(224,242,254,0.6)" />
              </g>
            )}

            {/* طبقة الماء الزاحفة بسلاسة فوق الورقة المغمورة */}
            {waterOverlayOpacity > 0.01 && (
              <rect
                x="0"
                y="0"
                width="148"
                height="96"
                fill={`url(#${floodGradId})`}
                style={{ opacity: waterOverlayOpacity, transition: 'opacity 100ms linear' }}
              />
            )}
          </g>

          {/* لمعة حافة علوية طبيعية */}
          <path
            d="M18 32 C30 14 68 6 106 13"
            stroke="rgba(236,252,203,0.48)"
            strokeWidth="1.6"
            strokeLinecap="round"
            fill="none"
            opacity={(1 - sink * 0.7).toFixed(2)}
          />
        </g>

        {/* زهرة لوتس نباتية متعددة الطبقات على طرف الورقة */}
        {!isCurrentPerch && state !== 'sunk' && (
          <g
            transform={
              variant % 2 === 0
                ? 'translate(26, 22) scale(1)'
                : 'translate(114, 62) scale(0.92)'
            }
          >
            <ellipse cx="1" cy="4" rx="13" ry="7" fill="rgba(2,44,34,0.34)" />
            {[-125, -75, -25, 25, 75, 125].map(deg => (
              <ellipse
                key={`b-${deg}`}
                cx="0"
                cy="-8"
                rx="4.2"
                ry="8.5"
                transform={`rotate(${deg})`}
                fill={lotusColorOuter}
                stroke={variant % 2 === 0 ? '#9d174d' : '#b45309'}
                strokeWidth="0.6"
              />
            ))}
            {[-100, -45, 0, 45, 100].map(deg => (
              <ellipse
                key={`m-${deg}`}
                cx="0"
                cy="-6"
                rx="3.4"
                ry="6.8"
                transform={`rotate(${deg})`}
                fill={lotusColorMid}
              />
            ))}
            {[-40, 0, 40].map(deg => (
              <ellipse
                key={`i-${deg}`}
                cx="0"
                cy="-4"
                rx="2.3"
                ry="4.6"
                transform={`rotate(${deg})`}
                fill={lotusColorTip}
              />
            ))}
            <circle cx="0" cy="0" r="3.6" fill="#f59e0b" />
            <circle cx="0" cy="0" r="2.2" fill="#fde047" />
          </g>
        )}
      </svg>
    </div>
  );
};

// الشاطئ الذهبي الاستوائي الختامي مع أمواج متحركة ونخيل متمايل وأصداف وعلم الوصول
const GoldenBeachSvg: React.FC<{ highlighted: boolean }> = ({ highlighted }) => (
  <div className="relative w-full h-full select-none pointer-events-none overflow-hidden">
    <svg viewBox="0 0 240 420" preserveAspectRatio="none" className="w-full h-full">
      <defs>
        <linearGradient id="beachSandGrad" x1="0" y1="0" x2="1" y2="0.2">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="40%" stopColor="#fcd34d" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
        <linearGradient id="beachWetGrad" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgba(186,230,253,0.58)" />
          <stop offset="65%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>

      {/* زبد الموج المتحرك على طول الشاطئ */}
      <motion.path
        animate={{ x: [-4, 5, -4] }}
        transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
        d="M54 0 C22 72 72 142 36 214 C10 282 58 348 26 420 L240 420 L240 0 Z"
        fill="rgba(224,242,254,0.45)"
      />
      <path
        d="M72 0 C40 74 86 144 50 218 C26 286 74 352 44 420 L240 420 L240 0 Z"
        fill="url(#beachWetGrad)"
      />
      {/* الرمال الذهبية الناعمة */}
      <path
        d="M88 0 C56 76 100 148 68 220 C44 288 90 354 62 420 L240 420 L240 0 Z"
        fill="url(#beachSandGrad)"
        stroke={highlighted ? '#fef9c3' : '#f59e0b'}
        strokeWidth={highlighted ? '4.5' : '2'}
      />

      {/* تموجات رمل وأصداف ونجم بحر */}
      <path d="M122 140 Q148 128 176 142" stroke="#b45309" strokeWidth="1.6" opacity="0.24" fill="none" />
      <path d="M114 270 Q146 256 184 272" stroke="#b45309" strokeWidth="1.6" opacity="0.24" fill="none" />
      <path d="M132 346 Q160 336 188 348" stroke="#b45309" strokeWidth="1.6" opacity="0.22" fill="none" />
      <circle cx="136" cy="96" r="4.5" fill="#fffbeb" opacity="0.85" />
      <circle cx="144" cy="101" r="3" fill="#fde68a" opacity="0.85" />
      {/* نجم بحر مرجاني */}
      <g transform="translate(132, 304) scale(0.85)">
        <path
          d="M0 -14 L4 -4 L14 -3 L6 4 L8 14 L0 8 L-8 14 L-6 4 L-14 -3 L-4 -4 Z"
          fill="#fb7185"
          stroke="#9f1239"
          strokeWidth="1.2"
        />
      </g>

      {/* نخلة استوائية غنية تتمايل بالنسيم */}
      <g>
        <path d="M196 132 Q178 82 154 44" stroke="#78350f" strokeWidth="9" strokeLinecap="round" fill="none" />
        <path d="M196 132 Q178 82 154 44" stroke="#b45309" strokeWidth="3.5" strokeLinecap="round" fill="none" strokeDasharray="4 7" />
        <motion.g
          style={{ transformOrigin: '154px 44px' }}
          animate={{ rotate: [-2.5, 3, -2.5] }}
          transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path d="M154 44 Q114 24 92 48" stroke="#15803d" strokeWidth="7" strokeLinecap="round" fill="none" />
          <path d="M154 44 Q134 10 162 8" stroke="#16a34a" strokeWidth="7" strokeLinecap="round" fill="none" />
          <path d="M154 44 Q188 12 214 38" stroke="#22c55e" strokeWidth="7" strokeLinecap="round" fill="none" />
          <path d="M154 44 Q190 50 206 76" stroke="#15803d" strokeWidth="6" strokeLinecap="round" fill="none" />
          <path d="M154 44 Q122 52 108 78" stroke="#16a34a" strokeWidth="5.5" strokeLinecap="round" fill="none" />
          <circle cx="152" cy="49" r="4.5" fill="#713f12" />
          <circle cx="160" cy="49" r="4.5" fill="#78350f" />
        </motion.g>
      </g>

      {/* علم خط الوصول المرفرف */}
      <g>
        <ellipse cx="162" cy="216" rx="14" ry="4" fill="rgba(120,53,15,0.28)" />
        <line x1="162" y1="216" x2="162" y2="148" stroke="#0f172a" strokeWidth="4" strokeLinecap="round" />
        <circle cx="162" cy="147" r="4" fill="#fbbf24" stroke="#78350f" strokeWidth="1.2" />
        <motion.path
          animate={{ d: [
            'M163 149 L210 162 L163 176 Z',
            'M163 149 L206 157 L163 176 Z',
            'M163 149 L210 162 L163 176 Z'
          ]}}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
          fill="#ef4444"
          stroke="#ffffff"
          strokeWidth="1.6"
        />
      </g>
    </svg>

    <div className="absolute bottom-3 right-3 px-3 py-1 rounded-lg bg-amber-950/88 border border-amber-300/60 text-xs font-black text-amber-100 shadow-lg">
      الشاطئ الآمن
    </div>
  </div>
);

// بطلنا الضفدع المرسوم بأسلوب قصصي احترافي (يرتدي عباءة ورقية وتاجاً ذهبياً صغيراً)
const HeroFrogSvg: React.FC<{ pose: FrogPose; tiltDeg?: number }> = ({ pose, tiltDeg = 0 }) => {
  const isJumping = pose === 'jumping';
  const isSunk = pose === 'sunk';
  const isCelebrating = pose === 'celebrating';

  return (
    <motion.svg
      width="88"
      height="82"
      viewBox="0 0 96 88"
      fill="none"
      animate={
        isJumping
          ? {
              scaleX: [0.9, 1.24, 1.05],
              scaleY: [1.1, 0.86, 1.05],
              rotate: [tiltDeg - 14, tiltDeg, 6]
            }
          : isSunk
          ? { y: [0, 18], scale: [1, 0.78], opacity: [1, 0.25], rotate: [0, -22] }
          : isCelebrating
          ? { y: [0, -16, 0, -10, 0], rotate: [0, -7, 7, 0], scale: [1, 1.08, 1] }
          : {
              scaleX: [1, 1.045, 0.985, 1.025, 1],
              scaleY: [1, 0.945, 1.03, 0.965, 1],
              y: [0, 1.5, -1, 1, 0],
              rotate: [-2, 2, -1, 1.5, -2]
            }
      }
      transition={{
        duration: isJumping ? 0.34 : isSunk ? 0.45 : isCelebrating ? 0.72 : 1.75,
        repeat: pose === 'idle' || isCelebrating ? Infinity : 0,
        ease: 'easeInOut'
      }}
      className="drop-shadow-[0_12px_14px_rgba(2,44,34,0.72)] origin-bottom overflow-visible"
    >
      <defs>
        <radialGradient id="frogSkinGrad" cx="42%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#bef264" />
          <stop offset="48%" stopColor="#4ade80" />
          <stop offset="100%" stopColor="#15803d" />
        </radialGradient>
        <radialGradient id="frogBellyGrad" cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#fefce8" />
          <stop offset="100%" stopColor="#fde047" />
        </radialGradient>
        <linearGradient id="frogCapeGrad" x1="8" y1="36" x2="48" y2="62" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22c55e" />
          <stop offset="100%" stopColor="#14532d" />
        </linearGradient>
      </defs>

      {/* العباءة الخضراء الخلفية التي ترفرف مع القفز */}
      <motion.path
        style={{ transformOrigin: '42px 46px' }}
        animate={isJumping ? { rotate: [-14, 10, -8] } : { rotate: [-4, 6, -4] }}
        transition={{ duration: isJumping ? 0.25 : 1.5, repeat: Infinity, ease: 'easeInOut' }}
        d="M38 42 C24 38 10 42 4 56 C16 58 28 54 39 50 Z"
        fill="url(#frogCapeGrad)"
        stroke="#052e16"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* الأرجل الخلفية الممدودة عند القفز أو المثنية على الورقة */}
      {isJumping ? (
        <g>
          <path d="M30 56 L10 72 L4 66" stroke="#15803d" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M36 58 L18 78 L11 73" stroke="#16a34a" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M2 66 L10 72 L4 74" fill="#a3e635" stroke="#052e16" strokeWidth="1.4" />
        </g>
      ) : (
        <g>
          <ellipse cx="27" cy="60" rx="13" ry="9" fill="#16a34a" stroke="#052e16" strokeWidth="2.2" />
          <path d="M18 66 Q24 72 34 67" stroke="#f59e0b" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <ellipse cx="62" cy="62" rx="12" ry="8" fill="#16a34a" stroke="#052e16" strokeWidth="2.2" />
        </g>
      )}

      {/* جسم الضفدع المجسم */}
      <ellipse cx="48" cy="48" rx="26" ry="20" fill="url(#frogSkinGrad)" stroke="#052e16" strokeWidth="2.4" />
      {/* لمعة علوية رطبة */}
      <ellipse cx="42" cy="36" rx="12" ry="5" fill="#ecfccb" opacity="0.38" />
      {/* البطن الدافئ المنتفخ قليلاً أثناء التنفس */}
      <ellipse cx="53" cy="54" rx="15" ry="11" fill="url(#frogBellyGrad)" opacity="0.95" />
      {/* بقع زمردية طبيعية على الظهر */}
      <circle cx="33" cy="42" r="3.6" fill="#15803d" opacity="0.55" />
      <circle cx="40" cy="36" r="2.5" fill="#15803d" opacity="0.5" />
      <circle cx="29" cy="50" r="2.2" fill="#15803d" opacity="0.5" />

      {/* عقدة العباءة عند الرقبة */}
      <path d="M40 46 Q50 51 60 46" stroke="#14532d" strokeWidth="3.5" strokeLinecap="round" fill="none" />
      <circle cx="46" cy="49" r="3" fill="#84cc16" stroke="#052e16" strokeWidth="1.2" />

      {/* الخدود الوردية */}
      <ellipse cx="65" cy="43" rx="4.2" ry="2.6" fill="#fb7185" opacity="0.65" />

      {/* العيون الكهرمانية اللامعة */}
      <circle cx="46" cy="25" r="10.2" fill="#4ade80" stroke="#052e16" strokeWidth="2.2" />
      <circle cx="65" cy="25" r="10.2" fill="#4ade80" stroke="#052e16" strokeWidth="2.2" />
      <circle cx="47.5" cy="25" r="6.6" fill="#f59e0b" />
      <circle cx="66.5" cy="25" r="6.6" fill="#f59e0b" />
      <circle cx="48" cy="25" r="4.8" fill="#fefce8" />
      <circle cx="67" cy="25" r="4.8" fill="#fefce8" />

      {isSunk ? (
        <g>
          <path d="M44.5 21.5 L51.5 28.5 M51.5 21.5 L44.5 28.5" stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M63.5 21.5 L70.5 28.5 M70.5 21.5 L63.5 28.5" stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <circle cx="49.5" cy="25" r="3" fill="#0f172a" />
          <circle cx="68.5" cy="25" r="3" fill="#0f172a" />
          <circle cx="50.6" cy="23.6" r="1.2" fill="#ffffff" />
          <circle cx="69.6" cy="23.6" r="1.2" fill="#ffffff" />
        </g>
      )}

      {/* تاج البطل الذهبي الصغير بين العينين */}
      <g transform="translate(50, 9)">
        <path
          d="M1 12 L0 4 L5 8 L7.5 1 L10 8 L15 4 L14 12 Z"
          fill="#facc15"
          stroke="#92400e"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <circle cx="7.5" cy="8.5" r="1.3" fill="#ef4444" />
      </g>

      {/* الفم التعبيري */}
      {isSunk ? (
        <circle cx="66" cy="45" r="3.6" fill="#052e16" />
      ) : isCelebrating ? (
        <path d="M55 41 Q64 52 73 40 Z" fill="#f43f5e" stroke="#052e16" strokeWidth="1.8" />
      ) : (
        <path d="M55 42 Q64 48 73 41" stroke="#052e16" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      )}

      {/* الأذرع الأمامية بأقدام برتقالية ناعمة */}
      {isCelebrating ? (
        <g>
          <path d="M60 47 L78 29" stroke="#22c55e" strokeWidth="5.2" strokeLinecap="round" />
          <circle cx="79" cy="28" r="3.2" fill="#f59e0b" stroke="#052e16" strokeWidth="1.2" />
          <path d="M39 48 L22 30" stroke="#22c55e" strokeWidth="5.2" strokeLinecap="round" />
          <circle cx="21" cy="29" r="3.2" fill="#f59e0b" stroke="#052e16" strokeWidth="1.2" />
        </g>
      ) : (
        <g>
          <path d="M58 53 L66 67" stroke="#22c55e" strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="68" cy="68" rx="4.5" ry="2.4" fill="#f59e0b" stroke="#052e16" strokeWidth="1.2" />
          <path d="M41 54 L46 68" stroke="#22c55e" strokeWidth="5" strokeLinecap="round" />
          <ellipse cx="48" cy="69" rx="4.5" ry="2.4" fill="#f59e0b" stroke="#052e16" strokeWidth="1.2" />
        </g>
      )}
    </motion.svg>
  );
};

// سمكة كوي شفافة تسبح برفق تحت سطح الماء لإضفاء حياة وعمق
const SwimmingKoiSvg: React.FC<{ color: string; spot: string }> = ({ color, spot }) => (
  <svg width="56" height="24" viewBox="0 0 60 26" fill="none" className="opacity-35">
    <path d="M12 13 Q2 4 1 13 Q2 22 12 13 Z" fill={color} />
    <ellipse cx="30" cy="13" rx="18" ry="7.5" fill={color} />
    <circle cx="24" cy="11" r="3.5" fill={spot} />
    <circle cx="36" cy="14" r="3" fill={spot} />
    <path d="M28 6 Q32 0 36 6" fill={color} opacity="0.7" />
    <path d="M28 20 Q32 26 36 20" fill={color} opacity="0.7" />
  </svg>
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
  const [riverBgBroken, setRiverBgBroken] = useState<boolean>(false);
  const [heroBgBroken, setHeroBgBroken] = useState<boolean>(false);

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

  const [perchType, setPerchType] = useState<'rock' | 'pad' | 'beach'>('rock');
  const [perchState, setPerchState] = useState<'idle' | 'sunk'>('idle');
  const [perchPos, setPerchPos] = useState<{ x: number; y: number }>({ x: 15, y: 52 });
  const [frogPos, setFrogPos] = useState<{ x: number; y: number }>({ x: 15, y: 46 });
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
  const [splashes, setSplashes] = useState<WaterSplashBurst[]>([]);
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
  const perchYRef = useRef<number>(52);

  useEffect(() => {
    perchYRef.current = perchPos.y;
  }, [perchPos.y]);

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
      }, 820);
    },
    [scheduleTimeout]
  );

  const addSplashBurst = useCallback(
    (x: number, y: number, tone: WaterSplashBurst['tone'] = 'water') => {
      const id = `spl-${Date.now()}-${Math.random()}`;
      setSplashes(prev => [...prev, { id, x, y, tone }]);
      scheduleTimeout(() => {
        setSplashes(prev => prev.filter(s => s.id !== id));
      }, 620);
    },
    [scheduleTimeout]
  );

  const buildQuestions = useCallback(
    (count: number): FrogQuestion[] => {
      if (mathTrack === 'add_sub') {
        return generateAddSubQuestions(addSubConfig, count, 4);
      }
      return generateMulDivQuestions(selectedTables, opMode, count, 4);
    },
    [mathTrack, addSubConfig, selectedTables, opMode]
  );

  const spawnPadsAhead = useCallback(
    (q: FrogQuestion, qIdx: number, totalQ: number, anchorY: number) => {
      const isFinalStep = qIdx === totalQ - 1;
      const spots = (
        isFinalStep
          ? [
              { x: 50, y: 20 },
              { x: 59, y: 40 },
              { x: 59, y: 62 },
              { x: 50, y: 81 }
            ]
          : [
              { x: 55, y: 20 },
              { x: 66, y: 40 },
              { x: 66, y: 62 },
              { x: 55, y: 81 }
            ]
      ).sort(() => Math.random() - 0.5);

      setPerchType(qIdx === 0 ? 'rock' : 'pad');
      setPerchState('idle');
      setPerchPos({ x: 15, y: anchorY });
      setFrogPos({ x: 15, y: anchorY - 6 });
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
      confetti({ particleCount: 150, spread: 92, origin: { y: 0.55 } });
      if (onStageComplete) {
        const ratio = totalQ > 0 ? finalCorrect / totalQ : 0;
        const stars = ratio >= 0.85 ? 3 : ratio >= 0.6 ? 2 : 1;
        onStageComplete(stars);
      }
    },
    [clearAllTimeouts, onStageComplete]
  );

  const handleStepTimeout = useCallback(() => {
    if (lockedRef.current) return;
    const idx = currentIndexRef.current;
    const list = questionsRef.current;
    const q = list[idx];
    if (!q) return;

    lockedRef.current = true;
    timerPausedRef.current = true;

    const onPad = idx >= 1;
    const yNow = perchYRef.current;
    setPerchState(onPad ? 'sunk' : 'idle');
    setFrogPose('sunk');
    setPads(prev => prev.map(p => ({ ...p, state: 'sunk' })));
    addRipple(15, yNow, 'rose');
    addSplashBurst(15, yNow, 'rose');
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
      { id: popId, x: 15, y: yNow - 14, isHit: false, label: 'غاصت!' }
    ]);
    setFeedback({
      type: 'wrong',
      text: onPad
        ? `تأخرت! غاصت الورقة مع الضفدع — الصحيح: ${q.text} = ${toHindi(q.answer)}`
        : `تأخرت! جرفت الموجة الأوراق — الصحيح: ${q.text} = ${toHindi(q.answer)}`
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
  }, [addRipple, addSplashBurst, finishGame, scheduleTimeout, soundOn, spawnPadsAhead]);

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
    setSplashes([]);
    setMistakes([]);
    startTimeRef.current = Date.now();

    if (list[0]) {
      spawnPadsAhead(list[0], 0, list.length, 52);
    }
    setPhase('playing');
  };

  const handleHopToPad = useCallback(
    (pad: LilyPadTarget) => {
      if (phase !== 'playing' || lockedRef.current) return;
      const idx = currentIndexRef.current;
      const list = questionsRef.current;
      const currentQ = list[idx];
      if (!currentQ) return;

      lockedRef.current = true;
      timerPausedRef.current = true;
      const isRight = pad.isCorrect;
      const isLastQuestion = idx === list.length - 1;

      const startX = perchPos.x;
      const startY = perchPos.y - 6;
      const targetX = pad.x;
      const targetY = pad.y - 6;
      const tiltDeg = Math.max(-22, Math.min(22, (targetY - startY) * 0.42));
      setJumpArc({ fromX: startX, fromY: startY, toX: targetX, toY: targetY, tiltDeg });

      setFrogPose('jumping');
      setFrogPos({ x: targetX, y: targetY });
      addRipple(perchPos.x, perchPos.y, 'cyan');
      addSplashBurst(perchPos.x, perchPos.y, 'water');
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
          addSplashBurst(pad.x, pad.y, 'gold');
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
            { id: popId, x: pad.x, y: pad.y - 16, isHit: true, label: `+${toHindi(bonus)}` }
          ]);
          setFeedback({
            type: 'correct',
            text: isLastQuestion
              ? 'رائع! قفزة أخيرة نحو الشاطئ الذهبي'
              : streakRef.current >= 3
              ? `قفزة بطولية! تتابع ×${toHindi(streakRef.current)}`
              : 'قفزة متقنة! تظهر أوراق جديدة للأمام'
          });
          sounds.playCorrect();
        }, 280);

        scheduleTimeout(() => {
          setPopups(prev => prev.filter(p => p.id !== popId));
        }, 860);

        if (isLastQuestion) {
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
              text: `وصل ${studentName} مع الضفدع إلى الشاطئ بأمان!`
            });
            confetti({ particleCount: 95, spread: 75, origin: { x: 0.78, y: 0.55 } });
          }, 880);

          scheduleTimeout(() => {
            finishGame(correctCountRef.current, list.length);
          }, 1750);
        } else {
          scheduleTimeout(() => {
            const nextIdx = idx + 1;
            currentIndexRef.current = nextIdx;
            setCurrentIndex(nextIdx);
            setFeedback(null);
            spawnPadsAhead(list[nextIdx], nextIdx, list.length, pad.y);
          }, 640);
        }
      } else {
        scheduleTimeout(() => {
          setFrogPose('sunk');
          addRipple(pad.x, pad.y, 'rose');
          addSplashBurst(pad.x, pad.y, 'rose');
          playWaterSplashSound(soundOn);
          sounds.playWrong();

          wrongCountRef.current += 1;
          streakRef.current = 0;
          setWrongCount(wrongCountRef.current);
          setStreak(0);
          setMistakes(prev => [...prev, { question: currentQ.text, correctAnswer: currentQ.answer }]);

          setPopups(prev => [
            ...prev,
            { id: popId, x: pad.x, y: pad.y - 14, isHit: false, label: 'غاصت!' }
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
    },
    [addRipple, addSplashBurst, finishGame, perchPos.x, perchPos.y, phase, scheduleTimeout, soundOn, spawnPadsAhead, studentName]
  );

  // اختصار لوحة المفاتيح ١–٤ لاختيار الورقة بسرعة
  useEffect(() => {
    if (phase !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      const idx = parseInt(e.key, 10) - 1;
      if (idx >= 0 && idx < pads.length && pads[idx]?.state === 'idle') {
        handleHopToPad(pads[idx]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, pads, handleHopToPad]);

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
      {/* ترويسة علوية نظيفة من سطر واحد */}
      <header className="border-b border-slate-800 bg-slate-950/92 backdrop-blur-md py-1.5 px-3 md:px-6 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              sounds.playTap();
              clearAllTimeouts();
              onBack();
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>{backLabel}</span>
          </button>
          <span className="text-sm font-black text-white font-['El_Messiri',serif] whitespace-nowrap">
            قفز الضفدع عبر النهر
          </span>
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
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Settings className="w-3.5 h-3.5 text-lime-400" />
              <span className="hidden sm:inline">الإعدادات</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4 text-cyan-400" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => setSoundOn(!soundOn)}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </header>

      <main
        className={`flex-1 min-h-0 flex flex-col items-center mx-auto w-full ${
          phase === 'playing'
            ? 'justify-stretch p-2 sm:p-2.5 max-w-[1400px]'
            : 'justify-center p-3 sm:p-6 max-w-6xl my-auto'
        }`}
      >
        {/* شاشة البداية الاحترافية: لوحة فنية سينمائية بجانب الإعدادات */}
        {phase === 'setup' && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full grid grid-cols-1 lg:grid-cols-12 items-stretch bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl"
          >
            {/* الغلاف الفني للعبة */}
            <div className="lg:col-span-5 relative min-h-[220px] lg:min-h-full bg-gradient-to-br from-emerald-950 via-teal-900 to-sky-950 overflow-hidden">
              {!heroBgBroken ? (
                <img
                  src={frogSetupHero}
                  alt="بطل قفز الضفدع على صخرة النهر نحو الشاطئ الذهبي"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroBgBroken(true)}
                  className="w-full h-full lg:h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-6">
                  <HeroFrogSvg pose="celebrating" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/28 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5 text-right space-y-1.5">
                <p className="text-xs font-bold text-lime-300">
                  المرحلة {toHindi(stageNumber)} · مغامرة عبور النهر
                </p>
                <h1 className="text-2xl sm:text-3xl font-black text-white font-['El_Messiri',serif] leading-tight">
                  قفز الضفدع عبر النهر المسحور
                </h1>
                <p className="text-xs text-slate-200/90 leading-relaxed max-w-sm">
                  ساعد الضفدع البطل في عبور أوراق الزنبق المزهرة والوصول إلى الشاطئ الذهبي قبل أن تغطس الورقة في الماء.
                </p>
              </div>
            </div>

            {/* لوحة الإعدادات المدمجة والنظيفة */}
            <div className="lg:col-span-7 p-4 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center gap-3 pb-3 border-b border-slate-800">
                  <label htmlFor="frog-player-name" className="text-xs font-black text-lime-300 whitespace-nowrap">
                    اسم اللاعب:
                  </label>
                  <input
                    id="frog-player-name"
                    type="text"
                    value={studentName}
                    onChange={e => setStudentName(e.target.value)}
                    placeholder="اكتب اسمك..."
                    className="flex-1 min-w-0 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm font-bold text-white outline-none focus:border-lime-400"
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1.5">
                    <span className="text-xs font-black text-slate-300 block">
                      عدد الخطوات ({toHindi(questionCount)})
                    </span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[8, 10, 12, 15].map(cnt => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => {
                            sounds.playTap();
                            setQuestionCount(cnt);
                          }}
                          className={`py-2 rounded-lg text-xs font-black font-mono tabular-nums cursor-pointer transition-colors ${
                            questionCount === cnt
                              ? 'bg-lime-400 text-slate-950'
                              : 'bg-slate-950 text-slate-300 hover:bg-slate-800 border border-slate-800'
                          }`}
                        >
                          {toHindi(cnt)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-black text-slate-300 block">مهلة طفو الورقة</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { id: 'calm', label: 'هادئ · ١٣ث' },
                        { id: 'medium', label: 'متوسط · ٩ث' },
                        { id: 'fast', label: 'سريع · ٦ث' }
                      ].map(sp => (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() => {
                            sounds.playTap();
                            setRiverPace(sp.id as RiverPace);
                          }}
                          className={`py-2 rounded-lg text-[11px] font-black cursor-pointer transition-colors whitespace-nowrap ${
                            riverPace === sp.id
                              ? 'bg-teal-400 text-slate-950'
                              : 'bg-slate-950 text-slate-300 hover:bg-slate-800 border border-slate-800'
                          }`}
                        >
                          {sp.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={startGame}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-lime-400 to-emerald-400 hover:from-lime-300 hover:to-emerald-300 text-slate-950 font-black text-base shadow-xl flex items-center justify-center gap-2 transition-all active:scale-[0.99] cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>ابدأ عبور النهر نحو الشاطئ</span>
              </button>
            </div>
          </motion.div>
        )}

        {/* مسرح اللعب الكامل */}
        {phase === 'playing' && currentQ && (
          <div className="w-full flex-1 min-h-0 flex flex-col gap-2">
            {/* شريط التقدم والنتائج المدمج بدون فوضى */}
            <div className="bg-slate-900/95 border border-slate-800 rounded-xl px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
                <span className="text-lime-300 font-black">
                  الخطوة {toHindi(currentIndex + 1)} / {toHindi(totalQCount)}
                </span>
                <span className="text-slate-700">·</span>
                <span className="text-amber-300 font-mono font-black flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5" />
                  <span>{toHindi(score)} نقطة</span>
                </span>
                {streak > 1 && (
                  <>
                    <span className="text-slate-700">·</span>
                    <span className="text-orange-400 font-black flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5 fill-current" />
                      <span>×{toHindi(streak)}</span>
                    </span>
                  </>
                )}
              </div>

              {/* حجارة العبور من الصخرة إلى الشاطئ */}
              <div dir="ltr" className="hidden md:flex items-center gap-1.5">
                <span className="text-[10px] font-black text-slate-400 ml-1">البداية</span>
                {questions.map((_, idx) => (
                  <span
                    key={idx}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      idx < currentIndex
                        ? 'w-3 bg-lime-400'
                        : idx === currentIndex
                        ? 'w-5 bg-amber-400'
                        : 'w-2 bg-slate-700'
                    }`}
                  />
                ))}
                <span className="text-[10px] font-black text-amber-300 mr-1">الشاطئ</span>
              </div>

              <div className="flex items-center gap-3 text-xs font-mono font-bold tabular-nums">
                <span className={buoyancyRatio < 0.35 ? 'text-rose-400 font-black animate-pulse' : 'text-cyan-300'}>
                  الطفو {toHindi(Math.ceil(padTimeLeftMs / 1000))} ث
                </span>
                <span className="text-slate-700">·</span>
                <span className="flex items-center gap-1 text-slate-300">
                  <Timer className="w-3.5 h-3.5 text-lime-400" />
                  <span>{toHindi(elapsedSec)} ث</span>
                </span>
              </div>
            </div>

            {/* مسرح النهر المرسوم عالي الدقة */}
            <div
              dir="ltr"
              className="relative w-full flex-1 min-h-[290px] rounded-2xl overflow-hidden border border-teal-400/35 shadow-2xl bg-gradient-to-br from-sky-950 via-teal-800 to-emerald-950 select-none"
            >
              {/* خلفية النهر المرسومة بأسلوب Studio Ghibli */}
              {!riverBgBroken && (
                <img
                  src={frogRiverBg}
                  alt="خلفية النهر الاستوائي الصافي"
                  referrerPolicy="no-referrer"
                  onError={() => setRiverBgBroken(true)}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}

              {/* طبقة تباين ناعمة لإبراز الأوراق والأرقام بوضوح تام */}
              <div className="absolute inset-0 bg-gradient-to-b from-slate-950/28 via-transparent to-teal-950/32 pointer-events-none" />

              {/* لمعة تموجات شمس جارية بانسيابية أفقية على سطح الماء */}
              <motion.div
                animate={{ x: ['-6%', '6%', '-6%'] }}
                transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute inset-0 opacity-22 pointer-events-none bg-[radial-gradient(ellipse_at_28%_42%,rgba(224,242,254,0.45),transparent_36%),radial-gradient(ellipse_at_68%_58%,rgba(186,230,253,0.4),transparent_38%)]"
              />

              {/* أسماك كوي تسبح برفق تحت الماء لإضفاء حياة طبيعية */}
              <motion.div
                animate={{ x: ['-15%', '120%'], y: ['0%', '6%', '-4%', '0%'] }}
                transition={{ duration: 19, repeat: Infinity, ease: 'linear' }}
                className="absolute top-[24%] left-0 pointer-events-none"
              >
                <SwimmingKoiSvg color="#fb923c" spot="#fef3c7" />
              </motion.div>
              <motion.div
                animate={{ x: ['115%', '-20%'], y: ['0%', '-5%', '5%', '0%'] }}
                transition={{ duration: 24, repeat: Infinity, ease: 'linear', delay: 4 }}
                className="absolute bottom-[20%] left-0 scale-x-[-1] pointer-events-none"
              >
                <SwimmingKoiSvg color="#f87171" spot="#ffffff" />
              </motion.div>

              {/* ذرات ضوء ذهبية دقيقة تطفو فوق النهر */}
              {[
                { left: '22%', top: '18%', d: 0 },
                { left: '46%', top: '76%', d: 1.4 },
                { left: '72%', top: '26%', d: 2.2 },
                { left: '34%', top: '62%', d: 0.8 }
              ].map((mote, idx) => (
                <motion.span
                  key={idx}
                  animate={{ y: [0, -14, 0], opacity: [0.25, 0.85, 0.25] }}
                  transition={{ duration: 3.4 + idx * 0.6, repeat: Infinity, delay: mote.d, ease: 'easeInOut' }}
                  style={{ left: mote.left, top: mote.top }}
                  className="absolute w-1.5 h-1.5 rounded-full bg-amber-200 shadow-[0_0_8px_#fef08a] pointer-events-none"
                />
              ))}

              {/* مؤشر طفو الورقة العلوي المدمج داخل الساحة */}
              <div className="absolute top-3 left-4 z-30 bg-slate-950/78 backdrop-blur-md border border-white/15 rounded-lg px-3 py-1.5 flex items-center gap-2.5 pointer-events-none">
                <span dir="rtl" className="text-[11px] font-black text-slate-100">
                  {currentIndex === 0 ? 'ثبات الأوراق' : 'طفو الورقة'}
                </span>
                <div className="w-24 sm:w-32 h-2 bg-slate-800/90 rounded-full overflow-hidden">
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

              {/* الشاطئ الذهبي الاستوائي على الحافة اليمنى */}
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

              {/* صخرة البداية */}
              {perchType === 'rock' && (
                <motion.div
                  key="start-rock"
                  initial={{ x: -30, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  style={{ left: `${perchPos.x}%`, top: `${perchPos.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-15 pointer-events-none flex flex-col items-center"
                >
                  <StartingRockSvg />
                  <span className="-mt-3 px-2.5 py-0.5 rounded-md bg-slate-950/82 border border-white/15 text-[10px] font-black text-slate-100">
                    صخرة البداية
                  </span>
                  {frogPose !== 'jumping' &&
                    frogPose !== 'celebrating' &&
                    !pads.some(p => p.state === 'landed' || p.state === 'sunk') && (
                      <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-30">
                        <HeroFrogSvg pose={frogPose} />
                      </div>
                    )}
                </motion.div>
              )}

              {/* الورقة التي يقف عليها الضفدع حالياً (ثابتة مكانها وتغطس بسلاسة في الماء تحت وزنه) */}
              {perchType === 'pad' && (
                <motion.div
                  key={`perch-pad-${currentIndex}`}
                  initial={{ scale: 0.94, x: 70, opacity: 0.85 }}
                  animate={
                    perchState === 'sunk'
                      ? { scale: 0.72, x: 0, opacity: 0.18 }
                      : { scale: 1, x: 0, opacity: 1 }
                  }
                  transition={{
                    duration: perchState === 'sunk' ? 0.36 : 0.42,
                    ease: 'easeOut'
                  }}
                  style={{ left: `${perchPos.x}%`, top: `${perchPos.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none"
                >
                  <div className="relative flex items-center justify-center">
                    <LilyPadSvg
                      state={perchState === 'sunk' ? 'sunk' : 'landed'}
                      isCurrentPerch
                      buoyancyRatio={buoyancyRatio}
                      variant={currentIndex}
                    />
                    {frogPose !== 'jumping' &&
                      frogPose !== 'celebrating' &&
                      !pads.some(p => p.state === 'landed' || p.state === 'sunk') && (
                        <div
                          style={{
                            transform: `translate(-50%, 0) scale(${(1 - (1 - buoyancyRatio) * 0.12).toFixed(3)})`,
                            transition: 'transform 90ms linear'
                          }}
                          className="absolute -top-8 left-1/2 z-30"
                        >
                          <HeroFrogSvg pose={frogPose} />
                        </div>
                      )}
                  </div>
                </motion.div>
              )}

              {/* خط قفز إرشادي ناعم من الضفدع إلى الأوراق القادمة */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none z-10 opacity-35">
                {pads
                  .filter(p => p.state === 'idle')
                  .map(p => (
                    <line
                      key={p.id}
                      x1={`${perchPos.x + 6}%`}
                      y1={`${perchPos.y}%`}
                      x2={`${p.x - 6}%`}
                      y2={`${p.y}%`}
                      stroke="#ecfccb"
                      strokeWidth="1.8"
                      strokeDasharray="6 8"
                    />
                  ))}
              </svg>

              {/* تموجات المياه المتسعة */}
              <AnimatePresence>
                {ripples.map(r => (
                  <motion.div
                    key={r.id}
                    initial={{ scale: 0.4, opacity: 0.92 }}
                    animate={{ scale: 2.35, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.78, ease: 'easeOut' }}
                    style={{ left: `${r.x}%`, top: `${r.y}%` }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 w-28 h-16 rounded-[100%] border-[2.5px] pointer-events-none z-15 ${
                      r.color === 'lime'
                        ? 'border-lime-300'
                        : r.color === 'rose'
                        ? 'border-rose-400'
                        : 'border-cyan-100'
                    }`}
                  />
                ))}
              </AnimatePresence>

              {/* رذاذ الماء المتطاير عند القفز أو الهبوط أو الغطس */}
              <AnimatePresence>
                {splashes.map(sp => (
                  <div
                    key={sp.id}
                    style={{ left: `${sp.x}%`, top: `${sp.y}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none z-35"
                  >
                    {[
                      { dx: -36, dy: -22 },
                      { dx: -18, dy: -34 },
                      { dx: 0, dy: -38 },
                      { dx: 20, dy: -32 },
                      { dx: 36, dy: -18 },
                      { dx: -26, dy: 12 },
                      { dx: 28, dy: 10 }
                    ].map((vec, i) => (
                      <motion.span
                        key={i}
                        initial={{ x: 0, y: 0, scale: 0.6, opacity: 1 }}
                        animate={{ x: vec.dx, y: vec.dy, scale: 1.1, opacity: 0 }}
                        transition={{ duration: 0.55, ease: 'easeOut' }}
                        className={`absolute w-2.5 h-2.5 rounded-full ${
                          sp.tone === 'gold'
                            ? 'bg-amber-200 shadow-[0_0_8px_#fde047]'
                            : sp.tone === 'rose'
                            ? 'bg-rose-300'
                            : 'bg-cyan-100 shadow-[0_0_6px_#bae6fd]'
                        }`}
                      />
                    ))}
                  </div>
                ))}
              </AnimatePresence>

              {/* أوراق الزنبق الأربع التفاعلية (تطفو بانسيابية مستقلة عبر CSS بدون تقطّع) */}
              {pads.map((pad, i) => {
                const frogLandedHere =
                  frogPose !== 'jumping' &&
                  frogPose !== 'celebrating' &&
                  (pad.state === 'landed' || pad.state === 'sunk');
                const floatDuration = `${(4.1 + (i % 3) * 0.42).toFixed(2)}s`;
                const floatDelay = `-${(i * 1.15).toFixed(2)}s`;

                return (
                  <motion.button
                    key={pad.id}
                    type="button"
                    onClick={() => handleHopToPad(pad)}
                    initial={{ scale: 0.65, opacity: 0 }}
                    animate={
                      pad.state === 'sunk'
                        ? { scale: 0.56, opacity: 0.14 }
                        : pad.state === 'receding'
                        ? { scale: 0.84, opacity: 0 }
                        : pad.state === 'landed'
                        ? { scale: [1, 0.88, 1.04, 1], opacity: 1 }
                        : { scale: 1, opacity: 1 }
                    }
                    transition={{
                      duration: pad.state === 'landed' ? 0.36 : 0.32,
                      ease: 'easeOut'
                    }}
                    style={{ left: `${pad.x}%`, top: `${pad.y}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-lime-300 rounded-full z-20"
                  >
                    <div
                      className={`relative flex items-center justify-center transition-transform duration-150 ${
                        pad.state === 'idle' ? 'animate-lily-float group-hover:scale-105' : ''
                      }`}
                      style={
                        pad.state === 'idle'
                          ? { animationDuration: floatDuration, animationDelay: floatDelay }
                          : undefined
                      }
                    >
                      <LilyPadSvg state={pad.state} buoyancyRatio={buoyancyRatio} variant={i} />

                      {/* الرقم واضح وثابت فوق منتصف الورقة */}
                      <span
                        className={`absolute font-mono font-black tabular-nums text-white drop-shadow-[0_3px_6px_rgba(2,44,34,0.98)] [-webkit-text-stroke:1.4px_rgba(4,47,46,0.9)] ${
                          pad.value >= 1000
                            ? 'text-xl sm:text-2xl'
                            : pad.value >= 100
                            ? 'text-2xl sm:text-3xl'
                            : 'text-3xl sm:text-4xl'
                        }`}
                      >
                        {toHindi(pad.value)}
                      </span>

                      {/* تلميح صغير لرقم الاختصار من لوحة المفاتيح ١–٤ */}
                      {pad.state === 'idle' && (
                        <span className="absolute -top-1 right-3 text-[10px] font-black text-emerald-950 bg-lime-200/95 px-1.5 rounded shadow">
                          {toHindi(i + 1)}
                        </span>
                      )}

                      {frogLandedHere && (
                        <div className="absolute -top-8 left-1/2 -translate-x-1/2 z-30 pointer-events-none">
                          <HeroFrogSvg pose={frogPose} />
                        </div>
                      )}
                    </div>
                  </motion.button>
                );
              })}

              {/* ظل الضفدع المتحرك على سطح الماء أثناء القفز لإحساس الارتفاع */}
              {frogPose === 'jumping' && jumpArc && (
                <motion.div
                  initial={{ left: `${jumpArc.fromX}%`, top: `${jumpArc.fromY + 6}%`, scale: 0.9, opacity: 0.45 }}
                  animate={{
                    left: [
                      `${jumpArc.fromX}%`,
                      `${(jumpArc.fromX + jumpArc.toX) / 2}%`,
                      `${jumpArc.toX}%`
                    ],
                    top: [
                      `${jumpArc.fromY + 6}%`,
                      `${(jumpArc.fromY + jumpArc.toY) / 2 + 8}%`,
                      `${jumpArc.toY + 6}%`
                    ],
                    scale: [0.9, 0.45, 0.9],
                    opacity: [0.45, 0.2, 0.45]
                  }}
                  transition={{ duration: 0.34, ease: 'easeInOut' }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-14 h-5 rounded-full bg-emerald-950/65 blur-[2px] pointer-events-none z-25"
                />
              )}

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
                            `${Math.min(jumpArc.fromY, jumpArc.toY) - 20}%`,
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
                  <HeroFrogSvg pose={frogPose} tiltDeg={jumpArc?.tiltDeg ?? 0} />
                </motion.div>
              )}

              {/* نقاط طائرة عند القفز الصحيح أو الغطس */}
              <AnimatePresence>
                {popups.map(p => (
                  <motion.div
                    key={p.id}
                    initial={{ opacity: 1, scale: 0.6, y: 0 }}
                    animate={{ opacity: 0, scale: 1.35, y: -38 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.7 }}
                    style={{ left: `${p.x}%`, top: `${p.y}%` }}
                    className={`absolute -translate-x-1/2 pointer-events-none z-40 px-3 py-1 rounded-lg font-mono font-black text-base shadow-xl border ${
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
                    className={`absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-lg text-xs font-black border shadow-xl flex items-center gap-1.5 z-40 whitespace-nowrap ${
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

            {/* شريط المسألة المستهدفة أسفل النهر */}
            <div className="bg-slate-900 border border-lime-500/35 rounded-xl py-2 px-5 text-center shadow-xl flex flex-wrap items-center justify-center gap-4 shrink-0">
              <span className="text-xs sm:text-sm font-bold text-slate-300">
                {isFinalQuestion
                  ? 'السؤال الأخير للوصول إلى الشاطئ — اختر الورقة الصحيحة:'
                  : 'اقفز نحو الورقة التي تحمل ناتج:'}
              </span>
              <div
                dir="ltr"
                className="text-2xl sm:text-4xl font-black font-mono tabular-nums text-white tracking-wider flex items-center justify-center gap-3"
              >
                <span>{toHindi(currentQ.a)}</span>
                <span className="text-lime-400">{currentQ.op}</span>
                <span>{toHindi(currentQ.b)}</span>
                <span className="text-slate-500">=</span>
                <span className="text-amber-300">؟</span>
              </div>
            </div>
          </div>
        )}

        {/* شاشة الفوز والوصول إلى الشاطئ */}
        {phase === 'finished' && (
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-2xl bg-slate-900 border border-slate-800 p-6 sm:p-7 rounded-2xl shadow-2xl space-y-5 text-center"
          >
            <div className="flex justify-center -mb-2">
              <HeroFrogSvg pose="celebrating" />
            </div>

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
                  ? `عبور أسطوري إلى الشاطئ يا ${studentName}!`
                  : accuracy >= 60
                  ? `وصل الضفدع إلى الشاطئ بنجاح يا ${studentName}!`
                  : `وصلت إلى الشاطئ بعد تحدٍّ كبير يا ${studentName}!`}
              </h2>
              <p className="text-xs text-slate-400 font-bold mt-1">
                {accuracy >= 60
                  ? 'قفزات دقيقة ومتوازنة عبر النهر المسحور حتى الضفة الذهبية'
                  : 'أعد المحاولة بسرعة أكبر لتفادي غطس أوراق الزنبق'}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center font-mono tabular-nums">
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <span className="text-xs text-slate-400 font-sans block">النقاط</span>
                <span className="text-2xl font-black text-amber-400">{toHindi(score)}</span>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <span className="text-xs text-slate-400 font-sans block">الدقة</span>
                <span className="text-2xl font-black text-emerald-400">{toHindi(accuracy)}٪</span>
              </div>
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                <span className="text-xs text-slate-400 font-sans block">الصحيحة / الخطأ</span>
                <span className="text-lg font-black text-white">
                  {toHindi(correctCount)} / {toHindi(wrongCount)}
                </span>
              </div>
            </div>

            {mistakes.length > 0 && (
              <div className="bg-slate-950 border border-rose-500/30 rounded-xl p-3.5 text-right space-y-2">
                <span className="text-xs font-black text-rose-300 flex items-center gap-1.5">
                  <Award className="w-4 h-4" />
                  <span>مسائل للمراجعة السريعة</span>
                </span>
                <div className="flex flex-wrap gap-2 text-xs font-mono font-bold">
                  {mistakes.slice(0, 8).map((m, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/25"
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
                className="flex-1 min-w-[160px] py-3 rounded-xl bg-gradient-to-r from-lime-400 to-emerald-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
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
                  className="px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm cursor-pointer"
                >
                  المرحلة التالية
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  clearAllTimeouts();
                  onBack();
                }}
                className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-sm cursor-pointer"
              >
                {backLabel}
              </button>
            </div>
          </motion.div>
        )}
      </main>

      <footer className="py-1.5 text-center border-t border-slate-900 bg-slate-950/70 shrink-0">
        <span className="text-[11px] text-slate-400 font-bold">
          <span className="text-amber-400 font-black">مدارس رياض الإبداع</span>
          <span className="mx-2 text-slate-700">·</span>
          <span>أ/ أسامة إبراهيم</span>
        </span>
      </footer>
    </div>
  );
};
