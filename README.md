# WTB-Liga – Wettkampf-App Gerätturnen männlich

Offline-fähige Web-App zur Durchführung von Mannschaftswettkämpfen im Gerätturnen männlich –
**Oberliga** mit einem Scoresystem nach dem Vorbild der Deutschen Turnliga (DTL),
**Landesliga** mit dem klassischen Modell (die drei besten Wertungen je Gerät zählen).

## Seiten

Kopfzeile je Liga: Menü unter dem Liganamen („WTB-Oberliga ▾“) mit Wettkämpfe · Mannschaften · Regeln · Anleitung (Kurzanleitung
für den Wettkampftag, Texte je Liga). Zur Startseite (Liga wechseln) führt das Logo links in der Kopfzeile.
**„← zurück“** oben links (wie im Protokoll): im Wettkampf Setup und im Protokoll immer zum Wettkampf; auf Wettkämpfe,
Mannschaften, Regeln und Anleitung nur, wenn man von einem Wettkampf kommt – auch über mehrere Seiten hinweg (gemerkt je
Fenster; vergessen auf der Startseite, beim Öffnen eines anderen Wettkampfs und in der anderen Liga). Im Setup gilt er wie
„Abbrechen“ (bei ungespeicherten Änderungen die Frage „speichern oder verwerfen“). Seit Beta 84 bleibt die Zeile mit „← zurück“
(im Protokoll mit „Drucken“) beim Scrollen direkt unter der Kopfzeile stehen. Auf der Wettkampfseite zusätzlich „Anzeigetafel“ und „Wettkampf“:
am Laptop und iPad (ab 700 × 500 px) als **Menüband** – Reiter in der grauen Zeile, darunter immer (nicht einklappbar) eine Leiste
mit den Knöpfen des gewählten Reiters (beim Öffnen eines Wettkampfs immer „Anzeigetafel“, innerhalb der Wettkampfseite bleibt die Wahl stehen; iPad hoch mit kurzen Beschriftungen; läuft die Pause, trägt der Reiter
„Anzeigetafel“ die Restzeit, ebenso die Einturnzeit); am Handy als **Aufklappmenüs** („Oberliga ▾ | Tafel ▾ | Wettkampf ▾“, schließen nach der Auswahl
bzw. beim Tipp daneben, ohne darunter etwas auszulösen; laufende Pause bzw. Einturnzeit orange am Menüknopf, z. B. „Pause 4:12“, „Einturnen 4:12“).
Menü „Anzeigetafel“: Anzeigetafel öffnen · Hell/Dunkel · Turnervorstellung · Einturnzeit · Wettkampfpause · Ergebnis/Siegerehrung. „✓ gespeichert“ steht in der Kopfzeile.
Von der Startseite aus: „Installation und Datensicherung“ (`#/info`) mit Installation, empfohlenen Geräten, Datensicherung und Updates für beide Ligen.
Adressen: `#/oberliga/…` bzw. `#/landesliga/…`; ein Wettkampf (`#/match/<id>`) gehört fest zu seiner Liga.

## Startseite

Beim Öffnen wählt man die Liga: **Oberliga** oder **Landesliga**. Beide nutzen denselben Kern
(Eingabe, Timer, Anzeigetafel, Protokoll, Datensicherung); nur Wertungsmodell und Darstellung unterscheiden sich.
Die Startseite passt ohne Scrollen auf den Bildschirm (am Handy ohne leere Menüzeile im Kopf, flachere Kacheln).

## Landesliga (klassisches Modell)

- Je Gerät bis zu 4 Turner pro Mannschaft, **abwechselnd** (A1, B1, A2, B2 …); die beginnende Mannschaft
  wird ausgelost und wechselt an jedem Gerät.
- Eingabe: links die Turner der am Gerät beginnenden Mannschaft, rechts die der anderen, mit Startposition 1–8 (Kachel 1 =
  beginnende Mannschaft). Keine Kopfzeile mit den Vereinsnamen und keine Zeile „Summe (beste 3)“ unter den Kacheln (Beta 82):
  Der Verein steht an jeder Kachel, die Gerätesumme im Gerätereiter und in der Gerätezeile über den Kacheln.
- Jede Übung wird **einzeln freigegeben** und auf der Tafel gezeigt (Endnote 10 s groß in Mannschaftsfarbe, darüber Startnummer, Name und Mannschaft des Turners).
- Je Mannschaft und Gerät zählen die **3 höchsten Wertungen**; die niedrigste ist die **Streichwertung**
  (bei Gleichstand die später geturnte) und wird in Eingabe, Tafel und Protokoll durchgestrichen gekennzeichnet.
- Gerätepunkte 2/1/0 nach Gerätesumme, Sieger nach Gesamtpunktzahl (2/1/0 Punkte).
- Topscorer: die drei Turner mit der höchsten Summe ihrer geturnten Wertungen.
- Mannschaften Saison 2027 (seit Beta 87, mit den gemeldeten Turnern in der Reihenfolge der Meldung als Startnummern):
  TuS Leopoldshöhe 2, TV Jahn Plettenberg, TuS Stockum, SG Coesfeld, SG La-Ki/Gleidorf (kurzer Name für
  SG Langenei-Kickenbach/Gleidorf). TSV Kierspe 2 und SG Wünnenberg/Elsen turnen 2027 nicht mehr in der Landesliga
  (`formerTeams`: ältere Wettkämpfe behalten den Namen).

## Funktionen (Oberliga)

- **Geräte ohne Start und Sperre** (beide Ligen, seit Beta 82): Alle Gerätereiter sind jederzeit wählbar, Turner jederzeit
  änderbar, Wertungen jederzeit eintragbar – auch an abgeschlossenen Geräten (freigegebene Wertungen ändert man über die
  Korrektur). Es gibt kein „Gerät starten“, keine Gerätesperre, keine Statuszeile über dem Gerät mehr.
- **Anzeigetafel folgt dem Reiter** (`boardApparatus`): Ist an einem Gerät schon freigegeben, aber noch nicht alles, steht die
  Tafel fest auf diesem Gerät (Oberliga ab dem ersten Duell auf der Tafel – der erste Turner eines Duells wird nur gespeichert;
  Landesliga ab der ersten freigegebenen Wertung), egal welcher Reiter gewählt ist; bei mehreren solchen Geräten (vergessene
  Freigabe) auf dem mit der letzten Freigabe. Nach der letzten Freigabe eines Geräts bleibt es nach der großen Einblendung
  (8 s, seit Beta 84) noch 10 Sekunden stehen, insgesamt 18 Sekunden (ohne Einblendung – Landesliga, letzte Übung „kein Turner“ – 10 s). Sonst zeigt die Tafel das Gerät des zuletzt gewählten Reiters (gespeichert im Wettkampf als
  `display.tab`, damit das Tafelfenster es kennt). Korrekturen verschieben die Tafel nicht. Ältere Wettkämpfe: der frühere
  Gerätestart (`started`) wird nicht mehr beachtet; ohne gemerkten Reiter zeigt die Tafel das Gerät mit der letzten Freigabe.
- **Gerätereiter mit Abzeichen** (beide Ligen): ● Eingaben vorhanden (ab der ersten eingetragenen Wertung – Turnerauswahl und
  „kein Turner“ zählen nicht; Oberliga auch beim gespeicherten ersten Turner eines Duells), ✓ alle Wertungen freigegeben.
  Am Handy nur Logo und Abzeichen (ohne Summen); am Laptop (ab 1100 px) flach in einer Zeile und zusammen mit Menüband und
  Kopf beim Scrollen fixiert (am iPad bleibt das Menüband stehen). Ohne Auswahl öffnet die Wettkampfseite das Gerät der Tafel.
- **Wettkampfseite am Laptop** (ab 1100 px): Ergebniszeile immer einzeilig – Datum · Status | Heim (rechtsbündig) Stand
  Gast (linksbündig) | Gerätepunkte; Liga, „Beginn: …“ und „Sieger: …“ stehen dort nicht mehr. Die Knöpfe stehen im Menüband. Die Wertungskacheln nutzen die volle Breite;
  E-Note und Endnote stehen in der Zeile der Werte. Keine Überschriften „E-/D-Kampfgericht“ mehr (auch nicht am Handy).
