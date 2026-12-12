[Français](README.md) | English

# Books and audiobooks (`ether.books`)

Ether content plugin providing dedicated **Books** (`media: "book"`) and **Audiobooks** (`media: "audiobook"`) libraries.

## Features

- **Curated Home shelves**: Popular this week, New and notable, Award winners, Series to start, genre shelves, Free classics, Quick listens (<6h), Epic listens (20h+), and Top rated.
- **Rich browse tabs**: Home, Browse, Authors, Narrators (Audiobooks), Series (ordered by book index), Genres, Awards (Books), By length (Audiobooks), Free classics, History, and To read / To listen.
- **Zero-config public catalogs + optional Hardcover enrichment**:
  - Open Library for trending books, curated subjects, author portraits, and live search.
  - Audible public catalog API (metadata only) for audiobook editions, narrators, runtimes, unabridged flags, series order, and square artwork.
  - Standard Ebooks for carefully typeset, direct-download public-domain EPUBs.
  - LibriVox for free public-domain audiobooks with multi-part chapter MP3 playback (`hints.parts`).
  - Optional Hardcover API token (`hardcover_token`) for community ratings, trending reads, awards, and series catalogs.
- **Strict release matching**:
  - Prefers direct public-domain files when available.
  - Searches configured Ether indexers (`7000,7020` for books, `3030` for audiobooks), checks debrid cache, inspects `release_files` to select exact `.epub` / `.cbz` / `.pdf` or `.m4b` / ordered `.mp3` files with explicit `file` / `fileIndex` / `fileHint`, and rejects abridged releases when unabridged editions are requested.
  - Supports `/ether/job/prepare` slow resolution when deep file inspection exceeds the 5-second `/resolve` deadline.
- **Incremental sync (`/changes`) & live facet expansion (`/expand`)**:
  - Keeps searched, expanded, and read/listened titles alive across syncs and hydrates full author, narrator, series, and genre catalogs on demand.

## Releasing

1. Bump `version` in `manifest.json`. Set `MIN_ETHER` to the oldest Ether release the new version needs. Optionally add a `## <version>` section to `CHANGELOG.md`.
2. Commit, then tag it: `git tag v<version> && git push origin v<version>`.
3. CI checks, tests and packs the plugin, and attaches `<id>-<version>.etherpkg` to a GitHub release.
4. The [ether-plugins](https://github.com/braedonsaunders/ether-plugins) marketplace picks up the release within the hour and opens a PR adding the version. Merge it, and Ether offers the update to every server that has the plugin installed.

## French editions

Select French in the catalog settings. Audiobooks use Audible France and French LibriVox recordings. Unknown and other languages are excluded, including from an existing catalog on its next synchronization. English remains the default for existing installs. French release matching requires an explicit FR/FRENCH/VFF/VFQ language marker; unknown language is rejected even with an ASIN match. A release title remains an indication, not audio inspection.

The French Open Library search selects an explicitly French print edition when one is returned; providers without confirmed French editions contribute no entries in this mode. This fork is separate from the official marketplace package; do not install both instances with the same plugin ID.

Validation: `node --experimental-strip-types --test tests/plugin.test.ts`, followed by the Ether CLI `plugin check`, `plugin test` and `plugin pack`.

## Additional audio sources and editions

Optional **Littérature Audio** (French public API) and **Internet Archive** (FR/EN LibriVox collection) provide ordered MP3 tracks through the existing host transport, permissions and cache. Disabled sources make no requests. The connection test reports failures for every enabled source.

**French first** places French results first. **Direct audio sources only** excludes metadata requiring an indexer search; a direct URL does not guarantee network availability. Audible remains metadata-only. Distinct recordings retain their own narrators and tracks even when they share a title.

Littérature Audio queries 4 or 8 books at a time and supports up to 100 tracks per book; incomplete books are excluded. Internet Archive checks up to 6 books per search. Metadata caches last 6 hours. Observe each recording's terms and licence, including non-commercial restrictions where specified by Littérature Audio.

AudioBookBay and Knaben use only Ether's configured **Jackett/Prowlarr** indexers: Torznab URL, API key and category `3030`. The plugin does not configure Jackett or require a dedicated scraper or external Stremio addon. Check the categories advertised by each indexer; an empty response does not prove its catalogue contains no audiobooks.

### Private libraries, feeds and addons

Additional sources are off by default, individually configurable and reported by the connection test. A working source no longer hides another source's failure.

| Source | Configuration and limits |
| --- | --- |
| Littérature Audio | Public API, 4–8 latest/search results, ordered tracks, 6-hour cache; respect each recording's licence. |
| Internet Archive | LibriVox collection only, 6 FR/EN results, one MP3 encoding, 6-hour cache; private/restricted items excluded. |
| Audiocité | HTTPS audio enclosures from its official feed, at most 16 episodes, 1-hour cache; unreachable feeds remain reported as failures. |
| Radio France | Supply an official HTTPS podcast feed authorized for your use, 16 separate episodes, 1-hour cache; no website scraping or restriction bypass. |
| Audiobookshelf | HTTPS server, library ID and secret read-only account token; 8 books per request, 15-minute cache; no progress writes to Audiobookshelf. |
| Audiobook addon | HTTPS `manifest.json`, `audiobook` catalogs, `catalog`/`meta` endpoints with direct audio chapters; 2 catalogs of 6 books, 1-hour cache. |

Explicitly grant Audiobookshelf/addon hosts through the plugin's network permissions. Ether's existing proxy/routing applies. Tokens remain in secrets and are attached at resolution only to the corresponding server, never to third-party CDNs. Imported libraries are shared with authorized Ether viewers: restrict the Audiobookshelf account to intended content. Private artwork requiring authentication is not published.

Configurable source priority uses `litteratureaudio,audiocite,librivox,archive,audiobookshelf,radiofrance,addon,audible,hardcover`. It ranks results without combining different narrations. Requests are bounded by these provider limits and Ether's runtime budgets; HTTP 429 and server errors trigger cooldowns. Catalogues are not exhaustive mirrors. Strict FR/EN excludes unknown languages; all languages retains them. Resync after changing filters and use the availability facet to distinguish direct audio from entries requiring an indexer. Ether's library deletion protections remain in effect.

The import protocol follows the public shape visible in [Vox](https://github.com/fspecii/vox-audiobooks), without copying its code or exposing Ether as an addon server. It does not make video Stremio addons compatible or resolve their magnets. Playback in Vox or VyseTV is not claimed. [VyseTV](https://gitlab.com/ayman707-ux/vysetv) uses its own scrapers; other providers were not copied without usable authorized sources.

Gutenberg retains EPUB support through Gutendex; no robot crawls its website to construct an audio catalog, respecting its [automated access policy](https://www.gutenberg.org/policy/robot_access.html). Check Radio France feed terms and permissions, particularly for public aggregation; this RSS connector does not use its keyed Open API. Credits and licences of Audiocité, Littérature Audio, LibriVox, Internet Archive, Radio France and Audiobookshelf remain applicable.

### Interface validation

![Sources and filters in a temporary instance](docs/screenshots/plugin-sources-reglages.png)

![Optional sources and priority](docs/screenshots/plugin-sources-optionnelles.png)

![Connection test in the WebUI](docs/screenshots/plugin-sources-connectivite.png)
