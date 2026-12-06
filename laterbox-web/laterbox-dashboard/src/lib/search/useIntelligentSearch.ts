// laterbox-web/src/lib/search/useIntelligentSearch.ts
'use client';

import { useEffect, useMemo, useState } from 'react';
import { getSupabaseClient } from '@/lib/supabase/client';
import type { LaterBoxItem } from '@/lib/supabase/types';
import { useAuth } from '@/lib/store/AuthContext';
import { useBilling } from '@/lib/store/BillingContext';
import { parseAmbiguousQuery, filterAndRankAmbiguousItems } from './ambiguousSearch';

type RemoteMatch = { item_id: string; score: number };
type AIResult = {
  success?: boolean;
  isAi?: boolean;
  rankedItemIds?: string[];
  parsedFilters?: { semanticKeywords?: string[] };
  correctedQuery?: string;
  suggestedQueries?: string[];
};

export type IntelligentSearchState = {
  ids: string[];
  isSearching: boolean;
  isAiRanked: boolean;
  suggestions: string[];
};

const remoteCache = new Map<string, { promise: Promise<string[]>; expiresAt: number }>();
const MAX_CACHE_ENTRIES = 60;

/** Account-scoped, RLS-protected shared web/iOS/macOS search index. */
async function serverMatches(query: string, userID: string): Promise<string[]> {
  const key = `${userID}:${query.toLowerCase()}`;
  const existing = remoteCache.get(key);
  if (existing && existing.expiresAt > Date.now()) return existing.promise;
  if (existing) remoteCache.delete(key);
  const pending = (async (): Promise<string[]> => {
    try {
      const { data, error } = await getSupabaseClient()
        .rpc('search_saved_items', { p_query: query.slice(0, 200), p_limit: 100 });
      if (error) throw error;
      return ((data || []) as RemoteMatch[]).map(row => row.item_id);
    } catch {
      remoteCache.delete(key);
      return [];
    }
  })();
  if (remoteCache.size >= MAX_CACHE_ENTRIES) remoteCache.delete(remoteCache.keys().next().value!);
  // Short TTL keeps newly synced items searchable across devices.
  remoteCache.set(key, { promise: pending, expiresAt: Date.now() + 30_000 });
  return pending;
}

/**
 * Local results appear immediately; cloud search enriches results after a
 * short debounce. Pro accounts additionally get meaning-based Gemini ranking.
 * Only IDs from the user's locally loaded library can be rendered.
 */
export function useIntelligentSearch(
  query: string,
  items: LaterBoxItem[],
  enabled = true,
  allowAi = true
): IntelligentSearchState {
  const { user } = useAuth();
  const { isPro } = useBilling();
  const [remote, setRemote] = useState<{
    query: string; userID: string | null; ids: string[];
    isSearching: boolean; isAiRanked: boolean; suggestions: string[];
  }>({ query: '', userID: null, ids: [], isSearching: false, isAiRanked: false, suggestions: [] });

  const normalized = query.trim().slice(0, 200);
  const userID = user?.id ?? null;
  const local = useMemo(() => {
    if (!normalized) return [];
    const parsed = parseAmbiguousQuery(normalized);
    return filterAndRankAmbiguousItems(items, parsed).map(result => result.item.id);
  }, [items, normalized]);

  useEffect(() => {
    if (!enabled || !normalized) return;
    let disposed = false;
    const timer = setTimeout(async () => {
      if (!disposed) setRemote({
        query: normalized, userID, ids: [], isSearching: true,
        isAiRanked: false, suggestions: []
      });
      const cloud = userID ? await serverMatches(normalized, userID) : [];
      if (disposed) return;
      setRemote({ query: normalized, userID, ids: cloud,
        isSearching: Boolean(isPro && userID && allowAi && normalized.length >= 3), isAiRanked: false, suggestions: [] });

      // The LLM is optional and never the only source of matches. Restrict
      // candidate data to 100 current, owned items; the API verifies Pro access.
      if (!isPro || !userID || !allowAi || normalized.length < 3) return;
      const candidates = items.filter(item => item.user_id === userID)
        .slice(0, 100).map(item => ({
          id: item.id, title: item.metadata?.title || item.title,
          type: item.type || '', url: item.url || '',
          domain: item.metadata?.domain || '',
          description: item.metadata?.description || item.text_content || '',
          created_at: item.created_at,
          note: item.note?.content || '',
          collections: (item.collections || []).map(c => c.name)
        }));
      try {
        const { data: { session } } = await getSupabaseClient().auth.getSession();
        if (!session?.access_token || disposed) return;
        const res = await fetch('/api/ai/search', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`
          },
          body: JSON.stringify({ query: normalized, items: candidates })
        });
        if (!res.ok) return;
        const ai = await res.json() as AIResult;
        if (disposed || !ai.success || !ai.isAi) return;
        const owned = new Set(candidates.map(item => item.id));
        const aiIds = (ai.rankedItemIds || []).filter(id => owned.has(id));
        const corrected = typeof ai.correctedQuery === 'string'
          ? ai.correctedQuery.trim().slice(0, 200) : '';
        const correctedCloud = corrected && corrected.toLowerCase() !== normalized.toLowerCase()
          ? await serverMatches(corrected, userID) : [];
        if (disposed) return;
        const suggestions = [...(corrected ? [corrected] : []), ...(ai.suggestedQueries || [])]
          .map(value => value.trim().slice(0, 100))
          .filter((value, index, arr) => value.length >= 3
            && value.toLowerCase() !== normalized.toLowerCase()
            && arr.findIndex(candidate => candidate.toLowerCase() === value.toLowerCase()) === index)
          .slice(0, 3);
        setRemote({
          query: normalized, userID, ids: [...aiIds, ...correctedCloud, ...cloud],
          isSearching: false, isAiRanked: true, suggestions
        });
      } catch {
        // Keep local and shared-index search functional offline.
      } finally {
        if (!disposed) setRemote(current => current.query === normalized && current.userID === userID
          ? { ...current, isSearching: false } : current);
      }
    }, 500);
    return () => { disposed = true; clearTimeout(timer); };
  }, [enabled, normalized, userID, isPro, allowAi, items]);

  return useMemo(() => {
    const active = enabled && remote.query === normalized && remote.userID === userID;
    const remoteIDs = active ? remote.ids : [];
    const owned = new Set(items.map(item => item.id));
    const seen = new Set<string>();
    const ids = [...remoteIDs, ...local].filter(id =>
      owned.has(id) && !seen.has(id) && (seen.add(id), true)
    );
    return {
      ids,
      isSearching: active ? remote.isSearching : false,
      isAiRanked: active ? remote.isAiRanked : false,
      suggestions: active ? remote.suggestions : []
    };
  }, [enabled, items, local, normalized, remote, userID]);
}
