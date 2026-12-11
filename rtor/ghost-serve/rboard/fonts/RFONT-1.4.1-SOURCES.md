# RFONT 1.3 · sources of the added glyphs

Base: RFONT 1.2, the OFL-metadata build (sha256 9fc2d371532bb77cd6e8f20a0ca61f7385feffd3a39170dcde814d6902d76650). All 3,773 base glyphs, outlines, metrics, hinting and GSUB/GPOS/GDEF are kept byte-identical. 4,112 glyphs were appended, for a total of 7,885 glyphs and 7,604 codepoints. 1,513 of them close every gap in the 3,340-character ThundR test set; the other 2,599 complete the symbol and emoji blocks (U+2190–23FF, 25A0–27BF, 27F0–2BFF, 1F000–1FAFF and every single-codepoint Noto Emoji).

Base ingredients, unchanged from 1.2: IBM Plex Mono, Noto Sans Tagalog, Noto Sans Mayan Numerals, Noto Sans Old Italic, DejaVu Sans, and the RFONT Hybrid faces (BabelStone Mayan Numerals), each under the SIL OFL 1.1.

How the added glyphs were fitted: scaled to 1000 UPM, decomposed into plain TrueType quadratic outlines, and centred on the Plex Mono 600-unit cell (1 cell if the glyph fits, 2 cells if wider, shrunk only if wider than 2 cells). Emoji are monochrome Noto Emoji outlines, 2 cells wide, fitted inside 0.88 × 0.95 em and centred at y = 340. The added glyphs carry no hinting instructions. There are no color tables (COLR/CPAL/sbix/CBDT), so emoji show as black-and-white line art.

## DejaVu Sans Mono 2.37
- file: `DejaVuSansMono.ttf` · sha256 `b4a6c3e4faab8773f4ff761d56451646409f29abedd68f05d38c2df667d3c582`
- license: Bitstream Vera Fonts license + DejaVu changes in the public domain (free; a derivative may not be named "Bitstream Vera" or "DejaVu")
- from: https://github.com/dejavu-fonts/dejavu-fonts/releases/tag/version_2_37
- note: first pick for text symbols below U+1F000 (monospaced; matches the Plex Mono 600-unit cell after scaling)
- glyphs added: **492** (429 for the test set, 63 extra)
- codepoints: U+219A–U+219B, U+219F, U+21A1, U+21A5, U+21A7–U+21A8, U+21AB–U+21AF, U+21B4–U+21B5, U+21B8–U+21B9, U+21BC–U+21C3, U+21C5, U+21C7–U+21CF, U+21D5–U+21D9, U+21DC–U+21E5, U+21E7, U+21E9–U+21FF, U+2213, U+221B–U+221D, U+221F, U+222C–U+222D, U+2239–U+223B, U+2242, U+2244, U+2246, U+224D–U+2253, U+2256, U+2258–U+225E, U+2263, U+2266–U+2269, U+226D, U+2276–U+2279, U+227C–U+2281, U+228A–U+228B, U+228D, U+228F–U+2290, U+229D–U+22A1, U+22B2–U+22B3, U+22C5, U+22CF, U+22DA–U+22E1, U+22E4–U+22E9, U+22EF, U+2300–U+2306, U+230C–U+230F, U+2311–U+2315, U+2318, U+231C–U+231F, U+2325–U+2328, U+232B, U+2335, U+237D, U+2380–U+2383, U+2388–U+238B, U+23CE–U+23CF, U+2600–U+262F, U+2638–U+2664, U+2666–U+266C, U+2670–U+268B, U+2690–U+269C, U+26B0–U+26B1, U+2701–U+2704, U+2706–U+2708, U+270C–U+2712, U+2714–U+2727, U+2729–U+2735, U+2737–U+274B, U+274D, U+274F–U+2752, U+2756, U+275B–U+275E, U+2761–U+2775, U+2794, U+2798–U+27AF, U+27B1–U+27BE, U+27F7, U+2997–U+2998, U+29EB, U+29FA–U+29FB, U+2A2F, U+2A6A–U+2A6B, U+2B05–U+2B0D, U+2B12–U+2B1A

