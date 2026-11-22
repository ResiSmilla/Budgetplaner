# Budgetplaner — Projektspezifikation

Dieses Dokument ist der verbindliche Rahmen für die Entwicklung. Bei Unklarheiten
gilt: nachfragen statt annehmen. Keine Funktion bauen, die hier nicht steht.

## 1. Zweck

Ein persönlicher Budgetplaner für eine einzelne Nutzerin. Er verbindet drei Dinge,
die üblicherweise getrennt sind:

- Rückblick: Wo ist das Geld hingegangen?
- Steuerung: Wie viel ist im laufenden Monat pro Kategorie noch übrig?
- Vorausschau: Reicht das Geld über die nächsten Jahre, insbesondere während der
  Bauphase?

Vorbild und Abgrenzung: der Web-Budgetplaner von Geld und Haushalt. Übernommen
werden freie Kategorien, wiederkehrende Buchungen, Export und der bewusste Verzicht
auf eine Bankanbindung. Anders gelöst werden Navigation, Budgetdarstellung und
Erfassungsgeschwindigkeit (siehe Abschnitt 3).

## 2. Nutzungssituation

- Eine Nutzerin, keine Mehrbenutzerfähigkeit, keine Freigaben.
- Jede Ausgabe wird einzeln erfasst, auch Kleinbeträge, meist noch am selben Tag.
- Erfassung überwiegend am Smartphone, Auswertung und Planung eher am Rechner.
- Keine Bankanbindung, kein automatischer Import im ersten Ausbaustand.

Daraus folgt die wichtigste nichtfunktionale Anforderung: **Eine Buchung muss in
unter fünf Sekunden erfasst sein.** Jede Designentscheidung, die diesem Ziel
widerspricht, ist falsch.

## 3. Kernprinzipien

Diese vier Entscheidungen sind nicht verhandelbar und dürfen nicht durch
vermeintliche Verbesserungen aufgeweicht werden.

**Kategorie ist Navigation, nicht Filter.** Die Kategorienliste mit Budgetständen
ist die Startansicht. Ein Tipp auf eine Kategorie führt direkt zu ihren Buchungen
und ihrem Verlauf. Es gibt kein Auswertungsmenü, in dem man Zeitraum und Kategorie
zusammenklickt.

**Budget live, nicht rückblickend.** Neben dem Ist-Stand steht immer die
Hochrechnung: An welchem Tag ist das Budget bei aktuellem Tempo erschöpft?

**Fixkosten werden abgezogen, nicht budgetiert.** Fixkosten, Sparraten und
Rücklagen mindern das verfügbare Monatsbudget, bevor es auf variable Kategorien
verteilt wird. Sie erscheinen nicht als Balken in der Kategorienliste.

**Erfassung ohne Pflichtfelder.** Betrag und Kategorie genügen. Datum ist
vorbelegt mit heute, Notiz und Stichwörter sind optional. Kein Bestätigungsdialog.

## 4. Technischer Rahmen

- React mit Vite, JavaScript (kein TypeScript im ersten Ausbaustand)
- Tailwind CSS
- Supabase als Backend: Postgres, Auth, Row Level Security. Projektregion
  Frankfurt (EU), damit die Daten den europäischen Rechtsraum nicht verlassen.
- Anmeldung per E-Mail-Magic-Link. Kein Passwort, keine externen Anmeldedienste.
- PWA: Manifest und Service Worker, installierbar auf dem Homescreen
- Hosting des Frontends als statische Seite über GitHub Pages. Der Supabase-Schlüssel
  im Frontend ist der Publishable Key (`sb_publishable_…`), nicht der abgekündigte
  anon-Key und unter keinen Umständen der Secret Key. Der Datenschutz ruht
  vollständig auf Row Level Security, nicht auf der Geheimhaltung dieses Schlüssels.
- Zugangsdaten in `.env.local` als `VITE_SUPABASE_URL` und
  `VITE_SUPABASE_PUBLISHABLE_KEY`; die Datei gehört in die `.gitignore`.
- Oberflächensprache und Bezeichner im Datenmodell auf Deutsch, damit Fachbegriffe
  eindeutig bleiben

