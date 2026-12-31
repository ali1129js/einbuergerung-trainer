import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { TopicBar } from "@/components/AppShell";
import { QuestionView } from "@/components/QuestionView";
import { ShortcutsDialog } from "@/components/ShortcutsDialog";
import { fill, practiceSetTitle, type UIStrings } from "@/lib/i18n";
import { isMastered, isWeak, type Progress } from "@/lib/progress";
import { PRACTICE_SETS, practiceSet } from "@/lib/practice";
import {
  clearPracticeSession,
  loadPracticeSession,
  savePracticeSession,
  type SavedPracticeSession,
} from "@/lib/practiceSession";
import type { Land } from "@/schema";
import { readQuestionParamFromLocation, syncQuestionParam } from "@/lib/questionUrl";
import { BY_ID, questionsForLand } from "@/lib/questions";
import { useLand } from "@/state/LandContext";
import { shuffle } from "@/lib/random";
import type { Topic } from "@/schema";
import { TOPICS } from "@/schema";
import { useLocale } from "@/state/LocaleContext";
import { useProgress } from "@/state/ProgressContext";

function sessionTitle(setKey: string, t: UIStrings): string {
  const set = practiceSet(setKey);
  if (!set) return setKey;
  return set.key === "brandenburg" || set.key === "berlin"
    ? practiceSetTitle(set.key, t, set.title).replace(
        /Brandenburg|Berlin/,
        set.key === "berlin" ? "Berlin" : "Brandenburg",
      )
    : practiceSetTitle(set.key, t, set.title);
}

function sessionProgress(s: SavedPracticeSession, t: UIStrings): string {
  const done = Object.keys(s.answers).length;
  const right = Object.entries(s.answers).filter(([k, v]) => BY_ID.get(k)?.answerIndex === v).length;
  return fill(t.practiceProgress, { pos: s.position + 1, total: s.order.length, right, done });
}

export function ResumePractice() {
  const { land } = useLand();
  return <LandResumePractice key={land} land={land} />;
}

function LandResumePractice({ land }: { land: Land }) {
  const { t } = useLocale();
  const { progress } = useProgress();
  const [revision, refresh] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const onStorage = () => refresh((n) => n + 1);
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  const saved = useMemo(() => loadPracticeSession(land), [land, progress, revision]);
  const [ended, setEnded] = useState(false);
  if (failed) return <p className="note" role="status">{t.practiceSaveFailed}</p>;
  if (!saved || ended) return null;
  return (
    <section className="card row" data-testid="resume-practice" aria-label={t.practiceResume}>
      <div className="stack" style={{ gap: 4 }}>
        <h2>{t.practiceResume}</h2>
        <p>{sessionTitle(saved.setKey, t)}</p>
        <p className="muted small">{sessionProgress(saved, t)}</p>
      </div>
      <span className="spacer" />
      <Link href={`/practice/${saved.setKey}`} className="btn btn--primary">
        {t.practiceResume}
      </Link>
      <button
        type="button"
        className="btn"
        onClick={() => {
          if (clearPracticeSession(land)) setEnded(true);
          else setFailed(true);
        }}
      >
        {t.practiceEnd}
      </button>
    </section>
  );
}

