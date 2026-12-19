// Alleen voor de inbedversie (/embed): meldt de hoogte van de inhoud aan de pagina waarin de
// app staat (bv. WordPress), zodat het iframe automatisch meegroeit. Bij een venster
// (spotten, bewerken…) vragen we de pagina om naar de bovenkant van de app te scrollen.
// Het bijhorende stukje code voor WordPress staat in STAPPENPLAN.md.

export const isEmbed = document.documentElement.classList.contains("embed");
export const VOLLEDIGE_APP = "https://www.dododiary.be/";

if (isEmbed && window.parent !== window) {
  let vorige = 0;
  const meld = () => {
    const modal = document.querySelector(".modal-achtergrond:not(.weg) .modal");
    // Een venster staat los van de pagina: zorg dat het iframe hoog genoeg is om het te tonen.
    document.body.style.minHeight = modal ? Math.ceil(modal.scrollHeight + 48) + "px" : "";
    const hoogte = Math.ceil(document.documentElement.scrollHeight);
    if (Math.abs(hoogte - vorige) > 2) {
      vorige = hoogte;
      window.parent.postMessage({ type: "dododiary:hoogte", hoogte }, "*");
    }
  };
  new ResizeObserver(meld).observe(document.documentElement);
  new MutationObserver(lijst => {
    meld();
    const nieuwVenster = lijst.some(m => [...m.addedNodes].some(n => n.classList?.contains("modal-achtergrond")));
    if (nieuwVenster) window.parent.postMessage({ type: "dododiary:naarboven" }, "*");
  }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener("hashchange", () => window.parent.postMessage({ type: "dododiary:naarboven" }, "*"));
  window.addEventListener("load", meld);
}
