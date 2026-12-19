// Detailscherm van één vogel: het kaartje, je waarnemingen (bewerkbaar), kaart en eBird.
import { kaartHtml, koppelGeluid } from "../kaartje.js";
import { esc, datumTekst, zzKleur } from "../ui.js";
import { recenteWaarnemingen, soortPagina } from "../ebird.js";
import { openSpotDialoog } from "./spotten.js";
import { bewerkWaarneming } from "../waarneming-dialoog.js";
import { kaartBeschikbaar, maakKaart, stickerMarker, popup, grenzen } from "../kaartlaag.js";
import { haalPositie, zoekPlaats, gpsFoutTekst, afstandTekst } from "../locatie.js";
import { isEmbed, VOLLEDIGE_APP } from "../embed.js";

// Gekozen buurt voor "Recent gezien" (alleen zolang de pagina open is, niet bewaard).
let buurt = null;   // { lat, lon, naam }

export function vogelScherm(root, ctx, id) {
  const v = ctx.vogels.find(x => x.id === id);
  if (!v) { root.innerHTML = `<p class="leeg">Deze vogel bestaat niet (meer).</p>`; return; }
  const lijst = ctx.status.perVogel.get(id) || [];
  const heb = lijst.length > 0;
  const metPlek = lijst.filter(w => w.lat != null);
  const opWish = ctx.opslag.opWishlist(id);
  let onthuld = heb || opWish;   // wensvogels mag je al helemaal bekijken

  const teken = () => {
    root.innerHTML = `
      <a class="terug" href="#/">← Alle vogels</a>
      ${kaartHtml(v, { eerste: lijst[0], verborgen: !onthuld })}
      <div class="acties">
        ${!onthuld ? `<button class="knop knop-licht" id="onthul">👀 Wie is het? (spieken)</button>` : ""}
        <button class="knop knop-groot" id="spot">${heb ? "🔭 Ik zag hem nog eens!" : "🔭 Ik heb hem gespot!"}</button>
      </div>
      <div class="acties acties-klein">
        ${heb ? "" : `<button class="knop knop-wens ${opWish ? "aan" : ""}" id="wish" aria-pressed="${opWish}">${opWish ? "⭐ Staat op je wenslijst" : "⭐ Wil ik zien"}</button>`}
        ${heb || opWish ? `<a class="knop knop-licht" href="#/spel">🎮 Oefen in Raad de vogel</a>` : ""}
      </div>

      ${heb ? `
      <section class="blok">
        <h3>Mijn waarnemingen (${lijst.length})</h3>
        ${metPlek.length && kaartBeschikbaar() ? `<div class="vogel-kaart" id="vogel-kaart"></div>` : ""}
        <ul class="waarnemingen">
          ${[...lijst].reverse().map(w => `
            <li>
              <div class="w-tekst"><strong>${datumTekst(w.datum, { tijd: true })}</strong>
                <span>📍 ${esc(w.plaats || "Onbekende plaats")}</span>
                ${w.notitie ? `<p class="notitie">${esc(w.notitie)}</p>` : `<button class="link-knop" data-bewerk="${w.id}">+ notitie toevoegen</button>`}
              </div>
              <button class="knop-mini" data-bewerk="${w.id}" aria-label="Bewerk deze waarneming">✏️</button>
            </li>`).join("")}
        </ul>
      </section>` : ""}

      ${onthuld && v.ebird ? `
      <section class="blok" id="ebird">
        <h3>Recent gezien door vogelaars</h3>
        <p class="klein" id="ebird-waar"></p>
        <div id="ebird-inhoud"><p class="klein">Laden…</p></div>
        <div class="knoppen-locatie">
          <button class="knop-mini" id="ebird-gps">📍 Gebruik mijn locatie</button>
        </div>
        <p class="klein locatie-hulp" id="ebird-hulp" hidden></p>
        <form class="formulier" id="ebird-zoek" hidden>
          <span class="rij"><input name="q" placeholder="Zoek een plaats, bv. Brugge" autocomplete="off" enterkeyhint="search" aria-label="Zoek een plaats">
          <button class="knop-mini" type="submit">🔎 Zoek</button></span>
          <ul class="plaats-resultaten" aria-live="polite"></ul>
        </form>
        <p class="klein"><a href="${soortPagina(v.ebird)}" target="_blank" rel="noopener">Meer over deze vogel op eBird →</a>
          · Gegevens: eBird (Cornell Lab of Ornithology)</p>
      </section>` : ""}
    `;

    koppelGeluid(root);
    root.querySelector("#onthul")?.addEventListener("click", () => { onthuld = true; teken(); });
    root.querySelector("#spot").addEventListener("click", () => openSpotDialoog(ctx, v));
    root.querySelector("#wish")?.addEventListener("click", () => ctx.opslag.wisselWishlist(v.id));
    root.querySelectorAll("[data-bewerk]").forEach(b => b.addEventListener("click", () =>
      bewerkWaarneming(ctx, lijst.find(w => w.id === b.dataset.bewerk))));

    const kaartEl = root.querySelector("#vogel-kaart");
    if (kaartEl) {
      try {
        const punten = metPlek.map(w => [w.lat, w.lon]);
        const kaart = maakKaart(kaartEl, { center: punten[0], zoom: 12, scrollZoom: false });
        metPlek.forEach(w => stickerMarker(v, { kleur: zzKleur(v.zeldzaamheid), grootte: 38 })
          .setLngLat([w.lon, w.lat])
          .setPopup(popup(`<strong>${datumTekst(w.datum)}</strong><br>${esc(w.plaats || "")}`))
          .addTo(kaart));
        if (punten.length > 1) kaart.once("load", () => kaart.fitBounds(grenzen(punten), { padding: 40, maxZoom: 14, duration: 0 }));
      } catch { kaartEl.remove(); }
    }

    if (onthuld && v.ebird) koppelEbird(root, v, lijst.filter(w => w.lat != null).at(-1));
  };
  teken();
}

