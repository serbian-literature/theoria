# Editorial approach to historical Serbian OCR

Theoria preserves the original authorial text and distinguishes a readable transcription from an OCR draft. OCR must not be presented as a critical edition.

1. **Find the best witness first.** Prefer complete existing digital transcriptions of the same edition; verify opening, closing and section boundaries. Preserve the link to the original edition. Where a digital edition omits an apparatus, identify the missing material explicitly instead of silently treating it as a complete facsimile.
2. **Use the appropriate recognition model.** For printed Serbian Cyrillic, compare the Tesseract Serbian model against a sample of original page images. Historical type, italic letters and diacritics need model-specific evaluation; a modern spelling dictionary is not ground truth for a nineteenth-century book.
3. **Correct only verifiable OCR confusions.** Mixed Latin/Cyrillic look-alike glyphs, merged and split words, line-end hyphens, rare letters such as ћ and ђ, and page furniture are recurrent errors. Change unambiguous script confusions in Cyrillic context; use a Serbian lexicon as positive evidence for word joins, not as a tool for replacing unfamiliar historical vocabulary. Retain spellings, dialect, citations, tables and verse. Fix ambiguous glyphs against page images or leave a visible uncertainty for editorial review.
4. **Collate and format.** Read each page in order against its cited source; use page geometry to recover real paragraphs, keep original chapter headings, and preserve notes. Remove duplicate running headers and printed page numerals, not real section numbering. A systematic first pass is not scholarly collation.
5. **Translate only complete readable works.** Prepare an accurate full English working translation and reread against the source, checking names, passages, quotations, notes and final words. Keep the entire UTF-8 text and English-specific annotations. A complete AI-assisted translation remains distinct from an independently reviewed scholarly edition.

Research references:
- Ilić et al., [SCyDia — OCR for Serbian Cyrillic with Diacritics](https://euralex.org/publications/scydia-ocr-for-serbian-cyrillic-with-diacritics/), EURALEX 2022: italic, diacritic and spacing difficulties; manual correction remains essential.
- [Serbian character segmentation and OCR evaluation](https://www.etran.rs/2020/ZBORNIK_RADOVA/Radovi_prikazani_na_konferenciji/121_RTI4.2.pdf), ETRAN 2020: clustered characters and rare Cyrillic letters.
- [Improving Text Recognition Accuracy for Serbian Legal Documents Using BERT](https://www.mdpi.com/2076-3417/15/2/615), Applied Sciences 2025: context and similarity for post-correction, with the limitations of automatic suggestions.
- [Montenegrin/Serbian Cyrillic 1.0](https://www.transkribus.org/models/montenegrinserbian-cyrillic-10): trained on late nineteenth-century and later printed material; reported validation results are not an accuracy guarantee for Theoria.
- [LibreOffice Serbian Hunspell dictionary](https://github.com/LibreOffice/dictionaries/tree/master/sr): used as a positive lexical check only.
