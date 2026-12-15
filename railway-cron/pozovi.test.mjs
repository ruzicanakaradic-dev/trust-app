import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { PUTANJE, pokreni, procitajPodesavanja } from "./pozovi.mjs";

// Lokalni server umesto aplikacije; `odgovori` mapira putanju na [status, telo, zaglavlja].
async function saServerom(t, odgovori) {
  const pozivi = [];
  const server = createServer((req, res) => {
    pozivi.push({ putanja: req.url, auth: req.headers.authorization });
    const o = odgovori[req.url];
    if (o === "cuti") return; // nikad ne odgovori
    const [status, telo, zaglavlja] = o ?? [200, '{"ok":true}'];
    res.writeHead(status, zaglavlja).end(telo);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  t.mock.method(console, "log", () => {});
  const greske = t.mock.method(console, "error", () => {});
  const env = { APP_URL: `http://127.0.0.1:${server.address().port}/`, CRON_SECRET: " tajna " };
  return { pozivi, greske, env };
}

test("zove obe rute sa tajnom, redom", async (t) => {
  const { pozivi, env } = await saServerom(t, {});
  assert.equal(await pokreni(env), true);
  assert.deepEqual(pozivi, PUTANJE.map((putanja) => ({ putanja, auth: "Bearer tajna" })));
});

test("pad prve rute ne sprečava drugu, ali je ishod neuspeh", async (t) => {
  const { pozivi, env } = await saServerom(t, { [PUTANJE[0]]: [500, '{"error":"Greška"}'] });
  assert.equal(await pokreni(env), false);
  assert.equal(pozivi.length, 2);
});

test("401, preusmerenje i odgovor koji nije JSON nisu uspeh", async (t) => {
  for (const odgovor of [
    [401, '{"error":"Neautorizovano"}'],
    [307, "", { location: "/prijava" }],
    [200, "<html></html>"],
  ]) {
    await t.test(String(odgovor[0]), async (t) => {
      const { greske, pozivi, env } = await saServerom(t, { [PUTANJE[1]]: odgovor });
      assert.equal(await pokreni(env), false);
      assert.equal(pozivi.length, 2);
      const ispis = greske.mock.calls.map((c) => c.arguments.join(" ")).join("\n");
      assert.ok(!ispis.includes("tajna"));
    });
  }
});

test("istek roka je neuspeh i ne ponavlja poziv", async (t) => {
  const { pozivi, env } = await saServerom(t, { [PUTANJE[0]]: "cuti" });
  assert.equal(await pokreni(env, { rokMs: 200 }), false);
  assert.deepEqual(pozivi.map((p) => p.putanja), PUTANJE);
});

test("podešavanja: bez tajne, bez adrese i http se odbijaju", () => {
  const APP_URL = "https://primer.rs";
  assert.throws(() => procitajPodesavanja({ APP_URL }), /CRON_SECRET/);
  assert.throws(() => procitajPodesavanja({ CRON_SECRET: "x" }), /APP_URL/);
  assert.throws(() => procitajPodesavanja({ APP_URL: "http://primer.rs", CRON_SECRET: "x" }), /https/);
  assert.equal(procitajPodesavanja({ APP_URL: APP_URL + "/", CRON_SECRET: "x" }).osnova, APP_URL);
});
