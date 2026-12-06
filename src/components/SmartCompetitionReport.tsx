import React, { useMemo } from 'react';
import {
  Award,
  BarChart3,
  Brain,
  CheckCircle2,
  Clock,
  Lock,
  Sparkles,
  Target,
  TrendingUp,
  XCircle
} from 'lucide-react';
import {
  AnalyzedParticipant,
  CompetitionSmartAnalysis
} from '../utils/competitionAnalytics';
import { toHindi } from '../utils/format';
import { sounds } from '../utils/audio';
import { RiyadhEbdaaLogo } from './RiyadhEbdaaLogo';

interface SmartCompetitionReportProps {
  title: string;
  subtitle?: string;
  analysis: CompetitionSmartAnalysis;
  opMode: 'multi' | 'divi' | 'mixed';
  onOpenCertificate?: (
    name: string,
    score: number,
    correct: number,
    total: number,
    rank?: number
  ) => void;
  exportFileName?: string;
}

const getPercentageBadgeStyle = (pct: number) => {
  if (pct > 90) {
    return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
  }
  if (pct >= 75) {
    return 'bg-sky-500/15 text-sky-300 border-sky-500/35';
  }
  if (pct >= 60) {
    return 'bg-amber-500/15 text-amber-300 border-amber-500/35';
  }
  return 'bg-rose-500/15 text-rose-300 border-rose-500/35';
};

const getBarColorClass = (pct: number) => {
  if (pct > 90) return 'from-emerald-500 to-teal-400';
  if (pct >= 75) return 'from-sky-500 to-cyan-400';
  if (pct >= 60) return 'from-amber-500 to-yellow-400';
  return 'from-rose-500 to-orange-400';
};

