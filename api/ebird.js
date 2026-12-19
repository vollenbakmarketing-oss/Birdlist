// GET /api/ebird?soort=eurrob1[&lat=51.05&lon=3.72]
// Recente waarnemingen (laatste 30 dagen) van één soort, in een straal van 25 km rond de
// afgeronde positie, of in heel België zonder positie.
// De eBird-sleutel staat als environment variable EBIRD_API_KEY op de server en komt nooit
// in de browser. De browser berekent zelf de exacte afstand tot elke plek.
import { rond, geldigeCoordinaten, maakLimiet, ipVan, queryVan, stuur, teVeel, vanEigenSite } from "./_gemeen.js";

const REGIO = process.env.EBIRD_REGIO || "BE";
const STRAAL_KM = 25;
const limiet = maakLimiet({ max: 40, vensterMs: 10 * 60 * 1000 });   // 40 per 10 minuten per bezoeker
const geheugen = new Map();                                          // extra cache binnen de functie
const BEWAAR_MS = 60 * 60 * 1000;

export default async function handler(req, res) {
  if (req.method !== "GET") return stuur(res, 405, { fout: "Alleen GET" });
  if (!vanEigenSite(req)) return stuur(res, 403, { fout: "Niet toegestaan" });

  const q = queryVan(req);
  const soort = q.get("soort") || "";
  if (!/^[a-z0-9]{4,10}$/.test(soort)) return stuur(res, 400, { fout: "Onbekende soortcode" });

  let pad;
  if (q.has("lat") || q.has("lon")) {
    if (!geldigeCoordinaten(q.get("lat"), q.get("lon"))) return stuur(res, 400, { fout: "Ongeldige positie" });
    const lat = rond(q.get("lat")), lon = rond(q.get("lon"));
    pad = `/data/obs/geo/recent/${soort}?lat=${lat}&lng=${lon}&dist=${STRAAL_KM}&back=30&maxResults=40`;
  } else {
    pad = `/data/obs/${REGIO}/recent/${soort}?back=30&maxResults=40`;
  }

  const cacheKop = "public, max-age=900, s-maxage=3600, stale-while-revalidate=86400";
  const bewaard = geheugen.get(pad);
  if (bewaard && Date.now() - bewaard.tijd < BEWAAR_MS) return stuur(res, 200, bewaard.data, { cache: cacheKop });

  const toegang = limiet(ipVan(req));
  if (!toegang.ok) return teVeel(res, toegang.wachtSec);

  const sleutel = process.env.EBIRD_API_KEY;
  if (!sleutel) return stuur(res, 503, { fout: "eBird is nog niet ingesteld op de server." });

  try {
    const r = await fetch("https://api.ebird.org/v2" + pad, {
      headers: { "X-eBirdApiToken": sleutel, "User-Agent": "DodoDiary/1.0 (+https://www.dododiary.be)" },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) {
      console.error("eBird antwoordde met", r.status);
      return stuur(res, 502, { fout: "eBird is even niet bereikbaar." }, { cache: "public, s-maxage=60" });
    }
    const ruw = await r.json();
    // Alleen wat de app nodig heeft. Privélocaties (vaak iemands tuin) laten we weg.
    const data = {
      straalKm: pad.includes("/geo/") ? STRAAL_KM : null,
      waarnemingen: (Array.isArray(ruw) ? ruw : [])
        .filter(o => !o.locationPrivate)
        .slice(0, 20)
        .map(o => ({ plaats: o.locName, lat: o.lat, lon: o.lng, datum: o.obsDt, aantal: o.howMany ?? null })),
    };
    geheugen.set(pad, { tijd: Date.now(), data });
    if (geheugen.size > 2000) geheugen.delete(geheugen.keys().next().value);
    return stuur(res, 200, data, { cache: cacheKop });
  } catch (e) {
    console.error("eBird-fout:", e.name);
    return stuur(res, 504, { fout: "eBird reageerde niet op tijd." });
  }
}
