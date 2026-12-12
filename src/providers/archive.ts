// Internet Archive's public APIs, restricted to the LibriVox collection.
import { fetchJson, storePartUrls } from "../cache.ts";
import {
  acceptsLanguage,
  clampSummary,
  normalizeLanguage,
  stableExternalId,
} from "../text.ts";
import type { NormalizedEntry, PluginSettings } from "../types.ts";
interface ArchiveItem {
  is_dark?: boolean;
  metadata?: {
    title?: string;
    creator?: string | string[];
    description?: string | string[];
    language?: string | string[];
    collection?: string | string[];
    "access-restricted-item"?: string;
  };
  files?: Array<{
    name?: string;
    format?: string;
    title?: string;
    track?: string;
    length?: string;
    size?: string;
    private?: string;
  }>;
}
const strings = (v: string | string[] | undefined): string[] =>
  Array.isArray(v) ? v : v ? [v] : [];
export function mapArchiveItem(
  id: string,
  data: ArchiveItem,
  settings: PluginSettings,
): NormalizedEntry | null {
  const m = data.metadata;
  if (
    !m?.title ||
    data.is_dark ||
    m["access-restricted-item"] === "true" ||
    !strings(m.collection).includes("librivoxaudio")
  )
    return null;
  const language = strings(m.language).map(normalizeLanguage).find(Boolean);
  if (!acceptsLanguage(language, settings.language)) return null;
  const files = (data.files || []).filter(
    (f) => f.name && /\.mp3$/i.test(f.name) && f.private !== "true",
  );
  // Prefer one encoding consistently; derivative VBR and original tracks must not repeat.
  const vbr = files.filter((f) => f.format === "VBR MP3");
  const selected = (
    vbr.length
      ? vbr
      : files.filter((f) => f.format === "MP3" || f.format === "128Kbps MP3")
  ).sort(
    (a, b) =>
      (Number(a.track) || 0) - (Number(b.track) || 0) ||
      a.name!.localeCompare(b.name!, "en", { numeric: true }),
  );
  if (!selected.length || selected.length > 500) return null;
  const partUrls = selected.map(
    (f) =>
      `https://archive.org/download/${encodeURIComponent(id)}/${encodeURIComponent(f.name!)}`,
  );
  const parts = selected.map((f) => ({
    name: f.title || f.name!,
    mime: "audio/mpeg",
    durationSec: Number(f.length) > 0 ? Number(f.length) : undefined,
    size: Number(f.size) > 0 ? Number(f.size) : undefined,
  }));
  const sourceId = stableExternalId("ia", id);
  storePartUrls(sourceId, partUrls);
  return {
    kind: "audiobooks",
    source: "archive",
    sourceId,
    title: m.title,
    summary: clampSummary(strings(m.description).join("\n")),
    authors: strings(m.creator).map((name) => ({ name, role: "Author" })),
    genres: ["Classics"],
    curated: ["Free classics"],
    publisher: "Internet Archive / LibriVox",
    language,
    coverUrl: `https://archive.org/services/img/${encodeURIComponent(id)}`,
    format: "mp3",
    parts,
    partUrls,
    directSources: [
      {
        url: partUrls[0],
        mime: "audio/mpeg",
        format: "mp3",
        label: "Internet Archive",
      },
    ],
  };
}
export function fetchArchiveById(
  id: string,
  settings: PluginSettings,
): NormalizedEntry | null {
  if (!settings.enableArchive || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,100}$/.test(id))
    return null;
  const data = fetchJson<ArchiveItem>(
    `https://archive.org/metadata/${encodeURIComponent(id)}`,
    {
      provider: "archive",
      settings,
      cacheKey: `ia:meta:${id}`,
      cacheTtlSec: 21600,
    },
  );
  return data ? mapArchiveItem(id, data, settings) : null;
}
export function fetchArchive(
  settings: PluginSettings,
  query = "",
): NormalizedEntry[] {
  if (!settings.enableArchive) return [];
  const lang =
    settings.language === "fr"
      ? " AND language:(fre OR fra OR french)"
      : settings.language === "en"
        ? " AND language:(eng OR english)"
        : "";
  const escaped = query
    .replace(/[\\"+\-!():^\[\]{}~*?\/]/g, " ")
    .trim()
    .slice(0, 200);
  const q = `collection:librivoxaudio AND mediatype:audio${lang}${escaped ? ` AND (title:("${escaped}") OR creator:("${escaped}"))` : ""}`;
  const data = fetchJson<{
    response?: { docs?: Array<{ identifier?: string }> };
  }>(
    `https://archive.org/advancedsearch.php?q=${encodeURIComponent(q)}&output=json&rows=6&fl%5B%5D=identifier`,
    {
      provider: "archive",
      settings,
      cacheKey: `ia:search:${q}`,
      cacheTtlSec: 21600,
    },
  );
  return (data?.response?.docs || [])
    .slice(0, 6)
    .map((d) => fetchArchiveById(d.identifier || "", settings))
    .filter((e): e is NormalizedEntry => e !== null);
}
