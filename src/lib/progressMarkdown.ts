import type { Locale } from "./i18n";
import { topicStats, type Progress } from "./progress";
import { TOPIC_LABEL } from "./questions";
import type { Question } from "@/schema";

export function formatProgressMarkdown(
  questions: readonly Question[],
  progress: Progress,
  locale: Locale,
): string {
  const stats = topicStats(questions, progress);
  const sum = stats.reduce(
    (a, s) => ({
      total: a.total + s.total,
      seen: a.seen + s.seen,
      mastered: a.mastered + s.mastered,
      weak: a.weak + s.weak,
    }),
    { total: 0, seen: 0, mastered: 0, weak: 0 },
  );
  const readiness = sum.total > 0 ? Math.round((sum.mastered / sum.total) * 100) : 0;

  const isDe = locale === "de";
  const land = questions.find((q) => q.section === "state")?.state ?? "Brandenburg";
  const lines: string[] = [
    isDe ? "# Einbürgerungstrainer — Fortschritt" : "# Einbürgerungstrainer — Progress Summary",
    "",
    isDe
      ? `**Bereitschaft:** ${readiness} % (${sum.mastered} / ${sum.total} gelernt · ${sum.seen} gesehen · ${sum.weak} schwach)`
      : `**Readiness:** ${readiness}% (${sum.mastered} / ${sum.total} learned · ${sum.seen} seen · ${sum.weak} weak)`,
    "",
    isDe
      ? "| Thema | Gelernt | Gesehen | Schwach | Genauigkeit |"
      : "| Topic | Learned | Seen | Weak | Accuracy |",
    "| --- | ---: | ---: | ---: | ---: |",
  ];

  for (const s of stats) {
    const topicLabel =
      s.topic === "Bundesländer" ? "Federal states & " + land : TOPIC_LABEL[s.topic];
    const label = isDe ? s.topic : `${s.topic} (${topicLabel})`;
    const acc = s.accuracy === null ? "–" : isDe ? `${s.accuracy} %` : `${s.accuracy}%`;
    lines.push(`| ${label} | ${s.mastered}/${s.total} | ${s.seen} | ${s.weak} | ${acc} |`);
  }

  return lines.join("\n");
}

/** File name for the downloaded progress summary, e.g. einbuergerung-fortschritt-2026-12-24.md. */
export function progressMarkdownFilename(locale: Locale, now: Date = new Date()): string {
  const day = now.toISOString().slice(0, 10);
  return locale === "de"
    ? `einbuergerung-fortschritt-${day}.md`
    : `einbuergerung-progress-${day}.md`;
}

/** EINB-22: trigger a UTF-8 .md file download of the progress summary (same text as Copy as Markdown). */
export function downloadProgressMarkdown(
  questions: readonly Question[],
  progress: Progress,
  locale: Locale,
  now: Date = new Date(),
): void {
  const md = formatProgressMarkdown(questions, progress, locale);
  const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = progressMarkdownFilename(locale, now);
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
