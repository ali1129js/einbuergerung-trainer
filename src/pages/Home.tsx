import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { Kpi } from "@/components/AppShell";
import { fill } from "@/lib/i18n";
import { formatClock, MOCK_TOTAL, PASS_MARK, remainingMs } from "@/lib/mockTest";
import { loadMock, mockKey, type MockState } from "@/lib/mockStore";
import { isMastered, weakIds } from "@/lib/progress";
import { browserKV } from "@/lib/storage";
import { useLand } from "@/state/LandContext";
import { useLocale } from "@/state/LocaleContext";
import { useProgress } from "@/state/ProgressContext";

/** Read the saved mock test. Storage errors and invalid data mean "no notice". */
function readSavedMock(land: "Brandenburg" | "Berlin"): MockState | null {
  try {
    return loadMock(browserKV(), mockKey(land));
  } catch {
    return null;
  }
}

function RunningMockNotice({ mock }: { mock: MockState }) {
  const { t } = useLocale();
  const [now, setNow] = useState(() => Date.now());
  const left = remainingMs(mock.startedAt, now);

  useEffect(() => {
    if (left === 0) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [left]);

  const answered = Object.keys(mock.answers).length;
  const expired = left === 0;

  return (
    <p className="note home-mock-notice">
      {expired ? (
        <>
          {t.homeMockExpired}{" "}
          <Link href="/test">{t.homeMockShowResult}</Link>
        </>
      ) : (
        <>
          {fill(t.homeMockRunning, { answered, total: MOCK_TOTAL, time: formatClock(left) })}{" "}
          <Link href="/test">{t.homeMockContinue}</Link>
        </>
      )}
    </p>
  );
}

export function Home() {
  const { land, questions: QUESTIONS, filterWeak } = useLand();
  const { progress } = useProgress();
  const { t } = useLocale();
  const seen = QUESTIONS.filter((q) => progress.entries[q.id]).length;
  const mastered = QUESTIONS.filter((q) => isMastered(progress.entries[q.id])).length;
  const weak = filterWeak(weakIds(progress)).length;
  // Home mounts each time it opens, so this reads the saved test again on every visit.
  const savedMock = useMemo(() => readSavedMock(land), [land]);
  const runningMock = savedMock && savedMock.finishedAt === undefined ? savedMock : null;

  return (
    <>
      <section className="hero">
        <span className="eyebrow">{t.homeEyebrow}</span>
        <h1>{t.homeTitle}</h1>
        <p>{fill(t.homeIntro, { total: MOCK_TOTAL, pass: PASS_MARK })}</p>
        <div className="kpis">
          <Kpi label={t.kpiSeen} value={`${seen}/310`} accent="blue" />
          <Kpi label={t.kpiLearned} value={mastered} accent="green" />
          <Kpi label={t.kpiWeak} value={weak} accent="red" />
        </div>
      </section>
      {runningMock && <RunningMockNotice mock={runningMock} />}
      <div className="grid">
        <Link href="/practice" className="card list-card">
          <span className="eyebrow">{t.homePracticeEyebrow}</span>
          <h2>{t.homePracticeTitle}</h2>
          <p className="muted small">{t.homePracticeText}</p>
        </Link>
        <Link href="/test" className="card list-card">
          <span className="eyebrow">{t.homeExamEyebrow}</span>
          <h2>{t.homeExamTitle}</h2>
          <p className="muted small">{t.homeExamText}</p>
        </Link>
        <Link href="/weak" className="card list-card">
          <span className="eyebrow">{t.homeWeakEyebrow}</span>
          <h2>
            {t.homeWeakTitle} {weak > 0 && <span className="badge badge--red">{weak}</span>}
          </h2>
          <p className="muted small">{t.homeWeakText}</p>
        </Link>
        <Link href="/progress" className="card list-card">
          <span className="eyebrow">{t.homeProgressEyebrow}</span>
          <h2>{t.homeProgressTitle}</h2>
          <p className="muted small">{t.homeProgressText}</p>
        </Link>
      </div>
    </>
  );
}
