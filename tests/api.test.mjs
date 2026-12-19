import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { rond, maakLimiet } from "../api/_gemeen.js";
import { CSP_BASIS, frameAncestors } from "../api/_csp.js";
import { rond as rondBrowser, afstandKm } from "../app/js/locatie.js";

// --- nep-verzoek en nep-antwoord ---
function nepReq(url, { ip = "1.2.3.4", origin, host = "www.dododiary.be" } = {}) {
  return { method: "GET", url, headers: { host, "x-real-ip": ip, ...(origin ? { origin } : {}) }, socket: {} };
}
function nepRes() {
  const res = { statusCode: 200, headers: {}, body: "" };
  res.setHeader = (k, v) => { res.headers[k.toLowerCase()] = v; };
  res.end = b => { res.body = b ?? ""; };
  res.json = () => JSON.parse(res.body);
  return res;
}
async function roep(handler, url, opties) {
  const res = nepRes();
  await handler(nepReq(url, opties), res);
  return res;
}
function nepFetch(antwoord, log) {
  return async (url, init) => { log.push({ url: String(url), init }); return { ok: true, status: 200, json: async () => antwoord }; };
}

test("afronden op ongeveer 1 km, gelijk in browser en server", () => {
  assert.equal(rond(51.05432), 51.05);
  assert.equal(rond(3.72678), 3.73);
  assert.equal(rond(-0.004), -0);
  for (const x of [51.05432, 3.72678, -33.9249, 139.6917]) assert.equal(rond(x), rondBrowser(x));
});

test("afstand wordt exact berekend", () => {
  const gent = { lat: 51.0543, lon: 3.7174 }, brugge = { lat: 51.2093, lon: 3.2247 };
  const km = afstandKm(gent, brugge);
  assert.ok(km > 37 && km < 39, `Gent-Brugge ${km}`);
});

test("limiet per bezoeker", () => {
  const mag = maakLimiet({ max: 3, vensterMs: 1000 });
  assert.ok(mag("a", 0).ok); assert.ok(mag("a", 1).ok); assert.ok(mag("a", 2).ok);
  const nee = mag("a", 3);
  assert.equal(nee.ok, false); assert.equal(nee.wachtSec, 1);
  assert.ok(mag("b", 3).ok, "andere bezoeker telt apart");
  assert.ok(mag("a", 1000).ok, "nieuw venster");
});

test("frame-ancestors laat alleen geldige https-domeinen toe", () => {
  assert.equal(frameAncestors(""), "'self'");
  assert.equal(frameAncestors("https://www.mijnblog.be, https://mijnblog.be/"), "'self' https://www.mijnblog.be https://mijnblog.be");
  assert.equal(frameAncestors("http://slecht.be javascript:alert(1) * https://ok.be"), "'self' https://ok.be");
  assert.equal(frameAncestors("https://*.mijnblog.be"), "'self' https://*.mijnblog.be");
});

test("CSP in vercel.json komt overeen met api/_csp.js", () => {
  const cfg = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  const csp = cfg.headers.flatMap(r => r.headers).find(h => h.key === "Content-Security-Policy").value;
  assert.equal(csp, CSP_BASIS + "; frame-ancestors 'none'");
});

