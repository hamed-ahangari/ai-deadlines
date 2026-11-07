# CLAUDE.md

Guidance for AI coding assistants working in this repository.

## Project

MM Forensics Conference Deadlines: a static React + TypeScript site listing submission deadlines for multimedia forensics and computer vision venues. Built with Vite, Tailwind CSS, and shadcn/ui; deployed to Cloudflare Pages (https://mmforens-deadlines.pages.dev). Forked from Hugging Face AI Deadlines.

## Commands

Node.js 22 (`.nvmrc`).

```bash
npm ci                # install
npm run dev           # dev server at http://127.0.0.1:5173
npm run build         # generate feeds, then vite build into dist/
npm run preview       # serve the production build
npm run validate      # validate src/data/conferences/*.yml (also runs in CI)
npm run lint          # eslint
```

## Structure

- `src/pages/`: routes `Index` (list and filters), `Calendar`, `NotFound`
- `src/components/`: `Header`, `ConferenceCard`, `ConferenceDialog`; shadcn primitives in `ui/`
- `src/utils/`: `conferenceLoader`, `deadlineUtils`, `dateUtils`, `conferenceUtils`, `countryExtractor`
- `src/types/conference.ts`: `Conference` and `Deadline` types
- `src/data/conferences/`: one YAML file per conference series, one block per year
- `scripts/validate-conferences.ts`: zod schema for the conference data
- `scripts/generate-feeds.ts`: writes `public/conferences.json`, `public/conferences-open.json`, and `public/llms.txt` (generated at build time, git-ignored)
- `.github/workflows/validate-conferences.yml`: runs `npm run validate` on data changes
- `@/*` resolves to `src/*`

## Data conventions

- Add a new block for each year; don't edit past years.
- `id`: lowercase title + 2-digit year; hyphens allowed (`wacv27-r1`). `title` has no year.
- Deadline `date`: `'YYYY-MM-DD HH:mm:ss'`. Timezone: `AoE` for Anywhere on Earth (never `UTC-12`); otherwise an IANA name, `UTC±X`, or `GMT±X`.
- `type: submission` is what the "Open submissions only" filter checks. Other types are free-form (`registration`, `notification`, `camera_ready`, …), and `label` is shown as written.
- `country` must match existing values exactly (`USA`, `United Kingdom`, …) because the country filter uses it as-is. `city` is display only.
- `era_rating: a` marks a conference as top tier.
- Reuse existing tags; each distinct tag becomes a filter button.

## Notes

- YAML is imported at build time via `@modyfi/vite-plugin-yaml`.
- Dates and timezones use `date-fns` and `date-fns-tz`.
- Routing uses `react-router` v7.
