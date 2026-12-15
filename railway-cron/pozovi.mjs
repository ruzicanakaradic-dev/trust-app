// Railway cron: pozove pozadinske poslove aplikacije i odmah završi.
// Bez paketa. Podešavanje: docs/railway-cron.md
//
// Env: APP_URL (npr. https://reminder-neon-one.vercel.app), CRON_SECRET (isti kao na Vercel-u)
import { pathToFileURL } from "node:url";

export const PUTANJE = ["/api/cron/reminders", "/api/cron/asistent"];

// Ruta asistenta na Vercel-u sme da traje 60 s; čekamo malo duže od toga.
const ROK_MS = 75_000;

export function procitajPodesavanja(env) {
  const tajna = env.CRON_SECRET?.trim();
  if (!tajna) throw new Error("Nedostaje CRON_SECRET.");
  let url;
  try {
    url = new URL(env.APP_URL?.trim() ?? "");
  } catch {
    throw new Error("APP_URL nedostaje ili nije ispravna adresa.");
  }
  // Tajna ne sme da putuje nešifrovano (osim u lokalnoj probi).
  if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname)) {
    throw new Error("APP_URL mora da počinje sa https://");
  }
  return { osnova: url.origin, tajna };
}

async function pozovi(osnova, putanja, tajna, rokMs) {
  try {
    const res = await fetch(osnova + putanja, {
      headers: { Authorization: `Bearer ${tajna}` },
      redirect: "manual", // preusmerenje znači pogrešan APP_URL, ne uspeh
      signal: AbortSignal.timeout(rokMs),
    });
    const tekst = await res.text();
    let ok = false;
    try {
      ok = res.ok && JSON.parse(tekst)?.ok === true;
    } catch {
      // odgovor nije JSON → nije uspeh
    }
    console[ok ? "log" : "error"](`${ok ? "OK" : "GREŠKA"} ${putanja} ${res.status} ${tekst.slice(0, 300)}`);
    return ok;
  } catch (e) {
    console.error(`GREŠKA ${putanja} ${e?.name ?? ""} ${e?.cause?.code ?? e?.message ?? ""}`);
    return false;
  }
}

// Poslovi idu redom; pad jednog ne sprečava drugi. Namerno nema ponavljanja:
// posle isteka roka prvi poziv možda još radi na serveru, pa bi odmah ponovljen
// mogao da pošalje isti podsetnik dvaput. Sledeći krug ionako stiže za 15 min.
export async function pokreni(env, { rokMs = ROK_MS } = {}) {
  const { osnova, tajna } = procitajPodesavanja(env);
  let sveOk = true;
  for (const putanja of PUTANJE) {
    if (!(await pozovi(osnova, putanja, tajna, rokMs))) sveOk = false;
  }
  return sveOk;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let ok = false;
  try {
    ok = await pokreni(process.env);
  } catch (e) {
    console.error(`GREŠKA ${e.message}`);
  }
  // Izričit izlaz: dok proces živi, Railway preskače sledeća pokretanja.
  process.exit(ok ? 0 : 1);
}
