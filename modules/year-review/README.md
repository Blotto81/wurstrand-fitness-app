# WRC Wrapped und gemeinsame Anlass-Fakten

## Aufbau
- `insights/insights.js`: reine, lesende Jahresauswertung; verwendet injizierte zentrale Punkte-, Bereinigungs- und Bonus-Streak-Funktionen. Kleine Provider-Registry statt einer neuen Regelengine.
- `insights/occasions.js`: Adapter zur bestehenden App. Geburtstag, Weihnachten und persönliche Post bekommen maximal einen passenden kurzen Highlight-Text.
- `wrapped-data.js`: serverbestätigte Freigabe, parallele Anfragen zusammenfassen, bestätigte Ausgaben offline speichern.
- `wrapped-story.js`: persönliche Dramaturgie und eigenständige Team-Gala. Jeder Archivspieler erhält genau einen eigenen Auftritt. Titel werden deterministisch anhand belegter Stärken gewählt, Kategorien möglichst unterschiedlich vergeben. Bei fehlenden Daten wertschätzende Würdigung ohne erfundene Leistung.
- `year-review.js/css`: modale Shows, Bibliothek am Dashboard-Ende, Tastatur/Pfeile, horizontales Wischen, Fortschritt, Neustart, reduzierte Bewegung. Ton startet bei jedem Öffnen aus. Optionale kurze, selbst erzeugte WebAudio-Töne, keine externen Musikdateien.

## Verbindlicher Datenstand
Für jede Ausgabe gilt **23. Dezember einschließlich**, Berliner Kalender. Bei der ersten serverseitig erlaubten Anfrage wird EIN gemeinsamer Quellstand aller Spieler in einer Transaktion archiviert. Ein Jahres-Lock verhindert konkurrierende Archive. Der Aufnahmezeitpunkt wird zusätzlich angezeigt.

Nachträge mit einem Datum bis 23.12. zählen, wenn sie vor dieser Archivierung gespeichert sind. Spätere Änderungen zählen nicht mehr in dieser Ausgabe. Aktivitäten vom 24.–31.12. gehören weiterhin zur normalen Jahresstatistik, nicht zu dieser Weihnachtsausgabe. Ohne Aufruf während des Freigabezeitraums wird keine Ausgabe nachträglich freigeschaltet; es gibt keinen Hintergrund-Scheduler. Die Anzeige sagt deshalb „bei der ersten Freischaltung archiviert“ und nennt den echten Zeitpunkt.

Der eingefrorene Quellstand und deterministische Auswertung verhindern wechselnde Titel durch nachträgliche Einträge. `version: 1` ist ein dauerhafter Kompatibilitätsvertrag: Regeln, Titelalgorithmus und Provider dieser Version erhalten. Neue Bedeutung nur in neuer Version implementieren und alte Ausgaben weiterhin über v1 auswerten. Zentrale Punkte- und Streak-Regeln müssen bei Änderungen historische Datumsregeln bewahren. Kein stilles Neuberechnen alter Ausgaben mit neuen Regeln.

## Jährliche Weihnachtsüberraschung
Vor der bestätigten Freischaltung gibt es weder Dashboard-Button noch gesperrte Vorschau. Erst zwischen 27. und 31. Dezember erscheint eine eigenständige, farbige Wrapped-Ankündigung beim Benutzen der App; sie hat nichts mit Weihnachtsbriefen zu tun. Bereits freigeschaltete Shows 2026 bleiben zugänglich, in künftigen Jahren erscheint der Zugang frühestens am 27.12. Sind beide Shows bestätigt, werden sie in einem Dialog angeboten. Andere offene Dialoge/Nachrichten haben Vorrang. Danach bleibt der Zugang bis einschließlich 31. Dezember verfügbar, auch auf anderen Geräten. Ab 1. Januar verschwinden Button und Shows wieder. Jedes Jahr beginnt eine neue Ausgabe mit den Erfolgen des jeweiligen Jahres. Im Archiv wird ausschließlich die aktuelle freigegebene Jahresausgabe angeboten; einzelne Shows bleiben bis zu ihrem eigenen Tag verborgen. Ein geöffnetes Browserfenster prüft im Freigabezeitraum regelmäßig nach. Kein Push bei geschlossener App.

