# Conference and Workshop Deadlines for MM Forensics

**Live site: https://mmforens-deadlines.pages.dev/**

Submission deadlines for conferences and workshops relevant to multimedia forensics and computer vision: deepfake detection, watermarking, steganography, media authenticity, and biometrics.

Forked from [Hugging Face AI Deadlines](https://huggingface.co/spaces/huggingface/ai-deadlines) ([source](https://github.com/huggingface/ai-deadlines)), which is based on [paperswithcode/ai-deadlines](https://github.com/paperswithcode/ai-deadlines).

## Features

- Upcoming deadlines sorted by date, with countdowns in your local time
- Filters for topic, country, top-tier venues (ERA A), open submissions, and past conferences
- Month and year calendar views
- Machine-readable feeds: [`/conferences.json`](https://mmforens-deadlines.pages.dev/conferences.json), [`/conferences-open.json`](https://mmforens-deadlines.pages.dev/conferences-open.json), [`/llms.txt`](https://mmforens-deadlines.pages.dev/llms.txt)

## Run locally

Requires Node.js 22 (pinned in [`.nvmrc`](.nvmrc)).

```bash
git clone https://github.com/hamed-ahangari/ai-deadlines.git
cd ai-deadlines
npm ci
npm run dev        # http://127.0.0.1:5173
```

| Command | Purpose |
|---|---|
| `npm run dev` | Development server |
| `npm run build` | Generate feeds and build the site into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run validate` | Check all conference data |
| `npm run typecheck` | Run TypeScript type checking |
| `npm run lint` | Lint the code |

## Add or update a conference

Each conference series has one YAML file in [`src/data/conferences/`](src/data/conferences/), with one block per year. Add a new year as a new block at the bottom of the file; don't edit blocks of past years.

```yaml
- title: IH&MMSec            # no year in the title
  year: 2027
  id: ihmmsec27              # lowercase title + 2-digit year; hyphens allowed (e.g. wacv27-r1)
  full_name: ACM Workshop on Information Hiding and Multimedia Security
  link: https://www.ihmmsec.org
  deadlines:
  - type: submission         # "submission" deadlines drive the "Open submissions only" filter
    label: Paper Submission
    date: '2027-02-15 23:59:59'
    timezone: AoE
  - type: notification
    label: Author Notification
    date: '2027-04-12 23:59:59'
    timezone: AoE
  date: June 23-25, 2027
  start: '2027-06-23'
  end: '2027-06-25'
  city: Pittsburgh, PA
  country: USA               # must match existing values exactly; drives the country filter
  venue: Optional venue name
  era_rating: a              # optional; "a" appears under "Top tier only"
  note: Optional note; may contain links.
  tags:
  - signal-processing
  - computer-vision
```

- Deadline dates use `'YYYY-MM-DD HH:mm:ss'`.
- Timezones: use `AoE` for Anywhere on Earth (never `UTC-12`); otherwise an IANA name (`Asia/Seoul`), `UTC±X`, or `GMT±X`.
- Reuse existing tags so topic filters stay consistent.

Run `npm run validate` before opening a pull request. CI runs the same check on every change to conference data.

## Deployment

Cloudflare Pages builds `main` with `npm run build` and serves `dist/`. The build also generates the JSON and `llms.txt` feeds.

## Tech stack

Vite, React, TypeScript, Tailwind CSS, and shadcn/ui (Radix UI).

## License

[MIT](LICENSE)
