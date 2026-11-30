# WRC Challenge-Arena

## Architektur und Vertrauensmodell

Vier Vorlagen, eine reine Auswertungsengine (`arena-engine.mjs`). UI, Archiv,
Statistiken, Auszeichnungen und Anlass-Fakten verwenden dieselbe Engine.
Die bestehenden WRC-Aktivitäten bleiben maßgeblich: Maxima je Person/Tag und
boolesches Oder für Übung, entsprechend `cleanLoadedEntries`. Keine Punkteänderung.

Supabase speichert Challenges, Teilnahmen, Einladungen, Ergebnisse, Reaktionen,
Etappen, Anfragekennungen und Wursti-Gedächtnis. Abschluss/Platzierung/Auszeichnung
werden aus diesen Quellen jederzeit neu berechnet, nicht als veraltete Ergebnisse
festgeschrieben. Der SQL-Helfer `wrc_arena_amount_end` validiert den serverseitigen
Eingabezeitraum offener Mengenziele; Ergebnisdarstellung bleibt in der Engine.

„Mein Gerät“ ist ausdrücklich keine Authentifizierung. Jeder mit dem App-Zugang
kann eine der vier Identitäten behaupten. SECURITY DEFINER-RPCs schützen Regeln,
Transaktionen und Tabellen, nicht die echte Identität. Keine Service-Role im Client.
Direkte Tabellenzugriffe bleiben entzogen, RLS bleibt an. Öffentliche Freigabe gilt
nur für Snapshot und validierte Commands. Helper und Anfragejournal bleiben gesperrt.

Schreibanfragen haben UUIDs für wiederholungssichere Übermittlung; Korrekturen nutzen
Revisionen, Challenge-Befehle sperren die betroffene Zeile. Fehler zeigen keine
angeblich gespeicherten Ergebnisse. Keine automatische Offline-Schreibwarteschlange.
Aktualisierung beim Start, nach Aktionen/WRC-Eingaben, Fokus, Sichtbarkeit, Netzwerk-
Rückkehr und alle 30 Sekunden im sichtbaren Fenster. Damit sehen andere Geräte
Änderungen spätestens beim nächsten Abruf. Persönliche Ansicht ist immer die
Geräteidentität, unabhängig vom betrachteten WRC-Spieler.

## Regeln

- Öffentliche automatische Wertung hat einen stabilen Kalenderzeitraum. Bewusstes
  Opt-in erzeugt Hinweise, jedoch keine zusätzlichen WRC-Punkte. Einladungen müssen
  angenommen werden; abgelehnte/eingeladene Spieler werden nicht heimlich gewertet.
- Manuelle Duelle erlauben keinen verspäteten Einstieg. Automatische Duelle werten
  alle Berechtigten ab Challenge-Start unter gleichen Bedingungen.
- Mitmach-Progression: Kalenderziel oder bewusster individueller Neustart.
- Offene Gesamt-/Einmalziele stoppen am ersten erreichten Tag (dessen voller Wert).
  Feste Laufzeiten zählen bis zum Ende; Monatsziele bis Ende ihres Kalendermonats.
- Verpasste normale Ziele schließen niemanden aus. Strikte Serien brechen erst
  nach Tagesende. Jeder Nachtrag wird vollständig neu ausgewertet.
- Monatliche Etappen werden serverseitig gespeichert; Fortsetzung ist in der letzten
  Woche der Etappe bis zum folgenden Tag möglich. Keine rückwirkenden Joker.
- Wursti: gemeinsames Ereignisgedächtnis, mindestens sieben Tage Abstand und 21 Tage
  zwischen gleichen Kategorien. Arena-Nachrichten erscheinen dezent, nicht als
  automatisches Popup. Klassische Briefe nutzen dasselbe Gedächtnis.
- Archiv bleibt korrigierbar; die kurzzeitige Ergebnisfläche orientiert sich am
  Erreichungsdatum, nicht am Datum einer späteren Korrektur.

## WRC-Integration

