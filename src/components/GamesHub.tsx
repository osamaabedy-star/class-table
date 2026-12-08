/**
 * قسم الألعاب التفاعلية — نظام المراحل السبعة المتدرجة
 * ١: سباق السيارات • ٢: صياد البط • ٣: تفجير البالونات • ٤: ركلات الترجيح • ٥: قفز الضفدع • ٦: شدّ الحبل • ٧: تدمير الطوب
 */

import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  Car,
  Check,
  CheckCircle2,
  Gamepad2,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Star,
  Target,
  Trophy,
  Volume2,
  VolumeX
} from 'lucide-react';
import { sounds } from '../utils/audio';
import { toHindi } from '../utils/format';
import { getPublicUrl, copyToClipboard } from '../utils/publicUrl';
import { MathTrack } from '../utils/mathQuestions';
import { CarRaceGame } from './CarRaceGame';
import { DuckHuntGame } from './DuckHuntGame';
import { BalloonPopGame } from './BalloonPopGame';
import { PenaltyKickGame } from './PenaltyKickGame';
import { FrogHopGame } from './FrogHopGame';
import { TugOfWarGame } from './TugOfWarGame';
import { BrickBreakerGame } from './BrickBreakerGame';

import stageCarRaceImg from '../assets/images/stage_car_race_art_1796542189091.jpg';
import stageDuckHuntImg from '../assets/images/stage_duck_hunt_art_1796542189612.jpg';
import stageBalloonPopImg from '../assets/images/stage_balloon_pop_art_1796542190506.jpg';
import stagePenaltyKickImg from '../assets/images/stage_penalty_kick_art_1796542190108.jpg';
import stageFrogHopImg from '../assets/images/stage_frog_hop_art_1796667189921.jpg';
import stageTugWarImg from '../assets/images/stage_tug_war_art_1796667190344.jpg';
import stageBrickBreakerImg from '../assets/images/stage_brick_breaker_art_1796667190398.jpg';

export type StageId =
  | 'car_race'
  | 'duck_hunt'
  | 'balloon_pop'
  | 'penalty_kick'
  | 'frog_hop'
  | 'tug_war'
  | 'brick_breaker';

interface GamesHubProps {
  onBack: () => void;
  gamesOnly?: boolean;
  initialStage?: StageId | null;
  initialTrack?: MathTrack;
}

interface StageProgress {
  completed: boolean;
  stars: number;
}

const STORAGE_KEY_V1 = 'riyadh_ebdaa_game_stages_v1';
const STORAGE_KEY_V2 = 'riyadh_ebdaa_game_stages_v2';

