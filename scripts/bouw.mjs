// Bouwstap voor Vercel (npm run bouw): controleert de app en vult de Mapbox-sleutel in.
// De sleutel komt uit de environment variable MAPBOX_TOKEN (een publieke "pk."-sleutel).
// Lokaal hoef je dit niet te draaien: dan vul je de sleutel in bij Instellingen in de app.
import { readFileSync, writeFileSync } from "node:fs";

const token = (process.env.MAPBOX_TOKEN || "").trim();
const pad = new URL("../app/js/config.js", import.meta.url);

if (!token) {
  console.warn("⚠️  Geen MAPBOX_TOKEN ingesteld: de kaarten werken pas als je die in Vercel toevoegt.");
} else if (!token.startsWith("pk.")) {
  console.error("✗ MAPBOX_TOKEN moet een publieke sleutel zijn (begint met pk.). Gebruik nooit een geheime sk.-sleutel.");
  process.exit(1);
} else {
  const oud = readFileSync(pad, "utf8");
  const nieuw = oud.replace(/mapboxSleutel: "[^"]*"/, "mapboxSleutel: " + JSON.stringify(token));
  if (nieuw === oud) { console.error("✗ mapboxSleutel niet gevonden in config.js"); process.exit(1); }
  writeFileSync(pad, nieuw);
  console.log("✓ Mapbox-sleutel ingevuld.");
}
if (!process.env.EBIRD_API_KEY) console.warn("⚠️  Geen EBIRD_API_KEY ingesteld: 'Recent gezien' werkt pas als je die in Vercel toevoegt.");
if (!process.env.EMBED_DOMEINEN) console.warn("ℹ️  Geen EMBED_DOMEINEN ingesteld: /embed kan alleen op dododiary.be zelf ingebed worden.");