export function PracticeIndex() {
  const { land, questions: QUESTIONS, topicLabels: TOPIC_LABEL } = useLand();
  const { progress, record } = useProgress();
  const { locale, t } = useLocale();
  // Direct links can open a question of either Land.
  const byId = BY_ID;
  const allIds = useMemo(() => new Set(BY_ID.keys()), []);
  const [linkedId, setLinkedId] = useState<string | null>(() =>
    readQuestionParamFromLocation(allIds),
  );
  const [linkedSelected, setLinkedSelected] = useState<number | undefined>(undefined);

  const linkedQuestion = linkedId ? byId.get(linkedId) : undefined;
  if (linkedQuestion) {
    return (
      <>
        <div className="row">
          <button
            type="button"
            className="btn"
            onClick={() => {
              syncQuestionParam(null);
              setLinkedId(null);
              setLinkedSelected(undefined);
            }}
          >
            ← {t.backToTopics}
          </button>
        </div>
        <QuestionView
          key={linkedQuestion.id}
          q={linkedQuestion}
          label={t.practiceTitle}
          selected={linkedSelected}
          reveal={linkedSelected !== undefined}
          onSelect={(i) => {
            setLinkedSelected(i);
            record(linkedQuestion.id, i === linkedQuestion.answerIndex);
          }}
        />
      </>
    );
  }

  return (
    <>
      <div className="stack" style={{ gap: 4 }}>
        <span className="eyebrow">{t.practiceEyebrow}</span>
        <h1>{t.practiceTitle}</h1>
        <p className="muted small">{t.practiceIntro}</p>
      </div>
      <ResumePractice />
      <div className="grid">
        {PRACTICE_SETS.filter((s) => s.key !== (land === "Berlin" ? "brandenburg" : "berlin")).map((s) => {
          const qs = QUESTIONS.filter(s.filter);
          const seen = qs.filter((q) => progress.entries[q.id]).length;
          const mastered = qs.filter((q) => isMastered(progress.entries[q.id])).length;
          const weak = qs.filter((q) => isWeak(progress.entries[q.id])).length;
          const isTopic = (TOPICS as readonly string[]).includes(s.title);
          const title = practiceSetTitle(s.key, t, s.title);
          return (
            <Link key={s.key} href={`/practice/${s.key}`} className="card list-card">
              <div className="row" style={{ gap: 6 }}>
                <h2 lang={isTopic ? "de" : undefined}>{title}</h2>
                <span className="spacer" />
                <span className="badge">{qs.length}</span>
              </div>
              {isTopic && locale === "en" && <span className="muted small">{TOPIC_LABEL[s.title as Topic]}</span>}
              <TopicBar
                total={qs.length}
                seen={seen}
                mastered={mastered}
                weak={weak}
                label={fill(t.topicBarLabel, { mastered, total: qs.length })}
              />
              <span className="muted small">
                {fill(t.practiceStats, { mastered, seen })}
                {weak ? fill(t.practiceStatsWeak, { weak }) : ""}
              </span>
            </Link>
          );
        })}
      </div>
    </>
  );
}

type StartState =
  | { kind: "conflict"; saved: SavedPracticeSession }
  | { kind: "start"; saved: SavedPracticeSession | null };

function initialQuestions(land: Land, setKey: string, progress: Progress): SavedPracticeSession {
  const set = practiceSet(setKey);
  // Order is fixed when the session starts: unseen first, then weak, then the rest; random within each group.
  let order: string[] = [];
  if (set) {
    const QUESTIONS =
      setKey === "brandenburg"
        ? questionsForLand("Brandenburg")
        : setKey === "berlin"
          ? questionsForLand("Berlin")
          : questionsForLand(land);
    const qs = shuffle(QUESTIONS.filter(set.filter));
    const rank = (id: string) => {
      const e = progress.entries[id];
      return !e ? 0 : isWeak(e) ? 1 : isMastered(e) ? 3 : 2;
    };
    order = qs.map((q) => q.id).sort((a, b) => rank(a) - rank(b));
  }
  const linked = readQuestionParamFromLocation(new Set(order));
  const idx = linked ? order.indexOf(linked) : -1;
  return { version: 1, setKey, order, position: idx >= 0 ? idx : 0, answers: {} };
}

export function PracticeSession({ setKey }: { setKey: string }) {
  const { land } = useLand();
  return <PracticeGate key={`${land}:${setKey}`} land={land} setKey={setKey} />;
}

function PracticeGate({ land, setKey }: { land: Land; setKey: string }) {
  const { t } = useLocale();
  const [, navigate] = useLocation();
  const [start, setStart] = useState<StartState>(() => {
    const saved = practiceSet(setKey) ? loadPracticeSession(land) : null;
    if (!saved) return { kind: "start", saved: null };
    // Reloading the same set, or following "Resume practice", restores it directly.
    if (saved.setKey === setKey) return { kind: "start", saved };
    return { kind: "conflict", saved };
  });

  if (start.kind === "conflict") {
    const saved = start.saved;
    return (
      <section className="card stack" aria-labelledby="practice-conflict-heading">
        <h1 id="practice-conflict-heading">{t.practiceConflictTitle}</h1>
        <p>
          {fill(t.practiceConflictText, {
            saved: sessionTitle(saved.setKey, t),
            next: sessionTitle(setKey, t),
          })}
        </p>
        <p className="muted small">{sessionProgress(saved, t)}</p>
        <div className="row">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => navigate(`/practice/${saved.setKey}`)}
          >
            {t.practiceResume}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setStart({ kind: "start", saved: null })}
          >
            {fill(t.practiceReplace, { next: sessionTitle(setKey, t) })}
          </button>
          <Link href="/practice" className="btn">
            ← {t.backToTopics}
          </Link>
        </div>
      </section>
    );
  }
  return <ActivePracticeSession land={land} setKey={setKey} restored={start.saved} />;
}