- **Wertungen einzeilig im Querformat** (seit Beta 86, Laptop und iPad quer ab 1100 px Breite): Der obere Bereich bleibt
  unverändert, darunter steht der Inhalt jeder Wertungskachel in **einer Zeile** – das ganze Gerät passt ohne Scrollen auf den
  Bildschirm (geprüft: Laptop 1280 × 800 und 1366 × 768 im Browser, 1536 × 864, Full HD, iPad mini, Air 11" und Pro 13" quer).
  Eine Tabelle mit Spaltenköpfen einmal oben, nur so breit wie nötig und mittig: Nr. (▶ = legt vor) · Verein (so breit wie
  „SG Wünnenberg/Elsen“, damit alle Vereinsnamen beider Ligen ganz passen; längere wie „SG Langenei-Kickenbach/Gleidorf“
  einzeilig mit „…“, voller Name im Tooltip) · Turnerauswahl · E1 · E2 · (E3) · D-Note ·
  Stand · NA · E-Note · Endnote · „Sturz“ · „Eingeben“ bzw. „Ändern“; links an jeder Zeile die Farbleiste der Mannschaft.
  Oberliga: je Duell zwei Zeilen, links „Duell n“, rechts über beide die Scorepunkte mit ✓ (freigegeben) und darunter
  „unentschieden“ bzw. „Diff. …“. Landesliga: alle Übungen in Wettkampfreihenfolge (1.–8.), am Zeilenende „✓ freigegeben“
  bzw. der Hinweis auf eine Änderung, Streichwertung durchgestrichen, „Mannschaftsabzug Heim/Gast“ oben rechts im Kopf des
  Geräts. Läuft „Sturz“, legt sich der breitere Knopf nach links über die noch leeren Wertungsfelder (die Tabelle bleibt
  gleich breit). Tab-Reihenfolge = Wettkampfreihenfolge. Hochkant, Handys und das ältere iPad 10,2" quer behalten die
  Kacheln; beim Drehen oder Ändern der Fenstergröße wechselt die Darstellung sofort.
- **Kachelansicht: beim Scrollen den Überblick behalten** (seit Beta 86 am Handy hochkant, seit Beta 87 in allen
  Kachelansichten, z. B. iPad hochkant, iPad 10,2" quer, schmale Laptopfenster – sobald das Gerät nicht ganz auf den
  Bildschirm passt; passt es ganz, bleibt alles wie bisher): Beim Wischen **rastet** die Seite je Duell (Oberliga) bzw. je
  Startpaar (Landesliga) ein, oben bündig unter dem festen oberen Bereich und der Leiste (passen mehrere untereinander, steht
  das nächste bündig oben); ganz oben (Stand, Gerätereiter) ist ebenfalls ein Rastpunkt. **Handy quer** (niedriges
  Querformat): Leiste und „Zurück nach oben“, aber kein Einrasten. Fest unter dem oberen Bereich steht eine **Leiste**: Oberliga „Boden · Duell 1 2 3 4“ mit ✓ (freigegeben) bzw. ●
  (begonnen), Landesliga Gerätesymbol und die Startpositionen 1–8 in der Farbe der jeweiligen Mannschaft mit ✓. Das gerade
  sichtbare Duell bzw. beide Nummern des sichtbaren Startpaars sind hervorgehoben; ein Tipp springt dorthin (Landesliga: die
  Kachel der Übung blinkt kurz auf). Unter dem letzten Duell bzw. Startpaar **„↑ Zurück nach oben“** (eigener Rastpunkt nur,
  wenn der Knopf sonst nicht ins Bild passt); darunter bleibt so viel Platz, dass auch das letzte Duell bzw. Startpaar oben
  einrastet – auch in hohen Fenstern wie der App vom Home-Bildschirm des iPhones (seit Beta 87). Kein automatisches Weiterspringen. Oberliga: Scorepunkte, „Diff.“ und
  „✓ freigegeben“ stehen unter den Kacheln **in einer Zeile** (unentschieden: „unentschieden“ und „Diff.“ in zwei kurzen
  Zeilen) – ein fertiges Duell ist 523 statt 580 px hoch und passt so mit Leiste auch auf das iPhone 6,1".
