// ČISTA pravila (bez baze i mreže): da li kupac samo zatvara razgovor.
//
// Kupac često na kraju napiše samo „hvala“, „ok“, „naravno, hvala“ ili pošalje
// emoji. Takva poruka ne traži odgovor. Ako bi asistent tada pisao, kupac dobija
// suvišnu poruku, a posle vlasnice i poruku koja se meša u njen dogovor (17.12.:
// posle „Naravno, hvala“ asistent je preuzeo razgovor i „ispravio“ njenu cenu dostave).
//
// Asistent ćuti kad su SVE kupčeve poruke posle naše poslednje (asistentove ili
// vlasničine) samo zahvalnost ili potvrda, a naša poslednja poruka nije bila
// pitanje. Kad smo pitali („Da li vam odgovara 2,5 kg?“), „ok“ ili „naravno“ je
// odgovor i razgovor ide dalje.

import { razlogNeposlate, type Poruka } from "@/lib/asistent/tipovi";
import { bezKvacica } from "@/lib/asistent/validacija";

// Reči od kojih se sastoji poruka koja samo zahvaljuje ili potvrđuje (bez kvačica,
// malim slovima). Namerno NEMA „da“, „može“, „hoću“: to su odgovori koji traže nastavak.
const RECI_ZATVARANJA = new Set([
  "hvala", "hvla", "hvl", "fala", "vam", "vama", "puno", "mnogo", "lepo", "najlepse", "veliko",
  "naravno", "ok", "okej", "oke", "okey", "okay", "kk", "u", "redu", "vazi", "se", "super",
  "odlicno", "divno", "sjajno", "dogovoreno", "razumem", "jasno", "pozdrav", "pozdravi",
  "prijatno", "cao", "ciao", "lep", "dan", "vece", "laku", "noc", "i", "vi", "takodje",
  "thanks", "thank", "you", "thx",
]);

type PorukaZaZatvaranje = Pick<Poruka, "smer" | "tekst" | "prilozi"> & Partial<Pick<Poruka, "drugi_prilozi" | "greska">>;

// Jedna poruka kupca: samo zahvalnost/potvrda ili samo emoji, bez priloga.
export function samoZahvalnost(p: PorukaZaZatvaranje): boolean {
  if (p.prilozi.length > 0 || (p.drugi_prilozi ?? []).length > 0) return false;
  const sirov = p.tekst.trim();
  if (!sirov) return false;
  if (sirov.includes("?")) return false;
  const reci = bezKvacica(sirov).split(" ").filter(Boolean);
  // samo emoji ili znakovi (npr. „👍“, „💜💜“, „:)“)
  if (reci.length === 0) return true;
  if (reci.length > 6) return false;
  return reci.every((r) => RECI_ZATVARANJA.has(r));
}

// Da li tekst završava pitanjem (dozvoljeni su emoji i razmaci posle znaka pitanja).
export function zavrsavaPitanjem(tekst: string): boolean {
  return /\?[^\p{L}\p{N}]*$/u.test(tekst.trim());
}

// `poruke` su poruke razgovora hronološki (kao iz `poslednjePoruke`).
export function kupacSamoZatvara(poruke: PorukaZaZatvaranje[]): boolean {
  const vidljive = poruke.filter((p) => p.smer !== "sistem" && !razlogNeposlate(p.greska));
  let i = vidljive.length - 1;
  const kupceve: PorukaZaZatvaranje[] = [];
  while (i >= 0 && vidljive[i].smer === "kupac") kupceve.push(vidljive[i--]);
  if (kupceve.length === 0 || i < 0) return false; // kupac ne čeka, ili mu se niko još nije javio
  if (zavrsavaPitanjem(vidljive[i].tekst)) return false;
  return kupceve.every(samoZahvalnost);
}
