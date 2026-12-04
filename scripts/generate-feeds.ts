// Generates machine-readable feeds for AI agents from the conference YAML files.
// Outputs: public/conferences.json, public/conferences-open.json, public/llms.txt
// Wired into `npm run build`, so Cloudflare regenerates them on every push.
import * as fs from "fs";
import * as path from "path";
import { fileURLToPath } from "url";
import * as yaml from "js-yaml";
import type { Conference } from "../src/types/conference.ts";
import {
  getAllDeadlines,
  getNextUpcomingDeadline,
  hasOpenSubmissions,
} from "../src/utils/deadlineUtils.ts";
import { getCityCountry } from "../src/utils/conferenceUtils.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFERENCES_DIR = path.resolve(__dirname, "../src/data/conferences");
const PUBLIC_DIR = path.resolve(__dirname, "../public");
const SITE_URL = "https://mmforens-deadlines.pages.dev/";

function loadConferences(): Conference[] {
  const files = fs
    .readdirSync(CONFERENCES_DIR)
    .filter((f) => f.endsWith(".yml") || f.endsWith(".yaml"))
    .sort();
  const all: Conference[] = [];
  for (const file of files) {
    const raw = fs.readFileSync(path.join(CONFERENCES_DIR, file), "utf-8");
    const content = yaml.load(raw);
    if (Array.isArray(content)) all.push(...(content as Conference[]));
  }
  return all;
}

function toFeedEntry(conf: Conference, now: Date) {
  return {
    title: conf.title,
    year: conf.year,
    id: conf.id,
    full_name: conf.full_name ?? null,
    link: conf.link ?? null,
    city: conf.city ?? null,
    country: conf.country ?? null,
    venue: conf.venue ?? null,
    date: conf.date ?? null,
    start: conf.start ?? null,
    end: conf.end ?? null,
    tags: conf.tags ?? [],
    note: conf.note ?? null,
    open: hasOpenSubmissions(conf, now),
    next_deadline: getNextUpcomingDeadline(conf, now),
    deadlines: getAllDeadlines(conf),
  };
}

function buildLlmsTxt(open: ReturnType<typeof toFeedEntry>[], generated: string): string {
  const lines = [
    "# Conference and Workshop Deadlines for MM Forensics",
    "",
    "> Submission deadlines for Multimedia Forensics and Computer Vision conferences and workshops (deepfake detection, watermarking, steganography, media authenticity, biometrics).",
    "",
    `Live site: ${SITE_URL}`,
    `Last updated: ${generated}`,
    "",
    "## Machine-readable feeds",
    "",
    `- [All conferences (JSON)](${SITE_URL}conferences.json): every tracked conference and workshop with full deadline lists.`,
    `- [Open submissions only (JSON)](${SITE_URL}conferences-open.json): conferences and workshops whose paper submission deadline has not yet passed.`,
    "",
    "All deadline times are stored with their timezone; `AoE` means Anywhere on Earth (UTC-12).",
    "",
    "## Currently open for submission",
    "",
  ];
  if (open.length === 0) {
    lines.push("_None currently open._");
  } else {
    for (const c of open) {
      const nd = c.next_deadline;
      const ndStr = nd ? ` — next: ${nd.label} ${nd.date} ${nd.timezone ?? ""}`.trimEnd() : "";
      const loc = getCityCountry(c);
      lines.push(
        `- **${c.title} ${c.year}**${c.full_name ? ` (${c.full_name})` : ""}${loc ? ` — ${loc}` : ""}${ndStr}${c.link ? ` — ${c.link}` : ""}`
      );
    }
  }
  lines.push("");
  return lines.join("\n");
}

function main() {
  const now = new Date();
  const generated = now.toISOString();
  const confs = loadConferences();
  const entries = confs.map((c) => toFeedEntry(c, now));
  const openEntries = entries.filter((e) => e.open);

  const meta = { generated, site: SITE_URL };
  fs.writeFileSync(
    path.join(PUBLIC_DIR, "conferences.json"),
    JSON.stringify({ ...meta, count: entries.length, conferences: entries }, null, 2)
  );
  fs.writeFileSync(
    path.join(PUBLIC_DIR, "conferences-open.json"),
    JSON.stringify({ ...meta, count: openEntries.length, conferences: openEntries }, null, 2)
  );
  fs.writeFileSync(path.join(PUBLIC_DIR, "llms.txt"), buildLlmsTxt(openEntries, generated));

  // Self-check: feeds must be non-empty and the open set must be a subset of all.
  if (entries.length === 0) throw new Error("generate-feeds: no conferences loaded");
  if (openEntries.length > entries.length) throw new Error("generate-feeds: open count exceeds total");

  console.log(`✓ Generated feeds: ${entries.length} conferences (${openEntries.length} open) + llms.txt`);
}

main();