const STAGES: Array<{
  id: StageId;
  stageNum: number;
  title: string;
  subtitleMulDiv: string;
  subtitleAddSub: string;
  descMulDiv: string;
  descAddSub: string;
  image: string;
  accentBorder: string;
  btnClass: string;
  fallbackGradient: string;
}> = [
  {
    id: 'car_race',
    stageNum: 1,
    title: 'سباق أبطال السيارات',
    subtitleMulDiv: 'فردي أو زوجي · ضرب وقسمة',
    subtitleAddSub: 'فردي أو زوجي · جمع وطرح',
    descMulDiv: 'تزود بالوقود وتسابق بسيارتك نحو خط النهاية بحل مسائل الضرب والقسمة.',
    descAddSub: 'تزود بالوقود وتسابق بسيارتك نحو خط النهاية بحل مسائل الجمع والطرح.',
    image: stageCarRaceImg,
    accentBorder: 'border-amber-500/40 hover:border-amber-400',
    btnClass: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
    fallbackGradient: 'from-amber-900/70 to-slate-950'
  },
  {
    id: 'duck_hunt',
    stageNum: 2,
    title: 'صياد البط',
    subtitleMulDiv: 'تصويب سريع · ضرب وقسمة',
    subtitleAddSub: 'تصويب سريع · جمع وطرح',
    descMulDiv: 'صوّب واضغط على البطة الحاملة للناتج الصحيح أثناء حركتها في البحيرة.',
    descAddSub: 'صوّب واضغط على البطة الحاملة لناتج الجمع أو الطرح الصحيح في البحيرة.',
    image: stageDuckHuntImg,
    accentBorder: 'border-cyan-500/40 hover:border-cyan-400',
    btnClass: 'bg-cyan-500 hover:bg-cyan-400 text-slate-950',
    fallbackGradient: 'from-cyan-900/70 to-slate-950'
  },
  {
    id: 'balloon_pop',
    stageNum: 3,
    title: 'تفجير البالونات',
    subtitleMulDiv: 'تحدي السماء · سرعة التركيز',
    subtitleAddSub: 'تحدي السماء · جمع وطرح',
    descMulDiv: 'فجّر البالون الطائر الذي يحمل الناتج الصحيح قبل صعوده للأعلى.',
    descAddSub: 'فجّر البالون الحامل لناتج الجمع أو الطرح الصحيح قبل صعوده للأعلى.',
    image: stageBalloonPopImg,
    accentBorder: 'border-rose-500/40 hover:border-rose-400',
    btnClass: 'bg-rose-500 hover:bg-rose-400 text-white',
    fallbackGradient: 'from-rose-900/70 to-slate-950'
  },
  {
    id: 'penalty_kick',
    stageNum: 4,
    title: 'ركلات الترجيح',
    subtitleMulDiv: 'المواجهة الحاسمة · فردي أو زوجي',
    subtitleAddSub: 'المواجهة الحاسمة · جمع وطرح',
    descMulDiv: 'سدد الكرة داخل الشباك عبر حل مسائل الضرب والقسمة واحسم البطولة.',
    descAddSub: 'سدد الكرة داخل الشباك عبر حل مسائل الجمع والطرح أمام الحارس.',
    image: stagePenaltyKickImg,
    accentBorder: 'border-emerald-500/40 hover:border-emerald-400',
    btnClass: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
    fallbackGradient: 'from-emerald-900/70 to-slate-950'
  },
  {
    id: 'frog_hop',
    stageNum: 5,
    title: 'قفز الضفدع',
    subtitleMulDiv: 'عبور النهر · أوراق الزنبق',
    subtitleAddSub: 'عبور النهر · جمع وطرح',
    descMulDiv: 'اقفز بالضفدع فوق ورقة الزنبق الحاملة للناتج الصحيح حتى الضفة الذهبية.',
    descAddSub: 'اقفز بالضفدع فوق الورقة الحاملة لناتج الجمع أو الطرح حتى الضفة الذهبية.',
    image: stageFrogHopImg,
    accentBorder: 'border-teal-500/40 hover:border-teal-400',
    btnClass: 'bg-teal-500 hover:bg-teal-400 text-slate-950',
    fallbackGradient: 'from-teal-900/70 to-slate-950'
  },
  {
    id: 'tug_war',
    stageNum: 6,
    title: 'شدّ الحبل الرياضي',
    subtitleMulDiv: 'تحدي القوة · فردي أو ١ ضد ١',
    subtitleAddSub: 'تحدي القوة · جمع وطرح',
    descMulDiv: 'اسحب الحبل نحو فريقك مع كل إجابة صحيحة حتى تتجاوز خط الفوز.',
    descAddSub: 'اسحب الحبل نحو فريقك بحل مسائل الجمع والطرح السريعة قبل منافسك.',
    image: stageTugWarImg,
    accentBorder: 'border-orange-500/40 hover:border-orange-400',
    btnClass: 'bg-orange-500 hover:bg-orange-400 text-slate-950',
    fallbackGradient: 'from-orange-900/70 to-slate-950'
  },
  {
    id: 'brick_breaker',
    stageNum: 7,
    title: 'تدمير الطوب',
    subtitleMulDiv: 'المرحلة الختامية · كرة الطاقة',
    subtitleAddSub: 'المرحلة الختامية · جمع وطرح',
    descMulDiv: 'أطلق كرة الطاقة الذهبية لتحطيم الطوب الكريستالي الحامل للإجابة الصحيحة.',
    descAddSub: 'أطلق كرة الطاقة لتحطيم الطوب الحامل لناتج الجمع أو الطرح الصحيح.',
    image: stageBrickBreakerImg,
    accentBorder: 'border-violet-500/40 hover:border-violet-400',
    btnClass: 'bg-violet-500 hover:bg-violet-400 text-white',
    fallbackGradient: 'from-violet-900/70 to-slate-950'
  }
];

