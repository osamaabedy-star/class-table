/**
 * المرحلة ٩: لعبة عزوز للقفز على الحواجز
 * يجري عزوز على مضمار السباق وعند اقترابه من كل حاجز تظهر مسألة رياضية:
 * - إذا أجابها الطالب بشكل صحيح يقفز عزوز برشاقة فوق الحاجز ويكمل الجري.
 * - إذا أخطأ أو انتهى الوقت يتعثر عزوز ويقع على الحاجز، ثم ينهض ويكمل نحو الحاجز الذي بعده حتى خط النهاية!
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

interface AzzouzJumpGameProps {
  onBack: () => void;
  backLabel?: string;
  stageNumber?: number;
  initialTrack?: MathTrack;
  onStageComplete?: (stars: number) => void;
  onNextStage?: () => void;
}

type RunnerPace = 'relaxed' | 'medium' | 'fast' | 'untimed';
type RunnerPhase =
  | 'running'
  | 'question'
  | 'jumping'
  | 'falling'
  | 'finish_sprint'
  | 'celebrate';
type AzzouzPose = 'running' | 'ready' | 'jumping' | 'falling' | 'standing_up' | 'celebrating';

interface HurdleNode {
  index: number;
  worldX: number;
  status: 'pending' | 'cleared' | 'knocked';
  question: GeneratedMathQuestion;
}

interface DustPuff {
  id: string;
  worldX: number;
  yOffset: number;
  tone: 'dust' | 'gold' | 'rose';
}

interface MistakeLog {
  question: string;
  correctAnswer: number;
}

const PACE_SECONDS: Record<RunnerPace, number> = {
  relaxed: 12,
  medium: 8,
  fast: 5,
  untimed: 0
};

const START_GAP = 320;
const HURDLE_SPACING = 340;
const APPROACH_OFFSET = 98;
const RUN_SPEED_PX = 250; // px/sec between hurdles
const JUMP_DURATION_MS = 740;
const FALL_DURATION_MS = 1480;
const FINISH_RUN_EXTRA = 240;

const playJumpWhooshSound = (enabled: boolean) => {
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
    osc.frequency.exponentialRampToValueAtTime(720, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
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

const playStumbleThudSound = (enabled: boolean) => {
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
    osc.frequency.setValueAtTime(165, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(52, ctx.currentTime + 0.22);
    gain.gain.setValueAtTime(0.16, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
    setTimeout(() => ctx.close().catch(() => {}), 300);
  } catch {
    // ignore audio failure
  }
};

// رسمة الحاجز الرياضي (سليم أو متساقط عند لحظة الاصطدام)
const HurdleSvg: React.FC<{
  index: number;
  status: 'pending' | 'cleared' | 'knocked';
}> = ({ index, status }) => {
  const isKnocked = status === 'knocked';
  const isCleared = status === 'cleared';

  return (
    <div
      className="relative flex flex-col items-center select-none pointer-events-none"
      style={{
        transformOrigin: '60% 93%',
        transform: isKnocked
          ? 'translateX(30px) translateY(5px) rotate(82deg)'
          : 'rotate(0deg)',
        transition: isKnocked
          ? 'transform 320ms cubic-bezier(0.32, 0.05, 0.28, 1.24)'
          : 'transform 200ms ease-out'
      }}
    >
      {isCleared && (
        <div className="mb-1 text-emerald-400 drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]">
          <CheckCircle2 className="w-5 h-5 fill-emerald-950/90" />
        </div>
      )}
      <svg width="64" height="78" viewBox="0 0 64 78" fill="none" className="drop-shadow-[0_6px_8px_rgba(0,0,0,0.45)]">
        {/* القاعدة السفلية للحاجز على المضمار */}
        <path d="M12 72 L54 72 L50 67 L16 67 Z" fill="#334155" stroke="#0f172a" strokeWidth="1.8" />
        {/* الأعمدة المعدنية */}
        <rect x="24" y="20" width="6" height="48" rx="2" fill="#cbd5e1" stroke="#1e293b" strokeWidth="1.5" />
        <rect x="35" y="24" width="5" height="44" rx="2" fill="#94a3b8" stroke="#1e293b" strokeWidth="1.5" />
        {/* العارضة المخططة بالأحمر والأبيض */}
        <rect x="6" y="10" width="52" height="14" rx="3" fill="#ffffff" stroke="#0f172a" strokeWidth="2" />
        <path d="M12 11 H22 L18 23 H8 Z" fill="#ef4444" />
        <path d="M30 11 H40 L36 23 H26 Z" fill="#ef4444" />
        <path d="M47 11 H57 V23 H43 Z" fill="#ef4444" />
        {/* لوحة رقم الحاجز */}
        <rect x="20" y="38" width="22" height="16" rx="4" fill="#0f172a" stroke="#f59e0b" strokeWidth="1.5" />
        <text
          x="31"
          y="50"
          textAnchor="middle"
          fill="#fbbf24"
          fontSize="11"
          fontWeight="900"
          fontFamily="Tajawal, sans-serif"
        >
          {toHindi(index + 1)}
        </text>
      </svg>
    </div>
  );
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function smoothStep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

interface JointPose {
  bodyTilt: number;
  offsetY: number;
  frontHip: number;
  frontKnee: number;
  backHip: number;
  backKnee: number;
  frontShoulder: number;
  frontElbow: number;
  backShoulder: number;
  backElbow: number;
  headPitch: number;
}