## Freigabe und Datenbank
`supabase/wrc-wrapped.sql` einmalig als Migration anwenden. Auf bereits eingerichteten Installationen die Nachmigration `supabase/wrc-wrapped-surprise.sql` ausführen: Sie verschiebt nur noch nicht freigegebene 24.-Dezember-Termine und setzt neue Termine auf 25.–31. Dezember. Sie legt ausschließlich die neue Tabelle `wrc_wrapped_years` und die begrenzte RPC `get_wrc_wrapped` an. Bestehende Aktivitäten, Geschenke und Spielergebnisse werden nur gelesen, nie verändert. Die Tabelle hat RLS und keine Client-Lese-/Schreibrechte. Die RPC verwendet einen festen Search Path und validiert Jahr, Modus und Spieler.

Serverseitig wird einmal pro Jahr je Spieler und einmal fürs Team ein Zufallstag 25–31 gespeichert. Teamtag gilt für alle Geräte/Spieler. Gerätezeit oder URL-Parameter schalten nichts frei. Die Tage werden dem Client nicht vorab verraten. Die RPC gibt Ausgaben nur innerhalb ihres eigenen Freigabezeitraums bis 31. Dezember zurück. Eingefrorene Archive bleiben unverändert gespeichert, sind außerhalb der Saison aber nicht abrufbar. Die vorhandene App verwendet auswählbare Spielernamen statt persönlicher Authentifizierung; Wrapped übernimmt diese Vertrauensgrenze und ist kein privates Authentifizierungssystem.

Aktueller gemeinsamer Kader: Thorsten, Basti, Marian, Fabi, entsprechend `config.js`. Bei Kaderänderungen bewusst zukünftige SQL-Jahre/Archivversion anpassen; eingefrorene Kader bleiben erhalten.

## Daten und Grenzen
- Originale Tageseinträge ab Mai 2026, identisch bereinigt wie in der App. Schritte, Rad, Kraft, Übungen, Punkte und Bonus werden aus `calcPoints` abgeleitet.
- Bestehende Sammelwerte Februar–April 2026 werden unverändert addiert. Bei Abweichungen zwischen Spieler-Sammelwerten und Team-Sammelwerten bleiben die bestehenden Teamwerte maßgeblich. Keine Datenkorrektur durch Wrapped.
- Aktive Tage, stärkster Tag/Monat, Comebacks und Tagesrekorde sind nur im detaillierten Tagesarchiv belegbar; Sammelwerte erfinden keine Tage. Rekorde benötigen einen früheren niedrigeren Wert. Steigerung vergleicht Monate mit mindestens sieben aktiven Tagen. Vorjahresvergleich verwendet detaillierte Einträge bis zum gleichen Kalenderdatum und weist auf Erfassungslücken hin.
- Die Bonusserie wird pro Spieler einmal mit sämtlicher relevanter Vorgeschichte zentral nachgerechnet. Jahreswert = in diesem Jahr selbst verdiente Tage je Serie. Die Serienregel wird zentral und versioniert ausgewertet; nur tatsächlich erreichte Bonustage zählen mit. Übernommene Vorjahrestage und ein neuer serienübergreifender persönlicher Rekord werden zusätzlich erläutert. Patches zählen nur beim ersten belegten Erreichungsdatum im Jahr.
- Sport-Club-Patches verwenden vorhandene Clubschwellen und den ersten passenden archivierten Tag. Frühere Sammelwerte belegen kein individuelles Tagesdatum.
- Erfolgreiche Dailys: eindeutig nach Spieler/Tag/Daily-ID. Geburtstags-/Feiertagspunkte getrennt von Aktivitätspunkten; finale WRC-Summe enthält beide.
- Gespeicherte Dart-/UNO-Partien und Platzierungen sind optionale Fakten. Keine Änderung an Spielmodulen oder Ergebnissen.
- Vor 2026 besteht kein ausreichend belastbarer Jahresdatenbestand; Bibliothek beginnt 2026.