## DejaVu Sans 2.37
- file: `DejaVuSans.ttf` · sha256 `7da195a74c55bef988d0d48f9508bd5d849425c1770dba5d7bfc6ce9ed848954`
- license: Bitstream Vera Fonts license + Arev license + DejaVu changes in the public domain (free)
- from: same release
- note: already an RFONT 1.2 ingredient; second pick for text symbols
- glyphs added: **520** (144 for the test set, 376 extra)
- codepoints: U+2214, U+2216, U+2221–U+2222, U+2224–U+2226, U+222E–U+2233, U+223E–U+2240, U+226A–U+226B, U+228C, U+22A6–U+22B1, U+22B6–U+22B7, U+22B9–U+22C1, U+22C7, U+22CB–U+22CC, U+22D2–U+22D9, U+22EA–U+22EE, U+22F0–U+22FF, U+2307, U+2324, U+232C, U+2387, U+2394, U+23E3, U+23E5, U+23E8, U+2630–U+2637, U+268C–U+268F, U+269E–U+269F, U+26A2–U+26AF, U+26B2–U+26B8, U+26C0–U+26C3, U+26E2, U+2776–U+2793, U+27F0–U+27F4, U+27F8–U+28FF, U+2906–U+2907, U+290A–U+290B, U+2940–U+2941, U+2983–U+2984, U+29CE–U+29D5, U+2A01–U+2A02, U+2A0C–U+2A1C, U+2A7D–U+2AA0, U+2AAE–U+2ABA, U+2AF9–U+2AFA, U+2B00–U+2B04, U+2B1F–U+2B24, U+2B53–U+2B54

## Noto Sans Symbols 2 2.008
- file: `NotoSansSymbols2-Regular.ttf` · sha256 `7d5fb73b7ca67a6798101741f5d280a3d016a56a197afcd4199dbb57b4b82a21`
- license: SIL OFL 1.1
- from: https://github.com/google/fonts/tree/main/ofl/notosanssymbols2
- glyphs added: **1029** (166 for the test set, 863 extra)
- codepoints: U+2316, U+231A–U+231B, U+237B, U+237E–U+237F, U+23E9–U+23EA, U+23ED–U+23EF, U+23F1–U+23FF, U+26BD–U+26BF, U+26C4–U+26CD, U+26CF–U+26E1, U+2700, U+270B, U+2753, U+2757, U+275F–U+2760, U+2981, U+29BF, U+2B1B–U+2B1E, U+2B25–U+2B2F, U+2B4D–U+2B52, U+2B55–U+2B73, U+2B76–U+2B95, U+2B97–U+2BFD, U+2BFF, U+1F000–U+1F003, U+1F005–U+1F02B, U+1F030–U+1F093, U+1F0A0–U+1F0AE, U+1F0B1–U+1F0BF, U+1F0C1–U+1F0CE, U+1F0D1–U+1F0F5, U+1F10D–U+1F10F, U+1F16D–U+1F16F, U+1F1AD, U+1F322–U+1F323, U+1F394–U+1F395, U+1F398, U+1F39C–U+1F39D, U+1F3F1–U+1F3F2, U+1F3F6, U+1F4FE, U+1F53E–U+1F545, U+1F568–U+1F56E, U+1F571–U+1F572, U+1F57B–U+1F586, U+1F588–U+1F589, U+1F58E–U+1F58F, U+1F591–U+1F594, U+1F597–U+1F5A3, U+1F5A6–U+1F5A7, U+1F5A9–U+1F5B0, U+1F5B3–U+1F5BB, U+1F5BD–U+1F5C1, U+1F5C5–U+1F5D0, U+1F5D4–U+1F5DB, U+1F5DF–U+1F5E0, U+1F5E2, U+1F5E4–U+1F5E7, U+1F5E9–U+1F5EE, U+1F5F0–U+1F5F2, U+1F5F4–U+1F5F9, U+1F650–U+1F67B, U+1F6C6–U+1F6CA, U+1F6D3–U+1F6D4, U+1F6E6–U+1F6E8, U+1F6EA, U+1F6F1–U+1F6F2, U+1F774–U+1F776, U+1F77B–U+1F7D9, U+1F800–U+1F80B, U+1F810–U+1F847, U+1F850–U+1F859, U+1F860–U+1F887, U+1F890–U+1F8AD, U+1F8B0–U+1F8B1, U+1F900–U+1F90B, U+1F93B, U+1F946, U+1FA00–U+1FA53, U+1FA60–U+1FA6D

## Noto Sans Symbols 2.003
- file: `NotoSansSymbols[wght].ttf, instanced at wght 400` · sha256 `f7e7e04b4a24b6c78893d50cbfd2b2f6cae49617ab047bfef668d252adb128f7`
- license: SIL OFL 1.1
- from: https://github.com/google/fonts/tree/main/ofl/notosanssymbols
- glyphs added: **373** (39 for the test set, 334 extra)
- codepoints: U+2317, U+2322–U+2323, U+2329–U+232A, U+232D–U+2334, U+237C, U+2384–U+2386, U+238C–U+2393, U+2396–U+239A, U+23AF, U+23BE–U+23CD, U+23D0–U+23DB, U+23E2, U+23E4, U+23E6–U+23E7, U+24C2, U+269D, U+26B9–U+26BC, U+26CE, U+26E3–U+26FF, U+2921–U+2922, U+1F100–U+1F10C, U+1F110–U+1F16C, U+1F172–U+1F17D, U+1F180–U+1F18D, U+1F18F–U+1F190, U+1F19B–U+1F1AC, U+1F546–U+1F548, U+1F54F, U+1F700–U+1F773

