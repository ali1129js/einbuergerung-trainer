import { useRef, useState, type ChangeEvent } from "react";
import { Link } from "wouter";
import { TopicBar } from "@/components/AppShell";
import { ThemeOptions } from "@/components/ThemePicker";
import { downloadProgressBackup, parseProgressBackup } from "@/lib/backup";
import { exportMockHistory, importMockHistory } from "@/lib/mockHistory";
import { MockHistoryPanel } from "@/components/MockHistoryPanel";
import { loadStudyPlan, saveStudyPlan } from "@/lib/studyPlan";
import { browserKV } from "@/lib/storage";
import { downloadProgressCsv } from "@/lib/progressCsv";
import { downloadProgressMarkdown, formatProgressMarkdown } from "@/lib/progressMarkdown";
import { fill } from "@/lib/i18n";
import { TOPIC_SLUG } from "@/lib/practice";
import { topicStats } from "@/lib/progress";
import { useLand } from "@/state/LandContext";
import { useLocale } from "@/state/LocaleContext";
import { useProgress } from "@/state/ProgressContext";

export function ProgressPage() {
  const { questions: QUESTIONS, topicLabels: TOPIC_LABEL } = useLand();
  const { progress, replace, reset } = useProgress();
  const { locale, t } = useLocale();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backupNotice, setBackupNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [copyStatus, setCopyStatus] = useState<string>("");
  const [downloadStatus, setDownloadStatus] = useState<string>("");

  const stats = topicStats(QUESTIONS, progress);
  const sum = stats.reduce(
    (a, s) => ({ total: a.total + s.total, seen: a.seen + s.seen, mastered: a.mastered + s.mastered, weak: a.weak + s.weak }),
    { total: 0, seen: 0, mastered: 0, weak: 0 }
  );

  async function handleCopyMarkdown(): Promise<void> {
    try {
      await navigator.clipboard.writeText(formatProgressMarkdown(QUESTIONS, progress, locale));
      setCopyStatus(t.progressCopiedMarkdown);
    } catch {
      setCopyStatus(t.progressCopyFailed);
    }
  }

  function handleDownloadMarkdown(): void {
    downloadProgressMarkdown(QUESTIONS, progress, locale);
    setDownloadStatus(t.progressDownloadedMarkdown);
  }

  function handleExport(): void {
    const plan = loadStudyPlan(browserKV());
    downloadProgressBackup(progress, new Date(), plan, exportMockHistory(browserKV()));
    setBackupNotice({ kind: "ok", text: t.backupExported });
  }

  function handleExportCsv(): void {
    downloadProgressCsv(QUESTIONS, progress);
    setBackupNotice({ kind: "ok", text: t.backupCsvExported });
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const raw = await file.text();
    const parsed = parseProgressBackup(raw);
    if (!parsed.ok) {
      setBackupNotice({ kind: "error", text: fill(t.backupInvalid, { reason: parsed.error }) });
      return;
    }

    const confirmed = window.confirm(fill(t.backupConfirm, { count: parsed.entryCount }));
    if (!confirmed) return;

    replace(parsed.progress);
    if (parsed.studyPlan) {
      saveStudyPlan(browserKV(), parsed.studyPlan);
    }
    if (parsed.mockHistory) {
      importMockHistory(browserKV(), parsed.mockHistory);
    }
    setBackupNotice({ kind: "ok", text: fill(t.backupImported, { count: parsed.entryCount }) });
  }

  return (
    <>
      <div className="stack" style={{ gap: 4 }}>
        <span className="eyebrow">{t.progressEyebrow}</span>
        <div className="row" style={{ gap: 8, alignItems: "center" }}>
          <h1>{t.progressTitle}</h1>
          <span className="spacer" />
          <button
            type="button"
            className="btn print-hide"
            onClick={() => {
              void handleCopyMarkdown();
            }}
          >
            {t.progressCopyMarkdown}
          </button>
          <button type="button" className="btn print-hide" onClick={handleDownloadMarkdown}>
            {t.progressDownloadMarkdown}
          </button>
          <button type="button" className="btn print-hide" onClick={() => window.print()}>
            {t.progressPrint}
          </button>
          <Link href="/progress/revision" className="btn print-hide">
            {t.revisionPrint}
          </Link>
        </div>
        {copyStatus && (
          <p role="status" aria-live="polite" className="muted small print-hide">
            {copyStatus}
          </p>
        )}
        {downloadStatus && (
          <p role="status" aria-live="polite" className="muted small print-hide">
            {downloadStatus}
          </p>
        )}
        <p className="muted small">
          <span className="badge badge--green">{t.kpiLearned}</span> {t.progressLegendMid}{" "}
          <span className="badge badge--blue">{t.kpiSeen}</span> · <span className="badge badge--red">{t.kpiWeak}</span>
        </p>
      </div>
      <section className="card stack">
        <div className="row">
          <h2>{t.overall}</h2>
          <span className="spacer" />
          <strong>{fill(t.overallLearned, { mastered: sum.mastered, total: sum.total })}</strong>
        </div>
        <TopicBar {...sum} label={fill(t.topicBarLabel, { mastered: sum.mastered, total: sum.total })} />
        <span className="muted small">{fill(t.progressStats, { seen: sum.seen, weak: sum.weak })}</span>
      </section>
      <div className="stack">
        {stats.map((s) => (
          <section key={s.topic} className="card stack" style={{ gap: 8 }}>
            <div className="row" style={{ gap: 6 }}>
              <h3 lang="de">{s.topic}</h3>
              {locale === "en" && <span className="muted small">{TOPIC_LABEL[s.topic]}</span>}
              <span className="spacer" />
              <span className="small">
                <strong>{s.mastered}</strong>/{s.total}
              </span>
            </div>
            <TopicBar {...s} label={fill(t.topicBarLabel, { mastered: s.mastered, total: s.total })} />
            <span className="muted small">
              {fill(t.progressAccuracy, {
                seen: s.seen,
                weak: s.weak,
                accuracy: s.accuracy === null ? "–" : `${s.accuracy} %`,
              })}
            </span>
            <div className="row print-hide">
              <Link
                href={`/practice/${TOPIC_SLUG[s.topic]}`}
                className="btn"
                aria-label={fill(t.progressPractiseTopicAria, {
                  topic: locale === "en" ? `${s.topic} (${TOPIC_LABEL[s.topic]})` : s.topic,
                })}
              >
                {t.progressPractiseTopic}
              </Link>
            </div>
          </section>
        ))}
      </div>
      <section className="card stack print-hide" aria-labelledby="backup-h">
        <h2 id="backup-h">{t.backupTitle}</h2>
        <p className="muted small">{t.backupIntro}</p>
        <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn" onClick={handleExport}>
            {t.backupExport}
          </button>
          <button type="button" className="btn" onClick={handleExportCsv}>
            {t.backupExportCsv}
          </button>
          <button type="button" className="btn" onClick={() => fileInputRef.current?.click()}>
            {t.backupImport}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            aria-label={t.backupImport}
            style={{ display: "none" }}
            onChange={(e) => {
              void handleFileChange(e);
            }}
          />
        </div>
        {backupNotice && (
          <p
            role={backupNotice.kind === "error" ? "alert" : "status"}
            className={backupNotice.kind === "error" ? "small" : "muted small"}
          >
            {backupNotice.text}
          </p>
        )}
      </section>
      <section className="card stack print-hide" aria-labelledby="appearance-h">
        <h2 id="appearance-h">{t.appearance}</h2>
        <ThemeOptions />
      </section>
      <MockHistoryPanel />
      <button
        className="btn btn--danger print-hide"
        onClick={() => {
          if (window.confirm(t.resetConfirm)) reset();
        }}
      >
        {t.resetProgress}
      </button>
    </>
  );
}
