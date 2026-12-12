// Read-only Audiobookshelf library import; no progress is written to ABS.
import { fetchJson, kvGetJson, kvPutJson, storePartUrls } from "../cache.ts";
import {
  acceptsLanguage,
  clampSummary,
  fnv1aHex,
  normalizeLanguage,
} from "../text.ts";
import type { NormalizedEntry, PluginSettings } from "../types.ts";
interface Item {
  id?: string;
  mediaType?: string;
  isMissing?: boolean;
  isInvalid?: boolean;
  media?: {
    duration?: number;
    metadata?: {
      title?: string;
      language?: string;
      description?: string;
      authors?: Array<{ name: string }>;
      narrators?: string[];
      genres?: string[];
      publisher?: string;
      asin?: string;
    };
    tracks?: Array<{
      index?: number;
      title?: string;
      contentUrl?: string;
      mimeType?: string;
      duration?: number;
    }>;
  };
}
export function absBase(settings: PluginSettings): string {
  const base = settings.audiobookshelfUrl.replace(/\/+$/, "");
  return /^https:\/\/[^/@?#\s]+(?:\/[^?#\s]*)?$/.test(base) ? base : "";
}
function headers(): Record<string, string> {
  const token = ether.secret.get("audiobookshelf_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}
export function absMediaHeaders(
  url: string,
  settings: PluginSettings,
): Record<string, string> {
  const base = absBase(settings);
  return base && url.startsWith(base + "/s/item/") ? headers() : {};
}
function request<T>(path: string, settings: PluginSettings): T | null {
  const base = absBase(settings);
  if (!settings.enableAudiobookshelf || !base || !headers().Authorization)
    return null;
  return fetchJson<T>(base + path, {
    provider: "audiobookshelf",
    settings,
    headers: headers(),
    cacheKey: `abs:${fnv1aHex(base + ":" + headers().Authorization + path)}`,
    cacheTtlSec: 900,
  });
}
export function testAudiobookshelf(settings: PluginSettings): boolean {
  const data = request<{ libraries?: Array<{ id: string }> }>(
    "/api/libraries",
    settings,
  );
  return !!data?.libraries?.some(
    (l) => l.id === settings.audiobookshelfLibrary,
  );
}
export function mapAudiobookshelf(
  item: Item,
  settings: PluginSettings,
): NormalizedEntry | null {
  const m = item.media?.metadata;
  if (
    !item.id ||
    item.mediaType !== "book" ||
    item.isMissing ||
    item.isInvalid ||
    !m?.title ||
    !acceptsLanguage(m.language, settings.language)
  )
    return null;
  const tracks = [...(item.media?.tracks || [])].sort(
    (a, b) => (a.index || 0) - (b.index || 0),
  );
  const prefix = `/s/item/${encodeURIComponent(item.id)}/`;
  if (
    !tracks.length ||
    tracks.length > 500 ||
    tracks.some(
      (t) =>
        !t.contentUrl?.startsWith(prefix) ||
        /(?:\.{2}|%2e|\\|[\r\n])/i.test(t.contentUrl) ||
        !t.mimeType?.startsWith("audio/"),
    )
  )
    return null;
  const sourceId = `abs-${fnv1aHex(absBase(settings) + ":" + item.id)}`;
  const partUrls = tracks.map((t) => absBase(settings) + t.contentUrl);
  storePartUrls(sourceId, partUrls);
  kvPutJson(
    `abs:item:${sourceId}`,
    { base: absBase(settings), id: item.id },
    14 * 86400,
  );
  return {
    kind: "audiobooks",
    source: "audiobookshelf",
    sourceId,
    title: m.title,
    authors: m.authors || [],
    narrators: (m.narrators || []).map((name) => ({ name, role: "Narrator" })),
    genres: m.genres || [],
    curated: [],
    summary: clampSummary(m.description),
    language: normalizeLanguage(m.language),
    publisher: m.publisher,
    asin: m.asin,
    durationSec: item.media?.duration,
    partUrls,
    parts: tracks.map((t) => ({
      name: t.title || "Audio",
      mime: t.mimeType,
      durationSec: t.duration,
    })),
  };
}
export function fetchAudiobookshelfById(
  sourceId: string,
  settings: PluginSettings,
): NormalizedEntry | null {
  const saved = kvGetJson<{ base: string; id: string }>(`abs:item:${sourceId}`);
  if (!saved || saved.base !== absBase(settings)) return null;
  const item = request<Item>(
    `/api/items/${encodeURIComponent(saved.id)}?expanded=1`,
    settings,
  );
  return item ? mapAudiobookshelf(item, settings) : null;
}
export function fetchAudiobookshelf(
  settings: PluginSettings,
  query = "",
): NormalizedEntry[] {
  if (!settings.enableAudiobookshelf || !settings.audiobookshelfLibrary)
    return [];
  const path = `/api/libraries/${encodeURIComponent(settings.audiobookshelfLibrary)}`;
  const page = query
    ? request<{ book?: Array<{ libraryItem: Item }> }>(
        `${path}/search?q=${encodeURIComponent(query)}&limit=8`,
        settings,
      )
    : null;
  const items = query
    ? page?.book?.map((b) => b.libraryItem)
    : request<{ results?: Item[] }>(`${path}/items?limit=8&page=0`, settings)
        ?.results;
  return (items || [])
    .slice(0, 8)
    .map((i) =>
      i.id
        ? request<Item>(
            `/api/items/${encodeURIComponent(i.id)}?expanded=1`,
            settings,
          )
        : null,
    )
    .map((i) => (i ? mapAudiobookshelf(i, settings) : null))
    .filter((i): i is NormalizedEntry => i !== null);
}
