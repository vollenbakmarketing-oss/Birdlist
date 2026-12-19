// Gedeelde hulpjes voor de serverfuncties (Vercel). Bestanden die met _ beginnen
// worden door Vercel niet als aparte functie gepubliceerd.

// Posities afronden op 0,01 graad (ongeveer 1 km). Zo krijgen bezoekers in dezelfde buurt
// exact dezelfde URL en dus hetzelfde antwoord uit de gedeelde cache, en ziet de API
// nooit iemands exacte locatie. Dezelfde functie wordt in de browser gebruikt.
export const rond = x => Math.round(Number(x) * 100) / 100;

export function geldigeCoordinaten(lat, lon) {
  const a = Number(lat), o = Number(lon);
  return Number.isFinite(a) && Number.isFinite(o) && a >= -90 && a <= 90 && o >= -180 && o <= 180;
}

// --- Verzoeken per bezoeker beperken ----------------------------------------
// Eenvoudige teller per IP-adres in het geheugen van de functie. Antwoorden uit de cache
// van Vercel komen hier niet langs en tellen dus niet mee (en kosten ook niets bij eBird).
// IP-adressen worden niet gelogd of bewaard, alleen kort geteld.
const tellers = new Map();

export function maakLimiet({ max, vensterMs }) {
  return function magVerder(ip, nu = Date.now()) {
    const sleutel = max + ":" + vensterMs + ":" + ip;
    let t = tellers.get(sleutel);
    if (!t || nu - t.start >= vensterMs) t = { start: nu, aantal: 0 };
    t.aantal++;
    tellers.set(sleutel, t);
    if (tellers.size > 5000) for (const [k, v] of tellers) if (nu - v.start >= vensterMs) tellers.delete(k);
    return t.aantal <= max ? { ok: true } : { ok: false, wachtSec: Math.ceil((t.start + vensterMs - nu) / 1000) };
  };
}

export function ipVan(req) {
  const h = req.headers || {};
  return String(h["x-real-ip"] || h["x-forwarded-for"] || req.socket?.remoteAddress || "?").split(",")[0].trim();
}

export function queryVan(req) {
  return new URL(req.url, "http://localhost").searchParams;
}

export function stuur(res, status, data, { cache = "no-store" } = {}) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", cache);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(JSON.stringify(data));
}

export function teVeel(res, wachtSec) {
  res.setHeader("Retry-After", String(wachtSec));
  stuur(res, 429, { fout: "Even geduld: te veel verzoeken. Probeer het over een minuutje opnieuw." });
}

// Alleen verzoeken vanaf de eigen site (of zonder Origin, zoals een gewone link) toelaten,
// zodat andere websites deze functies niet rechtstreeks kunnen gebruiken.
export function vanEigenSite(req) {
  const origin = req.headers?.origin;
  if (!origin) return true;
  try {
    const host = new URL(origin).host;
    return host === req.headers.host || host.startsWith("localhost:") || host.startsWith("127.0.0.1:");
  } catch { return false; }
}