## Noto Sans Math 3.000
- file: `NotoSansMath-Regular.ttf` · sha256 `3f495fe933c06786e4d5f6d86b8ee70b6753a68ee3b9d87528726de0f6e2c47d`
- license: SIL OFL 1.1
- from: https://github.com/google/fonts/tree/main/ofl/notosansmath
- glyphs added: **438** (1 for the test set, 437 extra)
- codepoints: U+2900–U+2905, U+2908–U+2909, U+290C–U+2920, U+2923–U+293F, U+2942–U+2980, U+2982, U+2985–U+2986, U+2989–U+2996, U+2999–U+29A2, U+29A4–U+29B7, U+29B9–U+29BE, U+29C0–U+29CD, U+29D6–U+29EA, U+29EC–U+29F9, U+29FC–U+29FF, U+2A03–U+2A04, U+2A07–U+2A0B, U+2A1D–U+2A2E, U+2A30–U+2A69, U+2A6C–U+2A7C, U+2AA1–U+2AAD, U+2ABB–U+2AF8, U+2AFB–U+2AFF, U+2B30–U+2B4C, U+2BFE, U+3030

## Noto Emoji (monochrome) 3.002
- file: `NotoEmoji[wght].ttf, instanced at wght 500` · sha256 `de6c18832938afc99caf132b39d6a30a19bac7f2e812e28db2535b4608d27551`
- license: SIL OFL 1.1
- from: https://github.com/google/fonts/tree/main/ofl/notoemoji
- note: first pick for every codepoint at or above U+1F000 and for emoji the text fonts lack. Black-and-white outlines only (no color tables), 2 cells (1200 units) wide. Single codepoints only: ZWJ sequences, skin tones and flags are not composed.
- glyphs added: **1259** (733 for the test set, 526 extra)
- codepoints: U+23EB–U+23EC, U+23F0, U+2705, U+270A, U+2728, U+274E, U+2754–U+2755, U+2795–U+2797, U+27B0, U+27BF, U+303D, U+3297, U+3299, U+1F004, U+1F0CF, U+1F170–U+1F171, U+1F17E–U+1F17F, U+1F18E, U+1F191–U+1F19A, U+1F1E6–U+1F1FF, U+1F201–U+1F202, U+1F21A, U+1F22F, U+1F232–U+1F23A, U+1F250–U+1F251, U+1F300–U+1F321, U+1F324–U+1F393, U+1F396–U+1F397, U+1F399–U+1F39B, U+1F39E–U+1F3F0, U+1F3F3–U+1F3F5, U+1F3F7–U+1F4FD, U+1F4FF–U+1F53D, U+1F549–U+1F54E, U+1F550–U+1F567, U+1F56F–U+1F570, U+1F573–U+1F57A, U+1F587, U+1F58A–U+1F58D, U+1F590, U+1F595–U+1F596, U+1F5A4–U+1F5A5, U+1F5A8, U+1F5B1–U+1F5B2, U+1F5BC, U+1F5C2–U+1F5C4, U+1F5D1–U+1F5D3, U+1F5DC–U+1F5DE, U+1F5E1, U+1F5E3, U+1F5E8, U+1F5EF, U+1F5F3, U+1F5FA–U+1F64F, U+1F680–U+1F6C5, U+1F6CB–U+1F6D2, U+1F6D5–U+1F6D7, U+1F6DC–U+1F6E5, U+1F6E9, U+1F6EB–U+1F6EC, U+1F6F0, U+1F6F3–U+1F6FC, U+1F7E0–U+1F7EB, U+1F7F0, U+1F90C–U+1F93A, U+1F93C–U+1F945, U+1F947–U+1F9FF, U+1FA70–U+1FA7C, U+1FA80–U+1FA88, U+1FA90–U+1FABD, U+1FABF–U+1FAC5, U+1FACE–U+1FADB, U+1FAE0–U+1FAE8, U+1FAF0–U+1FAF8

## Noto Sans 2.015
- file: `NotoSans[wdth,wght].ttf, instanced at wght 400 / wdth 100` · sha256 `bfb7bb691513f12e734dc346c03a03f784912432d7e3fa8e56efcf906fe86b3d`
- license: SIL OFL 1.1
- from: https://github.com/google/fonts/tree/main/ofl/notosans
- note: only source with U+20C0 SOM SIGN
- glyphs added: **1** (1 for the test set, 0 extra)
- codepoints: U+20C0

