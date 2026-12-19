// Mini-webserver zonder afhankelijkheden:  npm start  ->  http://localhost:8080
// Doet hetzelfde als Vercel: serveert app/, draait de functies in api/ en zet de headers
// uit vercel.json. Voor eBird:  EBIRD_API_KEY=... npm start
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import ebird from "../api/ebird.js";
import plaats from "../api/plaats.js";
import embed from "../api/embed.js";

const ROOT = fileURLToPath(new URL("../app/", import.meta.url));
const PORT = process.env.PORT || 8080;
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2" };
const FUNCTIES = { "/api/ebird": ebird, "/api/plaats": plaats, "/embed": embed, "/api/embed": embed };

const vercel = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
const regels = vercel.headers.map(r => ({ re: new RegExp("^" + r.source + "$"), headers: r.headers }));

createServer(async (req, res) => {
  const pad0 = new URL(req.url, "http://x").pathname;
  for (const r of regels) if (r.re.test(pad0)) for (const h of r.headers) if (h.key !== "Strict-Transport-Security") res.setHeader(h.key, h.value);

  const functie = FUNCTIES[pad0];
  if (functie) return functie(req, res);

  let pad = normalize(decodeURIComponent(pad0)).replace(/^(\.\.[/\\])+/, "");
  if (pad.endsWith("/")) pad += "index.html";
  try {
    const data = await readFile(join(ROOT, pad));
    res.writeHead(200, { "Content-Type": TYPES[extname(pad)] || "application/octet-stream" });
    res.end(data);
  } catch {
    res.writeHead(404); res.end("Niet gevonden");
  }
}).listen(PORT, () => console.log(`Dodo Diary draait op http://localhost:${PORT}  (inbedversie: http://localhost:${PORT}/embed)`));