**Netzverhalten:** Die Anwendung arbeitet online. Einzige Ausnahme ist die
Schnellerfassung: Sie muss auch ohne Verbindung funktionieren. Neue Buchungen
werden lokal zwischengespeichert und beim nächsten Verbindungsaufbau übertragen.
Sichtbar wird das als kleiner Hinweis „n Buchungen noch nicht übertragen". Alle
übrigen Ansichten dürfen eine Verbindung voraussetzen.

Keine weiteren Bibliotheken ohne Rückfrage. Für Diagramme im späteren Ausbaustand
wird Recharts vorgeschlagen, aber erst dann.

## 5. Datenmodell

Postgres-Tabellen in Supabase. Jede Tabelle enthält `id uuid primary key default
gen_random_uuid()` und `nutzer_id uuid references auth.users not null default
auth.uid()`.

**Row Level Security ist auf jeder Tabelle zu aktivieren**, mit je einer Policy für
select, insert, update und delete nach dem Muster `auth.uid() = nutzer_id`. Ohne
diese Policies sind die Daten öffentlich lesbar. Das ist der einzige Punkt der
Spezifikation, an dem ein Fehler unmittelbar Schaden anrichtet.

| Tabelle | Wesentliche Spalten |
|---|---|
| `konten` | `name`, `startsaldo` |
| `kategorien` | `name`, `gruppe`, `art`, `aktiv`, `sortierung` |
| `buchungen` | `datum`, `betrag`, `kategorie_id`, `konto_id`, `ruecklage_id`, `status`, `quelle`, `notiz`, `stichwoerter text[]` |
| `fixkosten` | `name`, `kategorie_id`, `rhythmus`, `naechste_faelligkeit`, `laeuft_von`, `laeuft_bis`, `gesamtbetrag`, `aktiv` |
| `fixbetraege` | `fixkosten_id`, `gueltig_ab`, `betrag`, `bemerkung` |
| `ruecklagen` | `name`, `monatliche_zufuehrung`, `zielbetrag` |
| `budgets` | `monat`, `kategorie_id`, `betrag` (eindeutig je Monat und Kategorie) |
| `sparziele` | `name`, `zielbetrag`, `zieldatum`, `konto_id` |
| `vermoegen` | `monat`, `position`, `wert` |

Feldbedeutungen, soweit nicht selbsterklärend:

- `kategorien.art`: `variabel` (bekommt ein Budget), `fix` (wird abgezogen),
  `sparen` (wird abgezogen), `einnahme`
- `buchungen.betrag`: positiv für Einnahmen, negativ für Ausgaben
- `buchungen.status`: `ist` (tatsächlich erfolgt) oder `geplant` (künftige
  Einmalzahlung, fließt nur in die Prognose)
- `buchungen.quelle`: `manuell` oder `fixkosten` (automatisch erzeugt)
- `buchungen.art`: `ausgabe`, `einnahme`, `einlage` (Zuführung zu Vermögen oder
  Rücklage) oder `entnahme` (Auflösung von Vermögen zugunsten des laufenden
  Kontos)
- `buchungen.stichwoerter`: Array von Strings, optional
- `fixkosten.rhythmus`: `monatlich`, `vierteljaehrlich`, `halbjaehrlich`,
  `jaehrlich`
- `fixkosten.laeuftVon` und `fixkosten.laeuftBis`: Format `YYYY-MM`, beide
  optional. Außerhalb dieses Zeitraums zählt die Position nicht mit.
- `fixkosten.gesamtbetrag`: optional. Nur für Positionen mit endlicher
  Gesamtschuld, etwa private Darlehen. Ermöglicht die Anzeige des Restbetrags.
- `budgets.monat`: Format `YYYY-MM`

**Fixkosten haben keinen festen Betrag.** Der Betrag steht nicht am Fixkostensatz
selbst, sondern in `fixbetraege` als Folge zeitlich gültiger Werte:
`{ fixkostenId, gueltigAb: 'YYYY-MM', betrag, bemerkung }`. Für einen bestimmten
Monat gilt der Eintrag mit dem größten `gueltigAb`, das nicht in der Zukunft liegt.
Hat ein Fixkostensatz nur einen Eintrag, verhält er sich wie ein konstanter Betrag.