export const SmartCompetitionReport: React.FC<SmartCompetitionReportProps> = ({
  title,
  subtitle,
  analysis,
  opMode,
  onOpenCertificate
}) => {
  const reportDate = useMemo(() => {
    const raw = new Date().toLocaleDateString('ar-SA', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    return toHindi(raw);
  }, []);

  const opModeLabel =
    opMode === 'multi' ? 'الضرب (×)' : opMode === 'divi' ? 'القسمة (÷)' : 'مختلط (× و ÷)';

  // فقط الجداول التي شارك فيها الطلاب فعلياً
  const participatedTablesLabel =
    analysis.globalTableStats.length > 0
      ? analysis.globalTableStats.map(t => toHindi(t.table)).join('، ')
      : analysis.testedTables.map(t => toHindi(t)).join('، ');

  const renderStudentCard = (p: AnalyzedParticipant) => {
    const participatedTables = Object.values(p.tableStats)
      .filter(stat => stat.total > 0)
      .sort((a, b) => a.table - b.table);

    return (
      <div
        key={p.id}
        className={`rounded-2xl border p-4 space-y-3 text-right transition-colors ${
          p.qualifiesForCertificate
            ? 'bg-emerald-950/15 border-emerald-500/35'
            : 'bg-slate-950/85 border-slate-800'
        }`}
      >
        {/* رأس بطاقة الطالب: الترتيب + الاسم + النسبة العامة + الشهادة (>٩٠٪) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-slate-800/80">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-slate-900 border border-slate-800 font-mono font-black text-sm flex items-center justify-center text-amber-400 shrink-0">
              {p.rank === 1
                ? '🥇'
                : p.rank === 2
                ? '🥈'
                : p.rank === 3
                ? '🥉'
                : toHindi(p.rank)}
            </span>
            <div>
              <h4 className="text-sm sm:text-base font-black text-white font-['El_Messiri',serif]">
                {p.name}
              </h4>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400 font-mono font-bold">
                <span>
                  الدرجة: {toHindi(p.correctAnswers)} / {toHindi(p.totalAnswered)}
                </span>
                <span>•</span>
                <span>⏱ {toHindi(p.timeSpent.toFixed(1))} ث</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-3 py-1 rounded-xl text-xs font-black font-mono border ${getPercentageBadgeStyle(
                p.percentage
              )}`}
            >
              النسبة العامة: {toHindi(p.percentage)}٪
            </span>

            {p.qualifiesForCertificate && onOpenCertificate ? (
              <button
                type="button"
                onClick={() => {
                  sounds.playTap();
                  onOpenCertificate(
                    p.name,
                    p.score,
                    p.correctAnswers,
                    p.totalAnswered,
                    p.rank
                  );
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-400 hover:from-amber-400 hover:to-yellow-300 text-slate-950 font-black text-xs shadow-md transition-transform hover:scale-105 cursor-pointer"
              >
                <Award className="w-3.5 h-3.5 fill-current" />
                <span>الشهادة (اجتاز ٩٠٪)</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-800 text-[11px] font-bold text-slate-400">
                <Lock className="w-3 h-3" />
                <span>الشهادة لمن يجتاز ٩٠٪</span>
              </span>
            )}
          </div>
        </div>

        {/* الجداول التي شارك فيها الطالب ونسبة كل جدول */}
        {participatedTables.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-[11px] font-black text-slate-300 block">
              الجداول التي شارك فيها ونسبة كل جدول:
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
              {participatedTables.map(stat => (
                <div
                  key={stat.table}
                  className="bg-slate-900/90 border border-slate-800 rounded-xl p-2 space-y-1"
                >
                  <div className="flex items-center justify-between text-xs font-black">
                    <span className="text-slate-200">جدول {toHindi(stat.table)}</span>
                    <span
                      className={`font-mono ${
                        stat.percentage > 90
                          ? 'text-emerald-400'
                          : stat.percentage >= 75
                          ? 'text-sky-300'
                          : stat.percentage >= 60
                          ? 'text-amber-300'
                          : 'text-rose-400'
                      }`}
                    >
                      {toHindi(stat.percentage)}٪
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full bg-gradient-to-r ${getBarColorClass(stat.percentage)}`}
                      style={{ width: `${stat.percentage}%` }}
                    />
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    {toHindi(stat.correct)} من {toHindi(stat.total)} صحيحة
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* المسائل التي أخطأ فيها الطالب — ظاهرة مباشرة في الصفحة الأخيرة */}
        <div className="space-y-1.5">
          {p.mistakes.length > 0 ? (
            <>
              <span className="text-[11px] font-black text-rose-300 block">
                المسائل التي أخطأ فيها ({toHindi(p.mistakes.length)}):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {p.mistakes.map((m, idx) => (
                  <div
                    key={idx}
                    className="px-2.5 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs font-mono font-bold flex items-center gap-1.5"
                  >
                    <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span className="text-white">{m.questionText}</span>
                    <span className="text-slate-400 text-[11px]">
                      (
                      {m.selectedOption === null
                        ? 'انتهى الوقت'
                        : `إجابته: ${toHindi(m.selectedOption)}`}
                      )
                    </span>
                    <span className="text-emerald-400 font-black">
                      ← الصحيح: {toHindi(m.correctAnswer)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            p.totalAnswered > 0 && (
              <div className="text-xs font-black text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>أداء مثالي! لم يخطئ في أي مسألة.</span>
              </div>
            )
          )}
        </div>

        {/* التشخيص الذكي المختصر للطالب */}
        <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-[11px] font-bold text-indigo-200 flex items-center gap-2">
          <Brain className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          <span>{p.smartNote}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="w-full bg-slate-900/95 border border-slate-800 rounded-3xl p-4 sm:p-6 shadow-2xl space-y-5 text-right dir-rtl">
      {/* ترويسة التقرير بدون حفظ أو طباعة أو إكسل */}
      <div className="flex items-center gap-3 pb-3 border-b border-slate-800">
        <div className="hidden sm:block">
          <RiyadhEbdaaLogo size="sm" />
        </div>
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black text-amber-400 bg-amber-500/10 px-2.5 py-0.5 rounded-lg border border-amber-500/25 mb-1">
            <Brain className="w-3.5 h-3.5" />
            <span>التحليل الذكي والتقرير النهائي</span>
          </div>
          <h3 className="text-base sm:text-lg font-black text-white font-['El_Messiri',serif]">
            {title}
          </h3>
          <p className="text-[11px] text-slate-400 font-bold">
            {subtitle ? `${subtitle} • ` : ''}
            العملية: {opModeLabel} • الجداول المشاركة: {participatedTablesLabel} • {reportDate}
          </p>
          <p className="text-[11px] text-amber-300/90 font-bold mt-0.5">
            إشراف المعلم: أ/ أسامة إبراهيم الأبيدي • مدارس رياض الإبداع الأهلية
          </p>
        </div>
      </div>

      {/* مؤشرات الأداء الرئيسية */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-slate-950/80 border border-slate-800 p-3 rounded-2xl">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold mb-1">
            <span>النسبة العامة</span>
            <Target className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <div className="text-2xl font-black font-mono text-amber-400">
            {toHindi(analysis.overallPercentage)}٪
          </div>
          <span className="text-[10px] text-slate-500 font-bold">
            {toHindi(analysis.totalCorrect)} من {toHindi(analysis.totalQuestions)} إجابة
          </span>
        </div>

        <div className="bg-slate-950/80 border border-slate-800 p-3 rounded-2xl">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold mb-1">
            <span>مجتازو الشهادة (&gt;٩٠٪)</span>
            <Award className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <div className="text-2xl font-black font-mono text-emerald-400">
            {toHindi(analysis.qualifiedCount)} / {toHindi(analysis.participants.length)}
          </div>
          <span className="text-[10px] text-slate-500 font-bold">
            بشرط تجاوز نسبة ٩٠٪
          </span>
        </div>

        <div className="bg-slate-950/80 border border-slate-800 p-3 rounded-2xl">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold mb-1">
            <span>متوسط سرعة السؤال</span>
            <Clock className="w-3.5 h-3.5 text-sky-400" />
          </div>
          <div className="text-2xl font-black font-mono text-sky-400">
            {toHindi(analysis.avgTimePerQuestion.toFixed(1))} ث
          </div>
          <span className="text-[10px] text-slate-500 font-bold">
            معدل الاستجابة الذهنية
          </span>
        </div>

        <div className="bg-slate-950/80 border border-slate-800 p-3 rounded-2xl">
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-bold mb-1">
            <span>أقوى جدول مشارك</span>
            <TrendingUp className="w-3.5 h-3.5 text-indigo-400" />
          </div>
          <div className="text-xl font-black font-mono text-indigo-300">
            {analysis.strongestTables[0]
              ? `جدول ${toHindi(analysis.strongestTables[0].table)}`
              : analysis.globalTableStats[0]
              ? `جدول ${toHindi(analysis.globalTableStats[0].table)}`
              : '—'}
          </div>
          <span className="text-[10px] text-slate-500 font-bold">
            {analysis.strongestTables[0]
              ? `بنسبة ${toHindi(analysis.strongestTables[0].percentage)}٪`
              : 'حسب الأسئلة المنجزة'}
          </span>
        </div>
      </div>

      {/* نسبة كل جدول مشارك فيه على مستوى المسابقة */}
      {analysis.globalTableStats.length > 0 && (
        <div className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3.5 sm:p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs sm:text-sm font-black text-white flex items-center gap-1.5">
              <BarChart3 className="w-4 h-4 text-amber-400" />
              <span>نسبة كل جدول في الجداول المشاركة</span>
            </h4>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
            {analysis.globalTableStats.map(t => (
              <div
                key={t.table}
                className="bg-slate-900 border border-slate-800 rounded-xl p-2.5 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-white">
                    جدول {toHindi(t.table)}
                  </span>
                  <span
                    className={`text-xs font-black font-mono px-1.5 py-0.2 rounded-md border ${getPercentageBadgeStyle(
                      t.percentage
                    )}`}
                  >
                    {toHindi(t.percentage)}٪
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full bg-gradient-to-r ${getBarColorClass(t.percentage)}`}
                    style={{ width: `${t.percentage}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                  <span>
                    {toHindi(t.correct)}/{toHindi(t.total)}
                  </span>
                  <span>{toHindi(t.avgTime.toFixed(1))}ث</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* الخلاصة والتوصيات الذكية */}
      {analysis.smartInsights.length > 0 && (
        <div className="bg-gradient-to-l from-indigo-950/60 via-slate-950/90 to-slate-950/90 border border-indigo-500/30 rounded-2xl p-3.5 sm:p-4 space-y-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-indigo-300">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <span>الخلاصة والتوصيات الذكية</span>
          </div>
          <ul className="space-y-1.5 text-xs font-bold text-slate-200">
            {analysis.smartInsights.map((insight, i) => (
              <li key={i} className="flex items-start gap-2 leading-relaxed">
                <span className="text-amber-400 mt-0.5">•</span>
                <span>{insight}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* تقارير الطلاب المباشرة (الجداول المشاركة + نسبتها + المسائل الخاطئة ظاهرة مباشرة) */}
      <div className="space-y-3">
        <h4 className="text-xs sm:text-sm font-black text-white">
          التقرير التفصيلي للمشاركين (الجداول المشاركة، نسبة كل جدول، والمسائل التي أخطأ فيها):
        </h4>
        <div className="space-y-3">
          {analysis.participants.map(p => renderStudentCard(p))}
        </div>
      </div>
    </div>
  );
};
