// Locatie: de gps van het toestel (alleen na een klik op "Gebruik mijn locatie") en plaatsnamen.
// Plaatsnamen komen van OpenStreetMap (Nominatim), via onze eigen server (/api/plaats) met een
// gedeelde cache. De server krijgt alleen een afgeronde positie (ongeveer 1 km); de exacte plek
// blijft op het toestel.

// Zelfde afronding als op de server (api/_gemeen.js): 0,01 graad ≈ 1 km.
export const rond = x => Math.round(Number(x) * 100) / 100;

export function haalPositie() {
  return new Promise((ok, nok) => {
    if (!navigator.geolocation) return nok(Object.assign(new Error("Geen gps beschikbaar"), { code: 2 }));
    navigator.geolocation.getCurrentPosition(
      p => ok({ lat: p.coords.latitude, lon: p.coords.longitude }),
      e => nok(e),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  });
}

// Uitleg voor een kind bij een gps-fout (code 1 = geweigerd, 2 = niet beschikbaar, 3 = te traag).
export function gpsFoutTekst(e) {
  if (e?.code === 1) return "Je locatie mag niet gebruikt worden. Zoek de plaats op naam of tik op de kaart.";
  if (e?.code === 3) return "Je locatie zoeken duurde te lang. Zoek de plaats op naam of tik op de kaart.";
  return "Je locatie is niet beschikbaar. Zoek de plaats op naam of tik op de kaart.";
}

async function vraag(url) {
  const r = await fetch(url);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.fout || "Plaatsnamen zijn even niet beschikbaar");
  return d;
}

// Geeft { plaats, land, landNaam } terug, bv. { plaats: "Citadelpark, Gent", land: "be", landNaam: "België" }.
export function plaatsInfo(lat, lon) {
  return vraag(`/api/plaats?lat=${rond(lat)}&lon=${rond(lon)}`);
}

// Plaats zoeken op naam. Geeft [{ naam, plaats, lat, lon, land, landNaam }] terug.
// Alleen oproepen na een klik of Enter (geen suggesties tijdens het typen: regel van Nominatim).
export async function zoekPlaats(tekst) {
  const q = String(tekst).trim().replace(/\s+/g, " ").toLowerCase();
  if (q.length < 2) return [];
  return (await vraag(`/api/plaats?q=${encodeURIComponent(q)}`)).resultaten || [];
}

// Afstand in km tussen twee punten (haversine). Wordt in de browser berekend met de exacte positie.
export function afstandKm(a, b) {
  const R = 6371, rad = x => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function afstandTekst(km) {
  if (km < 1) return "minder dan 1 km";
  if (km < 10) return km.toFixed(1).replace(".", ",") + " km";
  return Math.round(km) + " km";
}
