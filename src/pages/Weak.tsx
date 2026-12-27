import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { QuestionView } from "@/components/QuestionView";
import { fill } from "@/lib/i18n";
import { answerWeak, MASTERED_STREAK, startWeakSession, weakIds, weakSessionDone, type WeakSession } from "@/lib/progress";
import { BY_ID } from "@/lib/questions";
import {
  ALL_TOPICS,
  buildWeakRows,
  filterAndSortWeakRows,
  isWeakSort,
  isWeakTopicFilter,
  type WeakSort,
  type WeakTopicFilter,
} from "@/lib/weakFilter";
import { useLand } from "@/state/LandContext";
import { TOPICS } from "@/schema";
import { buildQuestionSearch } from "@/lib/questionUrl";
import { downloadWeakMarkdown, formatWeakMarkdown } from "@/lib/weakMarkdown";
import { useLocale } from "@/state/LocaleContext";
import { useProgress } from "@/state/ProgressContext";

export function WeakList() {
  const { progress } = useProgress();
  const { locale, t } = useLocale();
  const { filterWeak, topicLabels: TOPIC_LABEL } = useLand();
  const ids = useMemo(() => filterWeak(weakIds(progress)), [filterWeak, progress]);
  const [downloadStatus, setDownloadStatus] = useState("");
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(copyTimer.current), []);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<WeakSort>("default");
  const [topic, setTopic] = useState<WeakTopicFilter>(ALL_TOPICS);
  const searchRef = useRef<HTMLInputElement>(null);
  const filtersActive = query !== "" || topic !== ALL_TOPICS || sort !== "default";

  function handleClearFilters(): void {
    setQuery("");
    setTopic(ALL_TOPICS);
    setSort("default");
    searchRef.current?.focus();
  }
  const rows = useMemo(
    () => buildWeakRows(ids, BY_ID, (id) => progress.entries[id]?.wrong ?? 0),
    [ids, progress],
  );
  const visible = useMemo(() => filterAndSortWeakRows(rows, query, sort, topic), [rows, query, sort, topic]);

  function practiceBaseUrl(): string {
    return typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname}#/practice`
      : "";
  }

  function handleDownloadMarkdown(): void {
    downloadWeakMarkdown(ids, BY_ID, progress, locale, { baseUrl: practiceBaseUrl() });
    setDownloadStatus(t.weakDownloadedMarkdown);
  }

  async function handleCopyMarkdown(): Promise<void> {
    const md = formatWeakMarkdown(ids, BY_ID, progress, locale, { baseUrl: practiceBaseUrl() });
    clearTimeout(copyTimer.current);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setDownloadStatus(t.weakCopiedMarkdown);
      copyTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
      setDownloadStatus(t.weakCopyMarkdownFailed);
    }
  }
  return (
    <>
      <div className="stack" style={{ gap: 4 }}>
        <span className="eyebrow">{t.weakEyebrow}</span>
        <h1>{t.weakTitle}</h1>
        <p className="muted small">{fill(t.weakIntro, { streak: MASTERED_STREAK })}</p>
      </div>
      {ids.length === 0 ? (
        <p className="note">{t.weakEmpty}</p>
      ) : (
        <>
          <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
            <Link href="/weak/practice" className="btn btn--green" style={{ flex: 1 }}>
              {fill(t.practiseWeak, { count: ids.length })}
            </Link>
            <button type="button" className="btn" onClick={handleDownloadMarkdown}>
              {t.weakDownloadMarkdown}
            </button>
            <button type="button" className="btn" onClick={handleCopyMarkdown}>
              {copied ? t.weakCopiedShort : t.weakCopyMarkdown}
            </button>
          </div>
          <div className="row weak-tools" style={{ gap: 8, flexWrap: "wrap", alignItems: "flex-end" }}>
            <label className="stack" style={{ gap: 4, flex: 2, minWidth: 220 }}>
              <span className="small">{t.weakSearchLabel}</span>
              <input
                ref={searchRef}
                type="search"
                className="input"
                value={query}
                placeholder={t.weakSearchPlaceholder}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <label className="stack" style={{ gap: 4, flex: 1, minWidth: 180 }}>
              <span className="small">{t.weakTopicLabel}</span>
              <select
                className="input"
                value={topic}
                onChange={(e) => {
                  if (isWeakTopicFilter(e.target.value)) setTopic(e.target.value);
                }}
              >
                <option value={ALL_TOPICS}>{t.weakTopicAll}</option>
                {TOPICS.map((tp) => (
                  <option key={tp} value={tp}>
                    {locale === "de" ? tp : TOPIC_LABEL[tp]}
                  </option>
                ))}
              </select>
            </label>
            <label className="stack" style={{ gap: 4, flex: 1, minWidth: 180 }}>
              <span className="small">{t.weakSortLabel}</span>
              <select
                className="input"
                value={sort}
                onChange={(e) => {
                  if (isWeakSort(e.target.value)) setSort(e.target.value);
                }}
              >
                <option value="default">{t.weakSortDefault}</option>
                <option value="misses">{t.weakSortMisses}</option>
                <option value="number">{t.weakSortNumber}</option>
              </select>
            </label>
            {filtersActive && (
              <button type="button" className="btn" onClick={handleClearFilters}>
                {t.weakClearFilters}
              </button>
            )}
          </div>
          <p className="small muted" data-testid="weak-shown">
            {fill(t.weakShown, { shown: visible.length, total: rows.length })}
          </p>
          {downloadStatus && (
            <p role="status" aria-live="polite" className="small muted">
              {downloadStatus}
            </p>
          )}
          {visible.length === 0 ? (
            <p className="note">{t.weakNoMatch}</p>
          ) : (
          <div className="card" style={{ padding: 0 }}>
            <table>
              <thead>
                <tr>
                  <th>{t.colQuestion}</th>
                  <th className="num">{t.colWrong}</th>
                  <th className="num">{t.colStreak}</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(({ id }) => {
                  const q = BY_ID.get(id)!;
                  const e = progress.entries[id]!;
                  return (
                    <tr key={id}>
                      <td>
                        <Link
                          href={`/practice${buildQuestionSearch(id)}`}
                          className="weak-question-link"
                          aria-label={fill(t.weakOpenQuestion, { id, question: q.question })}
                        >
                          <span className="badge">{id}</span>{" "}
                          <span lang="de" className="small">
                            {q.question}
                          </span>
                        </Link>
                      </td>
                      <td className="num">{e.wrong}×</td>
                      <td className="num">
                        {e.streak}/{MASTERED_STREAK}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )}
        </>
      )}
    </>
  );
}

export function WeakPractice() {
  const { progress, record } = useProgress();
  const { filterWeak } = useLand();
  const { t } = useLocale();
  const [session, setSession] = useState<WeakSession>(() => startWeakSession(filterWeak(weakIds(progress))));
  const [selected, setSelected] = useState<number | undefined>(undefined);
  const total = session.queue.length + session.cleared.length;

  if (weakSessionDone(session))
    return (
      <div className="card stack">
        <h2>{total ? t.weakCleared : t.weakNone}</h2>
        <p className="muted">{total ? fill(t.weakClearedText, { total }) : t.weakNothing}</p>
        <Link href="/weak" className="btn btn--primary">
          {t.backPlain}
        </Link>
      </div>
    );

  const id = session.queue[0] as string;
  const q = BY_ID.get(id)!;
  const run = session.runs[id] ?? 0;
  return (
    <>
      <div className="row">
        <Link href="/weak" className="small">
          {t.weakBackLink}
        </Link>
        <span className="spacer" />
        <span className="small muted">
          {fill(t.weakSessionProgress, { cleared: session.cleared.length, total, left: session.queue.length })}
        </span>
      </div>
      <QuestionView
        key={`${id}-${session.cleared.length}-${session.queue.length}-${run}-${JSON.stringify(session.runs)}`}
        q={q}
        label={fill(t.inARow, { run, streak: MASTERED_STREAK })}
        selected={selected}
        reveal={selected !== undefined}
        onSelect={(i) => {
          setSelected(i);
          record(id, i === q.answerIndex);
        }}
        onNext={
          selected !== undefined
            ? () => {
                setSession((s) => answerWeak(s, selected === q.answerIndex));
                setSelected(undefined);
                window.scrollTo(0, 0);
              }
            : undefined
        }
      />
      <div className="sticky-actions">
        <button
          className="btn btn--primary"
          disabled={selected === undefined}
          onClick={() => {
            setSession((s) => answerWeak(s, selected === q.answerIndex));
            setSelected(undefined);
            window.scrollTo(0, 0);
          }}
        >
          {t.next}
        </button>
      </div>
    </>
  );
}
