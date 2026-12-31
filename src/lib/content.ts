import { marked } from "marked";
const files = import.meta.glob<string>("../content/**/*.md", {
  eager: true,
  query: "?raw",
  import: "default",
});
export function textFor(slug: string) {
  return files["../content/" + slug + ".md"] || "";
}
export function article(slug: string) {
  const md = textFor(slug),
    heads = [...md.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  let idx = 0;
  const toc =
    heads.length > 3
      ? '<a class="read-now" href="#s0">跳过目录，直接阅读 ↓</a><details data-pagefind-ignore open class="toc"><summary>本篇目录</summary><ol>' +
        heads
          .map((s, i) => '<li><a href="#s' + i + '">' + s + "</a></li>")
          .join("") +
        "</ol></details>"
      : "";
  return (
    toc +
    marked
      .parse(md, { async: false })
      .replaceAll("<table>", '<table tabindex="0">')
      .replace(/<h2>/g, () => '<h2 id="s' + idx++ + '">')
  );
}
