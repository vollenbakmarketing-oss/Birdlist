// GET /embed  (via een rewrite in vercel.json)
// Geeft de inbedversie van de app (zonder kop en onderbalk) terug, met een CSP die
// inbedden alleen toelaat op de domeinen uit de environment variable EMBED_DOMEINEN.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CSP_BASIS, frameAncestors } from "./_csp.js";

let html;
function laadHtml() {
  if (!html) {
    try { html = readFileSync(join(process.cwd(), "app", "embed.html"), "utf8"); }
    catch { html = readFileSync(new URL("../app/embed.html", import.meta.url), "utf8"); }
  }
  return html;
}

export default function handler(req, res) {
  res.statusCode = 200;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Content-Security-Policy", `${CSP_BASIS}; frame-ancestors ${frameAncestors(process.env.EMBED_DOMEINEN)}`);
  res.setHeader("Permissions-Policy", "geolocation=(self), camera=(), microphone=(), payment=()");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300");
  res.end(laadHtml());
}
