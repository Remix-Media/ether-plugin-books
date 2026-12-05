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
