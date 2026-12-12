// Public WordPress API; no HTML scraper and no background work when disabled.
import { fetchJson, storePartUrls } from "../cache.ts";
import { clampSummary, safeHttpsUrl, stableExternalId } from "../text.ts";
import type { NormalizedEntry, PluginSettings } from "../types.ts";

export const LITTERATURE_API = "https://www.litteratureaudio.com/wp-json/wp/v2";
interface Post {
  id: number;
  title?: { rendered?: string };
  content?: { rendered?: string };
  meta?: { stream?: string; duration?: number; items?: string[] };
  _embedded?: {
    "wp:term"?: Array<Array<{ taxonomy?: string; name?: string }>>;
    "wp:featuredmedia"?: Array<{ source_url?: string }>;
  };
}
function text(value = ""): string {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&#(x[0-9a-f]+|\d+);/gi, (_, n: string) => {
      const code =
        n[0].toLowerCase() === "x" ? parseInt(n.slice(1), 16) : Number(n);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
    })
    .replace(/&(?:rsquo|lsquo|apos);/g, "'")
    .replace(/&(?:ldquo|rdquo|quot);/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
function audioUrl(raw?: string): string | undefined {
  const url = safeHttpsUrl(raw);
  return url &&
    /^https:\/\/(?:www\.)?litteratureaudio\.com\/mp3\/[^?#]+\.mp3(?:\?.*)?$/i.test(
      url,
    )
    ? url
    : undefined;
}
export function mapLitteraturePost(
  post: Post,
  tracks: Post[],
): NormalizedEntry | null {
  if (!Number.isSafeInteger(post.id) || !text(post.title?.rendered))
    return null;
  const ordered = (post.meta?.items || []).map((s) => Number(s.split(":")[0]));
  const selected = ordered.length
    ? ordered.map((id) => tracks.find((t) => t.id === id))
    : [post];
  // Never publish a partial book as complete when a chapter is missing.
  if (!selected.length || selected.some((p) => !p || !audioUrl(p.meta?.stream)))
    return null;
  const parts = selected.map((p) => ({
    name: text(p!.title?.rendered),
    mime: "audio/mpeg",
    durationSec:
      p!.meta?.duration && p!.meta.duration > 0
        ? p!.meta.duration / 1000
        : undefined,
  }));
  const partUrls = selected.map((p) => audioUrl(p!.meta?.stream)!);
  const terms = (post._embedded?.["wp:term"] || []).flat();
  const names = (taxonomy: string) =>
    terms
      .filter((t) => t.taxonomy === taxonomy && t.name)
      .map((t) => text(t.name));
  const sourceId = stableExternalId("la", String(post.id));
  storePartUrls(sourceId, partUrls);
  return {
    kind: "audiobooks",
    source: "litteratureaudio",
    sourceId,
    title: text(post.title?.rendered),
    summary: clampSummary(text(post.content?.rendered)),
    authors: names("auteur").map((name) => ({ name, role: "Author" })),
    narrators: names("voix").map((name) => ({ name, role: "Narrator" })),
    genres: names("genre_livre"),
    curated: [],
    language: "French",
    format: "mp3",
    publisher: "Littérature Audio",
    coverUrl: safeHttpsUrl(
      post._embedded?.["wp:featuredmedia"]?.[0]?.source_url,
    ),
    durationSec:
      post.meta?.duration && post.meta.duration > 0
        ? post.meta.duration / 1000
        : undefined,
    parts,
    partUrls,
    directSources: [
      {
        url: partUrls[0],
        mime: "audio/mpeg",
        format: "mp3",
        label: "Littérature Audio",
      },
    ],
  };
}
function hydrate(post: Post, settings: PluginSettings): NormalizedEntry | null {
  const ids = (post.meta?.items || []).map((s) => s.split(":")[0]);
  if (ids.length > 100 || ids.some((id) => !/^\d+$/.test(id))) return null;
  const tracks = ids.length
    ? fetchJson<Post[]>(
        `${LITTERATURE_API}/station?include=${ids.join(",")}&per_page=100`,
        {
          provider: "litteratureaudio",
          settings,
          cacheKey: `la:tracks:${post.id}:${ids.join(",")}`,
          cacheTtlSec: 21600,
        },
      )
    : [];
  return tracks ? mapLitteraturePost(post, tracks) : null;
}
export function fetchLitteratureAudio(
  settings: PluginSettings,
  query = "",
): NormalizedEntry[] {
  if (!settings.enableLitteratureAudio || settings.language === "en") return [];
  const size = settings.catalogSize === "compact" ? 4 : 8;
  const posts = fetchJson<Post[]>(
    `${LITTERATURE_API}/posts?categories=1&per_page=${size}&_embed=wp:term,wp:featuredmedia&search=${encodeURIComponent(query)}`,
    {
      provider: "litteratureaudio",
      settings,
      cacheKey: `la:search:${size}:${query}`,
      cacheTtlSec: 21600,
    },
  );
  if (!Array.isArray(posts)) return [];
  return posts
    .slice(0, size)
    .map((p) => hydrate(p, settings))
    .filter((p): p is NormalizedEntry => p !== null);
}
export function fetchLitteratureById(
  id: string,
  settings: PluginSettings,
): NormalizedEntry | null {
  if (
    !settings.enableLitteratureAudio ||
    settings.language === "en" ||
    !/^la-\d+$/.test(id)
  )
    return null;
  const post = fetchJson<Post>(
    `${LITTERATURE_API}/posts/${id.slice(3)}?_embed=wp:term,wp:featuredmedia`,
    {
      provider: "litteratureaudio",
      settings,
      cacheKey: `la:post:${id}`,
      cacheTtlSec: 21600,
    },
  );
  return post ? hydrate(post, settings) : null;
}