function ActivePracticeSession({
  land,
  setKey,
  restored,
}: {
  land: Land;
  setKey: string;
  restored: SavedPracticeSession | null;
}) {
  const set = practiceSet(setKey);
  const { progress, record, resetCount } = useProgress();
  const { t } = useLocale();
  const [, navigate] = useLocation();
  const [session, setSession] = useState(() => restored ?? initialQuestions(land, setKey, progress));
  const current = useRef(session);
  const [saveFailed, setSaveFailed] = useState(false);
  const startedAtReset = useRef(resetCount);

  function persist(next: SavedPracticeSession): void {
    if (startedAtReset.current !== resetCount) return;
    if (!set) return;
    if (next.position >= next.order.length) {
      const cleared = clearPracticeSession(land);
      if (!cleared) setSaveFailed(true);
      return;
    }
    setSaveFailed(!savePracticeSession(land, next));
  }

  useEffect(() => {
    // Save when the session starts, and write back a migrated session after restoring it.
    persist(current.current);
    // Only on mount; later changes are saved by the event handlers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { order, position: pos, answers } = session;
  const byId = BY_ID;

  if (!set) return <p className="alert">{t.unknownSet}</p>;
  const id = order[pos];
  const q = id ? byId.get(id) : undefined;
  const done = Object.keys(answers).length;
  const right = Object.entries(answers).filter(([k, v]) => byId.get(k)?.answerIndex === v).length;
  const title = sessionTitle(set.key, t);

  function update(next: SavedPracticeSession): void {
    current.current = next;
    setSession(next);
    persist(next);
  }

  function move(delta: number): void {
    const prev = current.current;
    const position = prev.position + delta;
    if (position < 0 || prev.position >= prev.order.length) return;
    update({ ...prev, position: Math.min(position, prev.order.length) });
  }

  const notice = saveFailed ? (
    <p className="note" role="status">
      {t.practiceSaveFailed}
    </p>
  ) : null;

  if (!q) {
    // Only this session's answers count. Skipped questions are not mistakes.
    const mistakes = order.flatMap((questionId, index) => {
      const question = byId.get(questionId);
      const chosen = answers[questionId];
      return question && chosen !== undefined && chosen !== question.answerIndex
        ? [{ question, chosen, index }]
        : [];
    });
    return (
      <div className="stack">
        {notice}
        <div className="card stack">
          <h2>{t.setFinished}</h2>
          <p>{fill(t.setScore, { right, done })}</p>
          <Link href="/practice" className="btn btn--primary">
            {t.backToTopics}
          </Link>
        </div>
        <section className="stack" aria-labelledby="practice-mistakes-heading">
          <h2 id="practice-mistakes-heading">
            {t.practiceReviewMistakes}{" "}
            <span className={`badge ${mistakes.length ? "badge--red" : "badge--green"}`}>{mistakes.length}</span>
          </h2>
          {mistakes.length === 0 && <p className="note">{t.noMistakes}</p>}
          {mistakes.map(({ question, chosen, index }) => (
            <QuestionView
              key={question.id}
              q={question}
              label={fill(t.questionN, { n: index + 1 })}
              selected={chosen}
              reveal
            />
          ))}
        </section>
      </div>
    );
  }

  const selected = answers[q.id];
  return (
    <>
      <div className="row">
        <Link href="/practice" className="small">
          ← {t.backToTopics}
        </Link>
        <span className="spacer" />
        <span className="small muted">
          {fill(t.practiceProgress, { pos: pos + 1, total: order.length, right, done })}
        </span>
        <ShortcutsDialog />
      </div>
      {notice}
      <QuestionView
        key={q.id}
        q={q}
        label={title}
        selected={selected}
        reveal={selected !== undefined}
        onSelect={(i) => {
          const prev = current.current;
          if (prev.order[prev.position] !== q.id || prev.answers[q.id] !== undefined) return;
          update({ ...prev, answers: { ...prev.answers, [q.id]: i } });
          record(q.id, i === q.answerIndex);
        }}
        onNext={() => move(1)}
      />
      <div className="sticky-actions">
        <button className="btn" disabled={pos === 0} onClick={() => move(-1)}>
          {t.back}
        </button>
        <button className="btn btn--primary" onClick={() => move(1)}>
          {selected === undefined ? t.skip : t.next}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (!clearPracticeSession(land)) {
              setSaveFailed(true);
              return;
            }
            navigate("/practice");
          }}
        >
          {t.practiceEnd}
        </button>
      </div>
    </>
  );
}