- **Wertungsfenster** (beide Ligen): Die Kachel zeigt die Werte nur als Text (E1, E2, (E3), D-Note, Stand, NA, E-Note, Endnote)
  mit Turnerauswahl, Knopf „Sturz“ und Knopf „Wertung eingeben“ bzw. nach der Freigabe „Wertung ändern“ (dann ist die
  Turnerauswahl der Kachel gesperrt – grau hinterlegt, Name schwarz; der Turner lässt sich im Fenster korrigieren).
  „Wertung eingeben“ geht auch ohne gewählten Turner; gesperrt nur im abgeschlossenen Wettkampf und solange an einer anderen
  Übung eine Korrektur offen ist.
  - **Fester Aufbau** von oben nach unten (nichts erscheint oder verschwindet; iPad und PC: Fenster senkrecht mittig;
    Handy: bildschirmfüllend, Zahlentastatur unten, darunter die Einstellung und ein freier Streifen von etwa einer Zeile
    (Daumen; schrumpft bei wenig Platz, unter 600 px Höhe entfällt er) – auch mit den Leisten des
    Safari-Browsers ganz sichtbar): Kopfzeile einzeilig (z. B. „Ringe · Duell 1 · 2.“) ·
    Mannschaft und **Turnerauswahl** · Felder E1, E2, (E3), D-Note, Stand, NA – alle gleich breit, Schrift passend zur Breite
    („10,0“ auch bei sechs Feldern auf 360 px) – darunter „berechnen“ · „Wertung 0,00“, Oberliga-Vorschau, E-Note, Endnote ·
    Hinweiszeile · „Abbrechen“ / „Wertung freigeben“ bzw. „Korrektur freigeben“ · Einstellung Zahlentastatur.
    Der Knopf „Sturz“ (etwas kleiner als die anderen, wie in der Kachel) steht überall in der Knopfzeile links neben
    „Abbrechen“ – seit Beta 87 auch am Handy (unter 561 × 501 px): **[Sturz] [Abbrechen] [Freigeben]** in einer Zeile, dort
    mit kurzen Beschriftungen „Freigeben“, „Korrektur“, „Zurücknehmen“ (Laptop und Tablet: „Wertung freigeben“, „Korrektur
    freigeben“, „Wertung zurücknehmen“). Läuft der Sturz, legt sich der Knopf über die ganze Knopfzeile (nur Stopp oder
    Ablauf). Die Kopfzeile behält ihre Höhe, die Zahlentastatur bleibt an ihrer Stelle.
  - **Wertung zurücknehmen** (seit Beta 84): Im Fenster „Wertung ändern“ einer freigegebenen (Oberliga: auch nur erfassten)
    Wertung „– Turner –“ wählen – alle Felder leeren sich, der Knopf heißt „Wertung zurücknehmen“; nach der Rückfrage steht
    die Übung wieder im Grundzustand. Die Wertung verschwindet ohne Einblendung von der Tafel (Oberliga: das ganze Duell,
    der andere Turner bleibt gespeichert), alles rechnet sich neu. „kein Turner“ bleibt davon getrennt.
  - **Turnerauswahl im Fenster**: vor der Freigabe sofort gespeichert (wie in der Kachel; „Abbrechen“ verwirft nur die
    getippten Noten), ohne Turner sind die Notenfelder gesperrt („Erst den Turner wählen.“). Nach der Freigabe gehört ein
    Turnerwechsel zur Korrektur. „kein Turner“ bei schon erfassten oder getippten Noten: Rückfrage.
  - **Oberliga-Vorschau**: beim zweiten Turner nur die Scorepunktzahl des Duells in der Farbe der Mannschaft, die es gewinnt
    (unentschieden: 0 in Schwarz); der Platz ist immer reserviert.
  - Ungültige Werte rot, Freigabe dann gesperrt. „kein Turner“ wird ebenfalls über das Fenster freigegeben (Endnote 0,00).
    Getippte Noten werden erst mit der Freigabe gespeichert.
  - Oberliga: „Wertung freigeben“ beim ersten Turner speichert nur (Tafel zeigt nichts Neues); sind beide Turner
    freigegeben, wird das Duell freigegeben – in beliebiger Reihenfolge.
  - Ältere Daten: noch nicht freigegebene Noten und offene Korrekturen (Beta 76 und früher) erscheinen im Fenster;
    „Korrektur freigeben“ übernimmt, „Abbrechen“ verwirft eine offene Korrektur.
  - **Zahlentastatur** (Touch-Geräte): eigene Tastatur im Fenster – 7 8 9 ⌫ / 4 5 6 ⌫ / 1 2 3 Weiter / 0 0 , Weiter
    (0 doppelt breit, ⌫ und „Weiter ▶“ doppelt hoch) – mit großer Anzeige des aktiven Felds; die Tastatur des Geräts bleibt zu.
    **Automatisches Komma** (seit Beta 85, wie schon in Beta 77): Die letzte getippte Ziffer ist die Nachkommastelle
    („1 7“ = 1,7; „8“ = 0,8; „1 3 5“ = 13,5 – höchstens drei Ziffern); ein getipptes Komma gilt wie getippt („4 , 5“ = 4,5).
    Gilt für E1–E3, D-Note, neutralen Abzug und im D-Note-Rechner für EG (nicht für die Anzahlen und den Standbonus), nur auf
    der Bildschirm-Tastatur – mit der Hardware-Tastatur bleibt „4“ = 4,0. Seit Beta 85 zählt die **Taste unter dem Finger
    sofort beim Berühren**: Die App bestimmt sie selbst aus der Fingerposition (Lücken in der Mitte geteilt), genau sie wird
    grau (mindestens 0,1 s); Safaris Tipp-Korrektur, die den Klick manchmal der Nachbartaste gab, spielt keine Rolle mehr.
    **Tastenton** (seit Beta 85): leiser Klick bei jedem Tastendruck, je Gerät ein-/ausschaltbar in der Zeile „Zahlentastatur“
    (Grundeinstellung aus); bei lautlos gestelltem iPhone stumm. Vibration gibt es nicht (Webseiten dürfen die Taptic Engine
    des iPhones nicht nutzen).
    Die Felder sind dabei Schaltflächen (zuverlässiges Antippen am iPhone). Rechte Tastenspalte: ⌫ – „◀ Zurück“ –
    „Weiter ▶“ (doppelt hoch); Weiter/Zurück laufen im Kreis (E1 → E2 → (E3) → D-Note → Stand → NA → E1), freigegeben wird
    durch Antippen. **Standbonus** über die Tastatur: 1 = +0,1, 0 oder ⌫ = nein (2–9 und Komma ausgegraut). Die Anzeigezeile über der Tastatur hat eine feste Höhe – die Tastatur
    bewegt sich nie. Handy: Tastatur unten mit freiem Streifen darunter, Platz dazwischen bleibt frei (Höhen passen sich kleinen
    Bildschirmen an); im D-Note-Rechner stehen die Tasten auf derselben Höhe. iPad quer: Tastatur rechts daneben, hochkant
    darunter. Zoomen mit zwei Fingern geht auch bei offenem Fenster (Wischen mit einem Finger verschiebt die Seite dahinter nicht).
  - **Hardware-Tastatur**: Tab nur über Turner → E1 → E2 → (E3) → D-Note → Stand → NA → „Wertung freigeben“ (nicht über
    Sturz-Timer, „berechnen“, „Wertung 0,00“, „Abbrechen“ = Esc, Einstellung). → und Enter vorwärts, ← rückwärts im Kreis
    E1 → … → NA → „Wertung freigeben“ (nur wenn aktiv) → E1; Enter auf „Wertung freigeben“ gibt frei. Kein ±0,1 mehr:
    Stand mit ↑/↓ (oder 1/0, Leertaste), auf der D-Note wählt ↓ „berechnen“ (Enter öffnet, ↑ zurück). In der geschlossenen
    Turnerauswahl ändern Pfeiltasten den Turner nicht. Auf Touch-Geräten schalten auch Pfeile und Enter einer angeschlossenen
    Tastatur die Bildschirm-Tastatur aus.
  - **Gelbe Umrandung** in der ganzen App für alles, was mit der Tastatur ausgewählt ist (Felder, ganzer Stand-Kasten,
    Knöpfe wie „Wertung freigeben“ und „Wertung eingeben“, Auswahllisten, Setup); nicht bei Maus oder Finger, nie auf der Tafel.
    Einstellung im Fenster: automatisch (Touch-Geräte; verschwindet beim ersten Druck einer echten Taste) / immer / nie,
    gespeichert je Gerät.
  - **iPhone/iPad**: Doppeltipp-Zoom im Fenster aus, Auswahllisten mit mindestens 16 px Schrift (kein Zoom beim Antippen),
    die Seite hinter dem Fenster verschiebt sich nicht; die Scroll-Position bleibt beim Schließen erhalten.
  - **D-Note-Rechner** (Knopf „berechnen“ unter der D-Note, nicht am Sprung): eigenes Fenster über dem Wertungsfenster mit
    getippten Anzahlen ≥ D (je 0,8), C (je 0,6), B (je 0,4), A (je 0,2) samt Teilsummen, „noch x Elemente möglich“
    („keine Elemente mehr möglich“, rot „x Elemente zu viel“), Summe, EG (Elementgruppen, eine Nachkommastelle,
    höchstens 2,3 – zu hoch: rot) und D-Note. Mehr als 8 Elemente oder EG über 2,3: rot,
    „Übernehmen“ gesperrt. Leere Felder zählen als 0: ohne Eingaben steht gleich „D-Note 0,0“, übernehmbar (z. B. nur Teile
    unterhalb von A). Elemente ohne EG (leer oder 0,0): bei „Übernehmen“ Hinweis „Elementgruppen fehlen“ mit nur dem Knopf
    „Elementgruppen eintragen“ (Auswahl danach im Feld EG; keine rote Markierung beim Tippen). Nach „Übernehmen“ steht die
    Auswahl auf der D-Note („Weiter“ führt zum Standbonus). „Übernehmen“ trägt die D-Note ins Wertungsfenster ein (freigegeben wird dort); die Anzahlen
    werden mit der Wertung gespeichert (`dparts`, auch in der Datensicherung) – nur wenn sie zur freigegebenen D-Note
    passen – und stehen beim erneuten Öffnen wieder da (wurde die D-Note von Hand geändert, beginnt der Rechner leer).
    Handy: bildschirmfüllend, Kopf oben, Tastatur unten („Weiter“/„◀ Zurück“ im Kreis ≥ D → C → B → A → EG, Komma nur bei
    EG, „Übernehmen“ antippen); Laptop: Tab ≥ D … EG → „Übernehmen“, Enter, → oder ↓ bis EG und weiter auf „Übernehmen“ (Enter
    übernimmt), ← oder ↑ zurück (die Felder stehen untereinander), Esc = Abbrechen.
  - **„kein Turner“ direkt freigeben**: Ist in der Kachel „kein Turner“ gewählt, heißt der Knopf „Wertung freigeben“ und gibt
    ohne Fenster frei (Oberliga: Duell frei, wenn beide Turner fertig sind; sonst vermerkt, `dnsReleased`); danach
    „Wertung ändern“.
