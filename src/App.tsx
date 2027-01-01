import { Fragment } from "react";
import { Route, Router, Switch } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { AppShell } from "@/components/AppShell";
import { Home } from "@/pages/Home";
import { MockTest } from "@/pages/MockTest";
import { PracticeIndex, PracticeSession } from "@/pages/Practice";
import { ProgressPage } from "@/pages/ProgressPage";
import { Review } from "@/pages/Review";
import { RevisionSheet } from "@/pages/RevisionSheet";
import { StudyPlanPage } from "@/pages/StudyPlan";
import { WeakList, WeakPractice } from "@/pages/Weak";
import { LocaleProvider, useLocale } from "@/state/LocaleContext";
import { ProgressProvider } from "@/state/ProgressContext";
import { ThemeProvider } from "@/state/ThemeContext";
import { LandProvider, useLand } from "@/state/LandContext";

function NotFound() {
  const { t } = useLocale();
  return <p className="note">{t.pageNotFound}</p>;
}

function LandRoutes() {
  const { land } = useLand();
  return (
    <Fragment key={land}>
      <Switch>
            <Route path="/" component={Home} />
            <Route path="/practice" component={PracticeIndex} />
            <Route path="/practice/:key">{(p) => <PracticeSession key={land + p.key} setKey={p.key} />}</Route>
            <Route path="/test" component={MockTest} />
            <Route path="/weak" component={WeakList} />
            <Route path="/weak/practice" component={WeakPractice} />
            <Route path="/review" component={Review} />
            <Route path="/plan" component={StudyPlanPage} />
            <Route path="/progress" component={ProgressPage} />
            <Route path="/progress/revision">{() => <RevisionSheet />}</Route>
            <Route>
              <NotFound />
            </Route>
        </Switch>
    </Fragment>
  );
}

export function App() {
  return (
    <LandProvider>
    <LocaleProvider>
    <ThemeProvider>
    <ProgressProvider>
      <Router hook={useHashLocation}>
        <AppShell>
          <LandRoutes />
          </AppShell>
      </Router>
    </ProgressProvider>
    </ThemeProvider>
    </LocaleProvider>
    </LandProvider>
  );
}
