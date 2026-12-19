# Dodo Diary online zetten: stappenplan

Dit stappenplan is geschreven voor iemand die niet programmeert. Je werkt alleen in de
browser: op GitHub, Vercel, Mapbox, eBird, bij je domeinregistrar en in WordPress.
Reken op een uur voor de eerste keer.

> De knoppen en menu's van Vercel en Mapbox veranderen soms van naam. Staat iets er net
> anders, zoek dan naar een knop die ongeveer hetzelfde zegt.

**Wat je nodig hebt**

| Wat | Waarom | Kost |
|---|---|---|
| Je GitHub-account (heb je al) | Daar staat de code | Gratis |
| Een Vercel-account (plan *Hobby*) | Zet de website online, met HTTPS | Gratis voor een niet-commercieel hobbyproject |
| Een Mapbox-account | Satellietkaarten | Gratis tot 50.000 keer een kaart laden per maand |
| Een eBird-sleutel | "Recent gezien door vogelaars" | Gratis, voor niet-commercieel gebruik |
| Het domein `dododiary.be` | Het adres van de site | Bij je registrar (bv. Combell, One.com, Versio…) |

---

## Stap 1. De code klaarzetten op GitHub

1. Open de repository **vollenbakmarketing-oss/Birdlist** op github.com.
2. Voeg de nieuwe versie samen met de hoofdtak: open de *pull request* en klik op **Merge pull request**.
   (Claude kan die pull request voor je aanmaken.)

### De repository privé zetten (aangeraden)

1. Ga in de repository naar **Settings** → helemaal onderaan **Danger Zone** → **Change visibility** → **Make private**.
2. Er staan geen geheime sleutels in de code. Die zet je verderop in Vercel.

> ⚠️ **Let op bij Vercel Hobby.** Het gratis Hobby-plan kan een *privé* repository die bij een
> GitHub-**organisatie** hoort (zoals `vollenbakmarketing-oss`) mogelijk niet koppelen. Ziet je
> repository er in stap 2 niet tussen, of krijg je een melding over het plan, kies dan één van
> deze oplossingen:
> - **Verplaats de repository naar je persoonlijke GitHub-account**: Settings → Danger Zone →
>   **Transfer ownership** → je eigen gebruikersnaam. Daarna gaat het wel.
> - Of laat de repository publiek. Ook dat is veilig, want er staan geen sleutels in.

## Stap 2. De site online zetten met Vercel

1. Ga naar **vercel.com** en kies **Sign Up** → **Continue with GitHub**. Kies het plan **Hobby**.
2. Klik op **Add New…** → **Project**.
3. Geef Vercel toegang tot je repository (**Adjust GitHub App Permissions** als hij er niet tussen staat)
   en klik bij **Birdlist** op **Import**.
4. Laat de instellingen staan zoals ze zijn. De juiste instellingen staan al in het bestand `vercel.json`.
   (Bij *Framework Preset* mag **Other** staan.)
5. Open **Environment Variables** en voeg deze toe. Klik na elke variabele op **Add**:

   | Name | Value | Waar vind je die? |
   |---|---|---|
   | `EBIRD_API_KEY` | je eBird-sleutel | Stap 3 |
   | `MAPBOX_TOKEN` | je Mapbox-sleutel (begint met `pk.`) | Stap 4 |
   | `EMBED_DOMEINEN` | de adressen van je WordPress-site, bv. `https://www.mijnsite.be https://mijnsite.be` | Stap 6 |

   Heb je ze nog niet allemaal? Dan kan je ze later toevoegen via **Settings → Environment Variables**,
   gevolgd door een **Redeploy** (zie stap 7).
6. Klik op **Deploy**. Na een minuutje staat de site online op een tijdelijk adres, zoals
   `birdlist-xxxx.vercel.app`. Open het en kijk of alles werkt.

## Stap 3. De eBird-sleutel

1. Meld je aan op **ebird.org** (gratis account).
2. Ga naar **ebird.org/api/keygen**, vul het formulier in en kopieer de sleutel.
3. Zet hem in Vercel als `EBIRD_API_KEY`.

