import { useMemo, useState } from "react";
import { Link } from "wouter";
import { TopicBar } from "@/components/AppShell";
import { QuestionView } from "@/components/QuestionView";
import { ShortcutsDialog } from "@/components/ShortcutsDialog";
import { fill, practiceSetTitle } from "@/lib/i18n";
import { isMastered, isWeak } from "@/lib/progress";
import { PRACTICE_SETS, practiceSet } from "@/lib/practice";
import { readQuestionParamFromLocation, syncQuestionParam } from "@/lib/questionUrl";
import { BY_ID, questionsForLand } from "@/lib/questions";
import { useLand } from "@/state/LandContext";
import { shuffle } from "@/lib/random";
import type { Topic } from "@/schema";
import { TOPICS } from "@/schema";
import { useLocale } from "@/state/LocaleContext";
import { useProgress } from "@/state/ProgressContext";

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

export function PracticeSession({ setKey }: { setKey: string }) {
  const set = practiceSet(setKey);
  const { questions: selectedQuestions } = useLand();
  // A direct link to a state set always shows that state's questions.
  const QUESTIONS =
    setKey === "brandenburg"
      ? questionsForLand("Brandenburg")
      : setKey === "berlin"
        ? questionsForLand("Berlin")
        : selectedQuestions;
  const { progress, record } = useProgress();
  const { t } = useLocale();
  // Order is fixed when the session starts: unseen first, then weak, then the rest; random within each group.
  const [order] = useState(() => {
    if (!set) return [];
    const qs = shuffle(QUESTIONS.filter(set.filter));
    const rank = (id: string) => {
      const e = progress.entries[id];
      return !e ? 0 : isWeak(e) ? 1 : isMastered(e) ? 3 : 2;
    };
    return qs.map((q) => q.id).sort((a, b) => rank(a) - rank(b));
  });
  const [pos, setPos] = useState(() => {
    const linked = readQuestionParamFromLocation(new Set(order));
    if (!linked) return 0;
    const idx = order.indexOf(linked);
    return idx >= 0 ? idx : 0;
  });
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const byId = BY_ID;

  if (!set) return <p className="alert">{t.unknownSet}</p>;
  const id = order[pos];
  const q = id ? byId.get(id) : undefined;
  const done = Object.keys(answers).length;
  const right = Object.entries(answers).filter(([k, v]) => byId.get(k)?.answerIndex === v).length;
  const title =
    set.key === "brandenburg" || set.key === "berlin"
      ? practiceSetTitle(set.key, t, set.title).replace(
          /Brandenburg|Berlin/,
          set.key === "berlin" ? "Berlin" : "Brandenburg",
        )
      : practiceSetTitle(set.key, t, set.title);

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
      <QuestionView
        key={q.id}
        q={q}
        label={title}
        selected={selected}
        reveal={selected !== undefined}
        onSelect={(i) => {
          setAnswers((a) => ({ ...a, [q.id]: i }));
          record(q.id, i === q.answerIndex);
        }}
        onNext={() => setPos((p) => p + 1)}
      />
      <div className="sticky-actions">
        <button className="btn" disabled={pos === 0} onClick={() => setPos((p) => p - 1)}>
          {t.back}
        </button>
        <button className="btn btn--primary" onClick={() => setPos((p) => p + 1)}>
          {selected === undefined ? t.skip : t.next}
        </button>
      </div>
    </>
  );
}
