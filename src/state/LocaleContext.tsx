import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { applyLocale, loadLocale, saveLocale, STRINGS, type Locale, type UIStrings } from "@/lib/i18n";
import { browserKV, type KV } from "@/lib/storage";
import { useLand } from "@/state/LandContext";

interface Ctx {
  locale: Locale;
  t: UIStrings;
  setLocale: (locale: Locale) => void;
}

const LocaleCtx = createContext<Ctx | null>(null);

/** UI texts that name the selected Land. */
const LAND_TEXT = [
  "metaDescription",
  "brandSub",
  "homeEyebrow",
  "homeIntro",
  "practiceSetBrandenburg",
  "mockIntro",
] as const;

export function LocaleProvider({ children, kv }: { children: ReactNode; kv?: KV }) {
  const store = useMemo(() => kv ?? browserKV(), [kv]);
  const { land } = useLand();
  const [locale, setLocaleState] = useState<Locale>(() => loadLocale(store));

  useEffect(() => {
    applyLocale(locale);
    saveLocale(store, locale);
    if (land !== "Brandenburg") {
      const meta = document.querySelector('meta[name="description"]');
      meta?.setAttribute("content", STRINGS[locale].metaDescription.replaceAll("Brandenburg", land));
    }
  }, [locale, store, land]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
  }, []);

  const value = useMemo<Ctx>(() => {
    const base = STRINGS[locale];
    if (land === "Brandenburg") return { locale, t: base, setLocale };
    const t = { ...base };
    for (const key of LAND_TEXT) t[key] = base[key].replaceAll("Brandenburg", land);
    return { locale, t, setLocale };
  }, [locale, setLocale, land]);
  return <LocaleCtx.Provider value={value}>{children}</LocaleCtx.Provider>;
}

export function useLocale(): Ctx {
  const c = useContext(LocaleCtx);
  if (!c) throw new Error("useLocale outside LocaleProvider");
  return c;
}