function computeJointPose(
  pose: AzzouzPose,
  stridePhase: number,
  jumpProgress: number,
  fallProgress: number
): JointPose {
  const s = Math.sin(stridePhase);
  const c = Math.cos(stridePhase);

  // وضعية الركض الطبيعي بمفاصل ركبة ومرفق حقيقية
  const runFrontHip = s * 36 - 8;
  const runFrontKnee = Math.max(8, -s * 42 + 24);
  const runBackHip = -s * 36 - 8;
  const runBackKnee = Math.max(8, s * 42 + 24);

  if (pose === 'running') {
    return {
      bodyTilt: 12,
      offsetY: -Math.abs(c) * 3.5,
      frontHip: runFrontHip,
      frontKnee: runFrontKnee,
      backHip: runBackHip,
      backKnee: runBackKnee,
      frontShoulder: -s * 34 - 4,
      frontElbow: -58,
      backShoulder: s * 34 - 4,
      backElbow: -54,
      headPitch: -4
    };
  }

  if (pose === 'ready') {
    const jog = Math.sin(stridePhase * 0.75);
    return {
      bodyTilt: 11,
      offsetY: Math.sin(stridePhase * 1.5) * 1.8,
      frontHip: jog * 18 - 10,
      frontKnee: Math.max(12, -jog * 22 + 24),
      backHip: -jog * 18 - 10,
      backKnee: Math.max(12, jog * 22 + 24),
      frontShoulder: -jog * 20 - 8,
      frontElbow: -65,
      backShoulder: jog * 20 - 8,
      backElbow: -65,
      headPitch: -3
    };
  }

  if (pose === 'jumping') {
    // قفز احترافي متدرج: انطلاق → تمديد الساق فوق الحاجز → هبوط مرن
    if (jumpProgress < 0.25) {
      const k = smoothStep(jumpProgress / 0.25);
      return {
        bodyTilt: lerp(12, 24, k),
        offsetY: 0,
        frontHip: lerp(-25, -74, k),
        frontKnee: lerp(45, 22, k),
        backHip: lerp(25, 34, k),
        backKnee: lerp(15, 72, k),
        frontShoulder: lerp(-20, -68, k),
        frontElbow: -42,
        backShoulder: lerp(20, 44, k),
        backElbow: -48,
        headPitch: -10
      };
    } else if (jumpProgress < 0.72) {
      const k = smoothStep((jumpProgress - 0.25) / 0.47);
      return {
        bodyTilt: lerp(24, 20, k),
        offsetY: 0,
        frontHip: lerp(-74, -56, k),
        frontKnee: lerp(22, 18, k),
        backHip: lerp(34, 28, k),
        backKnee: lerp(72, 62, k),
        frontShoulder: lerp(-68, -42, k),
        frontElbow: lerp(-42, -55, k),
        backShoulder: lerp(44, 30, k),
        backElbow: -50,
        headPitch: -10
      };
    } else {
      const k = smoothStep((jumpProgress - 0.72) / 0.28);
      return {
        bodyTilt: lerp(20, 12, k),
        offsetY: lerp(0, 3, Math.sin(k * Math.PI)),
        frontHip: lerp(-56, -16, k),
        frontKnee: lerp(18, 34, k),
        backHip: lerp(28, 12, k),
        backKnee: lerp(62, 28, k),
        frontShoulder: lerp(-42, -16, k),
        frontElbow: -58,
        backShoulder: lerp(30, 16, k),
        backElbow: -55,
        headPitch: -5
      };
    }
  }

  if (pose === 'falling' || pose === 'standing_up') {
    const t = fallProgress;

    // ١) الاندفاع نحو الحاجز ولحظة اصطدام الساق بالعارضة (0.00 -> 0.16)
    if (t < 0.16) {
      const k = smoothStep(t / 0.16);
      return {
        bodyTilt: lerp(11, 22, k),
        offsetY: lerp(0, -3, Math.sin(k * Math.PI)),
        frontHip: lerp(-12, -38, k),
        frontKnee: lerp(22, 48, k),
        backHip: lerp(14, 28, k),
        backKnee: lerp(20, 34, k),
        frontShoulder: lerp(-15, -45, k),
        frontElbow: -52,
        backShoulder: lerp(15, 36, k),
        backElbow: -42,
        headPitch: lerp(-3, 8, k)
      };
    }

    // ٢) اختلال التوازن والاندفاع للأمام نحو المضمار (0.16 -> 0.44)
    if (t < 0.44) {
      const raw = (t - 0.16) / 0.28;
      const accel = raw * raw; // تسارع الجاذبية أثناء السقوط
      return {
        bodyTilt: lerp(22, 83, accel),
        offsetY: lerp(0, 23, accel),
        frontHip: lerp(-38, 6, smoothStep(raw)),
        frontKnee: lerp(48, 32, smoothStep(raw)),
        backHip: lerp(28, 14, smoothStep(raw)),
        backKnee: lerp(34, 46, smoothStep(raw)),
        frontShoulder: lerp(-45, -24, smoothStep(raw)),
        frontElbow: lerp(-52, -38, smoothStep(raw)),
        backShoulder: lerp(36, -12, smoothStep(raw)),
        backElbow: lerp(-42, -48, smoothStep(raw)),
        headPitch: lerp(8, -22, smoothStep(raw))
      };
    }

    // ٣) الاستقرار والانزلاق القصير على المضمار بعد السقوط (0.44 -> 0.62)
    if (t < 0.62) {
      const k = smoothStep((t - 0.44) / 0.18);
      return {
        bodyTilt: lerp(83, 85, k),
        offsetY: lerp(23, 25, Math.sin(k * Math.PI * 0.5)),
        frontHip: lerp(6, 12, k),
        frontKnee: lerp(32, 42, k),
        backHip: lerp(14, 4, k),
        backKnee: lerp(46, 22, k),
        frontShoulder: lerp(-24, -14, k),
        frontElbow: lerp(-38, -56, k),
        backShoulder: lerp(-12, -4, k),
        backElbow: lerp(-48, -62, k),
        headPitch: lerp(-22, -32, k)
      };
    }

    // ٤) الدفع باليدين والارتكاز على الركبة للنهوض (0.62 -> 0.84)
    if (t < 0.84) {
      const k = smoothStep((t - 0.62) / 0.22);
      return {
        bodyTilt: lerp(85, 34, k),
        offsetY: lerp(25, 8, k),
        frontHip: lerp(12, -56, k),
        frontKnee: lerp(42, 76, k),
        backHip: lerp(4, 24, k),
        backKnee: lerp(22, 34, k),
        frontShoulder: lerp(-14, 18, Math.sin(k * Math.PI)),
        frontElbow: lerp(-56, -24, k),
        backShoulder: lerp(-4, 24, Math.sin(k * Math.PI)),
        backElbow: lerp(-62, -30, k),
        headPitch: lerp(-32, -16, k)
      };
    }

    // ٥) الاعتدال والانطلاق من جديد بسلاسة نحو الحاجز التالي (0.84 -> 1.00)
    const k = smoothStep((t - 0.84) / 0.16);
    return {
      bodyTilt: lerp(34, 12, k),
      offsetY: lerp(8, 0, k),
      frontHip: lerp(-56, -18, k),
      frontKnee: lerp(76, 28, k),
      backHip: lerp(24, 14, k),
      backKnee: lerp(34, 24, k),
      frontShoulder: lerp(-10, -24, k),
      frontElbow: lerp(-24, -56, k),
      backShoulder: lerp(10, 22, k),
      backElbow: lerp(-30, -54, k),
      headPitch: lerp(-16, -4, k)
    };
  }

  // احتفال الفوز عند خط النهاية
  return {
    bodyTilt: 0,
    offsetY: -Math.abs(Math.sin(stridePhase * 0.7)) * 6,
    frontHip: -8,
    frontKnee: 16,
    backHip: 8,
    backKnee: 16,
    frontShoulder: -145 + Math.sin(stridePhase) * 10,
    frontElbow: -18,
    backShoulder: -135 - Math.sin(stridePhase) * 10,
    backElbow: -18,
    headPitch: -8
  };
}

