# Theoria

Static Serbian-first reading room for theoretical works in the Serbian tradition.

- Serbian texts, with the current catalogue at `corpus/catalogue.json` and UTF-8 originals at `corpus/sr/<id>.txt`.
- Find authors and works by title, subject or author name, with bibliographic provenance and OCR-draft warnings.
- English and parallel reading modes unlock per work after a complete English TXT is published and recorded in the catalogue. No excerpt or incomplete draft is considered a translation.
- Serve locally with `python3 -m http.server 8000`; open http://localhost:8000/.
- GitHub Pages: Settings → Pages → Deploy from a branch → main, / (root) → Save.

Textual source attribution and rights notes are included per work in the corpus catalogue. The collection aims to reproduce public-domain authorial texts; source transcription contributions may be CC BY-SA. Modern translations with unresolved separate rights are excluded. Incomplete texts and OCR drafts are marked, and scholarly review is still needed.

Browse separate **Categories** (broad subject families with overlapping subcategories), **Concepts** (ideas represented only by bilingual source quotations), and **Debates** (specific opposing propositions from different authors’ own works). Concepts have no editorial definitions; three dots indicate sentence cuts. The evidence indexes are in `corpus/concepts.json` and `corpus/polemics.json`. They are working research indexes, expanded as texts are collated; only actual passages and correctly attributed claims qualify. Yellow tags are reserved for OCR uncertainty. Edition comments are bilingual, and English hover annotations provide missing reader context rather than dictionary definitions.

The Works page also includes a chronological view. It distinguishes original publication, signed or spoken dates, bibliographic references, date ranges, and known edition years; edition dates do not establish first publication or copyright status. Each timeline year has a short, source-linked historical event, prioritizing Serbian, Balkan, and then world history. The Writers page uses the curated `corpus/authors.json` registry and locally stored, credited historical portraits (or an explicitly identified commemorative portrait) and attributed, licensed biography excerpts with links to relevant sources. The split reader synchronizes the relative scrolling position of both texts. Serbian display formatting removes probable hard wraps conservatively without altering the downloadable original TXT.

Writer pages link to verified collected publications where catalogue works belong to a shared edition; a publication displays only works available in Theoria. Sources and posthumous edition dates are recorded in `corpus/publications.json`. Concepts and debates can be filtered by categories derived from their source works. The interface uses genuine public-domain paintings by Đorđe Krstić and Nadežda Petrović, credited in the footer; no generated artwork.

The Serbian interface defaults to Cyrillic and can be switched to Latin or English. Search accepts either Serbian script. Original-script TXT remains canonical; reading-script controls are a display aid and protect identifiable foreign and historical forms. Use the original script for exact quotation. Serbian chronology labels use ordinal-year punctuation. Typography is served from openly licensed font files; see fonts/FONT-CREDITS.md for authors, licences and sources.

The homepage features a fresh selection from a curated non-repeating gallery of source-linked historical Serbian paintings at each new page load. Reproduction credits appear in the Design section. The About description links directly to the reading, conceptual, debate, category and chronological views. Biographies consist of two source-exact attributed paragraphs. Each work has a current edition citation and, when relevant, a separate earlier digital-transcription source.
