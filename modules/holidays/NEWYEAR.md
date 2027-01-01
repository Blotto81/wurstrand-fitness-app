# Silvester und Zukunftsbrief

## Kalender und Daten

Der Server bestimmt das Datum in Europe/Berlin. Das Orakel und das Schreiben öffnen jährlich am 31. Dezember und 1. Januar, erstmals 2026/2027. Die 24 bisherigen Figuren behalten ihre stabilen Indizes und Botschaften. Die erste gespeicherte Ziehung pro Spieler und Zieljahr gewinnt auch bei parallelen Anfragen. Es gibt keine Punkte.

Die Ziehhistorie ist dauerhaft serverseitig: Jede Person erhält zunächst ausschließlich bisher ungezogene Figuren. Erst nach allen 24 Figuren ist die am längsten nicht gezogene Figur wieder an der Reihe. Unterschiedliche Figuren innerhalb eines Jahres werden bevorzugt, ohne die persönliche Wiederholungsfreiheit zu opfern. Die erste Runde ab 2027 bleibt unverändert. Kein Jahresreset und kein manueller Jahreswechsel sind erforderlich. Neue Figuren dürfen später nur nach gestalterischer und inhaltlicher Qualitätsprüfung angehängt werden (neue stabile Indizes; Datenbank-Check, RPC-Pool und Client-Liste gemeinsam erweitern). Bestehende Figuren und Botschaften bleiben erhalten.

Briefe sind ausschließlich am 1. Juli sowie am 30. und 31. Dezember ihres Zieljahres abrufbar. Am 2. Juli zeigt Wursti die erneute Abholung; die Sperre gilt unabhängig davon, ob jemand die App öffnet. Ein Brief für das nächste Jahr hat einen eigenen Schlüssel und wird am 31. Dezember separat angeboten. Der Ablauf wiederholt sich ohne jährliche Konfigurationsänderung.

`supabase/newyear-cycle.sql` ersetzt die bisherigen RPCs und ergänzt Serveruhr, Lesetagsprüfung und gezielte Löschung. Keine Bestandszeile wird durch das Release verändert. Der Zugriff auf Tabellen bleibt gesperrt; nur die vorgesehenen RPCs sind ausführbar. Der Datumsparameter der internen Prüfungsfunktion ist für `anon` und `authenticated` nicht aufrufbar. Produktions-RPCs akzeptieren kein Testdatum.

## Private Briefe ohne umfassenden Login

- AES-256-GCM im Browser, zufälliger 256-Bit-Schlüssel und frische 96-Bit-IV; das Zieljahr ist authentifizierter Zusatzkontext. Die Datenbank erhält nur Chiffretext, IV, Jahr und SHA-256-Lookup-ID.
- Der private Wiederherstellungscode wird **nicht** dauerhaft in Local Storage oder Session Storage abgelegt. Er muss vor dem Versiegeln außerhalb der WRC gesichert werden. Ein Code entsperrt nur seinen Jahresbrief. Keine Klartextentwürfe in der Datenbank oder im Browser-Speicher.
- Im Schreib- und Versiegelungsdialog lässt sich der Code zusätzlich als private Wiederherstellungskarte (`.txt`) herunterladen. Auch bereits hinterlegte Briefe erlauben den Download nach Eingabe ihres vorhandenen Codes; an Lesetagen steht er in der aufklappbaren Sicherungssektion der Briefansicht zur Verfügung. Die Datei enthält ausschließlich den Code, das Zieljahr, die Lesetage und Hinweise; sie entsteht lokal per Blob, ohne Upload, zusätzlichen Browser-Speicher oder Änderung an bestehenden Umschlägen. Die manuelle Sicherungsbestätigung vor dem Versiegeln bleibt verpflichtend. Bei verlorenem Code ist kein nachträglicher Download möglich.
- Der Entwurf wird lokal verschlüsselt gespeichert. Bei einem Fehler bleibt das Eingabefeld erhalten; nach Neuladen kann der Entwurf mit dem privaten Code wiederhergestellt werden. Gleiche Speicheranfragen können wiederholt werden. Ein abweichender bereits gespeicherter Umschlag wird niemals überschrieben und nicht als neu gespeicherter Text ausgegeben.
- Ein Spielerwechsel, Tab-Verbergen oder Seitenverlassen entfernt die offene Briefansicht und den entsperrten Sitzungsschlüssel. Hintergrundwechsel sperrt bewusst auch bei Rückkehr am selben Lesetag erneut. Ein Wechsel der betrachteten Spielerstatistik ändert keine Geräteidentität.
- Der Server liefert einen Ablaufzeitpunkt. Ein monotones Browser-Zeitbudget schließt die Ansicht beim Tagesablauf; nach Rückkehr und vor Entschlüsselung wird der Server erneut gefragt. Ein manipuliertes lokales Datum entsperrt nichts.
- Bewusste Löschung benötigt den privaten Code und eine separate Bestätigung. Sie betrifft nur dessen Umschlag, keine anderen Jahresbriefe.
- Ein neues Gerät findet den Brief über „Privaten Zukunftsbrief wiederherstellen“ im Spielerbereich. Ohne bestätigte lokale Brief-Metadaten wird kein persönlicher Briefkasten vorgetäuscht.

