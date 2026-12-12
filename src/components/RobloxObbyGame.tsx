/**
 * المرحلة ٨: مغامرة كنوز روبلوكس (Roblox Math Quest)
 * عالم تفاعلي مفتوح يتمشى فيه البطل بحرية عبر ٣ مناطق قصصية:
 * ١. قرية المكعبات الخضراء  ٢. وادي الكريستال والحمم  ٣. قلعة التاج الذهبي
 * - المشي الحقيقي بالأسهم / WASD أو بالضغط في أي مكان على الخريطة أو على الصناديق أو عصا التحكم
 * - فتح صناديق الكنز واكتشاف المسائل داخلها وحلها لجمع المفاتيح وفتح البوابات حتى التاج النهائي
 * - يدعم القسمين (الضرب والقسمة / الجمع والطرح) والوضع الفردي والزوجي (١ ضد ١)
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Coins,
  Compass,
  Crown,
  Flame,
  KeyRound,
  Lock,
  Map as MapIcon,
  Maximize2,
  Minimize2,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Unlock,
  User,
  Users,
  Volume2,
  VolumeX,
  X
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

interface RobloxObbyGameProps {
  onBack: () => void;
  backLabel?: string;
  stageNumber?: number;
  initialTrack?: MathTrack;
  onStageComplete?: (stars: number) => void;
  onNextStage?: () => void;
}

type PlayStyle = 'levels' | 'free';
type PlayerMode = 'solo' | 'dual';
type ChestCount = 6 | 9 | 10 | 12;
type ObbySkinId = 'noob' | 'neon' | 'crimson' | 'galaxy';
type ObbyAccessoryId = 'crown' | 'headphones' | 'wings' | 'visor';
type AvatarPose = 'idle' | 'walking' | 'celebrating';

interface SkinPalette {
  id: ObbySkinId;
  label: string;
  head: string;
  headShadow: string;
  torso: string;
  torsoDark: string;
  arms: string;
  legs: string;
  emblem: string;
  unlockHint?: string;
}

const SKIN_PALETTES: Record<ObbySkinId, SkinPalette> = {
  noob: {
    id: 'noob',
    label: 'كلاسيك',
    head: '#facc15',
    headShadow: '#ca8a04',
    torso: '#2563eb',
    torsoDark: '#1d4ed8',
    arms: '#fde047',
    legs: '#16a34a',
    emblem: '#fef08a'
  },
  neon: {
    id: 'neon',
    label: 'نيون',
    head: '#fef08a',
    headShadow: '#eab308',
    torso: '#06b6d4',
    torsoDark: '#0e7490',
    arms: '#67e8f9',
    legs: '#1e1b4b',
    emblem: '#a5f3fc',
    unlockHint: 'المستوى ٢ أو ٢٠٠ R$'
  },
  crimson: {
    id: 'crimson',
    label: 'نينجا',
    head: '#fde68a',
    headShadow: '#d97706',
    torso: '#e11d48',
    torsoDark: '#9f1239',
    arms: '#fb7185',
    legs: '#1e293b',
    emblem: '#fde047',
    unlockHint: 'المستوى ٤ أو ٥٠٠ R$'
  },
  galaxy: {
    id: 'galaxy',
    label: 'مجرة',
    head: '#f8fafc',
    headShadow: '#cbd5e1',
    torso: '#7c3aed',
    torsoDark: '#5b21b6',
    arms: '#c4b5fd',
    legs: '#0f172a',
    emblem: '#38bdf8',
    unlockHint: 'المستوى ٦ أو ٩٠٠ R$'
  }
};

const ACCESSORIES: Array<{ id: ObbyAccessoryId; label: string; unlockHint?: string }> = [
  { id: 'crown', label: 'تاج' },
  { id: 'visor', label: 'خوذة' },
  { id: 'headphones', label: 'سماعات', unlockHint: 'المستوى ٢ أو ٢٠٠ R$' },
  { id: 'wings', label: 'أجنحة', unlockHint: 'المستوى ٤ أو ٥٠٠ R$' }
];

interface MulDivLevelDef {
  id: number; // 1..11
  table: number; // 2..12
  worldName: string;
  zone1Class: string;
  optional?: boolean;
}

const MUL_DIV_LEVELS: MulDivLevelDef[] = [
  { id: 1, table: 2, worldName: 'القرية الخضراء', zone1Class: 'from-emerald-600 via-green-600 to-emerald-700' },
  { id: 2, table: 3, worldName: 'غابة الفوكسل', zone1Class: 'from-teal-600 via-emerald-700 to-cyan-800' },
  { id: 3, table: 4, worldName: 'سهول السحاب', zone1Class: 'from-sky-600 via-blue-700 to-indigo-800' },
  { id: 4, table: 5, worldName: 'واحة الكنز', zone1Class: 'from-lime-600 via-emerald-700 to-teal-800' },
  { id: 5, table: 6, worldName: 'وادي الكريستال', zone1Class: 'from-cyan-700 via-indigo-800 to-slate-900' },
  { id: 6, table: 7, worldName: 'جزيرة الحمم', zone1Class: 'from-orange-700 via-amber-800 to-stone-900' },
  { id: 7, table: 8, worldName: 'قمة الجليد', zone1Class: 'from-sky-700 via-cyan-800 to-slate-900' },
  { id: 8, table: 9, worldName: 'حصن النجوم', zone1Class: 'from-indigo-700 via-violet-800 to-slate-950' },
  { id: 9, table: 10, worldName: 'قلعة التاج الذهبي', zone1Class: 'from-amber-600 via-purple-800 to-indigo-950' },
  { id: 10, table: 11, worldName: 'تحدي المدار', zone1Class: 'from-fuchsia-700 via-purple-900 to-slate-950', optional: true },
  { id: 11, table: 12, worldName: 'عرش الأساطير', zone1Class: 'from-rose-700 via-amber-800 to-slate-950', optional: true }
];

interface AddSubLevelDef {
  id: number;
  title: string;
  worldName: string;
  config: AddSubConfig;
  zone1Class: string;
}

const ADD_SUB_LEVELS: AddSubLevelDef[] = [
  {
    id: 1,
    title: 'جمع الآحاد',
    worldName: 'القرية الخضراء',
    config: { opMode: 'add', firstDigits: 1, secondDigits: 1, regroup: 'no_regroup' },
    zone1Class: 'from-emerald-600 via-green-600 to-emerald-700'
  },
  {
    id: 2,
    title: 'طرح الآحاد',
    worldName: 'غابة الفوكسل',
    config: { opMode: 'sub', firstDigits: 1, secondDigits: 1, regroup: 'no_regroup' },
    zone1Class: 'from-teal-600 via-emerald-700 to-cyan-800'
  },
  {
    id: 3,
    title: 'جمع العشرات',
    worldName: 'سهول السحاب',
    config: { opMode: 'add', firstDigits: 2, secondDigits: 2, regroup: 'no_regroup' },
    zone1Class: 'from-sky-600 via-blue-700 to-indigo-800'
  },
  {
    id: 4,
    title: 'طرح العشرات',
    worldName: 'وادي الكريستال',
    config: { opMode: 'sub', firstDigits: 2, secondDigits: 2, regroup: 'no_regroup' },
    zone1Class: 'from-cyan-700 via-indigo-800 to-slate-900'
  },
  {
    id: 5,
    title: 'إعادة التجميع',
    worldName: 'حصن النجوم',
    config: { opMode: 'add_sub', firstDigits: 2, secondDigits: 2, regroup: 'with_regroup' },
    zone1Class: 'from-indigo-700 via-violet-800 to-slate-950'
  },
  {
    id: 6,
    title: 'تحدي الأبطال',
    worldName: 'قلعة التاج الذهبي',
    config: { opMode: 'add_sub', firstDigits: 2, secondDigits: 2, regroup: 'all' },
    zone1Class: 'from-amber-600 via-purple-800 to-indigo-950'
  }
];

interface QuestProgress {
  unlockedMulDivLevel: number; // 1..11
  mulDivStars: Record<number, number>;
  unlockedAddSubLevel: number; // 1..6
  addSubStars: Record<number, number>;
  totalCoins: number;
  teacherUnlockedAll: boolean;
  includeOptional1112: boolean;
}

const PROGRESS_STORAGE_KEY = 'roblox_math_quest_progress_v1';

const DEFAULT_PROGRESS: QuestProgress = {
  unlockedMulDivLevel: 1,
  mulDivStars: {},
  unlockedAddSubLevel: 1,
  addSubStars: {},
  totalCoins: 0,
  teacherUnlockedAll: false,
  includeOptional1112: false
};

const loadQuestProgress = (): QuestProgress => {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_PROGRESS,
      ...parsed,
      mulDivStars: parsed?.mulDivStars || {},
      addSubStars: parsed?.addSubStars || {}
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
};

const saveQuestProgress = (p: QuestProgress) => {
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(p));
  } catch {
    // ignore storage errors
  }
};

// أبعاد عالم المغامرة الفردي
const WORLD_W = 2400;
const WORLD_H = 900;
const ZONE1_MAX_X = 820;
const ZONE2_MAX_X = 1620;
const CROWN_POS = { x: 2230, y: 450 };

interface WorldChest {
  id: string;
  zone: 1 | 2 | 3;
  x: number;
  y: number;
  question: GeneratedMathQuestion;
  opened: boolean;
  wrongOptions: number[];
  firstTry: boolean;
}

interface WorldCoin {
  id: string;
  x: number;
  y: number;
  collected: boolean;
}

interface StoryNpc {
  id: string;
  name: string;
  x: number;
  y: number;
  skin: ObbySkinId;
  message: string;
  zone: 1 | 2 | 3;
}

interface MistakeItem {
  player: string;
  question: string;
  correctAnswer: number;
}

// عوالم الزوجي (١ ضد ١) المدمجة لكل نصف شاشة
const DUAL_W = 1100;
const DUAL_H = 520;
const DUAL_CROWN_X = 990;

interface DualAdventureState {
  name: string;
  x: number;
  y: number;
  targetX: number | null;
  targetY: number | null;
  facing: 'left' | 'right';
  walking: boolean;
  chests: WorldChest[];
  activeChestId: string | null;
  coins: number;
  streak: number;
  crownReached: boolean;
  toast: { id: string; text: string; ok: boolean } | null;
}

// مؤثرات صوتية مخصصة بأسلوب روبلوكس عبر Web Audio API
const playQuestAudio = (
  type: 'step' | 'chest_open' | 'coin' | 'unlock' | 'wrong' | 'crown',
  enabled: boolean
) => {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();

    if (type === 'step') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(140, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + 0.05);
      gain.gain.setValueAtTime(0.05, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.07);
      setTimeout(() => ctx.close().catch(() => {}), 110);
    } else if (type === 'chest_open') {
      [440, 554.37, 659.25].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = ctx.currentTime + idx * 0.05;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.11, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.17);
      });
      setTimeout(() => ctx.close().catch(() => {}), 280);
    } else if (type === 'coin') {
      [987.77, 1318.51].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = ctx.currentTime + idx * 0.06;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.12, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.17);
      });
      setTimeout(() => ctx.close().catch(() => {}), 300);
    } else if (type === 'unlock') {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = ctx.currentTime + idx * 0.065;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.12, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.26);
      });
      setTimeout(() => ctx.close().catch(() => {}), 450);
    } else if (type === 'wrong') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(110, ctx.currentTime + 0.22);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.25);
      setTimeout(() => ctx.close().catch(() => {}), 320);
    } else if (type === 'crown') {
      [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = ctx.currentTime + idx * 0.08;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.15, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.44);
      });
      setTimeout(() => ctx.close().catch(() => {}), 900);
    }
  } catch {
    // ignore audio error
  }
};

// شخصية روبلوكس المكعبية المتحركة مع مشية حقيقية وتأرجح اليدين والقدمين
const RobloxAvatarSvg: React.FC<{
  skin: ObbySkinId;
  accessory: ObbyAccessoryId;
  pose?: AvatarPose;
  size?: number;
  facing?: 'right' | 'left';
}> = ({ skin, accessory, pose = 'idle', size = 76, facing = 'right' }) => {
  const palette = SKIN_PALETTES[skin];
  const isWalking = pose === 'walking';
  const isCelebrating = pose === 'celebrating';

  return (
    <motion.div
      animate={
        isWalking
          ? { y: [0, -5, 0, -5, 0], rotate: [-2, 2, -2] }
          : isCelebrating
          ? { y: [0, -14, 0, -10, 0], rotate: [-5, 5, -5] }
          : { y: [0, -2.5, 0] }
      }
      transition={
        isWalking
          ? { duration: 0.38, repeat: Infinity, ease: 'easeInOut' }
          : isCelebrating
          ? { duration: 0.8, repeat: Infinity, ease: 'easeInOut' }
          : { duration: 1.9, repeat: Infinity, ease: 'easeInOut' }
      }
      style={{ width: size, height: size * 1.15 }}
      className="relative flex items-center justify-center select-none pointer-events-none"
    >
      {/* غبار أقدام خفيف أثناء المشي */}
      {isWalking && (
        <motion.span
          animate={{ opacity: [0.7, 0], scale: [0.6, 1.5], y: [0, -6] }}
          transition={{ duration: 0.35, repeat: Infinity }}
          className="absolute bottom-1 w-8 h-3 rounded-full bg-white/40 blur-[2px]"
        />
      )}

      <svg
        viewBox="0 0 110 128"
        fill="none"
        className={`w-full h-full drop-shadow-[0_10px_12px_rgba(0,0,0,0.5)] ${
          facing === 'left' ? '-scale-x-100' : ''
        }`}
      >
        {/* الأجنحة خلف الظهر */}
        {accessory === 'wings' && (
          <motion.g
            animate={{ scaleX: [1, 0.85, 1] }}
            transition={{ duration: 0.65, repeat: Infinity }}
            style={{ originX: '55px', originY: '62px' }}
          >
            <path
              d="M28 54 L4 34 L10 56 L4 70 L28 74 Z"
              fill="#e0f2fe"
              stroke="#38bdf8"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path
              d="M82 54 L106 34 L100 56 L106 70 L82 74 Z"
              fill="#e0f2fe"
              stroke="#38bdf8"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </motion.g>
        )}

        {/* ظل على الأرض */}
        <ellipse cx="55" cy="121" rx="25" ry="6" fill="rgba(0,0,0,0.35)" />

        {/* الساق اليسرى */}
        <motion.g
          animate={isWalking ? { rotate: [-28, 28, -28] } : { rotate: 0 }}
          transition={{ duration: 0.36, repeat: isWalking ? Infinity : 0 }}
          style={{ originX: '43px', originY: '84px' }}
        >
          <rect
            x="33"
            y="84"
            width="19"
            height="33"
            rx="4"
            fill={palette.legs}
            stroke="#0f172a"
            strokeWidth="2.5"
          />
          <rect x="35" y="109" width="15" height="6" rx="2" fill="rgba(0,0,0,0.22)" />
        </motion.g>

        {/* الساق اليمنى */}
        <motion.g
          animate={isWalking ? { rotate: [28, -28, 28] } : { rotate: 0 }}
          transition={{ duration: 0.36, repeat: isWalking ? Infinity : 0 }}
          style={{ originX: '67px', originY: '84px' }}
        >
          <rect
            x="58"
            y="84"
            width="19"
            height="33"
            rx="4"
            fill={palette.legs}
            stroke="#0f172a"
            strokeWidth="2.5"
          />
          <rect x="60" y="109" width="15" height="6" rx="2" fill="rgba(0,0,0,0.22)" />
        </motion.g>

        {/* الذراع اليسرى */}
        <motion.g
          animate={
            isCelebrating
              ? { rotate: 135 }
              : isWalking
              ? { rotate: [26, -26, 26] }
              : { rotate: [3, -5, 3] }
          }
          transition={{ duration: isWalking ? 0.36 : 1.8, repeat: Infinity }}
          style={{ originX: '24px', originY: '54px' }}
        >
          <rect
            x="14"
            y="49"
            width="16"
            height="34"
            rx="5"
            fill={palette.arms}
            stroke="#0f172a"
            strokeWidth="2.5"
          />
        </motion.g>

        {/* الجذع المكعبي */}
        <rect
          x="31"
          y="48"
          width="48"
          height="39"
          rx="5"
          fill={palette.torso}
          stroke="#0f172a"
          strokeWidth="2.8"
        />
        <rect x="33" y="50" width="44" height="6" rx="2" fill="rgba(255,255,255,0.24)" />
        <rect x="69" y="50" width="8" height="35" rx="2" fill={palette.torsoDark} opacity="0.55" />
        <polygon points="55,58 62,67 55,76 48,67" fill={palette.emblem} opacity="0.92" />

        {/* الذراع اليمنى */}
        <motion.g
          animate={
            isCelebrating
              ? { rotate: -135 }
              : isWalking
              ? { rotate: [-26, 26, -26] }
              : { rotate: [-3, 5, -3] }
          }
          transition={{ duration: isWalking ? 0.36 : 1.8, repeat: Infinity }}
          style={{ originX: '86px', originY: '54px' }}
        >
          <rect
            x="80"
            y="49"
            width="16"
            height="34"
            rx="5"
            fill={palette.arms}
            stroke="#0f172a"
            strokeWidth="2.5"
          />
        </motion.g>

        {/* الرأس المكعبي */}
        <rect
          x="35"
          y="16"
          width="40"
          height="33"
          rx="8"
          fill={palette.head}
          stroke="#0f172a"
          strokeWidth="2.8"
        />
        <rect
          x="46"
          y="12"
          width="18"
          height="5"
          rx="2"
          fill={palette.headShadow}
          stroke="#0f172a"
          strokeWidth="2"
        />
        <rect x="38" y="18" width="34" height="5" rx="2" fill="rgba(255,255,255,0.35)" />

        {/* تعابير الوجه */}
        {isCelebrating ? (
          <>
            <path d="M43 31 Q47 26 51 31" stroke="#0f172a" strokeWidth="2.6" strokeLinecap="round" fill="none" />
            <path d="M59 31 Q63 26 67 31" stroke="#0f172a" strokeWidth="2.6" strokeLinecap="round" fill="none" />
            <path d="M46 37 Q55 46 64 37 Z" fill="#0f172a" />
          </>
        ) : (
          <>
            <rect x="44" y="27" width="5" height="6" rx="2" fill="#0f172a" />
            <rect x="61" y="27" width="5" height="6" rx="2" fill="#0f172a" />
            <circle cx="45.5" cy="28.5" r="1" fill="#ffffff" />
            <circle cx="62.5" cy="28.5" r="1" fill="#ffffff" />
            <path d="M47 38 Q55 44 63 38" stroke="#0f172a" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          </>
        )}

        {/* الإكسسوارات */}
        {accessory === 'crown' && (
          <g transform="translate(36, 2)">
            <path
              d="M4 16 L8 4 L15 11 L19 2 L23 11 L30 4 L34 16 Z"
              fill="#fbbf24"
              stroke="#78350f"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="19" cy="11" r="2.2" fill="#ef4444" />
          </g>
        )}

        {accessory === 'headphones' && (
          <g>
            <path d="M32 28 C32 10 78 10 78 28" stroke="#38bdf8" strokeWidth="4.5" fill="none" />
            <rect x="28" y="23" width="8" height="16" rx="3" fill="#0ea5e9" stroke="#0f172a" strokeWidth="2" />
            <rect x="74" y="23" width="8" height="16" rx="3" fill="#0ea5e9" stroke="#0f172a" strokeWidth="2" />
          </g>
        )}

        {accessory === 'visor' && (
          <g>
            <rect x="37" y="23" width="36" height="12" rx="4" fill="#38bdf8" fillOpacity="0.72" stroke="#0f172a" strokeWidth="2" />
            <path d="M41 26 L53 26" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
          </g>
        )}
      </svg>
    </motion.div>
  );
};