// شخصية عزوز الرياضية بمفاصل كاملة (ركض، تأهب، قفز رشيق، سقوط واقعي ونهوض، احتفال)
const AzzouzRunnerSvg: React.FC<{
  pose: AzzouzPose;
  stridePhase: number;
  jumpProgress: number;
  fallProgress: number;
}> = ({ pose, stridePhase, jumpProgress, fallProgress }) => {
  const j = computeJointPose(pose, stridePhase, jumpProgress, fallProgress);
  const showDizzy =
    pose === 'falling' && fallProgress >= 0.42 && fallProgress <= 0.74;
  const showFlattenedFace =
    pose === 'falling' && fallProgress >= 0.32 && fallProgress <= 0.68;

  return (
    <div
      className="relative select-none pointer-events-none"
      style={{
        transform: `translateY(${j.offsetY}px)`
      }}
    >
      {/* نجوم دوار لطيفة تتحرك بسلاسة فقط لحظة السقوط على المضمار */}
      {showDizzy && (
        <div
          className="absolute -top-2 right-1 flex items-center gap-1"
          style={{
            transform: `rotate(${Math.sin(fallProgress * 28) * 14}deg)`
          }}
        >
          <Star className="w-4 h-4 text-amber-300 fill-amber-300 drop-shadow" />
          <Star className="w-3 h-3 text-yellow-200 fill-yellow-200 drop-shadow" />
        </div>
      )}

      <svg
        width="96"
        height="104"
        viewBox="0 0 96 104"
        fill="none"
        className="drop-shadow-[0_6px_8px_rgba(0,0,0,0.4)] overflow-visible"
      >
        <g transform={`rotate(${j.bodyTilt} 48 64)`}>
          {/* الذراع الخلفية (العضد + المرفق + الساعد) */}
          <g transform={`translate(45, 42) rotate(${j.backShoulder})`}>
            <rect x="-3.5" y="-1" width="7" height="12" rx="3.5" fill="#0369a1" stroke="#0f172a" strokeWidth="1.5" />
            <g transform={`translate(0, 10) rotate(${j.backElbow})`}>
              <rect x="-3" y="0" width="6" height="11" rx="3" fill="#e6b187" stroke="#0f172a" strokeWidth="1.5" />
              <circle cx="0" cy="11.5" r="3.6" fill="#e6b187" stroke="#0f172a" strokeWidth="1.4" />
            </g>
          </g>

          {/* الساق الخلفية (الفخذ + الركبة + الساق + الحذاء) */}
          <g transform={`translate(44, 65) rotate(${j.backHip})`}>
            <rect x="-4.5" y="-1" width="9" height="13" rx="4" fill="#1d4ed8" stroke="#0f172a" strokeWidth="1.5" />
            <g transform={`translate(0, 11) rotate(${j.backKnee})`}>
              <rect x="-4" y="0" width="8" height="12" rx="3.5" fill="#eab38c" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="-4" y="8" width="8" height="5" rx="1.8" fill="#ffffff" stroke="#0f172a" strokeWidth="1.3" />
              <path d="M-4.5 12 H10 C12 12 13 17 8.5 17.5 H-4.5 Z" fill="#ea580c" stroke="#0f172a" strokeWidth="1.5" />
            </g>
          </g>

          {/* الساق الأمامية (الفخذ + الركبة + الساق + الحذاء) */}
          <g transform={`translate(50, 65) rotate(${j.frontHip})`}>
            <rect x="-4.5" y="-1" width="9.5" height="13" rx="4" fill="#1e40af" stroke="#0f172a" strokeWidth="1.5" />
            <g transform={`translate(0, 11) rotate(${j.frontKnee})`}>
              <rect x="-4.2" y="0" width="8.4" height="12.5" rx="3.8" fill="#fed7aa" stroke="#0f172a" strokeWidth="1.5" />
              <rect x="-4.2" y="8.5" width="8.4" height="5" rx="1.8" fill="#ffffff" stroke="#0f172a" strokeWidth="1.3" />
              <path d="M-4.5 12.5 H11 C13 12.5 14 17.5 9.5 18 H-4.5 Z" fill="#f97316" stroke="#0f172a" strokeWidth="1.5" />
            </g>
          </g>

          {/* الشورت الرياضي */}
          <path d="M36 58 H58 L59.5 68 H49 L47 64 L45 68 H35.5 Z" fill="#1e3a8a" stroke="#0f172a" strokeWidth="1.7" />
          <line x1="55.5" y1="59" x2="57" y2="67" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" />

          {/* القميص الرياضي الأزرق والذهبي لعزوز */}
          <path
            d="M36 37 C36 34 58 34 58 37 L59 59 H36 Z"
            fill="url(#azzouzJersey)"
            stroke="#0f172a"
            strokeWidth="1.7"
          />
          <path d="M41 36 L47 41 L53 36" stroke="#fbbf24" strokeWidth="2" strokeLinecap="round" fill="none" />
          <text
            x="47.5"
            y="53"
            textAnchor="middle"
            fill="#fef08a"
            fontSize="10"
            fontWeight="900"
            fontFamily="monospace"
          >
            1
          </text>

          {/* الرأس والوجه مع إمالة طبيعية للرأس */}
          <g transform={`translate(48, 34) rotate(${j.headPitch}) translate(-48, -35)`}>
            {/* الشعر */}
            <path
              d="M34 22 C33 11 43 6 54 9 C61 11 64 17 61 23 L57 18 L48 17 L38 22 Z"
              fill="#1e293b"
              stroke="#0f172a"
              strokeWidth="1.6"
            />
            {/* عصبة الرأس الرياضية المتطايرة */}
            <path d="M35 19 Q48 16 61 19" stroke="#38bdf8" strokeWidth="4.5" strokeLinecap="round" />
            <path
              d={pose === 'running' || pose === 'jumping' ? 'M35 19 Q22 15 17 20' : 'M35 19 Q25 22 21 25'}
              stroke="#0284c7"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            {/* الوجه */}
            <circle cx="48" cy="25" r="11" fill="#fed7aa" stroke="#0f172a" strokeWidth="1.7" />
            {showFlattenedFace ? (
              <>
                <path d="M49 21 L54 24 L49 26" stroke="#0f172a" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M48 30 Q52 28 55 30" stroke="#7c2d12" strokeWidth="1.7" strokeLinecap="round" fill="none" />
              </>
            ) : (
              <>
                <circle cx="53" cy="23.5" r="1.9" fill="#0f172a" />
                <circle cx="53.6" cy="22.8" r="0.65" fill="#ffffff" />
                <circle cx="46" cy="23.5" r="1.6" fill="#0f172a" />
                <path
                  d={pose === 'jumping' || pose === 'celebrating' ? 'M47 29 Q52 33 56 28' : 'M48 29 Q52 31.5 55 29'}
                  stroke="#7c2d12"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  fill="none"
                />
              </>
            )}
          </g>

          {/* الذراع الأمامية (العضد + المرفق + الساعد) */}
          <g transform={`translate(50, 41) rotate(${j.frontShoulder})`}>
            <rect x="-3.5" y="-1" width="7.2" height="12.5" rx="3.6" fill="#38bdf8" stroke="#0f172a" strokeWidth="1.5" />
            <g transform={`translate(0, 10.5) rotate(${j.frontElbow})`}>
              <rect x="-3.2" y="0" width="6.4" height="11" rx="3.2" fill="#fed7aa" stroke="#0f172a" strokeWidth="1.5" />
              <circle cx="0" cy="11.5" r="3.8" fill="#fed7aa" stroke="#0f172a" strokeWidth="1.4" />
            </g>
          </g>
        </g>

        <defs>
          <linearGradient id="azzouzJersey" x1="36" y1="35" x2="59" y2="59" gradientUnits="userSpaceOnUse">
            <stop stopColor="#0284c7" />
            <stop offset="1" stopColor="#2563eb" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
};

export const AzzouzJumpGame: React.FC<AzzouzJumpGameProps> = ({
  onBack,
  backLabel = 'الألعاب',
  stageNumber = 9,
  initialTrack = 'mul_div',
  onStageComplete,
  onNextStage
}) => {
  const [status, setStatus] = useState<'setup' | 'playing' | 'finished'>('setup');

  // إعدادات المسائل والسرعة
  const [mathTrack, setMathTrack] = useState<MathTrack>(initialTrack);
  const [mulDivOp, setMulDivOp] = useState<MulDivOpMode>('multi');
  const [selectedTables, setSelectedTables] = useState<number[]>([2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const [addSubConfig, setAddSubConfig] = useState<AddSubConfig>(DEFAULT_ADD_SUB_CONFIG);
  const [hurdlesCount, setHurdlesCount] = useState<number>(10);
  const [pace, setPace] = useState<RunnerPace>('medium');

  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  useEffect(() => {
    setMathTrack(initialTrack);
  }, [initialTrack]);

  useEffect(() => {
    sounds.enabled = soundEnabled;
  }, [soundEnabled]);

  // حالة اللعب الحية
  const [hurdles, setHurdles] = useState<HurdleNode[]>([]);
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [phase, setPhase] = useState<RunnerPhase>('running');
  const [runnerX, setRunnerX] = useState<number>(80);
  const [jumpY, setJumpY] = useState<number>(0);
  const [stridePhase, setStridePhase] = useState<number>(0);
  const [jumpProgress, setJumpProgress] = useState<number>(0);
  const [fallProgress, setFallProgress] = useState<number>(0);
  const [trackShake, setTrackShake] = useState<boolean>(false);
  const [dustPuffs, setDustPuffs] = useState<DustPuff[]>([]);
  const [actionBanner, setActionBanner] = useState<{
    type: 'jump' | 'fall';
    text: string;
  } | null>(null);

  // العداد الزمني لكل حاجز والنتيجة
  const [timeLeftMs, setTimeLeftMs] = useState<number>(8000);
  const [score, setScore] = useState<number>(0);
  const [clearedCount, setClearedCount] = useState<number>(0);
  const [fallenCount, setFallenCount] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [mistakes, setMistakes] = useState<MistakeLog[]>([]);
  const [lockedChoice, setLockedChoice] = useState<number | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);

  // مراجع متزامنة لحلقة الحركة بدون تأخير React state
  const phaseRef = useRef<RunnerPhase>('running');
  const runnerXRef = useRef<number>(80);
  const currentIdxRef = useRef<number>(0);
  const hurdlesRef = useRef<HurdleNode[]>([]);
  const phaseTimerRef = useRef<number>(0);
  const jumpStartXRef = useRef<number>(0);
  const jumpTargetXRef = useRef<number>(0);
  const fallStartXRef = useRef<number>(0);
  const fallImpactXRef = useRef<number>(0);
  const fallTargetXRef = useRef<number>(0);
  const impactTriggeredRef = useRef<boolean>(false);
  const landDustTriggeredRef = useRef<boolean>(false);
  const questionLimitMsRef = useRef<number>(8000);
  const questionElapsedRef = useRef<number>(0);
  const lastDustXRef = useRef<number>(0);

  const pushDust = useCallback((worldX: number, tone: DustPuff['tone'], yOffset = 0) => {
    const id = `${Date.now()}-${Math.random()}`;
    setDustPuffs(prev => [...prev.slice(-10), { id, worldX, yOffset, tone }]);
    setTimeout(() => {
      setDustPuffs(prev => prev.filter(p => p.id !== id));
    }, 520);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  const finishRace = useCallback(
    (finalCleared: number, total: number) => {
      phaseRef.current = 'celebrate';
      setPhase('celebrate');
      sounds.playFanfare();
      confetti({ particleCount: 110, spread: 75, origin: { y: 0.6 } });

      const ratio = total > 0 ? finalCleared / total : 0;
      const earnedStars = ratio >= 0.85 ? 3 : ratio >= 0.55 ? 2 : 1;
      onStageComplete?.(earnedStars);

      setTimeout(() => {
        setStatus('finished');
      }, 900);
    },
    [onStageComplete]
  );

  // بدء الجولة
  const startGame = () => {
    sounds.playTap();
    const questions: GeneratedMathQuestion[] =
      mathTrack === 'mul_div'
        ? generateMulDivQuestions(selectedTables, mulDivOp, hurdlesCount, 4)
        : generateAddSubQuestions(addSubConfig, hurdlesCount, 4);

    const builtHurdles: HurdleNode[] = questions.map((q, idx) => ({
      index: idx,
      worldX: START_GAP + idx * HURDLE_SPACING,
      status: 'pending',
      question: q
    }));

    hurdlesRef.current = builtHurdles;
    currentIdxRef.current = 0;
    runnerXRef.current = 70;
    phaseRef.current = 'running';
    phaseTimerRef.current = 0;
    questionLimitMsRef.current = PACE_SECONDS[pace] * 1000;
    questionElapsedRef.current = 0;
    lastDustXRef.current = 70;

    setHurdles(builtHurdles);
    setCurrentIdx(0);
    setRunnerX(70);
    setJumpY(0);
    setJumpProgress(0);
    setFallProgress(0);
    setTrackShake(false);
    setPhase('running');
    setDustPuffs([]);
    setActionBanner(null);
    setTimeLeftMs(PACE_SECONDS[pace] * 1000);
    setScore(0);
    setClearedCount(0);
    setFallenCount(0);
    setStreak(0);
    setBestStreak(0);
    setMistakes([]);
    setLockedChoice(null);
    setStatus('playing');
  };

  // تفعيل السقوط الواقعي: يركض عزوز حتى يصطدم بالحاجز فيسقط الحاجز ثم يقع وينهض
  const triggerFallSequence = useCallback(
    (selectedOpt: number | null) => {
      if (phaseRef.current !== 'question') return;
      const idx = currentIdxRef.current;
      const hurdle = hurdlesRef.current[idx];
      if (!hurdle) return;

      setLockedChoice(selectedOpt);
      sounds.playWrong();

      setFallenCount(c => c + 1);
      setStreak(0);
      setMistakes(prev => [
        ...prev,
        { question: hurdle.question.text, correctAnswer: hurdle.question.answer }
      ]);

      setActionBanner({
        type: 'fall',
        text:
          selectedOpt === null
            ? `تأخر عزوز وتعثّر! الصحيح: ${toHindi(hurdle.question.answer)}`
            : `تعثّر عزوز! الصحيح: ${toHindi(hurdle.question.answer)}`
      });

      fallStartXRef.current = runnerXRef.current;
      fallImpactXRef.current = hurdle.worldX - 10;
      fallTargetXRef.current = hurdle.worldX + 106;
      impactTriggeredRef.current = false;
      landDustTriggeredRef.current = false;
      phaseTimerRef.current = 0;
      phaseRef.current = 'falling';
      setPhase('falling');
      setFallProgress(0);
    },
    []
  );

  // الإجابة على مسألة الحاجز
  const handleSelectAnswer = useCallback(
    (option: number) => {
      if (phaseRef.current !== 'question') return;
      const idx = currentIdxRef.current;
      const hurdle = hurdlesRef.current[idx];
      if (!hurdle) return;

      if (option === hurdle.question.answer) {
        setLockedChoice(option);
        playJumpWhooshSound(soundEnabled);
        sounds.playCorrect();

        const nextHurdles = hurdlesRef.current.map((h, i) =>
          i === idx ? { ...h, status: 'cleared' as const } : h
        );
        hurdlesRef.current = nextHurdles;
        setHurdles(nextHurdles);

        const nextStreak = streak + 1;
        const gained = 10 + Math.min(nextStreak, 5) * 2;
        setScore(s => s + gained);
        setClearedCount(c => c + 1);
        setStreak(nextStreak);
        setBestStreak(b => Math.max(b, nextStreak));

        setActionBanner({
          type: 'jump',
          text: nextStreak >= 3 ? `قفزة بطل! +${toHindi(gained)} (سلسلة ${toHindi(nextStreak)})` : `قفزة رائعة! +${toHindi(gained)}`
        });
        pushDust(runnerXRef.current, 'gold', 2);

        jumpStartXRef.current = runnerXRef.current;
        jumpTargetXRef.current = hurdle.worldX + 115;
        phaseTimerRef.current = 0;
        phaseRef.current = 'jumping';
        setJumpProgress(0);
        setPhase('jumping');
      } else {
        triggerFallSequence(option);
      }
    },
    [soundEnabled, streak, pushDust, triggerFallSequence]
  );

  // اختصار لوحة المفاتيح ١–٤ أثناء سؤال الحاجز
  useEffect(() => {
    if (status !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (phaseRef.current !== 'question') return;
      const idx = currentIdxRef.current;
      const hurdle = hurdlesRef.current[idx];
      if (!hurdle) return;
      const keyNum = parseInt(e.key, 10);
      if (keyNum >= 1 && keyNum <= 4 && hurdle.question.options[keyNum - 1] !== undefined) {
        handleSelectAnswer(hurdle.question.options[keyNum - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [status, handleSelectAnswer]);

  // حلقة الحركة الفيزيائية المستمرة (الجري ← الاقتراب ← القفز أو السقوط والنهوض ← الحاجز التالي)
  useEffect(() => {
    if (status !== 'playing') return;
    let rafId = 0;
    let lastTime = performance.now();

    const finishLineX = START_GAP + hurdlesCount * HURDLE_SPACING - 95;

    const tick = (now: number) => {
      const dtSec = Math.min(0.05, (now - lastTime) / 1000);
      const dtMs = dtSec * 1000;
      lastTime = now;

      const curPhase = phaseRef.current;
      const idx = currentIdxRef.current;
      const currentHurdle = hurdlesRef.current[idx];

      if (curPhase === 'running') {
        const nextX = runnerXRef.current + RUN_SPEED_PX * dtSec;
        runnerXRef.current = nextX;
        setRunnerX(nextX);
        setStridePhase(s => s + dtSec * 16);

        if (nextX - lastDustXRef.current > 75) {
          lastDustXRef.current = nextX;
          pushDust(nextX - 18, 'dust', 0);
        }

        if (currentHurdle) {
          const triggerX = currentHurdle.worldX - APPROACH_OFFSET;
          if (nextX >= triggerX) {
            runnerXRef.current = triggerX;
            setRunnerX(triggerX);
            phaseRef.current = 'question';
            setPhase('question');
            setLockedChoice(null);
            setActionBanner(null);
            questionElapsedRef.current = 0;
            setTimeLeftMs(questionLimitMsRef.current);
          }
        } else if (nextX >= finishLineX) {
          phaseRef.current = 'finish_sprint';
          setPhase('finish_sprint');
          phaseTimerRef.current = 0;
        }
      } else if (curPhase === 'question') {
        setStridePhase(s => s + dtSec * 6.5);
        if (questionLimitMsRef.current > 0) {
          questionElapsedRef.current += dtMs;
          const remaining = Math.max(0, questionLimitMsRef.current - questionElapsedRef.current);
          setTimeLeftMs(remaining);
          if (remaining <= 0) {
            triggerFallSequence(null);
          }
        }
      } else if (curPhase === 'jumping') {
        phaseTimerRef.current += dtMs;
        const t = Math.min(1, phaseTimerRef.current / JUMP_DURATION_MS);
        const posX =
          jumpStartXRef.current + (jumpTargetXRef.current - jumpStartXRef.current) * t;
        const arcY = Math.sin(t * Math.PI) * 98;

        runnerXRef.current = posX;
        setRunnerX(posX);
        setJumpY(arcY);
        setJumpProgress(t);
        setStridePhase(s => s + dtSec * 5);

        if (t >= 1) {
          setJumpY(0);
          setJumpProgress(0);
          pushDust(posX, 'gold', 0);
          const nextIdx = idx + 1;
          currentIdxRef.current = nextIdx;
          setCurrentIdx(nextIdx);
          if (nextIdx >= hurdlesRef.current.length) {
            phaseRef.current = 'finish_sprint';
            setPhase('finish_sprint');
            phaseTimerRef.current = 0;
          } else {
            phaseRef.current = 'running';
            setPhase('running');
          }
        }
      } else if (curPhase === 'falling') {
        phaseTimerRef.current += dtMs;
        const t = Math.min(1, phaseTimerRef.current / FALL_DURATION_MS);
        setFallProgress(t);

        let posX = fallStartXRef.current;
        let arcY = 0;

        // 1) الاندفاع نحو الحاجز حتى يصطدم به (0.00 -> 0.16)
        if (t < 0.16) {
          const k = t / 0.16;
          posX = lerp(fallStartXRef.current, fallImpactXRef.current, k);
          setStridePhase(s => s + dtSec * 16);
        }
        // 2) لحظة الاصطدام + القذف للأمام والسقوط على المضمار (0.16 -> 0.44)
        else if (t < 0.44) {
          if (!impactTriggeredRef.current) {
            impactTriggeredRef.current = true;
            playStumbleThudSound(soundEnabled);
            setTrackShake(true);
            setTimeout(() => setTrackShake(false), 180);
            const knockedList = hurdlesRef.current.map((h, i) =>
              i === idx ? { ...h, status: 'knocked' as const } : h
            );
            hurdlesRef.current = knockedList;
            setHurdles(knockedList);
            pushDust(fallImpactXRef.current + 18, 'dust', 6);
          }
          const k = (t - 0.16) / 0.28;
          posX = lerp(fallImpactXRef.current, fallImpactXRef.current + 82, 1 - Math.pow(1 - k, 1.5));
          // ارتفاع بسيط عند تعثر القدم ثم هبوط بجاذبية على المضمار
          arcY = Math.sin(k * Math.PI) * 18;
        }
        // 3) الانزلاق الخفيف على المضمار (0.44 -> 0.62)
        else if (t < 0.62) {
          if (!landDustTriggeredRef.current) {
            landDustTriggeredRef.current = true;
            setTrackShake(true);
            setTimeout(() => setTrackShake(false), 120);
            pushDust(fallImpactXRef.current + 92, 'rose', 0);
            pushDust(fallImpactXRef.current + 76, 'dust', 0);
          }
          const k = (t - 0.44) / 0.18;
          posX = lerp(fallImpactXRef.current + 82, fallTargetXRef.current, 1 - (1 - k) * (1 - k));
          arcY = 0;
        }
        // 4) الدفع باليدين والنهوض ثم الانطلاق السلس (0.62 -> 1.00)
        else {
          const k = Math.max(0, (t - 0.84) / 0.16);
          posX = fallTargetXRef.current + k * 14;
          arcY = 0;
        }

        runnerXRef.current = posX;
        setRunnerX(posX);
        setJumpY(arcY);

        if (t >= 1) {
          setJumpY(0);
          setFallProgress(0);
          const nextIdx = idx + 1;
          currentIdxRef.current = nextIdx;
          setCurrentIdx(nextIdx);
          if (nextIdx >= hurdlesRef.current.length) {
            phaseRef.current = 'finish_sprint';
            setPhase('finish_sprint');
            phaseTimerRef.current = 0;
          } else {
            phaseRef.current = 'running';
            setPhase('running');
          }
        }
      } else if (curPhase === 'finish_sprint') {
        const nextX = runnerXRef.current + RUN_SPEED_PX * 1.15 * dtSec;
        runnerXRef.current = nextX;
        setRunnerX(nextX);
        setStridePhase(s => s + dtSec * 18);

        if (nextX >= finishLineX + FINISH_RUN_EXTRA * 0.45) {
          const clearedTotal = hurdlesRef.current.filter(h => h.status === 'cleared').length;
          finishRace(clearedTotal, hurdlesRef.current.length);
        }
      } else if (curPhase === 'celebrate') {
        setStridePhase(s => s + dtSec * 8);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [status, hurdlesCount, soundEnabled, pushDust, triggerFallSequence, finishRace]);

  // حساب موضع الكاميرا ومتغير الوضعية
  const finishLineX = START_GAP + hurdlesCount * HURDLE_SPACING - 95;
  const cameraX = Math.max(0, runnerX - 155);
  const currentQuestion = hurdles[currentIdx]?.question;
  const trackProgressPct = Math.min(
    100,
    Math.round(((runnerX - 70) / Math.max(1, finishLineX - 70)) * 100)
  );

  let azzouzPose: AzzouzPose = 'running';
  if (phase === 'question') azzouzPose = 'ready';
  else if (phase === 'jumping') azzouzPose = 'jumping';
  else if (phase === 'falling') {
    azzouzPose = fallProgress < 0.65 ? 'falling' : 'standing_up';
  } else if (phase === 'celebrate') azzouzPose = 'celebrating';

  // =========================================================================
  // شاشة الإعدادات والبداية
  // =========================================================================
  if (status === 'setup') {
    return (
      <div className="min-h-screen bg-slate-950 text-white font-sans flex flex-col justify-between p-3 sm:p-5 dir-rtl">
        <div className="flex items-center justify-between max-w-2xl mx-auto w-full pb-2">
          <button
            type="button"
            onClick={() => {
              sounds.playTap();
              onBack();
            }}
            className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <ArrowRight className="w-4 h-4" />
            <span>العودة إلى {backLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>

        <main className="flex-1 flex items-center justify-center w-full max-w-2xl mx-auto my-auto">
          <div className="w-full bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-2xl space-y-4">
            <div className="text-center space-y-1">
              <p className="text-xs font-bold text-amber-400">
                المرحلة {toHindi(stageNumber)} · سباق الحواجز
              </p>
              <h1 className="text-2xl sm:text-3xl font-black text-white font-['El_Messiri',serif]">
                عزوز للقفز
              </h1>
              <p className="text-xs text-slate-400 font-medium">
                يجري عزوز في المضمار، أجب عن المسألة عند كل حاجز ليقفز ببراعة — وإذا تعثّر ينهض ويكمل الحاجز التالي!
              </p>
            </div>

            <MathTopicSetup
              mathTrack={mathTrack}
              onChangeTrack={setMathTrack}
              mulDivOp={mulDivOp}
              onChangeMulDivOp={setMulDivOp}
              selectedTables={selectedTables}
              onChangeTables={setSelectedTables}
              addSubConfig={addSubConfig}
              onChangeAddSubConfig={setAddSubConfig}
              accentColor="amber"
            />

            {/* عدد الحواجز وسرعة التحدي */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                  <span>عدد الحواجز</span>
                  <span className="font-mono text-amber-400">{toHindi(hurdlesCount)} حاجزاً</span>
                </div>
                <div className="grid grid-cols-5 gap-1">
                  {[8, 10, 12, 15, 20].map(cnt => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => {
                        sounds.playTap();
                        setHurdlesCount(cnt);
                      }}
                      className={`py-1.5 rounded-lg font-mono text-xs font-black border cursor-pointer ${
                        hurdlesCount === cnt
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      {toHindi(cnt)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                  <span>مهلة الحاجز</span>
                  <span className="font-mono text-sky-400">
                    {pace === 'untimed' ? 'مفتوحة' : `${toHindi(PACE_SECONDS[pace])} ثوانٍ`}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {[
                    { id: 'relaxed', label: 'هادئ' },
                    { id: 'medium', label: 'متوسط' },
                    { id: 'fast', label: 'سريع' },
                    { id: 'untimed', label: 'مفتوح' }
                  ].map(item => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        sounds.playTap();
                        setPace(item.id as RunnerPace);
                      }}
                      className={`py-1.5 rounded-lg text-[11px] font-black border cursor-pointer whitespace-nowrap ${
                        pace === item.id
                          ? 'bg-sky-500 text-slate-950 border-sky-300'
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={startGame}
              className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-base flex items-center justify-center gap-2 shadow-lg transition-all active:scale-[0.99] cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>انطلاق عزوز في المضمار</span>
            </button>
          </div>
        </main>

        <footer className="text-center py-1 text-[11px] text-slate-500 font-bold">
          أ/ أسامة إبراهيم · منصة المسابقات التفاعلية
        </footer>
      </div>
    );
  }

  // =========================================================================
  // شاشة النتائج النهائية بعد خط النهاية
  // =========================================================================
  if (status === 'finished') {
    const accuracy = hurdlesCount > 0 ? Math.round((clearedCount / hurdlesCount) * 100) : 0;
    const earnedStars = accuracy >= 85 ? 3 : accuracy >= 55 ? 2 : 1;

    return (
      <div className="min-h-screen bg-slate-950 text-white font-sans flex flex-col items-center justify-center p-4 dir-rtl">
        <div className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-5 text-center">
          <div className="space-y-2">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/35 flex items-center justify-center">
              <Trophy className="w-9 h-9 text-amber-400" />
            </div>
            <h2 className="text-2xl font-black text-white font-['El_Messiri',serif]">
              وصل عزوز إلى خط النهاية!
            </h2>
            <p className="text-xs text-slate-400 font-bold">
              دقة القفز: {toHindi(accuracy)}٪ · أفضل سلسلة: {toHindi(bestStreak)}
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              {[1, 2, 3].map(idx => (
                <Star
                  key={idx}
                  className={`w-8 h-8 ${
                    idx <= earnedStars ? 'text-amber-400 fill-amber-400' : 'text-slate-700'
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 bg-slate-950 p-3.5 rounded-xl border border-slate-800">
            <div>
              <div className="text-[11px] text-slate-400 font-bold">النقاط</div>
              <div className="text-xl font-black font-mono text-amber-400 tabular-nums">{toHindi(score)}</div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400 font-bold">قفزات ناجحة</div>
              <div className="text-xl font-black font-mono text-emerald-400 tabular-nums">
                {toHindi(clearedCount)} / {toHindi(hurdlesCount)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400 font-bold">تعثرات</div>
              <div className="text-xl font-black font-mono text-rose-400 tabular-nums">{toHindi(fallenCount)}</div>
            </div>
          </div>

          {mistakes.length > 0 && (
            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 text-right space-y-2 max-h-44 overflow-y-auto">
              <div className="text-xs font-black text-rose-300 flex items-center gap-1.5">
                <XCircle className="w-4 h-4" />
                <span>مراجعة الحواجز التي تعثّر فيها عزوز ({toHindi(mistakes.length)})</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {mistakes.map((m, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800 text-xs font-bold"
                  >
                    <span dir="ltr" className="text-slate-200 font-mono">
                      {m.question}
                    </span>
                    <span className="text-emerald-400 font-mono font-black">
                      = {toHindi(m.correctAnswer)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={startGame}
              className="flex-1 min-w-[140px] py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>العب مجدداً</span>
            </button>
            <button
              type="button"
              onClick={() => setStatus('setup')}
              className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              <span>الإعدادات</span>
            </button>
            <button
              type="button"
              onClick={onBack}
              className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
              <span>{backLabel}</span>
            </button>
            {onNextStage && (
              <button
                type="button"
                onClick={onNextStage}
                className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Award className="w-4 h-4" />
                <span>المرحلة التالية</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // شاشة اللعب النشطة: مضمار عزوز + الحواجز + صندوق المسألة
  // =========================================================================
  const timeLimitTotal = PACE_SECONDS[pace] * 1000;
  const timerRatio = timeLimitTotal > 0 ? Math.max(0, Math.min(1, timeLeftMs / timeLimitTotal)) : 1;

  return (
    <div
      ref={stageRef}
      className="min-h-screen bg-slate-950 text-white font-sans flex flex-col justify-between p-2.5 sm:p-4 dir-rtl select-none"
    >
      {/* الشريط العلوي المختصر للعب */}
      <header className="max-w-5xl mx-auto w-full flex flex-wrap items-center justify-between gap-2 pb-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setStatus('setup')}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>الإعدادات</span>
          </button>
          <span className="text-sm sm:text-base font-black text-amber-400 font-['El_Messiri',serif] whitespace-nowrap">
            عزوز للقفز
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
          <span className="text-slate-300">
            الحاجز:{' '}
            <strong className="font-mono text-white">
              {toHindi(Math.min(currentIdx + 1, hurdlesCount))}/{toHindi(hurdlesCount)}
            </strong>
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-emerald-400 font-mono font-black">
            نجاح: {toHindi(clearedCount)}
          </span>
          <span className="text-slate-600">·</span>
          <span className="text-amber-400 font-mono font-black">
            النقاط: {toHindi(score)}
          </span>
          {streak >= 2 && (
            <>
              <span className="text-slate-600">·</span>
              <span className="text-orange-400 font-mono font-black flex items-center gap-0.5">
                <Flame className="w-3.5 h-3.5" />
                {toHindi(streak)}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* مسرح المضمار المتحرك */}
      <main className="flex-1 flex flex-col justify-center max-w-5xl mx-auto w-full space-y-3">
        {/* شريط مسافة السباق */}
        <div className="w-full flex items-center gap-2 text-[11px] font-bold text-slate-400">
          <span>البداية</span>
          <div className="flex-1 h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-emerald-400 transition-all duration-150"
              style={{ width: `${trackProgressPct}%` }}
            />
          </div>
          <span className="text-amber-300">خط النهاية</span>
        </div>

        {/* مشهد الاستاد والمضمار (من اليسار إلى اليمين لحركة الركض والقفز الطبيعية) */}
        <div
          dir="ltr"
          className="relative w-full h-64 sm:h-72 rounded-2xl overflow-hidden border border-slate-800 shadow-2xl bg-gradient-to-b from-sky-400 via-sky-200 to-emerald-600 transition-transform duration-75"
          style={{
            transform: trackShake ? 'translateY(3px) translateX(-2px)' : 'none'
          }}
        >
          {/* شمس السباق والسحب */}
          <div className="absolute top-4 right-10 w-14 h-14 rounded-full bg-yellow-300 shadow-[0_0_40px_rgba(253,224,71,0.85)]" />
          <div
            className="absolute top-6 left-12 w-24 h-7 bg-white/80 rounded-full blur-[1px]"
            style={{ transform: `translateX(${-(cameraX * 0.08) % 240}px)` }}
          />
          <div
            className="absolute top-12 left-72 w-28 h-8 bg-white/75 rounded-full blur-[1px]"
            style={{ transform: `translateX(${-(cameraX * 0.12) % 300}px)` }}
          />

          {/* مدرجات المشجعين الخلفية */}
          <div
            className="absolute bottom-[44%] left-0 right-0 h-16 flex items-end overflow-hidden opacity-90"
            style={{
              background:
                'repeating-linear-gradient(90deg, #1e293b 0px, #1e293b 48px, #334155 48px, #334155 96px)'
            }}
          >
            {/* أعلام ملونة للمشجعين */}
            <div
              className="flex items-center gap-24 px-8 pb-8"
              style={{ transform: `translateX(${-(cameraX * 0.25) % 420}px)` }}
            >
              {Array.from({ length: 14 }).map((_, i) => (
                <div key={i} className="flex flex-col items-center">
                  <div
                    className={`w-6 h-4 rounded-r ${
                      i % 3 === 0 ? 'bg-amber-400' : i % 3 === 1 ? 'bg-rose-500' : 'bg-sky-400'
                    }`}
                  />
                  <div className="w-0.5 h-6 bg-slate-300" />
                </div>
              ))}
            </div>
          </div>

          {/* العشب الأخضر الداخلي للاستاد */}
          <div className="absolute bottom-[34%] left-0 right-0 h-[12%] bg-gradient-to-b from-emerald-500 to-emerald-600 border-t-2 border-white/70" />

          {/* مضمار الجري الأحمر المصقول */}
          <div className="absolute bottom-0 left-0 right-0 h-[34%] bg-gradient-to-b from-orange-700 via-orange-800 to-red-900 border-t-4 border-white/90">
            {/* خطوط الممرات المتكررة مع حركة الكاميرا */}
            <div
              className="absolute top-1/2 left-0 w-[200%] h-1 opacity-55"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(90deg, #ffffff 0px, #ffffff 28px, transparent 28px, transparent 56px)',
                transform: `translateX(${-(cameraX % 56)}px)`
              }}
            />
            <div
              className="absolute top-1.5 flex items-center gap-40 text-[10px] font-mono font-black text-white/60"
              style={{ transform: `translateX(${-(cameraX % 320)}px)` }}
            >
              {Array.from({ length: 12 }).map((_, idx) => (
                <span key={idx} className="w-24 text-center">
                  ━━
                </span>
              ))}
            </div>
          </div>

          {/* عالم الحواجز وعزوز المتحرك بالنسبة للكاميرا */}
          <div
            className="absolute inset-0 will-change-transform"
            style={{
              transform: `translate3d(${-cameraX}px, 0, 0)`
            }}
          >
            {/* جميع الحواجز على المضمار */}
            {hurdles.map(h => (
              <div
                key={h.index}
                className="absolute bottom-[16%]"
                style={{ left: `${h.worldX}px`, transform: 'translateX(-50%)' }}
              >
                <HurdleSvg index={h.index} status={h.status} />
              </div>
            ))}

            {/* بوابة وشريط خط النهاية */}
            <div
              className="absolute bottom-[15%] flex flex-col items-center"
              style={{ left: `${finishLineX}px`, transform: 'translateX(-50%)' }}
            >
              <div className="px-2 py-0.5 mb-1 rounded bg-slate-950/90 border border-amber-400 text-[10px] font-black text-amber-300 whitespace-nowrap">
                خط النهاية
              </div>
              <svg width="56" height="96" viewBox="0 0 56 96" fill="none">
                <rect x="6" y="10" width="6" height="82" rx="2" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.5" />
                <rect x="44" y="10" width="6" height="82" rx="2" fill="#f8fafc" stroke="#0f172a" strokeWidth="1.5" />
                <rect x="4" y="4" width="48" height="14" rx="3" fill="#0f172a" stroke="#fbbf24" strokeWidth="1.5" />
                {phase !== 'finish_sprint' && phase !== 'celebrate' && (
                  <path d="M12 48 Q28 53 44 48" stroke="#ef4444" strokeWidth="5" strokeLinecap="round" />
                )}
              </svg>
            </div>

            {/* سحب الغبار والشرار عند القفز أو التعثر */}
            {dustPuffs.map(puff => (
              <motion.div
                key={puff.id}
                initial={{ opacity: 0.9, scale: 0.5, y: 0 }}
                animate={{ opacity: 0, scale: 1.7, y: -14 }}
                transition={{ duration: 0.45 }}
                className={`absolute rounded-full pointer-events-none ${
                  puff.tone === 'gold'
                    ? 'w-5 h-5 bg-amber-300/80'
                    : puff.tone === 'rose'
                    ? 'w-6 h-6 bg-rose-300/80'
                    : 'w-4 h-4 bg-orange-200/75'
                }`}
                style={{
                  left: `${puff.worldX}px`,
                  bottom: `${17 + puff.yOffset}%`
                }}
              />
            ))}

            {/* ظل عزوز الديناميكي على المضمار */}
            <div
              className="absolute bottom-[15%] z-10 rounded-full bg-slate-950/45 blur-[1.5px] pointer-events-none"
              style={{
                left: `${runnerX}px`,
                width:
                  phase === 'falling' && fallProgress > 0.3 && fallProgress < 0.72
                    ? '74px'
                    : `${Math.max(26, 48 - jumpY * 0.18)}px`,
                height: '10px',
                opacity: Math.max(0.22, 0.55 - jumpY * 0.003),
                transform: 'translate(-50%, 3px)'
              }}
            />

            {/* البطل عزوز */}
            <div
              className="absolute bottom-[15%] z-20"
              style={{
                left: `${runnerX}px`,
                transform: `translate(-50%, ${-jumpY}px)`
              }}
            >
              <AzzouzRunnerSvg
                pose={azzouzPose}
                stridePhase={stridePhase}
                jumpProgress={jumpProgress}
                fallProgress={fallProgress}
              />
            </div>
          </div>

          {/* تنبيه القفزة أو التعثر أعلى المضمار */}
          <AnimatePresence>
            {actionBanner && (phase === 'jumping' || phase === 'falling') && (
              <motion.div
                initial={{ opacity: 0, y: -10, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8 }}
                dir="rtl"
                className={`absolute top-3 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-xl font-black text-xs sm:text-sm shadow-xl border flex items-center gap-1.5 whitespace-nowrap ${
                  actionBanner.type === 'jump'
                    ? 'bg-emerald-950/90 text-emerald-300 border-emerald-400/60'
                    : 'bg-rose-950/95 text-rose-200 border-rose-400/60'
                }`}
              >
                {actionBanner.type === 'jump' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-400" />
                )}
                <span>{actionBanner.text}</span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* منطقة التفاعل أسفل المضمار (لا تغطي الحواجز أبداً) */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-3 sm:p-4 shadow-xl min-h-[146px] flex flex-col justify-center">
          {phase === 'running' && (
            <div className="text-center space-y-2 py-3">
              <p className="text-sm sm:text-base font-black text-amber-300">
                يجري عزوز بأقصى سرعة نحو الحاجز رقم {toHindi(Math.min(currentIdx + 1, hurdlesCount))}...
              </p>
              <p className="text-xs text-slate-400 font-bold">
                استعد لحل المسألة فور اقترابه من الحاجز ليقفز ببراعة!
              </p>
            </div>
          )}

          {phase === 'question' && currentQuestion && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-sky-300">
                  <span>الحاجز {toHindi(currentIdx + 1)}</span>
                  <span className="text-slate-600">·</span>
                  <span>اختر الإجابة الصحيحة ليقفز عزوز</span>
                </div>

                {timeLimitTotal > 0 && (
                  <div className="flex items-center gap-2">
                    <Timer
                      className={`w-4 h-4 ${
                        timerRatio < 0.35 ? 'text-rose-400 animate-pulse' : 'text-amber-400'
                      }`}
                    />
                    <div className="w-28 h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                      <div
                        className={`h-full transition-all duration-100 ${
                          timerRatio > 0.5
                            ? 'bg-emerald-400'
                            : timerRatio > 0.25
                            ? 'bg-amber-400'
                            : 'bg-rose-500'
                        }`}
                        style={{ width: `${timerRatio * 100}%` }}
                      />
                    </div>
                    <span className="font-mono text-xs font-black text-white tabular-nums">
                      {toHindi(Math.ceil(timeLeftMs / 1000))}ث
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-col md:flex-row items-center gap-3">
                {/* نص المسألة */}
                <div
                  dir="ltr"
                  className="px-6 py-3 rounded-xl bg-slate-950 border border-slate-800 text-3xl sm:text-4xl font-black font-mono text-amber-300 tracking-wide shrink-0 text-center min-w-[170px]"
                >
                  {currentQuestion.text}
                </div>

                {/* الخيارات الأربعة الكبيرة */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 flex-1 w-full">
                  {currentQuestion.options.map((opt, idx) => {
                    const isPicked = lockedChoice === opt;
                    const isCorrectOpt = opt === currentQuestion.answer;
                    let btnStyle =
                      'bg-slate-800 hover:bg-indigo-600 border-slate-700 hover:border-indigo-400 text-white';
                    if (lockedChoice !== null) {
                      if (isCorrectOpt) {
                        btnStyle = 'bg-emerald-500 border-emerald-300 text-slate-950';
                      } else if (isPicked) {
                        btnStyle = 'bg-rose-600 border-rose-400 text-white';
                      }
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={lockedChoice !== null}
                        onClick={() => handleSelectAnswer(opt)}
                        className={`min-h-[54px] py-2.5 px-3 rounded-xl border-2 font-mono text-2xl font-black transition-all active:scale-95 cursor-pointer tabular-nums flex items-center justify-center relative ${btnStyle}`}
                      >
                        <span className="absolute top-1 right-2 text-[10px] font-sans opacity-50">
                          {toHindi(idx + 1)}
                        </span>
                        {toHindi(opt)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {phase === 'jumping' && (
            <div className="text-center py-3 space-y-1">
              <p className="text-base sm:text-lg font-black text-emerald-400">
                ممتاز! عزوز يطير فوق الحاجز بكل خفة!
              </p>
              <p className="text-xs text-slate-400 font-bold">
                يستعد الآن للانطلاق نحو الحاجز التالي...
              </p>
            </div>
          )}

          {phase === 'falling' && (
            <div className="text-center py-3 space-y-1">
              <p className="text-base sm:text-lg font-black text-rose-300">
                تعثر عزوز في الحاجز! ({actionBanner?.text})
              </p>
              <p className="text-xs text-slate-300 font-bold">
                ينهض عزوز بشجاعة ليكمل الحاجز الذي بعده!
              </p>
            </div>
          )}

          {(phase === 'finish_sprint' || phase === 'celebrate') && (
            <div className="text-center py-3 space-y-1">
              <p className="text-lg font-black text-amber-300">
                بطل! عزوز يعبر خط النهاية وسط تشجيع الجمهور!
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
};
