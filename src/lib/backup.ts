import { z } from "zod";
import { EntrySchema, ProgressSchema, type Entry, type Progress } from "./progress";
import { migrateProgress } from "./schedule";
import { migrateStudyPlan, StudyPlanSchema, type StudyPlan } from "./studyPlan";
import { MockHistoryEntrySchema, type MockHistoryEntry } from "./mockHistory";

export const BACKUP_APP = "einbuergerung-trainer" as const;
export const BACKUP_SCHEMA_VERSION = 1 as const;

export const ProgressBackupSchema = z.object({
  app: z.literal(BACKUP_APP),
  schemaVersion: z.literal(BACKUP_SCHEMA_VERSION),
  exportedAt: z.string().min(1),
  progress: ProgressSchema,
  studyPlan: StudyPlanSchema.nullable().optional(),
  mockHistory: z.array(MockHistoryEntrySchema).optional(),
});

export type ProgressBackup = z.infer<typeof ProgressBackupSchema>;

export type ParseBackupResult =
  | { ok: true; progress: Progress; studyPlan: StudyPlan | null; migrated: boolean; entryCount: number; mockHistory?: MockHistoryEntry[] }
  | { ok: false; error: string };

const LegacyEntrySchema = z.object({
  attempts: z.number().int().nonnegative().optional(),
  correct: z.number().int().nonnegative(),
  wrong: z.number().int().nonnegative(),
  streak: z.number().int().nonnegative().optional(),
  lastAnswered: z.number().int().nonnegative().optional(),
  lastCorrect: z.boolean().optional(),
});

const LegacyV0Schema = z.object({
  version: z.literal(0).optional(),
  entries: z.record(z.string(), LegacyEntrySchema),
});

export function serializeProgressBackup(
  progress: Progress,
  now: Date = new Date(),
  studyPlan: StudyPlan | null = null,
  mockHistory?: MockHistoryEntry[],
): string {
  const payload: ProgressBackup = {
    app: BACKUP_APP,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    progress: ProgressSchema.parse(progress),
    ...(studyPlan ? { studyPlan: StudyPlanSchema.parse(studyPlan) } : {}),
    ...(mockHistory ? { mockHistory } : {}),
  };
  return JSON.stringify(payload, null, 2);
}

export function parseProgressBackup(raw: string): ParseBackupResult {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ok: false, error: "File is not valid JSON" };
  }

  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return { ok: false, error: "Backup root must be a JSON object" };
  }

  const record = data as Record<string, unknown>;

  if (typeof record.schemaVersion === "number" && record.schemaVersion > BACKUP_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Unsupported future backup version (${record.schemaVersion})`,
    };
  }

  if (typeof record.version === "number" && record.version > 1) {
    return {
      ok: false,
      error: `Unsupported future progress version (${record.version})`,
    };
  }

  const envelope = ProgressBackupSchema.safeParse(data);
  if (envelope.success) {
    const progress = migrateProgress(envelope.data.progress);
    const studyPlan = envelope.data.studyPlan ?? null;
    return {
      ok: true,
      progress,
      studyPlan,
      migrated: false,
      entryCount: Object.keys(progress.entries).length,
      ...(envelope.data.mockHistory ? { mockHistory: envelope.data.mockHistory } : {}),
    };
  }

  // Envelope with a legacy/v0 studyPlan field: migrate studyPlan if present
  if (record.app === BACKUP_APP && record.schemaVersion === BACKUP_SCHEMA_VERSION && "studyPlan" in record) {
    const withoutPlan = ProgressBackupSchema.safeParse({ ...record, studyPlan: undefined });
    if (withoutPlan.success) {
      const migratedPlan = migrateStudyPlan(record.studyPlan);
      if (migratedPlan !== null || record.studyPlan === null) {
        const progress = migrateProgress(withoutPlan.data.progress);
        return {
          ok: true,
          progress,
          studyPlan: migratedPlan,
          migrated: true,
          entryCount: Object.keys(progress.entries).length,
        };
      }
    }
  }

  // Migrate raw v1 Progress object (without backup envelope)
  const rawV1 = ProgressSchema.safeParse(data);
  if (rawV1.success) {
    return {
      ok: true,
      progress: migrateProgress(rawV1.data),
      studyPlan: null,
      migrated: true,
      entryCount: Object.keys(rawV1.data.entries).length,
    };
  }

  // Migrate legacy v0 progress object (missing optional fields)
  if (!("app" in record) && !("schemaVersion" in record)) {
    const legacy = LegacyV0Schema.safeParse(data);
    if (legacy.success) {
      const migratedEntries: Record<string, Entry> = {};
      for (const [id, item] of Object.entries(legacy.data.entries)) {
        const streak = item.streak ?? 0;
        const attempts = item.attempts ?? item.correct + item.wrong;
        migratedEntries[id] = EntrySchema.parse({
          attempts,
          correct: item.correct,
          wrong: item.wrong,
          streak,
          lastAnswered: item.lastAnswered ?? 0,
          lastCorrect: item.lastCorrect ?? streak > 0,
        });
      }
      const migrated = migrateProgress(ProgressSchema.parse({ version: 1, entries: migratedEntries }));
      return {
        ok: true,
        progress: migrated,
        studyPlan: null,
        migrated: true,
        entryCount: Object.keys(migrated.entries).length,
      };
    }
  }

  const firstIssue = envelope.error.issues[0];
  const detail = firstIssue ? `${firstIssue.path.join(".") || "root"}: ${firstIssue.message}` : "Invalid backup format";
  return { ok: false, error: detail };
}

export function downloadProgressBackup(
  progress: Progress,
  now: Date = new Date(),
  studyPlan: StudyPlan | null = null,
  mockHistory?: MockHistoryEntry[],
): void {
  const json = serializeProgressBackup(progress, now, studyPlan, mockHistory);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const day = now.toISOString().slice(0, 10);
  const a = document.createElement("a");
  a.href = url;
  a.download = `einbuergerung-trainer-backup-${day}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