// صندوق الكنز المكعبي التفاعلي (مغلق لامع / مفتوح مضيء)
const TreasureChestSvg: React.FC<{ opened: boolean; highlight?: boolean; size?: number }> = ({
  opened,
  highlight = false,
  size = 68
}) => (
  <motion.div
    animate={
      !opened
        ? { y: [0, -4, 0], scale: highlight ? [1, 1.08, 1] : 1 }
        : { scale: 1 }
    }
    transition={{ duration: 1.5, repeat: !opened ? Infinity : 0, ease: 'easeInOut' }}
    style={{ width: size, height: size }}
    className="relative flex items-center justify-center select-none pointer-events-none"
  >
    {!opened && (
      <motion.div
        animate={{ opacity: [0.35, 0.85, 0.35], scale: [0.9, 1.15, 0.9] }}
        transition={{ duration: 1.4, repeat: Infinity }}
        className="absolute inset-0 rounded-full bg-amber-400/35 blur-md"
      />
    )}

    <svg viewBox="0 0 80 76" fill="none" className="w-full h-full drop-shadow-[0_8px_12px_rgba(0,0,0,0.55)]">
      {/* ظل الصندوق */}
      <ellipse cx="40" cy="68" rx="30" ry="6" fill="rgba(0,0,0,0.38)" />

      {/* جسم الصندوق الخشبي المزخرف بالذهب */}
      <rect
        x="12"
        y="34"
        width="56"
        height="32"
        rx="6"
        fill={opened ? '#78350f' : '#92400e'}
        stroke="#0f172a"
        strokeWidth="2.8"
      />
      {/* شرائح ذهبية */}
      <rect x="20" y="34" width="7" height="32" fill="#f59e0b" stroke="#0f172a" strokeWidth="1.6" />
      <rect x="53" y="34" width="7" height="32" fill="#f59e0b" stroke="#0f172a" strokeWidth="1.6" />

      {opened ? (
        <>
          {/* توهج الكنز المفتوح بالداخل */}
          <rect x="16" y="28" width="48" height="10" rx="3" fill="#fde047" />
          {/* غطاء الصندوق مرفوع للخلف */}
          <path
            d="M10 30 L18 10 L62 10 L70 30 Z"
            fill="#b45309"
            stroke="#0f172a"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
          <rect x="34" y="14" width="12" height="10" rx="2" fill="#fbbf24" stroke="#0f172a" strokeWidth="1.8" />
        </>
      ) : (
        <>
          {/* غطاء الصندوق المغلق */}
          <path
            d="M10 36 C10 20 18 16 40 16 C62 16 70 20 70 36 Z"
            fill="#b45309"
            stroke="#0f172a"
            strokeWidth="2.8"
          />
          <rect x="20" y="18" width="7" height="18" fill="#fbbf24" stroke="#0f172a" strokeWidth="1.6" />
          <rect x="53" y="18" width="7" height="18" fill="#fbbf24" stroke="#0f172a" strokeWidth="1.6" />
          {/* قفل الوسط الذهبي */}
          <rect x="33" y="30" width="14" height="14" rx="3" fill="#fde047" stroke="#0f172a" strokeWidth="2.2" />
          <circle cx="40" cy="37" r="2.5" fill="#0f172a" />
        </>
      )}
    </svg>
  </motion.div>
);

// شجرة فوكسل مكعبية للديكور
const VoxelTree: React.FC<{ x: number; y: number; hue?: 'green' | 'teal' | 'crystal' }> = ({
  x,
  y,
  hue = 'green'
}) => {
  const leafTop =
    hue === 'green'
      ? 'bg-emerald-400 border-emerald-700'
      : hue === 'teal'
      ? 'bg-teal-400 border-teal-700'
      : 'bg-cyan-400 border-indigo-700';
  const leafMid =
    hue === 'green'
      ? 'bg-emerald-500 border-emerald-800'
      : hue === 'teal'
      ? 'bg-teal-500 border-teal-800'
      : 'bg-violet-500 border-indigo-900';

  return (
    <div
      style={{ left: x, top: y }}
      className="absolute -translate-x-1/2 -translate-y-full pointer-events-none select-none"
    >
      <div className="relative flex flex-col items-center">
        <div className={`w-14 h-9 rounded-lg border-b-4 shadow-md -mb-2 z-10 ${leafTop}`} />
        <div className={`w-20 h-11 rounded-xl border-b-4 shadow-lg ${leafMid}`} />
        <div className="w-5 h-7 bg-amber-800 border-x-2 border-b-2 border-amber-950 -mt-1" />
        <div className="w-16 h-4 rounded-full bg-black/25 -mt-1" />
      </div>
    </div>
  );
};

// إنشاء توزيع الصناديق والعملات عبر ٣ مناطق قصصية (قرية -> وادي -> قلعة)
function buildAdventureWorld(questions: GeneratedMathQuestion[]): {
  chests: WorldChest[];
  coins: WorldCoin[];
} {
  const total = questions.length;
  const z1Count = Math.max(2, Math.floor(total / 3));
  const z2Count = Math.max(2, Math.floor(total / 3));

  const z1Spots = [
    { x: 280, y: 270 },
    { x: 520, y: 210 },
    { x: 420, y: 630 },
    { x: 670, y: 610 }
  ];
  const z2Spots = [
    { x: 1020, y: 240 },
    { x: 1310, y: 210 },
    { x: 1120, y: 650 },
    { x: 1450, y: 620 }
  ];
  const z3Spots = [
    { x: 1810, y: 250 },
    { x: 2050, y: 230 },
    { x: 1850, y: 640 },
    { x: 2080, y: 620 }
  ];

  const chests: WorldChest[] = questions.map((q, idx) => {
    let zone: 1 | 2 | 3 = 1;
    let spot = z1Spots[idx % z1Spots.length];
    if (idx >= z1Count && idx < z1Count + z2Count) {
      zone = 2;
      spot = z2Spots[(idx - z1Count) % z2Spots.length];
    } else if (idx >= z1Count + z2Count) {
      zone = 3;
      spot = z3Spots[(idx - z1Count - z2Count) % z3Spots.length];
    }

    return {
      id: `chest-${idx}`,
      zone,
      x: spot.x,
      y: spot.y,
      question: q,
      opened: false,
      wrongOptions: [],
      firstTry: true
    };
  });

  const coinCoords = [
    { x: 220, y: 450 },
    { x: 410, y: 420 },
    { x: 610, y: 450 },
    { x: 820, y: 450 },
    { x: 1060, y: 450 },
    { x: 1260, y: 430 },
    { x: 1460, y: 450 },
    { x: 1620, y: 450 },
    { x: 1860, y: 450 },
    { x: 2040, y: 450 }
  ];

  const coins: WorldCoin[] = coinCoords.map((c, i) => ({
    id: `coin-${i}`,
    x: c.x,
    y: c.y,
    collected: false
  }));

  return { chests, coins };
}

function buildDualWorldChests(questions: GeneratedMathQuestion[]): WorldChest[] {
  const spots = [
    { x: 210, y: 150 },
    { x: 250, y: 375 },
    { x: 460, y: 140 },
    { x: 520, y: 370 },
    { x: 740, y: 150 },
    { x: 810, y: 370 },
    { x: 350, y: 260 },
    { x: 640, y: 260 },
    { x: 890, y: 255 },
    { x: 420, y: 430 },
    { x: 700, y: 430 },
    { x: 870, y: 130 }
  ];

  return questions.map((q, idx) => {
    const spot = spots[idx % spots.length];
    const zone: 1 | 2 | 3 = spot.x < 380 ? 1 : spot.x < 710 ? 2 : 3;
    return {
      id: `dchest-${idx}`,
      zone,
      x: spot.x,
      y: spot.y,
      question: q,
      opened: false,
      wrongOptions: [],
      firstTry: true
    };
  });
}