Damit lassen sich Mieterhöhungen, angepasste Versicherungsbeiträge und
insbesondere Finanzierungsraten abbilden, die sich über die Bauphase hinweg
verändern. Die Werte werden manuell aus dem Zins- und Tilgungsplan der Bank
übernommen; es wird nichts hergeleitet oder geschätzt.

**Rücklagen sind Töpfe mit Bestand, kein bloßer Abzug.** Eine Rücklage besteht aus
`{ name, monatlicheZufuehrung, zielbetrag (optional), kategorieId (optional) }`.
Jeden Monat wächst der Bestand um die Zuführung. Wird eine Ausgabe einem Topf
zugewiesen (`buchungen.ruecklageId`), mindert sie dessen Bestand und **nicht** das
Alltagsbudget.

Das ist der entscheidende Unterschied zu einem einfachen Abzug: Wenn 900 € für eine
Autoreparatur fällig werden, sollen sie den Topf leeren, den du zwölf Monate lang
gefüllt hast — nicht das Budget für Lebensmittel sprengen. In der Erfassungsmaske
ist ein Topf deshalb genauso auswählbar wie eine Kategorie.

Typische Töpfe: Auto (Reparatur, Reifen, Inspektion), jährliche
Versicherungsbeiträge, Urlaub, Anschaffungen.

## 6. Berechnungslogik

Diese Formeln gehören in ein eigenes, testbares Modul `src/logik/budget.js`.
Keine Rechenlogik in Komponenten.

**Fixkostensumme eines Monats**

```
betragImMonat(fixkosten, monat) = Eintrag aus fixbetraege mit dem größten
                                  gueltigAb <= monat, sofern monat innerhalb
                                  laeuftVon..laeuftBis liegt, sonst 0
fixkostenMonat = Summe betragImMonat über alle aktiven monatlichen Fixkosten
jahressumme    = Summe betragImMonat über die zwölf Monate ab dem Startmonat
restschuld     = gesamtbetrag − Summe der bereits geleisteten Raten
```

Die Jahressumme wird also nicht aus dem aktuellen Monat hochgerechnet, sondern
Monat für Monat aufgebaut, damit angekündigte Änderungen und auslaufende
Positionen korrekt einfließen.

**Entnahmen aus Ersparnissen**

Eine Entnahme ist **keine Einnahme** und darf nie als solche gebucht werden. Sonst
erscheint ein defizitärer Monat als ausgeglichen, während das Vermögen unbemerkt
sinkt. Entnahmen erhöhen den Kontostand und mindern die betroffene
Vermögensposition.

```
nettosparquote(monat) = sparratenMonat + einlagen − entnahmen
```

Ausgaben, die gegen einen Rücklagentopf gebucht werden, sind ausdrücklich **keine**
Entnahmen in diesem Sinne: Der Topf wurde genau dafür gefüllt. Als Entnahme zählt
nur der Zugriff auf Vermögenspositionen.

Die Übersicht weist die Nettosparquote aus, sobald im laufenden Monat eine
Entnahme gebucht wurde. Der Monatsvergleich zeigt sie durchgehend.

**Rücklagenbestand**

```
bestand = Summe aller monatlichen Zuführungen seit Anlage
        − Summe der Buchungen mit dieser ruecklageId
```

**Verfügbares Monatsbudget**

```
verfuegbar = einnahmen − fixkostenMonat − sparratenMonat − ruecklagenZufuehrung
```

**Kategoriestand im laufenden Monat**

```
ist        = Summe der Buchungen (status = 'ist') der Kategorie im Monat
rest       = budget − ist
tagesrest  = rest / verbleibendeTage
```

**Hochrechnung**

```
tagesschnitt = ist / vergangeneTage
prognose     = tagesschnitt × tageImMonat
erschoepftAm = heute + (rest / tagesschnitt) Tage
```

Fällt `erschoepftAm` vor das Monatsende, wird das Datum angezeigt. Bei
`vergangeneTage < 3` wird keine Hochrechnung angezeigt, weil sie dann nicht
belastbar ist.

**Ampel je Kategorie**

- grün: `ist < 80 % vom budget` und `prognose <= budget`
- gelb: `ist >= 80 %` oder `prognose > budget`
- rot: `ist > budget`

