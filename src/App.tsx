/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, 
  Users, 
  Play, 
  Settings, 
  RefreshCcw, 
  Star,
  Timer,
  CheckCircle2,
  XCircle,
  LogOut,
  Maximize2,
  Minimize2,
  Volume2,
  VolumeX,
  BookOpen,
  Award,
  Sparkles,
  ChevronLeft,
  Flame,
  ArrowRight,
  Copy,
  Check,
  Swords,
  Eye,
  Radio,
  Plus,
  Bot,
  GraduationCap,
  ShieldCheck,
  Share2,
  ExternalLink,
  Gamepad2
} from 'lucide-react';
import { QRCodeCanvas } from 'qrcode.react';
import confetti from 'canvas-confetti';
import { sounds } from './utils/audio';
import { toHindi } from './utils/format';
import { CertificateModal } from './components/CertificateModal';
import { ClassroomDirectGame } from './components/ClassroomDirectGame';
import { TableReviewModal } from './components/TableReviewModal';
import { ActiveRoomsModal } from './components/ActiveRoomsModal';
import { RiyadhEbdaaLogo } from './components/RiyadhEbdaaLogo';
import { AdminPortal } from './components/AdminPortal';
import { StudentPickerModal } from './components/StudentPickerModal';
import { TeacherLiveGameDashboard } from './components/TeacherLiveGameDashboard';
import { SoloPracticeGame } from './components/SoloPracticeGame';
import { HonorBoardModal } from './components/HonorBoardModal';
import { CarRaceGame } from './components/CarRaceGame';
import { GamesHub, StageId } from './components/GamesHub';
import { MathTrack } from './utils/mathQuestions';
import { CompactTableSelector } from './components/CompactTableSelector';
import gamesArcadeCoverImg from './assets/images/games_arcade_hub_cover_1796542187796.jpg';
import { getPublicUrl, copyToClipboard, getCustomBaseUrl, setCustomBaseUrl } from './utils/publicUrl';
import { 
  SchoolStudent, 
  fetchSchoolStudentsFromServer 
} from './data/students';
import { 
  getRoomHostToken, 
  setRoomHostToken, 
  getHostAuthHeaders 
} from './utils/auth';
import { generateAttemptId, formatDiagnosticMessage } from './utils/roomDiagnostics';

// --- Types ---
interface Question {
  id: number;
  a: number;
  b: number;
  operation: '×' | '÷';
  answer: number;
  options: number[];
  text: string;
}

interface StudentAnswer {
  questionIndex: number;
  selectedOption: number;
  isCorrect: boolean;
  timeSpent: number;
  pointsEarned: number;
}

interface Student {
  name: string;
  score: number;
  currentIndex: number;
  correctCount: number;
  streak: number;
  answers: StudentAnswer[];
  lastActive: number;
  completed: boolean;
}

interface Room {
  id: string;
  title: string;
  roomType: 'duel' | 'group';
  status: 'lobby' | 'playing' | 'intermission' | 'finished';
  config: {
    tables: number[];
    questionsCount: number;
    timePerQuestion: number;
    mode: 'multi' | 'divi' | 'mixed';
  };
  questions: Question[];
  currentQuestionIndex: number;
  questionStartedAt: number;
  intermissionEndsAt: number;
  students: Record<string, Student>;
  createdAt: number;
}

// -------------------------------------------------------------
// STANDALONE COMPONENT: CREATE ROOM (COMPACT & REFINED)
// -------------------------------------------------------------
interface CreateRoomViewProps {
  initialType: 'duel' | 'group';
  onBack: () => void;
  onCreate: (config: any) => void;
}

