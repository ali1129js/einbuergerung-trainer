import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import { LANDS, LandSchema, type Land, type Question, type Topic } from "@/schema";
import { BY_ID, questionsForLand, TOPIC_LABEL } from "@/lib/questions";
import { browserKV } from "@/lib/storage";

/** EINB-07: the chosen Land is a separate preference. Progress stays in its existing key. */
export const LAND_KEY = "einb-trainer.land.v1";

interface Ctx {
  land: Land;
  setLand: (land: Land) => void;
  questions: readonly Question[];
  topicLabels: Record<Topic, string>;
  /** Weak ids that belong to the chosen Land; unknown ids are kept as before for Brandenburg. */
  filterWeak: (ids: string[]) => string[];
}

function make(land: Land, setLand: (land: Land) => void): Ctx {
  const questions = questionsForLand(land);
  const ids = new Set(questions.map((q) => q.id));
  return {
    land,
    setLand,
    questions,
    topicLabels: { ...TOPIC_LABEL, Bundesländer: "Federal states & " + land },
    filterWeak: (weak) =>
      weak.filter((id) => ids.has(id) || (land === "Brandenburg" && !BY_ID.has(id))),
  };
}

const DEFAULT = make("Brandenburg", () => {});
const LandCtx = createContext<Ctx>(DEFAULT);

function loadLand(): Land {
  try {
    const parsed = LandSchema.safeParse(browserKV().getItem(LAND_KEY));
    return parsed.success ? parsed.data : "Brandenburg";
  } catch {
    return "Brandenburg";
  }
}

export function LandProvider({ children }: { children: ReactNode }) {
  const [land, setLandState] = useState<Land>(loadLand);
  const value = useMemo(
    () =>
      make(land, (next) => {
        setLandState(next);
        try {
          browserKV().setItem(LAND_KEY, next);
        } catch {
          // The choice still applies for this visit when storage is unavailable.
        }
      }),
    [land],
  );
  return <LandCtx.Provider value={value}>{children}</LandCtx.Provider>;
}

export function useLand(): Ctx {
  return useContext(LandCtx);
}

export { LANDS };
