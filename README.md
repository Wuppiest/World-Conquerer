# World Conquerer

Ein pixeliges Welteroberungs-Strategiespiel für den Browser – **alles in einer einzigen `index.html`**.
Einfach `index.html` im Browser öffnen (PC oder Tablet) und loslegen. Funktioniert auch offline.

## Spielprinzip
- **Echte Weltkarte** (Natural-Earth-Geodaten, 1200×464 Pixel) mit echten Regionen (z. B. „Deutschland“, „Brasilien“).
- Niemand besitzt am Anfang Land. Du gibst deinem Land einen Namen, wählst eine Farbe, gestaltest eine
  **simple** oder **detaillierte Pixel-Flagge** und setzt deine Startflagge irgendwo auf der Welt.
- **Ziel:** alle anderen Länder besiegen – oder mindestens **99,5 %** der Welt besitzen, dann hast du gewonnen.
- **20–90 Bot-Länder** (Standard 50), jeder gegen jeden – mit Persönlichkeiten (aggressiv, wirtschaftlich, defensiv, Forscher, Seefahrer …).
- **Erobern Stück für Stück:** Je mehr Truppen du im Verhältnis zum Gegner schickst, desto leichter und schneller rückt die Front vor.
- **Eine Währung:** Geld.
- **15 Gebäude:** Dorf, Stadt, Fabrik, Kaserne, Militärbasis, Labor, Hafen, Bank, Universität, Flughafen, Atomkraftwerk, Raketensilo, Raketenabwehr, Laserabwehr, Atombunker. Eroberst du Gebiet, gehören dir die Gebäude darauf. Ab dem 10. Gebäude einer Art wirkt jedes weitere etwas schwächer.
- **Truppenlimit** hängt von deinen Einwohnern ab.
- **Forschungsbaum mit 41 Forschungen** in 6 Bereichen (Wirtschaft, Bevölkerung, Militär, Geheimdienst, Raketen, Atom).
  Viele Forschungen schalten statt %-Boni neue Gebäude, Waffen, Aktionen oder Spezialeffekte frei (z. B. Panzerdivision, Zivilschutz, Plünderung).
- **9 Waffen:** Rakete, Streurakete, Bunkerbrecher, EMP, Atombombe, Neutronenbombe, Wasserstoffbombe, Orbitalschlag und als Superwaffe die Antimateriebombe.
  Atomschläge verstrahlen das Land eine Weile.
- **7 Aktionen** mit Abklingzeit: Kriegsanleihe, Mobilmachung, Luftlandung, Sabotage, Propaganda, Cyberangriff, Putsch.
- **Über Ozeane nur mit Hafen** (Truppenschiffe), außerdem Handelsschiffe und Züge (Eisenbahn-Forschung).
- **Diplomatie:** Bündnisse schließen – und brechen.
- **Krone** über dem größten Land.
- **Schwierigkeit** (Leicht / Mittel / Schwer / Unmöglich) bestimmt Stärke der Bots und Spieldauer.
  - **Leicht:** 10 Min. Schutzzeit, +50 % Geld, +40 % Truppen, +60 % Verteidigung. Bots greifen dich erst an, wenn du über 4 % der Welt besitzt oder sie angreifst, und immer nur einer gleichzeitig. Berater-Tipps im Protokoll.
  - **Mittel:** 5 Min. Schutzzeit, kleinere Boni, höchstens 2 Bots greifen dich gleichzeitig an. Berater-Tipps.
  - **Schwer:** 2 Min. Schutzzeit, keine Boni. **Unmöglich:** keine Schutzzeit, starke und aggressive Bots.
- **Automatisches Speichern** im Browser (localStorage).
- Retro-Soundeffekte, die komplett im Code erzeugt werden.

## Steuerung
| Aktion | Maus | Tablet |
|---|---|---|
| Angreifen / Expandieren | Linksklick | Tippen |
| Karte bewegen | Ziehen / WASD | Wischen |
| Zoomen | Mausrad / + − | Zwei Finger |
| Länder-Info | Rechtsklick | Lange drücken |
| Pause | Leertaste | Pause-Knopf |
| Truppen-Regler | Q / E | Regler |

## Entwicklung
Der Quellcode liegt in `src/` und wird zu einer einzigen Datei gebaut:

```bash
node tools/build.js   # erzeugt index.html
```

- `src/template.html`, `src/style.css` – Grundgerüst und Pixel-Stil
- `src/js/00-mapdata.js` – kompakte Weltkarte (generiert, ~55 KB)
- `src/js/01-…11-*.js` – Spiel-Module (Welt, Simulation, KI, Rendering, UI, Speichern)
- `tools/mapgen/` – Skripte, die die Karte aus dem npm-Paket `world-atlas` rastern
  (`npm i world-atlas topojson-client playwright`, dann `node gen.js && node gen2.js`)

Kartendaten: [Natural Earth](https://www.naturalearthdata.com/) (Public Domain) über `world-atlas`.
