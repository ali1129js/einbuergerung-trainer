import { useId, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "wouter";
import { fill } from "@/lib/i18n";
import { loadMockHistory } from "@/lib/mockHistory";
import { imageUrl } from "@/lib/questions";
import {
  arabicRevisionText,
  recentMockTests,
  selectRevisionQuestions,
  type ArabicRevisionAid,
  type RevisionLimit,
  type RevisionSource,
} from "@/lib/revisionSheet";
import { browserKV } from "@/lib/storage";
import { TOPICS, type Land, type Question, type Topic } from "@/schema";
import { useLand } from "@/state/LandContext";
import { useLocale } from "@/state/LocaleContext";
import { useProgress } from "@/state/ProgressContext";

const LETTERS = ["A", "B", "C", "D"];

function Sheet({
  questions,
  land,
  selection,
  includeExplanations,
  arabic,
}: {
  questions: readonly Question[];
  land: Land;
  selection: string;
  includeExplanations: boolean;
  arabic?: ArabicRevisionAid;
}) {
  const { t } = useLocale();
  const number = (q: Question) =>
    q.section === "state"
      ? (q.state ?? land) + " " + q.officialNumber
      : "Frage " + q.officialNumber;

  return (
    <article className="revision-sheet" aria-label={t.revisionTitle}>
      <header>
        <h2>{t.revisionTitle}</h2>
        <p>
          {fill(t.revisionLand, { land })} · {selection}
        </p>
        <p className="revision-disclaimer">{t.revisionDisclaimer}</p>
      </header>
      <section data-section="questions">
        <h3>{t.revisionSource}</h3>
        {questions.map((q) => (
          <div className="revision-item" key={q.id} data-question={q.id}>
            <h4 lang="de" dir="ltr">
              {number(q)}: {q.question}
            </h4>
            {q.image && (
              <figure>
                <img src={imageUrl(q.image)} alt={fill(t.pictureAlt, { id: q.id })} />
                {q.imageCredit && <figcaption>{q.imageCredit}</figcaption>}
              </figure>
            )}
            <ol className="revision-options" lang="de" dir="ltr">
              {q.options.map((option, index) => (
                <li key={index}>
                  <strong>{LETTERS[index]})</strong> {option}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </section>
      <section className="revision-answers" data-section="answers">
        <h3>
          {t.revisionAnswers} · {fill(t.revisionLand, { land })}
        </h3>
        <p className="revision-disclaimer">{t.revisionDisclaimer}</p>
        {questions.map((q) => {
          const ar = arabicRevisionText(arabic, q.id);
          return (
            <div className="revision-item" key={q.id} data-answer={q.id}>
              <p lang="de" dir="ltr">
                <strong>
                  {number(q)}: {LETTERS[q.answerIndex]})
                </strong>{" "}
                {q.options[q.answerIndex]}
              </p>
              {includeExplanations && q.explanation && (
                <div className="revision-explanation" lang="en" dir="ltr">
                  {q.explanation.why && (
                    <p>
                      <strong>{t.why}:</strong> {q.explanation.why}
                    </p>
                  )}
                  {q.explanation.trap && (
                    <p>
                      <strong>{t.trap}:</strong> {q.explanation.trap}
                    </p>
                  )}
                  {q.explanation.trick && (
                    <p>
                      <strong>{t.trick}:</strong> {q.explanation.trick}
                    </p>
                  )}
                </div>
              )}
              {ar && (
                <div className="revision-arabic" lang="ar" dir="rtl">
                  <p>{t.revisionArabicLabel}</p>
                  <p>{ar}</p>
                </div>
              )}
            </div>
          );
        })}
      </section>
    </article>
  );
}

/** Arabic aid is supplied only when a reviewed Arabic aid has shipped. */
export function RevisionSheet({ arabicAid }: { arabicAid?: ArabicRevisionAid }) {
  const { land, questions, topicLabels } = useLand();
  const { progress } = useProgress();
  const { locale, t } = useLocale();
  const uid = useId();
  const history = useMemo(() => loadMockHistory(browserKV()), []);
  const [source, setSource] = useState<RevisionSource>("weak");
  const [topic, setTopic] = useState<Topic>(TOPICS[0]);
  const [limit, setLimit] = useState<RevisionLimit>(20);
  const [includeExplanations, setIncludeExplanations] = useState(false);
  const [includeArabic, setIncludeArabic] = useState(true);

  const result = selectRevisionQuestions(questions, land, progress, history, {
    source,
    topic,
    limit,
  });
  const arabicAvailable = !!arabicAid?.enabled;
  const arabic =
    arabicAvailable && includeArabic ? arabicAid : undefined;
  const topicName = (value: Topic) =>
    locale === "de" ? value : topicLabels[value];
  const selection =
    source === "topic"
      ? topicName(topic)
      : source === "mock"
        ? t.revisionMock
        : t.revisionWeak;
  const incomplete =
    source === "mock" &&
    recentMockTests(history, land).some((entry) => entry.missedQuestionIds === undefined);
  const empty = result.questions.length === 0;

  return (
    <div className="stack revision-page">
      <div>
        <Link href="/progress">{t.revisionBack}</Link>
        <h1>{t.revisionTitle}</h1>
        <p className="muted">{t.revisionIntro}</p>
      </div>
      <section className="card stack print-hide">
        <div className="revision-controls">
          <label className="stack">
            <strong>{t.revisionSource}</strong>
            <select
              className="input"
              value={source}
              onChange={(e) => setSource(e.target.value as RevisionSource)}
            >
              <option value="weak">{t.revisionWeak}</option>
              <option value="mock">{t.revisionMock}</option>
              <option value="topic">{t.revisionTopic}</option>
            </select>
          </label>
          {source === "topic" && (
            <label className="stack">
              <strong>{t.revisionTopicLabel}</strong>
              <select
                className="input"
                value={topic}
                onChange={(e) => setTopic(e.target.value as Topic)}
              >
                {TOPICS.map((value) => (
                  <option key={value} value={value}>
                    {topicName(value)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="stack">
            <strong>{t.revisionLimit}</strong>
            <select
              className="input"
              value={String(limit)}
              onChange={(e) => {
                const value = e.target.value;
                setLimit(value === "20" ? 20 : value === "50" ? 50 : "all");
              }}
            >
              <option value="20">20</option>
              <option value="50">50</option>
              <option value="all">{t.revisionAll}</option>
            </select>
          </label>
        </div>
        <label className="row" style={{ gap: 8, alignItems: "center" }}>
          <input
            type="checkbox"
            checked={includeExplanations}
            onChange={(e) => setIncludeExplanations(e.target.checked)}
          />
          {t.revisionInclude}
        </label>
        {arabicAvailable && (
          <label className="row" style={{ gap: 8, alignItems: "center" }}>
            <input
              type="checkbox"
              checked={includeArabic}
              onChange={(e) => setIncludeArabic(e.target.checked)}
            />
            {t.revisionIncludeArabic}
          </label>
        )}
        <p id={uid + "-status"} role="status">
          {empty
            ? t.revisionEmpty
            : fill(t.revisionCount, {
                shown: result.questions.length,
                matching: result.matching,
              })}
        </p>
        {incomplete && <p className="note">{t.revisionOld}</p>}
        <div>
          <button
            type="button"
            className="btn"
            disabled={empty}
            aria-describedby={uid + "-status"}
            onClick={() => {
              if (!empty) window.print();
            }}
          >
            {t.revisionPrint}
          </button>
        </div>
      </section>
      {!empty && (
        <div className="revision-preview">
          <Sheet
            questions={result.questions}
            land={land}
            selection={selection}
            includeExplanations={includeExplanations}
            arabic={arabic}
          />
        </div>
      )}
      {createPortal(
        <div className="revision-print-root">
          {!empty && (
            <Sheet
              questions={result.questions}
              land={land}
              selection={selection}
              includeExplanations={includeExplanations}
              arabic={arabic}
            />
          )}
        </div>,
        document.body,
      )}
    </div>
  );
}