const STORY_NPCS: StoryNpc[] = [
  {
    id: 'npc-1',
    name: 'حارس القرية',
    x: 200,
    y: 345,
    skin: 'neon',
    zone: 1,
    message: 'مرحباً أيها البطل! تمشَّ في القرية وافتح الصناديق لتفتح جسر العبور!'
  },
  {
    id: 'npc-2',
    name: 'مستكشف الوادي',
    x: 940,
    y: 355,
    skin: 'galaxy',
    zone: 2,
    message: 'رائع! وادي الكريستال أمامك، افتح صناديقه لتكسر قفل قلعة التاج!'
  },
  {
    id: 'npc-3',
    name: 'قائد القلعة',
    x: 1730,
    y: 355,
    skin: 'crimson',
    zone: 3,
    message: 'أنت قريب جداً! افتح الصناديق الملكية ثم المس التاج الذهبي للفوز!'
  }
];

export const RobloxObbyGame: React.FC<RobloxObbyGameProps> = ({
  onBack,
  backLabel = 'المراحل',
  stageNumber = 8,
  initialTrack = 'mul_div',
  onStageComplete
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  // إعدادات المسار الرياضي
  const [mathTrack, setMathTrack] = useState<MathTrack>(initialTrack);
  const [mulDivOp, setMulDivOp] = useState<MulDivOpMode>('multi');
  const [selectedTables, setSelectedTables] = useState<number[]>([2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const [addSubConfig, setAddSubConfig] = useState<AddSubConfig>(DEFAULT_ADD_SUB_CONFIG);

  // نظام المستويات وفتح الجداول المحفوظ
  const [questProgress, setQuestProgress] = useState<QuestProgress>(loadQuestProgress);
  const [playStyle, setPlayStyle] = useState<PlayStyle>('levels');
  const [activeLevelId, setActiveLevelId] = useState<number>(() => {
    const saved = loadQuestProgress();
    return initialTrack === 'mul_div'
      ? Math.min(saved.unlockedMulDivLevel, saved.includeOptional1112 ? 11 : 9)
      : Math.min(saved.unlockedAddSubLevel, 6);
  });
  const [playingLevelId, setPlayingLevelId] = useState<number | null>(null);
  const [justUnlockedLabel, setJustUnlockedLabel] = useState<string | null>(null);

  // إعدادات المغامرة والشخصية
  const [playerMode, setPlayerMode] = useState<PlayerMode>('solo');
  const [chestCount, setChestCount] = useState<ChestCount>(10);
  const [p1Name, setP1Name] = useState<string>('البطل ١');
  const [p2Name, setP2Name] = useState<string>('البطل ٢');
  const [p1Skin, setP1Skin] = useState<ObbySkinId>('noob');
  const [p1Accessory, setP1Accessory] = useState<ObbyAccessoryId>('crown');
  const [p2Skin, setP2Skin] = useState<ObbySkinId>('crimson');
  const [p2Accessory, setP2Accessory] = useState<ObbyAccessoryId>('headphones');

  const [phase, setPhase] = useState<'setup' | 'playing' | 'finished'>('setup');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [mistakes, setMistakes] = useState<MistakeItem[]>([]);

  // حالة العالم الفردي المفتوح
  const [heroPos, setHeroPos] = useState<{ x: number; y: number }>({ x: 140, y: 450 });
  const [heroFacing, setHeroFacing] = useState<'left' | 'right'>('right');
  const [heroWalking, setHeroWalking] = useState<boolean>(false);
  const [chests, setChests] = useState<WorldChest[]>([]);
  const [worldCoins, setWorldCoins] = useState<WorldCoin[]>([]);
  const [activeChestId, setActiveChestId] = useState<string | null>(null);
  const [soloCoinsCount, setSoloCoinsCount] = useState<number>(0);
  const [soloStreak, setSoloStreak] = useState<number>(0);
  const [soloMaxStreak, setSoloMaxStreak] = useState<number>(0);
  const [storyBanner, setStoryBanner] = useState<string>('تمشَّ نحو أول صندوق كنز وافتحه!');
  const [nearNpc, setNearNpc] = useState<StoryNpc | null>(null);
  const [viewportSize, setViewportSize] = useState<{ w: number; h: number }>({ w: 1100, h: 620 });

  // Refs لحلقة المشي السلسة 60fps
  const heroPosRef = useRef<{ x: number; y: number }>({ x: 140, y: 450 });
  const walkTargetRef = useRef<{ x: number; y: number; chestId?: string } | null>(null);
  const keysPressedRef = useRef<Set<string>>(new Set());
  const dpadDirRef = useRef<{ dx: number; dy: number }>({ dx: 0, dy: 0 });
  const chestsRef = useRef<WorldChest[]>([]);
  const worldCoinsRef = useRef<WorldCoin[]>([]);
  const activeChestRef = useRef<string | null>(null);
  const stepSoundTickRef = useRef<number>(0);
  const playingLevelRef = useRef<number | null>(null);
  const playStyleRef = useRef<PlayStyle>('levels');
  const mathTrackRef = useRef<MathTrack>(initialTrack);
  const soloCoinsRef = useRef<number>(0);
  const levelRewardClaimedRef = useRef<boolean>(false);

  // حالة الوضع الزوجي (١ ضد ١)
  const [dualState, setDualState] = useState<[DualAdventureState, DualAdventureState] | null>(null);
  const dualStateRef = useRef<[DualAdventureState, DualAdventureState] | null>(null);
  const [dualWinner, setDualWinner] = useState<1 | 2 | null>(null);

  useEffect(() => {
    saveQuestProgress(questProgress);
  }, [questProgress]);

  useEffect(() => {
    playingLevelRef.current = playingLevelId;
  }, [playingLevelId]);

  useEffect(() => {
    playStyleRef.current = playStyle;
  }, [playStyle]);

  useEffect(() => {
    mathTrackRef.current = mathTrack;
  }, [mathTrack]);

  useEffect(() => {
    soloCoinsRef.current = soloCoinsCount;
  }, [soloCoinsCount]);

  useEffect(() => {
    chestsRef.current = chests;
  }, [chests]);

  useEffect(() => {
    worldCoinsRef.current = worldCoins;
  }, [worldCoins]);

  useEffect(() => {
    activeChestRef.current = activeChestId;
  }, [activeChestId]);

  useEffect(() => {
    dualStateRef.current = dualState;
  }, [dualState]);

  useEffect(() => {
    sounds.enabled = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    setMathTrack(initialTrack);
    setActiveLevelId(prev => {
      if (initialTrack === 'mul_div') {
        return Math.min(Math.max(1, prev), questProgress.includeOptional1112 ? 11 : 9);
      }
      return Math.min(Math.max(1, prev), 6);
    });
  }, [initialTrack, questProgress.includeOptional1112]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const updateSize = () => {
      if (viewportRef.current) {
        setViewportSize({
          w: viewportRef.current.clientWidth,
          h: viewportRef.current.clientHeight
        });
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [phase]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
  };

  // التحقق من فتح الشخصيات والإكسسوارات حسب التقدم والعملات
  const isSkinUnlocked = (skinId: ObbySkinId): boolean => {
    if (skinId === 'noob' || questProgress.teacherUnlockedAll) return true;
    const maxLvl = Math.max(questProgress.unlockedMulDivLevel, questProgress.unlockedAddSubLevel);
    if (skinId === 'neon') return maxLvl >= 2 || questProgress.totalCoins >= 200;
    if (skinId === 'crimson') return maxLvl >= 4 || questProgress.totalCoins >= 500;
    if (skinId === 'galaxy') return maxLvl >= 6 || questProgress.totalCoins >= 900;
    return false;
  };

  const isAccessoryUnlocked = (accId: ObbyAccessoryId): boolean => {
    if (accId === 'crown' || accId === 'visor' || questProgress.teacherUnlockedAll) return true;
    const maxLvl = Math.max(questProgress.unlockedMulDivLevel, questProgress.unlockedAddSubLevel);
    if (accId === 'headphones') return maxLvl >= 2 || questProgress.totalCoins >= 200;
    if (accId === 'wings') return maxLvl >= 4 || questProgress.totalCoins >= 500;
    return false;
  };

  const isLevelUnlocked = (track: MathTrack, levelId: number): boolean => {
    if (questProgress.teacherUnlockedAll) return true;
    if (track === 'mul_div') {
      const def = MUL_DIV_LEVELS.find(l => l.id === levelId);
      if (def?.optional) {
        if (!questProgress.includeOptional1112) return false;
        if (levelId === 10) {
          return questProgress.unlockedMulDivLevel >= 10 || (questProgress.mulDivStars[9] || 0) > 0;
        }
        if (levelId === 11) {
          return questProgress.unlockedMulDivLevel >= 11 || (questProgress.mulDivStars[10] || 0) > 0;
        }
      }
      return levelId <= questProgress.unlockedMulDivLevel;
    }
    return levelId <= questProgress.unlockedAddSubLevel;
  };

  const buildQuestionsList = useCallback(
    (count: number, overrideLevelId?: number | null): GeneratedMathQuestion[] => {
      if (overrideLevelId && playStyle === 'levels') {
        if (mathTrack === 'mul_div') {
          const lvl = MUL_DIV_LEVELS.find(l => l.id === overrideLevelId) || MUL_DIV_LEVELS[0];
          // إذا اختار المعلم جدول 11 أو 12 يكون الحد الأقصى متاحاً تلقائياً عبر generateMulDivQuestions
          return generateMulDivQuestions([lvl.table], mulDivOp, count, 4);
        }
        const lvl = ADD_SUB_LEVELS.find(l => l.id === overrideLevelId) || ADD_SUB_LEVELS[0];
        return generateAddSubQuestions(lvl.config, count, 4);
      }

      if (mathTrack === 'mul_div') {
        return generateMulDivQuestions(selectedTables, mulDivOp, count, 4);
      }
      return generateAddSubQuestions(addSubConfig, count, 4);
    },
    [playStyle, mathTrack, selectedTables, mulDivOp, addSubConfig]
  );

  // إتمام المرحلة وحفظ التقدم وفتح الجدول/المستوى التالي
  const recordSoloVictory = useCallback(
    (stars: number) => {
      if (levelRewardClaimedRef.current) return;
      levelRewardClaimedRef.current = true;

      const earnedCoins = soloCoinsRef.current;
      const lvlId = playingLevelRef.current;

      if (playStyleRef.current === 'levels' && lvlId !== null) {
        const currentTrack = mathTrackRef.current;
        setQuestProgress(prev => {
          if (currentTrack === 'mul_div') {
            const maxAllowed = prev.includeOptional1112 ? 11 : 9;
            const prevMaxUnlocked = prev.unlockedMulDivLevel;
            const nextUnlocked = Math.min(maxAllowed, Math.max(prevMaxUnlocked, lvlId + 1));
            if (nextUnlocked > prevMaxUnlocked) {
              const unlockedDef = MUL_DIV_LEVELS.find(l => l.id === nextUnlocked);
              if (unlockedDef) {
                setJustUnlockedLabel(`جدول ${toHindi(unlockedDef.table)} · ${unlockedDef.worldName}`);
              }
            } else {
              setJustUnlockedLabel(null);
            }
            return {
              ...prev,
              unlockedMulDivLevel: nextUnlocked,
              mulDivStars: {
                ...prev.mulDivStars,
                [lvlId]: Math.max(prev.mulDivStars[lvlId] || 0, stars)
              },
              totalCoins: prev.totalCoins + earnedCoins
            };
          } else {
            const prevMaxUnlocked = prev.unlockedAddSubLevel;
            const nextUnlocked = Math.min(6, Math.max(prevMaxUnlocked, lvlId + 1));
            if (nextUnlocked > prevMaxUnlocked) {
              const unlockedDef = ADD_SUB_LEVELS.find(l => l.id === nextUnlocked);
              if (unlockedDef) {
                setJustUnlockedLabel(`${unlockedDef.title} · ${unlockedDef.worldName}`);
              }
            } else {
              setJustUnlockedLabel(null);
            }
            return {
              ...prev,
              unlockedAddSubLevel: nextUnlocked,
              addSubStars: {
                ...prev.addSubStars,
                [lvlId]: Math.max(prev.addSubStars[lvlId] || 0, stars)
              },
              totalCoins: prev.totalCoins + earnedCoins
            };
          }
        });
      } else {
        setJustUnlockedLabel(null);
        setQuestProgress(prev => ({
          ...prev,
          totalCoins: prev.totalCoins + earnedCoins
        }));
      }

      onStageComplete?.(stars);
    },
    [onStageComplete]
  );

  // بدء المغامرة (يدعم بدء مستوى محدد مباشرة من الخريطة أو الانتقال من شاشة الفوز)
  const startAdventure = (overrideLevelId?: number) => {
    sounds.playTap();
    setMistakes([]);
    setJustUnlockedLabel(null);
    levelRewardClaimedRef.current = false;

    const effectiveStyle = overrideLevelId !== undefined ? 'levels' : playStyle;
    const effectiveMode: PlayerMode = effectiveStyle === 'levels' ? 'solo' : playerMode;
    const chosenLevelId =
      effectiveStyle === 'levels' ? (overrideLevelId ?? activeLevelId) : null;

    if (effectiveStyle === 'levels' && chosenLevelId !== null) {
      setPlayStyle('levels');
      setPlayerMode('solo');
      setActiveLevelId(chosenLevelId);
      setPlayingLevelId(chosenLevelId);
    } else {
      setPlayingLevelId(null);
    }

    const levelChestTotal: ChestCount =
      effectiveStyle === 'levels'
        ? mathTrack === 'mul_div'
          ? 10
          : 9
        : chestCount;

    if (effectiveMode === 'solo') {
      const qs = buildQuestionsList(levelChestTotal, chosenLevelId);
      const world = buildAdventureWorld(qs);
      heroPosRef.current = { x: 130, y: 450 };
      walkTargetRef.current = null;
      setHeroPos({ x: 130, y: 450 });
      setHeroFacing('right');
      setHeroWalking(false);
      setChests(world.chests);
      chestsRef.current = world.chests;
      setWorldCoins(world.coins);
      worldCoinsRef.current = world.coins;
      setActiveChestId(null);
      setSoloCoinsCount(0);
      soloCoinsRef.current = 0;
      setSoloStreak(0);
      setSoloMaxStreak(0);

      let introBanner = 'الفصل ١: تمشَّ في القرية وافتح صناديقها لفتح جسر الوادي!';
      if (effectiveStyle === 'levels' && chosenLevelId !== null) {
        if (mathTrack === 'mul_div') {
          const lvl = MUL_DIV_LEVELS.find(l => l.id === chosenLevelId);
          if (lvl) {
            introBanner = `المستوى ${toHindi(lvl.id)} (${lvl.worldName}): افتح صناديق جدول ${toHindi(lvl.table)} للوصول للتاج!`;
          }
        } else {
          const lvl = ADD_SUB_LEVELS.find(l => l.id === chosenLevelId);
          if (lvl) {
            introBanner = `المستوى ${toHindi(lvl.id)} (${lvl.title}): افتح جميع الصناديق لفتح المستوى التالي!`;
          }
        }
      }

      setNearNpc(STORY_NPCS[0]);
      setStoryBanner(introBanner);
      setPhase('playing');
      playQuestAudio('unlock', soundEnabled);
    } else {
      const q1 = buildQuestionsList(chestCount, null);
      const q2 = buildQuestionsList(chestCount, null);
      const initialDual: [DualAdventureState, DualAdventureState] = [
        {
          name: p1Name.trim() || 'البطل ١',
          x: 95,
          y: DUAL_H / 2,
          targetX: null,
          targetY: null,
          facing: 'right',
          walking: false,
          chests: buildDualWorldChests(q1),
          activeChestId: null,
          coins: 0,
          streak: 0,
          crownReached: false,
          toast: null
        },
        {
          name: p2Name.trim() || 'البطل ٢',
          x: 95,
          y: DUAL_H / 2,
          targetX: null,
          targetY: null,
          facing: 'right',
          walking: false,
          chests: buildDualWorldChests(q2),
          activeChestId: null,
          coins: 0,
          streak: 0,
          crownReached: false,
          toast: null
        }
      ];
      setDualWinner(null);
      setDualState(initialDual);
      dualStateRef.current = initialDual;
      setPhase('playing');
      playQuestAudio('unlock', soundEnabled);
    }
  };

  // مستمعو لوحة المفاتيح للمشي بالأسهم أو WASD في الوضع الفردي
  useEffect(() => {
    if (phase !== 'playing' || playerMode !== 'solo') return;

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(key)) {
        e.preventDefault();
        keysPressedRef.current.add(key);
        walkTargetRef.current = null;
      } else if (activeChestRef.current) {
        const idx = ['1', '2', '3', '4'].indexOf(key);
        if (idx !== -1) {
          const chest = chestsRef.current.find(c => c.id === activeChestRef.current);
          if (chest && chest.question.options[idx] !== undefined) {
            handleSoloChestAnswer(chest.id, chest.question.options[idx]);
          }
        } else if (key === 'escape') {
          setActiveChestId(null);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysPressedRef.current.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      keysPressedRef.current.clear();
    };
  });

  // حلقة الحركة الفيزيائية 60fps للوضع الفردي
  useEffect(() => {
    if (phase !== 'playing' || playerMode !== 'solo') return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!activeChestRef.current) {
        const keys = keysPressedRef.current;
        const dpad = dpadDirRef.current;
        let vx = 0;
        let vy = 0;

        if (keys.has('arrowright') || keys.has('d')) vx += 1;
        if (keys.has('arrowleft') || keys.has('a')) vx -= 1;
        if (keys.has('arrowdown') || keys.has('s')) vy += 1;
        if (keys.has('arrowup') || keys.has('w')) vy -= 1;

        vx += dpad.dx;
        vy += dpad.dy;

        const pos = { ...heroPosRef.current };
        let moving = false;

        if (vx !== 0 || vy !== 0) {
          const len = Math.hypot(vx, vy) || 1;
          vx /= len;
          vy /= len;
          pos.x += vx * 330 * dt;
          pos.y += vy * 330 * dt;
          moving = true;
          if (Math.abs(vx) > 0.05) setHeroFacing(vx >= 0 ? 'right' : 'left');
        } else if (walkTargetRef.current) {
          const tgt = walkTargetRef.current;
          const dx = tgt.x - pos.x;
          const dy = tgt.y - pos.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= 10) {
            pos.x = tgt.x;
            pos.y = tgt.y;
            const arrivedChestId = tgt.chestId;
            walkTargetRef.current = null;
            moving = false;
            if (arrivedChestId) {
              const targetChest = chestsRef.current.find(c => c.id === arrivedChestId);
              if (targetChest && !targetChest.opened) {
                playQuestAudio('chest_open', soundEnabled);
                setActiveChestId(arrivedChestId);
              }
            }
          } else {
            pos.x += (dx / dist) * 360 * dt;
            pos.y += (dy / dist) * 360 * dt;
            moving = true;
            if (Math.abs(dx) > 4) setHeroFacing(dx >= 0 ? 'right' : 'left');
          }
        }

        // التحقق من بوابات المناطق (لا يمر للمنطقة ٢ قبل فتح صناديق المنطقة ١)
        const currentChests = chestsRef.current;
        const zone1Done = currentChests.filter(c => c.zone === 1).every(c => c.opened);
        const zone2Done = currentChests.filter(c => c.zone === 2).every(c => c.opened);
        const allDone = currentChests.every(c => c.opened);

        if (!zone1Done && pos.x > ZONE1_MAX_X - 24) {
          pos.x = ZONE1_MAX_X - 24;
          walkTargetRef.current = null;
          setStoryBanner('البوابة مقفلة! افتح جميع صناديق القرية أولاً للعبور للوادي.');
        } else if (!zone2Done && pos.x > ZONE2_MAX_X - 24) {
          pos.x = ZONE2_MAX_X - 24;
          walkTargetRef.current = null;
          setStoryBanner('بوابة القلعة مقفلة! افتح جميع صناديق الوادي أولاً.');
        }

        pos.x = Math.max(55, Math.min(WORLD_W - 55, pos.x));
        pos.y = Math.max(120, Math.min(WORLD_H - 65, pos.y));

        heroPosRef.current = pos;
        setHeroPos(pos);
        setHeroWalking(moving);

        if (moving) {
          stepSoundTickRef.current += dt;
          if (stepSoundTickRef.current >= 0.28) {
            stepSoundTickRef.current = 0;
            playQuestAudio('step', soundEnabled);
          }
        }

        // فحص القرب التلقائي من أي صندوق مغلق (عند المشي بالأسهم/اللمس)
        for (const ch of currentChests) {
          if (!ch.opened && Math.hypot(ch.x - pos.x, ch.y - pos.y) < 52) {
            walkTargetRef.current = null;
            setHeroWalking(false);
            playQuestAudio('chest_open', soundEnabled);
            setActiveChestId(ch.id);
            break;
          }
        }

        // جمع عملات روبكس عند المرور فوقها
        const coinsList = worldCoinsRef.current;
        let collectedAny = false;
        const updatedCoins = coinsList.map(c => {
          if (!c.collected && Math.hypot(c.x - pos.x, c.y - pos.y) < 46) {
            collectedAny = true;
            return { ...c, collected: true };
          }
          return c;
        });
        if (collectedAny) {
          worldCoinsRef.current = updatedCoins;
          setWorldCoins(updatedCoins);
          setSoloCoinsCount(prev => prev + 15);
          playQuestAudio('coin', soundEnabled);
        }

        // فحص القرب من المرشدين لتحديث فقاعة القصة
        const closestNpc = STORY_NPCS.find(n => Math.hypot(n.x - pos.x, n.y - pos.y) < 120) || null;
        setNearNpc(closestNpc);

        // فحص الوصول إلى التاج النهائي بعد فتح جميع الصناديق
        if (allDone && Math.hypot(CROWN_POS.x - pos.x, CROWN_POS.y - pos.y) < 68) {
          walkTargetRef.current = null;
          setHeroWalking(false);
          playQuestAudio('crown', soundEnabled);
          confetti({ particleCount: 140, spread: 90, origin: { y: 0.5 } });
          const firstTryCount = currentChests.filter(c => c.firstTry).length;
          const ratio = currentChests.length > 0 ? firstTryCount / currentChests.length : 1;
          const stars = ratio >= 0.85 ? 3 : ratio >= 0.6 ? 2 : 1;
          recordSoloVictory(stars);
          setPhase('finished');
          return;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, playerMode, soundEnabled, recordSoloVictory]);

  // حلقة المشي في الوضع الزوجي (١ ضد ١ — يمشي اللاعب تلقائياً للصندوق الذي نقره)
  useEffect(() => {
    if (phase !== 'playing' || playerMode !== 'dual') return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const current = dualStateRef.current;
      if (current) {
        let changed = false;
        const next: [DualAdventureState, DualAdventureState] = [
          { ...current[0] },
          { ...current[1] }
        ];

        ([0, 1] as const).forEach(idx => {
          const p = next[idx];
          if (p.targetX !== null && p.targetY !== null && !p.activeChestId && !p.crownReached) {
            const dx = p.targetX - p.x;
            const dy = p.targetY - p.y;
            const dist = Math.hypot(dx, dy);
            changed = true;
            if (dist <= 10) {
              p.x = p.targetX;
              p.y = p.targetY;
              p.targetX = null;
              p.targetY = null;
              p.walking = false;

              const hitChest = p.chests.find(
                c => !c.opened && Math.hypot(c.x - p.x, c.y - p.y) < 42
              );
              if (hitChest) {
                playQuestAudio('chest_open', soundEnabled);
                p.activeChestId = hitChest.id;
              } else if (
                p.chests.every(c => c.opened) &&
                Math.hypot(DUAL_CROWN_X - p.x, DUAL_H / 2 - p.y) < 55
              ) {
                p.crownReached = true;
                playQuestAudio('crown', soundEnabled);
                confetti({ particleCount: 140, spread: 85, origin: { y: 0.5 } });
                setDualWinner(idx === 0 ? 1 : 2);
                onStageComplete?.(3);
                window.setTimeout(() => setPhase('finished'), 850);
              }
            } else {
              p.x += (dx / dist) * 320 * dt;
              p.y += (dy / dist) * 320 * dt;
              p.walking = true;
              p.facing = dx >= 0 ? 'right' : 'left';
            }
          }
        });

        if (changed) {
          dualStateRef.current = next;
          setDualState(next);
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, playerMode, soundEnabled, onStageComplete]);

  // التحقق من إجابة الصندوق المفتوح في الوضع الفردي
  const handleSoloChestAnswer = (chestId: string, optionValue: number) => {
    const chest = chestsRef.current.find(c => c.id === chestId);
    if (!chest || chest.opened || chest.wrongOptions.includes(optionValue)) return;

    if (optionValue === chest.question.answer) {
      const nextStreak = soloStreak + 1;
      const bonus = 40 + (nextStreak >= 3 ? 20 : 0);
      const updated = chestsRef.current.map(c =>
        c.id === chestId ? { ...c, opened: true } : c
      );
      chestsRef.current = updated;
      setChests(updated);
      setSoloCoinsCount(prev => prev + bonus);
      setSoloStreak(nextStreak);
      setSoloMaxStreak(prev => Math.max(prev, nextStreak));
      setActiveChestId(null);

      const zone1Done = updated.filter(c => c.zone === 1).every(c => c.opened);
      const zone2Done = updated.filter(c => c.zone === 2).every(c => c.opened);
      const allDone = updated.every(c => c.opened);

      if (allDone) {
        playQuestAudio('unlock', soundEnabled);
        setStoryBanner('فتحت جميع الصناديق! تمشَّ إلى التاج الذهبي في القلعة لتنتصر!');
        // إرسال إشارة بصرية: يمكن للبطل المشي نحو التاج أو الضغط على زر الانتقال السريع
      } else if (zone2Done && chest.zone === 2) {
        playQuestAudio('unlock', soundEnabled);
        setStoryBanner('الفصل ٣: فُتحت بوابة قلعة التاج الذهبي! تقدّم للأمام!');
      } else if (zone1Done && chest.zone === 1) {
        playQuestAudio('unlock', soundEnabled);
        setStoryBanner('الفصل ٢: فُتح جسر وادي الكريستال! اعبر الآن!');
      } else {
        playQuestAudio('coin', soundEnabled);
        setStoryBanner('رائع! تمشَّ نحو الصندوق التالي لفتح المزيد من الكنوز.');
      }
    } else {
      playQuestAudio('wrong', soundEnabled);
      setSoloStreak(0);
      setMistakes(prev => {
        if (prev.some(m => m.question === chest.question.text)) return prev;
        return [
          ...prev,
          {
            player: p1Name,
            question: chest.question.text,
            correctAnswer: chest.question.answer
          }
        ];
      });
      const updated = chestsRef.current.map(c =>
        c.id === chestId
          ? {
              ...c,
              firstTry: false,
              wrongOptions: [...c.wrongOptions, optionValue]
            }
          : c
      );
      chestsRef.current = updated;
      setChests(updated);
    }
  };

  // التحقق من إجابة الصندوق في الوضع الزوجي
  const handleDualChestAnswer = (playerIdx: 0 | 1, chestId: string, optionValue: number) => {
    const current = dualStateRef.current;
    if (!current || dualWinner !== null) return;
    const p = current[playerIdx];
    const chest = p.chests.find(c => c.id === chestId);
    if (!chest || chest.opened || chest.wrongOptions.includes(optionValue)) return;

    const updated: [DualAdventureState, DualAdventureState] = [{ ...current[0] }, { ...current[1] }];

    if (optionValue === chest.question.answer) {
      const nextStreak = p.streak + 1;
      const newChests = p.chests.map(c => (c.id === chestId ? { ...c, opened: true } : c));
      const allOpened = newChests.every(c => c.opened);
      playQuestAudio(allOpened ? 'unlock' : 'coin', soundEnabled);

      updated[playerIdx] = {
        ...p,
        chests: newChests,
        activeChestId: null,
        coins: p.coins + 40,
        streak: nextStreak,
        toast: {
          id: `t-${Date.now()}`,
          text: allOpened ? 'اذهب للتاج الآن! 👑' : 'فُتح الصندوق! +٤٠',
          ok: true
        }
      };

      // إنهاء تلقائي بالذهاب للتاج أو اختيار اللاعب للصندوق التالي
      if (allOpened) {
        updated[playerIdx].targetX = DUAL_CROWN_X;
        updated[playerIdx].targetY = DUAL_H / 2;
      }
    } else {
      playQuestAudio('wrong', soundEnabled);
      setMistakes(prev => [
        ...prev,
        {
          player: p.name,
          question: chest.question.text,
          correctAnswer: chest.question.answer
        }
      ]);
      updated[playerIdx] = {
        ...p,
        streak: 0,
        chests: p.chests.map(c =>
          c.id === chestId
            ? { ...c, firstTry: false, wrongOptions: [...c.wrongOptions, optionValue] }
            : c
        ),
        toast: { id: `t-${Date.now()}`, text: 'حاول خياراً آخر!', ok: false }
      };
    }

    dualStateRef.current = updated;
    setDualState(updated);
  };

  // توجيه الشخصية بنقرة على الخريطة الفردية
  const handleWorldClick = (e: React.MouseEvent<HTMLElement>, camX: number, camY: number) => {
    if (activeChestId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left + camX;
    const clickY = e.clientY - rect.top + camY;

    // هل نقر قريباً من صندوق غير مفتوح؟
    const nearChest = chests.find(
      c => !c.opened && Math.hypot(c.x - clickX, c.y - clickY) < 55
    );
    if (nearChest) {
      walkTargetRef.current = { x: nearChest.x, y: nearChest.y, chestId: nearChest.id };
      return;
    }

    walkTargetRef.current = { x: clickX, y: clickY };
  };

  // زر المساعدة السريع: مشي تلقائي لأقرب صندوق مغلق أو للتاج
  const walkToNearestObjective = () => {
    if (activeChestId) return;
    const remaining = chests.filter(c => !c.opened);
    if (remaining.length === 0) {
      walkTargetRef.current = { x: CROWN_POS.x, y: CROWN_POS.y };
      return;
    }
    const zone1Done = chests.filter(c => c.zone === 1).every(c => c.opened);
    const zone2Done = chests.filter(c => c.zone === 2).every(c => c.opened);
    const allowedChests = remaining.filter(
      c => c.zone === 1 || (c.zone === 2 && zone1Done) || (c.zone === 3 && zone2Done)
    );
    const pool = allowedChests.length > 0 ? allowedChests : remaining;
    pool.sort(
      (a, b) =>
        Math.hypot(a.x - heroPos.x, a.y - heroPos.y) -
        Math.hypot(b.x - heroPos.x, b.y - heroPos.y)
    );
    const target = pool[0];
    if (target) {
      walkTargetRef.current = { x: target.x, y: target.y, chestId: target.id };
    }
  };

  // بيانات المستوى الحالي إذا كان في طور المستويات
  const currentMulDivDef =
    mathTrack === 'mul_div' && playingLevelId
      ? MUL_DIV_LEVELS.find(l => l.id === playingLevelId) || null
      : null;
  const currentAddSubDef =
    mathTrack === 'add_sub' && playingLevelId
      ? ADD_SUB_LEVELS.find(l => l.id === playingLevelId) || null
      : null;

  const currentZone1Gradient =
    currentMulDivDef?.zone1Class ||
    currentAddSubDef?.zone1Class ||
    'from-emerald-600 via-green-600 to-emerald-700';

  const getActiveLevelLabel = (): string | null => {
    if (playStyle !== 'levels' || !playingLevelId) return null;
    if (mathTrack === 'mul_div' && currentMulDivDef) {
      return `المستوى ${toHindi(currentMulDivDef.id)} · جدول ${toHindi(currentMulDivDef.table)}`;
    }
    if (mathTrack === 'add_sub' && currentAddSubDef) {
      return `المستوى ${toHindi(currentAddSubDef.id)} · ${currentAddSubDef.title}`;
    }
    return null;
  };

  const getNextPlayableLevelId = (): number | null => {
    if (playStyle !== 'levels' || !playingLevelId) return null;
    if (mathTrack === 'mul_div') {
      const maxId = questProgress.includeOptional1112 ? 11 : 9;
      return playingLevelId < maxId ? playingLevelId + 1 : null;
    }
    return playingLevelId < 6 ? playingLevelId + 1 : null;
  };

  // =========================================================================
  // شاشة الإعداد والتخصيص وخريطة فتح الجداول
  // =========================================================================
  if (phase === 'setup') {
    const selectedMulDivDef = MUL_DIV_LEVELS.find(l => l.id === activeLevelId) || MUL_DIV_LEVELS[0];
    const selectedAddSubDef = ADD_SUB_LEVELS.find(l => l.id === activeLevelId) || ADD_SUB_LEVELS[0];
    const coreMulDivLevels = MUL_DIV_LEVELS.filter(l => !l.optional);
    const optionalMulDivLevels = MUL_DIV_LEVELS.filter(l => l.optional);

    const unlockedCountText =
      mathTrack === 'mul_div'
        ? `${toHindi(Math.min(questProgress.teacherUnlockedAll ? 9 : questProgress.unlockedMulDivLevel, 9))} من ${toHindi(9)}`
        : `${toHindi(questProgress.teacherUnlockedAll ? 6 : questProgress.unlockedAddSubLevel)} من ${toHindi(6)}`;

    return (
      <div
        ref={containerRef}
        className="h-screen overflow-hidden bg-slate-950 text-white font-sans flex flex-col justify-between dir-rtl relative"
      >
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_rgba(56,189,248,0.18),_transparent_60%),radial-gradient(ellipse_at_bottom,_rgba(245,158,11,0.12),_transparent_60%)] pointer-events-none" />

        <header className="relative z-10 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md px-4 py-2 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                onBack();
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>{backLabel}</span>
            </button>
            <div className="flex items-center gap-2">
              <Crown className="w-4 h-4 text-amber-400 shrink-0" />
              <h1 className="text-sm sm:text-base font-black text-white font-['El_Messiri',serif] whitespace-nowrap">
                مرحلة {toHindi(stageNumber)} · مغامرة كنوز روبلوكس
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2 text-xs text-slate-300 font-bold tabular-nums">
              <span className="text-amber-400 font-mono">{toHindi(questProgress.totalCoins)} R$</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>المراحل المفتوحة: {unlockedCountText}</span>
            </div>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="relative z-10 flex-1 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="w-full max-w-6xl bg-slate-900/95 border border-slate-800 rounded-2xl p-3 sm:p-4 shadow-2xl grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* العمود الأيمن: نمط المغامرة والشخصية */}
            <div className="lg:col-span-5 flex flex-col justify-between space-y-2.5">
              {/* التبديل بين طور المستويات وطور اللعب الحر/الثنائي */}
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    sounds.playTap();
                    setPlayStyle('levels');
                    setPlayerMode('solo');
                  }}
                  className={`py-2 px-2 rounded-lg font-black text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    playStyle === 'levels'
                      ? 'bg-emerald-500 text-slate-950 shadow'
                      : 'text-slate-300 hover:text-white hover:bg-slate-900'
                  }`}
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  <span>مستويات وفتح الجداول</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playTap();
                    setPlayStyle('free');
                  }}
                  className={`py-2 px-2 rounded-lg font-black text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                    playStyle === 'free'
                      ? 'bg-amber-500 text-slate-950 shadow'
                      : 'text-slate-300 hover:text-white hover:bg-slate-900'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>لعب حر / ثنائي (١ ضد ١)</span>
                </button>
              </div>

              {/* وضع فردي أو زوجي عند اختيار اللعب الحر */}
              {playStyle === 'free' ? (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setPlayerMode('solo');
                    }}
                    className={`py-2 px-3 rounded-xl border font-black text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      playerMode === 'solo'
                        ? 'bg-sky-500 text-slate-950 border-sky-300'
                        : 'bg-slate-950/70 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>مغامرة فردية حرة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setPlayerMode('dual');
                    }}
                    className={`py-2 px-3 rounded-xl border font-black text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      playerMode === 'dual'
                        ? 'bg-amber-500 text-slate-950 border-amber-300'
                        : 'bg-slate-950/70 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>سباق الصناديق (١ ضد ١)</span>
                  </button>
                </div>
              ) : (
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-2.5 text-xs text-slate-200 leading-relaxed">
                  افتح صناديق الجدول الحالي عبر ٣ مناطق للوصول إلى التاج الذهبي وفتح الجدول التالي تلقائياً داخل اللعبة.
                </div>
              )}

              {/* تخصيص الشخصية ومكافآت الفتح */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3 flex items-center gap-3">
                <div className="relative w-22 h-26 rounded-xl bg-gradient-to-b from-emerald-500/20 to-sky-900/40 border border-emerald-400/30 flex items-center justify-center shrink-0 overflow-hidden">
                  <RobloxAvatarSvg skin={p1Skin} accessory={p1Accessory} pose="walking" size={70} />
                </div>

                <div className="flex-1 space-y-2 min-w-0">
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="text"
                      value={p1Name}
                      onChange={e => setP1Name(e.target.value)}
                      maxLength={14}
                      placeholder="اسم البطل ١"
                      className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs font-bold text-white outline-none focus:border-sky-400"
                    />
                    {playStyle === 'free' && playerMode === 'dual' && (
                      <input
                        type="text"
                        value={p2Name}
                        onChange={e => setP2Name(e.target.value)}
                        maxLength={14}
                        placeholder="اسم البطل ٢"
                        className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs font-bold text-white outline-none focus:border-amber-400"
                      />
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-bold text-slate-400 shrink-0">الشخصية:</span>
                    <div className="grid grid-cols-4 gap-1 flex-1">
                      {(Object.keys(SKIN_PALETTES) as ObbySkinId[]).map(sId => {
                        const unlocked = isSkinUnlocked(sId);
                        return (
                          <button
                            key={sId}
                            type="button"
                            disabled={!unlocked}
                            title={unlocked ? SKIN_PALETTES[sId].label : `يُفتح عند: ${SKIN_PALETTES[sId].unlockHint}`}
                            onClick={() => {
                              if (!unlocked) return;
                              sounds.playTap();
                              setP1Skin(sId);
                            }}
                            className={`py-1 px-1 rounded-md text-[10px] font-black border flex items-center justify-center gap-0.5 whitespace-nowrap ${
                              !unlocked
                                ? 'bg-slate-900/50 border-slate-800/70 text-slate-600 cursor-not-allowed'
                                : p1Skin === sId
                                ? 'bg-sky-500/25 border-sky-400 text-sky-200 cursor-pointer'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white cursor-pointer'
                            }`}
                          >
                            {!unlocked && <Lock className="w-2.5 h-2.5 shrink-0" />}
                            <span>{SKIN_PALETTES[sId].label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-bold text-slate-400 shrink-0">الإضافة:</span>
                    <div className="grid grid-cols-4 gap-1 flex-1">
                      {ACCESSORIES.map(acc => {
                        const unlocked = isAccessoryUnlocked(acc.id);
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            disabled={!unlocked}
                            title={unlocked ? acc.label : `يُفتح عند: ${acc.unlockHint}`}
                            onClick={() => {
                              if (!unlocked) return;
                              sounds.playTap();
                              setP1Accessory(acc.id);
                            }}
                            className={`py-1 px-1 rounded-md text-[10px] font-black border flex items-center justify-center gap-0.5 whitespace-nowrap ${
                              !unlocked
                                ? 'bg-slate-900/50 border-slate-800/70 text-slate-600 cursor-not-allowed'
                                : p1Accessory === acc.id
                                ? 'bg-amber-500/25 border-amber-400 text-amber-200 cursor-pointer'
                                : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white cursor-pointer'
                            }`}
                          >
                            {!unlocked && <Lock className="w-2.5 h-2.5 shrink-0" />}
                            <span>{acc.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* إعدادات الصناديق أو شخصية اللاعب ٢ */}
              {playStyle === 'free' ? (
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-2 space-y-1">
                    <span className="text-[10px] font-black text-slate-400 block">عدد صناديق الكنز:</span>
                    <div className="grid grid-cols-3 gap-1">
                      {([6, 9, 12] as ChestCount[]).map(cnt => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => {
                            sounds.playTap();
                            setChestCount(cnt);
                          }}
                          className={`py-1 rounded-lg text-xs font-mono font-black border cursor-pointer ${
                            chestCount === cnt
                              ? 'bg-amber-500 text-slate-950 border-amber-300'
                              : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                          }`}
                        >
                          {toHindi(cnt)} صناديق
                        </button>
                      ))}
                    </div>
                  </div>

                  {playerMode === 'dual' ? (
                    <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-2 space-y-1">
                      <span className="text-[10px] font-black text-slate-400 block">شخصية اللاعب ٢:</span>
                      <div className="grid grid-cols-4 gap-1">
                        {(Object.keys(SKIN_PALETTES) as ObbySkinId[]).map(sId => (
                          <button
                            key={sId}
                            type="button"
                            onClick={() => {
                              sounds.playTap();
                              setP2Skin(sId);
                            }}
                            className={`py-1 rounded-lg text-[10px] font-black border cursor-pointer ${
                              p2Skin === sId
                                ? 'bg-rose-500 text-white border-rose-300'
                                : 'bg-slate-900 text-slate-300 border-slate-800 hover:bg-slate-800'
                            }`}
                          >
                            {SKIN_PALETTES[sId].label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-2 flex flex-col justify-center text-[10px] font-bold text-slate-300">
                      <span>التحكم: الأسهم / WASD</span>
                      <span className="text-sky-300 mt-0.5">أو المس أي صندوق أو طريق للمشي إليه</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-2.5 flex items-center justify-between gap-2 text-[11px] font-bold text-slate-300">
                  <span>التحكم: الأسهم / WASD أو باللمس</span>
                  <span className="text-emerald-300 font-mono tabular-nums">
                    {mathTrack === 'mul_div' ? '١٠ صناديق لكل جدول' : '٩ صناديق للمرحلة'}
                  </span>
                </div>
              )}
            </div>

            {/* العمود الأيسر: خريطة المستويات وفتح الجداول أو إعدادات اللعب الحر */}
            <div className="lg:col-span-7 flex flex-col justify-between space-y-2.5">
              {playStyle === 'levels' ? (
                <>
                  {/* اختيار المسار ونوع العملية */}
                  <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/80 border border-slate-800 rounded-xl p-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playTap();
                          setMathTrack('mul_div');
                          setActiveLevelId(
                            Math.min(
                              questProgress.unlockedMulDivLevel,
                              questProgress.includeOptional1112 ? 11 : 9
                            )
                          );
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer whitespace-nowrap ${
                          mathTrack === 'mul_div'
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-400 hover:text-white hover:bg-slate-900'
                        }`}
                      >
                        الضرب والقسمة
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          sounds.playTap();
                          setMathTrack('add_sub');
                          setActiveLevelId(Math.min(questProgress.unlockedAddSubLevel, 6));
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer whitespace-nowrap ${
                          mathTrack === 'add_sub'
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-400 hover:text-white hover:bg-slate-900'
                        }`}
                      >
                        الجمع والطرح
                      </button>
                    </div>

                    {mathTrack === 'mul_div' && (
                      <div className="flex items-center gap-1">
                        {[
                          { id: 'multi', label: 'ضرب (×)' },
                          { id: 'divi', label: 'قسمة (÷)' },
                          { id: 'mixed', label: 'مختلط' }
                        ].map(op => (
                          <button
                            key={op.id}
                            type="button"
                            onClick={() => {
                              sounds.playTap();
                              setMulDivOp(op.id as MulDivOpMode);
                            }}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-black cursor-pointer whitespace-nowrap ${
                              mulDivOp === op.id
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                            }`}
                          >
                            {op.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* شبكة المستويات */}
                  {mathTrack === 'mul_div' ? (
                    <div className="space-y-2">
                      <div className="grid grid-cols-3 gap-2">
                        {coreMulDivLevels.map(lvl => {
                          const unlocked = isLevelUnlocked('mul_div', lvl.id);
                          const stars = questProgress.mulDivStars[lvl.id] || 0;
                          const isSelected = activeLevelId === lvl.id;
                          return (
                            <button
                              key={lvl.id}
                              type="button"
                              disabled={!unlocked}
                              onClick={() => {
                                if (!unlocked) return;
                                sounds.playTap();
                                setActiveLevelId(lvl.id);
                              }}
                              className={`relative p-2.5 rounded-xl border text-right transition-all ${
                                !unlocked
                                  ? 'bg-slate-950/60 border-slate-800/80 text-slate-500 cursor-not-allowed opacity-70'
                                  : isSelected
                                  ? 'bg-emerald-500/20 border-emerald-400 text-white shadow-lg shadow-emerald-500/15 cursor-pointer'
                                  : 'bg-slate-950/85 border-slate-800 hover:border-slate-600 text-slate-200 cursor-pointer'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] font-mono font-black text-amber-300">
                                  مستوى {toHindi(lvl.id)}
                                </span>
                                {unlocked ? (
                                  stars > 0 ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                  ) : (
                                    <Unlock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                                  )
                                ) : (
                                  <Lock className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                                )}
                              </div>
                              <div className="text-sm sm:text-base font-black mt-0.5 whitespace-nowrap">
                                جدول {toHindi(lvl.table)}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate">{lvl.worldName}</div>
                              <div className="flex items-center gap-0.5 mt-1">
                                {[1, 2, 3].map(s => (
                                  <Star
                                    key={s}
                                    className={`w-3 h-3 ${
                                      s <= stars ? 'text-amber-400 fill-amber-400' : 'text-slate-700'
                                    }`}
                                  />
                                ))}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      {/* خيار جدولي ١١ و١٢ الاختياري */}
                      <div className="bg-slate-950/75 border border-slate-800 rounded-xl p-2 flex flex-wrap items-center justify-between gap-2">
                        <label className="flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={questProgress.includeOptional1112}
                            onChange={e => {
                              const checked = e.target.checked;
                              sounds.playTap();
                              setQuestProgress(prev => ({
                                ...prev,
                                includeOptional1112: checked
                              }));
                              if (!checked && activeLevelId > 9) {
                                setActiveLevelId(9);
                              }
                            }}
                            className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                          />
                          <span>تفعيل جداول التحدي الاختيارية (١١ و١٢)</span>
                        </label>

                        {questProgress.includeOptional1112 && (
                          <div className="flex items-center gap-1.5">
                            {optionalMulDivLevels.map(lvl => {
                              const unlocked = isLevelUnlocked('mul_div', lvl.id);
                              const isSelected = activeLevelId === lvl.id;
                              return (
                                <button
                                  key={lvl.id}
                                  type="button"
                                  disabled={!unlocked}
                                  onClick={() => {
                                    if (!unlocked) return;
                                    sounds.playTap();
                                    setActiveLevelId(lvl.id);
                                  }}
                                  className={`px-2.5 py-1 rounded-lg border text-xs font-black flex items-center gap-1 whitespace-nowrap ${
                                    !unlocked
                                      ? 'bg-slate-900 border-slate-800 text-slate-500 cursor-not-allowed'
                                      : isSelected
                                      ? 'bg-amber-500 text-slate-950 border-amber-300 cursor-pointer'
                                      : 'bg-slate-900 border-slate-700 text-amber-300 hover:border-amber-400 cursor-pointer'
                                  }`}
                                >
                                  {!unlocked && <Lock className="w-3 h-3" />}
                                  <span>جدول {toHindi(lvl.table)}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {ADD_SUB_LEVELS.map(lvl => {
                        const unlocked = isLevelUnlocked('add_sub', lvl.id);
                        const stars = questProgress.addSubStars[lvl.id] || 0;
                        const isSelected = activeLevelId === lvl.id;
                        return (
                          <button
                            key={lvl.id}
                            type="button"
                            disabled={!unlocked}
                            onClick={() => {
                              if (!unlocked) return;
                              sounds.playTap();
                              setActiveLevelId(lvl.id);
                            }}
                            className={`p-3 rounded-xl border text-right transition-all ${
                              !unlocked
                                ? 'bg-slate-950/60 border-slate-800/80 text-slate-500 cursor-not-allowed opacity-70'
                                : isSelected
                                ? 'bg-emerald-500/20 border-emerald-400 text-white shadow-lg shadow-emerald-500/15 cursor-pointer'
                                : 'bg-slate-950/85 border-slate-800 hover:border-slate-600 text-slate-200 cursor-pointer'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-[11px] font-mono font-black text-amber-300">
                                مستوى {toHindi(lvl.id)}
                              </span>
                              {unlocked ? (
                                stars > 0 ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                ) : (
                                  <Unlock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                                )
                              ) : (
                                <Lock className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                              )}
                            </div>
                            <div className="text-sm font-black mt-1">{lvl.title}</div>
                            <div className="text-[10px] text-slate-400">{lvl.worldName}</div>
                            <div className="flex items-center gap-0.5 mt-1.5">
                              {[1, 2, 3].map(s => (
                                <Star
                                  key={s}
                                  className={`w-3 h-3 ${
                                    s <= stars ? 'text-amber-400 fill-amber-400' : 'text-slate-700'
                                  }`}
                                />
                              ))}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* شريط أدوات المعلم وإعادة التقدم */}
                  <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playTap();
                        setQuestProgress(prev => ({
                          ...prev,
                          teacherUnlockedAll: !prev.teacherUnlockedAll
                        }));
                      }}
                      className="hover:text-amber-300 underline underline-offset-4 cursor-pointer"
                    >
                      {questProgress.teacherUnlockedAll
                        ? 'إرجاع وضع التدرج الطبيعي'
                        : 'فتح جميع المستويات (للمعلم)'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sounds.playTap();
                        setQuestProgress(DEFAULT_PROGRESS);
                        setActiveLevelId(1);
                      }}
                      className="hover:text-rose-300 underline underline-offset-4 cursor-pointer"
                    >
                      إعادة ضبط التقدم
                    </button>
                  </div>
                </>
              ) : (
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
              )}

              <button
                type="button"
                onClick={() => startAdventure()}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-400 via-sky-400 to-amber-400 hover:brightness-105 text-slate-950 font-black text-base shadow-xl shadow-emerald-500/20 transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>
                  {playStyle === 'levels'
                    ? mathTrack === 'mul_div'
                      ? `ابدأ المستوى ${toHindi(selectedMulDivDef.id)}: جدول ${toHindi(selectedMulDivDef.table)}`
                      : `ابدأ المستوى ${toHindi(selectedAddSubDef.id)}: ${selectedAddSubDef.title}`
                    : 'ابدأ رحلة البحث عن الكنوز'}
                </span>
              </button>
            </div>
          </div>
        </main>

        <footer className="relative z-10 py-1.5 text-center border-t border-slate-900 bg-slate-950/80 shrink-0">
          <span className="text-[11px] text-slate-300 font-bold">
            <span className="text-amber-400 font-black">أ/ أسامة إبراهيم</span>
          </span>
        </footer>
      </div>
    );
  }

  // =========================================================================
  // شاشة نهاية المغامرة والتتويج مع الانتقال المباشر للجدول التالي
  // =========================================================================
  if (phase === 'finished') {
    const firstTryCount = chests.filter(c => c.firstTry).length;
    const ratio = chests.length > 0 ? firstTryCount / chests.length : 1;
    const soloStars = ratio >= 0.85 ? 3 : ratio >= 0.6 ? 2 : 1;
    const soloAcc = chests.length > 0 ? Math.round((firstTryCount / chests.length) * 100) : 100;

    const nextLevelId = getNextPlayableLevelId();
    const nextLevelLabel =
      nextLevelId !== null
        ? mathTrack === 'mul_div'
          ? `الانتقال إلى جدول ${toHindi(MUL_DIV_LEVELS.find(l => l.id === nextLevelId)?.table || nextLevelId)}`
          : `الانتقال إلى: ${ADD_SUB_LEVELS.find(l => l.id === nextLevelId)?.title || ''}`
        : null;

    return (
      <div
        ref={containerRef}
        className="h-screen overflow-hidden bg-slate-950 text-white font-sans flex flex-col justify-between dir-rtl relative"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(251,191,36,0.22),_transparent_65%)] pointer-events-none" />

        <div className="relative z-10 flex-1 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="w-full max-w-xl bg-slate-900/95 backdrop-blur-md border-2 border-amber-400/50 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-4 text-center"
          >
            <div className="flex flex-col items-center">
              <RobloxAvatarSvg
                skin={playerMode === 'dual' && dualWinner === 2 ? p2Skin : p1Skin}
                accessory="crown"
                pose="celebrating"
                size={84}
              />
              <h2 className="text-xl sm:text-2xl font-black text-amber-300 font-['El_Messiri',serif] mt-1">
                {playerMode === 'solo'
                  ? `أحسنت يا ${p1Name}! استعدت تاج الكنوز!`
                  : `بطل المغامرة: ${dualWinner === 1 ? p1Name : p2Name}`}
              </h2>
              <span className="text-xs text-slate-300 font-bold mt-0.5">
                {getActiveLevelLabel()
                  ? `تم إتمام ${getActiveLevelLabel()} بنجاح`
                  : 'اكتملت القصة بفتح جميع الصناديق والوصول إلى التاج الملكي'}
              </span>
            </div>

            {justUnlockedLabel && (
              <div className="bg-emerald-500/15 border border-emerald-400/50 rounded-xl px-4 py-2 text-xs sm:text-sm font-black text-emerald-200 flex items-center justify-center gap-2">
                <Unlock className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>تم فتح مرحلة جديدة: {justUnlockedLabel}</span>
              </div>
            )}

            {playerMode === 'solo' ? (
              <>
                <div className="flex items-center justify-center gap-2 py-1">
                  {[1, 2, 3].map(idx => (
                    <Star
                      key={idx}
                      className={`w-8 h-8 ${
                        idx <= soloStars
                          ? 'text-amber-400 fill-amber-400 drop-shadow-[0_0_10px_rgba(251,191,36,0.7)]'
                          : 'text-slate-700'
                      }`}
                    />
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2.5 tabular-nums">
                  <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-2.5">
                    <span className="text-[11px] text-slate-400 font-bold block">عملات هذه الجولة</span>
                    <span className="text-lg font-black font-mono text-amber-400">
                      +{toHindi(soloCoinsCount)}
                    </span>
                  </div>
                  <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-2.5">
                    <span className="text-[11px] text-slate-400 font-bold block">فتح من أول محاولة</span>
                    <span className="text-lg font-black font-mono text-emerald-400">
                      {toHindi(soloAcc)}٪
                    </span>
                  </div>
                  <div className="bg-slate-950/85 border border-slate-800 rounded-xl p-2.5">
                    <span className="text-[11px] text-slate-400 font-bold block">رصيدك الكلي</span>
                    <span className="text-lg font-black font-mono text-sky-400">
                      {toHindi(questProgress.totalCoins)} R$
                    </span>
                  </div>
                </div>
              </>
            ) : (
              dualState && (
                <div className="grid grid-cols-2 gap-3">
                  {dualState.map((p, idx) => (
                    <div
                      key={idx}
                      className={`p-3 rounded-2xl border ${
                        dualWinner === idx + 1
                          ? 'bg-amber-500/15 border-amber-400'
                          : 'bg-slate-950/80 border-slate-800'
                      }`}
                    >
                      <span className="text-xs font-black text-white block">{p.name}</span>
                      <span className="text-sm font-mono font-black text-amber-300 block mt-1">
                        {toHindi(p.chests.filter(c => c.opened).length)} / {toHindi(chestCount)} صناديق
                      </span>
                      <span className="text-[11px] font-mono text-slate-400 block">
                        {toHindi(p.coins)} عملة
                      </span>
                    </div>
                  ))}
                </div>
              )
            )}

            {mistakes.length > 0 && (
              <div className="bg-slate-950/85 border border-rose-500/30 rounded-xl p-2.5 text-right max-h-24 overflow-y-auto">
                <span className="text-[11px] font-black text-rose-300 block mb-1">
                  مسائل الصناديق التي احتاجت محاولة إضافية ({toHindi(mistakes.length)}):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {mistakes.slice(0, 6).map((m, i) => (
                    <span
                      key={i}
                      dir="ltr"
                      className="text-[11px] font-mono font-bold bg-slate-900 px-2 py-0.5 rounded border border-slate-800 text-slate-200"
                    >
                      {m.question} = {toHindi(m.correctAnswer)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {nextLevelId !== null && nextLevelLabel && (
                <button
                  type="button"
                  onClick={() => startAdventure(nextLevelId)}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-sky-400 hover:brightness-105 text-slate-950 font-black text-sm flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-500/25 whitespace-nowrap"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{nextLevelLabel}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => startAdventure(playingLevelId ?? undefined)}
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>إعادة المرحلة</span>
              </button>
              <button
                type="button"
                onClick={() => setPhase('setup')}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <MapIcon className="w-4 h-4" />
                <span>خريطة الجداول</span>
              </button>
              <button
                type="button"
                onClick={onBack}
                className="px-4 py-2.5 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-700 font-bold text-sm flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ArrowRight className="w-4 h-4" />
                <span>{backLabel}</span>
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // شاشة اللعب الحقيقية: المشي في العالم + فتح الصناديق + قصة المراحل
  // =========================================================================
  const openedChestsCount = chests.filter(c => c.opened).length;
  const zone1Unlocked = chests.filter(c => c.zone === 1).every(c => c.opened);
  const zone2Unlocked = chests.filter(c => c.zone === 2).every(c => c.opened);
  const allChestsUnlocked = chests.length > 0 && openedChestsCount === chests.length;
  const activeChest = chests.find(c => c.id === activeChestId) || null;
  const activeLevelText = getActiveLevelLabel();

  // حساب موقع الكاميرا لتتبع البطل بسلاسة داخل العالم الفردي
  const camX = Math.max(0, Math.min(WORLD_W - viewportSize.w, heroPos.x - viewportSize.w / 2));
  const camY = Math.max(0, Math.min(WORLD_H - viewportSize.h, heroPos.y - viewportSize.h / 2));

  return (
    <div
      ref={containerRef}
      className="h-screen overflow-hidden bg-slate-950 text-white font-sans flex flex-col justify-between dir-rtl relative select-none"
    >
      {/* ترويسة اللعب المدمجة */}
      <header className="relative z-40 border-b border-slate-800/80 bg-slate-950/95 backdrop-blur-md px-3 sm:px-5 py-1.5 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPhase('setup')}
            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <ArrowRight className="w-3.5 h-3.5" />
            <span>خريطة الجداول</span>
          </button>
          <span className="text-xs sm:text-sm font-black text-amber-300 font-['El_Messiri',serif] whitespace-nowrap">
            {activeLevelText || 'مغامرة كنوز روبلوكس'}
          </span>
        </div>

        {playerMode === 'solo' ? (
          <div className="flex items-center gap-3 text-xs font-mono font-black">
            <span className="flex items-center gap-1 text-emerald-300">
              <KeyRound className="w-3.5 h-3.5" />
              <span>
                {toHindi(openedChestsCount)} / {toHindi(chests.length)} صناديق
              </span>
            </span>
            <span className="flex items-center gap-1 text-amber-300">
              <Coins className="w-3.5 h-3.5" />
              <span>{toHindi(soloCoinsCount)}</span>
            </span>
            {soloStreak >= 2 && (
              <span className="hidden sm:flex items-center gap-1 text-orange-400">
                <Flame className="w-3.5 h-3.5 fill-orange-400" />
                <span>×{toHindi(soloStreak)}</span>
              </span>
            )}
          </div>
        ) : (
          dualState && (
            <div className="flex items-center gap-3 text-xs font-mono font-black">
              <span className="text-sky-300">
                {dualState[0].name}: {toHindi(dualState[0].chests.filter(c => c.opened).length)}/
                {toHindi(chestCount)}
              </span>
              <span className="text-slate-600">|</span>
              <span className="text-rose-300">
                {dualState[1].name}: {toHindi(dualState[1].chests.filter(c => c.opened).length)}/
                {toHindi(chestCount)}
              </span>
            </div>
          )
        )}

        <div className="flex items-center gap-1.5">
          {playerMode === 'solo' && (
            <button
              type="button"
              onClick={walkToNearestObjective}
              className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-black flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title="يمشي البطل تلقائياً نحو أقرب صندوق غير مفتوح"
            >
              <Compass className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">توجيه لأقرب صندوق</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-amber-400" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      {/* =====================================================================
          الوضع الفردي: عالم استكشافي كامل بحركة حرة وكاميرا تتبع البطل
         ===================================================================== */}
      {playerMode === 'solo' ? (
        <main
          ref={viewportRef}
          dir="ltr"
          onClick={e => handleWorldClick(e, camX, camY)}
          className="relative flex-1 overflow-hidden bg-slate-950 cursor-crosshair"
        >
          {/* طبقة العالم المتحرك بالكاميرا */}
          <div
            style={{
              width: WORLD_W,
              height: WORLD_H,
              transform: `translate3d(${-camX}px, ${-camY}px, 0)`
            }}
            className="absolute top-0 left-0 will-change-transform"
          >
            {/* المنطقة ١: تتغير ألوانها حسب عالم الجدول الحالي */}
            <div
              style={{ left: 0, top: 0, width: ZONE1_MAX_X, height: WORLD_H }}
              className={`absolute bg-gradient-to-br ${currentZone1Gradient}`}
            >
              {/* نقش مربعات العشب بنمط روبلوكس */}
              <div
                className="absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    'linear-gradient(rgba(255,255,255,0.2) 2px, transparent 2px), linear-gradient(90deg, rgba(255,255,255,0.2) 2px, transparent 2px)',
                  backgroundSize: '64px 64px'
                }}
              />
              {/* بحيرة صغيرة متلألئة */}
              <div className="absolute left-[130px] top-[610px] w-44 h-28 rounded-3xl bg-sky-400/80 border-4 border-sky-200/60 shadow-inner" />
            </div>

            {/* المنطقة ٢: وادي الكريستال والحمم (x: 820..1620) */}
            <div
              style={{ left: ZONE1_MAX_X, top: 0, width: ZONE2_MAX_X - ZONE1_MAX_X, height: WORLD_H }}
              className="absolute bg-gradient-to-br from-slate-800 via-indigo-950 to-slate-900"
            >
              <div
                className="absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    'linear-gradient(rgba(56,189,248,0.25) 2px, transparent 2px), linear-gradient(90deg, rgba(56,189,248,0.25) 2px, transparent 2px)',
                  backgroundSize: '64px 64px'
                }}
              />
              {/* نهر حمم سطحي في أعلى وأسفل الوادي */}
              <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-orange-600/85 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-orange-600/85 to-transparent" />
            </div>

            {/* المنطقة ٣: قلعة التاج الذهبي (x: 1620..2400) */}
            <div
              style={{ left: ZONE2_MAX_X, top: 0, width: WORLD_W - ZONE2_MAX_X, height: WORLD_H }}
              className="absolute bg-gradient-to-br from-violet-950 via-purple-900 to-indigo-950"
            >
              <div
                className="absolute inset-0 opacity-25"
                style={{
                  backgroundImage:
                    'linear-gradient(rgba(251,191,36,0.25) 2px, transparent 2px), linear-gradient(90deg, rgba(251,191,36,0.25) 2px, transparent 2px)',
                  backgroundSize: '72px 72px'
                }}
              />
            </div>

            {/* الطريق الحجري الرئيسي الواصل عبر المراحل الثلاث */}
            <div
              style={{ left: 70, top: WORLD_H / 2 - 58, width: WORLD_W - 140, height: 116 }}
              className="absolute rounded-3xl bg-stone-500/55 border-y-4 border-stone-300/35 shadow-inner"
            />
            {/* مسارات فرعية للصناديق */}
            {chests.map(ch => (
              <div
                key={`path-${ch.id}`}
                style={{
                  left: ch.x - 18,
                  top: Math.min(ch.y, WORLD_H / 2),
                  width: 36,
                  height: Math.abs(ch.y - WORLD_H / 2)
                }}
                className="absolute bg-stone-400/40 rounded-full"
              />
            ))}

            {/* بوابة المنطقة ١ -> ٢ */}
            <div
              style={{ left: ZONE1_MAX_X - 18, top: 80, height: WORLD_H - 160 }}
              className={`absolute w-9 rounded-2xl border-2 flex flex-col items-center justify-center transition-all ${
                zone1Unlocked
                  ? 'bg-emerald-400/20 border-emerald-400/40'
                  : 'bg-rose-600/65 border-rose-300 shadow-[0_0_25px_rgba(244,63,94,0.8)]'
              }`}
            >
              {!zone1Unlocked && (
                <div className="bg-slate-950/90 px-2 py-2 rounded-xl border border-rose-300 text-center">
                  <Lock className="w-5 h-5 text-rose-300 mx-auto" />
                </div>
              )}
            </div>

            {/* بوابة المنطقة ٢ -> ٣ */}
            <div
              style={{ left: ZONE2_MAX_X - 18, top: 80, height: WORLD_H - 160 }}
              className={`absolute w-9 rounded-2xl border-2 flex flex-col items-center justify-center transition-all ${
                zone2Unlocked
                  ? 'bg-emerald-400/20 border-emerald-400/40'
                  : 'bg-amber-600/65 border-amber-300 shadow-[0_0_25px_rgba(245,158,11,0.8)]'
              }`}
            >
              {!zone2Unlocked && (
                <div className="bg-slate-950/90 px-2 py-2 rounded-xl border border-amber-300 text-center">
                  <Lock className="w-5 h-5 text-amber-300 mx-auto" />
                </div>
              )}
            </div>

            {/* أشجار وديكورات فوكسل */}
            <VoxelTree x={110} y={190} hue="green" />
            <VoxelTree x={370} y={155} hue="green" />
            <VoxelTree x={710} y={180} hue="teal" />
            <VoxelTree x={640} y={790} hue="green" />
            <VoxelTree x={980} y={175} hue="crystal" />
            <VoxelTree x={1520} y={170} hue="crystal" />
            <VoxelTree x={1750} y={175} hue="crystal" />
            <VoxelTree x={2270} y={240} hue="crystal" />

            {/* المرشدون القصصيون (NPCs) */}
            {STORY_NPCS.map(npc => (
              <div
                key={npc.id}
                style={{ left: npc.x, top: npc.y }}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center pointer-events-none"
              >
                <span className="mb-1 px-2 py-0.5 rounded-md bg-slate-950/85 text-amber-300 text-[10px] font-black border border-amber-400/40 whitespace-nowrap">
                  {npc.name}
                </span>
                <RobloxAvatarSvg skin={npc.skin} accessory="visor" pose="idle" size={62} />
              </div>
            ))}

            {/* عملات روبكس القابلة للجمع أثناء المشي */}
            {worldCoins.map(coin =>
              coin.collected ? null : (
                <motion.div
                  key={coin.id}
                  animate={{ y: [0, -7, 0], rotateY: [0, 180, 360] }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                  style={{ left: coin.x, top: coin.y }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-gradient-to-br from-yellow-300 to-amber-500 border-2 border-amber-900 flex items-center justify-center shadow-[0_0_12px_rgba(251,191,36,0.75)] pointer-events-none"
                >
                  <span className="text-[11px] font-black text-amber-950">R$</span>
                </motion.div>
              )
            )}

            {/* صناديق الكنز التفاعلية */}
            {chests.map((ch, idx) => (
              <button
                key={ch.id}
                type="button"
                onClick={e => {
                  e.stopPropagation();
                  if (!ch.opened) {
                    walkTargetRef.current = { x: ch.x, y: ch.y, chestId: ch.id };
                  }
                }}
                style={{ left: ch.x, top: ch.y }}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group cursor-pointer z-10"
              >
                {!ch.opened && (
                  <span className="mb-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black shadow border border-white whitespace-nowrap">
                    صندوق {toHindi(idx + 1)}
                  </span>
                )}
                <TreasureChestSvg opened={ch.opened} highlight={!ch.opened} size={70} />
              </button>
            ))}

            {/* التاج الذهبي النهائي في قلب القلعة */}
            <button
              type="button"
              onClick={e => {
                e.stopPropagation();
                walkTargetRef.current = { x: CROWN_POS.x, y: CROWN_POS.y };
              }}
              style={{ left: CROWN_POS.x, top: CROWN_POS.y }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer z-10"
            >
              <motion.div
                animate={{ y: [0, -10, 0], scale: allChestsUnlocked ? [1, 1.15, 1] : 1 }}
                transition={{ duration: 1.8, repeat: Infinity }}
                className={`p-4 rounded-3xl border-4 ${
                  allChestsUnlocked
                    ? 'bg-amber-400/35 border-yellow-300 shadow-[0_0_45px_rgba(251,191,36,0.9)]'
                    : 'bg-slate-900/65 border-slate-600 opacity-75'
                }`}
              >
                <Crown className="w-16 h-16 text-amber-300 fill-amber-400" />
              </motion.div>
              <span className="mt-1 px-3 py-0.5 rounded-lg bg-slate-950/90 text-amber-300 text-xs font-black border border-amber-400/50">
                {allChestsUnlocked ? 'المس التاج للفوز!' : 'تاج القلعة الملكي'}
              </span>
            </button>

            {/* علامة الوجهة عند النقر بالمشي */}
            {heroWalking && walkTargetRef.current && (
              <motion.div
                animate={{ scale: [0.8, 1.35, 0.8], opacity: [0.9, 0.35, 0.9] }}
                transition={{ duration: 0.7, repeat: Infinity }}
                style={{ left: walkTargetRef.current.x, top: walkTargetRef.current.y }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full border-4 border-sky-300 pointer-events-none"
              />
            )}

            {/* شخصية اللاعب الحقيقية أثناء التجوال */}
            <div
              style={{ left: heroPos.x, top: heroPos.y }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center pointer-events-none"
            >
              <span className="mb-0.5 px-2 py-0.5 rounded bg-slate-950/80 text-white text-[10px] font-black border border-sky-400/40 whitespace-nowrap">
                {p1Name}
              </span>
              <RobloxAvatarSvg
                skin={p1Skin}
                accessory={p1Accessory}
                pose={heroWalking ? 'walking' : 'idle'}
                facing={heroFacing}
                size={82}
              />
            </div>
          </div>

          {/* شريط القصة وإرشادات المرشد في أعلى الشاشة */}
          <div
            dir="rtl"
            className="absolute top-3 right-3 left-3 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 z-30 pointer-events-none flex flex-col items-center gap-1.5"
          >
            <div className="bg-slate-950/85 backdrop-blur-md border border-amber-400/40 rounded-xl px-4 py-1.5 shadow-xl text-xs sm:text-sm font-black text-amber-200 text-center">
              {nearNpc ? `${nearNpc.name}: ${nearNpc.message}` : storyBanner}
            </div>
          </div>

          {/* خريطة الرادار المصغرة (Mini-Map) لمتابعة الصناديق والبطل */}
          <div
            dir="rtl"
            className="hidden sm:block absolute bottom-3 left-3 z-30 w-52 h-24 bg-slate-950/85 backdrop-blur-md border border-white/20 rounded-xl p-1.5 shadow-2xl pointer-events-none"
          >
            <span className="text-[9px] font-black text-slate-300 block mb-0.5">
              خريطة العالم ({toHindi(openedChestsCount)}/{toHindi(chests.length)})
            </span>
            <div className="relative w-full h-16 bg-slate-900 rounded-lg overflow-hidden border border-slate-800">
              {chests.map(ch => (
                <span
                  key={`mm-${ch.id}`}
                  style={{ left: `${(ch.x / WORLD_W) * 100}%`, top: `${(ch.y / WORLD_H) * 100}%` }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-sm ${
                    ch.opened ? 'bg-emerald-400' : 'bg-amber-400 animate-pulse'
                  }`}
                />
              ))}
              <span
                style={{ left: `${(CROWN_POS.x / WORLD_W) * 100}%`, top: `${(CROWN_POS.y / WORLD_H) * 100}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-yellow-300 border border-amber-800"
              />
              <span
                style={{ left: `${(heroPos.x / WORLD_W) * 100}%`, top: `${(heroPos.y / WORLD_H) * 100}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-sky-400 border-2 border-white shadow"
              />
            </div>
          </div>

          {/* أزرار تحكم باللمس (D-Pad) للسبورة الذكية والأجهزة اللوحية */}
          <div
            dir="ltr"
            onClick={e => e.stopPropagation()}
            className="absolute bottom-3 right-3 z-30 grid grid-cols-3 gap-1 w-28 h-28 bg-slate-950/65 backdrop-blur-sm p-1.5 rounded-2xl border border-white/15"
          >
            <div />
            <button
              type="button"
              onPointerDown={() => {
                walkTargetRef.current = null;
                dpadDirRef.current = { dx: 0, dy: -1 };
              }}
              onPointerUp={() => (dpadDirRef.current = { dx: 0, dy: 0 })}
              onPointerLeave={() => (dpadDirRef.current = { dx: 0, dy: 0 })}
              className="rounded-lg bg-slate-800/90 active:bg-sky-500 text-white flex items-center justify-center cursor-pointer"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
            <div />

            <button
              type="button"
              onPointerDown={() => {
                walkTargetRef.current = null;
                dpadDirRef.current = { dx: -1, dy: 0 };
              }}
              onPointerUp={() => (dpadDirRef.current = { dx: 0, dy: 0 })}
              onPointerLeave={() => (dpadDirRef.current = { dx: 0, dy: 0 })}
              className="rounded-lg bg-slate-800/90 active:bg-sky-500 text-white flex items-center justify-center cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="rounded-lg bg-slate-900/70 flex items-center justify-center text-[9px] font-black text-slate-400">
              مشي
            </div>
            <button
              type="button"
              onPointerDown={() => {
                walkTargetRef.current = null;
                dpadDirRef.current = { dx: 1, dy: 0 };
              }}
              onPointerUp={() => (dpadDirRef.current = { dx: 0, dy: 0 })}
              onPointerLeave={() => (dpadDirRef.current = { dx: 0, dy: 0 })}
              className="rounded-lg bg-slate-800/90 active:bg-sky-500 text-white flex items-center justify-center cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
            </button>

            <div />
            <button
              type="button"
              onPointerDown={() => {
                walkTargetRef.current = null;
                dpadDirRef.current = { dx: 0, dy: 1 };
              }}
              onPointerUp={() => (dpadDirRef.current = { dx: 0, dy: 0 })}
              onPointerLeave={() => (dpadDirRef.current = { dx: 0, dy: 0 })}
              className="rounded-lg bg-slate-800/90 active:bg-sky-500 text-white flex items-center justify-center cursor-pointer"
            >
              <ArrowDown className="w-4 h-4" />
            </button>
            <div />
          </div>

          {/* نافذة لغز الصندوق المفتوح */}
          <AnimatePresence>
            {activeChest && (
              <motion.div
                dir="rtl"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={e => e.stopPropagation()}
                className="absolute inset-0 z-40 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
              >
                <motion.div
                  initial={{ scale: 0.85, y: 20 }}
                  animate={{ scale: 1, y: 0 }}
                  exit={{ scale: 0.9, opacity: 0 }}
                  className="w-full max-w-lg bg-slate-900 border-2 border-amber-400 rounded-3xl p-5 shadow-2xl space-y-4 relative text-center"
                >
                  <button
                    type="button"
                    onClick={() => setActiveChestId(null)}
                    className="absolute top-3 left-3 p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                    title="إغلاق والعودة للمشي"
                  >
                    <X className="w-4 h-4" />
                  </button>

                  <div className="flex flex-col items-center">
                    <TreasureChestSvg opened={false} highlight size={64} />
                    <span className="text-xs font-black text-amber-300 mt-1 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>حل المسألة لفتح الصندوق وكسب الكنز!</span>
                    </span>
                  </div>

                  <div
                    dir="ltr"
                    className="py-2 px-4 rounded-2xl bg-slate-950 border border-slate-800 text-4xl sm:text-5xl font-black font-mono text-white tracking-wider"
                  >
                    {activeChest.question.text} = <span className="text-amber-300">؟</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {activeChest.question.options.map((opt, oIdx) => {
                      const isWrong = activeChest.wrongOptions.includes(opt);
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          disabled={isWrong}
                          onClick={() => handleSoloChestAnswer(activeChest.id, opt)}
                          className={`min-h-[64px] py-3 px-4 rounded-2xl border-2 border-b-[5px] font-mono font-black text-3xl transition-all cursor-pointer active:scale-95 ${
                            isWrong
                              ? 'bg-rose-900/40 border-rose-500/50 text-rose-300/60 line-through cursor-not-allowed'
                              : 'bg-gradient-to-b from-sky-400 to-sky-500 hover:brightness-105 text-slate-950 border-sky-200 border-b-sky-800 shadow-lg'
                          }`}
                        >
                          {toHindi(opt)}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      ) : (
        /* ===================================================================
           الوضع الزوجي (١ ضد ١): خريطتان جانبيتان يمشي فيهما الطالبان للصناديق
           =================================================================== */
        dualState && (
          <main className="relative flex-1 overflow-hidden grid grid-cols-2 gap-0">
            {[0, 1].map(idx => {
              const pIdx = idx as 0 | 1;
              const p = dualState[pIdx];
              const skin = pIdx === 0 ? p1Skin : p2Skin;
              const acc = pIdx === 0 ? p1Accessory : p2Accessory;
              const openedCount = p.chests.filter(c => c.opened).length;
              const allOpened = openedCount === p.chests.length;
              const activeDualChest = p.chests.find(c => c.id === p.activeChestId) || null;

              return (
                <section
                  key={pIdx}
                  className={`relative flex flex-col justify-between overflow-hidden ${
                    pIdx === 0
                      ? 'border-l-2 border-white/20 bg-gradient-to-br from-emerald-700 via-emerald-800 to-indigo-950'
                      : 'bg-gradient-to-br from-teal-700 via-indigo-900 to-purple-950'
                  }`}
                >
                  {/* شريط معلومات المتسابق */}
                  <div className="relative z-20 m-2 bg-slate-950/85 backdrop-blur-md border border-white/20 rounded-xl px-3 py-1.5 flex items-center justify-between text-xs font-black">
                    <span className={pIdx === 0 ? 'text-sky-300' : 'text-rose-300'}>{p.name}</span>
                    <div className="flex items-center gap-2 font-mono">
                      <span className="text-amber-300">🪙 {toHindi(p.coins)}</span>
                      <span className="text-emerald-300">
                        {toHindi(openedCount)}/{toHindi(p.chests.length)} صناديق
                      </span>
                    </div>
                  </div>

                  {/* خريطة اللاعب التفاعلية: انقر أي صندوق أو نقطة ليمشي إليها البطل */}
                  <div
                    dir="ltr"
                    onClick={e => {
                      if (p.activeChestId || dualWinner !== null) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const rx = ((e.clientX - rect.left) / rect.width) * DUAL_W;
                      const ry = ((e.clientY - rect.top) / rect.height) * DUAL_H;
                      const updated: [DualAdventureState, DualAdventureState] = [
                        { ...dualState[0] },
                        { ...dualState[1] }
                      ];
                      updated[pIdx].targetX = rx;
                      updated[pIdx].targetY = ry;
                      dualStateRef.current = updated;
                      setDualState(updated);
                    }}
                    className="relative flex-1 m-2 mt-0 rounded-2xl border border-white/15 overflow-hidden cursor-pointer bg-slate-950/20"
                  >
                    {/* طريق مرصوف عبر الخريطة */}
                    <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 h-16 rounded-full bg-stone-400/25 border-y border-white/15 pointer-events-none" />

                    {/* الصناديق */}
                    {p.chests.map((ch, cIdx) => (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          if (ch.opened || p.activeChestId || dualWinner !== null) return;
                          const updated: [DualAdventureState, DualAdventureState] = [
                            { ...dualState[0] },
                            { ...dualState[1] }
                          ];
                          updated[pIdx].targetX = ch.x;
                          updated[pIdx].targetY = ch.y;
                          dualStateRef.current = updated;
                          setDualState(updated);
                        }}
                        style={{
                          left: `${(ch.x / DUAL_W) * 100}%`,
                          top: `${(ch.y / DUAL_H) * 100}%`
                        }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer z-10"
                      >
                        {!ch.opened && (
                          <span className="px-1.5 rounded bg-amber-400 text-slate-950 text-[9px] font-black">
                            {toHindi(cIdx + 1)}
                          </span>
                        )}
                        <TreasureChestSvg opened={ch.opened} highlight={!ch.opened} size={44} />
                      </button>
                    ))}

                    {/* التاج النهائي */}
                    <div
                      style={{
                        left: `${(DUAL_CROWN_X / DUAL_W) * 100}%`,
                        top: '50%'
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 p-2 rounded-2xl border-2 pointer-events-none ${
                        allOpened
                          ? 'bg-amber-400/35 border-yellow-300 shadow-[0_0_24px_rgba(251,191,36,0.85)]'
                          : 'bg-slate-900/50 border-slate-600 opacity-60'
                      }`}
                    >
                      <Crown className="w-8 h-8 text-amber-300 fill-amber-400" />
                    </div>

                    {/* شخصية المتسابق تتحرك فعلياً نحو الصناديق */}
                    <div
                      style={{
                        left: `${(p.x / DUAL_W) * 100}%`,
                        top: `${(p.y / DUAL_H) * 100}%`
                      }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none"
                    >
                      <RobloxAvatarSvg
                        skin={skin}
                        accessory={acc}
                        pose={p.walking ? 'walking' : 'idle'}
                        facing={p.facing}
                        size={54}
                      />
                    </div>

                    {/* إشعار سريع */}
                    <AnimatePresence>
                      {p.toast && (
                        <motion.div
                          key={p.toast.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          className={`absolute bottom-2 left-1/2 -translate-x-1/2 px-3 py-1 rounded-xl text-xs font-black shadow border whitespace-nowrap ${
                            p.toast.ok
                              ? 'bg-emerald-400 text-slate-950 border-white'
                              : 'bg-rose-600 text-white border-rose-200'
                          }`}
                        >
                          {p.toast.text}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* لغز الصندوق داخل نصف الشاشة */}
                    <AnimatePresence>
                      {activeDualChest && (
                        <motion.div
                          dir="rtl"
                          initial={{ opacity: 0, scale: 0.92 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0 }}
                          onClick={e => e.stopPropagation()}
                          className="absolute inset-0 z-30 bg-slate-950/85 backdrop-blur-sm p-3 flex flex-col justify-center items-center gap-3"
                        >
                          <span className="text-xs font-black text-amber-300">
                            افتح الصندوق بحل المسألة:
                          </span>
                          <div
                            dir="ltr"
                            className="text-2xl sm:text-3xl font-black font-mono text-white bg-slate-900 px-4 py-1.5 rounded-xl border border-slate-700"
                          >
                            {activeDualChest.question.text} = ؟
                          </div>
                          <div className="grid grid-cols-2 gap-2 w-full max-w-xs">
                            {activeDualChest.question.options.map((opt, oIdx) => {
                              const isWrong = activeDualChest.wrongOptions.includes(opt);
                              return (
                                <button
                                  key={oIdx}
                                  type="button"
                                  disabled={isWrong}
                                  onClick={() =>
                                    handleDualChestAnswer(pIdx, activeDualChest.id, opt)
                                  }
                                  className={`py-2.5 rounded-xl border-2 border-b-4 font-mono font-black text-2xl cursor-pointer active:scale-95 ${
                                    isWrong
                                      ? 'bg-rose-900/40 border-rose-500/40 text-rose-300/60 line-through'
                                      : 'bg-sky-400 hover:bg-sky-300 text-slate-950 border-sky-200 border-b-sky-800'
                                  }`}
                                >
                                  {toHindi(opt)}
                                </button>
                              );
                            })}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </section>
              );
            })}
          </main>
        )
      )}
    </div>
  );
};