**Liquiditätsprognose (Ausbaustufe 5)**

Nicht zu verwechseln mit der Hochrechnung oben. Die Hochrechnung arbeitet mit den
tatsächlichen Buchungen des laufenden Monats und endet am Monatsende. Die
Liquiditätsprognose arbeitet mit Planwerten und blickt über Jahre.

```
saldo(monat) = saldo(monat − 1)
             + einnahmen(monat)
             − fixkostenMonat(monat)
             − sparratenMonat(monat)
             − ruecklagenZufuehrung(monat)
             − Summe der Budgets aller variablen Kategorien
             + Summe geplanter Einmalzahlungen im Monat
```

- Horizont: 36 Monate, mindestens jedoch bis drei Monate nach dem spätesten
  `laeuftBis` aller Fixkostenpositionen. Damit bleibt der Zeitpunkt sichtbar, an
  dem befristete Belastungen wegfallen.
- Granularität: ein Wert je Monat. Eine gesonderte Jahresprognose gibt es nicht;
  die Jahressicht ist eine Verdichtung derselben Monatswerte.
- Der laufende Monat wird abweichend gerechnet: bereits erfasste Ist-Buchungen
  plus das verbleibende Budget der variablen Kategorien. Sonst wäre der
  Startpunkt der Kurve falsch.
- Die Darstellung hebt den niedrigsten Saldo im Zeitraum hervor und nennt den
  Monat, in dem er auftritt.
- Je Zeile wird zusätzlich die Jahressumme ausgewiesen.

## 7. Bildschirme

1. **Übersicht** — Kopfbereich mit verfügbarem Restbetrag und Tagesbudget,
   darunter Kategorienliste mit Fortschrittsbalken und Hochrechnungshinweis,
   unten Schnellerfassung mit Betragsfeld und Chips der zuletzt genutzten
   Kategorien
2. **Kategoriedetail** — Buchungen des Monats, Verlauf der letzten sechs Monate,
   Budget bearbeiten
3. **Fixkosten und Rücklagen** — Kopfbereich mit Monatssumme, Jahressumme und
   Anteil an den Einnahmen in Prozent; darunter die Einzelpositionen mit Betrag,
   Rhythmus und nächster Fälligkeit. Positionen mit hinterlegten Betragsänderungen
   zeigen den nächsten abweichenden Betrag samt Datum, auslaufende Positionen ihr
   Enddatum, Positionen mit Gesamtbetrag ihre Restschuld. Ein Verlaufsdiagramm
   stellt die Fixkostensumme über zwölf Monate dar. Ein zweiter Block listet die
   Rücklagentöpfe mit Bestand, monatlicher Zuführung und Zielbetrag.
4. **Planung** — Einnahmen, Fixkosten, Sparraten, Rücklagen und die Verteilung des
   verfügbaren Betrags auf die variablen Kategorien; der noch nicht verteilte Rest
   ist jederzeit sichtbar
5. **Prognose** — Saldoverlauf als Kurve über den gesamten Prognosezeitraum,
   darunter eine Monatstabelle mit den Bestandteilen je Zeile und Jahressummen.
   Der niedrigste Saldo ist markiert.
6. **Sparziele** — Zielbetrag, Zieldatum, Fortschritt
7. **Einstellungen** — Kategorien verwalten, Export und Import als JSON

## 8. Datensicherung

Die Daten liegen in der Supabase-Datenbank. Der kostenlose Tarif umfasst **keine
automatischen Sicherungen**. Deshalb gilt unverändert:

- Export als JSON-Datei ist Pflichtbestandteil, nicht optional
- Der Export enthält alle Tabellen vollständig und ist versioniert
- Beim Import wird gefragt, ob ersetzt oder ergänzt werden soll
- Die Übersicht weist dezent darauf hin, wenn der letzte Export mehr als 30 Tage
  zurückliegt

Der Export ist jetzt reine Sicherung, nicht mehr der Weg des Geräteabgleichs.
Dieser läuft über die Synchronisierung.

## 9. Nicht-Ziele

Folgendes wird nicht gebaut, auch nicht ansatzweise vorbereitet:

