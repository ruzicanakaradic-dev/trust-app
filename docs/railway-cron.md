# Railway cron za podsetnike

Mali servis (`railway-cron/`) koji na svakih 15 minuta pozove `/api/cron/reminders` i `/api/cron/asistent`,
pa se ugasi.

**Zašto:** podsetnik „2 sata pre isporuke“ šalje se samo ako provera padne u ta 2 sata. GitHub Actions je podešen
na 30 min, ali raspored ne poštuje: od 20. nov. do 14. dec. 2026. pokrenuo se 1–4 puta dnevno umesto 48.

## Podešavanje (jednom)

1. Railway → projekat u kome je PocketBase → **Create / New** → **GitHub Repo** → `trust-app`.
   Pravi se **nov servis**; PocketBase servis ne diraj.
2. Novi servis → **Settings**:
   - **Root Directory:** `/railway-cron` (Railway tada sam nađe `Dockerfile`)
   - **Branch:** `main`
   - **Watch Paths:** `/railway-cron/**` (da ga ne gradi posle svake izmene aplikacije)
   - **Cron Schedule:** `7,22,37,52 * * * *`
   - **Restart Policy:** `Never`
   - Javni domen nije potreban.
3. **Variables**:
   - `APP_URL` = `https://reminder-neon-one.vercel.app`
   - `CRON_SECRET` = ista vrednost kao na Vercel-u
4. Primeni izmene (**Deploy**).

Nazivi u Railway ekranu mogu malo da se razlikuju. Raspored je u UTC, ali pošto ide na svakih 15 minuta, to nije
bitno. Minuti su pomereni sa punog sata da se ne poklope sa jutarnjim Vercel pozivom.

Ne dodavati `railway.json`: Railway gasi podršku za njega 1. januara 2027.

### Ako se `CRON_SECRET` više ne može pročitati

Napravi novu vrednost (`openssl rand -hex 32`) i upiši je na **sva tri mesta**: Vercel (pa Redeploy),
GitHub → Settings → Secrets → Actions, i Railway. Tajnu ne upisuj u kod, PR ni chat.

## Provera

Posle prvog pokretanja u logu servisa treba da stoji:

```
OK /api/cron/reminders 200 {"ok":true,"provereno":11,"poslato":0,"localHour":15}
OK /api/cron/asistent 200 {"ok":true,...}
```

| U logu | Znači |
|---|---|
| `GREŠKA … 401` | `CRON_SECRET` nije isti kao na Vercel-u |
| `GREŠKA … 307` ili `308` | pogrešan `APP_URL` |
| `GREŠKA … 500` | greška u aplikaciji ili bazi: pogledaj Vercel log |
| `GREŠKA … TimeoutError` | aplikacija nije odgovorila za 75 s; sledeći krug pokušava ponovo |

Završna proba: porudžbina sa isporukom danas, za oko sat i po, i unetim vremenom. Notifikacija „Isporuka za ~2 sata“
treba da stigne najkasnije za 15–20 minuta na telefon na kome su notifikacije uključene.

## Šta ostaje

GitHub Actions i jutarnji Vercel cron ostaju kao rezerva. Poslat podsetnik se beleži na porudžbini, pa ga sledeći
poziv preskače. Dupla notifikacija je moguća samo ako dva poziva rade u istom trenutku.

## Isključivanje

Obriši servis na Railway-u. Aplikacija nastavlja da radi sa GitHub i Vercel pozivima kao ranije.