- **Grundsatz Namen**: Vereins- und Turnernamen haben in jeder Ansicht einen festen Platz. Durchschnittliche Namen (Vereine bis
  ca. 19 Zeichen, alle Turner der vorgegebenen Listen) passen ungekürzt; längere brechen innerhalb des Platzes um
  (Mannschaftsschild der Kachel) oder enden mit „…“ – sie machen nichts höher. Im Kopf der Wettkampfseite stehen die Namen
  einzeilig (voller Name im Tooltip). Am Handy: Kopf als zwei Zeilen „● Verein … Punkte“ unter „Datum · Status |
  Gerätepunkte“; in den Kacheln und im Wertungsfenster steht die Turnerauswahl in eigener Zeile über die volle Breite;
  in der Wettkampfliste höchstens zwei Zeilen. Die Topscorer-Tabelle auf der Eingabeseite entfällt (auf der Tafel unter
  „Ergebnis/Siegerehrung“ und im Protokoll bleiben die Topscorer).
- **Feste Mannschaften** mit vorgegebenen Turnern (Startnummern 1–20) aus `js/config.js` – Oberliga Saison 2026: sechs
  (KTS Mettingen, TSV Kierspe 1, TZ Bochum-Witten, SG Paderborn, TG Geisweid/Eichen, KTV Dortmund; der 7. Platz bleibt leer,
  SG Langenei-Kickenbach/Gleidorf turnt seit Beta 86 nicht mehr in der Oberliga), Landesliga Saison 2027: fünf
- Der Ausrichter kann Turnernamen korrigieren und freie Startnummern belegen. Wird die vorgegebene
  Turnerliste mit einem Update geändert (`rosterVersion`), gilt wieder der vorgegebene Stand –
  bereits erfasste Wettkämpfe behalten ihre Namen.
- **Mannschaftsfarben** werden beim Anlegen eines Wettkampfs gewählt – aus Rot, Blau, Orange, Hellgrau, Violett, Gelb und Grün
  (Heim und Gast verschieden)
- **Wettkampf Heim gegen Gast** an den sechs olympischen Geräten
  (Boden, Pauschenpferd, Ringe, Sprung, Barren, Reck)
- **Wettkampf anlegen**: Datum, beginnende Mannschaft, Heim/Gast mit Farbe und Mannschaftsführer,
  Kampfgericht (E1 Oberkampfrichter, E2 neutral, D1 Vereinskampfrichter Heim, D2 Vereinskampfrichter Gast).
  Ohne neutralen E2 werden E2 (Heim) und E3 (Gast) eingetragen.
- **Anwesende Turner**: Nach der Wahl der Vereine stehen auf derselben Seite alle Turner beider
  Mannschaften zum Abhaken (zunächst alle abgehakt; Fehlende abwählen). Namen lassen sich dort
  korrigieren und auf freien Startnummern ergänzen – das wird sofort in die Mannschaftsliste übernommen.
  Bei der Wertungseingabe stehen nur die abgehakten Turner zur Auswahl. Änderbar über „Wettkampf Setup“.
- **Wettkampf Setup** speichert erst mit „Speichern“ (Knopf fest am unteren Rand, daneben „nicht gespeichert“).
  Wer die Seite mit ungespeicherten Änderungen verlässt (Reiter, Logo, Zurück-Taste), wird gefragt:
  „Weiter bearbeiten“, „Verwerfen“ oder „Speichern“ (bei „Neuer Wettkampf“: „Anlegen“). „Abbrechen“ verwirft ohne Rückfrage.
- **Startreihenfolge** (lt. Scoresystem): Die am Gerät beginnende Mannschaft beginnt Duell 1+2, die andere
  Duell 3+4; bei jedem Gerätewechsel wechselt die beginnende Mannschaft.
  In der Erfassung steht der **vorlegende Turner** links (bzw. oben auf schmalen Bildschirmen) und ist markiert;
  im Protokoll ist er fett mit ▶ gekennzeichnet. Auf der Anzeigetafel bleiben Heim links und Gast rechts.
- **Zahlenformat**: D-Note, E-Abzüge und neutraler Abzug mit einer Nachkommastelle, E-Note und Endnote mit zwei.
- **Eingabeboxen** zeigen den Mannschaftsnamen; die Scorepunkte des Duells erscheinen als einzelne Zahl in der
  Farbe der Mannschaft, die das Duell gewonnen hat (unentschieden: graue 0).
- **Nicht angetreten** löscht Turner und bereits eingegebene Wertungen dieser Übung (nach Rückfrage).
- **Wertung 0,00** (nur mit ausgewähltem Turner) gibt einem angetretenen Turner die Endnote 0; eine D-Note 0 wird dagegen ganz normal
  mit den Abzügen berechnet. Sind im Fenster schon Werte eingetragen, fragt die App vorher „Wertung 0,00: Die bereits
  eingegebenen Wertungen dieser Übung werden gelöscht. Fortfahren?“ (Nein: Häkchen bleibt aus, Werte bleiben).
- **„kein Turner“ auf der Tafel:** sofort „–“ statt des Namens (wie ein gewählter Name sofort erscheint); Endnote und Punkte erst
  mit der Freigabe. In der Landesliga gibt es bei „kein Turner“ keine große Einblendung (bewusst, seit der ersten Version).
- **Sturz** (bis Beta 85 „Sturz-Timer“, seit Beta 86 überall nur „Sturz“) an jeder Übung (nicht an Boden und Sprung): 30 s gelb, danach 30 s rot mit „Abzug 0,3“. Der Knopf (Kachel, Zeile und
  Wertungsfenster) ist wie die Turnerauswahl nach der Freigabe und bei „kein Turner“ gesperrt – ein noch laufender Timer bleibt
  bis zum Stopp bzw. Ablauf bedienbar. Während des Laufs behält der Knopf seine Breite (Sekunden auf zwei festen Stellen,
  Platz für „· Abzug 0,3“), in den letzten 10 Sekunden blinkt nur die Zahl (am iPad blieben sonst Reste der Umrandung stehen).
  Laufende Timer-Knöpfe (Pause, Einturnzeit) bleiben unter dem Mauszeiger orange (etwas dunkler).
  **Einturnzeit** (seit Beta 82 im Menü „Anzeigetafel“ zwischen Turnervorstellung und Wettkampfpause): ein einziger Timer
  ohne Zuordnung zu einem Gerät – Reiterwechsel, Turner und Wertungen ändern nichts an ihm; kein automatischer Gerätestart.
  Seit Beta 85 mit Auswahl wie bei der Pause: **4 Minuten** · **Andere Zeit …** (Fenster „Einturnzeit in Minuten“, z. B. 5
  oder 6:40, 1 bis 30 Minuten) · die zuletzt gewählte eigene Zeit („6:40 (zuletzt)“, auf dem Gerät gemerkt). Die Dauer wird
  mit dem Timer im Wettkampf gespeichert (die Tafel kennt sie; ältere Wettkämpfe: 4:00). Laufende Timer lassen sich auch mit
  langem Klick stoppen (seit Beta 85). Laufende Wettkampfpause und Einturnzeit schließen sich gegenseitig aus (Knopf grau).
  Tafel-Überschriften: „Einturnen“ bzw. „Wettkampfpause und Einturnen“ (in der Pause wird schon das nächste Gerät eingeturnt).
  Timer laufen im Knopf und in der Anzeigetafel und lassen sich mit erneutem Druck jederzeit beenden. Nach Ablauf zeigt die
  Tafel „Einturnen beendet“ bzw. „Übung beendet“ (5 s), leicht blinkend.
- **Akustische Signale** (im Eingabefenster): Ende der Einturnzeit = Schelle 5 Sekunden; Sturz-Timer nach
  30 s = kurzer Doppelton, nach 60 s = kurzer Fehlerton. Nach manuellem Stopp ertönt nichts.