- Bankanbindung, FinTS, Kontoumsatzimport
- Mehrbenutzerbetrieb, Konten für weitere Personen, Freigaben
- Vollständige Offlinefähigkeit über die Schnellerfassung hinaus
- Kursabfragen für Wertpapiere
- Belegfotos oder OCR
- Auswertungen, die über Monatsvergleich und Kategorieverlauf hinausgehen

## 10. Ausbaustufen

Es wird strikt in dieser Reihenfolge gebaut. Pro Arbeitssitzung höchstens eine
Stufe. Nach jeder Stufe wird die Anwendung von Hand geprüft und anschließend
committet.

1. Supabase-Projekt, Tabellen, **Row Level Security**, Anmeldung per Magic Link,
   Projektgerüst. Vor Stufe 2 ist zu prüfen, dass ein zweiter Zugang keine fremden
   Zeilen sieht.
2. Kategorienverwaltung, Schnellerfassung, Buchungsliste
3. Budgets je Kategorie, Übersichtsbildschirm mit Balken, Ampel und Hochrechnung
4. Fixkosten mit zeitvariablen Beträgen und Laufzeiten, Rücklagentöpfe mit
   Bestand, automatische Buchungserzeugung, Planungsbildschirm
5. PWA-Manifest, Service Worker, Installierbarkeit, Offline-Warteschlange für die
   Schnellerfassung
6. Export und Import als JSON
7. Liquiditätsprognose und geplante Einmalzahlungen
8. Sparziele, Vermögensübersicht, Monatsvergleich
9. Einmaliger Import aus dem Web-Budgetplaner nach Abschnitt 11

Der Import steht bewusst am Ende: Er setzt voraus, dass Kategorien, Fixkosten und
Rücklagen bereits stehen, sonst gibt es kein Ziel für die Zuordnung.

## 11. Einmaliger Import aus dem Web-Budgetplaner

Der Import ist ein Werkzeug für die Erstbefüllung, kein Dauerbestandteil. Er wird
lokal ausgeführt, die Datei verlässt das Gerät nicht.

### Quellformat

XLSX-Datei mit einem Blatt namens `Buchungsdaten` und exakt diesen Spalten:

| Spalte | Typ | Bedeutung |
|---|---|---|
| `Datum` | Datum | Buchungsdatum |
| `Kategorie` | Text | Kategorie der Altanwendung |
| `Betrag` | Zahl | positiv, ohne Vorzeichen; kann leer sein |
| `Wiederholung` | 0 oder 1 | 1 kennzeichnet eine wiederkehrende Position |
| `Stichwörter` | Text | frei, faktisch die Unterkategorie |
| `Bemerkung` | Text | frei |

### Verarbeitungsregeln

- Zeilen mit `Wiederholung = 1` werden **nicht** als Buchung importiert, sondern
  als Fixkosten-, Sparraten- oder Einnahmeposition angelegt. Sonst entstehen
  Dubletten, sobald die Fixkosten-Automatik läuft.
- Zeilen mit `Wiederholung = 0` werden als Buchungen mit `status = 'ist'` importiert.
- `Stichwörter` wird auf die neue Kategorie abgebildet, `Bemerkung` bleibt Freitext.
- Zeilen ohne Betrag werden mit 0 importiert und in der Buchungsliste als
  unvollständig markiert, damit sie nachgetragen werden können.
- Vor dem Schreiben zeigt der Import eine Vorschau: Anzahl Zeilen je Zielkategorie,
  Zeilen ohne Betrag, nicht zuordenbare Kategorien.
- **Bekannter Datenfehler:** Die Position „Kreditrate Flora" wurde von Januar bis
  Mai 2026 gebucht, aber nicht gezahlt. Diese fünf Zeilen sind vom Import
  auszuschließen.

### Zielstruktur der Kategorien

Die Kategorien der Altanwendung werden nicht übernommen, sondern neu geschnitten.
Grund: Sie vermischen Ausgabearten, sind an den Rändern nicht trennscharf, und die
tatsächlich genutzte Ebene steht im Stichwortfeld.

**Fixkosten** (werden abgezogen, erscheinen nicht als Budgetbalken)

