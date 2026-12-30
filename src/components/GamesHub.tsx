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
  Gamepad2,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Star,
  Target,
  Trophy,
  User,
  Users,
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
import { RobloxObbyGame } from './RobloxObbyGame';
import { AzzouzJumpGame } from './AzzouzJumpGame';
import { PetCareGame } from './PetCareGame';

import stageCarRaceImg from '../assets/images/stage_car_race_art_1796542189091.jpg';
import stageDuckHuntImg from '../assets/images/stage_duck_hunt_art_1796542189612.jpg';
import stageBalloonPopImg from '../assets/images/stage_balloon_pop_art_1796542190506.jpg';
import stagePenaltyKickImg from '../assets/images/stage_penalty_kick_art_1796542190108.jpg';
import stageFrogHopImg from '../assets/images/frog_setup_hero_1798568702082.jpg';
import stageTugWarImg from '../assets/images/stage_tug_war_art_1796667190344.jpg';
import stageBrickBreakerImg from '../assets/images/stage_brick_breaker_art_1796667190398.jpg';
import stageRobloxObbyImg from '../assets/images/stage_roblox_obby_art_1796828393386.jpg';
import stageAzzouzJumpImg from '../assets/images/stage_azzouz_hurdles_art_1797064510540.jpg';
import stagePetCareImg from '../assets/images/stage_pet_care_art_1798567700873.jpg';

export type StageId =
  | 'car_race'
  | 'duck_hunt'
  | 'balloon_pop'
  | 'penalty_kick'
  | 'frog_hop'
  | 'tug_war'
  | 'brick_breaker'
  | 'roblox_obby'
  | 'azzouz_jump'
  | 'pet_care';

export type PlayerSection = 'boys' | 'girls';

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
const SECTION_STORAGE_KEY = 'riyadh_ebdaa_games_section_v1';

