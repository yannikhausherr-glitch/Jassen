# Jass 🃏

Online mit Freunden jassen – im Browser, auf Handy und Desktop.

- **Modi:** Schieber (2 gegen 2), Coiffeur (2 gegen 2 mit Tafel: Farben ×1–×4, Obenabe ×5, Undenufe ×6, Slalom ×7) und Differenzler (jeder für sich)
- **Karten:** Deutschschweizer (Rosen, Schellen, Schilten, Eicheln) oder Französisch (Herz, Ecke, Schaufel, Kreuz) – eigene SVG-Zeichnungen im Stil der traditionellen Schaffhauser Karten (Stiele mit Blättern, Banner, Ass mit Band, UNDER/OBER/KÖNIG)
- **Trumpf:** alle vier Farben, Obenabe, Undenufe, **Slalom** (Stiche abwechselnd Obenabe/Undenufe, Start wählbar), Schieben zum Partner
- **Start:** In der ersten Runde beginnt, wer Rosen 7 (deutschschweizer) bzw. Herz 10 (französisch) hat, danach reihum
- **Regeln:** Farbe angeben, Buur muss nicht angegeben werden, kein Untertrumpfen, Match (+100), letzter Stich (+5)
- **Weisen ist freiwillig:** Beim ersten Ausspielen zeigt die App deine Weise an, du wählst, welche du weisen willst. Stöck wird automatisch gezählt.
- **Zählweise:** einfach oder klassisch (×2 / ×3; Obenabe, Undenufe ×3, Slalom ×4), Zielpunkte 1000–5000
- **Bots** füllen leere Plätze auf oder übernehmen, wenn jemand den Tisch verlässt
- **Übungsmodus** gegen 3 Bots – funktioniert auch ohne Datenbank

## Lokal starten

```bash
npm install
npm run dev
```

Dann <http://localhost:5173> öffnen. „Gegen Bots üben“ funktioniert sofort.

## Online-Modus mit Supabase einrichten

1. Auf [supabase.com](https://supabase.com) ein (kostenloses) Projekt erstellen.
2. Im Dashboard unter **SQL Editor** den Inhalt von [`supabase/schema.sql`](supabase/schema.sql) einfügen und ausführen.
   Das legt die Tabelle `rooms` an, setzt die Zugriffsregeln und aktiviert Realtime.
3. Unter **Project Settings → API** die *Project URL* und den *anon public key* kopieren.
4. Im Projektordner die Datei `.env` ausfüllen (ist schon angelegt, Vorlage: `.env.example`):

   ```
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...
   ```

5. `npm run dev` neu starten.

## Mit Freunden spielen (GitHub Pages)

Die App ist eine statische Seite – GitHub Pages reicht als Hosting, Supabase übernimmt das Online-Spiel.
Der Workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) baut und veröffentlicht bei jedem Push auf `main`.

Einmalig einrichten:

1. Auf GitHub im Repo **Settings → Pages → Build and deployment → Source: „GitHub Actions“** wählen.
   (Bei einem kostenlosen GitHub-Konto muss das Repo dafür **öffentlich** sein.)
2. **Settings → Secrets and variables → Actions → New repository secret** – zwei Secrets anlegen:
   `VITE_SUPABASE_URL` und `VITE_SUPABASE_ANON_KEY` (gleiche Werte wie in der `.env`).
3. Auf `main` pushen. Nach ca. 1–2 Minuten ist die App erreichbar unter
   `https://<github-benutzer>.github.io/<repo-name>/`, also z. B. `https://yannikhausherr-glitch.github.io/Jassen/`.

Diesen Link schickst du deinen Freunden. Noch einfacher: Raum erstellen und den „Einladen“-Link teilen – der führt direkt in deinen Raum.

Im gleichen WLAN geht es auch ohne Deployment: `npm run dev` zeigt eine *Network*-Adresse (z. B. `http://192.168.1.20:5173`), die andere Geräte öffnen können.

**Ablauf:** Raum erstellen → „Einladen“ (Link teilen) → Freunde treten bei, wählen ihren Platz → leere Plätze ggf. mit Bots füllen → Spiel starten.
Bei Schieber sitzen Platz 1 & 3 und Platz 2 & 4 zusammen.

## Technik

- React + TypeScript + Vite
- Spiellogik als reiner Reducer in [`src/game/engine.ts`](src/game/engine.ts) (Regeln in [`rules.ts`](src/game/rules.ts), Bots in [`bot.ts`](src/game/bot.ts))
- Jeder Raum ist eine Zeile in `rooms` (Spielzustand als JSON). Änderungen werden mit Versionsnummer geschrieben
  (optimistisches Locking), Realtime verteilt sie an alle; zusätzlich wird alle 4 s nachgeladen.
- Bots werden vom Gastgeber-Gerät gesteuert.
- Tests: `npm test` (Regeln + Simulation ganzer Spiele)

### Hinweis zur Sicherheit

Damit kein Login nötig ist, liegt der ganze Spielzustand (inkl. aller Handkarten) in der Datenbankzeile.
Wer die Entwicklertools des Browsers öffnet, könnte also die Karten der anderen sehen. Unter Freunden ist das
in Ordnung – für ein öffentliches Spiel müsste die Logik auf den Server (z. B. Supabase Edge Function).