De sleutel komt nooit in de browser van bezoekers terecht: alleen de server van Vercel gebruikt hem.
Elke bezoeker mag hooguit 40 opzoekingen per 10 minuten doen, en bezoekers uit dezelfde buurt
delen de antwoorden. Zo kan niemand je sleutel uitputten.

## Stap 4. De Mapbox-sleutel

1. Maak een account op **account.mapbox.com**.
2. Ga naar **Tokens** → **Create a token**. Geef hem een naam, bv. *Dodo Diary*.
3. Vul bij **URL restrictions** in: `https://www.dododiary.be`, en om te testen ook je
   tijdelijke Vercel-adres (bv. `https://birdlist-xxxx.vercel.app`).
4. Klik op **Create token** en kopieer de sleutel (begint met `pk.`).
5. Zet hem in Vercel als `MAPBOX_TOKEN`. Gebruik **nooit** een sleutel die met `sk.` begint.

## Stap 5. Het domein www.dododiary.be koppelen

1. Open in Vercel je project → **Settings** → **Domains**.
2. Typ `www.dododiary.be` en klik op **Add**. Voeg ook `dododiary.be` toe. Vercel stelt dan zelf voor om
   `dododiary.be` door te sturen naar `www.dododiary.be`; kies dat.
3. Vercel toont nu welke **DNS-records** je moet aanmaken. Meestal is dat:

   | Type | Naam / host | Waarde |
   |---|---|---|
   | `CNAME` | `www` | de waarde die Vercel toont (bv. `cname.vercel-dns.com`) |
   | `A` | `@` (of leeg) | het IP-adres dat Vercel toont (bv. `76.76.21.21`) |

4. Meld je aan bij je domeinregistrar, open het **DNS-beheer** van `dododiary.be` en maak die records aan.
   Neem de waarden **exact** over van het scherm van Vercel. Verwijder bestaande `A`- of `CNAME`-records
   voor `www` en `@` die ermee botsen.
5. Wacht. Na enkele minuten tot een paar uur zet Vercel er een groen vinkje bij. Het **HTTPS-certificaat**
   wordt automatisch gemaakt. HTTPS is nodig om de locatie te mogen gebruiken.

## Stap 6. De app in WordPress plaatsen

1. Zet eerst in Vercel de variabele `EMBED_DOMEINEN` op het adres van je WordPress-site, **met** `https://`
   en zonder `/` op het einde. Zet zowel de versie met als zonder `www` erin, gescheiden door een spatie:
   `https://www.mijnsite.be https://mijnsite.be`
   Doe daarna een **Redeploy** (stap 7). Alleen op die adressen kan de app ingebed worden. Op andere
   websites blijft het iframe leeg.
2. Open in WordPress de pagina waar de app moet komen en voeg een blok **Eigen HTML** (*Custom HTML*) toe.
3. Plak deze code erin:

```html
<!-- Dodo Diary: plak dit in een blok "Eigen HTML" (Custom HTML) in WordPress. -->
<iframe id="dododiary" src="https://www.dododiary.be/embed" title="Dodo Diary, het vogellogboek"
  allow="geolocation" loading="lazy"
  style="width:100%;height:760px;border:0;border-radius:16px;display:block;"></iframe>
<script>
(function () {
  var app = document.getElementById("dododiary");
  window.addEventListener("message", function (e) {
    if (e.origin !== "https://www.dododiary.be" || e.source !== app.contentWindow || !e.data) return;
    if (e.data.type === "dododiary:hoogte") {
      app.style.height = Math.max(400, Math.min(Number(e.data.hoogte) || 0, 20000)) + "px";
    }
    if (e.data.type === "dododiary:naarboven") {
      var boven = app.getBoundingClientRect().top;
      if (boven < 0 || boven > window.innerHeight * 0.6) app.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
})();
</script>
<p style="font-size:14px;">Werkt het niet? <a href="https://www.dododiary.be/" target="_blank" rel="noopener">Open Dodo Diary in een nieuw venster</a>.</p>
```