const STAGES: Array<{
  id: StageId;
  stageNum: number;
  title: string;
  section: 'boys' | 'girls' | 'shared';
  modeSupport: 'solo' | 'both';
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
    title: 'سباق السيارات',
    section: 'boys',
    modeSupport: 'both',
    descMulDiv: 'تزود بالوقود وتسابق بحل مسائل الضرب والقسمة.',
    descAddSub: 'تزود بالوقود وتسابق بحل مسائل الجمع والطرح.',
    image: stageCarRaceImg,
    accentBorder: 'border-amber-500/40 hover:border-amber-400',
    btnClass: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
    fallbackGradient: 'from-amber-900/70 to-slate-950'
  },
  {
    id: 'duck_hunt',
    stageNum: 2,
    title: 'صياد البط',
    section: 'boys',
    modeSupport: 'solo',
    descMulDiv: 'صوّب على البطة الحاملة للناتج الصحيح في البحيرة.',
    descAddSub: 'صوّب على البطة الحاملة لناتج الجمع أو الطرح.',
    image: stageDuckHuntImg,
    accentBorder: 'border-cyan-500/40 hover:border-cyan-400',
    btnClass: 'bg-cyan-500 hover:bg-cyan-400 text-slate-950',
    fallbackGradient: 'from-cyan-900/70 to-slate-950'
  },
  {
    id: 'balloon_pop',
    stageNum: 3,
    title: 'تفجير البالونات',
    section: 'shared',
    modeSupport: 'solo',
    descMulDiv: 'فجّر البالون الذي يحمل الناتج الصحيح قبل صعوده.',
    descAddSub: 'فجّر البالون الحامل لناتج الجمع أو الطرح.',
    image: stageBalloonPopImg,
    accentBorder: 'border-rose-500/40 hover:border-rose-400',
    btnClass: 'bg-rose-500 hover:bg-rose-400 text-white',
    fallbackGradient: 'from-rose-900/70 to-slate-950'
  },
  {
    id: 'penalty_kick',
    stageNum: 4,
    title: 'ركلات الترجيح',
    section: 'boys',
    modeSupport: 'both',
    descMulDiv: 'سدد الكرة داخل الشباك بحل مسائل الضرب والقسمة.',
    descAddSub: 'سدد الكرة داخل الشباك بحل مسائل الجمع والطرح.',
    image: stagePenaltyKickImg,
    accentBorder: 'border-emerald-500/40 hover:border-emerald-400',
    btnClass: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
    fallbackGradient: 'from-emerald-900/70 to-slate-950'
  },
  {
    id: 'frog_hop',
    stageNum: 5,
    title: 'قفز الضفدع',
    section: 'shared',
    modeSupport: 'solo',
    descMulDiv: 'اقفز بالضفدع فوق الورقة الصحيحة نحو الشاطئ.',
    descAddSub: 'اقفز فوق الورقة الحاملة لناتج الجمع أو الطرح.',
    image: stageFrogHopImg,
    accentBorder: 'border-teal-500/40 hover:border-teal-400',
    btnClass: 'bg-teal-500 hover:bg-teal-400 text-slate-950',
    fallbackGradient: 'from-teal-900/70 to-slate-950'
  },
  {
    id: 'tug_war',
    stageNum: 6,
    title: 'شدّ الحبل',
    section: 'boys',
    modeSupport: 'both',
    descMulDiv: 'اسحب الحبل نحو فريقك مع كل إجابة صحيحة.',
    descAddSub: 'اسحب الحبل بحل مسائل الجمع والطرح السريعة.',
    image: stageTugWarImg,
    accentBorder: 'border-orange-500/40 hover:border-orange-400',
    btnClass: 'bg-orange-500 hover:bg-orange-400 text-slate-950',
    fallbackGradient: 'from-orange-900/70 to-slate-950'
  },
  {
    id: 'brick_breaker',
    stageNum: 7,
    title: 'تدمير الطوب',
    section: 'boys',
    modeSupport: 'solo',
    descMulDiv: 'حطّم جدار الطوب بحل مسألة كل طوبة بدقة.',
    descAddSub: 'حطّم جدار الطوب بحل مسائل الجمع والطرح.',
    image: stageBrickBreakerImg,
    accentBorder: 'border-violet-500/40 hover:border-violet-400',
    btnClass: 'bg-violet-500 hover:bg-violet-400 text-white',
    fallbackGradient: 'from-violet-900/70 to-slate-950'
  },
  {
    id: 'roblox_obby',
    stageNum: 8,
    title: 'كنوز روبلوكس',
    section: 'shared',
    modeSupport: 'both',
    descMulDiv: 'تمشَّ في العالم وافتح الصناديق لحل مسائل الضرب والقسمة.',
    descAddSub: 'استكشف المناطق وافتح الكنوز بحل مسائل الجمع والطرح.',
    image: stageRobloxObbyImg,
    accentBorder: 'border-sky-400/50 hover:border-sky-300',
    btnClass: 'bg-sky-400 hover:bg-sky-300 text-slate-950',
    fallbackGradient: 'from-sky-900/70 to-slate-950'
  },
  {
    id: 'azzouz_jump',
    stageNum: 9,
    title: 'عزوز للقفز',
    section: 'boys',
    modeSupport: 'solo',
    descMulDiv: 'اقفز بعزوز فوق الحواجز بحل مسائل الضرب والقسمة.',
    descAddSub: 'اقفز بعزوز فوق الحواجز بحل مسائل الجمع والطرح.',
    image: stageAzzouzJumpImg,
    accentBorder: 'border-amber-400/50 hover:border-amber-300',
    btnClass: 'bg-amber-400 hover:bg-amber-300 text-slate-950',
    fallbackGradient: 'from-orange-900/70 to-slate-950'
  },
  {
    id: 'pet_care',
    stageNum: 1,
    title: 'رعاية الحيوان الأليف',
    section: 'girls',
    modeSupport: 'solo',
    descMulDiv: 'أطعمي حيوانكِ وبدّلي ملابسه بحل مسائل الضرب والقسمة.',
    descAddSub: 'اعتني بحيوانكِ الأليف بحل مسائل الجمع والطرح.',
    image: stagePetCareImg,
    accentBorder: 'border-pink-400/50 hover:border-pink-300',
    btnClass: 'bg-pink-400 hover:bg-pink-300 text-slate-950',
    fallbackGradient: 'from-pink-900/70 to-slate-950'
  }
];

