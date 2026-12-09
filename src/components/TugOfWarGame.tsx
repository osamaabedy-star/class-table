/**
 * المرحلة ٦: لعبة شدّ الحبل الرياضي التفاعلية (فردي ضد الآلي أو ١ ضد ١)
 * يتنافس المتسابقان في جدول الضرب والقسمة لسحب الحبل وتجاوز خط الفوز!
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Bot,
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

interface TugOfWarGameProps {
  onBack: () => void;
  backLabel?: string;
  stageNumber?: number;
  initialTrack?: MathTrack;
  onStageComplete?: (stars: number) => void;
  onNextStage?: () => void;
}

type PlayerMode = 'dual' | 'solo';
type InputMode = 'choices' | 'typing';
type TugQuestion = GeneratedMathQuestion;

interface PullerState {
  name: string;
  isBot?: boolean;
  correctCount: number;
  wrongCount: number;
  pullsCount: number;
  streak: number;
  qIndex: number;
  questionStartedAt: number;
  feedback: { type: 'correct' | 'wrong'; text: string; ts: number } | null;
}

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

const playRopePullSound = (enabled: boolean) => {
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
    osc.frequency.setValueAtTime(190, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(420, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.17);
    setTimeout(() => ctx.close().catch(() => {}), 220);
  } catch {
    // ignore audio failure
  }
};

// فريق كرتوني يشد الحبل بكل قوة (يمين ذهبي / يسار سماوي) مع غبار حركة عند السحب
const TugTeamSvg: React.FC<{
  side: 'right' | 'left';
  pulling: boolean;
}> = ({ side, pulling }) => {
  const isRight = side === 'right';
  const jersey = isRight ? '#f59e0b' : '#06b6d4';
  const accent = isRight ? '#fde68a' : '#a5f3fc';
  return (
    <div className="relative flex items-center justify-center shrink-0">
      <AnimatePresence>
        {pulling && (
          <motion.div
            initial={{ opacity: 0.9, scale: 0.5, x: 0 }}
            animate={{ opacity: 0, scale: 1.5, x: isRight ? -18 : 18 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className={`absolute bottom-1 ${isRight ? 'left-1' : 'right-1'} flex gap-1 pointer-events-none`}
          >
            <span className="w-3.5 h-3.5 rounded-full bg-amber-200/45 blur-[1px]" />
            <span className="w-2.5 h-2.5 rounded-full bg-slate-300/40 blur-[1px]" />
          </motion.div>
        )}
      </AnimatePresence>

      <motion.svg
        width="96"
        height="88"
        viewBox="0 0 90 84"
        fill="none"
        animate={pulling ? { x: isRight ? [0, 9, 2] : [0, -9, -2], rotate: isRight ? 11 : -11 } : { x: 0, rotate: isRight ? 4 : -4 }}
        transition={{ duration: 0.25 }}
        style={{ transform: isRight ? 'scaleX(1)' : 'scaleX(-1)' }}
        className="drop-shadow-[0_6px_10px_rgba(0,0,0,0.65)] shrink-0"
      >
        {/* ظل الأرض */}
        <ellipse cx="45" cy="78" rx="34" ry="4.5" fill="rgba(0,0,0,0.45)" />
        {/* اللاعب الخلفي المساند */}
        <circle cx="66" cy="24" r="7.5" fill="#fed7aa" stroke="#0f172a" strokeWidth="1.5" />
        <path d="M60 22 C60 15 72 15 72 22 Z" fill="#0f172a" />
        <path d="M58 34 L73 34 L76 55 L57 55 Z" fill={jersey} stroke="#0f172a" strokeWidth="1.6" />
        <path d="M61 55 L56 75 M70 55 L76 75" stroke="#1e293b" strokeWidth="6" strokeLinecap="round" />
        {/* اللاعب الأمامي المائل للخلف لشد الحبل */}
        <circle cx="38" cy="20" r="9" fill="#fed7aa" stroke="#0f172a" strokeWidth="1.6" />
        <path d="M31 18 C31 9 46 9 46 18 Z" fill="#0f172a" />
        <path d="M29 31 L48 31 L52 56 L27 56 Z" fill={jersey} stroke="#0f172a" strokeWidth="1.8" />
        <rect x="33" y="37" width="12" height="5" rx="2" fill={accent} opacity="0.9" />
        <path d="M33 56 L25 75 M44 56 L50 75" stroke="#0f172a" strokeWidth="7" strokeLinecap="round" />
        {/* الأذرع ممسكة بالحبل */}
        <path d="M31 38 L8 46" stroke="#fed7aa" strokeWidth="5.5" strokeLinecap="round" />
        <path d="M62 40 L20 46" stroke="#fed7aa" strokeWidth="4.5" strokeLinecap="round" />
      </motion.svg>
    </div>
  );
};

