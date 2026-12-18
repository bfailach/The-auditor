import http from "node:http";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import type { AddressInfo } from "node:net";

/**
 * Serves the benchmark fixture site with deliberately weak settings: no security
 * headers, a version-revealing Server header, a session cookie without HttpOnly,
 * an exposed /.git and /.env, no robots.txt or sitemap, and a huge hero image.
 */
const dir = fileURLToPath(new URL("./site/", import.meta.url));
const require = createRequire(import.meta.url);
const jquery = readFileSync(require.resolve("jquery/dist/jquery.js"));

function bmp(width: number, height: number): Buffer {
  const row = Math.ceil((width * 3) / 4) * 4;
  const size = 54 + row * height;
  const b = Buffer.alloc(size);
  b.write("BM", 0);
  b.writeUInt32LE(size, 2);
  b.writeUInt32LE(54, 10);
  b.writeUInt32LE(40, 14);
  b.writeInt32LE(width, 18);
  b.writeInt32LE(height, 22);
  b.writeUInt16LE(1, 26);
  b.writeUInt16LE(24, 28);
  b.writeUInt32LE(row * height, 34);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const o = 54 + y * row + x * 3;
      b[o] = (x * 7 + y) & 255;
      b[o + 1] = (y * 3) & 255;
      b[o + 2] = (x ^ y) & 255;
    }
  return b;
}
const hero = bmp(2400, 1600);

export function startFixtureServer(): Promise<{ port: number; close: () => void }> {
  const server = http.createServer((req, res) => {
    const base = { Server: "Apache/2.4.29 (Ubuntu)" };
    const path = (req.url ?? "/").split("?")[0]!;
    const page = (file: string) => {
      res.writeHead(200, { ...base, "content-type": "text/html; charset=utf-8", "set-cookie": "session=abc123; Path=/" });
      res.end(readFileSync(dir + file));
    };
    if (path === "/" || path === "/index.html") return page("index.html");
    if (path === "/menu.html") return page("menu.html");
    if (path === "/order.html") return page("order.html");
    if (path === "/js/jquery.js") return res.writeHead(200, { ...base, "content-type": "text/javascript" }).end(jquery);
    if (path === "/img/hero.bmp") return res.writeHead(200, { ...base, "content-type": "image/bmp" }).end(hero);
    if (path === "/.git/HEAD") return res.writeHead(200, { ...base, "content-type": "text/plain" }).end("ref: refs/heads/main\n");
    if (path === "/.env") return res.writeHead(200, { ...base, "content-type": "text/plain" }).end("APP_ENV=production\nDB_PASSWORD=not-a-real-password\n");
    if (path === "/admin") return res.writeHead(302, { ...base, location: "http://10.0.0.1/" }).end();
    res.writeHead(404, { ...base, "content-type": "text/html" }).end("<!doctype html><title>Not found</title><h1>Not found</h1>");
  });
  return new Promise((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve({ port: (server.address() as AddressInfo).port, close: () => server.close() })),
  );
}