const DEFAULT_STAGE_PROGRESS: Record<StageId, StageProgress> = {
  car_race: { completed: false, stars: 0 },
  duck_hunt: { completed: false, stars: 0 },
  balloon_pop: { completed: false, stars: 0 },
  penalty_kick: { completed: false, stars: 0 },
  frog_hop: { completed: false, stars: 0 },
  tug_war: { completed: false, stars: 0 },
  brick_breaker: { completed: false, stars: 0 },
  roblox_obby: { completed: false, stars: 0 },
  azzouz_jump: { completed: false, stars: 0 },
  pet_care: { completed: false, stars: 0 }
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
  const [playerSection, setPlayerSection] = useState<PlayerSection>(() => {
    if (initialStage === 'pet_care') return 'girls';
    try {
      const saved = localStorage.getItem(SECTION_STORAGE_KEY);
      if (saved === 'girls' || saved === 'boys') return saved;
    } catch {
      // ignore
    }
    return 'boys';
  });
  const [activeTrack, setActiveTrack] = useState<MathTrack>(initialTrack);
  const [activeStage, setActiveStage] = useState<StageId | null>(initialStage);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [copiedStudentLink, setCopiedStudentLink] = useState<boolean>(false);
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

  useEffect(() => {
    setActiveTrack(initialTrack);
  }, [initialTrack]);

  useEffect(() => {
    try {
      localStorage.setItem(SECTION_STORAGE_KEY, playerSection);
    } catch {
      // ignore
    }
  }, [playerSection]);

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

  if (activeStage === 'car_race') {
    return (
      <CarRaceGame
        onBack={() => setActiveStage(null)}
        backLabel="المراحل"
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
        backLabel="المراحل"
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
        backLabel="المراحل"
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
        backLabel="المراحل"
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
        backLabel="المراحل"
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
        backLabel="المراحل"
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
        backLabel="المراحل"
        stageNumber={7}
        initialTrack={activeTrack}
        onStageComplete={stars => updateStageProgress('brick_breaker', stars)}
        onNextStage={() => setActiveStage('roblox_obby')}
      />
    );
  }
  if (activeStage === 'roblox_obby') {
    return (
      <RobloxObbyGame
        onBack={() => setActiveStage(null)}
        backLabel="المراحل"
        stageNumber={8}
        initialTrack={activeTrack}
        onStageComplete={stars => updateStageProgress('roblox_obby', stars)}
        onNextStage={() => setActiveStage('azzouz_jump')}
      />
    );
  }
  if (activeStage === 'azzouz_jump') {
    return (
      <AzzouzJumpGame
        onBack={() => setActiveStage(null)}
        backLabel="المراحل"
        stageNumber={9}
        initialTrack={activeTrack}
        onStageComplete={stars => updateStageProgress('azzouz_jump', stars)}
      />
    );
  }
  if (activeStage === 'pet_care') {
    return (
      <PetCareGame
        onBack={() => setActiveStage(null)}
        backLabel="المراحل"
        stageNumber={1}
        initialTrack={activeTrack}
        onStageComplete={stars => updateStageProgress('pet_care', stars)}
        onNextStage={() => setActiveStage('balloon_pop')}
      />
    );
  }

  const visibleStages =
    playerSection === 'girls'
      ? STAGES.filter(s => s.section === 'girls' || s.section === 'shared').sort(
          (a, b) => (a.section === 'girls' ? -1 : 1) - (b.section === 'girls' ? -1 : 1)
        )
      : STAGES.filter(s => s.section === 'boys' || s.section === 'shared');

  const completedCount = visibleStages.filter(s => progress[s.id]?.completed).length;
  const totalStars = visibleStages.reduce((acc, s) => acc + (progress[s.id]?.stars || 0), 0);

  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans flex flex-col justify-between dir-rtl">
      {/* ترويسة علوية مدمجة ومختصرة */}
      <header className="border-b border-slate-800 bg-slate-950/90 backdrop-blur-md py-1.5 px-3 md:px-6 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {!gamesOnly ? (
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                onBack();
              }}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>الرئيسية</span>
            </button>
          ) : (
            <span className="px-2 py-0.5 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[11px] font-black whitespace-nowrap">
              تدريب الطالب · قسم الألعاب
            </span>
          )}
          <div className="flex items-center gap-1.5">
            <Gamepad2 className="w-4 h-4 text-amber-400" />
            <h2 className="text-xs sm:text-sm font-black text-white font-['El_Messiri',serif] whitespace-nowrap">
              قسم الألعاب التفاعلية
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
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
                  setCopiedStudentLink(true);
                  setTimeout(() => setCopiedStudentLink(false), 2600);
                }
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-black border flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                copiedStudentLink
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border-cyan-500/35'
              }`}
              title="نسخ رابط تدريب الطالب لمشاركته مباشرة"
            >
              {copiedStudentLink ? <Check className="w-3 h-3" /> : <Share2 className="w-3 h-3" />}
              <span>{copiedStudentLink ? 'تم نسخ رابط تدريب الطالب' : 'نسخ رابط تدريب الطالب'}</span>
            </button>
          )}
          {completedCount > 0 && (
            <button
              type="button"
              onClick={resetCurrentTrackProgress}
              className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 text-[11px] font-bold border border-slate-800 flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title="بدء مراحل هذا القسم من جديد"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">تصفير</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setSoundOn(!soundOn)}
            className="p-1.5 rounded-lg bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {soundOn ? <Volume2 className="w-3.5 h-3.5 text-amber-400" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-3 sm:p-4 max-w-6xl mx-auto w-full my-auto space-y-3">
        {/* شريط اختيار ولد / بنت + اختيار القسم + ملخص التقدم */}
        <div className="w-full bg-slate-900/90 border border-slate-800 rounded-2xl p-2.5 sm:px-3.5 flex flex-wrap items-center justify-between gap-2.5">
          {/* اختيار ولد أو بنت */}
          <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                setPlayerSection('boys');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                playerSection === 'boys'
                  ? 'bg-sky-500 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span>👦</span>
              <span>ولد (البنين)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                setPlayerSection('girls');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                playerSection === 'girls'
                  ? 'bg-pink-400 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span>👧</span>
              <span>بنت (البنات)</span>
            </button>
          </div>

          {/* التبديل السريع بين القسمين من الخارج */}
          <div className="flex items-center gap-1.5 bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                setActiveTrack('mul_div');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                activeTrack === 'mul_div'
                  ? 'bg-amber-500 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span className="font-mono">× ÷</span>
              <span>الضرب والقسمة</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                setActiveTrack('add_sub');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                activeTrack === 'add_sub'
                  ? 'bg-emerald-500 text-slate-950 shadow'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span className="font-mono">+ −</span>
              <span>الجمع والطرح</span>
            </button>
          </div>

          {/* ملخص المراحل والنجوم */}
          <div className="flex items-center gap-3 text-[11px] font-bold font-mono tabular-nums">
            <span className="flex items-center gap-1 text-emerald-400">
              <Trophy className="w-3.5 h-3.5" />
              <span>{toHindi(completedCount)}/{toHindi(visibleStages.length)}</span>
            </span>
            <span className="flex items-center gap-1 text-amber-400">
              <Star className="w-3.5 h-3.5 fill-amber-400" />
              <span>{toHindi(totalStars)}/{toHindi(visibleStages.length * 3)}</span>
            </span>
          </div>
        </div>

        {/* عنوان القسم النشط */}
        <div className="w-full flex items-center justify-between px-1 text-xs font-bold text-slate-400">
          <span className={playerSection === 'girls' ? 'text-pink-300' : 'text-sky-300'}>
            {playerSection === 'girls'
              ? 'ألعاب البنات · الأولى: رعاية الحيوان الأليف، تليها الألعاب المشتركة'
              : 'ألعاب البنين · تسع مراحل من التحديات والمغامرات'}
          </span>
          <span className="hidden sm:inline text-slate-500">
            فردي أو زوجي حسب الرمز أعلى كل بطاقة
          </span>
        </div>

        {/* شبكة مربعات الألعاب المصغرة والمدمجة */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-3 w-full">
          {visibleStages.map((stage, idx) => {
            const stProg = progress[stage.id] || { completed: false, stars: 0 };
            const isBroken = brokenImages[stage.id];
            const isBoth = stage.modeSupport === 'both';
            const displayStageNum = playerSection === 'girls' ? idx + 1 : stage.stageNum;

            return (
              <motion.div
                key={stage.id}
                whileHover={{ y: -2 }}
                onClick={() => {
                  sounds.playTap();
                  setActiveStage(stage.id);
                }}
                className={`bg-slate-900 border ${stage.accentBorder} rounded-xl overflow-hidden shadow-lg flex flex-col justify-between transition-all cursor-pointer group`}
              >
                {/* صورة مصغرة مدمجة للعبة */}
                <div className="relative h-24 sm:h-28 w-full overflow-hidden bg-slate-950">
                  {!isBroken ? (
                    <img
                      src={stage.image}
                      alt={stage.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenImages(prev => ({ ...prev, [stage.id]: true }))
                      }
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div
                      className={`w-full h-full bg-gradient-to-br ${stage.fallbackGradient} flex items-center justify-center`}
                    >
                      {stage.id === 'car_race' ? (
                        <Car className="w-8 h-8 text-amber-300" />
                      ) : stage.id === 'duck_hunt' ? (
                        <Target className="w-8 h-8 text-cyan-300" />
                      ) : stage.id === 'brick_breaker' ? (
                        <Sparkles className="w-8 h-8 text-violet-300" />
                      ) : (
                        <Award className="w-8 h-8 text-emerald-300" />
                      )}
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/25 to-transparent" />

                  {/* رمز فردي فقط / فردي وزوجي أعلى اليسار */}
                  <div
                    title={isBoth ? 'تُعلب فردي وزوجي (١ ضد ١)' : 'لعبة فردية فقط'}
                    className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-black flex items-center gap-1 border backdrop-blur-sm ${
                      isBoth
                        ? 'bg-amber-500/90 text-slate-950 border-amber-200'
                        : 'bg-slate-900/85 text-cyan-300 border-cyan-500/40'
                    }`}
                  >
                    {isBoth ? <Users className="w-3 h-3" /> : <User className="w-3 h-3" />}
                    <span>{isBoth ? 'فردي / زوجي' : 'فردي'}</span>
                  </div>

                  {/* رقم المرحلة والنجوم */}
                  <div className="absolute bottom-1.5 right-2 left-2 flex items-center justify-between text-[10px] font-black">
                    <span className="text-white drop-shadow">
                      {stage.section === 'girls'
                        ? 'لعبة البنات الأولى'
                        : stage.section === 'shared'
                        ? `مرحلة ${toHindi(displayStageNum)} · مشتركة`
                        : `مرحلة ${toHindi(displayStageNum)}`}
                    </span>
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3].map(starIdx => (
                        <Star
                          key={starIdx}
                          className={`w-3 h-3 ${
                            starIdx <= stProg.stars
                              ? 'text-amber-400 fill-amber-400'
                              : 'text-slate-500/70'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* تفاصيل مصغرة وزر تشغيل مدمج */}
                <div className="p-2.5 flex-1 flex flex-col justify-between space-y-2 text-right">
                  <div>
                    <h3 className="text-sm font-black text-white font-['El_Messiri',serif] leading-tight truncate">
                      {stage.title}
                    </h3>
                    <p className="text-[11px] text-slate-400 font-medium line-clamp-1 mt-0.5">
                      {activeTrack === 'mul_div' ? stage.descMulDiv : stage.descAddSub}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      sounds.playTap();
                      setActiveStage(stage.id);
                    }}
                    className={`w-full py-1.5 px-2.5 rounded-lg font-black text-[11px] flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer whitespace-nowrap ${stage.btnClass}`}
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>{stProg.completed ? 'العب مجدداً' : 'ابدأ اللعب'}</span>
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      </main>

      <footer className="py-1.5 text-center border-t border-slate-900 bg-slate-950/70">
        <span className="text-[11px] text-slate-300 font-bold">
          <span className="text-amber-400 font-black">مدارس رياض الإبداع</span>
          <span className="mx-2 text-slate-600">•</span>
          <span>أ/ أسامة إبراهيم</span>
        </span>
      </footer>
    </div>
  );
};
