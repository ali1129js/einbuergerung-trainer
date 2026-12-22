/** Parse ?q=<id> against a set of valid question IDs, returning null if missing or unknown. */
export function parseQuestionParam(
  search: string,
  validIds: ReadonlySet<string>,
): string | null {
  const query = search.startsWith("?") ? search.slice(1) : search;
  const raw = new URLSearchParams(query).get("q")?.trim();
  if (!raw) return null;
  return validIds.has(raw) ? raw : null;
}

/** Build a query string for a question ID (or "" when cleared). */
export function buildQuestionSearch(id: string | null): string {
  if (!id) return "";
  const params = new URLSearchParams();
  params.set("q", id);
  return `?${params.toString()}`;
}

/**
 * Read ?q=<id> from either window.location.search or a query suffix inside window.location.hash
 * (since the router uses hash URLs). Falls back to null if missing or invalid.
 */
export function readQuestionParamFromLocation(validIds: ReadonlySet<string>): string | null {
  if (typeof window === "undefined") return null;
  const fromSearch = parseQuestionParam(window.location.search, validIds);
  if (fromSearch) return fromSearch;
  const hash = window.location.hash;
  const qIdx = hash.indexOf("?");
  if (qIdx >= 0) {
    return parseQuestionParam(hash.slice(qIdx), validIds);
  }
  return null;
}

/** Sync ?q=<id> (or clear it) in window.location.search via replaceState. */
export function syncQuestionParam(id: string | null): void {
  if (typeof window === "undefined") return;
  const nextSearch = buildQuestionSearch(id);
  if (nextSearch === window.location.search) return;
  const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`;
  window.history.replaceState(null, "", nextUrl);
}