const CreateRoomView: React.FC<CreateRoomViewProps> = ({ initialType, onBack, onCreate }) => {
  const [selectedTables, setSelectedTables] = useState<number[]>([2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const [qCount, setQCount] = useState<number>(10);
  const [time, setTime] = useState<number>(10);
  const [mode, setMode] = useState<'multi' | 'divi' | 'mixed'>('multi');
  const [roomType, setRoomType] = useState<'duel' | 'group'>(initialType);
  const [title, setTitle] = useState<string>(initialType === 'duel' ? 'تحدي أونلاين ثنائي' : 'مسابقة الصف');

  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans p-3 sm:p-6 flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-lg bg-slate-900 border border-slate-800 p-4 sm:p-6 rounded-2xl md:rounded-3xl shadow-xl space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-indigo-600/20 text-indigo-400">
              {roomType === 'duel' ? <Swords className="w-4 h-4" /> : <Settings className="w-4 h-4" />}
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">
                {roomType === 'duel' ? 'تحدي أونلاين (١ ضد ١)' : 'غرفة صفية جماعية'}
              </h2>
            </div>
          </div>
          <button
            onClick={onBack}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 text-xs font-bold"
          >
            إلغاء
          </button>
        </div>

        <div className="space-y-3">
          {/* Room Title (compact inline) */}
          <div className="bg-slate-800/50 px-3 py-1.5 rounded-xl border border-slate-700/70 flex items-center gap-2">
            <label className="text-[11px] font-bold text-slate-300 whitespace-nowrap shrink-0">اسم الغرفة:</label>
            <input
              type="text"
              value={title}
              onChange={e => setTitle(e.target.value)}
              className="flex-1 min-w-0 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1 text-xs font-bold text-white outline-none focus:border-indigo-500"
            />
          </div>

          {/* Operation Mode */}
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1">العمليات الحسابية:</label>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'multi', label: 'الضرب فقط (×)' },
                { id: 'divi', label: 'القسمة فقط (÷)' },
                { id: 'mixed', label: 'مختلط (× و ÷)' },
              ].map(item => (
                <button
                  key={item.id}
                  onClick={() => { sounds.playTap(); setMode(item.id as any); }}
                  className={`py-2 rounded-lg text-xs font-black transition-all border ${
                    mode === item.id
                      ? 'bg-indigo-600 border-indigo-500 text-white shadow-sm'
                      : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Tables selection (compact) */}
          <CompactTableSelector
            selectedTables={selectedTables}
            onChange={setSelectedTables}
            minTable={2}
            label="الجداول المحددة"
          />

          {/* Unrestricted Time and Question Count with free custom inputs */}
          <div className="space-y-2">
            <div className="bg-slate-800/40 p-1.5 rounded-lg border border-slate-700/60 text-center">
              <span className="text-[10px] text-amber-300 font-bold">
                ⚡ إدخال حر: يمكنك كتابة أي عدد أسئلة وأي وقت بالثواني تريده دون التقيد بالأرقام المسجلة
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Question Count */}
              <div className="bg-slate-800/60 p-2.5 rounded-xl border border-slate-700/70 space-y-2">
                <div className="flex justify-between items-center text-[11px] font-bold text-slate-300">
                  <span>عدد الأسئلة (حر):</span>
                  <span className="text-indigo-400 font-black font-mono">{toHindi(qCount)} سؤال</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="1"
                    max="500"
                    value={qCount}
                    onChange={e => setQCount(Math.max(1, Number(e.target.value) || 1))}
                    className="w-20 bg-slate-900 border border-indigo-500/60 rounded-lg px-2 py-1 text-xs font-mono font-black text-center text-white outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
                    placeholder="اكتب أي رقم"
                    title="اكتب أي عدد تريده"
                  />
                  <div className="flex-1 flex flex-wrap gap-1">
                    {[5, 10, 15, 20, 25, 50].map(cnt => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setQCount(cnt)}
                        className={`flex-1 py-1 px-1 rounded text-[10px] font-black font-mono transition-colors ${
                          qCount === cnt ? 'bg-indigo-600 text-white' : 'bg-slate-750 text-slate-400 hover:text-white'
                        }`}
                      >
                        {toHindi(cnt)}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="1"
                    max="100"
                    value={Math.min(100, qCount)}
                    onChange={e => setQCount(Number(e.target.value))}
                    className="flex-1 accent-indigo-500 cursor-pointer h-1.5"
                  />
                  <span className="text-[9px] text-slate-400 font-bold">أو اسحب المؤشر</span>
                </div>
              </div>

              {/* Time Per Question */}
              <div className="bg-slate-800/60 p-2.5 rounded-xl border border-slate-700/70 space-y-2">
                <div className="flex justify-between items-center text-[11px] font-bold text-slate-300">
                  <span>زمن السؤال (حر):</span>
                  <span className="text-amber-400 font-black font-mono">{toHindi(time)} ثوانٍ</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="1"
                    max="300"
                    value={time}
                    onChange={e => setTime(Math.max(1, Number(e.target.value) || 1))}
                    className="w-20 bg-slate-900 border border-amber-500/60 rounded-lg px-2 py-1 text-xs font-mono font-black text-center text-amber-300 outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400"
                    placeholder="اكتب بالثواني"
                    title="اكتب أي وقت تريده بالثواني"
                  />
                  <div className="flex-1 flex flex-wrap gap-1">
                    {[3, 5, 10, 15, 20, 30].map(sec => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setTime(sec)}
                        className={`flex-1 py-1 px-1 rounded text-[10px] font-black font-mono transition-colors ${
                          time === sec ? 'bg-amber-500 text-slate-950 font-black' : 'bg-slate-750 text-slate-400 hover:text-white'
                        }`}
                      >
                        {toHindi(sec)}ث
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="1"
                    max="60"
                    value={Math.min(60, time)}
                    onChange={e => setTime(Number(e.target.value))}
                    className="flex-1 accent-amber-500 cursor-pointer h-1.5"
                  />
                  <span className="text-[9px] text-slate-400 font-bold">أو اسحب المؤشر</span>
                </div>
              </div>
            </div>
          </div>

          {/* Submit */}
          <button
            onClick={() => onCreate({
              tables: selectedTables,
              questionsCount: qCount,
              timePerQuestion: time,
              mode,
              roomType,
              title
            })}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-black text-sm shadow-md shadow-indigo-600/30 transition-all flex items-center justify-center gap-1.5 pt-1"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>إنشاء وبدء الغرفة</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// -------------------------------------------------------------
// STANDALONE COMPONENT: JOIN ROOM (COMPACT & REFINED)
// -------------------------------------------------------------
interface JoinRoomViewProps {
  initialCode: string;
  initialName: string;
  onJoin: (code: string, name: string) => void;
  onBack: () => void;
  onOpenPicker?: () => void;
  schoolStudents?: SchoolStudent[];
}

const JoinRoomView: React.FC<JoinRoomViewProps> = ({
  initialCode,
  initialName,
  onJoin,
  onBack,
  onOpenPicker,
  schoolStudents = []
}) => {
  const [code, setCode] = useState<string>(initialCode);
  const [name, setName] = useState<string>(initialName);
  const [roomInfo, setRoomInfo] = useState<{ title?: string; roomType?: string; status?: string } | null>(null);
  const [isLoadingRoom, setIsLoadingRoom] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Sync if initialName or initialCode changes
  useEffect(() => {
    if (initialName) setName(initialName);
  }, [initialName]);

  useEffect(() => {
    if (initialCode) setCode(initialCode);
  }, [initialCode]);

  // When room code is present (e.g. from QR scan ?room=ABCD), fetch room info to confirm it's valid
  useEffect(() => {
    const clean = code.trim().toUpperCase();
    if (clean.length >= 4) {
      setIsLoadingRoom(true);
      fetch(`/api/rooms/${clean}`)
        .then(res => (res.ok ? res.json() : null))
        .then(data => {
          if (data) {
            setRoomInfo({
              title: data.title,
              roomType: data.roomType,
              status: data.status
            });
          } else {
            setRoomInfo(null);
          }
        })
        .catch(() => setRoomInfo(null))
        .finally(() => setIsLoadingRoom(false));
    } else {
      setRoomInfo(null);
    }
  }, [code]);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!name.trim() || !code.trim() || isSubmitting) return;
    setIsSubmitting(true);
    onJoin(code, name);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans p-3 sm:p-4 flex items-center justify-center dir-rtl relative overflow-hidden">
      {/* Background ambient glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 right-1/4 w-72 h-72 bg-indigo-600/10 rounded-full blur-3xl" />
        <div className="absolute bottom-1/4 left-1/4 w-72 h-72 bg-amber-500/10 rounded-full blur-3xl" />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 15, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="w-full max-w-sm bg-slate-900/90 backdrop-blur-md border border-slate-800 p-5 sm:p-6 rounded-2xl md:rounded-3xl shadow-2xl space-y-4 relative z-10"
      >
        <div className="text-center space-y-1.5">
          <div className="w-11 h-11 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 text-indigo-400 flex items-center justify-center mx-auto shadow-inner">
            <Users className="w-5 h-5 text-indigo-400" />
          </div>
          <h2 className="text-lg font-black text-white">انضمام لمسابقة الأونلاين</h2>

          {/* Room verification pill if scanned from QR */}
          {code && (
            <div className="flex items-center justify-center gap-1.5 pt-0.5">
              <span className="text-[11px] font-bold text-slate-300">الغرفة:</span>
              <span className="font-mono font-black text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-lg border border-amber-500/30 text-xs">
                {code}
              </span>
              {isLoadingRoom ? (
                <span className="text-[10px] text-slate-400 animate-pulse">جاري التحقق...</span>
              ) : roomInfo ? (
                <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20 flex items-center gap-1">
                  <Check className="w-3 h-3" />
                  <span>غرفة نشطة ({roomInfo.title || 'مسابقة'})</span>
                </span>
              ) : (
                <span className="text-[10px] font-bold text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">
                  مباشر
                </span>
              )}
            </div>
          )}

          <p className="text-[10px] text-slate-400 font-medium pt-1">
            اكتب اسمك واضغط "دخول المسابقة" للبدء فوراً دون أي تسجيل
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 pt-1">
          {/* Student Name Input */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-[11px] font-bold text-slate-300">اسم الطالب / المتسابق:</label>
              {onOpenPicker && (
                <button
                  type="button"
                  onClick={onOpenPicker}
                  className="text-[10px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 bg-amber-500/10 hover:bg-amber-500/20 px-2 py-0.5 rounded-lg border border-amber-500/20 transition-colors"
                >
                  <GraduationCap className="w-3 h-3" />
                  <span>اختيار من قائمة المدرسة</span>
                </button>
              )}
            </div>
            <input
              type="text"
              autoFocus
              placeholder="اكتب اسمك هنا (مثال: فيصل فهد)"
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs font-bold text-white outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder:text-slate-500 text-right"
            />
          </div>

          {/* Room Code Input */}
          <div>
            <label className="block text-[11px] font-bold text-slate-300 mb-1.5">رمز الغرفة (٤ أحرف):</label>
            <input
              type="text"
              placeholder="7K9M"
              value={code.toUpperCase()}
              onChange={e => setCode(e.target.value.toUpperCase())}
              maxLength={8}
              className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xl font-black text-amber-400 text-center tracking-widest outline-none focus:border-amber-400 focus:ring-1 focus:ring-amber-400 transition-all font-mono"
            />
          </div>

          {/* Quick suggestions from school students if available */}
          {schoolStudents.length > 0 && !name && (
            <div className="pt-1">
              <span className="text-[10px] font-bold text-slate-400 block mb-1">
                أو اختر سريعاً من طلاب الصف:
              </span>
              <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto scrollbar-none p-1 bg-slate-950/60 rounded-xl border border-slate-800">
                {schoolStudents.slice(0, 6).map(st => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setName(st.name)}
                    className="text-[10px] font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white px-2 py-1 rounded-lg border border-slate-700/60 transition-colors truncate max-w-[100px]"
                  >
                    {st.name}
                  </button>
                ))}
                {schoolStudents.length > 6 && onOpenPicker && (
                  <button
                    type="button"
                    onClick={onOpenPicker}
                    className="text-[10px] font-bold text-amber-400 hover:text-amber-300 px-1.5 py-1"
                  >
                    + المزيد ({toHindi(schoolStudents.length)})
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Join button */}
          <button
            type="submit"
            disabled={!name.trim() || !code.trim() || isSubmitting}
            className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-black text-sm shadow-md shadow-indigo-600/30 transition-all flex items-center justify-center gap-1.5 mt-2 active:scale-98"
          >
            <span>{isSubmitting ? 'جاري الدخول...' : 'دخول المسابقة فوراً'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onBack}
            className="w-full text-xs font-bold text-slate-400 hover:text-slate-200 text-center block pt-1.5 transition-colors"
          >
            العودة للرئيسية
          </button>
        </form>
      </motion.div>
    </div>
  );
};

// -------------------------------------------------------------
// HELPER: DETECT GAMES-ONLY ROUTE (/games, ?mode=games, #games)
// -------------------------------------------------------------
function detectGamesOnlyRoute(): {
  gamesOnly: boolean;
  initialStage: StageId | null;
  initialTrack: MathTrack;
} {
  if (typeof window === 'undefined') {
    return { gamesOnly: false, initialStage: null, initialTrack: 'mul_div' };
  }
  try {
    const path = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    const params = new URLSearchParams(window.location.search);
    const hash = window.location.hash.replace(/^#\/?/, '').toLowerCase();

    const stageMap: Record<string, StageId> = {
      'car-race': 'car_race',
      'car_race': 'car_race',
      'duck-hunt': 'duck_hunt',
      'duck_hunt': 'duck_hunt',
      'balloon-pop': 'balloon_pop',
      'balloon_pop': 'balloon_pop',
      'penalty-kick': 'penalty_kick',
      'penalty_kick': 'penalty_kick',
      'frog-hop': 'frog_hop',
      'frog_hop': 'frog_hop',
      'tug-war': 'tug_war',
      'tug_war': 'tug_war',
      'brick-breaker': 'brick_breaker',
      'brick_breaker': 'brick_breaker',
      'roblox-obby': 'roblox_obby',
      'roblox_obby': 'roblox_obby',
      'azzouz-jump': 'azzouz_jump',
      'azzouz_jump': 'azzouz_jump',
      'pet-care': 'pet_care',
      'pet_care': 'pet_care'
    };

    const isGamesPath = path === '/games' || path.startsWith('/games/');
    const isGamesQuery = params.get('mode') === 'games' || params.get('games') === '1';
    const isGamesHash = hash === 'games' || hash.startsWith('games/');

    if (!isGamesPath && !isGamesQuery && !isGamesHash) {
      return { gamesOnly: false, initialStage: null, initialTrack: 'mul_div' };
    }

    const trackParam = params.get('track')?.toLowerCase() || '';
    const initialTrack: MathTrack =
      trackParam === 'add_sub' || trackParam === 'add-sub' || path.includes('add-sub')
        ? 'add_sub'
        : 'mul_div';

    let stageKey = params.get('stage')?.toLowerCase() || '';
    if (!stageKey && path.startsWith('/games/')) {
      stageKey = path.replace('/games/', '').split('/')[0];
    }
    if (!stageKey && hash.startsWith('games/')) {
      stageKey = hash.replace('games/', '').split('/')[0];
    }

    return {
      gamesOnly: true,
      initialStage: stageMap[stageKey] || null,
      initialTrack
    };
  } catch {
    return { gamesOnly: false, initialStage: null, initialTrack: 'mul_div' };
  }
}

// -------------------------------------------------------------
// MAIN APP COMPONENT
// -------------------------------------------------------------
export default function App() {
  const initialGamesRoute = useRef(detectGamesOnlyRoute());
  const [gamesOnlyMode, setGamesOnlyMode] = useState<boolean>(initialGamesRoute.current.gamesOnly);
  const [initialGameStage, setInitialGameStage] = useState<StageId | null>(initialGamesRoute.current.initialStage);
  const [selectedTrack, setSelectedTrack] = useState<MathTrack>(initialGamesRoute.current.initialTrack);
  const [view, setView] = useState<'home' | 'create' | 'join' | 'lobby' | 'game' | 'leaderboard' | 'direct_board' | 'admin' | 'solo_practice' | 'car_race' | 'games_hub'>(
    initialGamesRoute.current.gamesOnly ? 'games_hub' : 'home'
  );
  const [gamesCoverBroken, setGamesCoverBroken] = useState<boolean>(false);
  const [isHonorBoardOpen, setIsHonorBoardOpen] = useState<boolean>(false);
  const [createType, setCreateType] = useState<'duel' | 'group'>('duel');
  const [roomId, setRoomId] = useState<string>('');
  const [playerName, setPlayerName] = useState<string>('');
  const [isTeacher, setIsTeacher] = useState<boolean>(false);
  const [room, setRoom] = useState<Room | null>(null);

  // School students from server & picker modal
  const [schoolStudents, setSchoolStudents] = useState<SchoolStudent[]>([]);
  const [isPickerOpen, setIsPickerOpen] = useState<boolean>(false);
  const [pickerTarget, setPickerTarget] = useState<'home' | 'join'>('home');

  // Quick join state on the home page
  const [quickRoomCode, setQuickRoomCode] = useState<string>('');
  const [quickStudentName, setQuickStudentName] = useState<string>('');

  // Active rooms modal
  const [isActiveRoomsOpen, setIsActiveRoomsOpen] = useState<boolean>(false);
  const [activeRoomsCount, setActiveRoomsCount] = useState<number>(0);

  // Modals
  const [isReviewOpen, setIsReviewOpen] = useState<boolean>(false);
  const [certData, setCertData] = useState<{
    isOpen: boolean;
    studentName: string;
    score: number;
    correctCount: number;
    total: number;
    rank?: number;
  }>({
    isOpen: false,
    studentName: '',
    score: 0,
    correctCount: 0,
    total: 10
  });

  // Controls
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  // In-App Toast
  const [toast, setToast] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  // Student gameplay state
  const [timeLeft, setTimeLeft] = useState<number>(10);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [hasAnsweredCurrent, setHasAnsweredCurrent] = useState<boolean>(false);
  const [answerResult, setAnswerResult] = useState<{ isCorrect: boolean; points: number; correctAnswer?: number } | null>(null);

  const [customDeployUrl, setCustomDeployUrl] = useState<string>(getCustomBaseUrl());
  const [showUrlSettings, setShowUrlSettings] = useState<boolean>(false);

  // Synchronize audio
  useEffect(() => {
    sounds.enabled = soundEnabled;
  }, [soundEnabled]);

  // Read URL params (e.g. ?room=ABCD, #room=ABCD, or #ABCD)
  useEffect(() => {
    const handleUrlRoom = async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        let roomParam = params.get('room');
        if (!roomParam && window.location.hash) {
          const hash = window.location.hash.replace(/^#\/?/, '');
          if (hash.startsWith('room=')) {
            roomParam = hash.replace('room=', '');
          } else if (/^[A-Za-z0-9]{4,8}$/.test(hash)) {
            roomParam = hash;
          } else {
            const hashParams = new URLSearchParams(hash.includes('?') ? hash.split('?')[1] : hash);
            roomParam = hashParams.get('room');
          }
        }
        if (roomParam) {
          const cleanCode = roomParam.trim().toUpperCase();
          const attemptId = generateAttemptId('OPEN');
          console.log(`[Diagnostic][Client][${attemptId}] Opening room from URL/Hash with code: "${cleanCode}"`);

          setRoomId(cleanCode);
          setQuickRoomCode(cleanCode);

          try {
            const hostToken = getRoomHostToken(cleanCode);
            const headers = getHostAuthHeaders(cleanCode);
            headers['x-attempt-id'] = attemptId;

            const res = await fetch(`/api/rooms/${cleanCode}`, { headers });
            if (res.ok) {
              const data: Room = await res.json();
              setRoom(data);
              if (hostToken) {
                setIsTeacher(true);
                setView('lobby');
              } else {
                setIsTeacher(false);
                setView('join');
              }
            } else {
              const errData = await res.json().catch(() => ({}));
              const stage = errData.stage || (res.status === 404 ? 5 : 8);
              console.warn(`[Diagnostic][Client][${attemptId}] Stage ${stage} Opening Failure:`, errData);
              showToast(formatDiagnosticMessage(stage, attemptId, `رمز الغرفة (${cleanCode}) غير موجود أو تعذر فتحه`));
            }
          } catch (netErr) {
            console.error(`[Diagnostic][Client][${attemptId}] Stage 1 Failure opening room:`, netErr);
            showToast(formatDiagnosticMessage(1, attemptId));
          }
        }
      } catch {
        // ignore
      }
    };
    const handleUrlChange = () => {
      const route = detectGamesOnlyRoute();
      if (route.gamesOnly) {
        setGamesOnlyMode(true);
        setInitialGameStage(route.initialStage);
        setSelectedTrack(route.initialTrack);
        setView('games_hub');
        return;
      }
      handleUrlRoom();
    };
    handleUrlChange();
    window.addEventListener('popstate', handleUrlChange);
    window.addEventListener('hashchange', handleUrlChange);
    return () => {
      window.removeEventListener('popstate', handleUrlChange);
      window.removeEventListener('hashchange', handleUrlChange);
    };
  }, []);

  // Fetch school students on mount & view change
  useEffect(() => {
    fetchSchoolStudentsFromServer().then(list => {
      if (list && list.length > 0) {
        setSchoolStudents(list);
      }
    });
  }, [view]);

  // Rooms polling disabled while rooms feature is inactive
  useEffect(() => {
    // Inactive to keep the network and client calm and clutter-free
  }, []);

  // Room polling (Securely authorized via host token or student masked)
  const fetchRoom = useCallback(async (id: string) => {
    if (!id) return;
    try {
      const headers = getHostAuthHeaders(id);
      const res = await fetch(`/api/rooms/${id}`, { headers });
      if (res.ok) {
        const data: Room = await res.json();
        setRoom(data);

        if (data.status === 'playing' || data.status === 'intermission') {
          if (view === 'lobby') {
            setView('game');
          }
        } else if (data.status === 'finished') {
          if (view === 'game') {
            setView('leaderboard');
            sounds.playFanfare();
            confetti({ particleCount: 150, spread: 90, origin: { y: 0.5 } });
            // Results are recorded authoritatively on the server to prevent browser duplicates
          }
        }
      }
    } catch {
      // ignore
    }
  }, [view]);

  useEffect(() => {
    if (roomId && (view === 'lobby' || view === 'leaderboard' || view === 'game')) {
      fetchRoom(roomId);
      const interval = setInterval(() => fetchRoom(roomId), 1000);
      return () => clearInterval(interval);
    }
  }, [roomId, view, fetchRoom]);

  // Reset student answer status on question change
  useEffect(() => {
    if (room && view === 'game') {
      if (room.status === 'playing') {
        const currentQIdx = room.currentQuestionIndex;
        const currentStudent = room.students[playerName];
        const alreadyAnswered = currentStudent?.answers.some(a => a.questionIndex === currentQIdx);

        if (!alreadyAnswered) {
          setHasAnsweredCurrent(false);
          setSelectedOption(null);
          setAnswerResult(null);
          setTimeLeft(room.config.timePerQuestion);
        }
      }
    }
  }, [room?.currentQuestionIndex, room?.status, view, playerName]);

  // Client timer for active question
  useEffect(() => {
    if (view !== 'game' || hasAnsweredCurrent || !room || room.status !== 'playing') return;

    if (timeLeft > 0) {
      const t = setTimeout(() => {
        if (timeLeft <= 3) sounds.playTick(true);
        setTimeLeft(timeLeft - 1);
      }, 1000);
      return () => clearTimeout(t);
    } else {
      submitAnswer(-9999);
    }
  }, [timeLeft, view, hasAnsweredCurrent, room?.status]);

  // Create room with comprehensive safe diagnostic stages
  const handleCreateRoom = async (configData: any) => {
    sounds.playTap();
    const attemptId = generateAttemptId('CREATE');
    console.log(`[Diagnostic][Client][${attemptId}] Starting room creation attempt...`);

    let createRes: Response;
    try {
      createRes = await fetch('/api/rooms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-attempt-id': attemptId
        },
        body: JSON.stringify({ ...configData, attemptId })
      });
    } catch (networkErr: any) {
      // Stage 1: Connection failure
      console.error(`[Diagnostic][Client][${attemptId}] Stage 1 Failure (Network/Fetch):`, networkErr);
      showToast(formatDiagnosticMessage(1, attemptId));
      return;
    }

    let data: any;
    const responseText = await createRes.text();
    try {
      data = JSON.parse(responseText);
    } catch (parseErr) {
      console.error(`[Diagnostic][Client][${attemptId}] Non-JSON server response (HTTP ${createRes.status}, Content-Type: "${createRes.headers.get('content-type')}"). Body snippet:`, responseText.substring(0, 300));
      showToast(formatDiagnosticMessage(8, attemptId, `استجابة غير صالحة من الخادم (HTTP ${createRes.status})`));
      return;
    }

    if (!createRes.ok || !data.roomId || !data.room) {
      const stage = (data.stage && data.stage >= 1 && data.stage <= 8) 
        ? data.stage 
        : (createRes.status === 500 ? 2 : (createRes.status === 404 ? 2 : 8));
      console.error(`[Diagnostic][Client][${attemptId}] Stage ${stage} Failure:`, data);
      showToast(formatDiagnosticMessage(stage, data.attemptId || attemptId, data.error));
      return;
    }

    // Created! Now execute Stage 4 Verification (verify room can be retrieved from server)
    console.log(`[Diagnostic][Client][${attemptId}] Room created with code: ${data.roomId}. Verifying retrieval (Stage 4 check)...`);
    try {
      const verifyHeaders: Record<string, string> = {
        'x-attempt-id': attemptId
      };
      if (data.hostToken) {
        verifyHeaders['x-host-token'] = data.hostToken;
      }

      const verifyRes = await fetch(`/api/rooms/${data.roomId}`, { headers: verifyHeaders });
      if (!verifyRes.ok) {
        console.error(`[Diagnostic][Client][${attemptId}] Stage 4 Failure: Created room ${data.roomId} could not be retrieved. Status: ${verifyRes.status}`);
        showToast(formatDiagnosticMessage(4, attemptId, `تم إنشاء الغرفة (${data.roomId}) بنجاح ولكن تعذر استرجاع بياناتها من الخادم`));
        return;
      }

      const verifyText = await verifyRes.text();
      let verifiedRoom: any;
      try {
        verifiedRoom = JSON.parse(verifyText);
      } catch {
        console.error(`[Diagnostic][Client][${attemptId}] Stage 4 Failure: Non-JSON verification response (HTTP ${verifyRes.status})`);
        showToast(formatDiagnosticMessage(4, attemptId, `تعذر استرجاع بيانات الغرفة من الخادم (HTTP ${verifyRes.status})`));
        return;
      }

      console.log(`[Diagnostic][Client][${attemptId}] Stage 4 Verification Success: Room ${data.roomId} verified.`);

      if (data.hostToken) {
        setRoomHostToken(data.roomId, data.hostToken);
      }
      setRoomId(data.roomId);
      setRoom(verifiedRoom);
      setIsTeacher(true);
      setView('lobby');
    } catch (verifyErr) {
      console.error(`[Diagnostic][Client][${attemptId}] Stage 4 Failure during verification fetch:`, verifyErr);
      showToast(formatDiagnosticMessage(4, attemptId));
    }
  };

  // Join room with safe diagnostic stages
  const handleJoinRoom = async (code: string, name: string) => {
    sounds.playTap();
    const cleanCode = code.trim().toUpperCase();
    const cleanName = name.trim();
    if (!cleanCode || !cleanName) return;

    const attemptId = generateAttemptId('JOIN');
    console.log(`[Diagnostic][Client][${attemptId}] Attempting to join room "${cleanCode}" as "${cleanName}"...`);

    let res: Response;
    try {
      res = await fetch(`/api/rooms/${cleanCode}/join`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-attempt-id': attemptId
        },
        body: JSON.stringify({ name: cleanName, attemptId })
      });
    } catch (netErr) {
      console.error(`[Diagnostic][Client][${attemptId}] Stage 1 Failure (Network):`, netErr);
      showToast(formatDiagnosticMessage(1, attemptId));
      return;
    }

    let data: any;
    const joinText = await res.text();
    try {
      data = JSON.parse(joinText);
    } catch {
      console.error(`[Diagnostic][Client][${attemptId}] Non-JSON join response (HTTP ${res.status}, Content-Type: "${res.headers.get('content-type')}"). Body:`, joinText.substring(0, 300));
      showToast(formatDiagnosticMessage(8, attemptId, `استجابة غير صالحة من الخادم (HTTP ${res.status})`));
      return;
    }

    if (res.ok && data.room) {
      console.log(`[Diagnostic][Client][${attemptId}] Joined room "${cleanCode}" successfully.`);
      setRoomId(cleanCode);
      setPlayerName(cleanName);
      setRoom(data.room);
      setIsTeacher(false);
      setView(data.room.status === 'playing' || data.room.status === 'intermission' ? 'game' : 'lobby');
    } else {
      const stage = (data.stage && data.stage >= 1 && data.stage <= 8) 
        ? data.stage 
        : (res.status === 404 ? 5 : 6);
      console.warn(`[Diagnostic][Client][${attemptId}] Stage ${stage} Join Failure:`, data);
      showToast(formatDiagnosticMessage(stage, data.attemptId || attemptId, data.error));
    }
  };

  const addSimulatedOpponent = async () => {
    if (!roomId) return;
    try {
      await fetch(`/api/rooms/${roomId}/add-test-student`, {
        method: 'POST',
        headers: getHostAuthHeaders(roomId)
      });
      fetchRoom(roomId);
    } catch {
      // ignore
    }
  };

  const submitAnswer = async (option: number) => {
    if (hasAnsweredCurrent || !room || room.status !== 'playing') return;
    setHasAnsweredCurrent(true);
    setSelectedOption(option);

    try {
      const res = await fetch(`/api/rooms/${roomId}/answer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: playerName,
          questionIndex: room.currentQuestionIndex,
          selectedOption: option,
          timeRemaining: timeLeft
        })
      });

      const data = await res.json();
      if (data.isCorrect) {
        sounds.playCorrect();
        confetti({ particleCount: 30, spread: 45, origin: { y: 0.7 } });
        setAnswerResult({ isCorrect: true, points: data.pointsEarned, correctAnswer: data.correctAnswer });
      } else {
        sounds.playWrong();
        setAnswerResult({ isCorrect: false, points: 0, correctAnswer: data.correctAnswer });
      }
      fetchRoom(roomId);
    } catch {
      // ignore
    }
  };

  const copyRoomCode = async () => {
    const ok = await copyToClipboard(roomId);
    if (ok) {
      setCopiedCode(true);
      sounds.playTap();
      showToast(`تم نسخ رمز الغرفة: ${roomId}`);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const copyRoomLink = async () => {
    const url = getPublicUrl(`?room=${roomId}`);
    const ok = await copyToClipboard(url);
    if (ok) {
      sounds.playSuccess();
      showToast('تم نسخ الرابط المباشر للطلاب والأصدقاء (يعمل للجميع دون تسجيل دخول)');
    }
  };

  // -------------------------------------------------------------
  // VIEW: HOME (REFINED, COMPACT, 2 CORE PILLARS, RIYADH EBDAA LOGO)
  // -------------------------------------------------------------
  const renderHome = () => (
    <div className="min-h-screen bg-slate-950 text-white font-sans flex flex-col justify-between relative overflow-hidden">
      {/* Background Motion Glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          animate={{ x: [0, 20, -20, 0], y: [0, -20, 20, 0], scale: [1, 1.05, 0.98, 1] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -top-32 right-1/4 w-80 h-80 bg-indigo-600/10 rounded-full blur-3xl"
        />
        <motion.div
          animate={{ x: [0, -20, 20, 0], y: [0, 20, -20, 0], scale: [1, 0.95, 1.05, 1] }}
          transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
          className="absolute -bottom-32 left-1/4 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl"
        />
      </div>

      {/* Header: Compact School Logo & Action Bar */}
      <header className="relative z-10 px-3 py-1.5 md:px-6 border-b border-slate-900 bg-slate-950/90 backdrop-blur-md flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <RiyadhEbdaaLogo size="xs" />
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => { sounds.playTap(); setView('admin'); }}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[11px] font-black border border-amber-500/30 transition-colors cursor-pointer whitespace-nowrap"
            title="دخول بوابة الإدارة المدرسية وتحليل الفصول"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
            <span>الإدارة</span>
          </button>

          <button
            onClick={() => { sounds.playTap(); setIsHonorBoardOpen(true); }}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 text-[11px] font-black border border-amber-500/30 transition-colors cursor-pointer whitespace-nowrap"
            title="لوحة الشرف وفرسان الرياضيات"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            <span>لوحة الشرف</span>
          </button>

          <button
            onClick={() => { sounds.playTap(); setIsActiveRoomsOpen(true); }}
            className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 text-[11px] font-bold border border-slate-800 cursor-pointer whitespace-nowrap"
          >
            <Radio className="w-3 h-3 text-emerald-400 animate-pulse" />
            <span className="hidden sm:inline">الغرف</span>
            <span className="font-mono text-[10px] font-black bg-emerald-500/20 text-emerald-400 px-1 rounded">
              {toHindi(activeRoomsCount)}
            </span>
          </button>

          <button
            onClick={() => setIsReviewOpen(true)}
            className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 text-[11px] font-bold border border-slate-800 cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            <span>الجداول</span>
          </button>

          <button
            onClick={() => setSoundEnabled(!soundEnabled)}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-amber-400" /> : <VolumeX className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      {/* Main Hub: Compact, Balanced 3-Card Layout */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center p-3 sm:p-5 max-w-4xl mx-auto w-full my-auto space-y-4">
        {/* Title & Outer Math Track Selector */}
        <div className="text-center space-y-2.5 w-full">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight font-['El_Messiri',serif]">
              {selectedTrack === 'mul_div'
                ? 'منصة الحساب الذهني — الضرب والقسمة'
                : 'منصة الحساب الذهني — الجمع والطرح'}
            </h1>
            <p className="text-[11px] sm:text-xs text-slate-400 font-bold mt-0.5">
              مدارس رياض الإبداع الأهلية · اختر القسم أولاً ثم ابدأ المسابقة أو الألعاب
            </p>
          </div>

          {/* اختيار القسم من الخارج في البداية */}
          <div className="inline-grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-lg max-w-md w-full mx-auto">
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                setSelectedTrack('mul_div');
              }}
              className={`py-2 px-3 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                selectedTrack === 'mul_div'
                  ? 'bg-gradient-to-r from-amber-500 to-yellow-400 text-slate-950 shadow-md'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span className="font-mono font-black text-base">× ÷</span>
              <span>قسم الضرب والقسمة</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sounds.playTap();
                setSelectedTrack('add_sub');
              }}
              className={`py-2 px-3 rounded-xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                selectedTrack === 'add_sub'
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 shadow-md'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span className="font-mono font-black text-base">+ −</span>
              <span>قسم الجمع والطرح</span>
            </button>
          </div>
        </div>

        {/* Compact Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full items-stretch">
          {/* Card 1: Classroom Smart Board Mode (Compact) */}
          <motion.div
            whileHover={{ y: -2 }}
            className="p-4 rounded-2xl bg-slate-900 border border-amber-500/40 hover:border-amber-400 text-white shadow-lg text-right flex flex-col justify-between space-y-4 transition-all"
          >
            <div className="space-y-2.5">
              <div className="h-24 w-full rounded-xl bg-gradient-to-br from-amber-500/20 via-slate-950 to-slate-900 border border-amber-500/25 flex flex-col items-center justify-center gap-1.5">
                <Trophy className="w-8 h-8 text-amber-400" />
                <span className="text-[11px] font-bold text-amber-300">للسبورة الذكية والفصل</span>
              </div>
              <div>
                <h3 className="text-lg font-black text-white font-['El_Messiri',serif]">
                  مسابقة السبورة الصفية
                </h3>
                <p className="text-xs text-slate-300 font-medium leading-relaxed mt-1">
                  تنافس صفي مباشر بنظام الدور، أسئلة دون تكرار، استراحة، وترتيب فوري.
                </p>
              </div>
            </div>

            <button
              onClick={() => { sounds.playTap(); setView('direct_board'); }}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 active:scale-95 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer whitespace-nowrap"
            >
              <span>بدء مسابقة الفصل</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </motion.div>

          {/* Card 2: Solo Practice Blitz (Compact) */}
          <motion.div
            whileHover={{ y: -2 }}
            className="p-4 rounded-2xl bg-slate-900 border border-indigo-500/40 hover:border-indigo-400 text-white shadow-lg text-right flex flex-col justify-between space-y-4 transition-all"
          >
            <div className="space-y-2.5">
              <div className="h-24 w-full rounded-xl bg-gradient-to-br from-indigo-500/20 via-slate-950 to-slate-900 border border-indigo-500/25 flex flex-col items-center justify-center gap-1.5">
                <Flame className="w-8 h-8 text-indigo-300" />
                <span className="text-[11px] font-bold text-indigo-300">تحدي فردي سريع</span>
              </div>
              <div>
                <h3 className="text-lg font-black text-white font-['El_Messiri',serif]">
                  التدريب الفردي السريع
                </h3>
                <p className="text-xs text-slate-300 font-medium leading-relaxed mt-1">
                  اختر الجداول والعدد والوقت مع استراحة اختيارية وشهادة تفوق فوق ٩٠٪.
                </p>
              </div>
            </div>

            <button
              onClick={() => { sounds.playTap(); setView('solo_practice'); }}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 active:scale-95 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer whitespace-nowrap"
            >
              <span>بدء التدريب الفردي</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          </motion.div>

          {/* Card 3: Dedicated Games Hub with Vibrant Preview Image */}
          <motion.div
            whileHover={{ y: -2 }}
            className="p-4 rounded-2xl bg-slate-900 border border-cyan-500/45 hover:border-cyan-400 text-white shadow-lg text-right flex flex-col justify-between space-y-4 transition-all"
          >
            <div className="space-y-2.5">
              <div className="relative h-24 w-full rounded-xl overflow-hidden bg-slate-950 border border-cyan-500/30">
                {!gamesCoverBroken ? (
                  <img
                    src={gamesArcadeCoverImg}
                    alt="قسم الألعاب التفاعلية"
                    referrerPolicy="no-referrer"
                    onError={() => setGamesCoverBroken(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-cyan-500/25 via-slate-950 to-slate-900 flex items-center justify-center">
                    <Gamepad2 className="w-8 h-8 text-cyan-300" />
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-transparent" />
                <span className="absolute bottom-1.5 right-2.5 text-[11px] font-black text-cyan-300 drop-shadow">
                  {selectedTrack === 'mul_div' ? 'قسم الضرب والقسمة ✖️➗' : 'قسم الجمع والطرح ➕➖'}
                </span>
              </div>

              <div>
                <h3 className="text-lg font-black text-white font-['El_Messiri',serif]">
                  قسم الألعاب التفاعلية (٧ مراحل)
                </h3>
                <p className="text-xs text-slate-300 font-medium leading-relaxed mt-1">
                  {selectedTrack === 'mul_div'
                    ? 'سبع ألعاب مشوّقة متدرجة للتدريب والمنافسة في الضرب والقسمة.'
                    : 'سبع ألعاب مشوّقة متدرجة للتدريب والمنافسة في الجمع والطرح.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => { sounds.playTap(); setView('games_hub'); }}
                className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-cyan-500 to-sky-400 hover:from-cyan-400 hover:to-sky-300 active:scale-95 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md transition-all cursor-pointer whitespace-nowrap"
              >
                <span>دخول قسم الألعاب 🎮</span>
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={async () => {
                  sounds.playTap();
                  const targetPath = selectedTrack === 'add_sub' ? '/games?track=add_sub' : '/games';
                  const gamesLink = getPublicUrl(targetPath);
                  const ok = await copyToClipboard(gamesLink);
                  if (ok) {
                    sounds.playSuccess();
                    showToast(`تم نسخ رابط تدريب الطالب: ${gamesLink}`);
                  }
                }}
                title="نسخ رابط تدريب الطالب لمشاركته مباشرة"
                className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-cyan-500/35 text-cyan-300 font-black text-xs flex items-center justify-center gap-1 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
              >
                <Share2 className="w-4 h-4" />
                <span>تدريب الطالب</span>
              </button>
            </div>
          </motion.div>
        </div>
      </main>

      {/* Footer Branding */}
      <footer className="relative z-10 py-2 text-center border-t border-slate-900 bg-slate-950/60">
        <span className="text-[10px] text-slate-500 font-bold">
          مدارس رياض الإبداع • منصة التميز والحساب الذهني
        </span>
      </footer>
    </div>
  );

  // -------------------------------------------------------------
  // VIEW: LOBBY
  // -------------------------------------------------------------
  const renderLobby = () => {
    const studentList = Object.values(room?.students || {});
    const joinUrl = getPublicUrl(`?room=${roomId}`);
    const isDuel = room?.roomType === 'duel';

    return (
      <div className="min-h-screen bg-slate-950 text-white font-sans p-3 sm:p-6 flex flex-col justify-between dir-rtl">
        <header className="flex items-center justify-between pb-3 border-b border-slate-800 max-w-3xl mx-auto w-full">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setView('home')}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400"
            >
              <LogOut className="w-4 h-4" />
            </button>
            <div>
              <h2 className="text-base font-black text-white">{room?.title || 'غرفة المسابقة'}</h2>
              <span className="text-[10px] text-emerald-400 font-bold">
                {isDuel ? 'تحدي ثنائي أونلاين' : 'مسابقة جماعية'} • مفتوح للجميع
              </span>
            </div>
          </div>

          <RiyadhEbdaaLogo size="xs" />
        </header>

        <main className="flex-1 my-4 max-w-xl mx-auto w-full space-y-4 text-center">
          {/* Room Code Card */}
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-400">رمز الغرفة للدخول:</span>
              <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                مباشر لأي هاتف أو جهاز
              </span>
            </div>

            <div className="flex items-center justify-center gap-2">
              <span className="text-4xl sm:text-5xl font-black text-amber-400 tracking-widest font-mono">
                {roomId}
              </span>
              <button
                onClick={copyRoomCode}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
                title="نسخ الرمز"
              >
                {copiedCode ? <Check className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5" />}
              </button>
            </div>

            <div className="py-1 flex flex-col items-center gap-1.5">
              <div className="p-2.5 bg-white rounded-xl inline-block shadow-md">
                <QRCodeCanvas value={joinUrl} size={125} />
              </div>
              <span className="text-[10px] text-slate-300 font-bold">
                امسح الباركود بكاميرا الجوال للدخول الفوري
              </span>
            </div>

            {/* Direct URL Display & Custom Domain Configuration */}
            <div className="bg-slate-950/80 p-2.5 rounded-xl border border-slate-800 text-right space-y-1.5">
              <div className="flex items-center justify-between text-[10px] text-slate-400 font-bold">
                <span>رابط الانضمام المشفر في الباركود:</span>
                <button
                  type="button"
                  onClick={() => setShowUrlSettings(!showUrlSettings)}
                  className="text-amber-400 hover:text-amber-300 text-[10px] underline flex items-center gap-1"
                >
                  {showUrlSettings ? 'إخفاء الإعدادات' : 'تخصيص رابط الاستضافة (Vercel)'}
                </button>
              </div>

              {showUrlSettings && (
                <div className="p-2.5 bg-slate-900 rounded-lg border border-slate-700/80 space-y-2 text-right">
                  <label className="text-[10px] text-slate-300 font-bold block">
                    إذا قمت برفع المشروع على Vercel أو دومين مدرستك، اكتب الرابط هنا:
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="https://riyadh-math.vercel.app"
                      value={customDeployUrl}
                      onChange={e => {
                        const val = e.target.value;
                        setCustomDeployUrl(val);
                        setCustomBaseUrl(val);
                      }}
                      className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-white font-mono dir-ltr outline-none focus:border-amber-400 text-left"
                    />
                    {customDeployUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomDeployUrl('');
                          setCustomBaseUrl('');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-red-500/20 text-red-300 text-[10px] font-bold"
                      >
                        إلغاء
                      </button>
                    )}
                  </div>
                  <p className="text-[9px] text-slate-400 leading-relaxed">
                    💡 عند النشر على Vercel، سيعمل هذا الرابط والباركود لجميع هواتف الطلاب دون أي تسجيل دخول.
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between gap-1.5 bg-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-800">
                <span className="text-[10px] text-emerald-400 font-mono truncate select-all dir-ltr text-left flex-1">
                  {joinUrl}
                </span>
                <button
                  type="button"
                  onClick={copyRoomLink}
                  className="shrink-0 p-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white"
                  title="نسخ الرابط"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Direct Share Link & Vercel Site Actions */}
            <div className="space-y-2 pt-1">
              <a
                href={`https://class-table-res.vercel.app/?room=${roomId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-600/25 transition-all active:scale-98"
              >
                <ExternalLink className="w-4 h-4" />
                <span>فتح الغرفة مباشرة في موقع فيرسل (class-table-res.vercel.app)</span>
              </a>

              <button
                type="button"
                onClick={copyRoomLink}
                className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-indigo-600/20 transition-colors"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>نسخ الرابط المباشر للطلاب والأصدقاء</span>
              </button>
            </div>

            {/* Duel Waiting Status */}
            {isDuel && (
              <div className="p-2.5 rounded-xl bg-indigo-900/30 border border-indigo-700/40 text-xs font-bold text-indigo-200">
                {studentList.length < 2 ? (
                  <div className="flex items-center justify-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                    <span>في انتظار انضمام المتسابق الثاني للبدء التلقائي...</span>
                  </div>
                ) : (
                  <span className="text-emerald-400 font-black">اكتمل المتسابقان! جاري البدء...</span>
                )}
              </div>
            )}

            {isDuel && studentList.length === 1 && (
              <button
                onClick={addSimulatedOpponent}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center justify-center gap-1.5 mx-auto transition-colors"
              >
                <Bot className="w-3.5 h-3.5 text-amber-400" />
                <span>إضافة طالب تجريبي</span>
              </button>
            )}

            {!isDuel && isTeacher && (
              <button
                onClick={async () => {
                  sounds.playTap();
                  await fetch(`/api/rooms/${roomId}/start`, {
                    method: 'POST',
                    headers: getHostAuthHeaders(roomId)
                  });
                  setView('game');
                }}
                disabled={studentList.length === 0}
                className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-black text-sm shadow-md shadow-amber-500/20 transition-all flex items-center justify-center gap-1.5"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>بدء المسابقة الآن</span>
              </button>
            )}
          </div>

          {/* Contestants list */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-400 px-1">
              <span>المتسابقون ({toHindi(studentList.length)}):</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {studentList.map((s, idx) => (
                <div key={s.name} className="p-2 bg-slate-800 border border-slate-700 rounded-xl flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-md bg-indigo-600/30 text-indigo-400 font-bold text-[11px] flex items-center justify-center font-mono">
                    {toHindi(idx + 1)}
                  </span>
                  <span className="text-xs font-bold truncate">{s.name}</span>
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>
    );
  };

  // -------------------------------------------------------------
  // VIEW: GAMEPLAY (REFINED SCALE, 100% VISIBLE OPTIONS)
  // -------------------------------------------------------------
  const renderGame = () => {
    if (!room) return null;

    const currentQ = room.questions[room.currentQuestionIndex];
    const totalQ = room.questions.length;
    const studentList = Object.values(room.students);
    const isIntermission = room.status === 'intermission';
    const now = Date.now();
    const intermissionSecs = Math.max(1, Math.ceil((room.intermissionEndsAt - now) / 1000));

    // TEACHER / SPECTATOR LIVE MONITOR SCREEN
    if (isTeacher) {
      return (
        <TeacherLiveGameDashboard
          room={room}
          roomId={roomId}
          isFullscreen={isFullscreen}
          setIsFullscreen={setIsFullscreen}
          activeRoomsCount={activeRoomsCount}
          onOpenActiveRooms={() => setIsActiveRoomsOpen(true)}
          onEndGame={async () => {
            await fetch(`/api/rooms/${roomId}/end`, {
              method: 'POST',
              headers: getHostAuthHeaders(roomId)
            });
            setView('leaderboard');
          }}
          onRoomUpdate={setRoom}
          showToast={showToast}
        />
      );
    }

    // STUDENT PLAYER VIEW
    const currentStudent = room.students[playerName];
    const opponentStudent = studentList.find(s => s.name !== playerName) || null;

    return (
      <div className="min-h-screen bg-slate-950 text-white font-sans p-2.5 sm:p-4 flex flex-col justify-between dir-rtl select-none">
        {/* Top Bar with Both Students & Live Scores */}
        <header className="bg-slate-900/90 border border-slate-800 rounded-2xl p-2.5 sm:p-3 max-w-lg mx-auto w-full flex items-center justify-between shadow-lg">
          {/* Current Student (You) */}
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 font-black text-xs shrink-0">
              أنت
            </div>
            <div>
              <span className="font-black text-sm block leading-tight truncate max-w-[110px]">{playerName}</span>
              <div className="flex items-center gap-1 font-mono">
                <span className="text-xs font-black text-amber-400">{toHindi(currentStudent?.score || 0)} نقطة</span>
                <span className="text-[10px] text-slate-400">({toHindi(((currentStudent?.answers || []).reduce((acc, a) => acc + (a.timeSpent || 0), 0)).toFixed(1))}ث)</span>
              </div>
            </div>
          </div>

          {/* VS Divider & Question Badge */}
          <div className="text-center px-2 py-0.5 bg-slate-950 rounded-xl border border-slate-800">
            <span className="text-[10px] font-black text-indigo-400 block">VS</span>
            <span className="text-[9px] font-mono font-bold text-slate-400">س{toHindi(room.currentQuestionIndex + 1)}/{toHindi(totalQ)}</span>
          </div>

          {/* Opponent Student */}
          {opponentStudent ? (
            <div className="flex items-center gap-2 text-left dir-ltr">
              <div className="w-8 h-8 rounded-xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 font-black text-xs shrink-0">
                {opponentStudent.name.includes('تجريبي') ? <Bot className="w-4 h-4" /> : 'منافس'}
              </div>
              <div>
                <span className="font-black text-sm block leading-tight truncate max-w-[110px]">{opponentStudent.name}</span>
                <div className="flex items-center gap-1 font-mono">
                  <span className="text-xs font-black text-indigo-300">{toHindi(opponentStudent.score)} نقطة</span>
                  <span className="text-[10px] text-slate-400">({toHindi(((opponentStudent.answers || []).reduce((acc, a) => acc + (a.timeSpent || 0), 0)).toFixed(1))}ث)</span>
                </div>
              </div>
            </div>
          ) : (
            <span className="text-[10px] text-slate-500 font-bold">بانتظار المنافس...</span>
          )}
        </header>

        {/* Content Area */}
        <main className="flex-1 flex flex-col items-center justify-center my-2 max-w-lg mx-auto w-full space-y-3">
          <div className="w-full bg-slate-900 border border-slate-800 p-4 sm:p-6 rounded-3xl shadow-xl text-center space-y-3">
            {/* Question Counter & Timer */}
            <div className="flex items-center justify-between pb-1 border-b border-slate-800/80">
              <span className="text-xs font-bold text-slate-400 bg-slate-800/80 px-2.5 py-0.5 rounded-full">
                السؤال {toHindi(room.currentQuestionIndex + 1)} من {toHindi(totalQ)}
              </span>

              <div className={`flex items-center gap-1 font-black text-sm font-mono ${timeLeft <= 3 ? 'text-red-400 animate-pulse' : 'text-amber-400'}`}>
                <Timer className="w-3.5 h-3.5" />
                <span>{toHindi(timeLeft)} ث</span>
              </div>
            </div>

            {/* Math Equation */}
            <div className="py-2 select-none font-mono">
              <div className="text-4xl sm:text-5xl md:text-6xl font-black text-white tracking-wider flex items-center justify-center gap-2.5">
                <span>{toHindi(currentQ.a)}</span>
                <span className="text-amber-400">{currentQ.operation}</span>
                <span>{toHindi(currentQ.b)}</span>
                <span className="text-slate-600">=</span>
                <span className="text-indigo-400">؟</span>
              </div>
            </div>

            {/* Answer Correction & 3-Second Countdown Display */}
            {hasAnsweredCurrent && (
              <div className="space-y-2 py-1">
                <div className={`p-2.5 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 shadow-sm ${
                  answerResult?.isCorrect
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-red-500/20 text-red-300 border border-red-500/30'
                }`}>
                  {answerResult?.isCorrect ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /> : <XCircle className="w-4 h-4 text-red-400 shrink-0" />}
                  <span>
                    {answerResult?.isCorrect
                      ? `أحسنت! إجابة صحيحة (+${toHindi(answerResult.points)} نقطة) 🌟`
                      : `إجابة خاطئة! الجواب الصحيح: ${toHindi(answerResult?.correctAnswer ?? '')}`}
                  </span>
                </div>

                {/* 3-Second Transition Countdown */}
                <div className="p-2 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-center gap-2">
                  <span className="text-xs text-slate-400 font-bold">الانتقال للسؤال التالي خلال:</span>
                  <span className="text-xl font-black text-amber-400 font-mono animate-pulse">
                    {toHindi(isIntermission ? intermissionSecs : 3)}
                  </span>
                </div>
              </div>
            )}

            {/* All 4 Options Visible Simultaneously */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full pt-1">
              {currentQ.options.map((opt, i) => {
                const isChosen = selectedOption === opt;
                const isActualCorrect = answerResult?.correctAnswer !== undefined && opt === answerResult.correctAnswer;
                let style = 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700';

                if (hasAnsweredCurrent) {
                  if (isChosen) {
                    style = answerResult?.isCorrect
                      ? 'bg-emerald-600 border-emerald-400 text-white ring-2 ring-emerald-400/50'
                      : 'bg-red-600 border-red-400 text-white ring-2 ring-red-400/50';
                  } else if (!answerResult?.isCorrect && isActualCorrect) {
                    style = 'bg-emerald-600/30 border-emerald-500 text-emerald-300 ring-2 ring-emerald-500/40 animate-pulse';
                  } else {
                    style = 'bg-slate-800/40 border-slate-800 text-slate-500 opacity-40';
                  }
                }

                return (
                  <button
                    key={i}
                    onClick={() => submitAnswer(opt)}
                    disabled={hasAnsweredCurrent}
                    className={`py-3 px-2 rounded-xl font-black text-xl sm:text-2xl border transition-all shadow-sm font-mono active:scale-95 flex items-center justify-center ${style}`}
                  >
                    {toHindi(opt)}
                  </button>
                );
              })}
            </div>
          </div>
        </main>
      </div>
    );
  };

  // -------------------------------------------------------------
  // VIEW: LEADERBOARD & RESULTS
  // -------------------------------------------------------------
  const renderLeaderboard = () => {
    const studentList = Object.values(room?.students || {}).sort((a, b) => {
      // 1. Highest score
      if (b.score !== a.score) return b.score - a.score;
      // 2. Faster total time (الأولوية في الفوز في حال التعادل لمن جاوب أسرع من حيث الوقت)
      const aTime = (a.answers || []).reduce((acc, ans) => acc + (ans.timeSpent || 0), 0);
      const bTime = (b.answers || []).reduce((acc, ans) => acc + (ans.timeSpent || 0), 0);
      if (Math.abs(aTime - bTime) > 0.05) return aTime - bTime;
      // 3. Fallback: correct count then streak
      if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
      return (b.streak || 0) - (a.streak || 0);
    });

    const isFirstPlaceTied = studentList.length > 1 && studentList[0].score === studentList[1].score && studentList[0].score > 0;

    return (
      <div className="min-h-screen bg-slate-950 text-white font-sans p-3 sm:p-6 flex flex-col justify-between">
        <header className="flex items-center justify-between pb-3 border-b border-slate-800 max-w-3xl mx-auto w-full">
          <div className="flex items-center gap-2">
            <Trophy className="w-6 h-6 text-amber-400" />
            <div>
              <h2 className="text-lg font-black">النتائج النهائية للمسابقة</h2>
              <span className="text-[10px] text-slate-400 font-bold">تم احتساب النتائج تلقائياً مع أولوية السرعة عند التعادل</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <RiyadhEbdaaLogo size="xs" />
            <button
              onClick={() => setView('home')}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold"
            >
              الرئيسية
            </button>
          </div>
        </header>

        <main className="flex-1 my-4 max-w-2xl mx-auto w-full space-y-3">
          <div className="space-y-2">
            {studentList.map((s, idx) => {
              const totalQ = room?.config.questionsCount || 10;
              const pct = totalQ > 0 ? Math.round((s.score / totalQ) * 100) : 0;
              const isWinner = idx === 0;
              const totalTime = (s.answers || []).reduce((acc, a) => acc + (a.timeSpent || 0), 0);

              return (
                <div
                  key={s.name}
                  className={`p-3.5 rounded-2xl border flex items-center justify-between ${
                    isWinner
                      ? 'bg-gradient-to-r from-amber-500/20 via-yellow-500/10 to-amber-500/20 border-amber-400 text-amber-300 shadow-md ring-1 ring-amber-400/30'
                      : 'bg-slate-900 border-slate-800 text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl font-mono font-black text-sm flex items-center justify-center bg-slate-800">
                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : toHindi(idx + 1)}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-black text-sm text-white">{s.name}</span>
                        {isWinner && (
                          <span className="text-[10px] font-black bg-amber-400 text-slate-950 px-1.5 py-0.2 rounded-md">
                            بطل المسابقة 👑
                          </span>
                        )}
                        {isWinner && isFirstPlaceTied && (
                          <span className="text-[10px] font-black bg-cyan-400 text-slate-950 px-1.5 py-0.2 rounded-md">
                            ⚡ حسم الفوز بأسبقية السرعة ({toHindi(totalTime.toFixed(1))}ث)
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400 font-bold block font-mono">
                        {toHindi(s.correctCount)} صحيحة من {toHindi(totalQ)} • ⏱ {toHindi(totalTime.toFixed(1))}ث
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-left font-mono">
                      <span className="text-base font-black text-amber-400 block">{toHindi(s.score)} درجات</span>
                      <span className="text-xs font-black text-emerald-400">({toHindi(pct)}٪)</span>
                    </div>

                    {/* Certificate Button EXCLUSIVELY for 1st Place Winner with >90% */}
                    {isWinner && (s.correctCount / Math.max(1, totalQ)) * 100 > 90 ? (
                      <button
                        onClick={() => {
                          sounds.playTap();
                          setCertData({
                            isOpen: true,
                            studentName: s.name,
                            score: s.score,
                            correctCount: s.correctCount,
                            total: totalQ,
                            rank: 1
                          });
                        }}
                        className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 text-xs font-black flex items-center gap-1.5 shadow-md shadow-amber-500/20 transition-all hover:scale-105"
                      >
                        <Award className="w-4 h-4 fill-current" />
                        <span>شهادة الفائز 🏆</span>
                      </button>
                    ) : (
                      <span className="text-xs font-bold text-slate-500 px-2">
                        {isWinner ? 'المركز الأول' : idx === 1 ? 'المركز الثاني' : idx === 2 ? 'المركز الثالث' : `المركز ${toHindi(idx + 1)}`}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </main>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white font-sans antialiased">
      {view === 'home' && renderHome()}
      {view === 'create' && (
        <CreateRoomView
          initialType={createType}
          onBack={() => setView('home')}
          onCreate={handleCreateRoom}
        />
      )}
      {view === 'join' && (
        <JoinRoomView
          initialCode={roomId}
          initialName={playerName}
          onJoin={handleJoinRoom}
          onBack={() => setView('home')}
          schoolStudents={schoolStudents}
          onOpenPicker={() => {
            setPickerTarget('join');
            setIsPickerOpen(true);
          }}
        />
      )}
      {view === 'lobby' && renderLobby()}
      {view === 'game' && renderGame()}
      {view === 'leaderboard' && renderLeaderboard()}
      {view === 'direct_board' && (
        <ClassroomDirectGame
          onBack={() => setView('home')}
          onOpenCertificate={(name, score, correct, total, rank = 1) => {
            if ((correct / Math.max(1, total)) * 100 <= 90) {
              showToast('تُمنح الشهادة فقط لمن يحصل على نسبة أكثر من ٩٠٪');
              return;
            }
            setCertData({
              isOpen: true,
              studentName: name,
              score,
              correctCount: correct,
              total,
              rank
            });
          }}
        />
      )}
      {view === 'admin' && (
        <AdminPortal
          onBack={() => setView('home')}
          onOpenCertificate={(name, score, correct, total) => {
            if ((correct / Math.max(1, total)) * 100 <= 90) {
              showToast('تُمنح الشهادة فقط لمن يحصل على نسبة أكثر من ٩٠٪');
              return;
            }
            setCertData({
              isOpen: true,
              studentName: name,
              score,
              correctCount: correct,
              total,
              rank: 1
            });
          }}
        />
      )}
      {view === 'solo_practice' && (
        <SoloPracticeGame
          onBack={() => setView('home')}
          onOpenCertificate={(name, score, correct, total, rank = 1) => {
            if ((correct / Math.max(1, total)) * 100 <= 90) {
              showToast('تُمنح الشهادة فقط لمن يحصل على نسبة أكثر من ٩٠٪');
              return;
            }
            setCertData({
              isOpen: true,
              studentName: name,
              score,
              correctCount: correct,
              total,
              rank
            });
          }}
        />
      )}
      {view === 'car_race' && (
        <CarRaceGame initialTrack={selectedTrack} onBack={() => setView('home')} />
      )}
      {view === 'games_hub' && (
        <GamesHub
          onBack={() => {
            if (!gamesOnlyMode) setView('home');
          }}
          gamesOnly={gamesOnlyMode}
          initialStage={initialGameStage}
          initialTrack={selectedTrack}
        />
      )}

      {/* Student Picker Modal for Selecting from School Roster */}
      <StudentPickerModal
        isOpen={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        students={schoolStudents}
        onSelectStudent={(name) => {
          if (pickerTarget === 'home') {
            setQuickStudentName(name);
          } else {
            setPlayerName(name);
          }
        }}
      />

      {/* Global Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -25, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -25, scale: 0.95 }}
            className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-indigo-600 border border-indigo-400 text-white text-xs font-bold py-2.5 px-4 rounded-xl shadow-2xl flex items-center gap-2 dir-rtl max-w-sm text-center"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Rooms Manager Modal */}
      <ActiveRoomsModal
        isOpen={isActiveRoomsOpen}
        onClose={() => setIsActiveRoomsOpen(false)}
        onSelectRoom={(rId, mode) => {
          setRoomId(rId);
          if (mode === 'teacher') {
            setIsTeacher(true);
            setView('game');
          } else {
            setView('join');
          }
        }}
        onCreateNewRoom={() => {
          setCreateType('group');
          setView('create');
        }}
      />

      {/* Global Modals */}
      <TableReviewModal
        isOpen={isReviewOpen}
        onClose={() => setIsReviewOpen(false)}
      />

      <CertificateModal
        isOpen={certData.isOpen}
        onClose={() => setCertData(prev => ({ ...prev, isOpen: false }))}
        studentName={certData.studentName}
        score={certData.score}
        correctCount={certData.correctCount}
        totalQuestions={certData.total}
        teacherName="أ/ أسامة إبراهيم الأبيدي"
        title="تحدي جدول الضرب"
        rank={certData.rank}
      />

      {/* Honor Board Modal */}
      <HonorBoardModal
        isOpen={isHonorBoardOpen}
        onClose={() => setIsHonorBoardOpen(false)}
        students={schoolStudents}
      />
    </div>
  );
}
