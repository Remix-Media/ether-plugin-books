// A work title is not a recording identity. Keep unknown editions separate.
import { normalizeLanguage, normalizeText } from "./text.ts";
export function recordingIdentity(input: {
  sourceId: string;
  asin?: string;
  language?: string;
  narrators?: string[];
  durationSec?: number;
  unabridged?: boolean;
  partUrls?: string[];
}): string {
  const language = normalizeLanguage(input.language) || "unknown";
  const narrators = (input.narrators || [])
    .map(normalizeText)
    .filter(Boolean)
    .sort()
    .join("|");
  const edition = input.asin
    ? `asin:${input.asin.toUpperCase()}`
    : input.partUrls?.length
      ? `tracks:${input.partUrls.join("|")}`
      : `source:${input.sourceId}`;
  return `${edition}:${language}:${narrators}:${input.unabridged ?? "unknown"}`;
}
