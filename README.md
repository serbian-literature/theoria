# Theoria

Static Serbian-first reading room for nonfiction prose in the Serbian tradition, including theoretical and critical writings, essays, travel writing, memoirs, autobiographies, biographies and correspondence.

- Serbian texts, with the current catalogue at `corpus/catalogue.json` and UTF-8 originals at `corpus/sr/<id>.txt`.
- Find authors and works by title, subject or author name, with bibliographic provenance and OCR-draft warnings.
- English and parallel reading modes unlock per work after a complete English TXT is published and recorded in the catalogue. No excerpt or incomplete draft is considered a translation.
- Serve locally with `python3 -m http.server 8000`; open http://localhost:8000/.
- GitHub Pages: Settings → Pages → Deploy from a branch → main, / (root) → Save.

Textual source attribution and rights notes are included per work in the corpus catalogue. The collection aims to reproduce public-domain authorial texts; source transcription contributions may be CC BY-SA. Modern translations with unresolved separate rights are excluded. Incomplete texts and OCR drafts are marked, and scholarly review is still needed.

Browse separate **Categories** (broad subject families with overlapping subcategories), **Concepts** (ideas represented only by bilingual source quotations), and **Debates** (specific opposing propositions from different authors’ own works). Concepts have no editorial definitions; three dots indicate sentence cuts. The evidence indexes are in `corpus/concepts.json` and `corpus/polemics.json`. They are working research indexes, expanded as texts are collated; only actual passages and correctly attributed claims qualify. Yellow tags are reserved for OCR uncertainty; a separate cool-toned tag denotes an unavailable English translation. Edition comments are bilingual, and English hover annotations provide missing reader context rather than dictionary definitions.

The Works page also includes a chronological view. It distinguishes original publication, signed or spoken dates, bibliographic references, date ranges, and known edition years; edition dates do not establish first publication or copyright status. Each dated timeline year has two concise source-linked events: one from Serbian history and one from world history. The Writers page uses the curated `corpus/authors.json` registry and locally stored, credited historical portraits (or an explicitly identified commemorative portrait) and attributed, licensed biography excerpts with links to relevant sources. The split reader synchronizes the relative scrolling position of both texts. Serbian display formatting removes probable hard wraps conservatively without altering the downloadable original TXT.

Writer pages link to verified collected publications where catalogue works belong to a shared edition; a publication displays only works available in Theoria. Sources and posthumous edition dates are recorded in `corpus/publications.json`. Concepts and debates can be filtered by categories derived from their source works. The interface uses genuine public-domain or explicitly licensed Serbian paintings, credited in the About page’s Design section; no generated artwork.

The Serbian interface defaults to Cyrillic and can be switched to Latin or English. Search accepts either Serbian script. Original-script TXT remains canonical; reading-script controls are a display aid and protect identifiable foreign and historical forms. Use the original script for exact quotation. Serbian chronology labels use ordinal-year punctuation. Typography is served from openly licensed font files; see fonts/FONT-CREDITS.md for authors, licences and sources.

The homepage features a fresh selection from a curated non-repeating gallery of source-linked historical Serbian paintings at each new page load. Reproduction credits appear in the Design section. The About description links directly to the reading, conceptual, debate, category and chronological views. Biographies consist of two source-exact attributed paragraphs. Each work has a current edition citation and, when relevant, a separate earlier digital-transcription source.


## Academic research features

- Content-addressed digital paragraph links, exact quotation copying, and
  immutable Git line references for version-verified texts; see
  [citation and version methodology](corpus/citation-methodology.md).
- A facsimile link when a documented scanned edition is available, separate
  from transcription-only sources and generic PDFs.
- Curated cross-author mentions and citations in `corpus/references.json`, with
  exact source quotation links. English extracts appear only when matched to
  the corresponding translation.
- Dedicated full-text search (`#pretraga`) for Serbian Cyrillic/Latin and
  English, with direct passage links, cancelable bounded-concurrency loading,
  and RIS, BibTeX and TXT bibliographic export for one work, chosen results,
  or the entire catalogue. The search page uses Đura Jakšić's *Girl in Blue*.
- [Selection and corpus sources](corpus/collection-sources.json) are listed in
  a separate About card, along with the selection criteria and provenance.

When editing or adding texts, record their exact immutable Git revision in
`corpus/text-versions.json` after the commit containing the text has been created;
the helper `scripts/update_text_versions.py` verifies changed files against that
commit. Always preserve the source text's historical orthography, original
annotations and verified bibliographic provenance. Do not count acquisition
leads or unverified OCR as completed works.