function koppelEbird(root, v, laatste) {
  const hulp = root.querySelector("#ebird-hulp");
  const zoekForm = root.querySelector("#ebird-zoek");
  const kies = b => { buurt = b; hulp.hidden = true; zoekForm.hidden = true; laadEbird(root, v, laatste); };

  root.querySelector("#ebird-gps").addEventListener("click", async () => {
    hulp.hidden = false;
    hulp.textContent = "Locatie zoeken…";
    try {
      const p = await haalPositie();
      kies({ ...p, naam: "jou" });
    } catch (fout) {
      hulp.innerHTML = esc(gpsFoutTekst(fout).replace(" of tik op de kaart", "")) + (isEmbed
        ? ` Of <a href="${VOLLEDIGE_APP}" target="_blank" rel="noopener">open Dodo Diary in een nieuw venster</a>.` : "");
      zoekForm.hidden = false;
      zoekForm.q.focus();
    }
  });

  zoekForm.addEventListener("submit", async e => {
    e.preventDefault();
    const uit = zoekForm.querySelector(".plaats-resultaten");
    uit.innerHTML = `<li class="klein">Zoeken…</li>`;
    try {
      const lijst = await zoekPlaats(zoekForm.q.value);
      uit.innerHTML = lijst.length
        ? lijst.map((r, i) => `<li><button type="button" data-i="${i}">📍 ${esc(r.naam)}</button></li>`).join("")
        : `<li class="klein">Niets gevonden. Probeer een gemeente of stad.</li>`;
      uit.querySelectorAll("[data-i]").forEach(b => b.addEventListener("click", () => {
        const r = lijst[b.dataset.i];
        kies({ lat: r.lat, lon: r.lon, naam: r.plaats || r.naam });
      }));
    } catch (fout) { uit.innerHTML = `<li class="klein">${esc(fout.message)}</li>`; }
  });

  laadEbird(root, v, laatste);
}

async function laadEbird(root, v, laatste) {
  const doel = root.querySelector("#ebird-inhoud");
  const waar = root.querySelector("#ebird-waar");
  if (!doel) return;
  const bij = buurt || (laatste ? { lat: laatste.lat, lon: laatste.lon, naam: laatste.plaats || "je laatste waarneming" } : null);
  waar.textContent = bij
    ? `De laatste 30 dagen, in de buurt van ${bij.naam === "jou" ? "jou" : bij.naam}:`
    : "De laatste 30 dagen, in heel België:";
  doel.innerHTML = `<p class="klein">Laden…</p>`;
  try {
    const { straalKm, waarnemingen } = await recenteWaarnemingen(v.ebird, { bij });
    const obs = waarnemingen.slice(0, 5);
    doel.innerHTML = obs.length
      ? `<ul class="ebird-lijst">${obs.map(o => `<li><strong>${esc(o.plaats)}</strong><span>${datumTekst(o.datum)}${o.aantal ? ` · ${o.aantal}×` : ""}${o.afstandKm != null ? ` · <span class="afstand">${afstandTekst(o.afstandKm)}</span>` : ""}</span></li>`).join("")}</ul>`
      : `<p class="klein">De laatste 30 dagen niet gemeld${bij ? ` binnen ${straalKm || 25} km` : " in België"}. Een echte uitdaging!</p>`;
  } catch (e) {
    doel.innerHTML = `<p class="klein">Kon eBird niet bereiken: ${esc(e.message)}</p>`;
  }
}