- **Scorepunkte** werden überall in der Farbe der jeweiligen Mannschaft angezeigt; eine Notensumme gibt es nicht.
- **Topscorer** (Tafel „Ergebnis/Siegerehrung“ und Protokoll): die ersten drei Plätze, bei Gleichstand entsprechend mehr (z. B. 1., 1., 3.).
- **Duell-Erfassung** je Gerät: D-Note, E-Abzüge, neutraler Abzug, Standbonus → Endnote; „kein Turner“ (ganz oben in der Turnerauswahl, auch vorab) = nicht angetreten, zählt 0,000; „Wertung 0,00“ nur mit ausgewähltem Turner
  - **E-Note mit neutralem E2: 10 − Mittelwert von E1 und E2**
  - **E-Note mit drei E-Kampfrichtern: höchster und niedrigster Abzug gestrichen, 10 − mittlerer Abzug**
  - Abzüge mit höchstens 2 Nachkommastellen
  - **Standbonus** +0,1 (nicht am Pauschenpferd)
  - Endnote = D-Note + Standbonus + E-Note − neutraler Abzug
  - **Eingabereihenfolge** je Übung: Abzüge E1, E2 (ggf. E3), D-Note, Standbonus, neutraler Abzug
  - **Feldbeschriftungen** im Wertungsfenster nie umgebrochen oder gekürzt: Reicht der Platz nicht, zeigen alle Felder
    die Kurzformen E1, E2, E3, D-Note, Stand, NA (in den Kacheln immer die Kurzformen)
  - **Tastatur**: In der Seite führt Tab von der Turnerauswahl zu „Wertung eingeben“ und weiter zum nächsten Turner;
    Enter öffnet die Turnerauswahl, Pfeiltasten wählen, Enter übernimmt. Im Fenster springt Enter ins nächste Feld und
    nach dem letzten auf „Wertung freigeben“; Pfeiltasten ↑/↓ ändern Noten in 0,1-Schritten (nie unter 0), Esc bricht ab,
    Tab bleibt im Fenster. Nach dem Freigeben steht der Fokus beim nächsten Turner in Wettkampfreihenfolge.
- **Automatische Wertung**: Scorepunkte je Duell nach Notendifferenz, Gerätepunkte, Gesamtergebnis, Tabellenpunkte
- **Anzeigetafel** für Beamer/Fernseher (zweites Fenster bzw. Tab auf demselben Gerät):
  - Knopf „Anzeigetafel“ öffnet das Tafel-Fenster (bzw. holt es nach vorn); beendet wird sie durch Schließen des Fensters
  - Doppelklick auf die Tafel schaltet das Vollbild ein und aus (kurzer Hinweis beim Öffnen); Gerätepunkte stehen als letzte Zeile der Gerätetabelle
  - Knöpfe „Hell“ / „Dunkel“ daneben: hell ist Standard (gut lesbar mit Beamer in heller Halle),
    dunkel eignet sich für Fernseher, LED-Wände und abgedunkelte Räume
  - **Fester Rand gegen Overscan** (seit Beta 84): Tafel und alle Einblendungen lassen rundum 3 % frei (manche Beamer und
    Fernseher schneiden ab Werk den Bildrand ab); die Aufteilung bleibt gleich, alles ist etwa 6 % kleiner. Keine Einstellung.
  - **Große Auflösungen** (z. B. 4K bei 100 %): Sturz-Timer und Korrektur wachsen über Full HD gleichmäßig mit und sehen dann
    aus wie bei Full HD; bis Full HD unverändert. Turnervorstellung und Ergebnis/Siegerehrung sind auf der Tafel bildschirmfüllend.
  - **Form nach Ausrichtung** (seit Beta 85, ohne Einstellung): **quer** (Beamer, Fernseher, Laptop) immer die **große Tafel**,
    **hochkant** (Handy, Tablet) die ausführliche Tafel in ihrer Handy-Aufteilung (Mannschaften, Stand, Geräte als Zeile,
    Karte der letzten Wertung, Liste des Geräts). Der Umschalter „Groß“ (Beta 84) und die alte Querformat-Aufteilung der
    ausführlichen Tafel sind entfallen. Dreht man ein Tablet, wechselt die Form sofort.
  - **Große Tafel** (seit Beta 84): weniger gleichzeitig, etwa doppelt so große Schrift. Oben Mannschaften und Stand
    (Landesliga: Mannschaften in den Ecken, Summen darunter; „inkl. Abzug“ darunter sichtbar), keine Gerätespalte und keine
    Duell-Liste; darüber im Kasten mit Hintergrund und Ecken wie die Karte (seit Beta 85) das **nächste Duell** bzw.
    der nächste Turner („Duell 4 · als Nächstes“), darunter die Karte der letzten Wertung auf voller Breite (D-Note, E-Note,
    Neutr. Abzug, Endnote; Oberliga mit den Scorepunkten als Zahl in der Mitte; Landesliga: gegenüber blass die letzte Übung
    der anderen Mannschaft), unten Gerät mit Zwischenstand und Gerätepunkte. Nach dem letzten Duell (nach der Haltezeit) das
    **Geräteergebnis**, bis am nächsten Gerät ein Turner gewählt oder etwas eingetragen ist; in Einturnzeit und Pause die
    **Übersicht aller Geräte** mit der Uhr.
  - Knopf „Ergebnis/Siegerehrung“ (eingeblendet: dunkel hinterlegt) zeigt Stand, Gerätepunkte und Topscorer bildschirmfüllend auf der Tafel
    (seit Beta 85 stehen die Mannschaftsnamen einzeilig mittig über ihrem Ergebnis; zu lange Namen werden nur selbst kleiner)
    – und dasselbe Fenster über der App (wie bei der Turnervorstellung), „Schließen“/Esc blendet es auch auf der Tafel aus
    (Überschrift „Zwischenstand“, solange der Wettkampf läuft); beim Öffnen der Tafel ist es immer ausgeblendet
  - Knopf „Wettkampfpause“: im aufklappenden Menü 10, 15 oder 20 Minuten wählen, die Pause startet sofort – Restzeit groß in der Detailkarte der Tafel (Liste bleibt sichtbar),
    am Ende Signalton und 5 Sekunden „Zeit abgelaufen“; ein Klick auf den laufenden Knopf beendet die Pause
  - Landesliga: Links „Mannschaftsabzug Heim/Gast“ unten im Gerätebereich (ein Abzug je Mannschaft für den ganzen Wettkampf); mindert nur die Gesamtpunktzahl,
    Hinweis im Kopf, auf der Tafel („inkl. Abzug“) und im Protokoll (* in der Übersicht, Erklärung in der Ergebniszeile). Oberliga: Mannschaftsabzüge als neutraler Abzug beim betroffenen Turner
  - Knopf „Turnervorstellung“: Titelseite und anwesende Turner (nach Startnummer) erst der Gast-, dann der Heimmannschaft, zum Schluss das Kampfgericht
    (E1/OK, neutraler E2, Vereinskampfrichter als D, E bzw. D/E nach Verein); in der App erscheint dasselbe Fenster wie auf der Tafel (über der ganzen Seite) mit ◀ ▶ ■ (zurück/weiter/beenden), Pfeiltasten, Leertaste, Bild auf/ab (Presenter) und Esc;
    währenddessen keine anderen Fenster auf der Tafel
  - feste Aufteilung (quer große Tafel, hochkant ausführliche Tafel): füllt immer das ganze Fenster, alle Größen richten sich nur nach der Fenstergröße (nicht nach dem Inhalt); Einturnzeit und Wettkampfpause erscheinen groß in der Detailkarte (Liste und Wertungen bleiben sichtbar), der Sturz-Timer als Fenster über der Tafel (Ziffern auf festen Plätzen); alle Fenster passen sich auch an Handys hoch und quer an; Karte des aktuellen Duells: beide Hälften immer gleich breit (lange Namen mit „…“), am Handy hochkant Zeilen D-Note, E-Note, Neutr. Abzug etwas kleiner und einzeilig
  - Ergebnisse eines Duells erscheinen erst, wenn beide Turner im Wertungsfenster **„Wertung freigeben“** haben
    (bei „kein Turner“ ohne Turner und Wertung)
  - Dann werden die neuen Scorepunkte **8 Sekunden bildschirmfüllend** als Zahl in der Farbe der
    siegreichen Mannschaft eingeblendet, darüber Startnummer, Name und Mannschaft des Siegers, leicht blinkend
    (bei Gleichstand eine 0 in Schwarz bzw. Weiß mit „Unentschieden“ darüber)
  - Das zuletzt angezeigte Duell steht mit **D-Note, E-Note, neutralem Abzug (falls vorhanden) und Endnote** auf der Tafel;
    vor der ersten Freigabe bleibt die Karte leer (seit Beta 85 ohne Hinweis). Einzeilige Namensfelder schneiden Unterlängen
    (g, j, p, q, y) nicht mehr ab (seit Beta 85).
