// Optional Vox-style audiobook catalogue protocol, using owner-granted hosts.
import { fetchJson, storePartUrls } from "../cache.ts";
import {
  acceptsLanguage,
  clampSummary,
  fnv1aHex,
  normalizeLanguage,
  safeHttpsUrl,
} from "../text.ts";
import type { NormalizedEntry, PluginSettings } from "../types.ts";
interface Meta {
  id?: string;
  name?: string;
  author?: string;
  narrator?: string;
  language?: string;
  poster?: string;
  description?: string;
  chapters?: Array<{ title?: string; url?: string; duration?: number }>;
}
interface Manifest {
  id?: string;
  catalogs?: Array<{
    id?: string;
    type?: string;
    extra?: Array<{ name?: string }>;
  }>;
}
export function addonBase(settings: PluginSettings): string {
  const raw = settings.addonManifestUrl
    .replace(/\/+$/, "")
    .replace(/\/manifest\.json$/, "");
  return /^https:\/\/[^/@?#\s]+(?:\/[^?#\s]*)?$/.test(raw) ? raw : "";
}
function headers(): Record<string, string> {
  const token = ether.secret.get("audiobook_addon_token");
  return token ? { Authorization: `Bearer ${token}` } : {};
}
export function addonMediaHeaders(
  url: string,
  settings: PluginSettings,
): Record<string, string> {
  const base = addonBase(settings);
  const origin = /^https:\/\/[^/]+/.exec(base)?.[0];
  return origin && (url === origin || url.startsWith(origin + "/"))
    ? headers()
    : {};
}
export function fetchAddonManifest(settings: PluginSettings): Manifest | null {
  const base = addonBase(settings);
  if (!settings.enableAddon || !base) return null;
  return fetchJson<Manifest>(`${base}/manifest.json`, {
    provider: "audiobook-addon",
    settings,
    headers: headers(),
    cacheKey: `addon:manifest:${fnv1aHex(base)}`,
    cacheTtlSec: 3600,
  });
}
export function mapAddonMeta(
  meta: Meta,
  settings: PluginSettings,
): NormalizedEntry | null {
  if (
    !meta.id ||
    !meta.name ||
    !acceptsLanguage(meta.language, settings.language)
  )
    return null;
  const chapters = meta.chapters || [];
  if (
    !chapters.length ||
    chapters.length > 500 ||
    chapters.some((c) => !safeHttpsUrl(c.url))
  )
    return null;
  const partUrls = chapters.map((c) => safeHttpsUrl(c.url)!);
  const sourceId = `addon-${fnv1aHex(addonBase(settings) + ":" + meta.id)}`;
  storePartUrls(sourceId, partUrls);
  return {
    kind: "audiobooks",
    source: "addon",
    sourceId,
    title: meta.name,
    language: normalizeLanguage(meta.language),
    summary: clampSummary(meta.description),
    authors: meta.author ? [{ name: meta.author, role: "Author" }] : [],
    narrators: meta.narrator ? [{ name: meta.narrator, role: "Narrator" }] : [],
    genres: [],
    curated: [],
    coverUrl: safeHttpsUrl(meta.poster),
    parts: chapters.map((c, i) => ({
      name: c.title || `Chapter ${i + 1}`,
      mime: /\.m4[ab](?:[?#]|$)/i.test(c.url || "")
        ? "audio/mp4"
        : "audio/mpeg",
      durationSec:
        Number.isFinite(c.duration) && c.duration! > 0 ? c.duration : undefined,
    })),
    partUrls,
  };
}
export function fetchAddon(
  settings: PluginSettings,
  query = "",
): NormalizedEntry[] {
  const base = addonBase(settings);
  const manifest = fetchAddonManifest(settings);
  if (!manifest?.id || !Array.isArray(manifest.catalogs)) return [];
  const result: NormalizedEntry[] = [];
  for (const catalog of manifest.catalogs
    .filter((c) => c.type === "audiobook" && c.id)
    .slice(0, 2)) {
    if (query && !catalog.extra?.some((e) => e.name === "search")) continue;
    const path = `${base}/catalog/audiobook/${encodeURIComponent(catalog.id!)}${query ? `/search=${encodeURIComponent(query)}` : ""}.json`;
    const page = fetchJson<{ metas?: Meta[] }>(path, {
      provider: "audiobook-addon",
      settings,
      headers: headers(),
      cacheKey: `addon:catalog:${fnv1aHex(path)}`,
      cacheTtlSec: 3600,
    });
    for (const brief of (Array.isArray(page?.metas) ? page.metas : []).slice(
      0,
      6,
    )) {
      if (typeof brief.id !== "string") continue;
      const detailPath = `${base}/meta/audiobook/${encodeURIComponent(brief.id)}.json`;
      const detail = brief.chapters?.length
        ? brief
        : fetchJson<{ meta?: Meta }>(detailPath, {
            provider: "audiobook-addon",
            settings,
            headers: headers(),
            cacheKey: `addon:meta:${fnv1aHex(detailPath)}`,
            cacheTtlSec: 3600,
          })?.meta;
      const entry = detail ? mapAddonMeta(detail, settings) : null;
      if (entry) result.push(entry);
    }
  }
  return result;
}
