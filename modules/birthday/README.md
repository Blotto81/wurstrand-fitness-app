# WRC-Mitgliedergeburtstage

`birthday.js` bleibt der separate WRC-Geburtstag am 1. Februar.

- `member-birthday-data.js`: Geburtsdaten, dynamisches Alter, Jahresstatus, vollständiges Bonus-Ledger und reine Lebenswerk-Auswertung. Startdatum 24.09.2026: keine rückwirkenden Zeremonien vor Einführung.
- `member-birthday.js` / `.css`: öffentliche Tagesgestaltung, Geschenkangebot, persönliche manuell gesteuerte Zeremonie. Bestehende Playerbilder werden verwendet.
- `fabi-2026.json`: unveränderter individuell gelieferter Brief. Weitere Briefe als JSON mit `paragraphs` anlegen und in `letters` mit `Name:Jahr` registrieren. Ohne hinterlegten Brief neutraler Abschluss.

## Speicherung

`supabase/member-birthdays.sql` einmal ausführen. Zwei neue Tabellen, keine Änderungen an bestehenden Fitness-/Spieldaten. `wrc_birthday_gifts` ist ein unveränderliches Ledger: Empfänger, Geber, Jahr, Geburtstag, exakt fünf Punkte. Zusammengesetzter Primärschlüssel verhindert auch parallele Doppelvergaben; Constraints verhindern Selbstgeschenke und falsche Daten. RLS erlaubt Einfügen ausschließlich am serverseitigen Kalendertag in Europe/Berlin. Kein Update/Delete für App-Clients. Wie in der bestehenden WRC gilt die gewählte Person, keine neue Authentifizierung.

Bonus wird getrennt zu aktuellen Monats-/Gesamtsummen, Spielerbeiträgen und Punktekurven addiert. `calcPoints`, Fitnesswerte, Aktivitätsrekorde und der fitnessbasierte Prognose-Durchschnitt bleiben unverändert. Die gemeinsame Prognose erhält den Bonus ausschließlich über den tatsächlichen Gesamtstand, nicht als wiederkehrendes Training.

`wrc_birthday_shows` speichert Person/Jahr erst nach Anzeige des vollständigen Briefes bzw. neutralen Abschlusses. Lokaler Beleg überbrückt einen Verbindungsabbruch; nächste Synchronisierung wiederholt die Speicherung. Schließen vor Abschluss bleibt nachholbar. Personenwechsel entfernt Dialog und Brief. Die Briefdatei wird nur bei der passenden persönlichen Show geladen; diese Auswahl ist bewusst keine Zugriffsauthentifizierung.

Lebenswerk liest das vollständige paginierte Fitnessarchiv und die vorhandenen historischen Personensummen. Rekordtage und Anzahl dokumentierter Tage beziehen sich nur auf detaillierte Daten. Dart-Fakten kommen aus eindeutig zugeordneten gespeicherten Ergebnissen, ohne Dart-Code zu verändern.

## Sichere lokale Vorschau

Nur `localhost` und `127.0.0.1`; URL-Parameter werden auf Produktion ignoriert:

```
/?member-birthday=2026-09-25&birthday-player=Fabi
/?member-birthday=2026-09-25&birthday-player=Thorsten
/?member-birthday=2026-09-27&birthday-player=Fabi
/?member-birthday=2026-10-09&birthday-player=Marian
/?member-birthday=2027-02-21&birthday-player=Basti
/?member-birthday=2027-02-01&birthday-player=Thorsten
```

Die Simulation gilt ausschließlich für dieses Modul. Geschenke und Show-Belege werden nur in separaten lokalen Preview-Schlüsseln gespeichert; keine Geburtstagsschreibzugriffe auf Supabase. Echte Statistiken werden gelesen. Andere normale Eingabeformulare bleiben produktiv und sind nicht Teil der Simulation. Preview-Schlüssel `wrcBirthdayPreviewGifts_v1` und `wrcBirthdayPreviewSeen_v1` zum Zurücksetzen löschen.

Tests: `node tests/member-birthdays.cjs`. Zusätzlich Browserprüfungen für Show, Brief, responsive Gestaltung und Geschenkstatus; Datenbank-Constraints/RLS in einer zurückgerollten Transaktion prüfen. `prefers-reduced-motion` schaltet die neuen Animationen aus.


## WRC-Geburtstag am 1. Februar

Der Gründungstag ist der 1. Februar 2026. `birthday.js` berechnet das Alter unabhängig von Trainingsdaten und prüft den Berliner Kalendertag. Das bestehende Header-Thema und der jährliche Wechsel zwischen Wursti und Bertha bleiben erhalten.

