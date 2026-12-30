/**
 * لعبة البنات الأولى: رعاية الحيوان الأليف (عالم صديقي الصغير)
 * تعتني الطالبة بحيوانها الأليف (قطة / أرنوب / جرو) في غرفة دافئة،
 * وكل فعل (إطعام، شراب، استحمام، لعب، نوم، تغيير الملابس والإكسسوارات، وفتح صندوق الهدايا)
 * يتطلب حل مسألة رياضية أولاً لكسب النقاط والنجوم وتطوير مستوى الحيوان الأليف!
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Bath,
  CheckCircle2,
  Coins,
  Crown,
  Droplets,
  Gamepad2,
  Gift,
  Heart,
  Moon,
  Play,
  RotateCcw,
  Settings,
  Shirt,
  Sparkles,
  Star,
  Timer,
  Utensils,
  Volume2,
  VolumeX,
  X,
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
import cozyRoomBg from '../assets/images/pet_room_cozy_bg_1798567701128.jpg';

interface PetCareGameProps {
  onBack: () => void;
  backLabel?: string;
  stageNumber?: number;
  initialTrack?: MathTrack;
  onStageComplete?: (stars: number) => void;
  onNextStage?: () => void;
}

type PetSpecies = 'kitten' | 'bunny' | 'puppy';
type CareActionType = 'feed' | 'drink' | 'bath' | 'play' | 'sleep' | 'dress' | 'gift';
type HatId = 'none' | 'bow' | 'crown' | 'flower_hat' | 'heart_glasses';
type OutfitId = 'none' | 'scarf_sky' | 'dress_pink' | 'sweater_berry' | 'cape_gold';
type RoomThemeId = 'cozy' | 'twilight' | 'cloud_palace';
type PetAnimState = 'idle' | 'eat' | 'drink' | 'bath' | 'play' | 'sleep' | 'happy' | 'oops';

interface NeedsState {
  hunger: number;
  thirst: number;
  clean: number;
  happy: number;
}

interface PendingChallenge {
  action: CareActionType;
  title: string;
  subtitle: string;
  rewardText: string;
  question: GeneratedMathQuestion;
  itemId?: string;
  foodEmoji?: string;
  cost?: number;
  isUnlock?: boolean;
  needsGain?: Partial<NeedsState>;
  coinsGain?: number;
  xpGain?: number;
  hatToWear?: HatId;
  outfitToWear?: OutfitId;
  themeToUse?: RoomThemeId;
}

interface SavedPetData {
  species: PetSpecies;
  name: string;
  needs: NeedsState;
  coins: number;
  xp: number;
  level: number;
  solvedCount: number;
  streak: number;
  wornHat: HatId;
  wornOutfit: OutfitId;
  roomTheme: RoomThemeId;
  unlockedHats: HatId[];
  unlockedOutfits: OutfitId[];
  unlockedThemes: RoomThemeId[];
}

const SAVE_KEY = 'riyadh_ebdaa_pet_care_v1';

const PET_SPECIES_INFO: Array<{
  id: PetSpecies;
  label: string;
  defaultNames: string[];
  accent: string;
  favFood: string;
}> = [
  {
    id: 'kitten',
    label: 'قطة لطيفة',
    defaultNames: ['لولو', 'بسبوسة', 'قطنة'],
    accent: 'border-pink-400/60 bg-pink-500/10',
    favFood: 'سمكة شهية'
  },
  {
    id: 'bunny',
    label: 'أرنوب ناعم',
    defaultNames: ['سكر', 'فراولة', 'بندق'],
    accent: 'border-purple-400/60 bg-purple-500/10',
    favFood: 'جزرة طازجة'
  },
  {
    id: 'puppy',
    label: 'جرو ظريف',
    defaultNames: ['كوكو', 'ميشو', 'توتة'],
    accent: 'border-amber-400/60 bg-amber-500/10',
    favFood: 'وجبة دافئة'
  }
];

const FOOD_MENU: Array<{
  id: string;
  label: string;
  symbol: string;
  hungerGain: number;
  happyGain: number;
  coinsGain: number;
  xpGain: number;
}> = [
  { id: 'apple', label: 'تفاحة مقرمشة', symbol: '🍎', hungerGain: 22, happyGain: 8, coinsGain: 10, xpGain: 14 },
  { id: 'cupcake', label: 'كب كيك وردي', symbol: '🧁', hungerGain: 28, happyGain: 16, coinsGain: 12, xpGain: 18 },
  { id: 'strawberry', label: 'سلة فراولة', symbol: '🍓', hungerGain: 20, happyGain: 14, coinsGain: 10, xpGain: 15 },
  { id: 'meal', label: 'وجبة رئيسية دافئة', symbol: '🍲', hungerGain: 38, happyGain: 12, coinsGain: 14, xpGain: 22 }
];

const DRINK_MENU: Array<{
  id: string;
  label: string;
  symbol: string;
  thirstGain: number;
  happyGain: number;
  coinsGain: number;
  xpGain: number;
}> = [
  { id: 'water', label: 'ماء نقي بارد', symbol: '💧', thirstGain: 32, happyGain: 8, coinsGain: 10, xpGain: 14 },
  { id: 'milk', label: 'حليب دافئ بالعسل', symbol: '🥛', thirstGain: 36, happyGain: 14, coinsGain: 12, xpGain: 18 },
  { id: 'juice', label: 'عصير فراولة طبيعي', symbol: '🧃', thirstGain: 30, happyGain: 18, coinsGain: 12, xpGain: 18 }
];

const HAT_ITEMS: Array<{ id: HatId; label: string; price: number }> = [
  { id: 'none', label: 'بدون إكسسوار', price: 0 },
  { id: 'bow', label: 'فيونكة وردية', price: 0 },
  { id: 'flower_hat', label: 'إكليل زهور', price: 25 },
  { id: 'heart_glasses', label: 'نظارة قلوب', price: 35 },
  { id: 'crown', label: 'تاج الأميرة الذهبي', price: 50 }
];

const OUTFIT_ITEMS: Array<{ id: OutfitId; label: string; price: number }> = [
  { id: 'none', label: 'بدون ملابس', price: 0 },
  { id: 'scarf_sky', label: 'وشاح سماوي', price: 0 },
  { id: 'dress_pink', label: 'فستان وردي أنيق', price: 30 },
  { id: 'sweater_berry', label: 'سترة فراولة دافئة', price: 40 },
  { id: 'cape_gold', label: 'رداء ملكي ذهبي', price: 60 }
];

const ROOM_THEMES: Array<{ id: RoomThemeId; label: string; price: number; overlay: string }> = [
  { id: 'cozy', label: 'غرفة الصباح الدافئة', price: 0, overlay: 'from-amber-100/10 via-transparent to-rose-950/35' },
  { id: 'twilight', label: 'سماء البنفسج والنجوم', price: 30, overlay: 'from-indigo-950/55 via-purple-900/30 to-slate-950/55' },
  { id: 'cloud_palace', label: 'قصر الغيوم الوردي', price: 45, overlay: 'from-pink-300/25 via-rose-200/15 to-fuchsia-950/40' }
];

const DEFAULT_SAVE: SavedPetData = {
  species: 'kitten',
  name: 'لولو',
  needs: { hunger: 62, thirst: 58, clean: 70, happy: 76 },
  coins: 20,
  xp: 0,
  level: 1,
  solvedCount: 0,
  streak: 0,
  wornHat: 'bow',
  wornOutfit: 'none',
  roomTheme: 'cozy',
  unlockedHats: ['none', 'bow'],
  unlockedOutfits: ['none', 'scarf_sky'],
  unlockedThemes: ['cozy']
};

function loadPetSave(): SavedPetData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return DEFAULT_SAVE;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      needs: { ...DEFAULT_SAVE.needs, ...(parsed.needs || {}) },
      unlockedHats: Array.isArray(parsed.unlockedHats) ? parsed.unlockedHats : DEFAULT_SAVE.unlockedHats,
      unlockedOutfits: Array.isArray(parsed.unlockedOutfits) ? parsed.unlockedOutfits : DEFAULT_SAVE.unlockedOutfits,
      unlockedThemes: Array.isArray(parsed.unlockedThemes) ? parsed.unlockedThemes : DEFAULT_SAVE.unlockedThemes
    };
  } catch {
    return DEFAULT_SAVE;
  }
}

function savePetData(data: SavedPetData) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
  }
}

// مؤثرات صوتية لطيفة عبر Web Audio API
const playPetChime = (enabled: boolean, kind: 'happy' | 'bubbles' | 'eat' | 'sleep' | 'level' | 'tick') => {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (kind === 'tick') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      gain.gain.setValueAtTime(0.045, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.09);
      setTimeout(() => ctx.close().catch(() => {}), 200);
      return;
    }
    const notes =
      kind === 'level'
        ? [523, 659, 784, 1046]
        : kind === 'bubbles'
        ? [480, 620, 760]
        : kind === 'eat'
        ? [360, 440, 390]
        : kind === 'sleep'
        ? [392, 330, 262]
        : [523, 659, 784];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'sleep' ? 'sine' : 'triangle';
      const t = ctx.currentTime + idx * 0.085;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    });
    setTimeout(() => ctx.close().catch(() => {}), 650);
  } catch {
    // ignore
  }
};

// شخصية الحيوان الأليف المتحركة والقابلة لتغيير الملابس والإكسسوارات
const CutePetSvg: React.FC<{
  species: PetSpecies;
  hat: HatId;
  outfit: OutfitId;
  animState: PetAnimState;
  moodRatio: number;
  needs?: NeedsState;
}> = ({ species, hat, outfit, animState, moodRatio, needs }) => {
  const isSleeping = animState === 'sleep';
  const isOops = animState === 'oops';
  const isInteracting = animState === 'happy' || animState === 'play' || animState === 'eat' || animState === 'drink' || animState === 'bath';
  const isHungry = !isSleeping && !isOops && !isInteracting && !!needs && needs.hunger < 45;
  const isVeryHungry = isHungry && !!needs && needs.hunger < 28;
  const isThirsty = !isSleeping && !isOops && !isInteracting && !!needs && needs.thirst < 45;
  const isVeryThirsty = isThirsty && !!needs && needs.thirst < 28;
  const isDirty = !isSleeping && !isOops && !isInteracting && !!needs && needs.clean < 35;
  const isDistressed = isHungry || isThirsty;
  const isHappy = !isDistressed && (isInteracting || moodRatio >= 0.72);
  const isSad = !isSleeping && !isOops && (isDistressed || moodRatio < 0.38);

  const furMain =
    species === 'kitten' ? '#fff7ed' : species === 'bunny' ? '#fdf2f8' : '#fde68a';
  const furShade =
    species === 'kitten' ? '#fed7aa' : species === 'bunny' ? '#fbcfe8' : '#f59e0b';
  const earInner =
    species === 'kitten' ? '#f9a8d4' : species === 'bunny' ? '#f472b6' : '#d97706';

  return (
    <div className="relative flex flex-col items-center justify-end select-none">
      {/* تأثيرات علوية بحسب الفعل */}
      <AnimatePresence>
        {animState === 'bath' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute -top-6 inset-x-0 flex justify-center gap-3 pointer-events-none"
          >
            {[0, 1, 2, 3].map(i => (
              <motion.div
                key={i}
                animate={{ y: [-4, -36], opacity: [0.95, 0], scale: [0.8, 1.3] }}
                transition={{ duration: 1.1, repeat: Infinity, delay: i * 0.2 }}
                className="w-6 h-6 rounded-full bg-cyan-200/80 border border-white shadow-inner"
              />
            ))}
          </motion.div>
        )}

        {animState === 'sleep' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute -top-8 right-6 pointer-events-none font-black text-indigo-200 text-2xl drop-shadow"
          >
            <motion.span
              animate={{ y: [0, -18], opacity: [1, 0] }}
              transition={{ duration: 1.4, repeat: Infinity }}
              className="inline-block"
            >
              Zzz
            </motion.span>
          </motion.div>
        )}

        {(animState === 'happy' || animState === 'play' || animState === 'eat') && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute -top-6 inset-x-0 flex justify-center gap-4 pointer-events-none"
          >
            {[0, 1, 2].map(i => (
              <motion.div
                key={i}
                animate={{ y: [0, -28], opacity: [1, 0], scale: [0.7, 1.25] }}
                transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.22 }}
              >
                <Heart className="w-5 h-5 text-pink-400 fill-pink-400 drop-shadow" />
              </motion.div>
            ))}
          </motion.div>
        )}
        {(isHungry || isThirsty) && !isOops && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 pointer-events-none"
          >
            {isThirsty && (
              <motion.div
                animate={{ y: [0, 12, 0], opacity: [0.9, 1, 0.2] }}
                transition={{ duration: 1.3, repeat: Infinity }}
                className="absolute top-12 right-10 text-lg drop-shadow"
              >
                💦
              </motion.div>
            )}
            {isHungry && (
              <motion.div
                animate={{ x: [-3, 3, -3], scale: [0.95, 1.12, 0.95] }}
                transition={{ duration: 0.75, repeat: Infinity }}
                className="absolute bottom-14 left-5 text-sm font-black bg-amber-500/90 text-slate-950 px-1.5 py-0.5 rounded-md border border-amber-200 shadow"
              >
                قرقرة...
              </motion.div>
            )}
          </motion.div>
        )}

        {isDirty && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute top-10 left-4 pointer-events-none flex gap-2"
          >
            {[0, 1].map(i => (
              <motion.span
                key={i}
                animate={{ y: [0, -14], opacity: [0.75, 0] }}
                transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.5 }}
                className="w-3.5 h-3.5 rounded-full bg-slate-500/60 inline-block"
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.svg
        width="230"
        height="220"
        viewBox="0 0 230 220"
        fill="none"
        className="drop-shadow-[0_14px_18px_rgba(0,0,0,0.28)] overflow-visible"
        animate={
          animState === 'play'
            ? { y: [0, -24, 0, -14, 0], rotate: [0, -4, 4, 0] }
            : animState === 'happy'
            ? { y: [0, -14, 0], scale: [1, 1.05, 1] }
            : animState === 'eat' || animState === 'drink'
            ? { y: [0, 5, 0, 5, 0] }
            : animState === 'sleep'
            ? { scaleY: [1, 0.97, 1] }
            : animState === 'oops'
            ? { x: [0, -7, 7, -4, 0] }
            : isVeryHungry || isVeryThirsty
            ? { x: [-2.5, 2.5, -2.5], y: [2, 5, 2], rotate: [-1.5, 1.5, -1.5] }
            : isHungry || isThirsty
            ? { y: [0, 3.5, 0], scaleY: [1, 0.96, 1] }
            : { y: [0, -3.5, 0] }
        }
        transition={
          animState === 'idle' || animState === 'sleep'
            ? {
                duration: isVeryHungry || isVeryThirsty ? 0.55 : isHungry || isThirsty ? 1.5 : 2.8,
                repeat: Infinity,
                ease: 'easeInOut'
              }
            : { duration: 0.85, ease: 'easeOut' }
        }
      >
        {/* ظل ناعم على السجادة */}
        <ellipse cx="115" cy="202" rx="68" ry="13" fill="rgba(15, 23, 42, 0.22)" />

        {/* الذيل الخلفي المتحرك */}
        <motion.g
          style={{ transformOrigin: '148px 168px' }}
          animate={{ rotate: isHappy ? [-14, 18, -14] : [-5, 6, -5] }}
          transition={{ duration: isHappy ? 0.55 : 1.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          {species === 'bunny' ? (
            <circle cx="164" cy="172" r="16" fill="#ffffff" stroke="#5b3b49" strokeWidth="3.2" />
          ) : (
            <path
              d="M150 172 C182 168 194 140 182 126 C176 120 166 126 171 136 C176 146 164 158 148 160"
              fill={furMain}
              stroke="#5b3b49"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          )}
        </motion.g>

        {/* رداء ملكي ذهبي خلف الجسم */}
        {outfit === 'cape_gold' && (
          <path
            d="M72 134 C50 156 42 184 54 198 L176 198 C188 184 180 156 158 134 Z"
            fill="#f59e0b"
            stroke="#78350f"
            strokeWidth="3.2"
          />
        )}

        {/* جسم الحيوان الأليف */}
        <ellipse cx="115" cy="162" rx="50" ry="40" fill={furMain} stroke="#5b3b49" strokeWidth="3.5" />
        {/* بطن ناعم */}
        <ellipse cx="115" cy="168" rx="30" ry="25" fill="#ffffff" opacity="0.7" />

        {/* الملابس على الجسم */}
        {outfit === 'dress_pink' && (
          <g>
            <path
              d="M75 142 L155 142 L170 192 C142 200 88 200 60 192 Z"
              fill="#f472b6"
              stroke="#831843"
              strokeWidth="3.2"
            />
            <path d="M74 142 Q115 154 156 142" stroke="#fbcfe8" strokeWidth="4" strokeLinecap="round" />
            <circle cx="96" cy="172" r="3.5" fill="#fce7f3" />
            <circle cx="115" cy="179" r="3.5" fill="#fce7f3" />
            <circle cx="134" cy="172" r="3.5" fill="#fce7f3" />
          </g>
        )}
        {outfit === 'sweater_berry' && (
          <g>
            <path
              d="M74 134 C72 152 68 176 76 188 Q115 196 154 188 C162 176 158 152 156 134 Z"
              fill="#fb7185"
              stroke="#881337"
              strokeWidth="3.2"
            />
            <circle cx="115" cy="164" r="9" fill="#ffe4e6" />
            <path d="M111 163 C111 159 119 159 119 163 C119 168 115 171 115 171 C115 171 111 168 111 163 Z" fill="#e11d48" />
          </g>
        )}
        {outfit === 'scarf_sky' && (
          <g>
            <path
              d="M76 131 Q115 145 154 131 L156 145 Q115 159 74 145 Z"
              fill="#38bdf8"
              stroke="#0c4a6e"
              strokeWidth="3"
            />
            <path
              d="M126 143 L142 141 L148 176 Q137 180 128 175 Z"
              fill="#0ea5e9"
              stroke="#0c4a6e"
              strokeWidth="2.8"
            />
          </g>
        )}
        {outfit === 'cape_gold' && (
          <g>
            <path d="M78 133 Q115 146 152 133 L154 146 Q115 158 76 146 Z" fill="#fef08a" stroke="#92400e" strokeWidth="3" />
            <circle cx="115" cy="144" r="7" fill="#ec4899" stroke="#831843" strokeWidth="2" />
          </g>
        )}

        {/* الأرجل الأمامية اللطيفة */}
        <ellipse cx="92" cy="194" rx="14" ry="10" fill={furMain} stroke="#5b3b49" strokeWidth="3.2" />
        <ellipse cx="138" cy="194" rx="14" ry="10" fill={furMain} stroke="#5b3b49" strokeWidth="3.2" />

        {/* الأذنان حسب نوع الحيوان (ترتخي عند الجوع أو العطش) */}
        <g
          style={{ transformOrigin: '115px 96px' }}
          transform={isVeryHungry || isVeryThirsty ? 'scale(1, 0.86) translate(0, 14)' : undefined}
        >
          {species === 'kitten' && (
            <g>
              <path d="M68 82 L60 32 L100 58 Z" fill={furMain} stroke="#5b3b49" strokeWidth="3.5" strokeLinejoin="round" />
              <path d="M72 72 L67 45 L91 61 Z" fill={earInner} />
              <path d="M162 82 L170 32 L130 58 Z" fill={furMain} stroke="#5b3b49" strokeWidth="3.5" strokeLinejoin="round" />
              <path d="M158 72 L163 45 L139 61 Z" fill={earInner} />
            </g>
          )}
          {species === 'bunny' && (
            <g>
              <ellipse cx="86" cy="40" rx="15" ry="36" transform={isDistressed ? 'rotate(-30 86 40)' : 'rotate(-14 86 40)'} fill={furMain} stroke="#5b3b49" strokeWidth="3.5" />
              <ellipse cx="87" cy="42" rx="7" ry="24" transform={isDistressed ? 'rotate(-30 87 42)' : 'rotate(-14 87 42)'} fill={earInner} />
              <ellipse cx="144" cy="40" rx="15" ry="36" transform={isDistressed ? 'rotate(30 144 40)' : 'rotate(14 144 40)'} fill={furMain} stroke="#5b3b49" strokeWidth="3.5" />
              <ellipse cx="143" cy="42" rx="7" ry="24" transform={isDistressed ? 'rotate(30 143 42)' : 'rotate(14 143 42)'} fill={earInner} />
            </g>
          )}
          {species === 'puppy' && (
            <g>
              <ellipse cx="64" cy={isDistressed ? 102 : 96} rx="16" ry="30" transform="rotate(18 64 96)" fill={furShade} stroke="#5b3b49" strokeWidth="3.5" />
              <ellipse cx="166" cy={isDistressed ? 102 : 96} rx="16" ry="30" transform="rotate(-18 166 96)" fill={furShade} stroke="#5b3b49" strokeWidth="3.5" />
            </g>
          )}
        </g>

        {/* الرأس الدائري الممتلئ */}
        <ellipse cx="115" cy="96" rx="56" ry="48" fill={furMain} stroke="#5b3b49" strokeWidth="3.5" />

        {/* بقع لطيفة للجرو أو القطة */}
        {species === 'puppy' && (
          <ellipse cx="88" cy="84" rx="18" ry="14" fill={furShade} opacity="0.55" />
        )}

        {/* الخدود الوردية (تشحب قليلاً عند الجوع أو العطش) */}
        <ellipse cx="78" cy="108" rx="10" ry="6" fill={isDistressed ? '#cbd5e1' : '#f9a8d4'} opacity={isDistressed ? 0.5 : 0.65} />
        <ellipse cx="152" cy="108" rx="10" ry="6" fill={isDistressed ? '#cbd5e1' : '#f9a8d4'} opacity={isDistressed ? 0.5 : 0.65} />

        {/* العيون التعبيرية */}
        {isSleeping ? (
          <g>
            <path d="M84 96 Q94 103 104 96" stroke="#5b3b49" strokeWidth="3.5" strokeLinecap="round" fill="none" />
            <path d="M126 96 Q136 103 146 96" stroke="#5b3b49" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          </g>
        ) : isHappy ? (
          <g>
            <path d="M84 97 Q94 84 104 97" stroke="#3b2630" strokeWidth="3.8" strokeLinecap="round" fill="none" />
            <path d="M126 97 Q136 84 146 97" stroke="#3b2630" strokeWidth="3.8" strokeLinecap="round" fill="none" />
          </g>
        ) : isOops ? (
          <g>
            <circle cx="94" cy="94" r="9" fill="#3b2630" />
            <circle cx="91" cy="91" r="3" fill="#ffffff" />
            <circle cx="136" cy="94" r="9" fill="#3b2630" />
            <circle cx="133" cy="91" r="3" fill="#ffffff" />
          </g>
        ) : isDistressed ? (
          <g>
            {/* حواجب متأثرة وعيون لامعة مستعطفة */}
            <path d="M82 84 Q92 79 102 83" stroke="#5b3b49" strokeWidth="2.8" strokeLinecap="round" fill="none" />
            <path d="M148 84 Q138 79 128 83" stroke="#5b3b49" strokeWidth="2.8" strokeLinecap="round" fill="none" />
            <circle cx="94" cy="95" r="8.5" fill="#3b2630" />
            <circle cx="91.5" cy="92" r="3.4" fill="#ffffff" />
            <circle cx="96.5" cy="98" r="1.5" fill="#bae6fd" />
            <circle cx="136" cy="95" r="8.5" fill="#3b2630" />
            <circle cx="133.5" cy="92" r="3.4" fill="#ffffff" />
            <circle cx="138.5" cy="98" r="1.5" fill="#bae6fd" />
            {(isVeryHungry || isVeryThirsty) && (
              <path d="M85 103 C82 110 88 113 85 103 Z" fill="#38bdf8" />
            )}
          </g>
        ) : (
          <g>
            <circle cx="94" cy="94" r="8" fill="#3b2630" />
            <circle cx="91" cy="91" r="2.8" fill="#ffffff" />
            <circle cx="136" cy="94" r="8" fill="#3b2630" />
            <circle cx="133" cy="91" r="2.8" fill="#ffffff" />
          </g>
        )}

        {/* الأنف والفم */}
        <path d="M110 104 Q115 101 120 104 Q115 110 110 104 Z" fill="#f472b6" stroke="#5b3b49" strokeWidth="2" />
        {isThirsty && !isOops ? (
          <g>
            <path d="M106 116 Q115 112 124 116" stroke="#5b3b49" strokeWidth="2.8" strokeLinecap="round" fill="none" />
            <path d="M111 115 C111 124 119 124 119 115 Z" fill="#fb7185" stroke="#881337" strokeWidth="2" />
          </g>
        ) : isSad || isOops ? (
          <path d="M105 119 Q115 111 125 119" stroke="#5b3b49" strokeWidth="3" strokeLinecap="round" fill="none" />
        ) : animState === 'eat' || animState === 'drink' ? (
          <ellipse cx="115" cy="116" rx="7" ry="6" fill="#fb7185" stroke="#5b3b49" strokeWidth="2.5" />
        ) : (
          <path d="M103 112 Q109 119 115 112 Q121 119 127 112" stroke="#5b3b49" strokeWidth="3" strokeLinecap="round" fill="none" />
        )}

        {/* قطرة عطش على الجبين عند العطش */}
        {isThirsty && (
          <path
            d="M148 70 C144 77 144 82 148 82 C152 82 152 77 148 70 Z"
            fill="#38bdf8"
            stroke="#0284c7"
            strokeWidth="1.5"
          />
        )}

        {/* شوارب القطة / الأرنب */}
        {species !== 'puppy' && (
          <g stroke="#9d7b89" strokeWidth="2.2" strokeLinecap="round" opacity="0.7">
            <line x1="56" y1="100" x2="72" y2="103" />
            <line x1="55" y1="110" x2="72" y2="109" />
            <line x1="174" y1="100" x2="158" y2="103" />
            <line x1="175" y1="110" x2="158" y2="109" />
          </g>
        )}

        {/* نظارة القلوب */}
        {hat === 'heart_glasses' && (
          <g>
            <path d="M105 94 H125" stroke="#be185d" strokeWidth="3.5" />
            <path d="M77 91 C77 82 91 82 94 90 C97 82 111 82 111 91 C111 101 94 109 94 109 C94 109 77 101 77 91 Z" fill="rgba(244,114,182,0.55)" stroke="#be185d" strokeWidth="3" />
            <path d="M119 91 C119 82 133 82 136 90 C139 82 153 82 153 91 C153 101 136 109 136 109 C136 109 119 101 119 91 Z" fill="rgba(244,114,182,0.55)" stroke="#be185d" strokeWidth="3" />
          </g>
        )}

        {/* فيونكة وردية */}
        {hat === 'bow' && (
          <g transform="translate(142, 60) rotate(14)">
            <path d="M0 0 L-20 -12 C-26 -4 -26 8 -20 14 Z" fill="#f472b6" stroke="#831843" strokeWidth="2.8" />
            <path d="M0 0 L20 -12 C26 -4 26 8 20 14 Z" fill="#f472b6" stroke="#831843" strokeWidth="2.8" />
            <circle cx="0" cy="0" r="6" fill="#fbcfe8" stroke="#831843" strokeWidth="2.6" />
          </g>
        )}

        {/* تاج الأميرة الذهبي */}
        {hat === 'crown' && (
          <g transform="translate(83, 28)">
            <path
              d="M4 34 L0 8 L20 20 L32 0 L44 20 L64 8 L60 34 Z"
              fill="#fbbf24"
              stroke="#92400e"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <circle cx="32" cy="18" r="4.5" fill="#ec4899" />
            <circle cx="14" cy="24" r="3" fill="#38bdf8" />
            <circle cx="50" cy="24" r="3" fill="#38bdf8" />
          </g>
        )}

        {/* إكليل الزهور */}
        {hat === 'flower_hat' && (
          <g transform="translate(75, 48)">
            {[10, 32, 54, 74].map((cx, i) => (
              <g key={cx} transform={`translate(${cx}, ${i === 1 || i === 2 ? -6 : 2})`}>
                <circle cx="0" cy="0" r="10" fill={i % 2 === 0 ? '#f472b6' : '#c084fc'} stroke="#581c87" strokeWidth="2" />
                <circle cx="0" cy="0" r="4" fill="#fde047" />
              </g>
            ))}
          </g>
        )}

        {/* وعاء الطعام أو رغوة الاستحمام عند التفاعل */}
        {(animState === 'eat' || animState === 'drink') && (
          <g transform="translate(84, 194)">
            <path d="M4 0 H58 L52 16 H10 Z" fill="#fb7185" stroke="#881337" strokeWidth="2.6" />
            <ellipse cx="31" cy="2" rx="26" ry="5" fill={animState === 'drink' ? '#bae6fd' : '#fde68a'} />
          </g>
        )}
      </motion.svg>
    </div>
  );
};

export const PetCareGame: React.FC<PetCareGameProps> = ({
  onBack,
  backLabel = 'المراحل',
  stageNumber = 1,
  initialTrack = 'mul_div',
  onStageComplete,
  onNextStage
}) => {
  const [pet, setPet] = useState<SavedPetData>(() => loadPetSave());
  const [screen, setScreen] = useState<'setup' | 'room'>('setup');

  // إعدادات الأسئلة الرياضية (متوافقة مع كامل المنصة)
  const [mathTrack, setMathTrack] = useState<MathTrack>(initialTrack);
  const [mulDivOp, setMulDivOp] = useState<MulDivOpMode>('multi');
  const [selectedTables, setSelectedTables] = useState<number[]>([2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const [addSubConfig, setAddSubConfig] = useState<AddSubConfig>(DEFAULT_ADD_SUB_CONFIG);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [roomBgBroken, setRoomBgBroken] = useState<boolean>(false);

  // نوافذ الاختيار الفرعية (قائمة الطعام / الشراب / الخزانة / المسألة) ومؤقت الاستعجال
  const [activeDrawer, setActiveDrawer] = useState<'none' | 'feed' | 'drink' | 'wardrobe'>('none');
  const [wardrobeTab, setWardrobeTab] = useState<'hats' | 'outfits' | 'themes'>('hats');
  const [pendingChallenge, setPendingChallenge] = useState<PendingChallenge | null>(null);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [answerFeedback, setAnswerFeedback] = useState<'idle' | 'correct' | 'wrong' | 'timeout'>('idle');
  const [questionTimeLimit, setQuestionTimeLimit] = useState<number>(12);
  const [timeLeftMs, setTimeLeftMs] = useState<number>(12000);
  const [fastBonusEarned, setFastBonusEarned] = useState<boolean>(false);
  const [animState, setAnimState] = useState<PetAnimState>('idle');
  const [statusBubble, setStatusBubble] = useState<string>('أنا سعيدة بوجودكِ معي!');
  const [giftReady, setGiftReady] = useState<boolean>(false);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);

  // طابور الأسئلة بدون تكرار حتى تنتهي كل الأرقام الممكنة
  const questionQueueRef = useRef<GeneratedMathQuestion[]>([]);
  const recentKeysRef = useRef<string[]>([]);
  const petRef = useRef<SavedPetData>(pet);
  const lastTickSecRef = useRef<number>(99);

  useEffect(() => {
    petRef.current = pet;
  }, [pet]);

  useEffect(() => {
    setMathTrack(initialTrack);
  }, [initialTrack]);

  useEffect(() => {
    sounds.enabled = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    savePetData(pet);
  }, [pet]);

  // تناقص واضح ولطيف للاحتياجات أثناء اللعب لتشجيع العناية وإظهار الجوع والعطش
  useEffect(() => {
    if (screen !== 'room' || pendingChallenge) return;
    const interval = setInterval(() => {
      const prev = petRef.current;
      const nextHunger = Math.max(10, prev.needs.hunger - 2);
      const nextThirst = Math.max(10, prev.needs.thirst - 2);
      const nextClean = Math.max(14, prev.needs.clean - 1);
      const nextHappy = Math.max(14, prev.needs.happy - (nextHunger < 40 || nextThirst < 40 ? 2 : 1));
      const updated: SavedPetData = {
        ...prev,
        needs: {
          hunger: nextHunger,
          thirst: nextThirst,
          clean: nextClean,
          happy: nextHappy
        }
      };
      petRef.current = updated;
      setPet(updated);

      if (nextHunger < 35 && prev.needs.hunger >= 35) {
        setStatusBubble(`أنا جائع جداً يا صديقتي! أرجوكِ قدّمي لي طعاماً 🍎`);
      } else if (nextThirst < 35 && prev.needs.thirst >= 35) {
        setStatusBubble(`أشعر بالعطش الشديد! أريد ماءً أو عصيراً بارداً 💧`);
      }
    }, 10000);
    return () => clearInterval(interval);
  }, [screen, pendingChallenge]);

  // إرجاع طابور الأسئلة إلى جديد عند تغيير الإعدادات
  useEffect(() => {
    questionQueueRef.current = [];
    recentKeysRef.current = [];
  }, [mathTrack, mulDivOp, selectedTables, addSubConfig]);

  const drawNextQuestion = useCallback((): GeneratedMathQuestion => {
    if (questionQueueRef.current.length === 0) {
      const fresh =
        mathTrack === 'mul_div'
          ? generateMulDivQuestions(selectedTables, mulDivOp, 20, 4, undefined, recentKeysRef.current)
          : generateAddSubQuestions(addSubConfig, 20, 4, recentKeysRef.current);
      questionQueueRef.current = fresh;
    }
    const next = questionQueueRef.current.shift()!;
    const key = `${next.a}${next.op}${next.b}`;
    recentKeysRef.current = [...recentKeysRef.current.slice(-180), key];
    return next;
  }, [mathTrack, selectedTables, mulDivOp, addSubConfig]);

  const openChallenge = (payload: Omit<PendingChallenge, 'question'>) => {
    sounds.playTap();
    const question = drawNextQuestion();
    setSelectedOption(null);
    setAnswerFeedback('idle');
    setFastBonusEarned(false);
    setTimeLeftMs(questionTimeLimit * 1000);
    lastTickSecRef.current = questionTimeLimit;
    setActiveDrawer('none');
    setPendingChallenge({ ...payload, question });
  };

  const applyPetReward = useCallback(
    (ch: PendingChallenge, isFastBonus: boolean) => {
      const prev = petRef.current;
      const cost = ch.cost || 0;
      const bonusCoins = isFastBonus ? 5 : 0;
      const nextCoins = Math.max(0, prev.coins - cost + (ch.coinsGain || 12) + bonusCoins);
      const nextSolved = prev.solvedCount + 1;
      const nextStreak = prev.streak + 1;
      const totalXp = prev.xp + (ch.xpGain || 16) + (isFastBonus ? 4 : 0);
      const xpPerLevel = 70;
      const leveledUp = totalXp >= xpPerLevel;
      const nextLevel = leveledUp ? prev.level + 1 : prev.level;
      const finalXp = leveledUp ? totalXp - xpPerLevel : totalXp;

      const nextNeeds: NeedsState = {
        hunger: Math.min(100, prev.needs.hunger + (ch.needsGain?.hunger || 0)),
        thirst: Math.min(100, prev.needs.thirst + (ch.needsGain?.thirst || 0)),
        clean: Math.min(100, prev.needs.clean + (ch.needsGain?.clean || 0)),
        happy: Math.min(100, prev.needs.happy + (ch.needsGain?.happy || 0))
      };

      const unlockedHats =
        ch.hatToWear && !prev.unlockedHats.includes(ch.hatToWear)
          ? [...prev.unlockedHats, ch.hatToWear]
          : prev.unlockedHats;
      const unlockedOutfits =
        ch.outfitToWear && !prev.unlockedOutfits.includes(ch.outfitToWear)
          ? [...prev.unlockedOutfits, ch.outfitToWear]
          : prev.unlockedOutfits;
      const unlockedThemes =
        ch.themeToUse && !prev.unlockedThemes.includes(ch.themeToUse)
          ? [...prev.unlockedThemes, ch.themeToUse]
          : prev.unlockedThemes;

      const nextPet: SavedPetData = {
        ...prev,
        coins: nextCoins,
        xp: finalXp,
        level: nextLevel,
        solvedCount: nextSolved,
        streak: nextStreak,
        needs: nextNeeds,
        wornHat: ch.hatToWear !== undefined ? ch.hatToWear : prev.wornHat,
        wornOutfit: ch.outfitToWear !== undefined ? ch.outfitToWear : prev.wornOutfit,
        roomTheme: ch.themeToUse !== undefined ? ch.themeToUse : prev.roomTheme,
        unlockedHats,
        unlockedOutfits,
        unlockedThemes
      };

      petRef.current = nextPet;
      setPet(nextPet);

      // تحديث النجوم في قائمة المراحل خارج دالة تحديث الحالة لتجنب تحذير React
      const starsEarned = nextSolved >= 10 || nextLevel >= 3 ? 3 : nextSolved >= 5 ? 2 : 1;
      onStageComplete?.(starsEarned);

      // إظهار صندوق المفاجآت كل ٥ إجابات صحيحة
      if (nextSolved % 5 === 0) {
        setGiftReady(true);
      }

      if (ch.action === 'feed') {
        playPetChime(soundEnabled, 'eat');
        setAnimState('eat');
        setStatusBubble(`يمي! شكراً لكِ على ${ch.rewardText} يا بطلة!`);
      } else if (ch.action === 'drink') {
        playPetChime(soundEnabled, 'bubbles');
        setAnimState('drink');
        setStatusBubble(`منعش جداً! أحب ${ch.rewardText}!`);
      } else if (ch.action === 'bath') {
        playPetChime(soundEnabled, 'bubbles');
        setAnimState('bath');
        setStatusBubble('أصبحت نظيفة ولامعة وأفوح عطراً!');
      } else if (ch.action === 'play') {
        playPetChime(soundEnabled, 'happy');
        setAnimState('play');
        setStatusBubble('يا سلام! اللعب معكِ هو الأمتع!');
      } else if (ch.action === 'sleep') {
        playPetChime(soundEnabled, 'sleep');
        setAnimState('sleep');
        setStatusBubble('تصبحين على خير... غفوة مريحة ودافئة.');
      } else if (ch.action === 'dress') {
        playPetChime(soundEnabled, 'level');
        setAnimState('happy');
        confetti({ particleCount: 45, spread: 55, origin: { y: 0.65 } });
        setStatusBubble(`واو! إطلالتي الجديدة رائعة: ${ch.rewardText}!`);
      } else if (ch.action === 'gift') {
        playPetChime(soundEnabled, 'level');
        setAnimState('happy');
        setGiftReady(false);
        confetti({ particleCount: 110, spread: 80, origin: { y: 0.6 } });
        setStatusBubble('مفاجأة رائعة! كسبنا +٣٥ نجمة ذهبية!');
      }

      if (leveledUp) {
        playPetChime(soundEnabled, 'level');
        confetti({ particleCount: 95, spread: 75, origin: { y: 0.6 } });
        setStatusBubble(`مذهلة! ارتفع مستوى ${prev.name} إلى المستوى ${toHindi(nextLevel)}!`);
      } else if (isFastBonus) {
        setStatusBubble(prevMsg => `${prevMsg} (مكافأة السرعة +٥ نجوم ⚡)`);
      }

      setTimeout(() => {
        setAnimState('idle');
      }, 2800);
    },
    [onStageComplete, soundEnabled]
  );

  const handleChooseAnswer = useCallback(
    (opt: number) => {
      if (!pendingChallenge || answerFeedback !== 'idle') return;
      setSelectedOption(opt);
      if (opt === pendingChallenge.question.answer) {
        const fastBonus = timeLeftMs >= questionTimeLimit * 1000 * 0.45;
        setFastBonusEarned(fastBonus);
        setAnswerFeedback('correct');
        sounds.playCorrect();
        const ch = pendingChallenge;
        setTimeout(() => {
          setPendingChallenge(null);
          setActiveDrawer('none');
          applyPetReward(ch, fastBonus);
        }, 620);
      } else {
        setAnswerFeedback('wrong');
        sounds.playWrong();
        setAnimState('oops');
        setPet(prev => ({ ...prev, streak: 0 }));
        setStatusBubble('لا بأس! حاولي بسؤال آخر يا بطلة.');
        setTimeout(() => {
          setAnimState('idle');
        }, 1400);
      }
    },
    [pendingChallenge, answerFeedback, applyPetReward, timeLeftMs, questionTimeLimit]
  );

  // مؤقت العد التنازلي للسؤال حتى تستعجل الطالبة في الحل
  useEffect(() => {
    if (!pendingChallenge || answerFeedback !== 'idle') return;
    const timer = setInterval(() => {
      setTimeLeftMs(prev => Math.max(0, prev - 100));
    }, 100);
    return () => clearInterval(timer);
  }, [pendingChallenge, answerFeedback]);

  // صوت تنبيه لطيف في آخر ٤ ثوانٍ + معالجة انتهاء الوقت خارج دوال تحديث الحالة
  useEffect(() => {
    if (!pendingChallenge || answerFeedback !== 'idle') return;
    const ceilSec = Math.ceil(timeLeftMs / 1000);
    if (ceilSec > 0 && ceilSec <= 4 && ceilSec < lastTickSecRef.current) {
      lastTickSecRef.current = ceilSec;
      playPetChime(soundEnabled, 'tick');
    }
    if (timeLeftMs > 0) return;
    setAnswerFeedback('timeout');
    sounds.playWrong();
    setAnimState('oops');
    setPet(prev => ({ ...prev, streak: 0 }));
    setStatusBubble('انتهى الوقت! أسرعي أكثر لتساعدي صديقكِ الصغير.');
  }, [timeLeftMs, pendingChallenge, answerFeedback, soundEnabled]);

  useEffect(() => {
    if (animState !== 'oops') return;
    const t = setTimeout(() => setAnimState('idle'), 1400);
    return () => clearTimeout(t);
  }, [animState]);

  // اختصار لوحة المفاتيح ١–٤ أثناء سؤال الرعاية
  useEffect(() => {
    if (!pendingChallenge || answerFeedback !== 'idle') return;
    const onKey = (e: KeyboardEvent) => {
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= 4 && pendingChallenge.question.options[num - 1] !== undefined) {
        handleChooseAnswer(pendingChallenge.question.options[num - 1]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pendingChallenge, answerFeedback, handleChooseAnswer]);

  const handleRetryWithNewQuestion = () => {
    if (!pendingChallenge) return;
    sounds.playTap();
    setSelectedOption(null);
    setAnswerFeedback('idle');
    setFastBonusEarned(false);
    setTimeLeftMs(questionTimeLimit * 1000);
    lastTickSecRef.current = questionTimeLimit;
    setPendingChallenge({ ...pendingChallenge, question: drawNextQuestion() });
  };

  const resetPetCompletely = () => {
    sounds.playTap();
    setPet(DEFAULT_SAVE);
    setGiftReady(false);
    setConfirmReset(false);
    setStatusBubble('أهلاً بكِ من جديد في غرفة صديقكِ الصغير!');
  };

  const activeTheme = ROOM_THEMES.find(t => t.id === pet.roomTheme) || ROOM_THEMES[0];
  const avgMood = (pet.needs.hunger + pet.needs.thirst + pet.needs.clean + pet.needs.happy) / 400;

  // =========================================================================
  // شاشة البداية واختيار الحيوان الأليف وإعدادات المسائل
  // =========================================================================
  if (screen === 'setup') {
    const selectedInfo = PET_SPECIES_INFO.find(p => p.id === pet.species) || PET_SPECIES_INFO[0];
    return (
      <div className="min-h-screen bg-slate-950 text-white font-sans flex flex-col justify-between p-3 sm:p-5 dir-rtl">
        <div className="max-w-3xl mx-auto w-full flex items-center justify-between pb-2">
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
            {soundEnabled ? <Volume2 className="w-4 h-4 text-pink-400" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>

        <main className="flex-1 flex items-center justify-center max-w-3xl mx-auto w-full my-auto">
          <div className="w-full bg-slate-900 border border-pink-500/25 rounded-2xl p-4 sm:p-6 shadow-2xl space-y-4">
            <div className="text-center space-y-1">
              <p className="text-xs font-bold text-pink-300">
                ألعاب البنات · المرحلة {toHindi(stageNumber)}
              </p>
              <h1 className="text-2xl sm:text-3xl font-black text-white font-['El_Messiri',serif]">
                رعاية الحيوان الأليف
              </h1>
              <p className="text-xs text-slate-400 font-medium">
                اختاري حيوانكِ الأليف واعتني به؛ كل وجبة أو مشروب أو لبس جديد أو لعبة يفتح بحل مسألة!
              </p>
            </div>

            {/* اختيار الحيوان الأليف */}
            <div className="grid grid-cols-3 gap-2.5">
              {PET_SPECIES_INFO.map(info => {
                const isActive = pet.species === info.id;
                return (
                  <button
                    key={info.id}
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setPet(prev => ({
                        ...prev,
                        species: info.id,
                        name: info.defaultNames.includes(prev.name) ? prev.name : info.defaultNames[0]
                      }));
                    }}
                    className={`p-3 rounded-xl border-2 transition-all cursor-pointer flex flex-col items-center gap-1 ${
                      isActive
                        ? `${info.accent} shadow-lg scale-[1.02]`
                        : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                    }`}
                  >
                    <div className="w-20 h-20 flex items-center justify-center pointer-events-none scale-[0.42] origin-center">
                      <CutePetSvg
                        species={info.id}
                        hat={isActive ? pet.wornHat : 'bow'}
                        outfit={isActive ? pet.wornOutfit : 'none'}
                        animState={isActive ? 'happy' : 'idle'}
                        moodRatio={0.85}
                      />
                    </div>
                    <span className="text-xs sm:text-sm font-black text-white">{info.label}</span>
                    <span className="text-[10px] text-slate-400 font-bold">تحب: {info.favFood}</span>
                  </button>
                );
              })}
            </div>

            {/* تسمية الحيوان الأليف */}
            <div className="bg-slate-950/70 p-3 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                <label htmlFor="pet-name" className="text-xs font-black text-pink-300 whitespace-nowrap">
                  اسم الصديق:
                </label>
                <input
                  id="pet-name"
                  type="text"
                  maxLength={14}
                  value={pet.name}
                  onChange={e => setPet(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="اكتبي اسماً لطيفاً..."
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-1.5 text-sm font-bold text-white outline-none focus:border-pink-400"
                />
              </div>
              <div className="flex items-center gap-1.5">
                {selectedInfo.defaultNames.map(n => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setPet(prev => ({ ...prev, name: n }));
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                      pet.name === n
                        ? 'bg-pink-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            {/* إعدادات نوع الأسئلة الرياضية */}
            <MathTopicSetup
              mathTrack={mathTrack}
              onChangeTrack={setMathTrack}
              mulDivOp={mulDivOp}
              onChangeMulDivOp={setMulDivOp}
              selectedTables={selectedTables}
              onChangeTables={setSelectedTables}
              addSubConfig={addSubConfig}
              onChangeAddSubConfig={setAddSubConfig}
              accentColor="rose"
            />

            {/* اختيار وقت السؤال للاستعجال والحماس */}
            <div className="bg-slate-950/70 p-3 rounded-xl border border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-black text-amber-300">
                <Timer className="w-4 h-4" />
                <span>وقت كل سؤال (للتحدي والسرعة):</span>
              </div>
              <div className="flex items-center gap-1.5">
                {[
                  { sec: 8, label: 'سريع (٨ ث)' },
                  { sec: 12, label: 'متوازن (١٢ ث)' },
                  { sec: 18, label: 'هادئ (١٨ ث)' }
                ].map(item => (
                  <button
                    key={item.sec}
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setQuestionTimeLimit(item.sec);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-black cursor-pointer transition-all ${
                      questionTimeLimit === item.sec
                        ? 'bg-amber-400 text-slate-950 shadow'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-slate-800'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  sounds.playTap();
                  if (!pet.name.trim()) {
                    setPet(prev => ({ ...prev, name: selectedInfo.defaultNames[0] }));
                  }
                  setScreen('room');
                }}
                className="flex-1 py-3.5 px-6 rounded-xl bg-gradient-to-r from-pink-500 to-rose-400 hover:from-pink-400 hover:to-rose-300 text-slate-950 font-black text-base flex items-center justify-center gap-2 shadow-lg transition-all active:scale-[0.99] cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>دخول غرفة {pet.name.trim() || selectedInfo.defaultNames[0]}</span>
              </button>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="py-3.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>بداية جديدة</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5 bg-rose-950/70 border border-rose-500/40 px-3 py-2 rounded-xl">
                  <span className="text-xs font-bold text-rose-200">تأكيد؟</span>
                  <button
                    type="button"
                    onClick={resetPetCompletely}
                    className="px-2.5 py-1 rounded-lg bg-rose-500 text-white text-xs font-black cursor-pointer"
                  >
                    نعم
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
                  >
                    إلغاء
                  </button>
                </div>
              )}
            </div>
          </div>
        </main>

        <footer className="text-center py-1 text-[11px] text-slate-500 font-bold">
          أ/ أسامة إبراهيم · قسم ألعاب البنات
        </footer>
      </div>
    );
  }

  // =========================================================================
  // غرفة رعاية الحيوان الأليف (شاشة اللعب الرئيسية)
  // =========================================================================
  const needMeters: Array<{ label: string; value: number; icon: React.ReactNode; barColor: string }> = [
    { label: 'الجوع', value: pet.needs.hunger, icon: <Utensils className="w-3.5 h-3.5 text-amber-300" />, barColor: 'bg-amber-400' },
    { label: 'العطش', value: pet.needs.thirst, icon: <Droplets className="w-3.5 h-3.5 text-sky-300" />, barColor: 'bg-sky-400' },
    { label: 'النظافة', value: pet.needs.clean, icon: <Bath className="w-3.5 h-3.5 text-teal-300" />, barColor: 'bg-teal-400' },
    { label: 'السعادة', value: pet.needs.happy, icon: <Heart className="w-3.5 h-3.5 text-pink-300" />, barColor: 'bg-pink-400' }
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans flex flex-col justify-between p-2.5 sm:p-4 dir-rtl">
      {/* الشريط العلوي: رجوع + معلومات الحيوان + عملات النجوم */}
      <header className="max-w-5xl mx-auto w-full flex flex-wrap items-center justify-between gap-2 pb-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sounds.playTap();
              setScreen('setup');
            }}
            className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>الإعدادات</span>
          </button>
          <span className="text-sm sm:text-base font-black text-pink-300 font-['El_Messiri',serif] whitespace-nowrap">
            {pet.name} · المستوى {toHindi(pet.level)}
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs font-bold tabular-nums">
          <span className="flex items-center gap-1 text-amber-300 font-mono font-black">
            <Coins className="w-4 h-4" />
            {toHindi(pet.coins)} نجمة
          </span>
          <span className="text-slate-600">·</span>
          <span className="flex items-center gap-1 text-emerald-300 font-mono font-black">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {toHindi(pet.solvedCount)} مسألة
          </span>
          <span className="text-slate-600 hidden sm:inline">·</span>
          <span className="hidden sm:inline text-pink-200 font-mono">
            خبرة {toHindi(pet.xp)}/{toHindi(70)}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {onNextStage && (
            <button
              type="button"
              onClick={onNextStage}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              التالي
            </button>
          )}
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-pink-400" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* المسرح الرئيسي: الغرفة + مؤشرات الاحتياج + أزرار العناية */}
      <main className="flex-1 flex flex-col justify-center max-w-5xl mx-auto w-full space-y-3">
        {/* مؤشرات الجوع والعطش والنظافة والسعادة (تنبض عند الحاجة) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {needMeters.map(m => {
            const isCritical = m.value < 28;
            const isLow = m.value < 45;
            return (
              <div
                key={m.label}
                className={`bg-slate-900 border rounded-xl px-3 py-2 space-y-1 transition-all ${
                  isCritical
                    ? 'border-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.35)] animate-pulse'
                    : isLow
                    ? 'border-amber-400/70'
                    : 'border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-1.5 text-slate-200">
                    {m.icon}
                    {m.label}
                    {isCritical && (
                      <span className="text-[10px] font-black text-rose-400">· عاجل!</span>
                    )}
                  </span>
                  <span className={`font-mono tabular-nums ${isCritical ? 'text-rose-300 font-black' : 'text-white'}`}>
                    {toHindi(Math.round(m.value))}٪
                  </span>
                </div>
                <div className="h-2 bg-slate-950 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${isCritical ? 'bg-rose-500' : m.barColor} transition-all duration-300`}
                    style={{ width: `${Math.max(4, Math.min(100, m.value))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* مشهد الغرفة الدافئة مع الحيوان الأليف ونوافذ الطعام والشراب العائمة فوقه */}
        <div className="relative w-full h-72 sm:h-88 md:h-[360px] rounded-2xl overflow-hidden border border-slate-800 shadow-2xl bg-gradient-to-b from-rose-200 via-amber-50 to-emerald-100">
          {!roomBgBroken ? (
            <img
              src={cozyRoomBg}
              alt="غرفة الحيوان الأليف"
              referrerPolicy="no-referrer"
              onError={() => setRoomBgBroken(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-rose-100 via-amber-50 to-teal-100" />
          )}

          {/* طبقة طابع الغرفة المختار */}
          <div className={`absolute inset-0 bg-gradient-to-b ${activeTheme.overlay} pointer-events-none`} />

          {/* فقاعة حديث الحيوان الأليف */}
          <motion.div
            key={statusBubble}
            initial={{ opacity: 0, y: -8, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            className="absolute top-3 left-1/2 -translate-x-1/2 z-10 bg-slate-950/88 backdrop-blur-sm border border-pink-400/50 text-white px-4 py-1.5 rounded-xl shadow-xl text-xs sm:text-sm font-black max-w-[90%] text-center"
          >
            {statusBubble}
          </motion.div>

          {/* فقاعات احتياج تفاعلية بجانب الحيوان عند الجوع أو العطش أو الاتساخ */}
          <div className="absolute top-16 right-4 sm:right-10 z-10 flex flex-col gap-2 items-end">
            <AnimatePresence>
              {pet.needs.hunger < 45 && activeDrawer !== 'feed' && (
                <motion.button
                  key="need-hunger"
                  type="button"
                  initial={{ scale: 0, x: 16 }}
                  animate={{ scale: 1, x: 0, y: [0, -4, 0] }}
                  exit={{ scale: 0 }}
                  transition={{ y: { duration: 1.4, repeat: Infinity } }}
                  onClick={() => {
                    sounds.playTap();
                    setActiveDrawer('feed');
                  }}
                  className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs px-3 py-1.5 rounded-2xl shadow-xl border-2 border-amber-100 flex items-center gap-1.5 cursor-pointer"
                >
                  <span>🍎</span>
                  <span>{pet.needs.hunger < 28 ? 'جائع جداً!' : 'أريد طعاماً!'}</span>
                </motion.button>
              )}

              {pet.needs.thirst < 45 && activeDrawer !== 'drink' && (
                <motion.button
                  key="need-thirst"
                  type="button"
                  initial={{ scale: 0, x: 16 }}
                  animate={{ scale: 1, x: 0, y: [0, -4, 0] }}
                  exit={{ scale: 0 }}
                  transition={{ y: { duration: 1.3, repeat: Infinity, delay: 0.2 } }}
                  onClick={() => {
                    sounds.playTap();
                    setActiveDrawer('drink');
                  }}
                  className="bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-xs px-3 py-1.5 rounded-2xl shadow-xl border-2 border-sky-100 flex items-center gap-1.5 cursor-pointer"
                >
                  <span>💧</span>
                  <span>{pet.needs.thirst < 28 ? 'عطشان جداً!' : 'أريد شراباً!'}</span>
                </motion.button>
              )}

              {pet.needs.clean < 35 && activeDrawer === 'none' && (
                <motion.button
                  key="need-clean"
                  type="button"
                  initial={{ scale: 0, x: 16 }}
                  animate={{ scale: 1, x: 0 }}
                  exit={{ scale: 0 }}
                  onClick={() =>
                    openChallenge({
                      action: 'bath',
                      title: `استحمام ${pet.name}`,
                      subtitle: 'حلّي المسألة لبدء حمام الفقاعات الدافئ!',
                      rewardText: 'استحمام منعش',
                      needsGain: { clean: 40, happy: 12 },
                      coinsGain: 12,
                      xpGain: 18
                    })
                  }
                  className="bg-teal-300 hover:bg-teal-200 text-slate-950 font-black text-xs px-3 py-1.5 rounded-2xl shadow-xl border-2 border-white flex items-center gap-1.5 cursor-pointer"
                >
                  <span>🛁</span>
                  <span>أحتاج استحمام!</span>
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          {/* صندوق المفاجآت عند كل ٥ إجابات صحيحة */}
          <AnimatePresence>
            {giftReady && (
              <motion.button
                type="button"
                initial={{ scale: 0, rotate: -12 }}
                animate={{ scale: 1, rotate: [0, -6, 6, 0] }}
                exit={{ scale: 0 }}
                transition={{ duration: 0.5 }}
                onClick={() =>
                  openChallenge({
                    action: 'gift',
                    title: 'صندوق المفاجآت السحري',
                    subtitle: 'حلّي هذه المسألة لتحصلي على ٣٥ نجمة ذهبية!',
                    rewardText: '٣٥ نجمة ذهبية',
                    coinsGain: 35,
                    xpGain: 30,
                    needsGain: { happy: 25 }
                  })
                }
                className="absolute bottom-6 left-6 z-10 bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs px-3 py-2 rounded-xl shadow-2xl border-2 border-amber-100 flex items-center gap-1.5 cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                <span>افتحي الهدية!</span>
              </motion.button>
            )}
          </AnimatePresence>

          {/* الحيوان الأليف في منتصف السجادة */}
          <div className="absolute bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2">
            <CutePetSvg
              species={pet.species}
              hat={pet.wornHat}
              outfit={pet.wornOutfit}
              animState={animState}
              moodRatio={avgMood}
              needs={pet.needs}
            />
          </div>

          {/* نافذة عائمة فوق الحيوان لاختيار الطعام أو الشراب */}
          <AnimatePresence>
            {(activeDrawer === 'feed' || activeDrawer === 'drink') && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setActiveDrawer('none')}
                className="absolute inset-0 z-30 bg-slate-950/45 backdrop-blur-[2px] flex items-start justify-center pt-10 sm:pt-12 p-3"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.88, y: -14 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9, y: -10 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  onClick={e => e.stopPropagation()}
                  className={`w-full max-w-lg bg-slate-900/95 backdrop-blur-md rounded-2xl p-3.5 sm:p-4 shadow-2xl border-2 space-y-2.5 ${
                    activeDrawer === 'feed' ? 'border-amber-400/75' : 'border-sky-400/75'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{activeDrawer === 'feed' ? '🍽️' : '🥤'}</span>
                      <div className="text-right">
                        <h3
                          className={`text-sm font-black ${
                            activeDrawer === 'feed' ? 'text-amber-300' : 'text-sky-300'
                          }`}
                        >
                          {activeDrawer === 'feed'
                            ? `ماذا نطعم ${pet.name}؟`
                            : `ماذا نسقي ${pet.name}؟`}
                        </h3>
                        <p className="text-[11px] text-slate-400 font-bold">
                          اختاري بسرعة ثم حلّي المسألة قبل انتهاء الوقت!
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveDrawer('none')}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {activeDrawer === 'feed' ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {FOOD_MENU.map(item => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            openChallenge({
                              action: 'feed',
                              title: `تقديم ${item.label}`,
                              subtitle: `أسرعي وحلّي المسألة لتتناول ${pet.name} ${item.label}!`,
                              rewardText: item.label,
                              foodEmoji: item.symbol,
                              needsGain: { hunger: item.hungerGain, happy: item.happyGain },
                              coinsGain: item.coinsGain,
                              xpGain: item.xpGain
                            })
                          }
                          className="p-2.5 rounded-xl bg-slate-950/90 hover:bg-amber-500/20 border border-slate-800 hover:border-amber-400 text-center space-y-1 cursor-pointer transition-all active:scale-95"
                        >
                          <div className="text-3xl">{item.symbol}</div>
                          <div className="text-[11px] font-black text-white leading-tight">{item.label}</div>
                          <div className="text-[10px] text-amber-300 font-bold">+{toHindi(item.hungerGain)}٪ شبع</div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      {DRINK_MENU.map(item => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            openChallenge({
                              action: 'drink',
                              title: `تقديم ${item.label}`,
                              subtitle: `أسرعي وحلّي المسألة لتشرب ${pet.name} ${item.label}!`,
                              rewardText: item.label,
                              foodEmoji: item.symbol,
                              needsGain: { thirst: item.thirstGain, happy: item.happyGain },
                              coinsGain: item.coinsGain,
                              xpGain: item.xpGain
                            })
                          }
                          className="p-2.5 rounded-xl bg-slate-950/90 hover:bg-sky-500/20 border border-slate-800 hover:border-sky-400 text-center space-y-1 cursor-pointer transition-all active:scale-95"
                        >
                          <div className="text-3xl">{item.symbol}</div>
                          <div className="text-[11px] font-black text-white leading-tight">{item.label}</div>
                          <div className="text-[10px] text-sky-300 font-bold">+{toHindi(item.thirstGain)}٪ ارتواء</div>
                        </button>
                      ))}
                    </div>
                  )}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* شريط أفعال العناية (كل زر يتطلب حل مسألة!) */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          <button
            type="button"
            onClick={() => {
              sounds.playTap();
              setActiveDrawer(activeDrawer === 'feed' ? 'none' : 'feed');
            }}
            className={`py-2.5 px-2 rounded-xl border font-black text-xs flex flex-col items-center gap-1 cursor-pointer transition-all ${
              activeDrawer === 'feed'
                ? 'bg-amber-500 text-slate-950 border-amber-300'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-amber-300'
            }`}
          >
            <Utensils className="w-5 h-5" />
            <span>إطعام</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playTap();
              setActiveDrawer(activeDrawer === 'drink' ? 'none' : 'drink');
            }}
            className={`py-2.5 px-2 rounded-xl border font-black text-xs flex flex-col items-center gap-1 cursor-pointer transition-all ${
              activeDrawer === 'drink'
                ? 'bg-sky-500 text-slate-950 border-sky-300'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-sky-300'
            }`}
          >
            <Droplets className="w-5 h-5" />
            <span>شراب</span>
          </button>

          <button
            type="button"
            onClick={() =>
              openChallenge({
                action: 'bath',
                title: `استحمام ${pet.name}`,
                subtitle: 'حلّي المسألة لبدء حمام الفقاعات الدافئ!',
                rewardText: 'استحمام منعش',
                needsGain: { clean: 40, happy: 12 },
                coinsGain: 12,
                xpGain: 18
              })
            }
            className="py-2.5 px-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-teal-300 font-black text-xs flex flex-col items-center gap-1 cursor-pointer transition-all"
          >
            <Bath className="w-5 h-5" />
            <span>استحمام</span>
          </button>

          <button
            type="button"
            onClick={() =>
              openChallenge({
                action: 'play',
                title: `اللعب مع ${pet.name}`,
                subtitle: 'حلّي المسألة لتلعبي بالكرة والفراشات مع حيوانكِ!',
                rewardText: 'وقت لعب ممتع',
                needsGain: { happy: 36, hunger: -5 },
                coinsGain: 14,
                xpGain: 20
              })
            }
            className="py-2.5 px-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-pink-300 font-black text-xs flex flex-col items-center gap-1 cursor-pointer transition-all"
          >
            <Gamepad2 className="w-5 h-5" />
            <span>لعب</span>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playTap();
              setActiveDrawer(activeDrawer === 'wardrobe' ? 'none' : 'wardrobe');
            }}
            className={`py-2.5 px-2 rounded-xl border font-black text-xs flex flex-col items-center gap-1 cursor-pointer transition-all ${
              activeDrawer === 'wardrobe'
                ? 'bg-purple-500 text-white border-purple-300'
                : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-purple-300'
            }`}
          >
            <Shirt className="w-5 h-5" />
            <span>الملابس</span>
          </button>

          <button
            type="button"
            onClick={() =>
              openChallenge({
                action: 'sleep',
                title: `غفوة ${pet.name}`,
                subtitle: 'حلّي المسألة لتأخذ غفوة هادئة وتستعيد نشاطها!',
                rewardText: 'غفوة دافئة',
                needsGain: { happy: 24, clean: 10 },
                coinsGain: 10,
                xpGain: 15
              })
            }
            className="py-2.5 px-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-indigo-300 font-black text-xs flex flex-col items-center gap-1 cursor-pointer transition-all"
          >
            <Moon className="w-5 h-5" />
            <span>غفوة</span>
          </button>
        </div>

        {/* القائمة الفرعية لخزانة الملابس أسفل الأزرار (الطعام والشراب فوق الحيوان) */}
        <AnimatePresence>

          {activeDrawer === 'wardrobe' && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className="bg-slate-900 border border-purple-500/35 rounded-2xl p-3 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
                  {[
                    { id: 'hats', label: 'التيجان والإكسسوارات' },
                    { id: 'outfits', label: 'الملابس والأوشحة' },
                    { id: 'themes', label: 'طابع الغرفة' }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setWardrobeTab(tab.id as 'hats' | 'outfits' | 'themes')}
                      className={`px-3 py-1 rounded-lg text-xs font-black cursor-pointer whitespace-nowrap ${
                        wardrobeTab === tab.id ? 'bg-purple-500 text-white' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => setActiveDrawer('none')} className="text-slate-400 hover:text-white cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {wardrobeTab === 'hats' && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {HAT_ITEMS.map(item => {
                    const owned = pet.unlockedHats.includes(item.id);
                    const worn = pet.wornHat === item.id;
                    const canAfford = owned || pet.coins >= item.price;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={!canAfford}
                        onClick={() =>
                          openChallenge({
                            action: 'dress',
                            title: owned ? `ارتداء ${item.label}` : `فتح وارتداء ${item.label}`,
                            subtitle: `حلّي المسألة لتتألق ${pet.name} بـ ${item.label}!`,
                            rewardText: item.label,
                            hatToWear: item.id,
                            cost: owned ? 0 : item.price,
                            isUnlock: !owned,
                            needsGain: { happy: 16 },
                            coinsGain: 8,
                            xpGain: 16
                          })
                        }
                        className={`p-2.5 rounded-xl border text-center space-y-1 transition-all cursor-pointer ${
                          worn
                            ? 'bg-purple-500/20 border-purple-400 text-white'
                            : canAfford
                            ? 'bg-slate-950 border-slate-800 hover:border-purple-400/60 text-white'
                            : 'bg-slate-950/50 border-slate-800/50 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <Crown className={`w-5 h-5 mx-auto ${worn ? 'text-amber-300' : 'text-purple-300'}`} />
                        <div className="text-xs font-black leading-tight">{item.label}</div>
                        <div className="text-[10px] font-bold text-amber-300">
                          {worn ? 'ترتديه الآن' : owned ? 'مملوك · حل مسألة' : `${toHindi(item.price)} نجمة`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {wardrobeTab === 'outfits' && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {OUTFIT_ITEMS.map(item => {
                    const owned = pet.unlockedOutfits.includes(item.id);
                    const worn = pet.wornOutfit === item.id;
                    const canAfford = owned || pet.coins >= item.price;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={!canAfford}
                        onClick={() =>
                          openChallenge({
                            action: 'dress',
                            title: owned ? `ارتداء ${item.label}` : `فتح وارتداء ${item.label}`,
                            subtitle: `حلّي المسألة لتلبس ${pet.name} ${item.label}!`,
                            rewardText: item.label,
                            outfitToWear: item.id,
                            cost: owned ? 0 : item.price,
                            isUnlock: !owned,
                            needsGain: { happy: 18 },
                            coinsGain: 8,
                            xpGain: 18
                          })
                        }
                        className={`p-2.5 rounded-xl border text-center space-y-1 transition-all cursor-pointer ${
                          worn
                            ? 'bg-pink-500/20 border-pink-400 text-white'
                            : canAfford
                            ? 'bg-slate-950 border-slate-800 hover:border-pink-400/60 text-white'
                            : 'bg-slate-950/50 border-slate-800/50 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <Shirt className={`w-5 h-5 mx-auto ${worn ? 'text-pink-300' : 'text-slate-300'}`} />
                        <div className="text-xs font-black leading-tight">{item.label}</div>
                        <div className="text-[10px] font-bold text-amber-300">
                          {worn ? 'ترتديه الآن' : owned ? 'مملوك · حل مسألة' : `${toHindi(item.price)} نجمة`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {wardrobeTab === 'themes' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {ROOM_THEMES.map(theme => {
                    const owned = pet.unlockedThemes.includes(theme.id);
                    const active = pet.roomTheme === theme.id;
                    const canAfford = owned || pet.coins >= theme.price;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        disabled={!canAfford}
                        onClick={() =>
                          openChallenge({
                            action: 'dress',
                            title: `تغيير الغرفة إلى ${theme.label}`,
                            subtitle: `حلّي المسألة لتزيين الغرفة بطابع ${theme.label}!`,
                            rewardText: theme.label,
                            themeToUse: theme.id,
                            cost: owned ? 0 : theme.price,
                            needsGain: { happy: 20 },
                            coinsGain: 10,
                            xpGain: 18
                          })
                        }
                        className={`p-3 rounded-xl border text-center space-y-1 transition-all cursor-pointer ${
                          active
                            ? 'bg-amber-500/20 border-amber-400 text-white'
                            : canAfford
                            ? 'bg-slate-950 border-slate-800 hover:border-amber-400/50 text-white'
                            : 'bg-slate-950/50 border-slate-800/50 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <Sparkles className="w-5 h-5 mx-auto text-amber-300" />
                        <div className="text-xs font-black">{theme.label}</div>
                        <div className="text-[10px] font-bold text-amber-300">
                          {active ? 'مفعّل حالياً' : owned ? 'مملوك · حل مسألة' : `${toHindi(theme.price)} نجمة`}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* نافذة السؤال الرياضي الإلزامية مع مؤقت العد التنازلي قبل تنفيذ أي فعل */}
      <AnimatePresence>
        {pendingChallenge && (() => {
          const totalMs = questionTimeLimit * 1000;
          const timePct = Math.max(0, Math.min(100, (timeLeftMs / totalMs) * 100));
          const secDisplay = Math.ceil(timeLeftMs / 1000);
          const isUrgent = secDisplay <= 4 && answerFeedback === 'idle';
          const isWarning = secDisplay <= Math.ceil(questionTimeLimit * 0.5) && !isUrgent;
          const barColor = isUrgent
            ? 'bg-rose-500'
            : isWarning
            ? 'bg-amber-400'
            : 'bg-emerald-400';

          return (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 dir-rtl"
            >
              <motion.div
                initial={{ scale: 0.9, y: 12 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.92, y: 8 }}
                className={`w-full max-w-lg bg-slate-900 border-2 rounded-2xl p-5 shadow-2xl space-y-4 text-center transition-colors ${
                  isUrgent ? 'border-rose-500 shadow-rose-950/60' : 'border-pink-400/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-right">
                    <h3 className="text-lg font-black text-white font-['El_Messiri',serif] flex items-center gap-1.5">
                      {pendingChallenge.foodEmoji && <span>{pendingChallenge.foodEmoji}</span>}
                      <span>{pendingChallenge.title}</span>
                    </h3>
                    <p className="text-xs text-slate-400 font-bold">{pendingChallenge.subtitle}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingChallenge(null)}
                    className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* شريط مؤقت العد التنازلي للاستعجال */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-black">
                    <span
                      className={`flex items-center gap-1 ${
                        isUrgent ? 'text-rose-400 animate-pulse' : isWarning ? 'text-amber-300' : 'text-emerald-300'
                      }`}
                    >
                      <Timer className="w-4 h-4" />
                      <span>
                        {isUrgent ? 'أسرعي! الوقت ينفد!' : 'الوقت المتبقي'}
                      </span>
                    </span>
                    <span
                      className={`font-mono text-sm tabular-nums px-2 py-0.5 rounded-lg ${
                        isUrgent
                          ? 'bg-rose-500/20 text-rose-300 animate-pulse'
                          : isWarning
                          ? 'bg-amber-500/20 text-amber-200'
                          : 'bg-emerald-500/20 text-emerald-200'
                      }`}
                    >
                      {toHindi(secDisplay)} ث
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                    <div
                      className={`h-full transition-[width] duration-100 ease-linear ${barColor}`}
                      style={{ width: `${timePct}%` }}
                    />
                  </div>
                </div>

                <div
                  dir="ltr"
                  className={`py-5 px-4 rounded-xl bg-slate-950 border text-4xl sm:text-5xl font-black font-mono tracking-wide transition-colors ${
                    isUrgent ? 'border-rose-500/60 text-rose-300' : 'border-slate-800 text-amber-300'
                  }`}
                >
                  {pendingChallenge.question.text}
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  {pendingChallenge.question.options.map((opt, idx) => {
                    const isPicked = selectedOption === opt;
                    const isRight = opt === pendingChallenge.question.answer;
                    let cls = 'bg-slate-800 hover:bg-pink-600 border-slate-700 hover:border-pink-400 text-white';
                    if (answerFeedback !== 'idle') {
                      if (isRight) {
                        cls = 'bg-emerald-500 border-emerald-300 text-slate-950';
                      } else if (isPicked) {
                        cls = 'bg-rose-600 border-rose-400 text-white';
                      }
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={answerFeedback !== 'idle'}
                        onClick={() => handleChooseAnswer(opt)}
                        className={`min-h-[58px] py-3 px-4 rounded-xl border-2 font-mono text-2xl font-black transition-all active:scale-95 cursor-pointer tabular-nums relative ${cls}`}
                      >
                        <span className="absolute top-1.5 right-2.5 text-[10px] font-sans opacity-55">
                          {toHindi(idx + 1)}
                        </span>
                        {toHindi(opt)}
                      </button>
                    );
                  })}
                </div>

                {answerFeedback === 'correct' && (
                  <div className="flex items-center justify-center gap-2 text-emerald-400 font-black text-sm">
                    {fastBonusEarned ? (
                      <>
                        <Zap className="w-5 h-5 text-amber-300 fill-amber-300" />
                        <span>سريعة وذكية! إجابة صحيحة (+٥ نجوم سرعة!)</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-5 h-5" />
                        <span>أحسنتِ! إجابة صحيحة</span>
                      </>
                    )}
                  </div>
                )}

                {(answerFeedback === 'wrong' || answerFeedback === 'timeout') && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-center gap-2 text-rose-300 font-black text-sm">
                      <XCircle className="w-5 h-5" />
                      <span>
                        {answerFeedback === 'timeout'
                          ? `انتهى الوقت! الإجابة الصحيحة هي: ${toHindi(pendingChallenge.question.answer)}`
                          : `الإجابة الصحيحة هي: ${toHindi(pendingChallenge.question.answer)}`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleRetryWithNewQuestion}
                      className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm cursor-pointer"
                    >
                      جرّبي سؤالاً جديداً بسرعة!
                    </button>
                  </div>
                )}
              </motion.div>
            </motion.div>
          );
        })()}
      </AnimatePresence>
    </div>
  );
};