The license texts ship alongside in `RFONT-1.3-licenses/`: `OFL-Noto.txt` (SIL OFL 1.1) and `LICENSE-DejaVu.txt` (Bitstream Vera, Arev and DejaVu).
RFONT 1.3 as a whole stays under the SIL Open Font License 1.1 (name IDs 13 and 14).

---
## RFONT 1.400 additions (t59u, 2026-12-02)
Base: RFONT 1.3.1 (sha256 12d1b122649f269372d20da8396dfe13a5c48e1d6ee2709e2fc0cdabba275e73). Output: RFONT-1.4.ttf sha256 7bd0f2f645ab5088a2188cdc6dd4500b9e739d8a26ba44b12185962c008b6d14; RFONT-1.4.woff2 sha256 e9ef6e8e68db1829380cbd03bcea85e33509a9152b1f7df98a6b9bfd1403f125.

| Source | Version | License | Range taken | Glyphs |
|---|---|---|---|---|
| Noto Sans Egyptian Hieroglyphs (Google; Copyright 2013 Google LLC) | 2.002 (github.com/notofonts/egyptian-hieroglyphs release) | SIL OFL 1.1 (OFL-Noto-Egyptian.txt) | U+13000–1342F, U+13441–13446 (6 controls) | 1,078 |
| UniHieroglyphica (Michel Suignard; Copyright (c) 2011-2025 Regents of the University of California) | v19 (2026), github.com/thesaurus-linguae-aegyptiae/unihieroglyphica | SIL OFL 1.1 (OFL-UniHieroglyphica.txt), Reserved Font Name "UniHieroglyphica" | U+13460–143FF (Ext-A), 32 other format controls | 4,027 |

The Reserved Font Name is not used: the result is named RFONT. Outlines were re-drawn through fontTools (decomposed, scaled, shifted); no instructions kept. Builder: /workspace/rfont14/build14.py.
Not included: Maya (no assigned Unicode; provisional U+15500–156EF), hieroglyph layout/rotation (variation selectors, control-character shaping).

---
## RFONT 1.401 additions (t60u, 2026-12-03) — Mayan Hieroglyphs, **PROVISIONAL**
Base: RFONT 1.4 (sha256 7bd0f2f645ab5088a2188cdc6dd4500b9e739d8a26ba44b12185962c008b6d14). Output: RFONT-1.4.1.ttf sha256 edf079036ba2925f9d6c89281f8a3a1c670639ef7f777235fbe331a6f54a61f7; RFONT-1.4.1.woff2 sha256 425eff58ce570090e77473803edc6f42d0771279e4be399a75335cc0eb71cd3f.

**Provisional status:** U+15500–156DC, U+156EC–156EF and U+156F0–1570F were provisionally assigned by UTC #189 (action 189-C51, L2/26-145R4 v1.81, 2026-10-27; SEW recommendation SEW-189-C1/A1 in L2/26-239). They are not in any released Unicode version and may move. U+15728 is from L2/26-146 / WG2 N5367 "Maya Hieroglyphs Extended-A" (draft, unassigned).

| Source | Version | License | Taken | Glyphs |
|---|---|---|---|---|
| Codical Mayan (Carlos Pallan, Andrew Glass, Céline Tamignaux, Nick Sahler; Copyright 2026) — the font embedded in the L2/26-145R4 proposal PDF (subset to the proposal's signs) | 1.004 | SIL OFL 1.1 (the OFL text is carried in the embedded font's name table; OFL-CodicalMayan.txt) | U+15500–156DC, 156EC–156EF, 156F0–1570F | 513 |
| ClassicMayan_V42 (author not stated), as embedded in WG2 N5367 | 1.000 (2025) | **NOT STATED** — no license or copyright in the font's name table | U+15728 (e) only | 1 |

- Extraction: the font files were read out of the public proposal PDFs (L2/26-145R4, N5367) with pypdf; no outlines were traced or redrawn by hand. Chart-cell → code point mapping parsed from the R4 text layer (chartmap.json, 513 cells; the Codical glyphs there sit at temporary Egyptian-block code points).
- **Licensing flags:** (1) The Codical Mayan name table declares OFL 1.1 and the copyright holders above; the font has a Reserved Font Name clause only if the upstream license names one (none was listed). The Codical Mayan Project (codicalmayan.org) has announced but not, as far as I could find, publicly released a font; this copy comes from the proposal PDF, so before any public distribution check with the project. (2) The U+15728 outline has no stated license: internal / provisional use only; remove it by building with INCLUDE_E=False in build141.py. (3) No chart-traced glyphs were used.
- Not included: other Extended-A signs (U+15720–), Classic-period signs, any OpenType shaping for Mayan format controls, color (COLR) layers (the font's color variants were not carried).
Builder: /workspace/rfont141/build141.py.
