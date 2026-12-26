import { useEffect, useMemo, useState } from 'react';
import { Award, CheckCircle2, Clock, Flag, Pause, Play, RotateCcw, X, XCircle } from 'lucide-react';
import type { ChapterId, UniversityBookLocaleData } from '../data/universityBookData';

const BEST_EXAM_KEY = 'badakhshan_timed_exam_best_v1';
const EXAM_DURATION_SEC = 20 * 60; // 20 minutes for 30 university MCQs

interface TimedExamViewProps {
  uni: UniversityBookLocaleData;
  isFa: boolean;
  onExit: () => void;
}

const CHAPTER_IDS: ChapterId[] = ['ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'ch6', 'ch7', 'ch8', 'ch9', 'ch10'];

function formatCountdown(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function TimedExamView({ uni, isFa, onExit }: TimedExamViewProps) {
  const questions = useMemo(
    () =>
      CHAPTER_IDS.flatMap((cid, cIdx) =>
        uni.chapters[cid].mcqs.map((q) => ({
          ...q,
          chapterId: cid,
          chapterNum: cIdx + 1,
        }))
      ),
    [uni]
  );

  const [started, setStarted] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [timeLeft, setTimeLeft] = useState(EXAM_DURATION_SEC);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [bestScore, setBestScore] = useState<number | null>(() => {
    try {
      const raw = localStorage.getItem(BEST_EXAM_KEY);
      return raw !== null ? Number(raw) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (!started || submitted || paused) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setSubmitted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [started, submitted, paused]);

  const totalScore = useMemo(
    () => questions.filter((q) => answers[q.id] === q.correctIndex).length,
    [questions, answers]
  );

  useEffect(() => {
    if (!submitted) return;
    setBestScore((prev) => {
      const next = prev === null ? totalScore : Math.max(prev, totalScore);
      try {
        localStorage.setItem(BEST_EXAM_KEY, String(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  }, [submitted, totalScore]);

  const handleRestart = () => {
    setAnswers({});
    setFlagged({});
    setCurrentIdx(0);
    setTimeLeft(EXAM_DURATION_SEC);
    setPaused(false);
    setSubmitted(false);
    setStarted(true);
  };

  if (!started) {
    return (
      <div className="mx-auto max-w-2xl p-6 sm:p-10 space-y-6">
        <div className="rounded-xl border border-[#E5E9E8] bg-white p-6 space-y-4 shadow-[0_1px_3px_rgba(19,52,50,0.05),0_6px_18px_rgba(19,52,50,0.03)]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#133432]">
              <Clock className="h-5 w-5 text-[#143A39]" />
              <h2 className="text-lg font-bold text-[#142F2E]">
                {isFa ? 'آزمون زمان‌دار جامع چهار ساله (۳۰ سوال)' : 'Timed 4-Year Comprehensive Final Exam (30 Questions)'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onExit}
              className="rounded-md border border-[#E5E9E8] bg-[#F3F5F4] px-2.5 py-1 text-xs font-medium text-[#617372] hover:bg-[#E5E9E8] cursor-pointer"
            >
              {isFa ? 'بازگشت به کتاب' : 'Back to Book'}
            </button>
          </div>

          <p className="text-sm text-[#617372] leading-relaxed">
            {isFa
              ? 'این آزمون از هر ۱۰ فصل کتاب (از نقشه‌برداری و دگرگونی تا پگماتیت‌های لغمان و معادن USGS) ۳ سوال چهارگزینه‌ای در ۲۰ دقیقه می‌پرسد. در پایان، کارنامهٔ تفکیک‌شدهٔ هر فصل و پاسخ تشریحی نمایش داده می‌شود.'
              : 'Covers 3 MCQs from each of the 10 chapters in 20 minutes. Upon submission you receive a chapter-by-chapter score breakdown and full explanations.'}
          </p>

          <div className="grid grid-cols-3 gap-3 pt-1">
            <div className="rounded-lg border border-[#E5E9E8] bg-[#F6F7F6] p-3 text-center">
              <div className="font-mono ltr-nums text-lg font-bold text-[#142F2E]">{questions.length}</div>
              <div className="text-[11px] text-[#809190]">{isFa ? 'سوال' : 'Questions'}</div>
            </div>
            <div className="rounded-lg border border-[#E5E9E8] bg-[#F6F7F6] p-3 text-center">
              <div className="font-mono ltr-nums text-lg font-bold text-[#142F2E]">20:00</div>
              <div className="text-[11px] text-[#809190]">{isFa ? 'مدت زمان' : 'Duration'}</div>
            </div>
            <div className="rounded-lg border border-[#E5E9E8] bg-[#F6F7F6] p-3 text-center">
              <div className="font-mono ltr-nums text-lg font-bold text-[#2E7D5B]">
                {bestScore !== null ? `${bestScore}/${questions.length}` : '—'}
              </div>
              <div className="text-[11px] text-[#809190]">{isFa ? 'بهترین نمره' : 'Best Score'}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setStarted(true)}
            className="w-full rounded-lg bg-[#143A39] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F2D2C] cursor-pointer transition-colors"
          >
            {isFa ? 'شروع آزمون ۲۰ دقیقه‌ای' : 'Start 20-Minute Exam'}
          </button>
        </div>
      </div>
    );
  }

  if (submitted) {
    const pct = Math.round((totalScore / questions.length) * 100);
    return (
      <div className="mx-auto max-w-3xl p-6 space-y-6">
        <div className="rounded-xl border border-[#E5E9E8] bg-white p-6 space-y-4 shadow-[0_1px_3px_rgba(19,52,50,0.05),0_6px_18px_rgba(19,52,50,0.03)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Award className={`h-7 w-7 ${pct >= 70 ? 'text-[#2E7D5B]' : 'text-[#C89B3C]'}`} />
              <div>
                <h2 className="text-lg font-bold text-[#142F2E]">
                  {isFa ? 'نتیجهٔ آزمون جامع' : 'Exam Results'}
                </h2>
                <p className="text-xs text-[#617372]">
                  {isFa
                    ? `نمره شما: ${totalScore} از ${questions.length} (${pct}%)`
                    : `Final Score: ${totalScore} / ${questions.length} (${pct}%)`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRestart}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E9E8] bg-[#F3F5F4] px-3 py-1.5 text-xs font-medium text-[#142F2E] hover:bg-[#E5E9E8] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {isFa ? 'آزمون مجدد' : 'Retake'}
              </button>
              <button
                type="button"
                onClick={onExit}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#133432] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#1B4543] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                {isFa ? 'بازگشت به کتاب' : 'Back to Book'}
              </button>
            </div>
          </div>

          {/* Chapter Breakdown */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2">
            {CHAPTER_IDS.map((cid, idx) => {
              const chQs = questions.filter((q) => q.chapterId === cid);
              const chOk = chQs.filter((q) => answers[q.id] === q.correctIndex).length;
              return (
                <div key={cid} className="rounded-lg border border-[#E5E9E8] bg-[#F6F7F6] p-2.5 text-center">
                  <div className="text-[11px] font-semibold text-[#617372]">
                    {isFa ? `فصل ${idx + 1}` : `Ch. ${idx + 1}`}
                  </div>
                  <div className={`font-mono ltr-nums text-sm font-bold mt-0.5 ${chOk === chQs.length ? 'text-[#2E7D5B]' : chOk >= 2 ? 'text-[#143A39]' : 'text-[#9E3F33]'}`}>
                    {chOk}/{chQs.length}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Review list */}
        <div className="space-y-3">
          {questions.map((q, idx) => {
            const picked = answers[q.id];
            const isCorrect = picked === q.correctIndex;
            return (
              <div
                key={q.id}
                className={`rounded-lg border p-3.5 space-y-1.5 ${
                  isCorrect ? 'border-[#2E7D5B]/35 bg-[#2E7D5B]/8' : 'border-[#9E3F33]/35 bg-[#9E3F33]/8'
                }`}
              >
                <div className="flex items-start gap-2 text-xs font-semibold text-[#142F2E]">
                  {isCorrect ? (
                    <CheckCircle2 className="h-4 w-4 text-[#2E7D5B] shrink-0 mt-0.5" />
                  ) : (
                    <XCircle className="h-4 w-4 text-[#9E3F33] shrink-0 mt-0.5" />
                  )}
                  <span>
                    <span className="font-mono ltr-nums text-[#809190] me-1.5">#{idx + 1} (Ch.{q.chapterNum})</span>
                    {q.question}
                  </span>
                </div>
                <div className="text-[11.5px] text-[#617372] ps-6 space-y-0.5">
                  <div>
                    <span className="font-semibold text-[#2E7D5B]">{isFa ? 'پاسخ درست: ' : 'Correct: '}</span>
                    {q.options[q.correctIndex]}
                  </div>
                  {!isCorrect && picked !== undefined ? (
                    <div className="text-[#9E3F33]">
                      {isFa ? 'انتخاب شما: ' : 'Your pick: '}
                      {q.options[picked]}
                    </div>
                  ) : null}
                  <p className="text-[#617372] leading-relaxed pt-0.5">{q.explanation}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const q = questions[currentIdx];
  const answeredCount = Object.keys(answers).length;
  const isUrgent = timeLeft < 180;

  return (
    <div className="mx-auto max-w-3xl p-4 sm:p-6 space-y-5">
      {/* Top Timer Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E5E9E8] bg-white px-4 py-2.5 shadow-[0_1px_2px_rgba(19,52,50,0.04)]">
        <div className="flex items-center gap-3">
          <span className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-mono ltr-nums text-sm font-bold ${isUrgent ? 'bg-[#9E3F33]/12 text-[#9E3F33] border border-[#9E3F33]/30' : 'bg-[#133432] text-white'}`}>
            <Clock className="h-3.5 w-3.5" />
            {formatCountdown(timeLeft)}
          </span>
          <button
            type="button"
            onClick={() => setPaused((v) => !v)}
            className="inline-flex items-center gap-1 rounded border border-[#E5E9E8] bg-[#F3F5F4] px-2 py-1 text-xs font-medium text-[#142F2E] hover:bg-[#E5E9E8] cursor-pointer"
          >
            {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
            {paused ? (isFa ? 'ادامه' : 'Resume') : isFa ? 'توقف' : 'Pause'}
          </button>
          <span className="text-xs text-[#617372] font-mono ltr-nums">
            {answeredCount}/{questions.length}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubmitted(true)}
            className="rounded-md bg-[#2E7D5B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#236347] cursor-pointer"
          >
            {isFa ? 'تحویل و نمره‌دهی' : 'Submit Exam'}
          </button>
          <button
            type="button"
            onClick={onExit}
            className="rounded-md border border-[#E5E9E8] bg-[#F3F5F4] px-2.5 py-1.5 text-xs font-medium text-[#617372] hover:bg-[#E5E9E8] cursor-pointer"
          >
            {isFa ? 'خروج' : 'Exit'}
          </button>
        </div>
      </div>

      {/* Question Navigator Grid */}
      <div className="flex flex-wrap gap-1.5">
        {questions.map((item, idx) => {
          const isCur = idx === currentIdx;
          const isAns = answers[item.id] !== undefined;
          const isFlg = Boolean(flagged[item.id]);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setCurrentIdx(idx)}
              className={`relative h-7 w-7 rounded text-[11px] font-mono ltr-nums font-semibold border cursor-pointer transition-colors ${
                isCur
                  ? 'border-[#143A39] bg-[#143A39] text-white'
                  : isFlg
                    ? 'border-[#C89B3C] bg-[#C89B3C]/20 text-[#8A6619]'
                    : isAns
                      ? 'border-[#2E7D5B]/45 bg-[#2E7D5B]/12 text-[#2E7D5B]'
                      : 'border-[#E5E9E8] bg-white text-[#617372] hover:bg-[#F3F5F4]'
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {/* Current Question Card */}
      <div className="rounded-xl border border-[#E5E9E8] bg-white p-5 space-y-4 shadow-[0_1px_3px_rgba(19,52,50,0.05),0_6px_18px_rgba(19,52,50,0.03)]">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-[#143A39]">
              {isFa ? `سوال ${currentIdx + 1} از ${questions.length} · فصل ${q.chapterNum}` : `Question ${currentIdx + 1} of ${questions.length} · Chapter ${q.chapterNum}`}
            </span>
            <h3 className={`text-sm sm:text-base font-bold text-[#142F2E] ${isFa ? 'leading-[1.8]' : 'leading-snug'}`}>
              {q.question}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setFlagged((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] font-medium shrink-0 cursor-pointer ${
              flagged[q.id]
                ? 'border-[#C89B3C] bg-[#C89B3C]/20 text-[#8A6619]'
                : 'border-[#E5E9E8] bg-white text-[#617372] hover:bg-[#F3F5F4]'
            }`}
          >
            <Flag className="h-3 w-3" />
            <span>{isFa ? 'نشانه' : 'Flag'}</span>
          </button>
        </div>

        <div className="grid gap-2">
          {q.options.map((opt, oIdx) => {
            const picked = answers[q.id] === oIdx;
            return (
              <button
                key={oIdx}
                type="button"
                onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-start text-xs sm:text-sm cursor-pointer transition-colors ${
                  picked
                    ? 'border-[#143A39] bg-[#143A39]/8 text-[#133432] font-semibold'
                    : 'border-[#E5E9E8] bg-white text-[#142F2E] hover:bg-[#F3F5F4]'
                }`}
              >
                <span className="font-mono ltr-nums font-bold text-[#143A39] shrink-0">
                  {['A', 'B', 'C', 'D'][oIdx]})
                </span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-[#E5E9E8]">
          <button
            type="button"
            disabled={currentIdx === 0}
            onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            className="rounded-md border border-[#E5E9E8] bg-white px-3.5 py-1.5 text-xs font-medium text-[#617372] hover:bg-[#F3F5F4] disabled:opacity-40 cursor-pointer"
          >
            {isFa ? 'سوال قبلی' : 'Previous'}
          </button>
          <button
            type="button"
            disabled={currentIdx === questions.length - 1}
            onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
            className="rounded-md bg-[#143A39] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#0F2D2C] disabled:opacity-40 cursor-pointer"
          >
            {isFa ? 'سوال بعدی' : 'Next'}
          </button>
        </div>
      </div>
    </div>
  );
}