- **Nachträgliche Änderungen**: „Wertung ändern“ öffnet das Fenster mit den bisherigen Werten; **„Korrektur freigeben“**
  bringt die Korrektur auf die Tafel, „Abbrechen“ lässt alles, wie es war (kein Zwischenzustand mehr).
  Die Korrektur erscheint **8 Sekunden als Overlay** über der Anzeigetafel (alte Werte durchgestrichen, neue Werte daneben).
- **Protokoll** zum Drucken bzw. Speichern als PDF – passt immer auf **eine DIN-A4-Seite im Hochformat**
  (wird bei Bedarf automatisch verkleinert). Überschrift neben dem WTB-Logo mit Wettkampfjahr („Oberliga 2026“), Begegnung oben
  rechts in den Mannschaftsfarben. Seit Beta 84 ohne Spiegelung: je Zeile zwei gleich aufgebaute Blöcke (Heim links, Gast
  rechts) mit Name, D, SB, E1, E2, (E3), E, NA, Endnote und – Oberliga – den Scorepunkten des Turners als einzelne Zahl; die
  Linien sind zwischen den Blöcken unterbrochen.
- Abgeschlossene Wettkämpfe sind **schreibgeschützt** (lassen sich bewusst wieder öffnen)

## Mannschaften festlegen (nur Betreiber)

In `js/config.js` stehen je Liga (`leagues`) Schlüssel, Name, Wertungsmodell (`score` bzw. `classic`),
`rosterVersion` und die Mannschaften mit `id`, `name` und vorgegebenen Turnern. Mannschaften, die nicht mehr in der Liga
turnen, stehen unter `formerTeams` (nur `id` und `name`): Sie erscheinen nirgends mehr zur Auswahl und nicht in der Tabelle des
Ligaberichts, ältere Wettkämpfe zeigen aber weiter ihren Namen. Eine neue Mannschaft bekommt immer eine neue `id`.
Die Namen dürfen dort geändert werden; die `id` bitte **nie** ändern, sonst verlieren
bereits erfasste Wettkämpfe und Turnernamen die Zuordnung. Nach einer Änderung neu
veröffentlichen (Push auf `main`) – die installierten Apps laden das Update beim nächsten Start mit Internet.

## Wertungsregeln (fest, WTB-Oberliga-Scoresystem Stand 20.09.2025)

Die Regeln sind in der App **nicht änderbar** (auf der Seite „Regeln“ zusammen mit einer Kurzfassung des Scoresystems angezeigt).

| Notendifferenz | Scorepunkte für den Sieger des Duells |
|---|---|
| unter 0,15 | 0 (unentschieden) |
| von 0,15 bis 0,40 | 1 |
| von 0,45 bis 1,00 | 2 |
| von 1,05 bis 2,00 | 3 |
| von 2,05 bis 3,00 | 4 |
| ab 3,05 | 5 |

- 4 Duelle pro Gerät; eine nicht besetzte Übung zählt 0 Punkte
- Gerät und Wettkampf gewinnt, wer mehr Scorepunkte hat; bei Gleichstand unentschieden
- Die Ligatabelle gehört nicht zur App, sie ist für eine separate Liga-Webseite vorgesehen.

## Offline-Betrieb und Datensicherheit

- **Kein Server, keine Cloud**: alle Daten bleiben auf dem Gerät (IndexedDB im Browser).
- **Sofortiges Speichern**: jede Änderung (Turnerauswahl, freigegebene Wertung, Setup …) wird direkt dauerhaft geschrieben („durability: strict“).
- **Dauerhafter Speicher**: die App fordert beim Browser an, dass die Daten nicht automatisch gelöscht werden.
- **Automatische Sicherungspunkte**: die letzten 30 Stände werden aufbewahrt und lassen sich wiederherstellen.
  Vor Import, Wiederherstellung und Löschen wird immer zuerst gesichert.
- **Sichern und Einlesen auf der Seite „Wettkämpfe“** der jeweiligen Liga (eigene Seite „Datensicherung“ entfällt):
  „Sichern“ und „Löschen“ in jeder Wettkampfzeile, darunter „Gesamtsicherung“ mit „Alles sichern“ und „Sicherung einlesen …“,
  darunter „Datenspeicher“ mit aufklappbaren Sicherungspunkten und „Alle Daten löschen …“.
- **Export/Import** als JSON-Datei, **getrennt je Liga** (Dateinamen beginnen mit `wtb-oberliga_` bzw. `wtb-landesliga_`), wahlweise
  - **Gesamtsicherung** (`wtb-<liga>_GESAMTSICHERUNG_<Datum>_<Uhrzeit>.json`): alle Mannschaften,
    Turnernamen und Wettkämpfe der Liga; beim Import werden nur die Daten dieser Liga ersetzt.
    Eine Datei der anderen Liga wird abgelehnt.
  - **Einzelner Wettkampf** (`wtb-<liga>_EINZELWETTKAMPF_<Datum>_<Heim>_<Gast>.json`): nur dieser
    Wettkampf; beim Import wird er hinzugefügt bzw. ersetzt nur denselben Wettkampf, alles andere bleibt.

  Nach dem Abschließen eines Wettkampfs fragt die App „Nur diesen Wettkampf“ / „Alles sichern“ / „Nein“ –
  die Daten bleiben auch ohne diese Sicherung gespeichert. Ältere, verschlüsselt exportierte Dateien lassen sich weiterhin
  importieren (die App fragt dann nach dem Passwort).
- **Alle Daten löschen** (je Liga) entfernt alle Wettkämpfe und eigene Änderungen an den Turnernamen dieser Liga;
  die Mannschaften und die vorgegebenen Turner aus `js/config.js` bleiben sofort erhalten.
- **Offline-fähig (PWA)**: ein Service Worker hält die App im Cache. Nach dem ersten Aufruf
  funktioniert sie ohne Internet und lässt sich als App installieren („Zum Startbildschirm hinzufügen“).
- **Updates**: Die App sucht beim Start und alle 30 Minuten (wenn online) nach einer neuen Version,
  lädt sie im Hintergrund und zeigt „Jetzt aktualisieren“. Erst nach dem Klick wird sie aktiv;
  die Daten bleiben erhalten. Beim Veröffentlichen muss `VERSION` in `sw.js` (und `APP_BUILD` in
  `js/app.js`) erhöht werden. Angezeigt wird in der Testphase „Beta <APP_BUILD>“ (`APP_LABEL`);
  zur Freigabe wird `APP_LABEL` auf „Version 1.0“ umgestellt.

## Ligabericht (nur Ligaleiter, seit Beta 85)

Eigene, nicht verlinkte Seite **`bericht.html`** (z. B. `…/Test/bericht.html`), am PC in Chrome oder Edge; funktioniert auch
ohne Internet, sobald sie einmal geöffnet war. Die Daten bleiben im Browser dieses Rechners (eigene Datenbank, getrennt von
der App) und – je Liga und Saison – auf Wunsch in einem eigenen Ordner; nichts wird hochgeladen. **Aufbau (seit Beta 89):**
oben „1. Liga und Saison“ mit Liga, Saison, Speicherort (Ordner) dieser Saison, „Termine und Kampfrichter sichern“ /
„Termine einlesen …“ und den Meldungen; darunter erst der Umschalter **Ligabericht** / **Kampfrichter-Einsatzplan** (seit
Beta 87) – Wettkämpfe, Termine, Einteilung und Kampfrichter gehören zur Saison. **Liga und Saison anzeigen** (seit Beta 88):
Nach dem Einlesen von Wettkampfdateien, Terminen oder einem Ordner springt der Bericht auf Liga und Saison der eingelesenen
Daten (Wettkämpfe: die des neuesten; Termine: die mit den meisten; die Meldung nennt sie, z. B. „Eingelesen: 4 neu – Oberliga
2026.“). Zeigt die gewählte Liga und Saison beim Öffnen oder beim Wechsel des Bereichs nichts (z. B. nach dem Jahreswechsel),
springt er im Ligabericht auf die Saison des neuesten Wettkampfs, im Einsatzplan auf die des nächsten Termins – zuerst in der
gewählten Liga. Hat die Auswahl Daten (im Einsatzplan auch schon angelegte Kampfrichter), bleibt sie.

