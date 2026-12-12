// Official publisher RSS enclosures only. Episodes remain separate recordings.
import { cacheGet, cachePut, fetchText, storePartUrls } from "../cache.ts";
import {
  acceptsLanguage,
  clampSummary,
  decodeXmlEntities,
  fnv1aHex,
  normalizeLanguage,
  safeHttpsUrl,
} from "../text.ts";
import type { NormalizedEntry, PluginSettings } from "../types.ts";
export const AUDIOCITE_FEED = "https://feeds2.feedburner.com/Audiocite";
export function radioFranceFeed(settings: PluginSettings): string {
  const url = settings.radioFranceFeed;
  return /^https:\/\/(?:radiofrance-podcast\.net|podcast\.radiofrance\.fr)\/[^\s#]*$/i.test(
    url,
  )
    ? url
    : "";
}
function tag(xml: string, name: string): string {
  const match = new RegExp(
    `<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`,
    "i",
  ).exec(xml);
  return decodeXmlEntities(
    (match?.[1] || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1"),
  ).trim();
}
function attrs(xml: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const m of xml.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g))
    result[m[1].toLowerCase()] = decodeXmlEntities(m[2] ?? m[3]);
  return result;
}
export function parseAudioRSS(
  xml: string,
  source: "audiocite" | "radiofrance",
  settings: PluginSettings,
): NormalizedEntry[] {
  if (
    xml.length > 2_000_000 ||
    /<!DOCTYPE|<!ENTITY/i.test(xml) ||
    !/<rss\b/i.test(xml)
  )
    return [];
  const language =
    normalizeLanguage(tag(xml.split(/<item[\s>]/i)[0], "language")) || "French";
  if (!acceptsLanguage(language, settings.language)) return [];
  const entries: NormalizedEntry[] = [];
  for (const m of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)) {
    const title = tag(m[1], "title"),
      enclosure = attrs(/<enclosure\b([^>]*)\/?\s*>/i.exec(m[1])?.[1] || "");
    const url = safeHttpsUrl(enclosure.url);
    if (
      !title ||
      !url ||
      !/^audio\/(mpeg|mp4|x-m4a|aac|ogg)$/i.test(enclosure.type || "")
    )
      continue;
    // Never substitute arbitrary domains for the publisher's media.
    const allowed =
      source === "audiocite"
        ? /^https:\/\/(?:[^/]+\.)?audiocite\.net\//i
        : /^https:\/\/(?:[^/]+\.)?(?:radiofrance\.fr|radiofrance-podcast\.net)\//i;
    if (!allowed.test(url)) continue;
    const sourceId = `${source}-${fnv1aHex(tag(m[1], "guid") || url)}`;
    const rawDuration = tag(m[1], "itunes:duration");
    const durationSec =
      rawDuration.split(":").reduce((n, s) => n * 60 + Number(s), 0) ||
      undefined;
    storePartUrls(sourceId, [url]);
    entries.push({
      kind: "audiobooks",
      source,
      sourceId,
      title,
      language,
      authors: [],
      narrators: [],
      genres: [],
      curated: [],
      summary: clampSummary(tag(m[1], "description")),
      publisher: source === "audiocite" ? "Audiocité" : "Radio France",
      durationSec,
      format: enclosure.type === "audio/mpeg" ? "mp3" : "m4b",
      partUrls: [url],
      parts: [
        {
          name: title,
          mime: enclosure.type,
          durationSec,
          size:
            Number(enclosure.length) > 0 ? Number(enclosure.length) : undefined,
        },
      ],
    });
    if (entries.length >= 16) break;
  }
  return entries;
}
export function fetchAudioRSS(
  source: "audiocite" | "radiofrance",
  settings: PluginSettings,
  query = "",
): NormalizedEntry[] {
  if (
    source === "audiocite"
      ? !settings.enableAudiocite
      : !settings.enableRadioFrance
  )
    return [];
  if (settings.language === "en") return [];
  const url =
    source === "audiocite" ? AUDIOCITE_FEED : radioFranceFeed(settings);
  if (!url) return [];
  const key = `rssaudio:${source}:${fnv1aHex(url)}:${settings.language}`;
  let entries = cacheGet<NormalizedEntry[]>(key);
  if (!entries) {
    const response = fetchText(url, {
      provider: source,
      settings,
      headers: { Accept: "application/rss+xml, application/xml" },
    });
    entries =
      response?.status === 200
        ? parseAudioRSS(response.body, source, settings)
        : [];
    if (entries.length) cachePut(key, entries, 3600);
  }
  return entries.filter(
    (e) =>
      !query ||
      `${e.title} ${e.summary || ""}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
}
