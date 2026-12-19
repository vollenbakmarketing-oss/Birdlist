// Recente waarnemingen van eBird (Cornell Lab of Ornithology), via onze eigen server (/api/ebird).
// De eBird-sleutel staat op de server. De positie wordt afgerond op ongeveer 1 km voor ze
// vertrekt, zodat bezoekers in dezelfde buurt dezelfde (gecachte) gegevens krijgen.
// De exacte afstand rekent de browser zelf uit.
import { rond, afstandKm } from "./locatie.js";

// Geeft { straalKm, waarnemingen: [{ plaats, lat, lon, datum, aantal, afstandKm? }] }.
// Met `bij` (exacte positie op het toestel) worden de plekken gesorteerd van dichtbij naar ver.
export async function recenteWaarnemingen(code, { bij = null } = {}) {
  const pad = bij ? `/api/ebird?soort=${encodeURIComponent(code)}&lat=${rond(bij.lat)}&lon=${rond(bij.lon)}`
    : `/api/ebird?soort=${encodeURIComponent(code)}`;
  const r = await fetch(pad);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.fout || "eBird gaf een fout (" + r.status + ")");
  let lijst = d.waarnemingen || [];
  if (bij) {
    lijst = lijst.map(o => ({ ...o, afstandKm: afstandKm(bij, o) })).sort((a, b) => a.afstandKm - b.afstandKm);
  }
  return { straalKm: d.straalKm, waarnemingen: lijst };
}

export function soortPagina(code) {
  return `https://ebird.org/species/${code}?siteLanguage=nl`;
}
