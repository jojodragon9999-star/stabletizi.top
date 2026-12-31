import fs from "node:fs";
import { createHash } from "node:crypto";
import { load } from "cheerio";
const file = "src/data/page-dates.json";
export function revision(old, fingerprint, day) {
  if (old?.fingerprint === fingerprint) return old;
  if (
    !/^\d{4}-\d\d-\d\d$/.test(day) ||
    new Date(day).toISOString().slice(0, 10) !== day ||
    old?.modified > day
  )
    throw Error("Missing or invalid editorial date");
  return { first: old?.first || day, modified: day, fingerprint };
}
export function stampPages() {
  const history = JSON.parse(fs.readFileSync(file, "utf8"));
  const changed = {};
  for (const name of fs
    .readdirSync("dist", { recursive: true })
    .filter((n) => n.endsWith("index.html"))
    .sort()) {
    const path = "/" + name.slice(0, -10),
      html = fs.readFileSync("dist/" + name, "utf8"),
      $ = load(html);
    const main = $("main").clone();
    main.find("script:not([type='application/json']),style,svg").remove();
    const content = [
      $("title").text(),
      $("meta[name=description]").attr("content"),
      $("meta[property='og:type']").attr("content"),
      main.text().replace(/\s+/g, " "),
      main
        .find("a[href],img[src]")
        .toArray()
        .map((e) => [e.attribs.href || e.attribs.src, e.attribs.alt]),
    ];
    const fingerprint = createHash("sha256")
      .update(JSON.stringify(content))
      .digest("hex");
    const previous = history[path];
    if (
      previous?.fingerprint !== fingerprint &&
      !process.env.CONTENT_DATE &&
      process.env.PROMOTION !== "off"
    )
      throw Error(
        "Content changed at " +
          path +
          " — set CONTENT_DATE=YYYY-MM-DD for this revision",
      );
    const record =
      process.env.PROMOTION === "off" && previous
        ? previous
        : revision(previous, fingerprint, process.env.CONTENT_DATE);
    changed[path] = record;
    fs.writeFileSync(
      "dist/" + name,
      html
        .replaceAll("__STZ_UPDATED__", record.modified)
        .replaceAll("__STZ_FIRST__", record.first),
    );
  }
  if (process.env.CONTENT_DATE && process.env.PROMOTION !== "off")
    fs.writeFileSync(file, JSON.stringify(changed, null, 2) + "\n");
  return changed;
}