- **Datenverwaltung (seit Beta 89):**
  - **Saison = Liga + Jahr** ist die Einheit: Wettkämpfe, Termine (mit Beginn, Ort, Art, Einteilung) und der
    Kampfrichter-Pool gehören zu genau einer Saison.
  - **Browser:** hält alle Daten aller Saisons (auch als Zwischenspeicher, wenn ein Ordner gerade nicht erreichbar ist).
  - **Nichts geht verloren:** Jede Angabe eines Termins (Beginn, Ort, Art, E1, E2) und eines Kampfrichters (Name, gewünschte
    Anzahl, Bemerkung, Verfügbarkeit je Tag) trägt ihre Änderungszeit; Gelöschtes bleibt als Vermerk. Beim Einlesen einer
    Termindatei und beim Verbinden, Wiederverbinden oder „Neu einlesen“ eines Ordners gilt **je Angabe die zuletzt
    geänderte**; was in einer Datei fehlt, löscht nichts, und eine ältere Datei überschreibt nichts Neueres. Ein hier
    gelöschter Termin bleibt gelöscht (Meldung „hier gelöscht (bleibt gelöscht)“); erneut eingetragen kommt er mit seinen
    alten Angaben zurück. Wettkämpfe: der neueste Stand zählt (wie bisher). Daten aus Beta 88 und früher bekommen beim
    ersten Öffnen einmalig eine Änderungszeit. (Bis Beta 88 löschte erneutes Einlesen einer Termindatei ohne Einteilung die
    Einteilung und setzte geänderte Orte zurück; ein Ordner ersetzte beim Einlesen alle Termine und Kampfrichter.)
  - **Ordner je Liga und Saison** (nur Chrome und Edge am PC/Mac; „Ordner wählen …“ oben, in beiden Bereichen): darin die
    Wettkampfdateien dieser Saison (auch in Unterordnern, zwei Ebenen) und ihre Termindatei
    `wtb-ligabericht_TERMINE_<Liga>-<Jahr>.json` (Termine, Einteilung, Kampfrichter). Abgelehnt wird ein Ordner, der schon
    für eine andere Saison verbunden ist oder nur Daten anderer Saisons enthält; Dateien anderer Saisons in einem Ordner
    werden nicht berücksichtigt (Meldung). Beim Verbinden werden Ordner und Browser zusammengeführt: Wettkämpfe, die nur im
    Browser sind, kommen als Datei hinein, die Termindatei wird geschrieben. Danach wird jede Änderung sofort in den Ordner
    geschrieben; hineingezogene Wettkampfdateien kommen in den Ordner ihrer Saison (gleicher Inhalt nur einmal, sonst
    „… (2).json“), auch wenn gerade eine andere Saison gewählt ist. Ohne Zugriff (nach einem Neustart des Browsers oder vom
    Browser entzogen) wird im Browser gespeichert; „Ordner … wieder verbinden“ bzw. das nächste Öffnen der Saison mit
    Zugriff übernimmt alles (wartende Wettkämpfe werden angezeigt). Der Bericht löscht keine Dateien: zum Entfernen die Datei
    aus dem Ordner verschieben und „Neu einlesen“. „Anderer Ordner …“ nimmt die Daten der Saison in den neuen Ordner mit,
    „Trennen“ lässt sie im Browser (die Dateien bleiben im Ordner). Eine gemeinsame Termindatei aus Beta 87/88
    (`wtb-ligabericht_TERMINE.json`) wird gelesen, aber nur mit den Einträgen der Saison; sie bleibt unverändert. Der in
    Beta 87/88 verbundene eine Ordner ist nicht mehr verbunden (Hinweis beim ersten Öffnen). In OneDrive/Dropbox abgelegt,
    gilt an jedem Rechner derselbe Stand. Die App der Vereine bleibt unverändert (Browserspeicher, „Sichern“).
  - **Sichern / Einlesen:** „Termine und Kampfrichter sichern“ lädt die Termindatei der gewählten Saison herunter (gleiche
    Datei wie im Ordner, Version 3 mit Änderungszeiten); „Termine einlesen …“ nimmt jede Termindatei (auch Version 1 und 2,
    auch mehrerer Saisons) und führt sie zusammen. Termindateien gehen auch über das Feld für Wettkampfdateien.
  - Zur Saisonwahl stehen immer auch Vorjahr und nächstes Jahr (Saison abschließen bzw. planen, Ordner wählen).

- **Einlesen:** Sicherungsdateien der Wettkämpfe („Sichern“ in der Zeile auf der Seite Wettkämpfe, `…EINZELWETTKAMPF_….json`;
  Gesamtsicherungen gehen auch) hineinziehen oder wählen, auch viele auf einmal. Doppelte Wettkämpfe (gleiche Kennung oder
  gleiche Begegnung am selben Tag): der neueste Stand zählt. Nicht abgeschlossene Wettkämpfe werden markiert und zählen nicht.
- **Kommende Wettkämpfe:** Datum, Beginn (Uhrzeit), Heim, Gast und Ort eintragen (Beginn und Ort seit Beta 87, auch in der
  Liste änderbar); sichern und einlesen siehe Datenverwaltung. Nach dem Einlesen springt der Bericht auf Liga und Saison der
  Termine (bei mehreren auf die mit den meisten) und meldet z. B. „10 Termine für Landesliga 2027 eingelesen.“ bzw. „Alle 10
  Termine für Landesliga 2027 waren schon vorhanden.“ (seit Beta 88). Kommt später die Datei zu einem Termin, wird aus der
  Terminzeile die Ergebniszeile.
- **Kampflos** (seit Beta 86): Bei jedem Termin die **Art** wählen – Termin · Heim nicht angetreten · Gast nicht angetreten
  (auch schon beim Eintragen). Dann wird daraus eine Ergebniszeile: Sieger fett, in der Ergebnisspalte „kampflos“,
  Gerätepunkte 12:0, Wettkampfpunkte 2:0, ohne Protokollseite; unter der Liste der Hinweis „kampflos = Gegner nicht
  angetreten …“. In der Tabelle zählt er für beide als Wettkampf (S bzw. N), die 12:0 gehen in Gerätepunkte und Differenz ein,
  im direkten Vergleich zählt er wie ein Sieg; Scorepunkte bzw. Gesamtpunkte ändert er nicht. Beide Ligen gleich. Die
  Termindatei nimmt die Art mit (beim Einlesen gilt die zuletzt geänderte).
