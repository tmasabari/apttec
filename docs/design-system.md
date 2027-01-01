# Aptwork.co Design System & Architecture Rationale

## Visual Concept — “From architecture to working products”

Aptwork.co is designed as a restrained, editorial **personal engineering portfolio and product showcase**—never a generic résumé template, agency claim, or badge wall.

### Principles
- **Clarity in the first viewport:** Immediately communicates who Sabarinathan Arthanari is, what Aptwork showcases, and direct next actions (**Explore products**, **Profile & résumé**, and direct launch to **Spoken English Beta**).
- **Distinct maturity tiers:**
  - **Featured Products** (`--bg`, white cards): Independent AI software, with explicit status pills (*Public beta*, *Private release · Beta planned*, *Private repo · Release pending*).
  - **Production-Proven Engineering** (`--surface-subtle`): Reusable enterprise libraries and developer utilities backed by public MIT/AGPL-3.0 repositories.
  - **AI Engineering Lab** (`--surface-lab` cool slate band + explicit maturity boundary notice): Local/edge inference benchmarks, upstream patch series, design baselines, and incubating experiments.
- **Zero fluff & zero third-party tracking:** No stock AI imagery, no trophy widgets, no external icon CDNs, no Google Fonts requests, no analytics cookies.
- **Progressive enhancement:** Server-rendered Jekyll HTML and pure CSS deliver the entire experience—including mobile navigation (`<details>`) and automatic light/dark mode (`prefers-color-scheme`)—with **zero JavaScript**. A <1 KB script (`assets/js/theme.js`) adds an optional persistent manual theme toggle.

## Wireframe Overview

### Desktop (≥ 900px)
```text
+----------------------------------------------------------------------+
| [A] Aptwork            Products  Engineering  AI Lab  Profile  [🌙]  |
+----------------------------------------------------------------------+
| Sabarinathan Arthanari · Aptwork.co          +---------------------+ |
| Enterprise AI & Cloud Architect              | At a glance         | |
| Building practical AI products...            | 21+ yrs · IT/arch   | |
| [Explore products →] [Profile & résumé]      | AI credentials      | |
| Direct launch: Spoken English · GitHub · LI  | Public Beta link    | |
+----------------------------------------------+---------------------+ |
| 01 · Featured Products                                               |
| +-------------------------------+----------------------------------+ |
| | [Spoken English Screenshot]   | Public beta · Product details    | |
| +-------------------------------+----------------------------------+ |
| | MediRecord (concept diagram)  | AIEngineering (workflow diagram) | |
| +-------------------------------+----------------------------------+ |
| 02 · Production-Proven Engineering (subtle band)                     |
| | AzureBlobAdapter              | AptTecReports                    | |
| | DBStudioLite (compact)                                           | |
| 03 · AI Engineering Lab (cool slate band + boundary notice)          |
| | [Benchmark chart] Citron-RDNA4 (featured lab beta)               | |
| | radiance-patches | Infer | InferMonitor | TinyRouter | TinyAgent | |
| 04 · Professional Profile (capabilities + credentials + résumé note) |
| 05 · Writing & Archive (existing posts preserved)                    |
| Contact CTA + Footer (LinkedIn, GitHub, SO, RSS, Family Journals)    |
+----------------------------------------------------------------------+
```

### Mobile (360px+)
```text
+---------------------------+
| [A] Aptwork     [🌙] [≡]  |
+---------------------------+
| Hero Title & Lead         |
| [Explore products →]      |
| [Profile & résumé]        |
| At-a-glance card          |
+---------------------------+
| Stacked single-col cards  |
| Footer (stacked groups)   |
+---------------------------+
```

## Reusable CSS Design Tokens (`assets/css/aptwork.css`)

| Token | Light | Dark | Purpose |
|---|---|---|---|
| `--bg` | `#f7f7f4` | `#101316` | Archival paper / deep slate page canvas |
| `--surface` | `#ffffff` | `#171b20` | Primary card & callout surface |
| `--surface-subtle` | `#efefe9` | `#1f252c` | Production band, tags, footer |
| `--surface-lab` | `#edf2f4` | `#131920` | AI Engineering Lab distinct surface |
| `--ink` | `#171a1c` | `#eceff1` | Primary text (≥14.9:1 on surface; ≥16:1 on canvas) |
| `--ink-secondary` | `#434c52` | `#bcc5cc` | Body text (≥7.5:1 contrast) |
| `--ink-muted` | `#586269` | `#98a4ad` | Captions & metadata (≥5:1 contrast) |
| `--accent` | `#0f4c5c` | `#6cc3d4` | Primary links, buttons, active markers |
| `--badge-beta-fg` | `#0c5434` | `#7ce0aa` | Public beta status badge |
| `--badge-planned-fg` | `#734007` | `#f2bf74` | Private / planned status badge |
| `--badge-production-fg` | `#0f4c5c` | `#7ad0e0` | Production-proven badge |
| `--badge-incubating-fg` | `#313661` | `#b8bef5` | Research / incubating badge |

## Accessibility & Performance Targets
- WCAG 2.2 AA contrast, `:focus-visible` outlines, skip link, semantic landmarks & headings, `prefers-reduced-motion`, `scroll-margin-top`.
- System font stack + inline SVG diagrams + single compressed WebP screenshot (`spoken-english-preview.webp`, ~20 KB) for near-instant LCP.
- Printable `/profile/` stylesheet via `@media print`.
