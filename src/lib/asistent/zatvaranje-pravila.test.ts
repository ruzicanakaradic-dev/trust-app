// Testovi za „kupac samo zatvara razgovor“ (`npm test`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { oznakaNeposlate } from "@/lib/asistent/tipovi";
import { kupacSamoZatvara, samoZahvalnost, zavrsavaPitanjem } from "@/lib/asistent/zatvaranje-pravila";

type Smer = "kupac" | "bot" | "ruzica" | "sistem";
const p = (smer: Smer, tekst: string, prilozi: string[] = []) => ({ smer, tekst, prilozi });
const k = (tekst: string) => p("kupac", tekst);

test("samoZahvalnost: zahvalnost, potvrda i emoji", () => {
  for (const t of ["hvala", "Hvala!", "Naravno\nHvala", "naravno, hvala", "Hvala vam puno 💜", "ok", "Okej, važi", "u redu", "👍", "💜💜", "Super, hvala", "Pozdrav", "Hvala, prijatno"]) {
    assert.equal(samoZahvalnost(k(t)), true, t);
  }
});

test("samoZahvalnost: sve što nešto traži ili odgovara nije zatvaranje", () => {
  for (const t of ["Hocu, hvala", "da", "može", "Hvala, a koliko je dostava?", "hvala?", "Hvala, uzeću 2,5 kg", "Jos cu malo da pogledam koje torte imate", "", "   "]) {
    assert.equal(samoZahvalnost(k(t)), false, JSON.stringify(t));
  }
  // slika uz „hvala“ traži pogled
  assert.equal(samoZahvalnost(p("kupac", "hvala", ["https://x/slika.jpg"])), false);
  assert.equal(samoZahvalnost({ ...k("hvala"), drugi_prilozi: [{ vrsta: "objava", url: "https://x" }] } as never), false);
});

test("zavrsavaPitanjem: znak pitanja na kraju, i sa emojijem posle", () => {
  assert.equal(zavrsavaPitanjem("Da li vam odgovara 2,5 kg?"), true);
  assert.equal(zavrsavaPitanjem("Na koje ime da je vodimo? 💜"), true);
  assert.equal(zavrsavaPitanjem("Biće 1000 dinara jer ću imati još porudžbina"), false);
  assert.equal(zavrsavaPitanjem("Koliko kg? Javite mi adresu."), false);
});

test("kupacSamoZatvara: razgovor od 17.12. (vlasnica rekla cenu dostave, kupac zahvalio)", () => {
  const poruke = [
    k("Da li donosite na adresu, koliko kosta dostava?"),
    p("ruzica", "Dostava, bice 1000 dinara jer cu sigurno imati jos porudzbina"),
    p("ruzica", "Jesam dalje malo od Beograda ali gledam da napravim par porudzbina pa da svima bude najpovoljnije, i meni i Vama"),
    k("Naravno\nHvala"),
  ];
  assert.equal(kupacSamoZatvara(poruke), true);
  // sistemska beleška između ne menja ništa
  assert.equal(kupacSamoZatvara([...poruke.slice(0, 3), p("sistem", "x"), poruke[3]]), true);
});

test("kupacSamoZatvara: kad smo pitali, „ok“ je odgovor i asistent nastavlja", () => {
  assert.equal(kupacSamoZatvara([k("Esterhazi"), p("bot", "Da li biste želeli dostavu ili lično preuzimanje?"), k("ok")]), false);
  assert.equal(kupacSamoZatvara([k("Esterhazi"), p("ruzica", "Može 2,5 kg?"), k("naravno")]), false);
});

test("kupacSamoZatvara: ako je i jedna kupčeva poruka pitanje, asistent odgovara", () => {
  assert.equal(kupacSamoZatvara([p("bot", "Poslato je Ružici na potvrdu."), k("hvala"), k("a kad stiže odgovor")]), false);
  assert.equal(kupacSamoZatvara([p("bot", "Poslato je Ružici na potvrdu."), k("hvala"), k("💜")]), true);
});

test("kupacSamoZatvara: kupac ne čeka, ili mu se niko još nije javio", () => {
  assert.equal(kupacSamoZatvara([]), false);
  assert.equal(kupacSamoZatvara([k("hvala")]), false); // prva poruka kupca: asistent se predstavlja
  assert.equal(kupacSamoZatvara([k("Imate li reformu"), p("ruzica", "Imamo")]), false);
});

test("kupacSamoZatvara: neposlat odgovor asistenta se ne računa kao naša poruka", () => {
  const neposlata = { smer: "bot" as const, tekst: "Hvala vama 💜", prilozi: [], greska: oznakaNeposlate("Instagram nije dozvolio slanje") };
  assert.equal(kupacSamoZatvara([p("bot", "Da li vam odgovara subota?"), k("Važi"), neposlata, k("hvala")]), false);
});
