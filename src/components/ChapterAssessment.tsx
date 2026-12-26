import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  GraduationCap,
  RotateCcw,
  Target,
  XCircle,
  FlaskConical,
  BookMarked,
} from 'lucide-react';
import type { ChapterAcademicExtras, ChapterId, UniversityBookLocaleData } from '../data/universityBookData';

interface ChapterObjectivesProps {
  extras: ChapterAcademicExtras;
  labels: UniversityBookLocaleData['labels'];
  isFa: boolean;
}

export function ChapterAcademicHeader({ extras, labels, isFa }: ChapterObjectivesProps) {
  return (
    <div className="space-y-4 mt-4">
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#C89B3C]/15 border border-[#C89B3C]/40 text-[#8A6619] font-semibold">
          <GraduationCap className="w-3.5 h-3.5" />
          {extras.yearSem}
        </span>
        {extras.keyTerms.map((term) => (
          <span
            key={term}
            className="px-2 py-0.5 rounded bg-[#F3F5F4] border border-[#E5E9E8] text-[#617372]"
          >
            {term}
          </span>
        ))}
      </div>

      {/* Learning Objectives */}
      <div className="rounded-lg border border-[#143A39]/25 bg-[#F6F7F6] p-4 break-inside-avoid">
        <h4 className="flex items-center gap-1.5 text-xs font-bold text-[#133432] mb-2">
          <Target className="w-3.5 h-3.5 text-[#143A39]" />
          {labels.objectivesTitle}
        </h4>
        <ul className="space-y-1.5 text-xs text-[#617372] list-disc ps-5 leading-relaxed">
          {extras.objectives.map((obj, idx) => (
            <li key={idx}>{obj}</li>
          ))}
        </ul>
      </div>

      {/* Theory / Equations Box */}
      <div className="rounded-lg border border-[#E5E9E8] bg-white p-4 break-inside-avoid">
        <h4 className="flex items-center gap-1.5 text-xs font-bold text-[#142F2E] mb-1.5">
          <BookMarked className="w-3.5 h-3.5 text-[#C89B3C]" />
          {labels.theoryTitle}: {extras.theoryBox.title}
        </h4>
        {extras.theoryBox.formula && (
          <div
            dir="ltr"
            style={{ direction: 'ltr' }}
            className="my-2 px-3 py-2 rounded bg-[#F6F7F6] border border-[#E5E9E8] font-mono text-xs text-[#133432] font-semibold overflow-x-auto text-center"
          >
            {extras.theoryBox.formula}
          </div>
        )}
        <p className={`text-xs text-[#617372] ${isFa ? 'leading-[1.9]' : 'leading-relaxed'}`}>
          {extras.theoryBox.body}
        </p>
      </div>
    </div>
  );
}

interface ChapterAssessmentProps {
  chapterId: ChapterId;
  extras: ChapterAcademicExtras;
  labels: UniversityBookLocaleData['labels'];
  answers: Record<string, number>;
  onSelectAnswer: (questionId: string, optionIndex: number) => void;
  onResetChapter: (chapterId: ChapterId) => void;
  isFa: boolean;
}

