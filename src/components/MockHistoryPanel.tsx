import { useState } from "react";
import { PASS_MARK } from "@/lib/mockTest";
import {
  deleteMockResult,
  loadMockHistory,
  type LandName,
  type MockHistoryEntry,
} from "@/lib/mockHistory";
import { browserKV } from "@/lib/storage";
import { useLocale } from "@/state/LocaleContext";

const TEXT = {
  en: {
    title: "Mock test history",
    empty: "No finished mock tests yet.",
    date: "Date",
    land: "Land",
    score: "Score",
    answered: "Answered",
    mistakes: "Mistakes by topic",
    delete: "Delete",
    confirm: "Delete this mock test result?",
    chart: "Scores over time",
    pass: "Pass mark",
    latest: "Latest mock test",
  },
  de: {
    title: "Verlauf der Probetests",
    empty: "Noch keine abgeschlossenen Probetests.",
    date: "Datum",
    land: "Land",
    score: "Punkte",
    answered: "Beantwortet",
    mistakes: "Fehler nach Thema",
    delete: "Löschen",
    confirm: "Dieses Probetest-Ergebnis löschen?",
    chart: "Punkte im Zeitverlauf",
    pass: "Bestehensgrenze",
    latest: "Letzter Probetest",
  },
} as const;

function formatDate(ms: number, locale: string): string {
  return new Date(ms).toLocaleDateString(locale === "de" ? "de-DE" : "en-GB");
}

export function MockHistoryPanel({ compact = false }: { compact?: boolean }) {
  const { locale } = useLocale();
  const text = TEXT[locale === "de" ? "de" : "en"];
  const [entries, setEntries] = useState<MockHistoryEntry[]>(() => loadMockHistory(browserKV()));

  if (compact) {
    const latest = entries[entries.length - 1];
    if (!latest) return null;
    return (
      <p className="note" data-testid="latest-mock-result">
        {text.latest}: {latest.score}/33 · {latest.land} · {formatDate(latest.finishedAt, locale)}
      </p>
    );
  }

  const lands: LandName[] = ["Brandenburg", "Berlin"];
  return (
    <section className="card stack" aria-labelledby="mock-history-h" data-testid="mock-history">
      <h2 id="mock-history-h">{text.title}</h2>
      {entries.length === 0 ? <p>{text.empty}</p> : null}
      {lands.map((land) => {
        const rows = entries.filter((e) => e.land === land);
        if (!rows.length) return null;
        const width = 480;
        const height = 140;
        const points = rows
          .map((e, i) => {
            const x = rows.length === 1 ? width / 2 : 20 + (i * (width - 40)) / (rows.length - 1);
            const y = height - 20 - (e.score / 33) * (height - 40);
            return x + "," + y;
          })
          .join(" ");
        const passY = height - 20 - (PASS_MARK / 33) * (height - 40);
        return (
          <div key={land} className="stack">
            <h3>{land}</h3>
            <svg viewBox={"0 0 " + width + " " + height} role="img" aria-label={text.chart + " " + land} style={{ width: "100%", maxWidth: width }}>
              <line x1="20" x2={width - 20} y1={passY} y2={passY} stroke="currentColor" strokeDasharray="4 4" />
              <text x={width - 20} y={passY - 4} textAnchor="end" fontSize="11" fill="currentColor">
                {text.pass} {PASS_MARK}
              </text>
              <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" />
            </svg>
            <table>
              <thead>
                <tr>
                  <th>{text.date}</th>
                  <th>{text.score}</th>
                  <th>{text.answered}</th>
                  <th>{text.mistakes}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {[...rows].reverse().map((entry) => (
                  <tr key={entry.id}>
                    <td>{formatDate(entry.finishedAt, locale)}</td>
                    <td>{entry.score}/33</td>
                    <td>{entry.answered}</td>
                    <td>
                      {Object.entries(entry.mistakesByTopic)
                        .map(([topic, n]) => topic + ": " + n)
                        .join(", ") || "0"}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          if (!window.confirm(text.confirm)) return;
                          setEntries(deleteMockResult(browserKV(), entry.id));
                        }}
                      >
                        {text.delete}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </section>
  );
}
