import { write, read, domain, keys, site } from "./common.mjs";
import { load } from "cheerio";
import fs from "node:fs";
import { stampPages } from "./page-dates.mjs";
const live = process.env.RELEASE === "1";
const urls = fs
  .readdirSync("dist", { recursive: true })
  .filter((n) => n.endsWith("index.html") && n !== "search/index.html")
  .sort()
  .map((n) => "/" + n.slice(0, -10));
const revisions = stampPages();
const groups = Object.groupBy(urls, (u) => u.split("/")[1] || "home");
const xml = (root, items) =>
  '<?xml version="1.0" encoding="UTF-8"?><' +
  root +
  ' xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
  items.join("") +
  "</" +
  root +
  ">";
for (const [group, paths] of Object.entries(groups))
  write(
    "dist/sitemap-" + group + ".xml",
    xml(
      "urlset",
      paths.map(
        (p) =>
          "<url><loc>" +
          domain +
          p +
          "</loc><lastmod>" +
          revisions[p].modified +
          "</lastmod></url>",
      ),
    ),
  );
write(
  "dist/sitemap-index.xml",
  xml(
    "sitemapindex",
    Object.keys(groups).map(
      (g) =>
        "<sitemap><loc>" + domain + "/sitemap-" + g + ".xml</loc></sitemap>",
    ),
  ),
);
write(
  "dist/robots.txt",
  live
    ? "User-agent: *\nAllow: /\nSitemap: " + domain + "/sitemap-index.xml\n"
    : "User-agent: *\nDisallow: /\n",
);
let ht = read("public/.htaccess");
if (live)
  ht =
    ht.replace(/Header always set X-Robots-Tag.*/, "") +
    "\n<IfModule mod_rewrite.c>\nRewriteEngine On\nRewriteCond %{HTTP_HOST} ^www\\.stabletizi\\.top$ [NC,OR]\nRewriteCond %{HTTP_HOST} ^stabletizi\\.top$ [NC]\nRewriteCond %{HTTPS} !=on [OR]\nRewriteCond %{HTTP_HOST} ^www\\. [NC]\nRewriteRule ^ https://stabletizi.top%{REQUEST_URI} [R=301,L]\n</IfModule>\n";
write("dist/.htaccess", ht);
const list = keys.map((p) => [
  domain + p,
  load(read("dist" + p + "index.html"))("title").text(),
]);
write(
  "dist/rss.xml",
  '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>' +
    site.name +
    "</title><link>" +
    domain +
    "/</link><description>星阶探索计划</description>" +
    list
      .map(
        ([url, t]) =>
          "<item><title>" +
          t +
          "</title><link>" +
          url +
          "</link><guid>" +
          url +
          "</guid></item>",
      )
      .join("") +
    "</channel></rss>",
);
write(
  "dist/llms.txt",
  "# StableTizi\n\n" +
    list.map(([url, t]) => "- [" + t + "](" + url + ")").join("\n"),
);
// Only rendered, routed content belongs in the public tree. Preserve legacy
// export addresses without exposing a second copy or future drafts.
if (live) {
  const aliases = urls.filter((p) =>
    fs.existsSync(
      "src/content/" + (p === "/" ? "home" : p.slice(1, -1)) + ".md",
    ),
  );
  if (process.env.CF_PAGES === "1") {
    // Pages only reads these two files from the output root.
    const redirects = aliases.map((p) => {
      const slug = p === "/" ? "home" : p.slice(1, -1);
      return `/markdown/${slug}.md ${p} 301`;
    });
    write("dist/_redirects", redirects.join("\n") + "\n");
    write("dist/_headers", `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN
/pagefind/*
  Cache-Control: no-cache
/pagefind/wasm.unknown.pagefind
  Content-Type: application/wasm
/data/*
  Cache-Control: no-cache
/search/
  X-Robots-Tag: noindex, nofollow
/404
  X-Robots-Tag: noindex
`);
    fs.unlinkSync("dist/.htaccess");
  } else {
    const rules = aliases.map(
      (p) =>
        "RewriteRule ^markdown/" +
        (p === "/" ? "home" : p.slice(1, -1)) +
        "\\.md$ " +
        domain +
        p +
        " [R=301,L]",
    );
    write(
      "dist/.htaccess",
      ht.replace("RewriteEngine On", "RewriteEngine On\n" + rules.join("\n")),
    );
  }
}
