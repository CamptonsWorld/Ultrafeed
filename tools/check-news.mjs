// node tools/check-news.mjs news.json: says what's wrong with a briefing, before it's published.
import fs from "node:fs";
import { createRequire } from "node:module";
const { read } = createRequire(import.meta.url)("../src/lib/news.js");
const { brief, wrong } = read(JSON.parse(fs.readFileSync(process.argv[2], "utf8")));
for (const w of wrong) console.log(w);
if (wrong.length) process.exit(1);
console.log(`ok: ${brief.date}, ${brief.stories.length} stories`);