Grenzen: Der Code ist ein Besitznachweis, kein Ausweis. Wer ihn erhält, kann den zugehörigen Brief an Lesetagen lesen und löschen. Ein kompromittiertes Gerät, Browser-Erweiterungen, Screenshots oder bewusst kopierte Inhalte lassen sich nicht nachträglich kontrollieren. Die App hat weiterhin keine verifizierten Benutzerkonten. Orakel und Arena verwenden das bestehende Vertrauensmodell der gewählten Geräteidentität. Eine Person mit absichtlich neu erzeugten Codes kann mehrere unabhängige Umschläge anlegen; eine globale „eine reale Person“-Garantie wäre ohne zusätzliche Authentifizierung unehrlich. Der normale Ablauf verhindert das erneute Schreiben eines bereits gespeicherten Jahresbriefs und bietet stattdessen Wiederherstellung an.

Die vorherige Implementierung speicherte Schlüssel unter Spielernamen. Diese Einträge werden weder automatisch zum Entsperren verwendet noch durch ein Cache-Update gelöscht. Zum Zeitpunkt der Produktionsprüfung waren noch keine Zukunftsbriefe und keine Orakelziehungen angelegt. Bestehende verschlüsselte Umschläge bleiben mit ihrem ursprünglichen Code kompatibel.

## Darstellung und Integration

Die vorhandene Wursti-Grafik erhält eine gezeichnete Mütze und Brieftasche. Gemeinsame Szenen zeigen Falten, Versiegeln, Mitnehmen, Zustellen, Briefkastenöffnung, Entfalten und Juli-Abholung. Längere Abläufe lassen sich überspringen; reduzierte Bewegung wird respektiert. Zustellungen erscheinen einmal pro Gerät, Spieler, Jahr und Ereignis kompakt auf dem Dashboard, ohne automatischen Dialog und ohne Ton. Nach einem Gerätewechsel kann die kurze Inszenierung einmal erneut erscheinen; sie löst keine Buchung aus.

Die alte Jahresabschlusskarte und ihre unerreichbare Statistik-/Archivlogik sind entfernt. Ihre Abfrage war zuvor bereits durch ein frühes `return` deaktiviert; das Release beseitigt den verbliebenen toten Code. Historische Feiertagsbelege bleiben erhalten. Das saisonale Design vom 31. Dezember bis 2. Januar und sämtliche Wrapped-Dateien bleiben unverändert.

Die Pflichtprüfung nach AGENTS.md ergibt bewusst **keine** neuen Insights für Geburtstag, Weihnachten, persönliches/gemeinsames Wrapped, Ehrungen oder Nachrichten: Orakel sind keine Leistungen und Briefe privat. Es werden weder Briefinhalte noch private Schlüssel oder Brieffakten an diese Systeme übergeben.

## Prüfungen

Die neuen Tests laufen mit Node, Playwright/Chromium und für SQL mit `@electric-sql/pglite` 0.6.3 in einer wegwerfbaren lokalen PostgreSQL-Instanz. Keine Testdatensätze in Supabase. Setze bei Bedarf `PLAYWRIGHT_PATH`, `CHROME_PATH` und `PGLITE_PATH` (ES-Modul-URL). Die Bibliotheken sind Testwerkzeuge, keine neuen App-Abhängigkeiten.

```text
node tests/yearend-database.mjs
node tests/oracle-rotation-preview.cjs
node tests/yearend-arena-database.mjs
node tests/yearend-nikolaus-database.mjs
node tests/yearend-browser.cjs
node tests/yearend-integration.mjs
node tests/yearend-cache.cjs
```

Die Datumsänderung in den PostgreSQL-Tests existiert nur in der isolierten Testinstanz. Die Browsertests verwenden einen lokalen HTTP-Server; alle Schreibzugriffe des vollständigen App-Tests auf Supabase werden blockiert. Die Testvorschau veröffentlicht keine vorzeitigen Freischaltungen.

Abgedeckt sind alle 16 geforderten Kalenderdaten, Jahresbriefe nebeneinander, Server-Sperre, AES-Roundtrip, verschlüsselter Entwurf nach Speicherfehler/Neuladen, Wiederherstellung auf zweitem Gerät, Identitätswechsel, Tagesablauf, reduzierte Bewegung, Animationsabläufe sowie 320/390/768/1440 Pixel. PostgreSQL-Tests prüfen die Tabellenrechte, idempotente Ziehung/Speicherung, gezielte Löschung, Arena-Züge/Versuchsgrenzen und 24 Nikolausjahre bei unverändertem 2026-Beleg.

Der vollständige App-Test prüft alle vier Spielerperspektiven, ausschließlich informative fremde Profile, einen 30-Versuche-Verlauf, Monatsauswahl, absichtliches Archiv, Jahreswechsel und bfcache. Der Service-Worker-Test installiert v82, aktualisiert auf v83, erhält lokale Einstellungen und prüft Offline-Dateien sowie HTTP-503-Fallbacks. Alle 138 App-Shell-Dateien sind vorhanden.

Zusätzlich: bestehende Arena-, UNO-, Bonusarchiv-, Wrapped-, Dashboard-, Weihnachts-, Oster- und PWA-Tests sowie JavaScript-Syntax. Native Android-/iOS-Installationen wurden nicht auf physischer Hardware geprüft; mobile Chromium-Ansichten, Service Worker und Wiederherstellung wurden automatisiert getestet. Echte Mehrgeräte-Netzwerklatenz und Browser-Schlüsselverwaltung sind kein Penetrationstest.

Supabase meldet für die bewusst freigegebenen `SECURITY DEFINER`-RPCs weiterhin die generische [RPC-Berechtigungswarnung](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable). Die Tabellen sind nicht öffentlich lesbar; die Funktionen begrenzen den Zugriff über Datum und unerratbare Umschlag-ID. Diese Warnung ist dokumentiert, nicht als vollständig grüner Sicherheitsbericht ausgegeben.