export const TugOfWarGame: React.FC<TugOfWarGameProps> = ({
  onBack,
  backLabel = 'خريطة المراحل',
  stageNumber = 6,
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
  const [durationSec, setDurationSec] = useState<number>(60);

  const [p1Name, setP1Name] = useState<string>('١');
  const [p2Name, setP2Name] = useState<string>('٢');

  const [p1Questions, setP1Questions] = useState<TugQuestion[]>([]);
  const [p2Questions, setP2Questions] = useState<TugQuestion[]>([]);
  const [p1Input, setP1Input] = useState<string>('');
  const [p2Input, setP2Input] = useState<string>('');

  // ropePos: 0 = الوسط، +100 = فوز الطالب ١ (يمين)، -100 = فوز الطالب ٢ (يسار)
  const [countdown, setCountdown] = useState<number | null>(null);
  const [ropePos, setRopePos] = useState<number>(0);
  const [pullFlash, setPullFlash] = useState<'p1' | 'p2' | null>(null);
  const [timeLeft, setTimeLeft] = useState<number>(60);
  const [winnerSide, setWinnerSide] = useState<'p1' | 'p2' | 'tie' | null>(null);
  const [mistakes, setMistakes] = useState<MistakeLog[]>([]);

  const stateRef = useRef<{
    p1: PullerState;
    p2: PullerState;
    rope: number;
    timeLeft: number;
    ended: boolean;
    botNextAt: number;
    mistakes: MistakeLog[];
  }>({
    p1: { name: '١', correctCount: 0, wrongCount: 0, pullsCount: 0, streak: 0, qIndex: 0, questionStartedAt: Date.now(), feedback: null },
    p2: { name: '٢', correctCount: 0, wrongCount: 0, pullsCount: 0, streak: 0, qIndex: 0, questionStartedAt: Date.now(), feedback: null },
    rope: 0,
    timeLeft: 60,
    ended: false,
    botNextAt: 0,
    mistakes: []
  });

  const [snapshot, setSnapshot] = useState<{ p1: PullerState; p2: PullerState }>({
    p1: stateRef.current.p1,
    p2: stateRef.current.p2
  });

  useEffect(() => {
    sounds.enabled = soundOn;
  }, [soundOn]);

  const buildQuestions = useCallback((): TugQuestion[] => {
    if (mathTrack === 'add_sub') {
      return generateAddSubQuestions(addSubConfig, 70, 4);
    }
    return generateMulDivQuestions(selectedTables, opMode, 70, 4, 12);
  }, [mathTrack, addSubConfig, selectedTables, opMode]);

  const finishMatch = useCallback(
    (winner: 'p1' | 'p2' | 'tie') => {
      if (stateRef.current.ended) return;
      stateRef.current.ended = true;
      setMistakes([...stateRef.current.mistakes]);
      setWinnerSide(winner);
      setPhase('finished');
      sounds.playFanfare();
      confetti({ particleCount: 150, spread: 90, origin: { y: 0.55 } });
      if (onStageComplete) {
        const p1 = stateRef.current.p1;
        const tot = p1.correctCount + p1.wrongCount;
        const ratio = tot > 0 ? p1.correctCount / tot : 0;
        const stars = winner === 'p1' || ratio >= 0.85 ? 3 : ratio >= 0.6 ? 2 : 1;
        onStageComplete(stars);
      }
    },
    [onStageComplete]
  );

  const applyPull = useCallback(
    (side: 'p1' | 'p2', ans: number, playSfx: boolean) => {
      const st = stateRef.current;
      if (st.ended || countdown !== null) return;

      const player = side === 'p1' ? st.p1 : st.p2;
      const qBank = side === 'p1' ? p1Questions : p2Questions;
      const q = qBank[player.qIndex % Math.max(1, qBank.length)];
      if (!q) return;

      const now = Date.now();
      const sec = Math.max(0.25, (now - player.questionStartedAt) / 1000);
      const isRight = ans === q.answer;

      if (isRight) {
        player.correctCount += 1;
        player.streak += 1;
        const pullPower = sec <= 2.1 ? 18 : sec <= 4.0 ? 14 : 11;
        const totalPull = player.streak >= 3 ? pullPower + 3 : pullPower;
        player.pullsCount += totalPull;

        st.rope = Math.max(-100, Math.min(100, st.rope + (side === 'p1' ? totalPull : -totalPull)));
        player.feedback = {
          type: 'correct',
          text: sec <= 2.1 ? `شدّة خارقة! +${toHindi(totalPull)} ⚡` : `سحب قوي! +${toHindi(totalPull)} 🪢`,
          ts: now
        };
        setRopePos(st.rope);
        setPullFlash(side);
        setTimeout(() => setPullFlash(prev => (prev === side ? null : prev)), 280);

        if (playSfx) {
          sounds.playCorrect();
          playRopePullSound(soundOn);
        }

        if (st.rope >= 100) {
          finishMatch('p1');
          return;
        }
        if (st.rope <= -100) {
          finishMatch('p2');
          return;
        }
      } else {
        player.wrongCount += 1;
        player.streak = 0;
        if (!player.isBot) {
          st.mistakes.push({
            player: player.name,
            question: q.text,
            correctAnswer: q.answer
          });
        }
        player.feedback = {
          type: 'wrong',
          text: `خطأ (${q.text} = ${toHindi(q.answer)})`,
          ts: now
        };
        if (playSfx) sounds.playWrong();
      }

      player.qIndex += 1;
      player.questionStartedAt = now;
      setSnapshot({ p1: { ...st.p1 }, p2: { ...st.p2 } });
    },
    [p1Questions, p2Questions, soundOn, finishMatch, countdown]
  );

  const startGame = () => {
    sounds.playTap();
    const q1 = buildQuestions();
    const q2 = buildQuestions();
    setP1Questions(q1);
    setP2Questions(q2);
    setP1Input('');
    setP2Input('');

    const now = Date.now();
    const init1: PullerState = {
      name: p1Name.trim() || '١',
      correctCount: 0,
      wrongCount: 0,
      pullsCount: 0,
      streak: 0,
      qIndex: 0,
      questionStartedAt: now,
      feedback: null
    };
    const init2: PullerState = {
      name: playerMode === 'solo' ? 'المنافس الآلي 🤖' : p2Name.trim() || '٢',
      isBot: playerMode === 'solo',
      correctCount: 0,
      wrongCount: 0,
      pullsCount: 0,
      streak: 0,
      qIndex: 0,
      questionStartedAt: now,
      feedback: null
    };

    stateRef.current = {
      p1: init1,
      p2: init2,
      rope: 0,
      timeLeft: durationSec,
      ended: false,
      botNextAt: now + 2600 + Math.random() * 1400,
      mistakes: []
    };

    setMistakes([]);
    setRopePos(0);
    setTimeLeft(durationSec);
    setWinnerSide(null);
    setSnapshot({ p1: { ...init1 }, p2: { ...init2 } });
    setCountdown(3);
    sounds.playCountdownBeep(false);
    setPhase('playing');
  };

  useEffect(() => {
    if (phase !== 'playing' || countdown === null) return;
    const delay = countdown === 0 ? 500 : 700;
    const t = window.setTimeout(() => {
      if (countdown > 1) {
        sounds.playCountdownBeep(false);
        setCountdown(countdown - 1);
      } else if (countdown === 1) {
        sounds.playCountdownBeep(true);
        setCountdown(0);
      } else {
        const now = Date.now();
        stateRef.current.p1.questionStartedAt = now;
        stateRef.current.p2.questionStartedAt = now;
        stateRef.current.botNextAt = now + 2200 + Math.random() * 1400;
        setCountdown(null);
      }
    }, delay);
    return () => clearTimeout(t);
  }, [phase, countdown]);

  useEffect(() => {
    if (phase !== 'playing' || countdown !== null) return;
    const id = setInterval(() => {
      const st = stateRef.current;
      if (st.ended) return;

      st.timeLeft = Math.max(0, st.timeLeft - 0.25);
      setTimeLeft(Math.ceil(st.timeLeft));

      const now = Date.now();
      if (playerMode === 'solo' && now >= st.botNextAt && p2Questions.length > 0) {
        const botQ = p2Questions[st.p2.qIndex % p2Questions.length];
        if (botQ) {
          const hit = Math.random() < 0.82;
          const val = hit ? botQ.answer : botQ.options.find(o => o !== botQ.answer) ?? botQ.answer + 1;
          applyPull('p2', val, false);
        }
        st.botNextAt = now + 2600 + Math.random() * 1600;
      }

      if (st.timeLeft <= 0) {
        const win: 'p1' | 'p2' | 'tie' =
          st.rope > 1 ? 'p1' : st.rope < -1 ? 'p2' : 'tie';
        finishMatch(win);
      }
    }, 250);

    return () => clearInterval(id);
  }, [phase, countdown, playerMode, p2Questions, applyPull, finishMatch]);

  const submitTyped = (side: 'p1' | 'p2') => {
    if (countdown !== null) return;
    const raw = side === 'p1' ? p1Input : p2Input;
    const cleaned = normalizeDigits(raw.trim());
    if (!cleaned) return;
    applyPull(side, parseInt(cleaned, 10), true);
    if (side === 'p1') setP1Input('');
    else setP2Input('');
  };

  const renderPod = (side: 'p1' | 'p2') => {
    const isP1 = side === 'p1';
    const player = isP1 ? snapshot.p1 : snapshot.p2;
    const qBank = isP1 ? p1Questions : p2Questions;
    const q = qBank[player.qIndex % Math.max(1, qBank.length)];
    const inputVal = isP1 ? p1Input : p2Input;

    return (
      <div
        className={`bg-slate-900/95 border-2 ${
          isP1 ? 'border-amber-500/45' : 'border-cyan-500/45'
        } rounded-2xl p-2 space-y-1.5 shadow-xl flex flex-col justify-between`}
      >
        <div className="flex items-center justify-between gap-2 px-2 py-0.5 rounded-lg bg-slate-950/80 border border-slate-800">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-black shrink-0 ${
                isP1 ? 'bg-amber-400 text-slate-950' : 'bg-cyan-400 text-slate-950'
              }`}
            >
              {isP1 ? '١' : '٢'}
            </span>
            <span className="text-xs font-black text-white truncate font-['El_Messiri',serif]">
              {player.name}
            </span>
          </div>
          <div className="flex items-center gap-2 text-[10px] font-mono font-black">
            <span className="text-emerald-400">✓{toHindi(player.correctCount)}</span>
            <span className="text-rose-400">✕{toHindi(player.wrongCount)}</span>
          </div>
        </div>

        <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-1.5 sm:p-2 text-center space-y-1.5">
          {q && (
            <div dir="ltr" className="text-xl sm:text-2xl font-black font-mono text-white tracking-wider flex items-center justify-center gap-2 select-none">
              <span>{toHindi(q.a)}</span>
              <span className={isP1 ? 'text-amber-400' : 'text-cyan-400'}>{q.op}</span>
              <span>{toHindi(q.b)}</span>
              <span className="text-slate-500">=</span>
              <span className="text-indigo-400">؟</span>
            </div>
          )}

          <div className="min-h-[16px] flex items-center justify-center">
            {player.feedback ? (
              <span
                className={`text-[10px] font-black px-2 py-0.5 rounded ${
                  player.feedback.type === 'correct'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {player.feedback.text}
              </span>
            ) : (
              <span className="text-[10px] text-slate-400 font-bold">اسحب الحبل بإجاباتك السريعة 🪢</span>
            )}
          </div>

          {inputMode === 'choices' && q && (
            <div className="grid grid-cols-4 gap-1.5">
              {q.options.map((opt, idx) => (
                <button
                  key={`${player.qIndex}-${idx}`}
                  type="button"
                  disabled={countdown !== null}
                  onClick={() => applyPull(side, opt, true)}
                  className={`py-1.5 sm:py-2 rounded-xl border-2 font-mono font-black text-lg sm:text-xl transition-all active:scale-95 cursor-pointer disabled:opacity-50 bg-slate-800 border-slate-700 text-white ${
                    isP1
                      ? 'hover:bg-amber-500 hover:text-slate-950 hover:border-amber-300'
                      : 'hover:bg-cyan-500 hover:text-slate-950 hover:border-cyan-300'
                  }`}
                >
                  {toHindi(opt)}
                </button>
              ))}
            </div>
          )}

          {inputMode === 'typing' && (
            <>
              <form
                onSubmit={e => {
                  e.preventDefault();
                  submitTyped(side);
                }}
                className="flex items-center gap-1"
              >
                <input
                  type="text"
                  inputMode="none"
                  value={inputVal ? toHindi(inputVal) : ''}
                  onChange={e => {
                    const norm = normalizeDigits(e.target.value).slice(0, 4);
                    if (side === 'p1') setP1Input(norm);
                    else setP2Input(norm);
                  }}
                  placeholder="الناتج..."
                  className="flex-1 min-w-0 bg-slate-900 border-2 border-slate-700 focus:border-amber-400 rounded-xl px-2 py-1 text-center font-mono font-black text-base text-white outline-none"
                />
                <button
                  type="submit"
                  disabled={!inputVal || countdown !== null}
                  className={`px-3 py-1.5 rounded-xl font-black text-xs cursor-pointer disabled:opacity-40 ${
                    isP1 ? 'bg-amber-400 text-slate-950' : 'bg-cyan-400 text-slate-950'
                  }`}
                >
                  اسحب!
                </button>
              </form>
              <div className="grid grid-cols-6 gap-1" dir="ltr">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map(d => (
                  <button
                    key={d}
                    type="button"
                    disabled={countdown !== null}
                    onClick={() => {
                      sounds.playTap();
                      if (side === 'p1') setP1Input(p => (p.length < 4 ? p + d : p));
                      else setP2Input(p => (p.length < 4 ? p + d : p));
                    }}
                    className="py-1 rounded-lg bg-slate-800 hover:bg-slate-700 font-mono font-black text-xs text-white border border-slate-700 cursor-pointer disabled:opacity-50"
                  >
                    {toHindi(d)}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={countdown !== null}
                  onClick={() => (side === 'p1' ? setP1Input(p => p.slice(0, -1)) : setP2Input(p => p.slice(0, -1)))}
                  className="py-1 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 flex items-center justify-center cursor-pointer disabled:opacity-50"
                >
                  <Delete className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!inputVal || countdown !== null}
                  onClick={() => submitTyped(side)}
                  className={`py-1 rounded-lg font-black flex items-center justify-center cursor-pointer disabled:opacity-40 ${
                    isP1 ? 'bg-amber-400 text-slate-950' : 'bg-cyan-400 text-slate-950'
                  }`}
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
            المرحلة {toHindi(stageNumber)}: 🪢 شدّ الحبل الرياضي
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {phase === 'playing' && (
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                stateRef.current.ended = true;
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
            ? 'justify-stretch p-2 sm:p-3 max-w-7xl'
            : 'justify-center p-3 sm:p-5 max-w-7xl my-auto'
        }`}
      >
        {phase === 'setup' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-2xl bg-slate-900/95 border border-slate-800 p-4 sm:p-5 rounded-3xl shadow-2xl space-y-3"
          >
            <div className="text-center space-y-1 pb-2 border-b border-slate-800">
              <span className="text-[11px] font-black text-amber-400 block">
                المرحلة السادسة · تحدي القوة والسرعة
              </span>
              <h1 className="text-lg sm:text-xl font-black text-white font-['El_Messiri',serif]">
                🪢 إعداد مسابقة شدّ الحبل
              </h1>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
                <span className="text-[11px] font-black text-amber-400 block">١. المتسابقون:</span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setPlayerMode('dual');
                    }}
                    className={`py-2 rounded-lg text-xs font-black border flex items-center justify-center gap-1 cursor-pointer ${
                      playerMode === 'dual'
                        ? 'bg-amber-500 text-slate-950 border-amber-400'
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
                        ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                        : 'bg-slate-900 text-slate-400 border-slate-800'
                    }`}
                  >
                    <User className="w-3.5 h-3.5" />
                    <span>ضد الآلي</span>
                  </button>
                </div>
              </div>

              <div className="bg-slate-950/70 p-2.5 rounded-xl border border-slate-800 space-y-1.5">
                <span className="text-[11px] font-black text-amber-400 block">٢. الإجابة:</span>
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

            {/* خانات أسماء صغيرة: الافتراضي ١ و ٢ */}
            <div className={`grid gap-2 ${playerMode === 'dual' ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
              <div className="bg-slate-950/70 px-3 py-1.5 rounded-xl border border-amber-500/30 flex items-center gap-2">
                <label className="text-[11px] font-black text-amber-400 whitespace-nowrap shrink-0">الأول (يمين):</label>
                <input
                  type="text"
                  value={p1Name}
                  onChange={e => setP1Name(e.target.value)}
                  className="flex-1 min-w-0 bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs font-bold text-white outline-none focus:border-amber-400"
                />
              </div>
              {playerMode === 'dual' && (
                <div className="bg-slate-950/70 px-3 py-1.5 rounded-xl border border-cyan-500/30 flex items-center gap-2">
                  <label className="text-[11px] font-black text-cyan-400 whitespace-nowrap shrink-0">الثاني (يسار):</label>
                  <input
                    type="text"
                    value={p2Name}
                    onChange={e => setP2Name(e.target.value)}
                    className="flex-1 min-w-0 bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1 text-xs font-bold text-white outline-none focus:border-cyan-400"
                  />
                </div>
              )}
            </div>

            <div className="bg-slate-950/70 px-3 py-1.5 rounded-xl border border-slate-800 flex items-center justify-between gap-2">
              <span className="text-[11px] font-black text-cyan-400 shrink-0">المدة:</span>
              <div className="grid grid-cols-3 gap-1 flex-1">
                {[45, 60, 90].map(sec => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      sounds.playTap();
                      setDurationSec(sec);
                    }}
                    className={`py-1.5 rounded-lg text-[11px] font-black font-mono cursor-pointer ${
                      durationSec === sec ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {toHindi(sec)}ث
                  </button>
                ))}
              </div>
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

            <button
              type="button"
              onClick={startGame}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-400 to-amber-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-sm sm:text-base shadow-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>ابدأ شدّ الحبل 🪢</span>
            </button>
          </motion.div>
        )}

        {phase === 'playing' && (
          <div className="w-full flex-1 min-h-0 flex flex-col gap-2">
            {/* شريط الحالة والمؤقت */}
            <div className="bg-slate-900/95 border border-slate-800 rounded-2xl px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 shadow-lg shrink-0">
              <span className="text-xs font-black text-amber-300">
                {snapshot.p1.name}: ✓{toHindi(snapshot.p1.correctCount)}
              </span>

              <div className="flex items-center gap-2 px-4 py-1 rounded-xl bg-slate-950 border border-amber-500/35 font-mono font-black text-sm sm:text-base text-amber-400">
                <Timer className="w-4 h-4" />
                <span>الوقت: {toHindi(timeLeft)} ث</span>
              </div>

              <span className="text-xs font-black text-cyan-300">
                {snapshot.p2.name}: ✓{toHindi(snapshot.p2.correctCount)}
              </span>
            </div>

            {/* ساحة شدّ الحبل الاحترافية الواسعة */}
            <div
              dir="ltr"
              className="relative w-full flex-1 min-h-[180px] rounded-3xl overflow-hidden border-2 border-slate-700 bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 shadow-2xl select-none flex flex-col justify-between"
            >
              {/* أضواء الملعب العلوية */}
              <div className="absolute -top-6 left-12 w-36 h-24 bg-cyan-400/15 blur-2xl rounded-full pointer-events-none" />
              <div className="absolute -top-6 right-12 w-36 h-24 bg-amber-400/15 blur-2xl rounded-full pointer-events-none" />

              {/* مناطق الفوز اليسرى واليمنى */}
              <div className="absolute inset-y-0 left-0 w-[16%] bg-cyan-500/10 border-r-2 border-dashed border-cyan-400/50 flex items-center justify-center pointer-events-none">
                <span className="text-[10px] font-black text-cyan-300 -rotate-90 whitespace-nowrap">
                  منطقة فوز {snapshot.p2.name} 🏁
                </span>
              </div>
              <div className="absolute inset-y-0 right-0 w-[16%] bg-amber-500/10 border-l-2 border-dashed border-amber-400/50 flex items-center justify-center pointer-events-none">
                <span className="text-[10px] font-black text-amber-300 rotate-90 whitespace-nowrap">
                  منطقة فوز {snapshot.p1.name} 🏁
                </span>
              </div>

              {/* خط الوسط */}
              <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-0.5 bg-white/25 pointer-events-none" />
              <div className="mt-2.5 flex justify-center pointer-events-none z-10">
                <span className="px-3 py-0.5 rounded-full bg-slate-950/90 border border-slate-700 text-[10px] font-black text-slate-300">
                  {Math.abs(ropePos) < 5
                    ? '⚡ الحبل في المنتصف!'
                    : ropePos > 0
                    ? `🔥 الأفضلية لـ ${snapshot.p1.name} (${toHindi(Math.round(ropePos))}٪)`
                    : `🔥 الأفضلية لـ ${snapshot.p2.name} (${toHindi(Math.round(Math.abs(ropePos)))}٪)`}
                </span>
              </div>

              {/* مجموعة الفريقين والحبل المتحرك (تتحرك مع تغير ropePos وتهتز عند اشتداد التنافس) */}
              <div className="relative flex-1 flex items-center justify-center overflow-hidden">
                <motion.div
                  animate={{
                    x: `${ropePos * 0.28}%`,
                    y: Math.abs(ropePos) >= 65 ? [0, -1.5, 1.5, 0] : 0
                  }}
                  transition={{
                    x: { type: 'spring', stiffness: 170, damping: 18 },
                    y: { duration: 0.18, repeat: Math.abs(ropePos) >= 65 ? Infinity : 0 }
                  }}
                  className="flex items-center justify-center w-[94%] max-w-4xl"
                >
                  {/* الفريق الأيسر (الطالب ٢ - سماوي) */}
                  <TugTeamSvg side="left" pulling={pullFlash === 'p2'} />

                  {/* الحبل المجدول مع العلم الأوسط */}
                  <div className="relative flex-1 h-4 -mx-4 flex items-center">
                    <div
                      className="w-full h-3.5 rounded-full border border-amber-950 shadow-lg"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(45deg, #f59e0b 0 8px, #d97706 8px 16px, #fbbf24 16px 24px)'
                      }}
                    />
                    {/* علم المنتصف الأحمر/الذهبي */}
                    <div className="absolute left-1/2 -translate-x-1/2 -top-7 flex flex-col items-center">
                      <div className="px-2 py-0.5 rounded-md bg-rose-500 text-white text-[10px] font-black shadow-lg border border-white">
                        <Zap className="w-3 h-3 inline fill-current" />
                      </div>
                      <div className="w-1 h-8 bg-white rounded-full" />
                    </div>
                  </div>

                  {/* الفريق الأيمن (الطالب ١ - ذهبي) */}
                  <TugTeamSvg side="right" pulling={pullFlash === 'p1'} />
                </motion.div>
              </div>

              {/* شريط ميزان القوة في أسفل الساحة */}
              <div className="px-4 pb-2.5 z-10">
                <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700 relative">
                  <div
                    className="absolute inset-y-0 left-0 bg-cyan-500/80 transition-all duration-200"
                    style={{ width: `${50 - ropePos / 2}%` }}
                  />
                  <div
                    className="absolute inset-y-0 right-0 bg-amber-400/90 transition-all duration-200"
                    style={{ width: `${50 + ropePos / 2}%` }}
                  />
                  <div className="absolute inset-y-0 left-1/2 w-1 -translate-x-1/2 bg-white z-10" />
                </div>
              </div>

              {/* عدّ تنازلي للانطلاق فوق ساحة شدّ الحبل */}
              <AnimatePresence>
                {countdown !== null && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    dir="rtl"
                    className="absolute inset-0 z-30 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4"
                  >
                    <motion.div
                      key={countdown}
                      initial={{ scale: 0.75, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 1.15, opacity: 0 }}
                      className="bg-slate-900/95 border-2 border-amber-400/50 rounded-3xl px-8 py-5 shadow-2xl text-center space-y-2"
                    >
                      <span className="text-xs font-black text-slate-300 block">استعد لشدّ الحبل 🪢</span>
                      <div
                        className={`text-4xl sm:text-5xl font-black font-['El_Messiri',serif] ${
                          countdown === 0 ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {countdown === 0 ? 'اسحب! ⚡' : toHindi(countdown)}
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* لوحات الأسئلة المدمجة أسفل الساحة */}
            {playerMode === 'dual' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 shrink-0">
                {renderPod('p1')}
                {renderPod('p2')}
              </div>
            ) : (
              <div className="max-w-lg mx-auto w-full shrink-0">{renderPod('p1')}</div>
            )}
          </div>
        )}

        {phase === 'finished' && (
          <motion.div
            initial={{ scale: 0.94, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="w-full max-w-2xl bg-slate-900/95 border border-slate-800 p-6 rounded-3xl shadow-2xl space-y-5 text-center"
          >
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 flex items-center justify-center shadow-xl">
              <Trophy className="w-9 h-9" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-white font-['El_Messiri',serif]">
                {winnerSide === 'tie'
                  ? 'تعادل بطولي في شدّ الحبل! 🤝'
                  : `بطل شدّ الحبل: ${winnerSide === 'p1' ? snapshot.p1.name : snapshot.p2.name} 🏆`}
              </h2>
              <p className="text-xs text-slate-400 font-bold mt-1">
                {mathTrack === 'mul_div'
                  ? 'منافسة حماسية في الضرب والقسمة'
                  : 'منافسة حماسية في الجمع والطرح'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-center font-mono">
              <div
                className={`rounded-2xl p-4 border-2 ${
                  winnerSide === 'p1' ? 'bg-amber-500/15 border-amber-400' : 'bg-slate-950 border-slate-800'
                }`}
              >
                <span className="text-xs font-sans font-black text-amber-300 block">{snapshot.p1.name}</span>
                <span className="text-3xl font-black text-white">{toHindi(snapshot.p1.correctCount)}</span>
                <span className="text-[11px] font-sans text-slate-400 block">إجابات صحيحة</span>
              </div>
              <div
                className={`rounded-2xl p-4 border-2 ${
                  winnerSide === 'p2' ? 'bg-cyan-500/15 border-cyan-400' : 'bg-slate-950 border-slate-800'
                }`}
              >
                <span className="text-xs font-sans font-black text-cyan-300 block">{snapshot.p2.name}</span>
                <span className="text-3xl font-black text-white">{toHindi(snapshot.p2.correctCount)}</span>
                <span className="text-[11px] font-sans text-slate-400 block">إجابات صحيحة</span>
              </div>
            </div>

            {mistakes.length > 0 && (
              <div className="bg-slate-950/80 border border-rose-500/30 rounded-2xl p-3 text-right space-y-2">
                <span className="text-xs font-black text-rose-300 flex items-center gap-1">
                  <XCircle className="w-3.5 h-3.5" />
                  <span>مسائل للمراجعة ({toHindi(mistakes.length)}):</span>
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {mistakes.slice(0, 8).map((m, i) => (
                    <span
                      key={i}
                      className="px-2 py-1 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs font-mono font-bold"
                    >
                      <span className="text-slate-400 text-[10px]">({m.player}) </span>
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
                className="flex-1 min-w-[160px] py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-400 text-slate-950 font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>إعادة المنافسة 🪢</span>
              </button>
              {onNextStage && (
                <button
                  type="button"
                  onClick={() => {
                    sounds.playTap();
                    onNextStage();
                  }}
                  className="px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm cursor-pointer"
                >
                  المرحلة التالية ⏭️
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
