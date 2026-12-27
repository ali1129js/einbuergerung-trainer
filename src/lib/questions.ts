import raw from "../../data/questions.json";
import berlinRaw from "../../data/berlin.json";
import { BerlinFileSchema, QuestionsFileSchema, type Land, type Question, type Topic } from "@/schema";

export const DATA = QuestionsFileSchema.parse(raw);
export const BERLIN_DATA = BerlinFileSchema.parse(berlinRaw);
/** The original Brandenburg catalogue (default). */
export const QUESTIONS: readonly Question[] = DATA.questions;
const BERLIN_QUESTIONS: readonly Question[] = [
  ...DATA.questions.filter((q) => q.section === "general"),
  ...BERLIN_DATA.questions,
];
export function questionsForLand(land: Land): readonly Question[] {
  return land === "Berlin" ? BERLIN_QUESTIONS : QUESTIONS;
}
/** Every question of both Länder. Ids are unique, so progress for both is kept side by side. */
export const BY_ID: ReadonlyMap<string, Question> = new Map(
  [...QUESTIONS, ...BERLIN_DATA.questions].map((q) => [q.id, q]),
);

export const TOPIC_LABEL: Record<Topic, string> = {
  "Politik/Demokratie": "Politics & democracy",
  Geschichte: "History",
  Gesellschaft: "Society",
  Recht: "Law & basic rights",
  Bundesländer: "Federal states & Brandenburg",
  Europa: "Europe",
  Wahlen: "Elections",
  Alltag: "Everyday life",
};

export function imageUrl(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, "")}`;
}