const DEFAULT_STAGE_PROGRESS: Record<StageId, StageProgress> = {
  car_race: { completed: false, stars: 0 },
  duck_hunt: { completed: false, stars: 0 },
  balloon_pop: { completed: false, stars: 0 },
  penalty_kick: { completed: false, stars: 0 },
  frog_hop: { completed: false, stars: 0 },
  tug_war: { completed: false, stars: 0 },
  brick_breaker: { completed: false, stars: 0 }
};

type TrackProgressMap = Record<MathTrack, Record<StageId, StageProgress>>;

const createFreshTrackProgress = (): TrackProgressMap => ({
  mul_div: { ...DEFAULT_STAGE_PROGRESS },
  add_sub: { ...DEFAULT_STAGE_PROGRESS }
});

export const GamesHub: React.FC<GamesHubProps> = ({
  onBack,
  gamesOnly = false,
  initialStage = null,
  initialTrack = 'mul_div'
}) => {
  const [activeTrack, setActiveTrack] = useState<MathTrack>(initialTrack);
  const [activeStage, setActiveStage] = useState<StageId | null>(initialStage);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [copiedParentLink, setCopiedParentLink] = useState<boolean>(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [allProgress, setAllProgress] = useState<TrackProgressMap>(() => {
    const fresh = createFreshTrackProgress();
    try {
      const savedV2 = localStorage.getItem(STORAGE_KEY_V2);
      if (savedV2) {
        const parsed = JSON.parse(savedV2);
        return {
          mul_div: { ...DEFAULT_STAGE_PROGRESS, ...(parsed.mul_div || {}) },
          add_sub: { ...DEFAULT_STAGE_PROGRESS, ...(parsed.add_sub || {}) }
        };
      }
      const savedV1 = localStorage.getItem(STORAGE_KEY_V1);
      if (savedV1) {
        return {
          mul_div: { ...DEFAULT_STAGE_PROGRESS, ...JSON.parse(savedV1) },
          add_sub: { ...DEFAULT_STAGE_PROGRESS }
        };
      }
    } catch {
      // ignore storage error
    }
    return fresh;
  });

  const progress = allProgress[activeTrack];

  useEffect(() => {
    sounds.enabled = soundOn;
  }, [soundOn]);

  const updateStageProgress = (id: StageId, stars: number) => {
    setAllProgress(prev => {
      const trackPrev = prev[activeTrack] || { ...DEFAULT_STAGE_PROGRESS };
      const existing = trackPrev[id] || { completed: false, stars: 0 };
      const updated: TrackProgressMap = {
        ...prev,
        [activeTrack]: {
          ...trackPrev,
          [id]: {
            completed: true,
            stars: Math.max(existing.stars, stars)
          }
        }
      };
      try {
        localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(updated));
      } catch {
        // ignore storage error
      }
      return updated;
    });
  };

  const resetCurrentTrackProgress = () => {
    sounds.playTap();
    setAllProgress(prev => {
      const updated: TrackProgressMap = {
        ...prev,
        [activeTrack]: { ...DEFAULT_STAGE_PROGRESS }
      };
      try {
        localStorage.setItem(STORAGE_KEY_V2, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  // تشغيل المرحلة المختارة مباشرة ضمن القسم الحالي
  if (activeStage === 'car_race') {
    return (
      <CarRaceGame
        onBack={() => setActiveStage(null)}
        backLabel="خريطة المراحل"
        stageNumber={1}
        initialTrack={activeTrack}
        onStageComplete={stars => updateStageProgress('car_race', stars)}
        onNextStage={() => setActiveStage('duck_hunt')}
      />
    );
  }
  if (activeStage === 'duck_hunt') {
    return (
      <DuckHuntGame
        onBack={() => setActiveStage(null)}
        backLabel="خريطة المراحل"
        stageNumber={2}
        initialTrack={activeTrack}
        onStageComplete={stars => updateStageProgress('duck_hunt', stars)}
        onNextStage={() => setActiveStage('balloon_pop')}
      />
    );
  }
  if (activeStage === 'balloon_pop') {
    return (
      <BalloonPopGame
        onBack={() => setActiveStage(null)}
        backLabel="خريطة المراحل"
        stageNumber={3}
        initialTrack={activeTrack}
        onStageComplete={stars => updateStageProgress('balloon_pop', stars)}
        onNextStage={() => setActiveStage('penalty_kick')}
      />
    );
  }
  if (activeStage === 'penalty_kick') {
    return (
      <PenaltyKickGame
        onBack={() => setActiveStage(null)}
        backLabel="خريطة المراحل"
        stageNumber={4}
        initialTrack={activeTrack}
        onStageComplete={stars => updateStageProgress('penalty_kick', stars)}
        onNextStage={() => setActiveStage('frog_hop')}
      />
    );
  }
  if (activeStage === 'frog_hop') {
    return (
      <FrogHopGame
        onBack={() => setActiveStage(null)}
        backLabel="خريطة المراحل"
        stageNumber={5}
        initialTrack={activeTrack}
        onStageComplete={stars => updateStageProgress('frog_hop', stars)}
        onNextStage={() => setActiveStage('tug_war')}
      />
    );
  }
  if (activeStage === 'tug_war') {
    return (
      <TugOfWarGame
        onBack={() => setActiveStage(null)}
        backLabel="خريطة المراحل"
        stageNumber={6}
        initialTrack={activeTrack}
        onStageComplete={stars => updateStageProgress('tug_war', stars)}
        onNextStage={() => setActiveStage('brick_breaker')}
      />
    );
  }
  if (activeStage === 'brick_breaker') {
    return (
      <BrickBreakerGame
        onBack={() => setActiveStage(null)}
        backLabel="خريطة المراحل"
        stageNumber={7}
        initialTrack={activeTrack}
        onStageComplete={stars => updateStageProgress('brick_breaker', stars)}
      />
    );
  }

  const completedCount = STAGES.filter(s => progress[s.id]?.completed).length;
  const totalStars = STAGES.reduce((acc, s) => acc + (progress[s.id]?.stars || 0), 0);

  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans flex flex-col justify-between dir-rtl">
      {/* الشريط العلوي */}
      <header className="border-b border-slate-800 bg-slate-950/90 backdrop-blur-md py-2.5 px-4 md:px-8 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {!gamesOnly ? (
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                onBack();
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>الرئيسية</span>
            </button>
          ) : (
            <span className="px-2.5 py-1 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[11px] font-black whitespace-nowrap">
              بوابة الألعاب · لولي الأمر والطالب
            </span>
          )}
          <div className="flex items-center gap-2">
            <Gamepad2 className="w-5 h-5 text-amber-400" />
            <h2 className="text-sm sm:text-base font-black text-white font-['El_Messiri',serif] whitespace-nowrap">
              قسم الألعاب التفاعلية — المراحل
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!gamesOnly && (
            <button
              type="button"
              onClick={async () => {
                sounds.playTap();
                const targetPath = activeTrack === 'add_sub' ? '/games?track=add_sub' : '/games';
                const link = getPublicUrl(targetPath);
                const ok = await copyToClipboard(link);
                if (ok) {
                  sounds.playSuccess();
                  setCopiedParentLink(true);
                  setTimeout(() => setCopiedParentLink(false), 2600);
                }
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-black border flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                copiedParentLink
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border-cyan-500/35'
              }`}
              title="نسخ رابط مخصص للألعاب فقط لمشاركته مع أولياء الأمور"
            >
              {copiedParentLink ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedParentLink ? 'تم نسخ رابط الألعاب' : 'نسخ رابط الألعاب للأهالي'}</span>
            </button>
          )}
          {completedCount > 0 && (
            <button
              type="button"
              onClick={resetCurrentTrackProgress}
              className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-bold border border-slate-800 flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title="بدء مراحل هذا القسم من جديد"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">تصفير المراحل</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setSoundOn(!soundOn)}
            className="p-2 rounded-xl bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-amber-400" /> : <VolumeX className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* خريطة المراحل السبعة */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 max-w-6xl mx-auto w-full my-auto space-y-4">
        {/* اختيار القسم: الضرب والقسمة أو الجمع والطرح */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              sounds.playTap();
              setActiveTrack('mul_div');
            }}
            className={`p-3.5 rounded-2xl border-2 text-right transition-all cursor-pointer flex items-center justify-between gap-3 ${
              activeTrack === 'mul_div'
                ? 'bg-gradient-to-l from-amber-500/20 via-slate-900 to-slate-900 border-amber-400 shadow-lg shadow-amber-500/10'
                : 'bg-slate-900/70 border-slate-800 hover:border-slate-600 opacity-80 hover:opacity-100'
            }`}
          >
            <div className="space-y-0.5">
              <div className="text-base sm:text-lg font-black text-white font-['El_Messiri',serif]">
                قسم الضرب والقسمة
              </div>
              <div className="text-xs font-bold text-slate-300">
                جداول الضرب (١–١٢) والقسمة عبر ٧ ألعاب تفاعلية
              </div>
            </div>
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center font-mono font-black text-lg shrink-0 border ${
                activeTrack === 'mul_div'
                  ? 'bg-amber-500 text-slate-950 border-amber-300'
                  : 'bg-slate-800 text-amber-300 border-slate-700'
              }`}
            >
              × ÷
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              sounds.playTap();
              setActiveTrack('add_sub');
            }}
            className={`p-3.5 rounded-2xl border-2 text-right transition-all cursor-pointer flex items-center justify-between gap-3 ${
              activeTrack === 'add_sub'
                ? 'bg-gradient-to-l from-emerald-500/20 via-slate-900 to-slate-900 border-emerald-400 shadow-lg shadow-emerald-500/10'
                : 'bg-slate-900/70 border-slate-800 hover:border-slate-600 opacity-80 hover:opacity-100'
            }`}
          >
            <div className="space-y-0.5">
              <div className="text-base sm:text-lg font-black text-white font-['El_Messiri',serif]">
                قسم الجمع والطرح
              </div>
              <div className="text-xs font-bold text-slate-300">
                جمع وطرح (رقم، رقمين، ٣ أرقام) عبر نفس الألعاب السبعة
              </div>
            </div>
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center font-mono font-black text-lg shrink-0 border ${
                activeTrack === 'add_sub'
                  ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                  : 'bg-slate-800 text-emerald-300 border-slate-700'
              }`}
            >
              + −
            </div>
          </button>
        </div>

        {/* ملخص التقدم في المراحل */}
        <div className="w-full bg-slate-900/90 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white font-['El_Messiri',serif]">
              {activeTrack === 'mul_div'
                ? 'رحلة أبطال الضرب والقسمة'
                : 'رحلة أبطال الجمع والطرح'}
            </h1>
            <p className="text-xs text-slate-400 font-bold mt-0.5">
              {activeTrack === 'mul_div'
                ? 'سبع مراحل مشوّقة — اختر أي لعبة وتحكم بجداول الضرب والقسمة بسهولة'
                : 'سبع مراحل مشوّقة — تحكم بالجمع والطرح (رقم من رقم، رقمين من رقمين، ٣ أرقام) بسهولة'}
            </p>
          </div>

          <div className="flex items-center gap-5 text-xs font-bold font-mono">
            <div className="flex items-center gap-1.5 text-emerald-400">
              <Trophy className="w-4 h-4" />
              <span>المراحل المنجزة: {toHindi(completedCount)} / {toHindi(STAGES.length)}</span>
            </div>
            <span className="text-slate-700">|</span>
            <div className="flex items-center gap-1.5 text-amber-400">
              <Star className="w-4 h-4 fill-amber-400" />
              <span>النجوم: {toHindi(totalStars)} / {toHindi(STAGES.length * 3)}</span>
            </div>
          </div>
        </div>

        {/* شريط تسلسل المراحل البصري */}
        <div className="w-full hidden sm:flex flex-wrap items-center justify-center gap-x-2 gap-y-2 px-3 py-2 text-[11px] font-black text-slate-300 bg-slate-900/50 border border-slate-800/80 rounded-2xl">
          {STAGES.map((st, idx) => {
            const done = progress[st.id]?.completed;
            return (
              <React.Fragment key={st.id}>
                <button
                  type="button"
                  onClick={() => {
                    sounds.playTap();
                    setActiveStage(st.id);
                  }}
                  className="flex items-center gap-1.5 px-2 py-1 rounded-xl hover:bg-slate-800/80 hover:text-amber-300 transition-colors cursor-pointer"
                >
                  <span
                    className={`w-6 h-6 rounded-lg flex items-center justify-center font-mono text-[11px] border ${
                      done
                        ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                        : 'bg-slate-800 text-amber-300 border-slate-700'
                    }`}
                  >
                    {done ? <CheckCircle2 className="w-3.5 h-3.5" /> : toHindi(st.stageNum)}
                  </span>
                  <span className="whitespace-nowrap">{st.title}</span>
                </button>
                {idx < STAGES.length - 1 && (
                  <div className="w-4 h-0.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        done ? 'bg-emerald-500 w-full' : 'w-0'
                      }`}
                    />
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* شبكة مربعات الألعاب المصغرة الجذابة مع صورة كل لعبة */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 w-full">
          {STAGES.map(stage => {
            const stProg = progress[stage.id] || { completed: false, stars: 0 };
            const isBroken = brokenImages[stage.id];

            return (
              <motion.div
                key={stage.id}
                whileHover={{ y: -3 }}
                className={`bg-slate-900 border-2 ${stage.accentBorder} rounded-2xl overflow-hidden shadow-xl flex flex-col justify-between transition-all`}
              >
                {/* صورة اللعبة داخل المربع */}
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-950">
                  {!isBroken ? (
                    <img
                      src={stage.image}
                      alt={stage.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages(prev => ({ ...prev, [stage.id]: true }))
                      }
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div
                      className={`w-full h-full bg-gradient-to-br ${stage.fallbackGradient} flex items-center justify-center`}
                    >
                      {stage.id === 'car_race' ? (
                        <Car className="w-12 h-12 text-amber-300" />
                      ) : stage.id === 'duck_hunt' ? (
                        <Target className="w-12 h-12 text-cyan-300" />
                      ) : stage.id === 'brick_breaker' ? (
                        <Sparkles className="w-12 h-12 text-violet-300" />
                      ) : (
                        <Award className="w-12 h-12 text-emerald-300" />
                      )}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-transparent" />

                  {/* رقم المرحلة وحالة الإنجاز على حافة الصورة */}
                  <div className="absolute bottom-2 right-3 left-3 flex items-center justify-between text-xs font-black">
                    <span className="text-white drop-shadow">
                      المرحلة {toHindi(stage.stageNum)}
                    </span>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3].map(starIdx => (
                        <Star
                          key={starIdx}
                          className={`w-3.5 h-3.5 ${
                            starIdx <= stProg.stars
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-slate-500/70'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* تفاصيل ومحتوى مختصر داخل المربع */}
                <div className="p-3.5 flex-1 flex flex-col justify-between space-y-3 text-right">
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold text-slate-400">
                      {activeTrack === 'mul_div' ? stage.subtitleMulDiv : stage.subtitleAddSub}
                    </div>
                    <h3 className="text-base font-black text-white font-['El_Messiri',serif] leading-snug">
                      {stage.title}
                    </h3>
                    <p className="text-xs text-slate-300 font-medium leading-relaxed line-clamp-2">
                      {activeTrack === 'mul_div' ? stage.descMulDiv : stage.descAddSub}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setActiveStage(stage.id);
                    }}
                    className={`w-full py-2.5 px-3 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap ${stage.btnClass}`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{stProg.completed ? 'العب مجدداً' : `ابدأ المرحلة ${toHindi(stage.stageNum)}`}</span>
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      </main>

      <footer className="py-2.5 text-center border-t border-slate-900 bg-slate-950/70">
        <span className="text-xs text-slate-300 font-bold">
          <span className="text-amber-400 font-black">مدارس رياض الإبداع</span>
          <span className="mx-2 text-slate-600">•</span>
          <span>أ/ أسامة إبراهيم</span>
        </span>
      </footer>
    </div>
  );
};
