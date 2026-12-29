# Open gaps — SPC Tools (ranked; hydraulic relevance first)

Each gap: what is missing · why it is open · what would close it. Close by pairing two sources (CLAUDE.md).

| # | Gap | Why open | What would close it |
|---|-----|----------|---------------------|
| 4 | Tolerance class of the plain check plugs for thread-ring minor diameters | Only NBS H28 par. 4.7.2 states it (Z); Machinery's Handbook names the plug but not its class. Ring minor limits themselves are now in (two sources) | ASME B1.2-2025 (replaces 1983) Table 7 / par. 6.x |
| 6 | ISO 1179-2 Table 5 qualification torques | Standard not readable; the 2007, 2013 and 2022 previews all stop before Table 5 (2026-12-23) | ISO 1179-2:2022 PDF (Ed 3, current) |
| 8 | ORB (SAE J1926 / ISO 11926) plug torques | Makers disagree: 2026-12-23 Jiayuan, Cross Mfg and two Parker catalogues each print a different set | SAE J1926-3 PDF or two maker charts |
| 9 | BSPP plug torques | One source. 2026-12-02: Gates VSCH Form E chart (02/2024) gives one more set, units not stated. 2026-12-23: Hy-Tech / Rajdhani print one set in N·m (G 1/4 60–66, G 1/2 130–143) that matches neither Parker nor Gates; Spir Star is lower again | ISO 1179-4 PDF or a second maker chart that agrees with Gates and states units |
| 10 | 15 large UNJ 2A/2B rows | Not in readable B1.15 / B1.1-2024 extracts | ASME B1.15 PDF |
| 11 | Six unnamed B1.1-2024 2A min-PD corrections | Redline not public | ASME B1.1-2024 PDF |

| 12 | Thread-master UN gauge limits (X, W, setting-plug rules, ring minors) rest on ASME B1.2-1983 | ASME B1.2-2025 published (asme.org, edition watch 2026-12-02); not readable here. 2026-12-23: Fox Valley Metrology describes the changes (wear allowance on new GO plugs, e.g. 1/2-13 UNC-2B 0.4502–0.4505; larger tolerances on NOT GO plug major, NOT GO ring minor, truncated setting plugs; B1.30 rounding) but gives one size only — shown as a note, limits unchanged | ASME B1.2-2025 PDF, checked against the stored limits |
| 13 | ISO 965-1 Tables 1–5 are from the 2013 edition | ISO 965-1:2026 (Ed 5) published 2026-04. Foreword lists only additions (special tolerances, coated threads, Annex B, Td3), no table change. 2026-12-23: grade 6 cells of Tables 1–5 (0.5–6 mm pitch) compared with the Ed 5 preview, none differs; other grades not compared | ISO 965-1:2026 preview / PDF + one reproduction |
| 14 | General tolerances (ISO 2768-1 Tables 1–3) are from the 1989 edition | ISO 2768:2026 (Ed 2) replaced ISO 2768-1 on 2026-11-09. FDIS Foreword: broken-edge limits removed, scope linear and angular sizes only; tables not seen. 2026-12-23: two shop guides (Haizol, Arptech) say the f/m/c/v values are unchanged — secondary only; the scope (ANSI webstore) confirms distances are excluded. ISO/DIS preview shows no table values, so the app still labels its tables 1989 | ISO 2768:2026 preview / PDF + one reproduction |
| 15 | ISO 4406 scale numbers: 2021 table not seen | App table matches ISO 4406:2017 Table 1 cell for cell (iTeh sample, 2026-12-09); the 2021 Foreword lists only the PCM change; the free 2021 preview does not show Table 1 (2026-12-23) | ISO 4406:2021 preview + one reproduction |
| 16 | ASTM E140-26 tables | App uses the E140-07 values (Table 1 also in the 2017 Struers poster, Table 2 also in E140-12b). E140-26 replaced E140-12b(2019) in October 2026; the store page gives scope only | ASTM E140-26 preview showing Tables 1 and 2 |
| 17 | Z1.4 reduced inspection (Table II-C) and limit numbers (Table VIII) | Left out: Ac / Re gaps and the switching conditions need the current Z1.4 text; AQLSchemes alone is one source | MIL-STD-105E Table II-C page image compared with AQLSchemes, and a decision that it is wanted |

Permanently blank: DIN 405 (dropped).

## Closed
- 2026-12-29 (v86): hardness rows rebuilt from E140 (HRC 64 and the Rockwell B range were wrong); ISO 286 shafts r and s added;
  Z1.4 tightened plans, AQL 10 and special levels added.
- 2026-12-23 (v81), Harsh's decisions: #2 flank angles loaded from ISO 1502 Table 6 alone, labelled single-source (P = 1 also ISO 6698);
  #17 gauge pitch tolerance follows ISO 1502 Table 7, ±5 µm to 32 mm (GB/T 3934 prints ±4 to 14 mm).
- 2026-12-23 (v80): #1 ISO 1502 check / setting plug major and minor diameters — Table 10 (IS 2334:2001 page images) × ISO 6698:1989
  Tables 4–6 printed limits, all ten plugs. CORRECTION: TT, TZ, ZT, ZZ minor maxima had left out H/6 (0.1443 P too large).
- 2026-12-23 (v80): #16 ISO 6698:1989 read; pitch-diameter values equal the 1981 ones used before.
- 2026-12-23 (v79): #7 JIC -5 / -6 — Tompkins catalogue × Taipan, 14–15 and 18–20 ft-lb (steel). Conflicts recorded: SHF 15–16 for
  -5 (agrees on -6), Danfoss 26 for -6. Shown with its own source; no flats, no brass / stainless value.
- 2026-11-26 (v67): #12 X PD for 5 / 4-1/2 / 4 TPI — Machinery's Handbook 28th ed. Table 4 (explicit blank to 1-1/2 in) ×
  Thread Check p.52 × Royal Oak Gage: .0005 / .0006 / .0008 in the 1-1/2–4, 4–8, 8–12 in bands.
- 2026-11-26 (v67): #14 W for 7–4 TPI and above 12 in — H28 (1969) Table 6.9 × Thread Check p.52; placement and the
  "above 12 in ∝ D/12" footnote from MH 28 Table 4.
- 2026-11-26 (v67): #13 custom 12-UN / 16-UN product limits — LE = 9 pitches at every diameter (H28 1969 §2), except
  UNC / UNF twins (LE = D). Reproduces all 12-UN and 16-UN B1.1 rows to ≤ .0002 in (was up to .0006).
- 2026-11-26 (v67): #3 #4-48 UNF-2A LO full-form setting-plug major — current B1.2 rule (MH 28 Table 5 item 17 × H28 1969
  par. 4.6.3.2): max major, W plus, .1113–.1116; crest-width cap .1117 does not bind. H28 1963 Table III.13 (.1110–.1113)
  is the older edition — conflict recorded. Crest cap now applied in the calculator for fine pitches.
- 2026-11-26 (v67): #4 (part) GO / LO ring minor diameters — MH 28 Table 5 items 2, 4 × H28 1969 par. 4.5.1.3 / 4.5.2.3.
- 2026-11-22 (v64): B1.2 setting plugs — gauge-maker second source. PD nominals and W values confirmed by six current
  makers' charts (Hemco, Gage Assembly, Judge Tool, Thread Check 2026, Gage Crib — via Satureday; PMC/Mercury — own
  check). Makers publish no limit pairs or majors; those stay H28 + B1.2 rule (two publications). Chrome no longer needed.