test("eBird: sleutel op de server, positie afgerond, privélocaties weg, gedeelde cache", async () => {
  const log = [];
  const echt = globalThis.fetch;
  process.env.EBIRD_API_KEY = "test-sleutel";
  globalThis.fetch = nepFetch([
    { locName: "Citadelpark", lat: 51.04, lng: 3.72, obsDt: "2026-12-01 10:00", howMany: 2, locationPrivate: false, userDisplayName: "X" },
    { locName: "Mijn tuin", lat: 51.05, lng: 3.73, obsDt: "2026-12-02", locationPrivate: true },
  ], log);
  try {
    const { default: ebird } = await import("../api/ebird.js");
    const res = await roep(ebird, "/api/ebird?soort=eurrob1&lat=51.05432&lon=3.72678", { ip: "9.9.9.1" });
    assert.equal(res.statusCode, 200);
    assert.match(log[0].url, /geo\/recent\/eurrob1\?lat=51\.05&lng=3\.73&dist=25/);
    assert.equal(log[0].init.headers["X-eBirdApiToken"], "test-sleutel");
    const d = res.json();
    assert.deepEqual(d.waarnemingen, [{ plaats: "Citadelpark", lat: 51.04, lon: 3.72, datum: "2026-12-01 10:00", aantal: 2 }]);
    assert.match(res.headers["cache-control"], /s-maxage=\d+/);
    assert.ok(!res.body.includes("test-sleutel"));

    // hetzelfde verzoek komt uit de cache: geen tweede oproep naar eBird
    await roep(ebird, "/api/ebird?soort=eurrob1&lat=51.0511&lon=3.7349", { ip: "9.9.9.2" });
    assert.equal(log.length, 1);

    assert.equal((await roep(ebird, "/api/ebird?soort=../../x")).statusCode, 400);
    assert.equal((await roep(ebird, "/api/ebird?soort=eurrob1&lat=999&lon=0")).statusCode, 400);
    assert.equal((await roep(ebird, "/api/ebird?soort=eurrob1", { origin: "https://andere-site.be" })).statusCode, 403);

    // limiet: na 40 nieuwe verzoeken van hetzelfde IP volgt 429
    let laatste;
    for (let i = 0; i < 41; i++) laatste = await roep(ebird, `/api/ebird?soort=eurrob1&lat=${(10 + i / 10).toFixed(2)}&lon=5`, { ip: "7.7.7.7" });
    assert.equal(laatste.statusCode, 429);
    assert.ok(Number(laatste.headers["retry-after"]) > 0);
  } finally {
    globalThis.fetch = echt;
  }
});

test("plaatsnamen: afgeronde positie, User-Agent en zoeken", async () => {
  const log = [];
  const echt = globalThis.fetch;
  try {
    const { default: plaats } = await import("../api/plaats.js");
    globalThis.fetch = nepFetch({ address: { suburb: "Sint-Pieters", city: "Gent", country_code: "BE", country: "België" } }, log);
    let res = await roep(plaats, "/api/plaats?lat=51.04321&lon=3.71987");
    assert.deepEqual(res.json(), { plaats: "Sint-Pieters, Gent", land: "be", landNaam: "België" });
    assert.match(log[0].url, /reverse\?.*lat=51\.04&lon=3\.72/);
    assert.match(log[0].init.headers["User-Agent"], /DodoDiary/);

    globalThis.fetch = nepFetch([{ display_name: "Brugge, West-Vlaanderen, Vlaanderen, België", lat: "51.2", lon: "3.2", name: "Brugge",
      address: { city: "Brugge", country_code: "be", country: "België" } }], log);
    res = await roep(plaats, "/api/plaats?q=%20Brugge%20");
    const r = res.json().resultaten[0];
    assert.equal(r.plaats, "Brugge"); assert.equal(r.lat, 51.2); assert.equal(r.land, "be");
    assert.match(log[1].url, /search\?.*q=brugge/);

    assert.equal((await roep(plaats, "/api/plaats?q=a")).statusCode, 400);
  } finally {
    globalThis.fetch = echt;
  }
});

test("embed: CSP met de ingestelde domeinen", async () => {
  process.env.EMBED_DOMEINEN = "https://www.mijnblog.be";
  const { default: embed } = await import("../api/embed.js");
  const res = await roep(embed, "/embed");
  assert.equal(res.statusCode, 200);
  assert.match(res.headers["content-security-policy"], /frame-ancestors 'self' https:\/\/www\.mijnblog\.be$/);
  assert.match(res.headers["permissions-policy"], /geolocation=\(self\)/);
  assert.match(res.body, /class="embed"/);
});