Daily wird nur aus der sichtbaren Navigation entfernt. Historische Tabellen,
Funktionen und der alte Panel-Inhalt bleiben vorhanden. Ein bestehender saisonaler
Navigationsanker wird auf den erreichbaren Arena-Bereich umgehängt, ohne Datenverlust.
Dashboard maximal eine Arena-Fläche mit zwei Challenges. Mein WRC zeigt bewusst
aktive Ziele und Teilnahme/Erfolg/Sieg; automatische Siege zählen nicht als Teilnahme.
Dart, Punkte, Bonusregeln, Rekordberechnung, Team-/Monatsziele bleiben unverändert.

Anlassprüfung: Erreichte Ziele sind für Geburtstag, Weihnachten, beide Wrapped-
Varianten und persönliche Nachrichten relevant. Der zentrale Insights-Provider
bekommt tatsächlich geladene Arena-Daten. Neue Wrapped-Archive verwenden v4 mit
Arena-Quelldaten; vorhandene v1/v2/v3 bleiben unverändert und ohne nachträglich
hineingerechnete Arena-Erfolge. Die Engine-Semantik dieser ersten Arena-Archivversion
muss bei späteren Regeländerungen als kompatible Version erhalten bleiben.

## Wiederholbare Prüfungen

```text
node tests/arena-engine.mjs
node tests/arena-browser.mjs
node tests/arena-integration.mjs
```

Browser-Tests benötigen Playwright und Chromium. Optional `PLAYWRIGHT_PATH` für
installiertes Playwright und `CHROME_PATH` für Chrome setzen. Die zwei Sitzungen
verwenden ausschließlich einen lokalen gemeinsamen Testdienst. Der Integrationstest
verwendet das echte App-Dokument, mockt die gesperrte Arena und blockiert Supabase-
Schreibzugriffe. Er erzeugt keine Produktions-Testdaten.

`tests/arena-database.sql` und `tests/arena-database-edge.sql` als ganze Transaktion
in Supabase ausführen: alle Fixtures werden durch ROLLBACK entfernt. Der erste Test
prüft den noch gesperrten Entwicklungszustand; nach Aktivierung diese ACL-Assertion
als Release-Check auf erlaubte RPC-Ausführung und weiterhin gesperrte Tabellen ersetzen.

Prüfung 30.11.2026: Engine, zwei Browser-Sitzungen, vier Breiten 320/390/768/1440,
Offline/Rückkehr, Gerätewechsel, normale Aktivitäten/Korrekturen, SQL-Transaktionen,
Integration und Syntax erfolgreich. Regressionen: UNO, Wrapped inkl. alter Archive,
Dashboard-Stories, Weihnachten, Frühling, Geburtstagsszene und Navigation erfolgreich.
Die vorhandenen Tests `bonus-streaks.cjs:36` und `dart-marian-audio.cjs:77` scheitern
identisch auch im unveränderten Ausgangsstand 08753e49; deren Produktivcode ist
bytegleich und wurde für die Arena nicht geändert.

## Veröffentlichung / Rückfall

Ausgangs-main: 7cf740f5aec9c9d13d6c1b387dc4851ba2327305.
Entwicklung baut auf arena-development 08753e49f9e6c79d94716df8e351b2d874f65317 auf.
Die zusätzlichen `*_locked.sql`-Migrationen lassen App-Berechtigungen gesperrt.
Erst zum vollständigen Release: Wrapped-v4-Migration, gezielte Aktivierung,
getesteten Branch mit aktuellem main zusammenführen, Vercel/Live prüfen.
Cache wird auf v78 angehoben, Arena-Module sind im Offline-App-Shell enthalten.

Notfall: `supabase/arena-rollback.sql` sperrt nur die Arena-RPCs. Danach vorheriges
Vercel-Produktionsdeployment wiederherstellen bzw. Release-Commit revertieren.
Keine Arena-Tabellen oder WRC-Daten löschen. Schemaerweiterungen sind zum alten
Frontend kompatibel. Neue Wrapped-v4-Archive erfordern v4-fähiges Frontend; vor
Rollback im Dezember den Archivstand berücksichtigen.