## Neue Fakten hinzufügen
`WRCInsights.register('eindeutige-id', ({result, archive, inYear, options}) => facts)` liefert Fakten mit `id`, `player`, `value`, `unit`, `from`, `through`, optional `date`, `label`, `text`, und `occasions` (`birthday`, `christmas`, `personal-wrapped`, `team-wrapped`, `honor`, `message`). Nur belegte positive endliche Werte und bekannte Spieler. Provider muss mit `inYear` nach Datum filtern. Fehlende Daten ergeben eine leere Liste, keine erfundenen Nullen oder Rekorde.

Neue benötigte Quellen müssen kontrolliert in Archiv und Anlass-Adapter gelangen. Registry ist bewusst kein universeller Datenlader. Bestehende Geburtstags-/Feiertagsgeschenke, Postregeln und Statistiken bleiben erhalten.

## Offline und Vorschau
Bereits auf diesem Gerät geladene, freigegebene Ausgaben bleiben innerhalb derselben Dezember-Saison offline verfügbar. Ab Januar sperrt auch der Offline-Cache die Wiedergabe (Berliner Kalender). Ohne bestätigtes lokales Archiv wird verständlich zum erneuten Online-Versuch aufgefordert; keine erfundene Freigabe. Cache- oder Speicherprobleme verhindern keine Online-Nutzung. Soundpräferenzen werden nicht gespeichert.

`tests/wrapped-preview.html` funktioniert mit `tests/wrapped-fixture.js` nur auf localhost/127.0.0.1. Sie verwendet ausdrücklich synthetische Daten ohne DB-Schreibzugriffe; kein Produktions-Unlock. Lokal per HTTP-Server starten. Nicht als echte Jahresausgabe ausgeben.

## Prüfungen
- `node tests/wrapped.cjs`: Daten, Zeiträume, zentrale Bonusserien, Pausentage, Patches, Titel, alle Spieler, Dramaturgie, Syntax.
- `node tests/wrapped-data.cjs`: RPC/Cache, Parallelität, Offline-Freigaben, Jahres-/Spielertrennung, Vorschaugrenze.
- Vorhandene `tests/*.cjs` sowie `tests/test-runner.html` ausführen; kein separater Build vorhanden.
- `tests/wrapped-database.sql` ausschließlich nach dem Migrationskörper **in einer Transaktion ohne COMMIT** ausführen. Test verändert die Uhr nur in der Rollback-Transaktion und endet immer mit ROLLBACK. Niemals diese Testdefinition als produktive RPC veröffentlichen.
- Browser: beide Shows, alle Spieler, drei Enthüllungsarten, stummer Start, Ton-Schalter, Schließen/Neustart, Keyboard, schmale/breite Viewports, sichtbarer Datenstand.

## Halloween-Archiv v2

`supabase/halloween-wrapped-v2.sql` erweitert ausschließlich neu erzeugte Jahresquellen um bestätigte Halloween-Akten. V1-Archive bleiben unverändert und werden ohne nachgeladene Halloween-Fakten gerendert. Version 2 ergänzt persönliche/teambezogene Erinnerungen über den gemeinsamen Insight-Provider, keine sportlichen Titel oder Bonusserien. Siehe Feiertagsdokumentation für Migration und lokale PostgreSQL-Tests.

## Bonusserien-Auswertung v2