4. Klik op **Bijwerken** / **Publiceren** en bekijk de pagina.

**Goed om te weten**

- `allow="geolocation"` laat de app in het iframe de locatie vragen. Het stukje `<script>` zorgt ervoor
  dat het iframe automatisch even hoog wordt als de app, en dat de pagina naar boven scrolt als er
  een venster opengaat.
- Sommige WordPress-thema's of beveiligingsplugins blokkeren de locatie in een iframe. Dan biedt de app
  vanzelf aan om de plaats op naam te zoeken, met een link naar de volledige app.
- Haalt WordPress het `<script>` weg? Dan heb je een beheerdersaccount nodig om scripts te plaatsen.
  Zonder script werkt de app ook, maar met een vaste hoogte van 760 pixels en een eigen schuifbalk.
- Het logboek in het iframe staat los van het logboek op www.dododiary.be. Dat komt doordat browsers
  de opslag van ingebedde sites apart houden. Met **Instellingen → Back-up** kan je het overzetten.

## Stap 7. Later updaten

- **Iets aanpassen?** Pas het bestand aan op GitHub (potloodje → **Commit changes**), of laat Claude een
  pull request maken en klik op **Merge**. Vercel zet de nieuwe versie **automatisch** online, meestal
  binnen een minuut. Faalt een test, dan blijft de vorige versie gewoon online.
- **Een sleutel of `EMBED_DOMEINEN` gewijzigd?** Ga in Vercel naar **Deployments**, klik bij de bovenste
  op **⋯** → **Redeploy**. Pas daarna is de wijziging actief.
- **Iets misgegaan?** Ga naar **Deployments**, kies een vorige versie die wel werkte en klik op
  **⋯** → **Promote to Production** (of **Instant Rollback**).
- **Nieuwe versie op gsm's die de app op het startscherm hebben?** Verhoog het getal bij `VERSIE` in
  `app/sw.js` (bv. `dododiary-v7` → `dododiary-v8`).

## Stap 8. Controlelijst voor je de site aankondigt

- [ ] `https://www.dododiary.be` opent, met een slotje in de adresbalk.
- [ ] De kaarten verschijnen (anders: `MAPBOX_TOKEN` of de URL-beperking in Mapbox nakijken).
- [ ] Bij een vogel die je spotte, staat "Recent gezien door vogelaars" met plekken (anders: `EBIRD_API_KEY`).
- [ ] **Gebruik mijn locatie** vraagt pas toestemming na een klik.
- [ ] De privacytekst klopt: open `https://www.dododiary.be/privacy.html`. **Pas het e-mailadres aan**
      (`privacy@dododiary.be`) in `app/privacy.html` naar een adres dat echt bestaat.
- [ ] Een link delen op WhatsApp of Facebook toont de deelafbeelding.
- [ ] Het iframe in WordPress groeit mee en werkt.

## Extra (optioneel)

- **Extra rem op verzoeken:** in Vercel kan je onder **Firewall** een regel voor *rate limiting* toevoegen
  voor paden die met `/api/` beginnen, bv. 60 verzoeken per minuut per IP-adres. De app heeft al een eigen
  limiet. Die geldt per serverinstantie, dus dit is een extra vangnet.
- **Kosten:** op het Vercel Hobby-plan betaal je niets. Haal je de gratis limieten, dan pauzeert Vercel de site
  tot de volgende maand. Bij Mapbox zijn 50.000 kaartladingen per maand gratis. Heb je bij Mapbox een
  betaalkaart ingesteld, dan kan daarboven wel betaald worden: stel in je Mapbox-account een
  waarschuwing in (*billing alert*) en kijk af en toe naar het verbruik.
- **Blijft het niet-commercieel?** eBird, het gratis Vercel-plan en een deel van de geluiden van xeno-canto
  zijn alleen gratis voor niet-commercieel gebruik. Komt er ooit reclame of een betalende versie, kijk dan
  eerst die voorwaarden opnieuw na.
