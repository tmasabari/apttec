# Aptwork.co — Personal AI Product Showcase & Portfolio

Personal engineering portfolio and blog for **Sabarinathan Arthanari**, hosted on GitHub Pages with Jekyll (legacy safe-mode build compatible with Jekyll 3.10+).

Custom domain: `https://aptwork.co` (`CNAME`).

## Architecture & Preserved Routes

- **Homepage (`index.md` + `_layouts/home.html`):** Editorial product showcase covering featured AI products, production-proven engineering, the AI Engineering Lab, profile overview, and writing archive.
- **Professional Profile (`/profile/`, `profile.md`):** Dedicated readable & printable profile page reading highlighted projects from `_data/projects.yml`.
- **Single-source project catalog (`_data/projects.yml`):** Drives both the homepage cards and `/profile/` summary without duplicating metadata.
- **Design system (`assets/css/aptwork.css`, `docs/design-system.md`):** CSS custom properties, automatic light/dark theming, progressive-enhancement theme toggle (`assets/js/theme.js`), reduced-motion support, and print stylesheet.
- **Preserved independently (do not break or modify during portfolio updates):**
  - `CNAME` (`aptwork.co`)
  - `/SpokenEnglish/` — independent offline-first PWA (service worker scope, assets, storage, and deployment remain isolated)
  - `/atheraa/`, `/athitha/`, and `PROFILE_JOURNALS.md` — family profile & journal routes (see [PROFILE_JOURNALS.md](PROFILE_JOURNALS.md))
  - `_posts/` and `wp-content/` — existing blog posts and legacy media URLs

## Content Maintenance

### Adding or updating a project
Edit `_data/projects.yml`. Each entry supports:

```yaml
- slug: unique-id
  title: Project Name
  group: product        # product | production | lab
  featured: true        # true promotes larger card treatment
  classification: Short category label
  status: Public beta   # Accurate maturity label
  status_tone: beta     # beta | planned | production | incubating
  repo_visibility: public # public | private (never link to a private 404 repo)
  tagline: One-line value proposition.
  problem: Concise problem statement.
  delivers: What it actually delivers today.
  stack: [Tag1, Tag2]
  image: /assets/images/spoken-english-preview.webp  # Optional real screenshot (no user data)
  image_alt: Descriptive alt text
  image_width: 880
  image_height: 550
  image_caption: Source & qualification caption.
  diagram: medirecord   # Optional inline SVG key in _includes/diagram.html (used if no image)
  diagram_caption: Concept/architecture diagram caption.
  privacy_note: Optional privacy/release note.
  primary_cta_label: View on GitHub
  primary_cta_url: https://github.com/tmasabari/...
  primary_external: true
  secondary_links: []
  attribution_prefix: "Adapted from upstream"   # Optional for derived work
  attribution_label: "owner/repo"
  attribution_url: "https://github.com/owner/repo"
  evidence: []          # Optional qualified public benchmark bullets
  highlights: []        # Optional expandable <details> scope notes
```

Rules for public accuracy and privacy:
- Exclude forks and non-original repositories from original-work showcases; always attribute upstream projects when adapted or patched.
- Only publish real screenshots containing **zero personal or confidential data**.
- Never commit private emails, phone numbers, client/employer-confidential details, internal screenshots, health data, or an unredacted résumé.

### Adding real product screenshots
1. Capture a clean browser view with empty/sample state (no user data).
2. Resize and compress to WebP (`cwebp -q 84 -resize 880 0 input.png -o assets/images/<slug>.webp`).
3. Update `image`, `image_alt`, `image_width`, `image_height`, and `image_caption` in `_data/projects.yml`, and remove `diagram` if replacing a concept schematic.

### Updating profile & publishing an approved ATS résumé
1. Review and update `profile.md` and the `#profile` summary in `index.md`.
2. When an owner-approved, redacted PDF résumé is ready, place it under `assets/files/` and link it from both `profile.md` and the `#profile` résumé callout in `index.md`.
3. Update `_config.yml` only if adding an owner-approved public contact method or updating bio/social URLs.

## Local Build & Verification

GitHub Pages currently builds this repository with Jekyll 3.10 legacy safe mode (no custom Ruby plugins). Test locally with:

```bash
bundle exec jekyll build --destination _site
```

Before pushing changes, verify:
- Generated HTML in `_site/` includes `/`, `/profile/`, `/atheraa/`, `/athitha/`, `/SpokenEnglish/`, `/feed.xml`, `/sitemap.xml`, and all existing post routes.
- Note on `/PROFILE_JOURNALS.html`: `PROFILE_JOURNALS.md` has no front matter; GitHub Pages automatically renders it via `jekyll-optional-front-matter`, whereas a local build using only `Gemfile` plugins copies `.md` verbatim. Verify `/PROFILE_JOURNALS.html` directly on the live/Pages build.
- Internal links, responsive layouts (360px mobile through desktop), light/dark themes, keyboard navigation, and accessibility checks pass with no console errors.
