import { parseConditions } from "../src/lib/calculations.ts";
import { listed } from "../src/lib/registration.mjs";
import { revision } from "../scripts/page-dates.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { load } from "cheerio";
import { gunzipSync } from "node:zlib";
const json = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
const cases = [
  ["一年100元 每月60GB", { year: "100", gb: "60", period: "y" }],
  ["季付125元", { period: "q", once: "125" }],
  ["月付0元", { period: "m", month: "0" }],
  ["需已验证的 AI 或流媒体支持", { scene: "proof" }],
  ["每月25元 需要已验证的AI支持", { month: "25", scene: "proof" }],
  ["每月25元 1TB", { month: "25", gb: "1000" }],
  ["每月25元 1000GB", { month: "25", gb: "1000" }],
  ["1.5TB", { gb: "1500" }],
  ["0GB", { gb: "0" }],
  ["不限设备", { device: "2" }],
  ["已核验第三方兼容性", { client: "2" }],
  ["不限时", { period: "o" }],
  ["", {}],
];
for (const [q, fields] of cases)
  assert.deepEqual(parseConditions(q), { fields, message: "" }, q);
for (const q of [
  "-10元",
  "-1GB",
  "25元 2PB",
  "一个月500MB",
  "10元 月付 年付",
  "0.123元",
  "1000001GB",
  "1TB 30GB",
  "100元 没有这个功能",
])
  assert(parseConditions(q).message, q);
const first = revision(null, "a", "2026-12-01");
assert.deepEqual(revision(first, "a", "2026-12-31"), first);
assert.deepEqual(revision(first, "b", "2026-12-31"), {
  ...first,
  modified: "2026-12-31",
  fingerprint: "b",
});
assert.throws(() => revision(first, "b", "2026-11-30"));
const brands = json("src/data/brands.json");
for (const b of brands) {
  const url = b.affiliateUrl;
  assert(listed(b.id, url));
  assert(!listed(b.id, url + "x"));
  assert(!listed(b.id, url, { [b.id]: { state: "withdrawn" } }));
}
const dates = json("src/data/page-dates.json");
const files = fs
  .readdirSync("dist", { recursive: true })
  .filter((n) => fs.statSync("dist/" + n).isFile());
assert(
  !files.some((n) =>
    /\.md$|(^|\/)(docs|src|reports|private|raw|imports)\/|\.map$|\.log$|\.csv$/.test(
      n,
    ),
  ),
);
const read = (n) => fs.readFileSync("dist/" + n, "utf8"),
  pub = read("robots.txt").includes("Sitemap:");
const types = {
  "/contact/": "ContactPage",
  "/about/": "AboutPage",
  "/privacy/": "WebPage",
  "/disclaimer/": "WebPage",
  "/search/": "SearchResultsPage",
  "/research/peak-hours/": "Article",
};
const seen = new Set(),
  titles = new Set(),
  desc = new Set(),
  mapped = new Map();
for (const f of files.filter(
  (x) =>
    x.startsWith("sitemap-") && x !== "sitemap-index.xml" && x.endsWith(".xml"),
)) {
  const $ = load(read(f), { xml: true });
  for (const e of $("url")) {
    const u = new URL($(e).find("loc").text());
    assert.equal(u.origin, "https://stabletizi.top");
    assert(!mapped.has(u.pathname));
    mapped.set(u.pathname, $(e).find("lastmod").text());
  }
}
for (const f of files.filter((f) => f.endsWith(".html"))) {
  const html = read(f),
    $ = load(html),
    path = f === "404.html" ? "/404/" : "/" + f.slice(0, -10),
    index = !["/404/", "/search/"].includes(path);
  assert(!html.includes("__STZ_"));
  assert.equal($("h1").length, 1);
  assert.equal(
    $("link[rel=canonical]").attr("href"),
    "https://stabletizi.top" + path,
  );
  const title = $("title").text(),
    description = $("meta[name=description]").attr("content");
  assert(title && description && !titles.has(title) && !desc.has(description));
  titles.add(title);
  desc.add(description);
  assert.equal(
    !!$("meta[name=robots][content*=noindex]").length,
    !pub || !index,
  );
  assert.equal(mapped.has(path), index);
  const graph = JSON.parse($('script[type="application/ld+json"]').text())[
    "@graph"
  ];
  const page = graph[2];
  if (types[path]) assert.equal(page["@type"], types[path]);
  if (dates[path]) {
    assert.equal(page.dateModified, dates[path].modified);
    if (index) assert.equal(mapped.get(path), page.dateModified);
  }
  if ($(".prose").length) {
    assert.equal($(".article .meta time").text(), dates[path].modified);
    assert.equal($(".article .note time").text(), dates[path].first);
  }
  if (path === "/clients/" || path === "/clients/compatibility/")
    assert.equal($('[aria-label="客户端资料"] tbody a[href^=https]').length, 6);
  for (const el of $("a.visit")) {
    let id = $(el).closest("[data-entry]").attr("data-entry");
    assert(listed(id, $(el).attr("href")));
    assert.equal($(el).attr("rel"), "nofollow sponsored noopener");
    assert.equal($(el).attr("target"), "_blank");
    assert($(el).closest(".registration").text().includes("佣金"));
  }
  if (index) seen.add(path);
}
assert.equal(seen.size, 97);
assert.equal(titles.size, 99);
assert.equal(mapped.size, 97);
assert.equal(read("robots.txt").includes("Disallow: /"), !pub);
if (files.includes("_headers") || (pub && process.env.CF_PAGES === "1")) {
  assert(pub && !files.includes(".htaccess"));
  const headers = read("_headers");
  assert(headers.includes("/pagefind/*\n  Cache-Control: no-cache"));
  assert(headers.includes("/search/\n  X-Robots-Tag: noindex, nofollow"));
  assert(headers.includes("/pagefind/wasm.unknown.pagefind\n  Content-Type: application/wasm"));
  assert(files.includes("pagefind/wasm.unknown.pagefind"));
  const redirects = read("_redirects").trim().split("\n");
  assert.equal(new Set(redirects).size, 89);
  for (const rule of redirects) {
    const [from, to, code] = rule.split(" ");
    assert.equal(code, "301");
    assert(seen.has(to), to);
    const slug = to === "/" ? "home" : to.slice(1, -1);
    assert.equal(from, `/markdown/${slug}.md`);
    assert(fs.existsSync(`src/content/${slug}.md`));
  }
} else {
  const ht = read(".htaccess");
  assert(
    ht.includes("xml|json|") && ht.includes("application/octet-stream .pf_meta"),
  );
  if (pub) assert.equal((ht.match(/RewriteRule \^markdown/g) || []).length, 89);
}
for (const n of files.filter((x) => x.endsWith(".pf_fragment"))) {
  const content = gunzipSync(fs.readFileSync("dist/" + n)).toString();
  const row = JSON.parse(content.slice(content.indexOf("{")));
  assert(seen.delete(row.url), row.url);
  assert(
    !/\/workspace\/|目标网站归属待核验|PRIVATE KEY|sourceMappingURL/i.test(
      content,
    ),
  );
}
assert.equal(seen.size, 0);
console.log(
  "PASS conditions, policy, revisions, 99 pages, 97 sitemap URLs, structured data, search fragments, 6 sources, headers",
);
