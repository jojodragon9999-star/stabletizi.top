import { basename } from "node:path";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { resolve, extname } from "node:path";
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".xml": "application/xml",
  ".json": "application/json",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".pagefind": "application/wasm",
  ".wasm": "application/wasm",
  ".txt": "text/plain",
  ".md": "text/markdown; charset=utf-8",
};
const root = resolve("dist");
export function serve(port = 4173, addr = "127.0.0.1") {
  return createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(
        new URL(req.url, "http://localhost").pathname,
      );
      let f = resolve(root, "." + path);
      if (
        (f !== root && !f.startsWith(root + "/")) ||
        path.split("/").some((s) => s.startsWith("."))
      )
        throw Error();
      if ((await stat(f)).isDirectory()) {
        if (!path.endsWith("/")) {
          res.writeHead(301, {
            Location: "/" + path.replace(/^\/+/, "") + "/",
          });
          return res.end();
        }
        f += "/index.html";
      }
      const buf = await readFile(f);
      res.writeHead(200, {
        "Content-Type": mime[extname(f)] || "application/octet-stream",
        "X-Robots-Tag": "noindex, nofollow",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(buf);
    } catch {
      res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
      res.end(await readFile(root + "/404.html").catch(() => "Not found"));
    }
  }).listen(port, addr);
}
if (process.argv[1] && basename(process.argv[1]) === "server.mjs")
  serve(Number(process.env.PORT || 3000), "127.0.0.1");