| Position | Herkunft | Besonderheit |
|---|---|---|
| Miete | Wohnen / Miete Ibsenstr. | `laeuftBis` setzen |
| Strom | Wohnen / Strom | |
| Finanzierung Wohnung | Wohnen / Kreditrate Flora | zeitvariabel, Werte aus dem Bankplan |
| Bereitstellungszinsen | neu | `laeuftVon` 2027-01, endet mit Vollauszahlung |
| Kranken- und Pflegeversicherung | Gesundheit | |
| Handy und Internet | Kommunikation&Medien | |
| Claude-Abo | neu | monatlich |
| Deutschlandticket | Mobilität / DEU-Ticket | |
| Rückzahlung Eltern | Verbindlichkeiten | `gesamtbetrag` und `laeuftBis` setzen |

**Sparraten** (Vermögensaufbau, getrennt von Rücklagen auszuweisen)

ETF-Sparpläne und Sparen Tom und Miro, beide aus `Sparen`.

**Rücklagentöpfe** (vorgezogene Ausgaben mit Bestand)

Reisen (bisher als Kategorie geführt), Versicherungen und Jahresbeiträge
(Kfz-Versicherung, Haftpflicht und Hausrat, Mitgliedschaft), Auto (Reparatur,
Reifen, Inspektion), Anschaffungen Wohnung.

Versicherungen werden monatlich angespart und einmal jährlich in einer Summe
gezahlt. Sie sind deshalb Rücklage, nicht Fixkosten.

**Variable Kategorien** (bekommen ein Monatsbudget)

| Neu | ersetzt | Abgrenzung |
|---|---|---|
| Lebensmittel | Einkäufe (Supermarkt, Bäcker) | alles, was zu Hause gegessen wird |
| Auswärts essen | Ernährung (Mittagessen, Café, Döner) | alles, was unterwegs konsumiert wird |
| Drogerie und Körperpflege | Einkäufe (DM, Rossmann) und Freizeit (Frisör) | Produkte wie Dienstleistungen |
| Mobilität | Mobilität ohne Deutschlandticket | Einzelfahrten, Sprit, Parken |
| Freizeit | Freizeit | |
| Gesundheit | Gesundheit ohne Versicherung | Zuzahlungen, Apotheke |
| Sonstiges | Sonstiges | |

Die Trennung zwischen `Lebensmittel` und `Auswärts essen` ersetzt die bisherige
zwischen `Einkäufe` und `Ernährung`. Sie ist im Zweifelsfall in einer Sekunde
entscheidbar, die alte war es nicht.

**Abgrenzungsregel für Reisen:** Während einer Reise wird jede Ausgabe dem
Rücklagentopf Reisen zugewiesen, nicht den Alltagskategorien. Sonst verzerren
Reisemonate die Budgetwerte der laufenden Kategorien.

### Budgetkalibrierung

Die Startbudgets der variablen Kategorien werden nicht geschätzt, sondern aus der
Historie abgeleitet: Median der Monatssummen je Zielkategorie über die verfügbaren
Monate, aufgerundet auf volle zehn Euro. Reisemonate werden dabei ausgeschlossen.
Die Summe aller Budgets muss den verfügbaren Betrag treffen; die Differenz wird
angezeigt und ist manuell aufzulösen.

## 12. Startkonfiguration

Abgeleitet aus 387 Buchungen der Altanwendung (Januar bis Juli 2026) und den
Angaben der Nutzerin. Budgetwerte sind Mediane, geglättet auf volle zehn Euro.
Mit **(prüfen)** markierte Werte sind noch nicht bestätigt.

### Einnahmen

| Position | Betrag | Hinweis |
|---|---|---|
| Gehalt | 5.050 € | `gueltig_ab` 2026-05; davor 4.800 €. Die Erhöhung fehlte in der Altanwendung. |

### Fixkosten

| Position | Betrag | Hinweis |
|---|---|---|
| Miete Ibsenstr. | 1.085 € | `laeuft_bis` eintragen, voraussichtlich Anfang 2028 |
| Kranken- und Pflegeversicherung | 430 € | |
| Rückzahlung Eltern | 650 € | `gesamtbetrag` und `laeuft_bis` eintragen |
| Finanzierung Wohnung | 157 € | `laeuft_von` 2026-06, steigt mit jedem Baufortschritt |
| Bereitstellungszinsen | offen | ab 2027-01, Betrag aus dem Darlehensvertrag |
| Handy und Internet | 45 € | |
| Strom | 41 € | |
| Deutschlandticket | 40 € | |
| Claude, monatlich | 21,95 € | |

