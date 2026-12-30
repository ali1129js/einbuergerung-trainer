import { useMemo, useState } from "react";
import { Link } from "wouter";
import { QuestionView } from "@/components/QuestionView";
import { fill } from "@/lib/i18n";
import {
  composeReviewSession,
  dueQuestionsForLand,
  formatDueDate,
  loadReviewIncludeNew,
  loadReviewSize,
  nextDueDateForLand,
  REVIEW_SIZES,
  saveReviewIncludeNew,
  saveReviewSize,
  type ReviewSize,
} from "@/lib/schedule";
import { browserKV } from "@/lib/storage";
import type { Question } from "@/schema";
import { useLand } from "@/state/LandContext";
import { useLocale } from "@/state/LocaleContext";
import { useProgress } from "@/state/ProgressContext";

export function Review() {
  const { questions } = useLand();
  const { progress, record } = useProgress();
  const { locale, t } = useLocale();
  const kv = useMemo(() => browserKV(), []);

  const [size, setSizeState] = useState<ReviewSize>(() => loadReviewSize(kv));
  const [includeNew, setIncludeNewState] = useState<boolean>(() => loadReviewIncludeNew(kv));
  const [session, setSession] = useState<Question[] | null>(() => {
    try {
      const raw = window.sessionStorage.getItem("einb-trainer.planned-session-count");
      if (!raw) return null;
      window.sessionStorage.removeItem("einb-trainer.planned-session-count");
      const count = Number.parseInt(raw, 10);
      if (Number.isFinite(count) && count > 0) {
        const picked = composeReviewSession(questions, progress, Date.now(), count, true);
        return picked.length > 0 ? picked : null;
      }
    } catch {
      // ignore storage errors
    }
    return null;
  });
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | undefined>(undefined);
  const [doneCount, setDoneCount] = useState(0);
  const [rightCount, setRightCount] = useState(0);
  const [finished, setFinished] = useState(false);

  const now = Date.now();
  const dueNow = useMemo(() => dueQuestionsForLand(questions, progress, now), [questions, progress, now]);
  const nextDue = useMemo(() => nextDueDateForLand(questions, progress, now), [questions, progress, now]);
  const previewSession = useMemo(
    () => composeReviewSession(questions, progress, now, size, includeNew),
    [questions, progress, now, size, includeNew],
  );

  function setSize(next: ReviewSize) {
    setSizeState(next);
    saveReviewSize(kv, next);
  }

  function setIncludeNew(next: boolean) {
    setIncludeNewState(next);
    saveReviewIncludeNew(kv, next);
  }

  function start() {
    const picked = composeReviewSession(questions, progress, Date.now(), size, includeNew);
    if (picked.length === 0) return;
    setSession(picked);
    setIndex(0);
    setSelected(undefined);
    setDoneCount(0);
    setRightCount(0);
    setFinished(false);
  }

  if (finished) {
    const remaining = dueNow.length;
    return (
      <section className="card stack" data-testid="review-end-screen">
        <span className="eyebrow">{t.reviewEyebrow}</span>
        <h1>{t.reviewDoneTitle}</h1>
        <p>{fill(t.reviewDoneScore, { right: rightCount, done: doneCount })}</p>
        <p className="muted small" data-testid="review-remaining">
          {remaining === 0
            ? t.reviewRemainingNone
            : remaining === 1
              ? t.reviewRemainingOne
              : fill(t.reviewRemainingMany, { count: remaining })}
        </p>
        {nextDue && (
          <p className="muted small" data-testid="review-next-due">
            {fill(t.reviewNextDue, { date: formatDueDate(nextDue, locale) })}
          </p>
        )}
        <div className="row">
          {previewSession.length > 0 && (
            <button type="button" className="btn btn--primary" onClick={start}>
              {t.reviewAnother}
            </button>
          )}
          <Link href="/" className="btn">
            {t.reviewBackHome}
          </Link>
        </div>
      </section>
    );
  }

  if (!session) {
    return (
      <section className="card stack" data-testid="review-setup">
        <span className="eyebrow">{t.reviewEyebrow}</span>
        <h1>{t.reviewTitle}</h1>
        <p className="muted small">{t.reviewIntro}</p>
        <p className="small" data-testid="review-setup-due">
          {dueNow.length === 0
            ? t.homeDueNone
            : dueNow.length === 1
              ? t.homeDueCountOne
              : fill(t.homeDueCountMany, { count: dueNow.length })}
        </p>
        {dueNow.length === 0 && nextDue && (
          <p className="muted small">
            {fill(t.homeDueNext, { date: formatDueDate(nextDue, locale) })}
          </p>
        )}

        <fieldset className="stack" style={{ border: "none", padding: 0, margin: 0, gap: 8 }}>
          <legend className="small" style={{ fontWeight: 600 }}>
            {t.reviewSizeLabel}
          </legend>
          <div className="row" role="group" aria-label={t.reviewSizeLabel}>
            {REVIEW_SIZES.map((n) => (
              <button
                key={n}
                type="button"
                className={`btn${size === n ? " btn--primary" : ""}`}
                aria-pressed={size === n}
                onClick={() => setSize(n)}
              >
                {fill(t.reviewSizeOption, { n })}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="row" style={{ gap: 8, cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={includeNew}
            onChange={(e) => setIncludeNew(e.target.checked)}
          />
          <span className="small">{t.reviewIncludeNew}</span>
        </label>

        {previewSession.length === 0 ? (
          <p className="muted small" data-testid="review-empty">
            {t.reviewEmpty}
          </p>
        ) : null}

        <div className="row">
          <button
            type="button"
            className="btn btn--primary"
            disabled={previewSession.length === 0}
            onClick={start}
          >
            {fill(t.reviewStart, { count: previewSession.length })}
          </button>
          <Link href="/" className="btn">
            {t.reviewBackHome}
          </Link>
        </div>
      </section>
    );
  }

  const q = session[index]!;
  const isLast = index >= session.length - 1;
  const advance = () => {
    if (isLast) {
      setFinished(true);
    } else {
      setIndex(index + 1);
      setSelected(undefined);
    }
  };

  return (
    <div className="stack">
      <div className="row">
        <span className="small muted">
          {fill(t.practiceProgress, { pos: index + 1, total: session.length, right: rightCount, done: doneCount })}
        </span>
        <span className="spacer" />
        <Link href="/" className="btn">
          {t.reviewBackHome}
        </Link>
      </div>
      <QuestionView
        key={q.id}
        q={q}
        label={fill(t.questionOf, { n: index + 1, total: session.length })}
        selected={selected}
        reveal={selected !== undefined}
        onSelect={(i) => {
          if (selected !== undefined) return;
          setSelected(i);
          const ok = i === q.answerIndex;
          setDoneCount((d) => d + 1);
          if (ok) setRightCount((r) => r + 1);
          record(q.id, ok);
        }}
        onNext={selected !== undefined ? advance : undefined}
      />
      {selected !== undefined && (
        <div className="sticky-actions">
          <button type="button" className="btn btn--primary" onClick={advance}>
            {isLast ? t.reviewFinish : t.next}
          </button>
        </div>
      )}
    </div>
  );
}
