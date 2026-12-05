"use client";

import * as React from "react";
import { CheckCircle2, XCircle, RotateCcw, HelpCircle } from "lucide-react";
import type { QuizQuestion } from "@/content/schemas/lesson";
import { tBi } from "@/lib/i18n";
import { useLocale } from "@/stores/localeStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { shuffleOptionsDeterministically } from "@/lib/shuffleOptions";
import { cn } from "@/lib/utils";

export interface InteractiveQuizCardProps {
  readonly questions: ReadonlyArray<QuizQuestion>;
  readonly selectedAnswers: Readonly<Record<string, string>>;
  readonly submittedScore: number | null;
  readonly seedPrefix?: string;
  readonly onSelectAnswer: (questionId: string, optionId: string) => void;
  readonly onSubmitQuiz: (score: number, total: number) => void;
}

export function InteractiveQuizCard({
  questions,
  selectedAnswers,
  submittedScore,
  seedPrefix = "quiz",
  onSelectAnswer,
  onSubmitQuiz,
}: InteractiveQuizCardProps): React.JSX.Element {
  const locale = useLocale();
  const [showExplanations, setShowExplanations] = React.useState<boolean>(
    submittedScore !== null,
  );

  const allAnswered = questions.every((q) => Boolean(selectedAnswers[q.id]));

  const currentComputedScore = React.useMemo(
    () =>
      questions.reduce(
        (acc, q) => (selectedAnswers[q.id] === q.correctOptionId ? acc + 1 : acc),
        0,
      ),
    [questions, selectedAnswers],
  );

  const handleSubmit = (): void => {
    setShowExplanations(true);
    onSubmitQuiz(currentComputedScore, questions.length);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-surface-elevated/40 px-3 py-2">
        <div className="flex items-center gap-2 text-xs">
          <HelpCircle className="h-4 w-4 text-accent" aria-hidden="true" />
          <span className="font-semibold text-foreground">
            {tBi(
              locale,
              `Kiểm tra kiến thức (${questions.length} câu hỏi)`,
              `Knowledge Check (${questions.length} Questions)`,
            )}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {submittedScore !== null && (
            <Badge
              variant={
                submittedScore >= Math.ceil(questions.length * 0.6) ? "success" : "warning"
              }
            >
              {tBi(
                locale,
                `Điểm cao nhất: ${submittedScore} / ${questions.length}`,
                `Best Score: ${submittedScore} / ${questions.length}`,
              )}
            </Badge>
          )}
          <Button
            type="button"
            size="sm"
            variant="default"
            disabled={!allAnswered}
            onClick={handleSubmit}
            className="h-7 px-3 text-xs"
          >
            {showExplanations
              ? tBi(locale, "Chấm lại đáp án", "Re-Score Answers")
              : tBi(locale, "Kiểm tra tất cả đáp án", "Check All Answers")}
          </Button>
          {showExplanations && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setShowExplanations(false)}
              className="h-7 gap-1 px-2 text-xs"
            >
              <RotateCcw className="h-3 w-3" />
              {tBi(locale, "Ẩn đáp án", "Hide Key")}
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-3">
        {questions.map((q, qIdx) => {
          const chosen = selectedAnswers[q.id];
          const isCorrect = chosen === q.correctOptionId;

          return (
            <div
              key={q.id}
              className="rounded-md border border-border bg-surface p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-medium text-foreground leading-relaxed">
                  <span className="font-mono-tabular text-accent mr-1.5">
                    {tBi(locale, `Câu ${qIdx + 1}.`, `Q${qIdx + 1}.`)}
                  </span>
                  {q.question}
                </div>
                <Badge variant="muted" className="shrink-0 text-[10px]">
                  {q.conceptTag}
                </Badge>
              </div>

              <div className="space-y-1.5" role="radiogroup" aria-label={q.question}>
                {shuffleOptionsDeterministically(q.options, `${seedPrefix}:${q.id}`).map((opt) => {
                  const selected = chosen === opt.id;
                  const optionIsCorrect = opt.id === q.correctOptionId;

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => onSelectAnswer(q.id, opt.id)}
                      className={cn(
                        "w-full text-left rounded border px-3 py-2 text-xs transition-colors flex items-start justify-between gap-2",
                        selected && !showExplanations && "border-accent bg-accent-muted/30",
                        !selected && !showExplanations && "border-border bg-background hover:bg-surface-elevated",
                        showExplanations && optionIsCorrect && "border-success/60 bg-success-muted/15",
                        showExplanations && selected && !optionIsCorrect && "border-danger/60 bg-danger-muted/15",
                        showExplanations && !selected && !optionIsCorrect && "border-border bg-background opacity-80",
                      )}
                    >
                      <span className="text-foreground">{opt.text}</span>
                      {showExplanations && optionIsCorrect && (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-success mt-0.5" />
                      )}
                      {showExplanations && selected && !optionIsCorrect && (
                        <XCircle className="h-3.5 w-3.5 shrink-0 text-danger mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>

              {showExplanations && (
                <div
                  className={cn(
                    "rounded border p-2.5 text-xs space-y-1",
                    isCorrect
                      ? "border-success/30 bg-success-muted/10"
                      : "border-warning/30 bg-warning-muted/10",
                  )}
                >
                  <div className="font-semibold text-foreground">
                    {isCorrect
                      ? tBi(locale, "Chính xác!", "Correct!")
                      : tBi(locale, "Giải thích:", "Explanation:")}
                  </div>
                  <p className="text-muted-foreground leading-relaxed">{q.explanation}</p>
                  {chosen && !isCorrect && (
                    <p className="text-[11px] text-warning leading-relaxed">
                      {tBi(locale, "Vì sao đáp án này sai:", "Why selected option falls short:")}{" "}
                      {q.options.find((o) => o.id === chosen)?.whyWrong ??
                        tBi(
                          locale,
                          "Xem lại cơ chế được mô tả ở trên.",
                          "Review the mechanism described above.",
                        )}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