export function ChapterAssessment({
  chapterId,
  extras,
  labels,
  answers,
  onSelectAnswer,
  onResetChapter,
  isFa,
}: ChapterAssessmentProps) {
  const [openEssays, setOpenEssays] = useState<Record<string, boolean>>({});
  const [showPractical, setShowPractical] = useState(false);

  const answeredCount = extras.mcqs.filter((q) => answers[q.id] !== undefined).length;
  const correctCount = extras.mcqs.filter((q) => answers[q.id] === q.correctIndex).length;

  return (
    <div
      className="mt-8 rounded-xl border border-[#E5E9E8] bg-white overflow-hidden break-inside-avoid-page shadow-[0_1px_3px_rgba(19,52,50,0.05),0_6px_18px_rgba(19,52,50,0.03)]"
      data-testid={`assessment-${chapterId}`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-[#133432] text-white">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-[#C89B3C]" />
          <h3 className="text-sm font-bold">{labels.assessmentTitle}</h3>
        </div>
        <div className="flex items-center gap-2 text-xs print:hidden">
          <span className="px-2 py-0.5 rounded bg-[#19403E] border border-white/15 font-mono ltr-nums text-[#CFE1DF]">
            {labels.scoreLabel}: {correctCount} / {extras.mcqs.length}
          </span>
          {answeredCount > 0 && (
            <button
              type="button"
              onClick={() => onResetChapter(chapterId)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#19403E] hover:bg-[#1B4543] text-[#CFE1DF] border border-white/15 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              {labels.resetChapter}
            </button>
          )}
        </div>
      </div>

      <div className="p-4 space-y-6">
        {/* A) Interactive MCQs */}
        <div>
          <h4 className="text-xs font-bold text-[#142F2E] mb-3 border-b border-[#E5E9E8] pb-1">
            {labels.mcqHeading}
          </h4>
          <div className="space-y-4">
            {extras.mcqs.map((q, qi) => {
              const selected = answers[q.id];
              const isAnswered = selected !== undefined;
              const isCorrect = selected === q.correctIndex;
              return (
                <div
                  key={q.id}
                  className="rounded-lg border border-[#E5E9E8] bg-[#F6F7F6] p-3 break-inside-avoid"
                >
                  <p className={`text-xs font-semibold text-[#142F2E] mb-2 ${isFa ? 'leading-[1.85]' : 'leading-relaxed'}`}>
                    <span className="font-mono text-[#143A39] me-1.5">{qi + 1}.</span>
                    {q.question}
                  </p>
                  <div className="grid sm:grid-cols-2 gap-1.5">
                    {q.options.map((opt, oi) => {
                      const picked = selected === oi;
                      const isRightOpt = oi === q.correctIndex;
                      let cls =
                        'border-[#E5E9E8] bg-white text-[#617372] hover:border-[#143A39]/50 hover:bg-[#F3F5F4]';
                      if (isAnswered) {
                        if (isRightOpt) cls = 'border-[#2E7D5B] bg-[#2E7D5B]/10 text-[#1E563E] font-semibold';
                        else if (picked && !isRightOpt) cls = 'border-[#9E3F33] bg-[#9E3F33]/10 text-[#7D3127]';
                        else cls = 'border-[#E5E9E8] bg-white text-[#809190]';
                      }
                      const letter = ['A', 'B', 'C', 'D'][oi];
                      return (
                        <button
                          key={oi}
                          type="button"
                          onClick={() => onSelectAnswer(q.id, oi)}
                          className={`flex items-start gap-2 text-start px-2.5 py-2 rounded border text-xs transition-colors cursor-pointer ${cls}`}
                        >
                          <span className="font-mono font-bold text-[10px] mt-0.5 shrink-0">{letter})</span>
                          <span>{opt}</span>
                        </button>
                      );
                    })}
                  </div>
                  {isAnswered && (
                    <div
                      className={`mt-2 flex items-start gap-1.5 rounded px-2.5 py-1.5 text-[11px] border ${
                        isCorrect
                          ? 'bg-[#2E7D5B]/10 border-[#2E7D5B]/30 text-[#1E563E]'
                          : 'bg-[#C89B3C]/10 border-[#C89B3C]/35 text-[#8A6619]'
                      }`}
                    >
                      {isCorrect ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#2E7D5B] shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-[#9E3F33] shrink-0 mt-0.5" />
                      )}
                      <span>
                        <strong>{isCorrect ? labels.correct : labels.incorrect}</strong> {q.explanation}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* B) Essay / Analytical Questions */}
        <div>
          <h4 className="text-xs font-bold text-[#142F2E] mb-3 border-b border-[#E5E9E8] pb-1">
            {labels.essayHeading}
          </h4>
          <div className="space-y-3">
            {extras.essays.map((eq, ei) => {
              const isOpen = !!openEssays[eq.id];
              return (
                <div key={eq.id} className="rounded-lg border border-[#E5E9E8] bg-white p-3 break-inside-avoid">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className={`text-xs font-semibold text-[#142F2E] flex-1 ${isFa ? 'leading-[1.85]' : 'leading-relaxed'}`}>
                      <span className="font-mono text-[#143A39] me-1.5">E{ei + 1}.</span>
                      {eq.prompt}
                    </p>
                    <button
                      type="button"
                      onClick={() => setOpenEssays((prev) => ({ ...prev, [eq.id]: !prev[eq.id] }))}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-[#F3F5F4] text-[#133432] border border-[#E5E9E8] hover:bg-[#143A39]/10 shrink-0 cursor-pointer print:hidden"
                    >
                      {isOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      {isOpen ? labels.hideAnswer : labels.showAnswer}
                    </button>
                  </div>
                  <div className={`${isOpen ? 'block' : 'hidden print:block'} mt-2 pt-2 border-t border-[#E5E9E8] text-[11px] text-[#617372] leading-relaxed`}>
                    <strong className="text-[#133432]">{isFa ? 'معیار تصحیح / کلید پاسخ: ' : 'Model Answer Rubric: '}</strong>
                    {eq.rubric}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* C) Quantitative / Practical Problem */}
        <div>
          <h4 className="text-xs font-bold text-[#142F2E] mb-3 border-b border-[#E5E9E8] pb-1">
            {labels.practicalHeading}
          </h4>
          <div className="rounded-lg border border-[#C89B3C]/40 bg-[#C89B3C]/8 p-3 break-inside-avoid">
            <div className="flex flex-wrap items-start justify-between gap-2 mb-1.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#142F2E]">
                <FlaskConical className="w-3.5 h-3.5 text-[#C89B3C]" />
                {extras.practical.title}
              </div>
              <button
                type="button"
                onClick={() => setShowPractical((p) => !p)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-[#C89B3C]/20 text-[#8A6619] border border-[#C89B3C]/45 hover:bg-[#C89B3C]/30 cursor-pointer print:hidden"
              >
                {showPractical ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                {showPractical ? labels.hideAnswer : labels.showAnswer}
              </button>
            </div>
            <p className={`text-xs text-[#142F2E] ${isFa ? 'leading-[1.9]' : 'leading-relaxed'}`}>
              {extras.practical.statement}
            </p>
            <div className={`${showPractical ? 'block' : 'hidden print:block'} mt-2 pt-2 border-t border-[#C89B3C]/30 text-xs text-[#142F2E] leading-relaxed bg-white rounded p-2.5`}>
              <strong className="text-[#8A6619]">{isFa ? 'راه‌حل تشریحی: ' : 'Worked Solution: '}</strong>
              {extras.practical.solution}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
