// Venster om een waarneming toe te voegen of te bewerken:
// datum, plaats (met satellietkaartje om de plek aan te duiden) en notitie.
// Het land wordt automatisch bepaald uit de plek (voor de reisbadges).
// De locatie wordt pas gevraagd na een klik op "Gebruik mijn locatie". Lukt dat niet (geweigerd,
// geen gps, of niet toegelaten in een iframe), dan kan je de plaats op naam zoeken.
import { KAART } from "./config.js";
import { esc, openModal } from "./ui.js";
import { haalPositie, plaatsInfo, zoekPlaats, gpsFoutTekst } from "./locatie.js";
import { isEmbed, VOLLEDIGE_APP } from "./embed.js";
import { vlag } from "./landen.js";
import { kaartBeschikbaar, maakKaart, speldMarker } from "./kaartlaag.js";

function naarLokaal(iso) {
  const d = iso ? new Date(iso) : new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

/**
 * @param vogel      object uit vogels.json
 * @param bestaande  bestaande waarneming (bewerken) of null (nieuwe)
 * @param opslaan    functie({ datum, plaats, notitie, lat, lon, land, landNaam }) die het resultaat bewaart
 * @param titel/knop teksten bovenaan en op de bevestigknop
 * @param verwijder  optionele functie om de waarneming te verwijderen
 * @param extraKnop  optionele tweede knop naast de bevestigknop: { tekst, actie, aan }
 *                   (actie wordt uitgevoerd en het venster sluit, zonder waarneming op te slaan)
 */
export function openWaarnemingDialoog({ vogel, bestaande = null, opslaan, titel, knop, verwijder, extraKnop = null }) {
  const metKaart = kaartBeschikbaar();
  let kaart = null;
  const { el, sluit } = openModal(`
    <div class="vang">
      <img class="vang-beeld" src="${esc(vogel.sticker)}" alt="${esc(vogel.naam)}">
      <h2>${esc(titel)}</h2>
      <form class="formulier">
        <label for="w-datum">Wanneer?</label>
        <input id="w-datum" type="datetime-local" name="datum" value="${naarLokaal(bestaande?.datum)}" max="${naarLokaal()}" required>

        <label for="w-plaats">Waar?</label>
        <span class="rij">
          <input id="w-plaats" name="plaats" value="${esc(bestaande?.plaats)}" placeholder="bv. Gent, Citadelpark" autocomplete="off" enterkeyhint="search">
          <button type="button" class="knop-mini" id="zoek-plaats" title="Zoek deze plaats">🔎 Zoek</button>
        </span>
        <div class="knoppen-locatie">
          <button type="button" class="knop-mini" id="gps">📍 Gebruik mijn locatie</button>
        </div>
        <ul class="plaats-resultaten" aria-live="polite"></ul>
        ${metKaart ? `<div class="mini-kaart" id="mini-kaart"></div>` : ""}
        <small class="gps-status">${metKaart ? "Tik op de kaart om de plek aan te duiden." : ""}</small>
        <p class="klein locatie-hulp" hidden></p>

        <label for="w-notitie">Notitie</label>
        <textarea id="w-notitie" name="notitie" rows="3" maxlength="500" placeholder="Wat deed hij? Hoe was het weer? Met wie was je?">${esc(bestaande?.notitie)}</textarea>

        <div class="knoppen-rij">
          <button class="knop knop-groot" type="submit">${esc(knop)}</button>
          ${extraKnop ? `<button class="knop knop-wens ${extraKnop.aan ? "aan" : ""}" type="button" id="extra">${esc(extraKnop.tekst)}</button>` : ""}
        </div>
        ${verwijder ? `<button class="knop knop-gevaar" type="button" id="wis">Verwijder deze waarneming</button>` : ""}
      </form>
    </div>`, { bijSluiten: () => kaart?.remove() });

  const form = el.querySelector("form");
  const status = el.querySelector(".gps-status");
  let pos = bestaande?.lat != null ? { lat: bestaande.lat, lon: bestaande.lon } : null;
  let land = bestaande?.land ? { land: bestaande.land, landNaam: bestaande.landNaam } : null;
  let plaatsZelfGetypt = !!bestaande?.plaats;
  form.plaats.addEventListener("input", () => (plaatsZelfGetypt = form.plaats.value.trim() !== ""));

  const toonStatus = tekst => { status.textContent = tekst + (land?.land ? ` · ${vlag(land.land)} ${land.landNaam || ""}` : ""); };

  // Plaatsnaam en land opzoeken bij een nieuwe plek.
  const zoekPlaatsnaam = async (lat, lon) => {
    try {
      const info = await plaatsInfo(lat, lon);
      land = info.land ? { land: info.land, landNaam: info.landNaam } : null;
      if (info.plaats && !plaatsZelfGetypt) form.plaats.value = info.plaats;
      toonStatus("📍 Plek aangeduid");
    } catch { /* geen internet: plaats zelf typen */ }
  };

  // --- satellietkaartje om de plek te kiezen ---
  let speld = null;
  const zetSpeld = (lat, lon, { centreer = false } = {}) => {
    pos = { lat, lon };
    if (!kaart) return;
    if (!speld) {
      speld = speldMarker().setLngLat([lon, lat]).addTo(kaart);
      speld.on("dragend", () => { const p = speld.getLngLat(); kiesPlek(p.lat, p.lng); });
    } else speld.setLngLat([lon, lat]);
    if (centreer) kaart.flyTo({ center: [lon, lat], zoom: Math.max(kaart.getZoom(), 15), duration: 1200 });
  };
  const kiesPlek = (lat, lon, opties) => { zetSpeld(lat, lon, opties); toonStatus("📍 Plek aangeduid"); return zoekPlaatsnaam(lat, lon); };

  if (metKaart) {
    try {
      kaart = maakKaart(el.querySelector("#mini-kaart"), {
        stijl: KAART.kiesStijl, scherm: false,
        ...(pos ? { center: [pos.lat, pos.lon], zoom: 15 } : {}),
      });
      if (pos) zetSpeld(pos.lat, pos.lon);
      kaart.on("click", e => kiesPlek(e.lngLat.lat, e.lngLat.lng));
    } catch {
      el.querySelector("#mini-kaart")?.remove();
      kaart = null;
    }
  }
  if (bestaande) toonStatus(pos ? "📍 Plek aangeduid" : "Nog geen plek aangeduid");

  const hulp = el.querySelector(".locatie-hulp");
  const zoekLocatie = async () => {
    status.textContent = "Locatie zoeken…";
    hulp.hidden = true;
    try {
      const p = await haalPositie();
      zetSpeld(p.lat, p.lon, { centreer: true });
      toonStatus("📍 Je huidige locatie");
      await zoekPlaatsnaam(p.lat, p.lon);
      toonStatus("📍 Je huidige locatie");
    } catch (fout) {
      status.textContent = "";
      hulp.hidden = false;
      hulp.innerHTML = esc(gpsFoutTekst(fout)) + (isEmbed
        ? ` Of <a href="${VOLLEDIGE_APP}" target="_blank" rel="noopener">open Dodo Diary in een nieuw venster</a>, daar werkt je locatie misschien wel.`
        : "");
      form.plaats.focus();
    }
  };
  el.querySelector("#gps").addEventListener("click", zoekLocatie);

  // --- plaats zoeken op naam (pas na een klik of Enter) ---
  const resultaten = el.querySelector(".plaats-resultaten");
  const zoekOpNaam = async () => {
    const tekst = form.plaats.value.trim();
    if (tekst.length < 2) { form.plaats.focus(); return; }
    resultaten.innerHTML = `<li class="klein">Zoeken…</li>`;
    try {
      const lijst = await zoekPlaats(tekst);
      resultaten.innerHTML = lijst.length
        ? lijst.map((r, i) => `<li><button type="button" data-i="${i}">📍 ${esc(r.naam)}</button></li>`).join("")
        : `<li class="klein">Niets gevonden. Probeer een gemeente of stad.</li>`;
      resultaten.querySelectorAll("[data-i]").forEach(b => b.addEventListener("click", () => {
        const r = lijst[b.dataset.i];
        resultaten.innerHTML = "";
        land = r.land ? { land: r.land, landNaam: r.landNaam } : null;
        form.plaats.value = r.plaats || r.naam;
        plaatsZelfGetypt = true;
        zetSpeld(r.lat, r.lon, { centreer: true });
        hulp.hidden = true;
        toonStatus(kaart ? "📍 Gevonden. Tik op de kaart om de plek preciezer aan te duiden." : "📍 Plaats gevonden");
      }));
    } catch (fout) {
      resultaten.innerHTML = `<li class="klein">${esc(fout.message)}</li>`;
    }
  };
  el.querySelector("#zoek-plaats").addEventListener("click", zoekOpNaam);
  form.plaats.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); zoekOpNaam(); } });

  el.querySelector("#extra")?.addEventListener("click", () => { sluit(); extraKnop.actie(); });

  el.querySelector("#wis")?.addEventListener("click", () => {
    if (confirm("Deze waarneming verwijderen?")) { verwijder(); sluit(); }
  });

  form.addEventListener("submit", e => {
    e.preventDefault();
    sluit();
    opslaan({
      datum: new Date(form.datum.value).toISOString(),
      plaats: form.plaats.value.trim(),
      notitie: form.notitie.value.trim(),
      lat: pos?.lat ?? null,
      lon: pos?.lon ?? null,
      land: pos ? land?.land ?? null : null,
      landNaam: pos ? land?.landNaam ?? null : null,
    });
  });
}

// Snelkoppeling: een bestaande waarneming bewerken.
export function bewerkWaarneming(ctx, w) {
  const vogel = ctx.vogels.find(v => v.id === w.vogelId);
  if (!vogel) return;
  openWaarnemingDialoog({
    vogel, bestaande: w,
    titel: `${vogel.naam} bewerken`,
    knop: "💾 Opslaan",
    opslaan: wijziging => ctx.opslag.wijzigWaarneming(w.id, wijziging),
    verwijder: () => ctx.opslag.verwijderWaarneming(w.id),
  });
}
