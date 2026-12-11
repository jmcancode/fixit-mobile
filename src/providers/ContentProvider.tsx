import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {AppState} from 'react-native';
import fallback from '@/content/fallback.json';
import {getContent} from '@/services/catalog';
import type {Content} from '@/types/models';

/**
 * Everything the app says that the owner might change (checklist, threshold,
 * plans and prices, FAQ, phone, links, feature flags) comes from fixit-server
 * (GET /v1/content, backed by Firestore fixitContent/*).
 *
 * The app ships a snapshot (src/content/fallback.json) so it works offline and
 * on first launch, fetches live content at start, and refetches when it comes
 * back to the foreground, at most every REFRESH_MS. An edit in Firestore reaches
 * people without an app update.
 */
const REFRESH_MS = 5 * 60 * 1000;
const FALLBACK = fallback as unknown as Content;

const ContentContext = createContext<Content>(FALLBACK);

function merge(base: Content, fresh: Partial<Content>): Content {
  const out = {...base} as Record<string, unknown>;
  for (const key of Object.keys(fresh)) {
    out[key] = {
      ...(base as unknown as Record<string, object>)[key],
      ...(fresh as Record<string, object>)[key],
    };
  }
  return out as unknown as Content;
}

export function ContentProvider({children}: {children: React.ReactNode}) {
  const [content, setContent] = useState<Content>(FALLBACK);
  const lastFetch = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (Date.now() - lastFetch.current < REFRESH_MS) return;
      lastFetch.current = Date.now();
      try {
        const fresh = await getContent();
        if (!cancelled) setContent(merge(FALLBACK, fresh));
      } catch {
        lastFetch.current = 0; // try again on the next foreground
      }
    };
    void load();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void load();
    });
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);

  return (
    <ContentContext.Provider value={content}>
      {children}
    </ContentContext.Provider>
  );
}

export const useContent = () => useContext(ContentContext);