- **Ein PDF je Liga und Saison** (Saison = Kalenderjahr) über „Drucken / als PDF speichern“:
  - Seite 1 **Saisonübersicht** (Kopf wie im Protokoll; oben rechts „Stand“ = Tag des letzten stattgefundenen Wettkampfs –
    eingelesen, auch offen, oder kampflos; seit Beta 87): alle Wettkämpfe in einer Tabelle nach Datum (Sieger fett, Ergebnis,
    Gerätepunkte, Wettkampfpunkte, anklickbare Seite des Protokolls; kommende heller, offene kursiv mit „offen“) und die
    **Tabelle** (Pl., Mannschaft, Wettk., S, U, N, Gerätepunkte, Diff., Landesliga zusätzlich Gesamtpunkte, Wettkampfpunkte
    als gewonnene Punkte). Reihenfolge: Wettkampfpunkte, dann Differenz der Gerätepunkte, dann direkter Vergleich (nur die
    Wettkämpfe der Gleichplatzierten untereinander, bei Bedarf erneut unter den noch Gleichen; steht er aus oder ist er
    unentschieden: gleicher Platz mit Hinweis). Scorepunkte und Gesamtpunkte zählen nicht. Doppelpunkte in allen a:b-Spalten
    untereinander; die Tabellen verteilen sich über die Seite, bei vielen Zeilen wird die Seite kleiner.
  - Ab Seite 2 je Wettkampf das **Wettkampfprotokoll** (dieselbe Darstellung wie in der App) auf einer eigenen Seite, oben
    „↑ Saisonübersicht“ (anklickbar). Eingepasst wird jedes Protokoll (auch beim Druck aus der App) seit Beta 87 auf 266 statt
    277 mm (rund 11 mm Reserve, weil der Druck je nach Rechner etwas höher ausfallen kann) und nach dem Verbreitern jedes Mal
    neu gemessen – so enden alle gleich knapp, gleich volle Protokolle haben dieselbe Schriftgröße.
- **Kampfrichter-Einsatzplan** (seit Beta 87): ein Kampfrichter-Pool **je Liga und Saison** (Kalenderjahr; oben gewählt),
  nur mit Namen (in der Tabelle änderbar, seit Beta 88; leer oder doppelt im selben Pool wird nicht übernommen; Verfügbarkeit
  und Einteilung bleiben), dazu „gewünschte Anzahl“ und „Bemerkung“; „Namen übernehmen“ holt die Namen aus einem anderen Pool
  (Vorjahr derselben Liga oder die andere Liga). **Verfügbarkeitstabelle:** eine Zeile je Kampfrichter, eine Spalte je
  Wettkampftag der Liga (Wettkämpfe am selben Tag teilen sich die Spalte); Klick schaltet „verfügbar ✓“, eingeteilte Tage zeigen farbig E1/E2 und
  den Heimverein (erst nach Aufheben der Einteilung abwählbar); „Einsätze“ = eingeteilt von gewünscht. **Einteilung** je
  Wettkampf der gewählten Liga: E1 (Oberkampfrichter) und E2 (darf leer bleiben) – „noch offen“ (im PDF leer, kann sich noch
  ändern) oder „niemand“ (z. B. wenn der E2 gefehlt hat; im PDF ein Strich) oder ein Name; oben die an diesem Tag verfügbaren und
  freien Kampfrichter, darunter die übrigen; Hinweise bei fehlendem E1, „nicht verfügbar“, zweimal am selben Tag und mehr
  Einsätzen als gewünscht (die Ligen haben keine gemeinsamen Termine, deshalb kein Abgleich zwischen den Pools). Kampflose Termine ohne Einteilung. **PDF** (eine A4-Seite, wie die
  Saisonübersicht): nur die Einteilung – Datum, Beginn, Heim – Gast mit Ort, E1, E2 – als Einladung an Kampfrichter und
  Vereine, ohne Bemerkungen, Wünsche und Verfügbarkeit; über der Tabelle nur der Hinweis „E1 = Oberkampfrichter“.
- Technik: Die Seite lädt `js/app.js` im **Berichtsmodus** (`window.WTB_REPORT`): Die App startet dann nicht, stellt aber
  über `window.WTBReport` Rechenlogik, Namen und Protokolle bereit – so gibt es Protokoll und Wertung nur einmal im Code.

**Empfehlung:** Nach jedem Wettkampf eine Sicherung auf einen USB-Stick o. Ä. exportieren,
denn wenn das Gerät verloren geht oder die Browserdaten gelöscht werden, sind auch die lokalen Daten weg.

## Zielgeräte (Grundsatz, festgelegt in Beta 82)

Die App muss auf Handys **ab 6,1 Zoll** funktionieren: iPhone ab 6,1 Zoll (z. B. iPhone 13–16: 390 × 844 px, in Safari mit
Leisten sichtbar ca. 390 × 664 px) und entsprechende Android-Handys (6,1 Zoll sind dort oft nur 360 px breit, z. B. Galaxy S:
360 × 780 px – die Breite 360 bleibt also wichtig). **iPhone SE und iPhone mini** (375 × 667 bzw. 375 × 812 px) müssen nicht
mehr berücksichtigt werden; bisherige Anpassungen für sie bleiben, werden aber nicht mehr geprüft. Dazu Tablets (iPad hoch und
quer) und Laptops/PCs; die Anzeigetafel läuft am besten in Chrome oder Edge.

## Starten

Keine Installation und keine Abhängigkeiten nötig: reines HTML/CSS/JavaScript.

- **Direkt**: `index.html` im Browser öffnen. Das funktioniert ohne Internet, aber ohne Service Worker.
- **Lokaler Server** (empfohlen, aktiviert den PWA-Offline-Cache):
  ```bash
  npm start        # entspricht: python3 -m http.server 8080
  ```
  dann <http://localhost:8080> öffnen.
- **Hosting**: z. B. über GitHub Pages veröffentlichen, einmal online öffnen und installieren.
  Danach läuft die App vollständig offline.

## Tests

```bash
npm test
```

Die Tests prüfen Notenberechnung, Scorepunkte-Schwellen, Geräte- und Tabellenpunkte sowie die
verschlüsselte Sicherung.

**Browser-Tests** (seit Beta 84, Kernabläufe in Chromium über Playwright; der Testläufer startet seinen eigenen Webserver):

```bash
NODE_PATH="$(npm root -g)" npm run test:e2e          # alle
NODE_PATH="$(npm root -g)" npm run test:e2e -- tafel  # nur Tests mit „tafel“ im Namen
```

Geprüft werden u. a. Freigabe und Korrektur in beiden Ligen, Wertung zurücknehmen, „kein Turner“ und „Wertung 0,00“,
Tafel-Regel mit Haltezeit, Einturnzeit/Pause/Sturz, D-Note-Rechner, Zahlentastatur (auch feste Breite am iPad quer),
Turnervorstellung, Ergebnis, große Tafel, Tafelform nach Ausrichtung, Protokoll (eine DIN-A4-Seite), Sicherung und
Wiedereinlesen, Mannschaftslisten, Ligabericht (auch kampflos), Wertungen einzeilig im Querformat (ohne Scrollen auf allen
Querformaten), Kachelansicht mit Leiste, Einrasten und Zurück nach oben (Handy, iPad, Handy quer), Sturz in der Knopfzeile am
Handy, Ligabericht mit Ordner (Ordnerzugriff im Test nachgestellt), Kampfrichter-Einsatzplan sowie die Passung von Tafel und Wertungsfenster auf Laptop,
iPad, iPhone, Full HD und 4K.

## Aufbau

```
index.html            App-Gerüst
bericht.html          Ligabericht für den Ligaleiter (nicht verlinkt)
css/style.css         Gestaltung (inkl. Anzeigetafel, Druck, Mobil)
css/bericht.css       Gestaltung des Ligaberichts
js/config.js          Feste Mannschaften (nur vom Betreiber zu ändern)
js/scoring.js         Wertungslogik (ohne Abhängigkeiten, getestet)
js/db.js              Speicherung in IndexedDB, Sicherungspunkte
js/crypto.js          Verschlüsselte Sicherungen (Web Crypto)
js/app.js             Oberfläche und Ablaufsteuerung (im Berichtsmodus nur Rechenlogik und Protokolle)
js/bericht.js         Ligabericht: Einlesen, Ordner je Saison, Zusammenführen mit Änderungszeiten, Termine, Tabelle,
                      Saisonübersicht, Kampfrichter-Einsatzplan
docs/daten/           Ausgelesene Vorgaben (z. B. Landesliga 2027: Mannschaften, Turner, Termine; Termindatei)
sw.js                 Service Worker für den Offline-Betrieb
manifest.webmanifest  PWA-Manifest
tests/                Unit-Tests (node --test), tests/e2e Browser-Tests
```