Summe: 2.470 € zuzüglich der Bereitstellungszinsen.

### Sparraten (Vermögensaufbau)

| Position | Betrag | Hinweis |
|---|---|---|
| ETF-Sparplan | 300 € | |
| Sparen (unbenannt) | 200 € | **(prüfen)** — Zuordnung ungeklärt |
| Oskar-Sparen | 150 € | |
| Sparen (unbenannt) | 100 € | **(prüfen)** — Zuordnung ungeklärt |
| Neffen Tom und Miro | 75 € | **(prüfen)** — laut Nutzerin höchstens dieser Betrag |

Summe: 825 €. Eingestellt beim Wohnungskauf und deshalb nicht enthalten: Sparen
Reiten (65 €), Sparen Zahnersatz (100 €), Pantoffelportfolio (200 €).

### Rücklagentöpfe

| Topf | Monatliche Zuführung | Verwendung |
|---|---|---|
| Reisen | 450 € | Ist-Schnitt 582 €, Spitze 1.713 € im April 2026 |
| Jahreszahlungen | 187 € | siehe Aufstellung unten |
| Mietrückstellung / Polo | 100 € | **(prüfen)** |
| Anschaffungen Wohnung | 50 € | steigt mit dem Einzugstermin |

Summe: 787 €.

**Jahreszahlungen im Detail** (2.245 € im Jahr): Auto 760 €, Unfallversicherung
340 €, Hausrat und Haftpflicht 235 €, GEZ 225 €, Mitgliedsbeitrag 240 €,
Spiegel-Abo 159 €, Reiserücktritt 96 €, ADAC 95 €, Rechtsschutz ADAC 95 €.

Diese Zahlungen werden monatlich angespart und bei Fälligkeit als Buchung gegen
den Topf gebucht, nicht gegen ein Monatsbudget.

### Monatsbudgets der variablen Kategorien

| Kategorie | Budget |
|---|---|
| Freizeit | 350 € |
| Lebensmittel | 200 € |
| Auswärts essen | 200 € |
| Mobilität | 120 € |
| Gesundheit | 70 € |
| Sonstiges | 60 € |
| Drogerie und Körperpflege | 50 € |
| Geschenke | 40 € |
| Wohnen und Haushalt | 40 € |
| Kleidung | 15 € |

Summe: 1.145 €.

### Abgleich

| | |
|---|---|
| Einnahmen | 5.050 € |
| Fixkosten | −2.470 € |
| Sparraten | −825 € |
| Rücklagen | −787 € |
| Monatsbudgets | −1.145 € |
| **Nicht verteilt** | **−177 €** |

Der Plan übersteigt die Einnahmen um 177 €. Diese Differenz ist bewusst stehen
gelassen und von der Nutzerin aufzulösen, nicht durch stillschweigende Kürzung.
Erster Prüfpunkt sind die beiden unbenannten Sparraten über zusammen 300 €.

Zum Vergleich der Ist-Zustand Januar bis August 2026: monatlicher Überschuss im
Schnitt rund 300 €, bei nur 310 € tatsächlich gebuchten Sparraten. Der Sprung auf
825 € geplante Sparraten ist durch die Gehaltserhöhung von 250 € nicht gedeckt.

**Kleidung bleibt trotz 15 € eigenständig**, weil die Ausgabe unregelmäßig, im
Einzelfall aber erheblich ist. Das ist die bewusste Ausnahme von der
30-Euro-Regel.

## 13. Arbeitsweise

- Änderungen klein halten und einzeln erklären
- Vor größeren Umbauten den Plan nennen und bestätigen lassen
- Keine Beispiel- oder Demodaten in der Anwendung belassen
- Rechenlogik von der Darstellung trennen
- Zahlen im Format `1.234,56 €` mit `Intl.NumberFormat('de-DE')` ausgeben
- Datumsangaben im Format `TT.MM.JJJJ`
