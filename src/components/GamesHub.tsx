/**
 * قسم الألعاب التفاعلية — نظام المراحل الأربعة المتدرجة
 * المرحلة ١: سباق السيارات • المرحلة ٢: صياد البط • المرحلة ٣: تفجير البالونات • المرحلة ٤: ركلات الترجيح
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
  Star,
  Target,
  Trophy,
  Volume2,
  VolumeX
} from 'lucide-react';
import { sounds } from '../utils/audio';
import { toHindi } from '../utils/format';
import { getPublicUrl, copyToClipboard } from '../utils/publicUrl';
import { CarRaceGame } from './CarRaceGame';
import { DuckHuntGame } from './DuckHuntGame';
import { BalloonPopGame } from './BalloonPopGame';
import { PenaltyKickGame } from './PenaltyKickGame';

import stageCarRaceImg from '../assets/images/stage_car_race_art_1796542189091.jpg';
import stageDuckHuntImg from '../assets/images/stage_duck_hunt_art_1796542189612.jpg';
import stageBalloonPopImg from '../assets/images/stage_balloon_pop_art_1796542190506.jpg';
import stagePenaltyKickImg from '../assets/images/stage_penalty_kick_art_1796542190108.jpg';

export type StageId = 'car_race' | 'duck_hunt' | 'balloon_pop' | 'penalty_kick';

interface GamesHubProps {
  onBack: () => void;
  gamesOnly?: boolean;
  initialStage?: StageId | null;
}

interface StageProgress {
  completed: boolean;
  stars: number;
}

const STORAGE_KEY = 'riyadh_ebdaa_game_stages_v1';

const STAGES: Array<{
  id: StageId;
  stageNum: number;
  title: string;
  subtitle: string;
  description: string;
  image: string;
  accentBorder: string;
  btnClass: string;
  fallbackGradient: string;
}> = [
  {
    id: 'car_race',
    stageNum: 1,
    title: 'سباق أبطال السيارات',
    subtitle: 'فردي أو زوجي · خط النهاية',
    description: 'تزود بالوقود وتسابق بسيارتك نحو خط النهاية مع كل إجابة صحيحة.',
    image: stageCarRaceImg,
    accentBorder: 'border-amber-500/40 hover:border-amber-400',
    btnClass: 'bg-amber-500 hover:bg-amber-400 text-slate-950',
    fallbackGradient: 'from-amber-900/70 to-slate-950'
  },
  {
    id: 'duck_hunt',
    stageNum: 2,
    title: 'صياد البط',
    subtitle: 'تصويب سريع · ضرب وقسمة',
    description: 'صوّب واضغط على البطة الحاملة للناتج الصحيح أثناء حركتها في البحيرة.',
    image: stageDuckHuntImg,
    accentBorder: 'border-cyan-500/40 hover:border-cyan-400',
    btnClass: 'bg-cyan-500 hover:bg-cyan-400 text-slate-950',
    fallbackGradient: 'from-cyan-900/70 to-slate-950'
  },
  {
    id: 'balloon_pop',
    stageNum: 3,
    title: 'تفجير البالونات',
    subtitle: 'تحدي السماء · سرعة التركيز',
    description: 'فجّر البالون الطائر الذي يحمل الناتج الصحيح قبل صعوده للأعلى.',
    image: stageBalloonPopImg,
    accentBorder: 'border-rose-500/40 hover:border-rose-400',
    btnClass: 'bg-rose-500 hover:bg-rose-400 text-white',
    fallbackGradient: 'from-rose-900/70 to-slate-950'
  },
  {
    id: 'penalty_kick',
    stageNum: 4,
    title: 'ركلات الترجيح',
    subtitle: 'المرحلة الختامية · فردي أو زوجي',
    description: 'سدد الكرة داخل الشباك عبر حل المسائل واحسم كأس البطولة.',
    image: stagePenaltyKickImg,
    accentBorder: 'border-emerald-500/40 hover:border-emerald-400',
    btnClass: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
    fallbackGradient: 'from-emerald-900/70 to-slate-950'
  }
];

export const GamesHub: React.FC<GamesHubProps> = ({
  onBack,
  gamesOnly = false,
  initialStage = null
}) => {
  const [activeStage, setActiveStage] = useState<StageId | null>(initialStage);
  const [soundOn, setSoundOn] = useState<boolean>(true);
  const [copiedParentLink, setCopiedParentLink] = useState<boolean>(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [progress, setProgress] = useState<Record<StageId, StageProgress>>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch {
      // ignore storage error
    }
    return {
      car_race: { completed: false, stars: 0 },
      duck_hunt: { completed: false, stars: 0 },
      balloon_pop: { completed: false, stars: 0 },
      penalty_kick: { completed: false, stars: 0 }
    };
  });

  useEffect(() => {
    sounds.enabled = soundOn;
  }, [soundOn]);

  const updateStageProgress = (id: StageId, stars: number) => {
    setProgress(prev => {
      const existing = prev[id] || { completed: false, stars: 0 };
      const updated = {
        ...prev,
        [id]: {
          completed: true,
          stars: Math.max(existing.stars, stars)
        }
      };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore storage error
      }
      return updated;
    });
  };

  const resetAllProgress = () => {
    sounds.playTap();
    const fresh: Record<StageId, StageProgress> = {
      car_race: { completed: false, stars: 0 },
      duck_hunt: { completed: false, stars: 0 },
      balloon_pop: { completed: false, stars: 0 },
      penalty_kick: { completed: false, stars: 0 }
    };
    setProgress(fresh);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore
    }
  };

  // تشغيل المرحلة المختارة مباشرة
  if (activeStage === 'car_race') {
    return (
      <CarRaceGame
        onBack={() => setActiveStage(null)}
        backLabel="خريطة المراحل"
        stageNumber={1}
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
        onStageComplete={stars => updateStageProgress('penalty_kick', stars)}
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
                const link = getPublicUrl('/games');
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
              <span>{copiedParentLink ? 'تم نسخ رابط الألعاب (/games)' : 'نسخ رابط الألعاب للأهالي'}</span>
            </button>
          )}
          {completedCount > 0 && (
            <button
              type="button"
              onClick={resetAllProgress}
              className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-bold border border-slate-800 flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title="بدء المراحل من جديد"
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

      {/* خريطة المراحل الأربعة */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 sm:p-6 max-w-6xl mx-auto w-full my-auto space-y-5">
        {/* ملخص التقدم في المراحل */}
        <div className="w-full bg-slate-900/90 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white font-['El_Messiri',serif]">
              رحلة أبطال الضرب والقسمة
            </h1>
            <p className="text-xs text-slate-400 font-bold mt-0.5">
              أربع مراحل مشوّقة — اختر أي مرحلة أو تدرج من المرحلة الأولى حتى البطولة النهائية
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
        <div className="w-full hidden sm:flex items-center justify-between px-4 py-2 text-xs font-black text-slate-300">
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
                  className="flex items-center gap-2 cursor-pointer hover:text-amber-300 transition-colors"
                >
                  <span
                    className={`w-7 h-7 rounded-xl flex items-center justify-center font-mono text-xs border ${
                      done
                        ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                        : 'bg-slate-800 text-amber-300 border-slate-700'
                    }`}
                  >
                    {done ? <CheckCircle2 className="w-4 h-4" /> : toHindi(st.stageNum)}
                  </span>
                  <span className="whitespace-nowrap">{st.title}</span>
                </button>
                {idx < STAGES.length - 1 && (
                  <div className="flex-1 h-0.5 mx-3 bg-slate-800">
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
                      {stage.subtitle}
                    </div>
                    <h3 className="text-base font-black text-white font-['El_Messiri',serif] leading-snug">
                      {stage.title}
                    </h3>
                    <p className="text-xs text-slate-300 font-medium leading-relaxed line-clamp-2">
                      {stage.description}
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

      <footer className="py-2 text-center border-t border-slate-900 bg-slate-950/60">
        <span className="text-[10px] text-slate-500 font-bold">
          مدارس رياض الإبداع · قسم الألعاب التفاعلية
        </span>
      </footer>
    </div>
  );
};
