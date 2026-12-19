// Plaatsnamen via OpenStreetMap (Nominatim), met een gedeelde cache.
//   GET /api/plaats?lat=51.05&lon=3.72   → { plaats, land, landNaam }        (positie → plaatsnaam)
//   GET /api/plaats?q=gent               → { resultaten: [{ naam, lat, lon, land, landNaam }] }
// Regels van Nominatim die we volgen: herkenbare User-Agent, hooguit 1 verzoek per seconde,
// resultaten cachen en geen zoeksuggesties terwijl je typt (de app zoekt pas na een klik).
import { rond, geldigeCoordinaten, maakLimiet, ipVan, queryVan, stuur, teVeel, vanEigenSite } from "./_gemeen.js";

const limiet = maakLimiet({ max: 30, vensterMs: 10 * 60 * 1000 });   // 30 per 10 minuten per bezoeker
const geheugen = new Map();
const BEWAAR_MS = 24 * 60 * 60 * 1000;
const USER_AGENT = "DodoDiary/1.0 (vogellogboek voor kinderen; +https://www.dododiary.be)";

// Verzoeken naar Nominatim netjes na elkaar, minstens 1,1 s uit elkaar.
let wachtrij = Promise.resolve();
let laatste = 0;
function naarNominatim(url) {
  const beurt = wachtrij.then(async () => {
    const wacht = laatste + 1100 - Date.now();
    if (wacht > 0) await new Promise(r => setTimeout(r, wacht));
    laatste = Date.now();
    const r = await fetch(url, { headers: { "User-Agent": USER_AGENT, "Accept-Language": "nl" }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error("Nominatim " + r.status);
    return r.json();
  });
  wachtrij = beurt.catch(() => {});
  return beurt;
}

function plaatsUitAdres(d) {
  const a = d.address || {};
  const deel = a.suburb || a.village || a.hamlet || a.neighbourhood;
  const gemeente = a.town || a.city || a.municipality || a.village || a.county || a.state;
  return {
    plaats: [deel !== gemeente ? deel : null, gemeente].filter(Boolean).join(", ") || d.name || "",
    land: (a.country_code || "").toLowerCase() || null,
    landNaam: a.country || null,
  };
}

export default async function handler(req, res) {
  if (req.method !== "GET") return stuur(res, 405, { fout: "Alleen GET" });
  if (!vanEigenSite(req)) return stuur(res, 403, { fout: "Niet toegestaan" });

  const q = queryVan(req);
  let sleutel, url, verwerk;
  if (q.has("q")) {
    const zoek = q.get("q").trim().replace(/\s+/g, " ").toLowerCase();
    if (zoek.length < 2 || zoek.length > 80) return stuur(res, 400, { fout: "Typ 2 tot 80 tekens." });
    sleutel = "q:" + zoek;
    url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&accept-language=nl&q=${encodeURIComponent(zoek)}`;
    verwerk = lijst => ({
      resultaten: (Array.isArray(lijst) ? lijst : []).map(d => {
        const p = plaatsUitAdres(d);
        return { naam: d.display_name?.split(",").slice(0, 3).join(",").trim() || p.plaats, plaats: p.plaats || d.name, lat: Number(d.lat), lon: Number(d.lon), land: p.land, landNaam: p.landNaam };
      }),
    });
  } else {
    if (!geldigeCoordinaten(q.get("lat"), q.get("lon"))) return stuur(res, 400, { fout: "Ongeldige positie" });
    const lat = rond(q.get("lat")), lon = rond(q.get("lon"));
    sleutel = `r:${lat},${lon}`;
    url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&accept-language=nl&lat=${lat}&lon=${lon}`;
    verwerk = plaatsUitAdres;
  }

  const cacheKop = "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=2592000";
  const bewaard = geheugen.get(sleutel);
  if (bewaard && Date.now() - bewaard.tijd < BEWAAR_MS) return stuur(res, 200, bewaard.data, { cache: cacheKop });

  const toegang = limiet(ipVan(req));
  if (!toegang.ok) return teVeel(res, toegang.wachtSec);

  try {
    const data = verwerk(await naarNominatim(url));
    geheugen.set(sleutel, { tijd: Date.now(), data });
    if (geheugen.size > 5000) geheugen.delete(geheugen.keys().next().value);
    return stuur(res, 200, data, { cache: cacheKop });
  } catch (e) {
    console.error("Plaatsnaam-fout:", e.message);
    return stuur(res, 502, { fout: "Plaatsnamen zijn even niet beschikbaar." });
  }
}