Aktuelle Anlasswerte verwenden WRCBonusStreakCore.calculate (Regelversion 2): Bestandsschutz mit der bisherigen Regel bis 31.10.2026, Monatskontingent ab 01.11.2026 für alle Spieler. Eingefrorene Quellarchive v1/v2 und v3 vor 2026-11-09T19:23:17Z behalten Regelversion 1. Neu eingefrorene v3-Archive verwenden Version 2. Der vorhandene serverseitige frozen_at-Zeitpunkt steuert dies im Anlass-Adapter; fehlende Zeitpunkte bleiben aus Kompatibilitätsgründen bei Version 1. Quellarchive werden nicht verändert, es ist keine Migration erforderlich. Details und Tests: ../bonus-streaks/README.md.


## Dart-Anbindung · Archiv v5 (Dezember 2026)

- Die neue Quellversion ergänzt nur bei der regulären ersten Freigabe gespeicherte 301/501-Caller-Würfe und die zugehörigen Partien. Teilnehmer müssen gültige Platzierungen haben. Alle Modi zählen als Partien/Siege; Cricket, manuelle Ergebnisse ohne Wurfprotokoll und Gäste werden nicht als 301/501-Average gewertet. First 9/12 nur bei genügend tatsächlichen Darts. Die Auswertung nutzt `WRCDartAverage.summarizePlayerV1`; diese Semantik bei zukünftigen Änderungen erhalten.
- Persönliches und Team-Wrapped erhalten ausdrücklich eigene Dart-Fakten; bestehende v1–v4-Archive, Titelregeln, bisherige Stichtage und Freigaben bleiben unverändert. Dart wird in v5 nicht zusätzlich in die UNO-Partien eingerechnet.
- Geburtstag: belegte lebenslange Partien/Siege wie bisher, gemeinsame datierte Datenquelle. Weihnachten: optional eine kurze belegte Dart-Erwähnung aus dem laufenden Jahr, keine Änderung an Geschenklogik. Dieselben Live-Fakten stehen für persönliche Post/Ehrungen bereit, wenn diese den Anlass-Adapter verwenden. Feiertagsspiele, Fitnesspunkte und WRC-Ehrentitel bleiben unverändert; verteilte Kniebeugen werden nicht als absolvierte Übungen gewertet.
- Migrationsdatei: `supabase/migrations/20261219_dart_wrapped_v5.sql`. Die Freigabe darf zu Testzwecken nicht vorgezogen werden. `node tests/dart-cross-links.cjs` prüft synthetische Jahresdaten, alte Archive, Spielerauswahl und Wurfwerte.

## Persönliche Präsentation V2 (Dezember 2026)
- Die persönliche Show wird ab Quellarchiv v5 in einer separaten Präsentationsversion mit höchstens zehn Szenen kuratiert. Eingefrorene Quellarchive, Freigabetermine, WRC-Punkte, Titel-/Sammelkarten-Vergabe und Team-Gala bleiben unverändert. V1 bleibt für frühere Quellarchive verfügbar.
- Jahresbilanz inklusive alter Sammelwerte; Tagesquote, Überschneidungen im Team, Besttage und Monatsgrafik *ausschließlich* auf bereinigten, detaillierten Einträgen (2026: 1. Mai bis Stichtag). Kein Quotient aus Jahres-Gesamtsumme und unvollständiger Tagesabdeckung. Null bedeutet im Diagramm keine aufgezeichneten Punkte, nicht fehlende reale Bewegung. Der unvollständige letzte Monat trägt ein Sternchen.
- Die Auswahl wechselt zwischen vorhandener individueller Spielerkarte, Jahresbilanz, Kreisgrafik, Monatsbalken, Besttagen, gemeinsamen aktiven Kalendertagen, belegten Meilensteinen, Dart-Siegen und der bestehenden Sammelkarte. Leere/ungeeignete Geschichten werden ausgelassen; keine fremden Werte oder erfundenen Erfolge. Gemeinsame Tage bedeuten Einträge am gleichen Kalendertag, nicht gemeinsames Training am gleichen Ort. Alle vier Personen folgen derselben datenbasierten Auswahl.
- Geburtstage, Weihnachten, Team-Wrapped, Post und Ehrungen verwenden unverändert die bisherigen gemeinsamen Insight-Fakten. Neue Quoten sind nur erklärende Präsentationsdaten, keine neuen Rekorde, Abzeichen oder Punkte; kein neuer Anlass-Adapter nötig.
- `node tests/wrapped-editorial.cjs` prüft unveränderte historische Fakten und Titel, Monatsgrenzen, Abdeckung, Tagesbereinigung, Team-Überschneidungen, geringe Datenmenge und Umfang. Lokale Vorschau verwendet v5 mit synthetischen Daten.


