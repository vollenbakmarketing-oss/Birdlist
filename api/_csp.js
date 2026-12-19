// Content-Security-Policy van de app. Dezelfde regels staan (met frame-ancestors 'none')
// in vercel.json voor de gewone pagina's; een test controleert dat beide gelijk blijven.
export const CSP_BASIS = [
  "default-src 'self'",
  "script-src 'self' https://api.mapbox.com",
  "style-src 'self' 'unsafe-inline' https://api.mapbox.com",
  "img-src 'self' data: blob: https://*.mapbox.com",
  "font-src 'self'",
  "connect-src 'self' https://api.mapbox.com https://events.mapbox.com",
  "worker-src 'self' blob:",
  "child-src blob:",
  "media-src 'self' https://xeno-canto.org https://*.xeno-canto.org",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

// Leest de lijst domeinen waarop de /embed-versie getoond mag worden, bv.
//   EMBED_DOMEINEN="https://www.mijnblog.be https://mijnblog.be"
// Ongeldige waarden worden genegeerd. Zonder lijst: alleen de eigen site.
export function frameAncestors(lijst = "") {
  const domeinen = String(lijst).split(/[\s,]+/).map(d => d.trim().replace(/\/+$/, "").toLowerCase())
    .filter(d => /^https:\/\/(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+(:\d{1,5})?$/.test(d) || /^http:\/\/localhost(:\d{1,5})?$/.test(d));
  return ["'self'", ...new Set(domeinen)].join(" ");
}