`birthday-scene.js/css` ergänzt die 11,6 Sekunden lange Torten-Szene, maximal acht gezeichnete Wurstkerzen plus tatsächliche Alterszahl, Überspringen, Schließen und eine statische Variante bei reduzierter Bewegung. Originale Post-Texte und die legendäre Darstellung laufen weiterhin durch `WRCPost.show`. Während des Intros wird keine weitere Post darübergelegt.

Speicherung wie bisher lokal je Spieler/Jahr: `wrcBirthdayShown_<Jahr>_<Spieler>` wird erst nach erfolgreicher Übergabe des Briefes gesetzt. Der zusätzliche Schlüssel `wrcBirthdayIntro_<Jahr>_<Spieler>` bestätigt das beendete oder geschlossene Intro. Nach Schließen bleibt der Brief über einen sichtbaren Button zugänglich; nach Neuladen wird der noch fehlende Brief direkt angeboten. Es wird keine geräteübergreifende Datenbank-Speicherung eingeführt.

Keine Punkte, Aufgaben, Rekorde oder Auszeichnungen. Anlassprüfung nach AGENTS.md: Die Szene erzeugt keine Leistungsfakten; persönliche Geburtstage, Weihnachten, beide Wrapped-Ausgaben und Ehrungen benötigen deshalb keinen neuen Insights-Provider oder Archivinhalt.

### Isolierte Vorschau

Im Repository `python -m http.server 8765 --bind 127.0.0.1` starten, dann:
http://127.0.0.1:8765/tests/birthday-scene-preview.html?birthday=1&birthday-year=2027

Die Vorschauseite lädt keine Datenbank und setzt keine produktiven Geburtstagsbelege. Links für den zweiten und zwanzigsten Geburtstag sind enthalten. Die vorhandene lokale App-Vorschau `?birthday=1&birthday-year=2027` bleibt ebenfalls nutzbar; normale App-Formulare sind dabei weiterhin normale Formulare.

### Tests

`node tests/birthday-scene.cjs <Pfad zum Playwright-Modul>` prüft im isolierten Chrome den kompletten Ablauf, Flammen, Dialogreihenfolge, Briefübergabe, Überspringen, Schließen, Neuladen, Spieler-/Jahreswechsel, Vorschauisolation, reduzierte Bewegung und Breiten von 320 bis 1280 Pixeln. Externe Netzwerkzugriffe sind gesperrt.

Keine SQL-Migration erforderlich. Saison-/Header-Gestaltung, Punkteberechnung und Dart-Code bleiben unverändert.

## Geburtstagsfestival ab 2027

Persönliche Geburtstage zeigen eine kompakte Festtagskarte, bestätigte Geschenkfortschritte und optional das Lebenswerk. Das vorhandene Geschenk kann direkt dort oder wie bisher beim Eintragen vergeben werden; beide Wege verwenden dieselbe autoritative Einzelvergabe. Die sieben Kapitel der persönlichen Show erhalten eine eigene Komposition, einen Fortschrittsanzeiger, Porträts aus vorhandenen WRC-Bildern und einen ruhigen Abschluss. Das Lebenswerk verwendet dieselben Gesamtsummen und echten Rekorde, stellt keine dokumentierten Aktivitätstage als Leistung heraus. Ohne hinterlegten individuellen Brief erscheint ausdrücklich ein neutraler WRC-Gruß, kein erfundener Brief der Freunde. Private Brieftexte und Seen-Status bleiben unverändert.

Beim WRC-Gründungstag erhält die bestehende Geburtstagsminiatur ein gemeinsames visuelles Finale. 11,6 Sekunden mit überspringbarer Animation, tatsächlichem Jubiläumsalter und identischem Übergang zur vorhandenen Post. Bewegungsreduktion und Schutz vor konkurrierenden Dialogen gelten weiterhin. Jährliche Varianten nur in der Präsentation. Keine neuen Punkt- oder Anlass-Fakten.

## Runde Geburtstage – Jubiläumsgala

Die bestehende Altersberechnung aktiviert bei jedem runden Geburtstag automatisch eine eigene Gala in sieben Kapiteln. `jubilee-gala.js` gestaltet ausschließlich die Darstellung: eine personalisierte Bühne, Ehrenporträt, Lebenswerk, Ehrenrunde, Geschenk, Brief und Finale. Vier Farbstimmungen wechseln je Mitglied und Lebensjahrzehnt. Statistiken bleiben echte Bestandsdaten; Geschenke, Punkte, Briefe, Geburtstagsdatum, Nachholen und Gesehen-Vermerk bleiben unverändert. Keine neuen Auszeichnungen oder Datenbankänderungen. Die Animationen berücksichtigen reduzierte Bewegung. Die visuelle Testseite verwendet ausschließlich synthetische Testdaten und keine persönlichen Briefe.

