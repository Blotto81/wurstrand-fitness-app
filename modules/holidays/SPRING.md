# Rosenmontag und Ostern ab 2027

Rosenmontag ist Ostersonntag minus 48 Tage. Die vier Kostüme sind pro Jahr und Spieler stabil, wechseln jährlich und überlagern unveränderte Originalbilder. Die einmalige Einführung wird serverseitig pro Spieler/Jahr gespeichert; Wiederholung ist jederzeit am Eventtag möglich. Es gibt keine Karnevalspunkte.

Ostern läuft am Sonntag und Montag nach Berliner Serverdatum. Acht jährliche Eier, zwei pro Mitglied, liefern jeweils einen bestätigten Punkt. Zuordnung und Einmaligkeit werden in PostgreSQL geprüft. Die bestehende Auswahl eines Spielers bleibt das Identitätsmodell der App. Historische +5-Belege bleiben erhalten und schließen eine zusätzliche Einlösung im selben Jahr aus. Konkrete Fundorte werden hier bewusst nicht dokumentiert.

## Produktion

Nach der bestehenden Christmas-Migration in dieser Reihenfolge im Supabase SQL Editor ausführen:

1. supabase/spring-events.sql
2. supabase/spring-wrapped-v3.sql

Erst anschließend den App-Branch veröffentlichen. Beide Skripte laufen transaktional. Der erste Schritt legt Fundbelege und einmalige Aufrufbelege an, ersetzt den öffentlichen Feiertagsaufruf und sperrt den bisherigen Osterpfad ab 2027. Der zweite erweitert neue Jahresarchive auf Version 3; bereits eingefrorene Archive werden nicht überschrieben.

## Datenfluss

Bestätigte Funde fließen über WRCHolidayData.matching in WRCBonusPoints und damit in die bestehenden Punktesummen. Der zentrale Insights-Provider liefert Anzahl und Datum für Geburtstag, Weihnachten sowie persönliche und gemeinsame Jahresrückblicke. Trainingsauszeichnungen bleiben unverändert. Kostüme sind reine Dekoration und erzeugen keine Leistungsfakten. Archivversionen 1 und 2 ziehen keine aktuellen Osterfunde nach.

## Sichere lokale Vorschau

Im Repository: python -m http.server 8765 --bind 127.0.0.1

- http://127.0.0.1:8765/tests/spring-preview.html?holiday=2027-02-08
- http://127.0.0.1:8765/tests/spring-preview.html?holiday=2027-03-28

Die Vorschau verwendet getrennten lokalen Speicher und blockiert Datenbankaufrufe. Datum, Spieler und Zurücksetzen sind im lokalen Werkzeug verfügbar. Sie verrät keine Fundorte.

## Prüfungen

- node tests/spring-events.cjs: Kalender bis 2100, stabile Kostüme, Eigentum, Punkte, Synchronisierung, historische Belege und Insights.
- node tests/spring-db-test.cjs <Pfad zu PGlite/dist/index.cjs>: echte Migrationen in isoliertem PostgreSQL, Rechte, Einmaligkeit, Datumsgrenzen und Archive.
- node tests/spring-browser.cjs <Pfad zum Playwright-Modul>: isolierter Chrome-Test, mobile Breiten, Tastatur, reduzierte Animationen, kompletter Eventablauf. Externe Requests sind gesperrt. Keine Oster-Screenshots oder Fundortausgaben.

Die bestehenden Feiertags-, Weihnachts- und Wrapped-Tests bleiben Teil der Regression. Produktive Daten wurden durch diese Tests nicht verändert.

## Festival-Inszenierung ab 2027

Die Rosenmontagsbühne besitzt jährlich wechselnde Farbvarianten, sechs Kapitel (Auftakt, vier einzelne Auftritte, Finale), eine zeitgesteuerte Show mit Pause, manueller Fortsetzung und direktem Überspringen. Ein bestätigter Erstaufruf wartet bei konkurrierendem Dialog auf einen freien Moment; reguläre Wiederholungen bleiben verfügbar. Der kompakte Dashboard-Einstieg hält die ausführlichen Kostümkarten in einem aufklappbaren Überblick. Originalprofilbilder und jährliche Rollenzuordnung sind unverändert.

Der Osterbereich trennt eigenen und gemeinsamen Fortschritt sichtbar. Die Feier für einen Fund erscheint erst nach bestätigtem Beleg und zeigt die tatsächlich gespeicherten Werte, nie Ort oder Besitzer eines fremden Eis. Der bereits entdeckte Schatz bleibt nur einmal einlösbar. Eiersymbole haben eindeutige dekorative SVG-IDs; die acht Fundorte und unveränderte Touch-Ziele bleiben geheim. Auf Wunsch reduzierte Bewegung, keine Musik oder zusätzlichen Downloads.

Anlassprüfung: rein redaktionelle/visuelle Änderungen und bessere Bedienbarkeit. Bestehende Oster- und Geburtstagsbelege, Punkte und Insights für Geburtstage, Weihnachten, beide Wrapped-Ausgaben und Ehrungen bleiben unverändert. Keine neuen Kennzahlen, Auszeichnungen oder SQL-Migration.