## Persönliche und Team-Präsentation V3 (ab Dezember 2026)

Quellarchiv v5 und ursprüngliche Punkt-/Titelregeln bleiben unverändert. V3 wählt maximal acht persönliche und sieben gemeinsame Szenen: Jahresbilanz, Monatsdiagramm aus Tagesarchiv, relevante persönliche Beiträge bzw. Team-Porträts, belegte Zielerfolge, ein Dart-Jahreshighlight und Abschluss. Aktivitäts-/Kalendertage und darauf beruhende Titel werden nicht gezeigt. Die Bilanz enthält bestehende historische Sammelwerte, Monatsvergleiche nur detaillierte Monate. Anteile sind ausdrücklich aus addierten persönlichen Jahreswerten berechnet, da historische Team-Sammelwerte abweichen können.
Dart nutzt die zentrale 301/501-Aufnahmeauswertung (exakte drei Dartpositionen, 0 bei Bust); Bestmarken nur aus gültigen vollständigen Aufnahmen. Team-Partien werden nach Spiel-ID statt Spieler-Ergebnissen gezählt. Dart-Spielergebnisse und Averages bleiben in bestehenden Anlässen und Statistiken unverändert. Bestmarken sind Wrapped-spezifische Präsentationsfakten: keine neuen Geburtstag-/Weihnachts-/Ehrungstitel, weil der Jahresvergleich dort nicht passt. Keine neuen Punkteauslöser oder neue Servermigration.
Ankündigung: serverbestätigter Freischaltstatus, Berliner Kalender ab 27.12., einmal je Spieler/Modus/Jahr/Gerät, beide gleichzeitig bestätigten Modi in einem Dialog. Keine Popup-Überlagerung mit WRC-Post. Jährlich wechselnde Farbpalette und inhaltsabhängige Szenenauswahl; 2026 bereits freigeschalteter Zugriff bleibt bestehen. Alte Archivquellversionen bleiben in ihrer alten Präsentation.

## Wrapped V4 – Jahresfestival (reine Gestaltung)
V4 ist eine optische Ebene über der geprüften V3-Präsentation des v5-Archivs. Keine Änderung der Geschichte, Zahlen, Freigabe, Archive, Titel oder Spielregeln. Helle szenenspezifische Farbflächen, CSS-Wirbel, Sticker-Porträts, kontrastreiche Typografie, Diagramm, Zielscheibe und Sammelkarten-Verpackung. Drei jährlich wechselnde Farbpaletten mit eigener Wirbelform, gemeinsamer heller Show-Navigation und passender Auswahlseite/Ankündigung. Dekoration ist ausgeblendet für assistive Technik; reduzierte Bewegung wird respektiert. Altes Dashboard bleibt bis auf einen Farbstreifen am Wrapped-Zugang unverändert.

