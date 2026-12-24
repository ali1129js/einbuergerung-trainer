import type { Locale } from "./i18n";
import { formatClock, PASS_MARK, type MockResult } from "./mockTest";

export interface MockResultTextInput {
  result: MockResult;
  /** Test order of the question ids, used to number the missed questions 1..33. */
  ids: readonly string[];
  /** Time taken in milliseconds. */
  tookMs: number;
}

/**
 * Plain-text summary of a finished mock test, in DE or EN:
 * score out of 33, passed or not, pass mark, time taken, answered count and
 * the numbers (positions in the test) of the missed questions.
 */
export function formatMockResultText({ result, ids, tookMs }: MockResultTextInput, locale: Locale): string {
  const isDe = locale === "de";
  const missed = result.mistakes.map((id) => ids.indexOf(id) + 1).filter((n) => n > 0);
  const missedText = missed.length > 0 ? missed.join(", ") : isDe ? "keine" : "none";
  const verdict = result.passed ? (isDe ? "Bestanden" : "Passed") : isDe ? "Nicht bestanden" : "Not passed";
  return [
    isDe ? "Einbürgerungstrainer – Ergebnis Probetest" : "Einbürgerungstrainer – Mock test result",
    isDe
      ? "Punktzahl: " + result.correct + " von " + result.total
      : "Score: " + result.correct + " out of " + result.total,
    (isDe ? "Ergebnis: " : "Result: ") + verdict,
    (isDe ? "Bestehensgrenze: " : "Pass mark: ") + PASS_MARK,
    (isDe ? "Benötigte Zeit: " : "Time taken: ") + formatClock(tookMs),
    (isDe ? "Beantwortet: " : "Answered: ") + result.answered + (isDe ? " von " : " of ") + result.total,
    (isDe ? "Falsch beantwortete Fragen (Nr.): " : "Missed questions (no.): ") + missedText,
  ].join("\n");
}