## Jahresvergleich ab Wrapped 2027 (redaktionelle Version 4)
Eine der maximal acht persönlichen bzw. sieben Team-Szenen ist, sofern aussagekräftige Vergleichswerte vorliegen, ein eigener Jahresvergleich. Er wird unabhängig für jede Person und das gesamte Team ausgewählt. Die Daten stammen aus den bereinigten, detaillierten Einträgen beider Zeiträume im **aktuellen eingefrorenen Jahresarchiv** (nicht aus einer Neuberechnung der früheren Wrapped-Ausgabe). Für 2027 wird nur 1. Mai bis 23. Dezember beider Jahre verglichen, da ältere 2026-Daten lediglich aggregiert vorliegen. Ab 2028 jeweils 1. Januar bis zum gleichen Stichtag; der 29. Februar wird aus beiden Zeiträumen ausgeschlossen. Das Team setzt Einträge aller Archivmitglieder in beiden Perioden voraus. Keine Schätzung fehlender Daten oder Vermischung von Geschenken/Punkteregeln.

Die Auswahl bevorzugt eine substanzielle positive Veränderung in einer belegten Aktivitätsart; ein neu erfasster Bereich kann ebenfalls eine positive Geschichte sein. Ohne aussagekräftige Zunahme werden zwei belegte Jahresbeiträge zusammen wertgeschätzt, ohne einen Rückgang als Fortschritt darzustellen. Ohne belastbare Werte entfällt die Karte. Grenzen verhindern große Prozentangaben aus winzigen Ausgangswerten. Die bestehende Show 2026 bleibt redaktionell unverändert; ab 2027 kann bei voller Show eine generische Meilenstein-Szene zugunsten des Vergleichs entfallen, ohne Daten oder Auszeichnungen zu entfernen. Keine neue Punkte-, Rekord- oder Ehrungslogik, daher keine Änderung für Geburtstag, Weihnachten, Ehrungen oder persönliche Post. Keine Datenbankmigration nötig, da das aktuelle Archiv die detaillierten Vorjahreszeilen bereits enthält.

Regression: `node tests/wrapped-year-comparison.cjs` (synthetische Jahresdaten, gleiche Zeiträume, Bereinigung, positive Auswahl, neu begonnene Kategorie, Rückgang, fehlende Daten, Team, Schaltjahr, alte Ausgaben und Kartenzahl).


## Dart-Bestleistungen · Archiv v7
- Checkouts: persönliche High Finishes und schnellste Legs, getrennt nach 301/501, als All-Time-Tabelle und Treppchen der drei unterschiedlichen Dartanzahlen. Fehlwürfe und Busts zählen als geworfene Darts, keine Schätzung älterer manueller Partien. Der gemeinsame chronologische Replay validiert die gespeicherten Wurfpositionen und friert den Checkout-Abstand am ersten bestätigten Checkout ein; spätere belegte Finishes werden separat ausgewertet. Gleichstände behalten alle Namen und Spielverweise.
- Zusätzliche optionale Anlass-Fakten: belegte neu erreichte/eingestellte persönliche oder Team-Bestmarken mit ausreichend Vorgeschichte und bemerkenswerter Leistung. Geburtstags- und Weihnachtsgruß können eine passende Leistung aus den letzten 365 Tagen wählen; keine zusätzliche Karte oder Pflicht-Erwähnung. Keine negative Geburtstagsauszeichnung, keine neue Ehrentitel-/Punktevergabe. Allgemeine Nachrichten zu Fitness oder Streaks bleiben beim jeweiligen Thema.
- Persönliches/Team-Wrapped: höchstens eine Dart-Szene; starke reguläre Aufnahme (mind. 140) hat Vorrang, ansonsten positive Finish-/Leg-Kandidaten vor einem geeigneten negativen Rückstandsrekord. Wenn nichts passt, bleibt die normale Dartgeschichte. Team-Bestmarken sind getrennt nach Modus; die persönliche Ausgabe zeigt nur eigene Leistungen. V7 ergänzt die exakten Trefferfelder in der ohnehin eingefrorenen Wurf-Historie, ohne bestehende Archive (v1–v6) anzufassen. Die Freigabe und der Stichtag bleiben unverändert.
- Tests: `node tests/dart-achievements.cjs` sowie die bisherigen Checkout-, Wrapped-, Geburtstags- und Streak-Archivtests.
